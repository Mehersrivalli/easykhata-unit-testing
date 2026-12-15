const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const reportsDir = path.resolve(__dirname, "../reports");
if (!fs.existsSync(reportsDir)) {
  fs.mkdirSync(reportsDir, { recursive: true });
}

function runCommand(command, args, outputFile, label) {
  return new Promise((resolve) => {
    console.log(`\n========================================`);
    console.log(`Starting ${label}...`);
    console.log(`Command: ${command} ${args.join(" ")}`);
    console.log(`========================================\n`);

    const child = spawn(command, args, {
      cwd: path.resolve(__dirname, ".."),
      shell: true,
      env: { ...process.env, CI: "true" },
    });

    let output = "";

    child.stdout.on("data", (data) => {
      const str = data.toString();
      process.stdout.write(str);
      output += str;
    });

    child.stderr.on("data", (data) => {
      const str = data.toString();
      process.stderr.write(str);
      output += str;
    });

    child.on("close", (code) => {
      try {
        fs.writeFileSync(outputFile, output, "utf8");
        console.log(`\n[OK] Wrote ${label} coverage output to: ${outputFile}\n`);
      } catch (err) {
        console.error(`[ERROR] Failed to write ${outputFile}:`, err.message);
      }
      resolve({ label, code });
    });

    child.on("error", (err) => {
      const errMsg = `Failed to start ${label}: ${err.message}`;
      console.error(errMsg);
      output += `\n${errMsg}\n`;
      try {
        fs.writeFileSync(outputFile, output, "utf8");
      } catch {}
      resolve({ label, code: 1 });
    });
  });
}

async function main() {
  const serverOutputFile = path.join(reportsDir, "coverage-server.txt");
  const clientOutputFile = path.join(reportsDir, "coverage-client.txt");

  // Run server suite (captures output and writes reports/coverage-server.txt)
  const serverResult = await runCommand(
    "npx",
    ["jest", "--config", "jest.config.js", "--coverage"],
    serverOutputFile,
    "Server Test Suite"
  );

  // Run client suite (captures output and writes reports/coverage-client.txt) even if server failed
  const clientResult = await runCommand(
    "npx",
    ["vitest", "run", "--config", "vitest.config.mjs", "--coverage"],
    clientOutputFile,
    "Client Test Suite"
  );

  console.log("\n========================================");
  console.log("Coverage Run Summary");
  console.log("========================================");
  console.log(`Server Suite Exit Code: ${serverResult.code} (${serverResult.code === 0 ? "PASSED" : "FAILED"})`);
  console.log(`Client Suite Exit Code: ${clientResult.code} (${clientResult.code === 0 ? "PASSED" : "FAILED"})`);
  console.log(`Server Report: ${serverOutputFile}`);
  console.log(`Client Report: ${clientOutputFile}`);
  console.log("========================================\n");

  if (serverResult.code !== 0 || clientResult.code !== 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

main();
