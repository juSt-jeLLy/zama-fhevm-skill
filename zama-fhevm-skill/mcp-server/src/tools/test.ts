import { z } from "zod";
import { runCommandStreaming } from "../utils/exec.js";

export const runTestsSchema = z.object({
  projectDir: z.string().describe("Absolute or relative path to the Hardhat project root"),
  testFile: z.string().optional().describe("Specific test file to run (e.g. test/MyContract.test.ts)"),
  network: z.enum(["hardhat", "localhost", "sepolia"]).default("hardhat"),
  grep: z.string().optional().describe("Run only tests matching this pattern (like mocha --grep)"),
});

export async function runHardhatTests(input: z.infer<typeof runTestsSchema>): Promise<string> {
  const { projectDir, testFile, network, grep } = input;

  let cmd = "npx";
  const args = ["hardhat", "test"];

  if (network !== "hardhat") args.push("--network", network);
  if (testFile) args.push(testFile);
  if (grep) args.push("--grep", grep);

  const result = await runCommandStreaming(cmd, args, projectDir, 300_000);

  const output = result.stdout + (result.stderr ? "\n" + result.stderr : "");

  // Parse test results
  const passMatch = output.match(/(\d+) passing/);
  const failMatch = output.match(/(\d+) failing/);
  const pendingMatch = output.match(/(\d+) pending/);

  const passing = passMatch ? parseInt(passMatch[1]) : 0;
  const failing = failMatch ? parseInt(failMatch[1]) : 0;
  const pending = pendingMatch ? parseInt(pendingMatch[1]) : 0;

  const icon = failing > 0 ? "❌" : result.exitCode !== 0 ? "⚠️" : "✅";
  const summary = failing > 0
    ? `${failing} failing, ${passing} passing`
    : passing > 0
      ? `${passing} passing`
      : "Unknown";

  const lines = [
    `## ${icon} Test Results — ${network} mode`,
    "",
    `**${summary}**${pending > 0 ? ` (${pending} pending)` : ""}`,
    "",
    "```",
    output.slice(0, 5000),
    output.length > 5000 ? "\n... (truncated)" : "",
    "```",
  ];

  if (failing > 0) {
    lines.push("", "### Common fhEVM Test Failure Causes");

    if (output.includes("ACL") || output.includes("not allowed")) {
      lines.push(
        "",
        "**ACL Error** — missing FHE.allowThis() after ciphertext assignment.",
        "Add `FHE.allowThis(handle)` and `FHE.allow(handle, userAddress)` after every euintXX assignment."
      );
    }
    if (output.includes("Zero handle") || output.includes("zero handle")) {
      lines.push(
        "",
        "**Zero Handle** — uninitialized mapping slot used in FHE operation.",
        "Initialize: `if (euint64.unwrap(_balances[user]) == 0) { _balances[user] = FHE.asEuint64(0); FHE.allowThis(_balances[user]); }`"
      );
    }
    if (output.includes("userDecryptEuint") || output.includes("userDecryptUint64") || output.includes("reencrypt")) {
      lines.push(
        "",
        "**Re-encryption failed** — ensure `FHE.allow(handle, userAddress)` was called in the contract.",
        "The user must have been explicitly granted access to re-encrypt their own value."
      );
    }
    if (output.includes("chai") || output.includes("AssertionError")) {
      lines.push(
        "",
        "**Assertion failed** — check expected vs actual values.",
        "Note: encrypted values must be decrypted via `hre.fhevm.userDecryptEuint(FhevmType.euint64, handle, contractAddress, signer)` before asserting."
      );
    }
  }

  if (result.exitCode === 0 && passing > 0) {
    lines.push(
      "",
      "### All Tests Passed ✅",
      "",
      network === "hardhat"
        ? "Tests ran in **mock mode** (no real FHE). Run `--network sepolia` for real encryption validation."
        : `Tests ran against **${network}** with real FHE encryption.`
    );
  }

  return lines.join("\n");
}
