# MCP Server — Deployment & Usage Guide

How to run the fhEVM MCP server and connect it to your AI assistant.

---

## What Is the MCP Server?

MCP (Model Context Protocol) is the standard that lets AI coding assistants use real tools — not just read documentation. When you connect this server, your AI can:

- Create a complete Hardhat project for you
- Check your wallet balance and get faucet links
- Look up all Sepolia protocol addresses and confidential token wrappers
- Run `npx hardhat compile` and explain any errors
- Deploy your contract to Sepolia using your key from the MCP config
- Verify contracts on Etherscan automatically
- Generate encryption code for any specific contract + address
- Check ACL permissions on-chain
- Decode any fhEVM error in real time

The server runs locally on your machine. Your keys never leave your machine.

---

## Prerequisites

You need:

- **Node.js 18+** — check with `node --version`
- **An AI assistant that supports MCP** — Claude Desktop, Cursor, Windsurf, Claude Code CLI, or Cline

Optional (for deploy/test tools):
- `FHEVM_PRIVATE_KEY` — a Sepolia wallet private key
- `FHEVM_RPC_URL` — Sepolia RPC URL (free at https://blastapi.io or https://alchemy.com)

---

## Option A — Use via npx (No Installation)

Simplest approach. The config references `npx` directly and downloads the server on first use.

Skip to the configuration section for your AI tool below.

---

## Option B — Install Globally

```bash
npm install -g @just-jelly/mcp-server
```

Then use `fhevm-mcp` instead of `npx -y @just-jelly/mcp-server` in your config.

---

## Option C — Run from Source (This Repo)

```bash
cd zama-fhevm-skill/mcp-server
pnpm install
pnpm run build
node dist/index.js
```

The server starts and waits for input on stdin.

---

## Connecting to Your AI Assistant

### Standard Config Block

Every AI tool uses the same JSON structure. The two key fields:

```json
{
  "mcpServers": {
    "fhevm": {
      "command": "npx",
      "args": ["-y", "@just-jelly/mcp-server"],
      "env": {
        "FHEVM_PRIVATE_KEY": "0x_your_deployer_private_key",
        "FHEVM_RPC_URL":     "https://eth-sepolia.public.blastapi.io",
        "ETHERSCAN_API_KEY": "optional_for_auto_verify"
      }
    }
  }
}
```

> **Why these field names?**
> `FHEVM_PRIVATE_KEY` and `FHEVM_RPC_URL` are scoped specifically to this server — they won't conflict with other MCP servers or system variables. The server also accepts the legacy `PRIVATE_KEY` / `SEPOLIA_RPC_URL` as fallbacks.

> **You never need a `.env` file** in your Hardhat project. When you run `deploy_contract`, the server automatically forwards `FHEVM_PRIVATE_KEY` as `PRIVATE_KEY` to the Hardhat subprocess.

---

### Avoiding hardcoded keys in config files

If you prefer not to paste your private key directly into the JSON config, use a wrapper script:

**`~/fhevm-mcp.sh`:**
```bash
#!/bin/bash
# Inherits FHEVM_PRIVATE_KEY and FHEVM_RPC_URL from your shell environment
exec npx -y @just-jelly/mcp-server
```

Make it executable: `chmod +x ~/fhevm-mcp.sh`

Then in your MCP config, change the command:
```json
{
  "mcpServers": {
    "fhevm": {
      "command": "/bin/bash",
      "args": ["/Users/yourname/fhevm-mcp.sh"]
    }
  }
}
```

And export vars in your shell profile (`~/.zshrc` or `~/.bashrc`):
```bash
export FHEVM_PRIVATE_KEY="0x_your_deployer_private_key"
export FHEVM_RPC_URL="https://eth-sepolia.public.blastapi.io"
```

---

### Claude Desktop

**1. Open the config file:**

| Platform | Path |
|---|---|
| macOS | `~/Library/Application Support/Claude/claude_desktop_config.json` |
| Windows | `%APPDATA%\Claude\claude_desktop_config.json` |
| Linux | `~/.config/Claude/claude_desktop_config.json` |

**2. Add this config:**

```json
{
  "mcpServers": {
    "fhevm": {
      "command": "npx",
      "args": ["-y", "@just-jelly/mcp-server"],
      "env": {
        "FHEVM_PRIVATE_KEY": "0x_your_deployer_private_key",
        "FHEVM_RPC_URL":     "https://eth-sepolia.public.blastapi.io",
        "ETHERSCAN_API_KEY": "optional_for_auto_verify"
      }
    }
  }
}
```

**3. Restart Claude Desktop.**

You'll see a **hammer icon** (🔨) in the chat input box. Click it to see all 34 fhEVM tools.

**4. Test it:**
```
You: Show me the Sepolia fhEVM network config
Claude: [calls get_network_config]
        Here are all the Sepolia addresses and SDK initialization code...

You: Check my wallet balance
Claude: [calls check_wallet_balance]
        ✅ 0.24 ETH — sufficient for deployment
```

---

### Claude Code (terminal CLI)

```bash
claude mcp add fhevm -- npx -y @just-jelly/mcp-server
claude mcp set-env fhevm FHEVM_PRIVATE_KEY  0x_your_deployer_private_key
claude mcp set-env fhevm FHEVM_RPC_URL      https://eth-sepolia.public.blastapi.io
claude mcp set-env fhevm ETHERSCAN_API_KEY  your_etherscan_key
```

---

### Cursor

**1. Create `.cursor/mcp.json` in your project root:**

```json
{
  "mcpServers": {
    "fhevm": {
      "command": "npx",
      "args": ["-y", "@just-jelly/mcp-server"],
      "env": {
        "FHEVM_PRIVATE_KEY": "0x_your_deployer_private_key",
        "FHEVM_RPC_URL":     "https://eth-sepolia.public.blastapi.io"
      }
    }
  }
}
```

**2.** Go to Cursor Settings → Features → MCP → Enable.

**3.** Reload Cursor. The server connects automatically.

---

### Windsurf

**1. Open Windsurf settings** → search for "MCP" → "Add MCP Server"

**Or** edit `~/.codeium/windsurf/mcp_config.json`:

```json
{
  "mcpServers": {
    "fhevm": {
      "command": "npx",
      "args": ["-y", "@just-jelly/mcp-server"],
      "env": {
        "FHEVM_PRIVATE_KEY": "0x_your_deployer_private_key",
        "FHEVM_RPC_URL":     "https://eth-sepolia.public.blastapi.io"
      }
    }
  }
}
```

---

### OpenAI Codex CLI

Edit `~/.codex/config.json`:

```json
{
  "mcpServers": {
    "fhevm": {
      "command": "npx",
      "args": ["-y", "@just-jelly/mcp-server"],
      "env": {
        "FHEVM_PRIVATE_KEY": "0x_your_deployer_private_key",
        "FHEVM_RPC_URL":     "https://eth-sepolia.public.blastapi.io"
      }
    }
  }
}
```

---

### Cline (VS Code Extension)

**1. Open VS Code** → Cline extension sidebar → Settings icon → MCP Servers → Add

**2. Enter:**
- Name: `fhevm`
- Command: `npx`
- Args: `-y @just-jelly/mcp-server`
- Add env vars: `FHEVM_PRIVATE_KEY` and `FHEVM_RPC_URL`

---

## Verifying It Works

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}' \
| node zama-fhevm-skill/mcp-server/dist/index.js 2>/dev/null
```

List all 32 tools:
```bash
printf '%s\n%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' \
| node zama-fhevm-skill/mcp-server/dist/index.js 2>/dev/null | python3 -m json.tool | grep '"name"'
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `FHEVM_PRIVATE_KEY` | For deployment | `0x...` format — deployer wallet private key |
| `FHEVM_RPC_URL` | Optional | Override default Sepolia RPC (`https://eth-sepolia.public.blastapi.io`) |
| `ETHERSCAN_API_KEY` | For verification | Enables auto-verify after deploy + `verify_on_etherscan` tool |
| `PRIVATE_KEY` | Legacy fallback | Accepted if `FHEVM_PRIVATE_KEY` is not set |
| `SEPOLIA_RPC_URL` | Legacy fallback | Accepted if `FHEVM_RPC_URL` is not set |

> **Security:** Never commit your private key. Use a dedicated deployer wallet with only testnet ETH — not your main wallet. The MCP server runs entirely locally and makes no external calls except to Sepolia RPC for blockchain reads.

---

## How Each Tool Works

### Tools That Run Locally (No Network Needed)

| Tool | What happens |
|---|---|
| `scaffold_fhevm_project` | Creates files on your disk |
| `generate_hardhat_config` | Returns hardhat.config.ts |
| `generate_vite_config` | Returns vite.config.ts |
| `setup_mcp_config` | Returns JSON config for your AI tool |
| `get_faucet_links` | Returns faucet table from constants |
| `encrypt_value` | Generates TypeScript code |
| `encrypt_multiple_values` | Generates TypeScript code |
| `explain_acl_pattern` | Returns Solidity code examples |
| `generate_confidential_contract` | Returns complete `.sol` source |
| `generate_fhevm_test` | Returns TypeScript test file |
| `generate_frontend_dapp` | Returns complete React dApp |
| `decode_fhevm_error` | Pattern-matches error string, returns fix |
| `get_network_config` | Returns config from local constants |
| `get_protocol_addresses` | Returns full Sepolia address book |
| `get_confidential_wrapper_code` | Returns wrapper interaction code |
| `watch_decryption_callback` | Returns polling script + test pattern |
| `estimate_fhe_gas` | Returns gas table from constants |
| `verify_fhevm_contract` | Reads your `.sol` file, runs static checks |
| `explain_fhe_type` | Returns type reference |
| `explain_coprocessor` | Returns architecture diagram |
| `get_fhevm_tutorial` | Returns step-by-step tutorial |
| `check_dependencies` | Reads package.json, returns issues |

### Tools That Run Shell Commands (Needs Hardhat Project)

| Tool | Shell command run | Env vars forwarded |
|---|---|---|
| `compile_solidity` | `npx hardhat compile` | — |
| `deploy_contract` | `npx hardhat run scripts/deploy.ts --network sepolia` | `PRIVATE_KEY`, `SEPOLIA_RPC_URL` |
| `run_hardhat_tests` | `npx hardhat test` | `PRIVATE_KEY` |
| `verify_on_etherscan` | `npx hardhat verify --network sepolia` | `ETHERSCAN_API_KEY` |

### Tools That Call the Blockchain (Needs RPC)

| Tool | What it queries |
|---|---|
| `check_acl_permission` | Calls `ACL.isAllowed(handle, address)` on Sepolia |
| `check_wallet_balance` | Calls `provider.getBalance(address)` on Sepolia |
| `get_encrypted_balance` | Calls `contract.balanceOf(address)` |
| `read_contract_state` | Calls any view function |

---

## Typical AI Session Flow

```
You: Set me up to deploy on Sepolia

AI: [setup_mcp_config({ tool: "cursor" })]
    Here's your .cursor/mcp.json — add your FHEVM_PRIVATE_KEY in the env block.

You: Check if I have enough ETH

AI: [check_wallet_balance]
    ✅ 0.24 ETH — sufficient for deployment

You: Start a new confidential token project called "PrivateCoin"

AI: [scaffold_fhevm_project — template: confidential-token]
    ✅ Created ./private-coin/ with contracts, tests, deploy script

You: Deploy to Sepolia

AI: [compile_solidity → deploy_contract]
    ✅ Deployed to: 0x1234...5678

You: Verify the source on Etherscan

AI: [verify_on_etherscan({ contractAddress: "0x1234...5678" })]
    ✅ Verified — https://sepolia.etherscan.io/address/0x1234...5678#code

You: What confidential tokens can I interact with on Sepolia?

AI: [get_protocol_addresses({ category: "confidential-wrappers" })]
    cUSDCMock (0x7c5BF...), cUSDTMock (0x4E7B...), cWETHMock (0x4620...)...

You: I'm getting "ACL: Not allowed"

AI: [decode_fhevm_error]
    Root cause: Missing FHE.allowThis() after ciphertext assignment.
    Fix: Add FHE.allowThis(_balances[user]) after every = assignment.
```

---

## Adding the AI Framework Rules

Along with the MCP server, drop these files into your project for even better AI assistance:

```bash
# Copy Cursor rules (if using Cursor)
cp -r zama-fhevm-skill/.cursor your-project/.cursor

# Copy for Windsurf
cp zama-fhevm-skill/.windsurfrules your-project/.windsurfrules

# Copy for Copilot
cp zama-fhevm-skill/.github/copilot-instructions.md your-project/.github/

# Copy for Cline
cp -r zama-fhevm-skill/.clinerules your-project/.clinerules

# Copy for Claude Code
cp zama-fhevm-skill/CLAUDE.md your-project/CLAUDE.md
```

---

## Troubleshooting

### "Server not found" / No hammer icon in Claude

- Restart Claude Desktop after editing the config
- Validate JSON syntax: `node -e "require('fs').readFileSync('/path/to/config.json','utf8') && console.log('valid')"`

### "FHEVM_PRIVATE_KEY not set" on deploy

Add `FHEVM_PRIVATE_KEY` to the `env` block in your MCP config. Run `setup_mcp_config` to see the exact format for your AI tool.

### Server starts but deploy fails with no accounts

Check your `FHEVM_PRIVATE_KEY` starts with `0x` and is 32 bytes (64 hex characters after `0x`). Run `check_wallet_balance` to confirm the key is valid and funded.

### npx takes too long on first use

```bash
npm install -g @just-jelly/mcp-server
# Then in config: "command": "fhevm-mcp", "args": []
```

### Tools return errors about missing Hardhat project

Tools like `compile_solidity` need a `projectDir` pointing to a real Hardhat project. Run `scaffold_fhevm_project` first.

---

## Security Notes

- The MCP server runs **locally** — it does NOT send your code or private key to any external server
- The only external calls made are to Sepolia RPC (for blockchain reads)
- Use a **dedicated deployer wallet** with only testnet ETH
- The server has no authentication — only run it on your local machine
