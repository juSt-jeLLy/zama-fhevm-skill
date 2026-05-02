# Zama fhEVM AI Agent Skill Package

A production-grade toolkit giving AI coding agents deep knowledge and real tools for building confidential smart contracts on [Zama's fhEVM](https://docs.zama.org/protocol).

Built for the **Zama Developer Program Season 2 — Bounty Track**.

---

## What's Inside

```
zama-fhevm-skill/
├── SKILL.md                          # Claude Code skill — comprehensive fhEVM guide (900+ lines)
├── CLAUDE.md                         # Claude Code project instructions (all 32 tools)
├── AGENTS.md                         # OpenAI Codex agent instructions (all 32 tools)
├── .cursor/rules/
│   ├── fhevm-core.mdc               # Always-active core rules (alwaysApply: true)
│   ├── fhevm-solidity.mdc           # Solidity patterns (*.sol files)
│   ├── fhevm-frontend.mdc           # Frontend patterns (src/**/*.{ts,tsx})
│   └── fhevm-testing.mdc            # Test patterns (**/*.test.{ts,js})
├── .windsurfrules                    # Windsurf AI rules (32 tools + all addresses)
├── .github/copilot-instructions.md  # GitHub Copilot rules (full tool table)
├── .clinerules/fhevm.md             # Cline / RooCode rules (every tool with examples)
├── errors/
│   └── ERRORS.md                    # Complete error catalog (55+ errors, 13 categories)
└── mcp-server/                      # TypeScript MCP server (v2.2.6, 32 tools)
    ├── package.json                 # @just-jelly/mcp-server
    ├── tsconfig.json
    ├── README.md
    └── src/
        ├── index.ts                 # 32 MCP tools registered
        ├── config/networks.ts       # Sepolia / mainnet / local configs
        ├── tools/
        │   ├── wallet.ts            # setup_mcp_config, check_wallet_balance, get_faucet_links
        │   ├── protocol.ts          # get_protocol_addresses, verify_on_etherscan,
        │   │                        # watch_decryption_callback, get_confidential_wrapper_code
        │   ├── scaffold.ts          # scaffold_fhevm_project
        │   ├── compile.ts           # compile_solidity
        │   ├── deploy.ts            # deploy_contract (FHEVM_PRIVATE_KEY auto-forwarded)
        │   ├── encrypt.ts           # encrypt_value, encrypt_multiple_values
        │   ├── read.ts              # get_encrypted_balance, read_contract_state
        │   ├── acl.ts               # check_acl_permission, explain_acl_pattern
        │   ├── test.ts              # run_hardhat_tests
        │   ├── verify.ts            # verify_fhevm_contract
        │   ├── generate.ts          # generate_confidential_contract, generate_fhevm_test
        │   ├── frontend.ts          # generate_frontend_dapp, generate_hardhat_config,
        │   │                        # generate_vite_config, check_dependencies
        │   ├── tutorial.ts          # get_fhevm_tutorial, explain_fhe_type, explain_coprocessor
        │   ├── listtools.ts         # list_tools
        │   └── errors.ts            # decode_fhevm_error (40+ patterns, all Solidity custom errors)
        └── utils/
            ├── fhevm.ts             # ethers provider + wallet context
            └── exec.ts              # shell exec helpers (env var forwarding)
```

---

## Three Deliverables

### 1. fhEVM MCP Server (v2.2.6)

A TypeScript [Model Context Protocol](https://modelcontextprotocol.io) server published as `@just-jelly/mcp-server` — **32 production tools**:

| Category | Tools |
|---|---|
| **Meta** | `list_tools` |
| **Wallet & Config** | `setup_mcp_config`, `check_wallet_balance`, `get_faucet_links` |
| **Protocol** | `get_protocol_addresses`, `verify_on_etherscan`, `watch_decryption_callback`, `get_confidential_wrapper_code` |
| **Project Setup** | `scaffold_fhevm_project`, `generate_hardhat_config`, `generate_vite_config`, `check_dependencies` |
| **Compile & Deploy** | `compile_solidity`, `deploy_contract`, `run_hardhat_tests` |
| **Code Generation** | `generate_confidential_contract`, `generate_fhevm_test`, `generate_frontend_dapp` |
| **Encryption** | `encrypt_value`, `encrypt_multiple_values`, `get_encrypted_balance`, `read_contract_state` |
| **ACL** | `check_acl_permission`, `explain_acl_pattern` |
| **Analysis & Errors** | `verify_fhevm_contract`, `decode_fhevm_error` |
| **Network & Gas** | `get_network_config`, `estimate_fhe_gas` |
| **Tutorials** | `get_fhevm_tutorial`, `explain_fhe_type`, `explain_coprocessor`, `explain_erc7984` |

#### Private Key — The Right Way

Your deployer key lives in the MCP config `env` block — never in a project `.env` file. Every deploy tool automatically uses it:

```json
{
  "mcpServers": {
    "fhevm": {
      "command": "npx",
      "args": ["-y", "@just-jelly/mcp-server"],
      "env": {
        "FHEVM_PRIVATE_KEY": "0x_your_deployer_private_key",
        "FHEVM_RPC_URL":     "https://eth-sepolia.public.blastapi.io",
        "ETHERSCAN_API_KEY": "optional_for_auto_verification"
      }
    }
  }
}
```

> **Tip:** If you prefer not to paste your key into a config file, set `FHEVM_PRIVATE_KEY` in your shell profile (`~/.zshrc`) and use a wrapper script. See [DEPLOYMENT.md](./DEPLOYMENT.md#avoiding-hardcoded-keys).

| Platform | Config file path |
|---|---|
| **Claude Desktop (Mac)** | `~/Library/Application Support/Claude/claude_desktop_config.json` |
| **Claude Desktop (Win)** | `%APPDATA%\Claude\claude_desktop_config.json` |
| **Cursor** | `.cursor/mcp.json` in project root |
| **Windsurf** | `~/.codeium/windsurf/mcp_config.json` |
| **Codex CLI** | `~/.codex/config.json` |
| **Cline** | Cline sidebar → Settings → MCP Servers |

#### Build from Source

```bash
cd mcp-server
pnpm install
pnpm run build
node dist/index.js
```

---

### 2. Multi-Framework AI Rules Package

Rules files for every major AI coding assistant — all enforcing the same critical fhEVM correctness patterns, formatted for each tool's specification.

Every rules file in v2.2.6 includes:
- Full MCP config block with `FHEVM_PRIVATE_KEY` + `FHEVM_RPC_URL` env fields
- Complete reference for all 32 tools with call signatures
- Error → MCP tool mapping table
- All 10 critical Solidity rules with code examples

#### Cursor (`.cursor/rules/`)

| File | Applies To | Key Content |
|---|---|---|
| `fhevm-core.mdc` | Always active | Full 32-tool MCP config with FHEVM_PRIVATE_KEY |
| `fhevm-solidity.mdc` | `**/*.sol` files | Complete contract patterns, hardhat config |
| `fhevm-frontend.mdc` | `src/**/*.{ts,tsx,js,jsx}` | SDK singleton, encryption, re-encryption, cToken wrappers |
| `fhevm-testing.mdc` | `**/*.test.{ts,js}` | Test encrypt/decrypt, callback test, decryption polling |

#### Windsurf — `.windsurfrules`
Full 32-tool listing, all 5 cToken addresses, complete MCP config with env fields.

#### GitHub Copilot — `.github/copilot-instructions.md`
Complete tool table with all 32 call signatures, full error → tool mapping.

#### Cline / RooCode — `.clinerules/fhevm.md`
Every tool with example call signatures, type matching table, error → tool reference.

#### OpenAI Codex — `AGENTS.md`
Full tool reference with every call signature, complete contract template.

#### Claude Code — `CLAUDE.md` + `SKILL.md`
`CLAUDE.md`: Tool-by-tool documentation with descriptions and example prompts.
`SKILL.md`: 900+ line comprehensive guide with full API reference, tutorials, complete examples.

---

### 3. fhEVM Error Decoder

`errors/ERRORS.md` — 55+ fhEVM errors across 13 categories, each with:
- Actual Solidity revert string or custom error name
- Root cause explanation
- Exact code fix with working Solidity/TypeScript
- Prevention rule

**Sources:** fhEVM Solidity contract source (`FHE.sol`, `ACL.sol`, `InputVerifier.sol`), Zama docs, real deployment experience.

**Real Solidity custom errors from fhEVM contracts:**
- `InputLengthAbove64Bytes(uint256 inputLength)` — ciphertext too long for type
- `InputLengthAbove128Bytes(uint256 inputLength)` — ciphertext too long for euint128
- `InputLengthAbove256Bytes(uint256 inputLength)` — ciphertext too long for euint256
- `HandlesAlreadySavedForRequestID()` — duplicate decryption request
- `NoHandleFoundForRequestID()` — wrong requestId in callback
- `InvalidKMSSignatures()` — KMS signature bundle invalid
- `UnsupportedHandleType()` — corrupted or manually constructed handle

Also integrated into `decode_fhevm_error` MCP tool (40+ patterns) for real-time decoding.

---

## Why This Matters

AI coding agents hallucinate fhEVM code constantly. The top failure modes:

1. **Missing `FHE.allowThis()`** — most common bug. ACL permissions must be re-granted after every ciphertext assignment or next tx reverts with `ACL: Not allowed`.
2. **Wrong if() usage** — `ebool` is not `bool`. Cannot write `if (FHE.ge(a, b))`.
3. **Uninitialized mappings** — `bytes32(0)` as FHE operand causes immediate revert.
4. **Stale/reused proofs** — encrypted inputs are bound to `(contractAddress, msg.sender)`. Reusing a proof fails ZK verification.
5. **Missing CORS headers** — fhEVM WASM requires `SharedArrayBuffer`, needs specific CORS headers.
6. **FHE.sub underflow** — wraps around silently, doesn't revert. Must guard with FHE.ge().
7. **Encrypted divisors** — `FHE.div(a, b)` where b is euintXX is unsupported.
8. **Cross-contract handles** — must call `FHE.allowTransient()` before passing handles.

---

## The 10 Laws of fhEVM

1. **`FHE.allowThis()` after every assignment** — without this, next tx fails with `ACL: Not allowed`
2. **Convert external inputs** — `euint64 v = FHE.fromExternal(enc, proof)` before any FHE operation
3. **No `if()` on `ebool`** — use `FHE.select(condition, a, b)` for all branching
4. **Initialize mappings** — check `euint64.unwrap(x) == 0` before first FHE operation
5. **evmVersion: "cancun"** — required in hardhat.config.ts
6. **Correct config contract** — `is SepoliaFHEVMConfig` for Sepolia, `is ZamaEthereumConfig` for mainnet
7. **chai@^4 only** — chai v5 breaks `@fhevm/hardhat-plugin`
8. **Plugin first import** — `@fhevm/hardhat-plugin` must be the first import in hardhat.config.ts
9. **Plaintext divisors only** — `FHE.div(a, 100)` not `FHE.div(a, b)`
10. **Fresh proofs per tx** — never reuse `inputProof` from a previous transaction

---

## Sepolia Testnet Addresses

### Core fhEVM Contracts

| Contract | Address |
|---|---|
| ACL | `0x687820221192C5B662b25367F70076A37bc79b6c` |
| KMS Verifier | `0x1364cBBf2cDF5032C47d8226a6f6FBD2AFCDacAC` |
| Input Verifier | `0xbc91f3daD1A5F19F8390c400196e58073B6a0BC4` |
| Chain ID | `11155111` |
| RPC | `https://eth-sepolia.public.blastapi.io` |
| Relayer | `https://relayer.testnet.zama.cloud` |

### Confidential Token Wrappers (Mock — freely mintable underlying)

| Symbol | Wrapper Address |
|---|---|
| `cUSDCMock` | `0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639` |
| `cUSDTMock` | `0x4E7B06D78965594eB5EF5414c357ca21E1554491` |
| `cWETHMock` | `0x46208622DA27d91db4f0393733C8BA082ed83158` |
| `cBRONMock` | `0xaa5612FA27c927a0c7961f5AEFEE5ba3A0F9C891` |
| `cZAMAMock` | `0xf2D628d2598aF4eAF94CB76a437Ff86CA78FfbFB` |
| `ctGBPMock` | `0xfCE5c7069c5525eF6c8C2b2E35A745bA20a2F7CC` |
| `cXAUtMock` | `0xe4FcF848739845BC81Dee1d5352cf3844F0a60C7` |

Run `get_protocol_addresses` for the full book including staking, governance, and fee contracts.

---

## Comparison with Prior Work

| Feature | Makabeez/fhevm-skill | This Package |
|---|---|---|
| SKILL.md coverage | Basic intro | 900+ lines, all patterns |
| MCP server | ❌ None | ✅ 32 real tools |
| Wallet + config tools | ❌ None | ✅ setup_mcp_config, check_balance, faucets |
| Protocol address book | ❌ None | ✅ Full Sepolia book + 8 cToken wrappers |
| Cursor rules | ❌ None | ✅ 4 context-sensitive .mdc rules |
| Windsurf | ❌ None | ✅ Complete |
| Copilot | ❌ None | ✅ Complete with full tool table |
| Cline | ❌ None | ✅ Complete with example calls |
| OpenAI Codex | ❌ None | ✅ AGENTS.md with all 32 tools |
| Error decoder | ❌ None | ✅ 55+ errors, 13 categories, real Solidity custom errors |
| Contract templates | ❌ None | ✅ 9 production patterns |
| Static analysis | ❌ None | ✅ Automated verification tool |
| Gas guidance | ❌ None | ✅ Full cost model per op |
| Etherscan verification | ❌ None | ✅ Auto-verify after deploy |
| Decryption callback | ❌ None | ✅ watch_decryption_callback with polling script |
| Frontend dApp | ❌ None | ✅ Complete React dApp generator |

---

## License

BSD-3-Clause-Clear — same as Zama's fhEVM codebase.

## Links

- [Zama Protocol Docs](https://docs.zama.ai/protocol)
- [Sepolia Protocol Addresses](https://docs.zama.ai/protocol/protocol-apps/addresses/testnet/sepolia)
- [fhEVM GitHub](https://github.com/zama-ai/fhevm)
- [fhevm-solidity GitHub](https://github.com/zama-ai/fhevm-solidity)
- [Zama Community Forum](https://community.zama.org)
- [MCP Server on npm](https://www.npmjs.com/package/@just-jelly/mcp-server)
- [MCP Specification](https://modelcontextprotocol.io)
