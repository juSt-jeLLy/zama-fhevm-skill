import { z } from "zod";
import * as fs from "node:fs/promises";

export const verifyContractSchema = z.object({
  contractPath: z.string().describe("Absolute or relative path to the Solidity file to analyze"),
  strictMode: z.boolean().default(true).describe("Enable strict checks (recommended)"),
});

interface Issue {
  severity: "error" | "warning" | "info";
  rule: string;
  message: string;
  fix: string;
  line?: number;
}

export async function verifyFhevmContract(input: z.infer<typeof verifyContractSchema>): Promise<string> {
  const { contractPath, strictMode } = input;

  let source: string;
  try {
    source = await fs.readFile(contractPath, "utf-8");
  } catch {
    return `❌ Could not read file: ${contractPath}`;
  }

  const lines = source.split("\n");
  const issues: Issue[] = [];

  // ── Rule: Must import FHE library ──────────────────────────────────────────
  if (!source.includes("@fhevm/solidity") && !source.includes("fhevm/lib")) {
    issues.push({
      severity: "error",
      rule: "MISSING_IMPORT",
      message: "No fhEVM import found",
      fix: 'Add: `import { FHE, euint64, ... } from "@fhevm/solidity/lib/FHE.sol";`',
    });
  }

  // ── Rule: Must inherit config contract ────────────────────────────────────
  const hasConfig =
    source.includes("SepoliaFHEVMConfig") ||
    source.includes("ZamaEthereumConfig") ||
    source.includes("SepoliaZamaFHEVMConfig") ||
    source.includes("ZamaFHEVMConfig");
  if (!hasConfig && source.includes("FHE.requestDecryption")) {
    issues.push({
      severity: "error",
      rule: "MISSING_CONFIG",
      message: "FHE.requestDecryption used but no config contract inherited",
      fix: "Add `is SepoliaFHEVMConfig` to your contract declaration and import the config",
    });
  }

  // ── Rule: Every externalEuint must be converted via fromExternal ──────────
  const externalParams = source.matchAll(/externalE(uint\d+|bool|address)\s+(\w+)/g);
  for (const match of externalParams) {
    const paramName = match[2];
    const fromExternalPattern = new RegExp(`FHE\\.fromExternal\\(${paramName}`);
    if (!fromExternalPattern.test(source)) {
      issues.push({
        severity: "error",
        rule: "MISSING_FROM_EXTERNAL",
        message: `externalE parameter \`${paramName}\` is never converted via FHE.fromExternal()`,
        fix: `Add: \`euint64 verified = FHE.fromExternal(${paramName}, inputProof);\` before using it in FHE operations`,
      });
    }
  }

  // ── Rule: FHE.allowThis must follow every assignment ──────────────────────
  // Heuristic: every line with `_X[...] = FHE.` should be followed by FHE.allowThis
  const assignmentLines = lines
    .map((l, i) => ({ line: l, num: i + 1 }))
    .filter(({ line }) => /\w+\s*=\s*FHE\.(add|sub|mul|select|asEuint|fromExternal)/.test(line));

  for (const { line, num } of assignmentLines) {
    // Check if the next 5 lines contain FHE.allowThis
    const context = lines.slice(num, num + 5).join("\n");
    if (!context.includes("FHE.allowThis") && !context.includes("allowThis")) {
      // Extract the variable name
      const varMatch = line.match(/(\w+(?:\[\w+\])?)\s*=/);
      const varName = varMatch ? varMatch[1] : "result";
      issues.push({
        severity: strictMode ? "error" : "warning",
        rule: "MISSING_ALLOW_THIS",
        line: num,
        message: `Line ${num}: Assignment to \`${varName}\` not followed by FHE.allowThis()`,
        fix: `Add immediately after: \`FHE.allowThis(${varName});\` and \`FHE.allow(${varName}, ownerAddress);\``,
      });
    }
  }

  // ── Rule: ebool must not be used in if() ─────────────────────────────────
  const ifEboolLines = lines
    .map((l, i) => ({ line: l, num: i + 1 }))
    .filter(({ line }) => /if\s*\(\s*FHE\.(eq|ne|lt|le|gt|ge|and|or)/.test(line));

  for (const { num } of ifEboolLines) {
    issues.push({
      severity: "error",
      rule: "IF_ON_EBOOL",
      line: num,
      message: `Line ${num}: if() used with encrypted comparison — ebool is not bool`,
      fix: "Use FHE.select(condition, trueVal, falseVal) instead of if()",
    });
  }

  // ── Rule: FHE.div / FHE.rem with encrypted divisor ───────────────────────
  const encDivLines = lines
    .map((l, i) => ({ line: l, num: i + 1 }))
    .filter(({ line }) => /FHE\.(div|rem)\(.*,\s*[a-z_]\w*\)/.test(line));

  for (const { line, num } of encDivLines) {
    // Check if second arg is a known plaintext (literal number)
    if (!/FHE\.(div|rem)\(.*,\s*\d+\)/.test(line)) {
      issues.push({
        severity: "warning",
        rule: "POSSIBLE_ENCRYPTED_DIVISOR",
        line: num,
        message: `Line ${num}: FHE.div/rem with possibly encrypted divisor — only plaintext divisors supported`,
        fix: "Ensure the second argument to FHE.div/FHE.rem is a plaintext uint literal",
      });
    }
  }

  // ── Rule: Wrong config for network ────────────────────────────────────────
  if (source.includes("ZamaEthereumConfig") && source.includes("Sepolia")) {
    issues.push({
      severity: "warning",
      rule: "WRONG_NETWORK_CONFIG",
      message: "ZamaEthereumConfig used but 'Sepolia' mentioned — this may be wrong for testnet",
      fix: "Use SepoliaFHEVMConfig for Sepolia; ZamaEthereumConfig is for Ethereum mainnet",
    });
  }

  // ── Rule: Return of encrypted value exposes handle ────────────────────────
  const returnEncLines = lines
    .map((l, i) => ({ line: l, num: i + 1, idx: i }))
    .filter(({ line, idx }) => /return\s+_\w+\[.*\]/.test(line) && /euint|ebool/.test(lines.slice(Math.max(0, idx - 5), idx + 1).join("")));

  for (const { num } of returnEncLines) {
    issues.push({
      severity: "info",
      rule: "ENCRYPTED_HANDLE_RETURN",
      line: num,
      message: `Line ${num}: Returning encrypted handle — ensure FHE.allow() was called for the caller`,
      fix: "Call FHE.allow(handle, msg.sender) before returning encrypted values to callers",
    });
  }

  // ── Build report ──────────────────────────────────────────────────────────
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  const infos = issues.filter((i) => i.severity === "info");

  const statusIcon = errors.length > 0 ? "❌" : warnings.length > 0 ? "⚠️" : "✅";
  const statusText =
    errors.length > 0
      ? `${errors.length} error(s), ${warnings.length} warning(s)`
      : warnings.length > 0
        ? `0 errors, ${warnings.length} warning(s)`
        : "No issues found";

  const report: string[] = [
    `## ${statusIcon} fhEVM Contract Analysis: ${statusText}`,
    "",
    `**File:** \`${contractPath}\`  `,
    `**Total issues:** ${issues.length} (${errors.length} errors, ${warnings.length} warnings, ${infos.length} info)`,
    "",
  ];

  if (errors.length > 0) {
    report.push("### ❌ Errors (must fix)");
    for (const issue of errors) {
      report.push(`\n**[${issue.rule}]** ${issue.message}`);
      report.push(`> Fix: ${issue.fix}`);
    }
    report.push("");
  }

  if (warnings.length > 0) {
    report.push("### ⚠️ Warnings");
    for (const issue of warnings) {
      report.push(`\n**[${issue.rule}]** ${issue.message}`);
      report.push(`> Fix: ${issue.fix}`);
    }
    report.push("");
  }

  if (infos.length > 0) {
    report.push("### ℹ️ Notes");
    for (const issue of infos) {
      report.push(`\n**[${issue.rule}]** ${issue.message}`);
      report.push(`> Note: ${issue.fix}`);
    }
    report.push("");
  }

  if (issues.length === 0) {
    report.push("No fhEVM-specific issues detected in static analysis. ✅");
    report.push("");
    report.push("Always run `npx hardhat test` for runtime validation.");
  }

  return report.join("\n");
}
