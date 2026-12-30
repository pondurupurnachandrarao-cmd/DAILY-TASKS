const fs = require('fs');
const path = require('path');

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error('Missing GEMINI_API_KEY environment variable.');
  process.exit(1);
}

const today = new Date().toISOString().split('T')[0]; // e.g., 2026-12-30
const solutionsDir = path.join(process.cwd(), 'solutions');
if (!fs.existsSync(solutionsDir)) {
  fs.mkdirSync(solutionsDir, { recursive: true });
}

// Track previously generated topics so the AI doesn't repeat them
const historyFile = path.join(solutionsDir, 'history.txt');
const pastTopics = fs.existsSync(historyFile)
  ? fs.readFileSync(historyFile, 'utf8').trim()
  : 'None yet';

const prompt = `
Generate ONE unique, interview-relevant Data Structures & Algorithms (DSA) coding problem and its optimal Java solution.
Do NOT repeat any of these previously covered problems:
${pastTopics}

Format your response strictly as valid Java code with:
1. A top block comment containing: Problem Title, Difficulty (Easy/Medium), Problem Statement, Example Input/Output, Approach, Time Complexity, and Space Complexity.
2. A clean, runnable public class named Solution with a main() method demonstrating the example.
3. No markdown code fences (\`\`\`java or \`\`\`). Return raw Java code only.
`;

async function main() {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7 }
    })
  });

  if (!response.ok) {
    throw new Error(`Gemini API failed (${response.status}): ${await response.text()}`);
  }

  const data = await response.json();
  let code = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!code) {
    throw new Error('No code returned from Gemini API.');
  }

  // Strip accidental markdown fences if present
  code = code.replace(/^```java\s*/i, '').replace(/```$/g, '').trim();

  // Save the Java file
  const filePath = path.join(solutionsDir, `${today}.java`);
  fs.writeFileSync(filePath, code + '\n', 'utf8');

  // Extract first title line (if found) and log to history.txt
  const titleMatch = code.match(/Problem Title:\s*(.+)/i);
  const title = titleMatch ? titleMatch[1].trim() : `Problem ${today}`;
  fs.appendFileSync(historyFile, `${today}: ${title}\n`, 'utf8');

  console.log(`Generated ${filePath} (${title})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
