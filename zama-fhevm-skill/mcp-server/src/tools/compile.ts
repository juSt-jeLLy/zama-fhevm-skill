import { z } from "zod";
import { runCommand } from "../utils/exec.js";
import * as path from "node:path";
import * as fs from "node:fs/promises";

export const compileSchema = z.object({
  projectDir: z.string().describe("Absolute or relative path to the Hardhat project root"),
  contractName: z.string().optional().describe("Optional: specific contract name to compile (compiles all if omitted)"),
  force: z.boolean().default(false).describe("Force recompilation even if artifacts are up-to-date"),
});

export type CompileInput = z.infer<typeof compileSchema>;

export async function compileSolidity(input: CompileInput): Promise<string> {
  const { projectDir, contractName, force } = input;

  // Check hardhat.config exists
  let configFile = "";
  for (const name of ["hardhat.config.ts", "hardhat.config.js"]) {
    try {
      await fs.access(path.join(projectDir, name));
      configFile = name;
      break;
    } catch {
      // continue
    }
  }

  if (!configFile) {
    return [
      "## ❌ Compilation Failed — No Hardhat Config",
      "",
      `No \`hardhat.config.ts\` or \`hardhat.config.js\` found in \`${projectDir}\`.`,
      "",
      "Is this a Hardhat project? Run the `scaffold_fhevm_project` tool to create one.",
    ].join("\n");
  }

  const forceFlag = force ? " --force" : "";
  const cmd = `npx hardhat compile${forceFlag}`;

  const result = await runCommand(cmd, projectDir, 120_000);

  if (result.exitCode !== 0) {
    // Parse and explain common errors
    const output = result.stdout + "\n" + result.stderr;
    const lines = ["## ❌ Compilation Failed", "", "```", output.slice(0, 3000), "```", ""];

    if (output.includes("evmVersion") || output.includes("cancun")) {
      lines.push(
        "### Fix: Missing evmVersion",
        "Add `evmVersion: 'cancun'` to your hardhat.config.ts solidity settings:"
      );
    } else if (output.includes("Cannot find module") && output.includes("@fhevm")) {
      lines.push(
        "### Fix: Missing fhEVM packages",
        "Run: `npm install @fhevm/solidity @fhevm/hardhat-plugin`"
      );
    } else if (output.includes("externalEuint") && output.includes("not assignable")) {
      lines.push(
        "### Fix: External type used directly",
        "You cannot use `externalEuintXX` directly in FHE operations.",
        "Convert first: `euint64 verified = FHE.fromExternal(externalAmount, inputProof);`"
      );
    } else if (output.includes("ebool") && output.includes("bool")) {
      lines.push(
        "### Fix: ebool is not bool",
        "Use `FHE.select(condition, trueValue, falseValue)` instead of `if (eboolValue)`"
      );
    }

    return lines.join("\n");
  }

  const output = result.stdout;
  const contractFilter = contractName ? ` (${contractName})` : "";

  return [
    `## ✅ Compilation Successful${contractFilter}`,
    "",
    "```",
    output || "All contracts compiled successfully.",
    "```",
    "",
    "Artifacts saved to `./artifacts/`. ABI and bytecode are ready for deployment.",
  ].join("\n");
}
