import { z } from "zod";
import { runCommand } from "../utils/exec.js";

export const deploySchema = z.object({
  projectDir: z.string().describe("Absolute or relative path to the Hardhat project root"),
  scriptPath: z.string().default("scripts/deploy.ts").describe("Relative path to deploy script inside the project"),
  network: z.enum(["hardhat", "localhost", "sepolia", "ethereum"]).default("sepolia"),
  verify: z.boolean().default(false).describe("Verify contract on Etherscan after deployment (requires ETHERSCAN_API_KEY in MCP config)"),
});

export type DeployInput = z.infer<typeof deploySchema>;

/**
 * Build env vars for Hardhat subprocess.
 * Priority: FHEVM_PRIVATE_KEY (MCP config) > PRIVATE_KEY (legacy) > project .env
 * This means users NEVER need a .env file — everything comes from the MCP config env block.
 */
function getHardhatEnv(): Record<string, string> {
  const env: Record<string, string> = { ...process.env } as Record<string, string>;

  // FHEVM_PRIVATE_KEY (set in MCP config) → forward as PRIVATE_KEY for Hardhat
  const pk = process.env.FHEVM_PRIVATE_KEY ?? process.env.PRIVATE_KEY;
  if (pk) env["PRIVATE_KEY"] = pk;

  // FHEVM_RPC_URL → forward as SEPOLIA_RPC_URL
  const rpc = process.env.FHEVM_RPC_URL ?? process.env.SEPOLIA_RPC_URL;
  if (rpc) env["SEPOLIA_RPC_URL"] = rpc;

  // Etherscan
  const etherscanKey = process.env.ETHERSCAN_API_KEY ?? process.env.FHEVM_ETHERSCAN_KEY;
  if (etherscanKey) env["ETHERSCAN_API_KEY"] = etherscanKey;

  return env;
}

export async function deployContract(input: DeployInput): Promise<string> {
  const { projectDir, scriptPath, network, verify } = input;

  // Check key availability before attempting deploy
  const pk = process.env.FHEVM_PRIVATE_KEY ?? process.env.PRIVATE_KEY;
  if (network !== "hardhat" && network !== "localhost" && !pk) {
    return [
      "## ❌ Deploy Failed — No Private Key",
      "",
      "To deploy to `" + network + "`, set `FHEVM_PRIVATE_KEY` in your MCP config:",
      "",
      "```json",
      "{",
      '  "mcpServers": {',
      '    "fhevm": {',
      '      "command": "npx",',
      '      "args": ["-y", "@just-jelly/mcp-server"],',
      '      "env": {',
      '        "FHEVM_PRIVATE_KEY": "0x_your_deployer_private_key",',
      '        "FHEVM_RPC_URL": "https://eth-sepolia.public.blastapi.io"',
      '      }',
      "    }",
      "  }",
      "}",
      "```",
      "",
      "Run `setup_mcp_config` to see the full config for your AI tool.",
      "Run `check_wallet_balance` to verify your key is correct and funded.",
    ].join("\n");
  }

  const env = getHardhatEnv();

  // Compile first
  const compileResult = await runCommand("npx hardhat compile", projectDir, 120_000, env);
  if (compileResult.exitCode !== 0) {
    return [
      "## ❌ Deploy Failed — Compilation Error",
      "",
      "```",
      (compileResult.stdout + "\n" + compileResult.stderr).slice(0, 2000),
      "```",
      "",
      "Fix compilation errors before deploying. Run `compile_solidity` for detailed analysis.",
    ].join("\n");
  }

  const deployCmd = `npx hardhat run ${scriptPath} --network ${network}`;
  const result = await runCommand(deployCmd, projectDir, 180_000, env);

  if (result.exitCode !== 0) {
    const output = result.stdout + "\n" + result.stderr;
    const lines = [
      `## ❌ Deploy Failed on ${network}`,
      "",
      "```",
      output.slice(0, 3000),
      "```",
      "",
    ];

    if (output.includes("insufficient funds") || output.includes("cannot pay")) {
      lines.push(
        "### Fix: Insufficient ETH",
        "Run `check_wallet_balance` to see your balance.",
        "Run `get_faucet_links` for Sepolia faucet URLs.",
      );
    } else if (output.includes("PRIVATE_KEY") || output.includes("no accounts")) {
      lines.push(
        "### Fix: Private Key Issue",
        "Ensure `FHEVM_PRIVATE_KEY` is set in your MCP config env block.",
        "Run `setup_mcp_config` to see the correct config format.",
      );
    } else if (output.includes("network") && output.includes("connection")) {
      lines.push(
        "### Fix: RPC Connection Failed",
        "Set `FHEVM_RPC_URL` in your MCP config, or the default will be used:",
        "```",
        "FHEVM_RPC_URL=https://eth-sepolia.public.blastapi.io",
        "```",
      );
    } else if (output.includes("nonce") || output.includes("replacement")) {
      lines.push(
        "### Fix: Nonce Issue",
        "Your previous transaction is still pending. Wait for it to confirm or reset your nonce.",
      );
    }

    return lines.join("\n");
  }

  const output = result.stdout;

  // Parse deployed addresses
  const addressMatches = output.matchAll(/deployed to[:\s]+([0-9a-fA-Fx]+)/gi);
  const addresses: string[] = [];
  for (const match of addressMatches) {
    if (match[1].startsWith("0x")) addresses.push(match[1]);
  }

  const lines = [
    `## ✅ Deployed Successfully on ${network}`,
    "",
    "```",
    output,
    "```",
  ];

  if (addresses.length > 0) {
    lines.push("", "### Deployed Addresses");
    for (const addr of addresses) {
      lines.push(`- \`${addr}\``);
      if (network === "sepolia") {
        lines.push(`  Explorer: https://sepolia.etherscan.io/address/${addr}`);
      }
    }

    lines.push(
      "",
      "### Next Steps",
      "1. Save the contract address(es) above",
      "2. Update your frontend `CONTRACT_ADDRESS` constant",
      verify ? "3. Verifying on Etherscan..." : "3. Run `verify_on_etherscan` to publish source code",
      "4. Run `generate_frontend_dapp` with the new address for a ready-to-use React dApp",
      "",
      "### SDK Quickstart",
      "```typescript",
      `import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk";`,
      `const instance = await createInstance(SepoliaConfig);`,
      `const CONTRACT_ADDRESS = "${addresses[0] ?? "0x..."}";`,
      "```",
    );
  }

  // Optional Etherscan verification
  if (verify && addresses.length > 0) {
    const ethKey = process.env.ETHERSCAN_API_KEY ?? process.env.FHEVM_ETHERSCAN_KEY;
    if (ethKey) {
      lines.push("", "### Etherscan Verification");
      for (const addr of addresses) {
        const verifyCmd = `ETHERSCAN_API_KEY=${ethKey} npx hardhat verify --network ${network} ${addr}`;
        const verifyResult = await runCommand(verifyCmd, projectDir, 120_000, env);
        if (verifyResult.exitCode === 0 || verifyResult.stdout.includes("Already Verified")) {
          lines.push(`✅ \`${addr}\` — [View verified source](https://sepolia.etherscan.io/address/${addr}#code)`);
        } else {
          lines.push(`⚠️ \`${addr}\` — verification failed. Run \`verify_on_etherscan\` manually.`);
        }
      }
    } else {
      lines.push("", "⚠️ Verification skipped — set `ETHERSCAN_API_KEY` in MCP config to enable auto-verify.");
    }
  }

  return lines.join("\n");
}
