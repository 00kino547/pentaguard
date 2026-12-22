const readline = require("readline");

function ask(question) {
  if (!process.stdin.isTTY) return Promise.resolve("\n");
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(String(answer || ""));
    });
  });
}

function wantsContinue(answer) {
  const normalized = String(answer || "").trim().toLowerCase();
  return ["", "y", "yes", "si", "s", "enter"].includes(normalized);
}

module.exports = { ask, wantsContinue };
