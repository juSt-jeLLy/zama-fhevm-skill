import { z } from "zod";
import { JsonRpcProvider } from "ethers";
import { getNetwork } from "../config/networks.js";

// ── setup_mcp_config ──────────────────────────────────────────────────────────

export const setupMcpConfigSchema = z.object({
  tool: z.enum([
    "claude-desktop",
    "claude-code",
    "cursor",
    "windsurf",
    "codex",
    "cline",
    "all",
  ]).default("all").describe("AI tool to generate MCP config for"),
  includePrivateKey: z.boolean().default(true).describe("Include FHEVM_PRIVATE_KEY placeholder in config"),
  includeRpcUrl: z.boolean().default(true).describe("Include FHEVM_RPC_URL placeholder in config"),
});

export function setupMcpConfig(input: z.infer<typeof setupMcpConfigSchema>): string {
  const envBlock = [
    input.includePrivateKey ? `      "FHEVM_PRIVATE_KEY": "0x_your_deployer_private_key_here"` : null,
    input.includeRpcUrl ? `      "FHEVM_RPC_URL": "https://eth-sepolia.public.blastapi.io"` : null,
  ].filter(Boolean).join(",\n");

  const baseConfig = `{
  "mcpServers": {
    "fhevm": {
      "command": "npx",
      "args": ["-y", "@just-jelly/mcp-server"],
      "env": {
${envBlock}
      }
    }
  }
}`;

  const lines = [
    "## MCP Server Config — Add Your Wallet",
    "",
    "> **Security:** Your private key lives ONLY in this config file (on your local machine). It is never sent anywhere except as the `--accounts` parameter to your own Hardhat subprocess. Use a dedicated deployer wallet with testnet ETH only.",
    "",
    "### How it works",
    "When you set `FHEVM_PRIVATE_KEY` in the config, **every deploy/test tool automatically uses it**.",
    "You never need to create a `.env` file in your project.",
    "",
  ];

  if (input.tool === "all" || input.tool === "claude-desktop") {
    lines.push(
      "### Claude Desktop",
      "**Mac:** `~/Library/Application Support/Claude/claude_desktop_config.json`",
      "**Windows:** `%APPDATA%\\Claude\\claude_desktop_config.json`",
      "",
      "```json",
      baseConfig,
      "```",
      "",
    );
  }

  if (input.tool === "all" || input.tool === "claude-code") {
    lines.push(
      "### Claude Code (terminal CLI)",
      "",
      "```bash",
      "claude mcp add fhevm -- npx -y @just-jelly/mcp-server",
      "# Then add env vars:",
      "claude mcp set-env fhevm FHEVM_PRIVATE_KEY 0x_your_key",
      "claude mcp set-env fhevm FHEVM_RPC_URL https://eth-sepolia.public.blastapi.io",
      "```",
      "",
      "Or edit `~/.claude.json` and add the `env` block:",
      "```json",
      baseConfig,
      "```",
      "",
    );
  }

  if (input.tool === "all" || input.tool === "cursor") {
    lines.push(
      "### Cursor",
      "Create or edit `.cursor/mcp.json` in your project root:",
      "",
      "```json",
      baseConfig,
      "```",
      "",
    );
  }

  if (input.tool === "all" || input.tool === "windsurf") {
    lines.push(
      "### Windsurf",
      "Edit `~/.codeium/windsurf/mcp_config.json`:",
      "",
      "```json",
      baseConfig,
      "```",
      "",
    );
  }

  if (input.tool === "all" || input.tool === "codex") {
    lines.push(
      "### OpenAI Codex CLI",
      "Edit `~/.codex/config.json`:",
      "",
      "```json",
      baseConfig,
      "```",
      "",
    );
  }

  if (input.tool === "all" || input.tool === "cline") {
    lines.push(
      "### Cline (VS Code)",
      "Edit `~/.cline/mcp_settings.json` or use the Cline sidebar → MCP Servers → Add:",
      "",
      "```json",
      baseConfig,
      "```",
      "",
    );
  }

  lines.push(
    "---",
    "",
    "### Getting a deployer wallet",
    "",
    "```bash",
    "# Generate a fresh wallet with cast (Foundry):",
    "cast wallet new",
    "# Output: Address: 0x... | Private Key: 0x...",
    "",
    "# Or with Node.js:",
    "node -e \"const {Wallet} = require('ethers'); const w = Wallet.createRandom(); console.log('Address:', w.address, '\\nPrivate key:', w.privateKey)\"",
    "```",
    "",
    "### Funding with Sepolia ETH",
    "",
    "| Faucet | Amount | Requirement |",
    "|---|---|---|",
    "| [sepoliafaucet.com](https://sepoliafaucet.com) | 0.5 ETH/day | Alchemy account |",
    "| [alchemy.com/faucets](https://www.alchemy.com/faucets/ethereum-sepolia) | 0.5 ETH/day | Alchemy account |",
    "| [faucets.chain.link](https://faucets.chain.link/sepolia) | 0.1 ETH | Chainlink account |",
    "| [ethpanda.org](https://ethpanda.org) | Variable | None |",
    "",
    "> After funding, run `check_wallet_balance` to confirm.",
  );

  return lines.join("\n");
}

// ── check_wallet_balance ──────────────────────────────────────────────────────

export const checkWalletSchema = z.object({
  address: z.string().optional().describe("Wallet address to check. If omitted, uses FHEVM_PRIVATE_KEY from MCP config"),
  network: z.string().default("sepolia"),
});

export async function checkWalletBalance(input: z.infer<typeof checkWalletSchema>): Promise<string> {
  const { network: networkName } = input;

  let net;
  try {
    net = getNetwork(networkName);
  } catch (e) {
    return `❌ ${String(e)}`;
  }

  let targetAddress = input.address;

  // If no address given, derive from FHEVM_PRIVATE_KEY
  if (!targetAddress) {
    const pk = process.env.FHEVM_PRIVATE_KEY ?? process.env.PRIVATE_KEY;
    if (!pk) {
      return [
        "## ❌ No Address or Private Key",
        "",
        "Provide an `address` parameter, or set `FHEVM_PRIVATE_KEY` in your MCP config.",
        "",
        "Run `setup_mcp_config` to see exactly where to add it.",
      ].join("\n");
    }
    try {
      const { Wallet } = await import("ethers");
      const wallet = new Wallet(pk);
      targetAddress = wallet.address;
    } catch {
      return "❌ `FHEVM_PRIVATE_KEY` is set but appears invalid. Check it starts with `0x` and is 32 bytes (64 hex chars).";
    }
  }

  let balanceWei: bigint;
  let blockNumber: number;
  try {
    const provider = new JsonRpcProvider(net.rpcUrl);
    [balanceWei, blockNumber] = await Promise.all([
      provider.getBalance(targetAddress),
      provider.getBlockNumber(),
    ]);
  } catch (e) {
    return `❌ RPC call failed: ${String(e)}`;
  }

  const { formatEther } = await import("ethers");
  const balanceEth = parseFloat(formatEther(balanceWei));

  const status = balanceEth >= 0.05 ? "✅ Sufficient for deployment" : balanceEth > 0 ? "⚠️ Low balance" : "❌ Empty — needs funding";

  const lines = [
    `## Wallet Balance: ${status}`,
    "",
    `| Field | Value |`,
    `|---|---|`,
    `| **Address** | \`${targetAddress}\` |`,
    `| **Balance** | **${balanceEth.toFixed(6)} ETH** |`,
    `| **Network** | ${net.name} (chain ${net.chainId}) |`,
    `| **Block** | ${blockNumber} |`,
    `| **Explorer** | [View on Etherscan](https://sepolia.etherscan.io/address/${targetAddress}) |`,
    "",
  ];

  if (balanceEth < 0.05) {
    lines.push(
      "### Get Sepolia ETH",
      "",
      "| Faucet | Daily Limit |",
      "|---|---|",
      "| [sepoliafaucet.com](https://sepoliafaucet.com) | 0.5 ETH |",
      "| [alchemy.com/faucets](https://www.alchemy.com/faucets/ethereum-sepolia) | 0.5 ETH |",
      "| [faucets.chain.link](https://faucets.chain.link/sepolia) | 0.1 ETH |",
      "",
      `Send ETH to: \`${targetAddress}\``,
    );
  } else {
    lines.push(
      "### Ready for deployment ✅",
      `Run \`deploy_contract\` — your key is already in the MCP config.`,
    );
  }

  return lines.join("\n");
}

// ── get_faucet_links ──────────────────────────────────────────────────────────

export const faucetSchema = z.object({
  address: z.string().optional().describe("Your wallet address — included in faucet links for convenience"),
});

export function getFaucetLinks(input: z.infer<typeof faucetSchema>): string {
  const addr = input.address ?? "YOUR_ADDRESS";

  return [
    "## Sepolia ETH Faucets",
    "",
    "You need Sepolia ETH to deploy contracts and send transactions on testnet.",
    "",
    "| Faucet | Daily Limit | Requirement | Link |",
    "|---|---|---|---|",
    "| **Alchemy** | 0.5 ETH | Free Alchemy account | [alchemy.com/faucets](https://www.alchemy.com/faucets/ethereum-sepolia) |",
    "| **Sepolia Faucet** | 0.5 ETH | Alchemy account | [sepoliafaucet.com](https://sepoliafaucet.com) |",
    "| **Chainlink** | 0.1 ETH | Account required | [faucets.chain.link](https://faucets.chain.link/sepolia) |",
    "| **Ethpanda** | Variable | None | [ethpanda.org](https://ethpanda.org) |",
    "| **Paradigm** | 1 ETH/day | GitHub account | [faucet.paradigm.xyz](https://faucet.paradigm.xyz) |",
    "",
    `**Your address:** \`${addr}\``,
    "",
    "### What you need",
    "- **Deploy a contract:** ~0.02 ETH",
    "- **Run 10 transactions:** ~0.01 ETH",
    "- **Full integration test:** ~0.05 ETH",
    "",
    "### Check balance after funding",
    "```",
    `check_wallet_balance({ address: "${addr}", network: "sepolia" })`,
    "```",
  ].join("\n");
}
