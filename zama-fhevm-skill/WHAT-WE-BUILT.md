# What We Built — Zama fhEVM AI Agent Skill Package

> Zama Developer Program Season 2 — Bounty Track Submission
> Deadline: May 10, 2026 | Status: ✅ Complete & Published (v2.2.6)

---

## Overview

A **production-grade AI agent toolkit** for Zama's fhEVM — the first of its kind. It gives AI coding assistants (Claude, Cursor, Windsurf, Copilot, Cline) deep, accurate knowledge of fhEVM and real executable tools to build confidential smart contracts correctly.

### Why This Exists

AI coding agents hallucinate fhEVM code constantly. The top failure modes:

| What AI gets wrong | How often |
|---|---|
| Missing `FHE.allowThis()` after ciphertext assignment | Every generated contract |
| Using `if(ebool)` instead of `FHE.select()` | Every conditional |
| Uninitialized mapping slots → `bytes32(0)` crash | Every mapping |
| Reusing stale `inputProof` across transactions | Every frontend |
| Wrong chai version (v5 breaks fhEVM plugin) | Every test setup |
| Wrong `PRIVATE_KEY` location (project .env vs MCP config) | Every deployment attempt |

This package solves all of that across all major AI tools simultaneously.

---

## The Three Deliverables

---

### Deliverable 1 — fhEVM MCP Server

**Published:** `@just-jelly/mcp-server` on npm
**Version:** v2.2.6
**Location:** `mcp-server/`

A TypeScript [Model Context Protocol](https://modelcontextprotocol.io) server — the standard that lets AI agents use real tools, not just read documentation.

#### 32 Tools (All Working)

| # | Tool | What It Does |
|---|---|---|
| 1 | `list_tools` | List all 32 tools |
| 2 | `setup_mcp_config` | Generate exact MCP config JSON for any AI tool, with FHEVM_PRIVATE_KEY + FHEVM_RPC_URL fields |
| 3 | `check_wallet_balance` | Check ETH balance — auto-derives address from FHEVM_PRIVATE_KEY |
| 4 | `get_faucet_links` | All 5 Sepolia faucets with daily limits |
| 5 | `get_protocol_addresses` | Full Sepolia address book: core fhEVM, tokens, 8 cToken wrappers, staking, governance, fees |
| 6 | `verify_on_etherscan` | Verify deployed contract source (uses ETHERSCAN_API_KEY from config) |
| 7 | `watch_decryption_callback` | Polling script + test pattern for FHE.requestDecryption() callbacks |
| 8 | `get_confidential_wrapper_code` | TypeScript for mint→wrap→transfer→balance on any cToken wrapper |
| 9 | `scaffold_fhevm_project` | Create complete Hardhat project from 4 templates |
| 10 | `generate_hardhat_config` | Generate hardhat.config.ts with all correct settings |
| 11 | `generate_vite_config` | Generate Vite config with REQUIRED CORS headers for WASM |
| 12 | `check_dependencies` | Scan package.json for fhEVM dependency errors |
| 13 | `compile_solidity` | Compile with fhEVM error explanations |
| 14 | `deploy_contract` | Deploy to Sepolia — FHEVM_PRIVATE_KEY forwarded automatically, no .env needed |
| 15 | `run_hardhat_tests` | Run tests with fhEVM-specific failure analysis |
| 16 | `generate_confidential_contract` | 9 production patterns: token/vault/voting/auction/payroll/lending/identity/game/erc7984 |
| 17 | `generate_fhevm_test` | Test boilerplate with encrypt/decrypt patterns |
| 18 | `generate_frontend_dapp` | Complete React dApp with CORS config, singleton instance, balance + transfer UI |
| 19 | `encrypt_value` | Full frontend + Node.js encryption code for any type |
| 20 | `encrypt_multiple_values` | Pack multiple values into one proof |
| 21 | `get_encrypted_balance` | Read handle + complete re-encryption frontend code |
| 22 | `read_contract_state` | Call any view function on deployed contract |
| 23 | `check_acl_permission` | Live ACL status check on Sepolia ACL contract |
| 24 | `explain_acl_pattern` | 6 ACL patterns with production Solidity code |
| 25 | `verify_fhevm_contract` | Static analysis — finds fhEVM bugs before deploy |
| 26 | `decode_fhevm_error` | Decode any error → root cause + exact fix (30+ patterns) |
| 27 | `get_network_config` | All network addresses + SDK initialization code |
| 28 | `estimate_fhe_gas` | Gas cost model + optimization strategies |
| 29 | `get_fhevm_tutorial` | 10 step-by-step tutorials |
| 30 | `explain_fhe_type` | Deep reference for every FHE type |
| 31 | `explain_coprocessor` | Architecture diagram, async flow, gas model |
| 32 | `explain_erc7984` | ERC-7984 standard, IConfidentialERC20 interface, OZ fhevm-contracts, wrap/unwrap, events, testing, migration |

#### Private Key Design

The server uses `FHEVM_PRIVATE_KEY` (and `FHEVM_RPC_URL`) from the MCP config `env` block. When deploy tools run `npx hardhat`, they automatically forward these as `PRIVATE_KEY` / `SEPOLIA_RPC_URL`. Users never need a `.env` file in their project — one config, everything works.

#### Technical Stack

```
Runtime:       Node.js ≥ 18, TypeScript ESM
Protocol:      MCP stdio transport (JSON-RPC 2.0)
SDK:           @modelcontextprotocol/sdk ^1.12.0
Validation:    Zod ^3.x (all tool inputs typed and validated)
Chain access:  ethers ^6.x (ACL checks, balance reads, wallet derivation)
Build output:  dist/ (compiled JS + .d.ts + source maps)
```

---

### Deliverable 2 — Multi-Framework AI Rules Package

Rules files for every major AI coding tool.

#### Files Created

| File | Target | Size |
|---|---|---|
| `SKILL.md` | Claude Code skill | 900+ lines |
| `CLAUDE.md` | Claude Code project | ~200 lines |
| `AGENTS.md` | OpenAI Codex | ~290 lines |
| `.cursor/rules/fhevm-core.mdc` | Cursor — always active | ~120 lines |
| `.cursor/rules/fhevm-solidity.mdc` | Cursor — `**/*.sol` | ~130 lines |
| `.cursor/rules/fhevm-frontend.mdc` | Cursor — `src/**/*.{ts,tsx}` | ~140 lines |
| `.cursor/rules/fhevm-testing.mdc` | Cursor — `**/*.test.{ts,js}` | ~110 lines |
| `.windsurfrules` | Windsurf | ~130 lines |
| `.github/copilot-instructions.md` | GitHub Copilot | ~133 lines |
| `.clinerules/fhevm.md` | Cline / RooCode | ~183 lines |

#### What the Rules Cover

Every rules file covers the same 10 critical topics:

1. **ACL — `FHE.allowThis()` after every assignment**
2. **External input verification** — `FHE.fromExternal()` before use
3. **No `if(ebool)`** — always `FHE.select()`
4. **Mapping initialization** — check `unwrap == 0` before first op
5. **`evmVersion: "cancun"`** — required in Hardhat config
6. **Network config inheritance** — SepoliaFHEVMConfig vs ZamaEthereumConfig
7. **chai@^4 only** — v5 breaks the Hardhat plugin
8. **Plugin first import** — `@fhevm/hardhat-plugin` must be first
9. **Plaintext divisors only** — `FHE.div(a, 100)` not `FHE.div(a, b)`
10. **Fresh proofs per transaction** — never reuse `inputProof`

---

### Deliverable 3 — fhEVM Error Decoder

**Files:** `errors/ERRORS.md` + integrated into MCP `decode_fhevm_error` tool

| Category | Errors Covered |
|---|---|
| ACL / Access Control | 6 errors |
| Handle / Zero Handle | 4 errors |
| Input Proof / ZK Verification | 3 errors |
| Hardhat / Compilation | 4 errors |
| Solidity Type Errors | 3 errors |
| Frontend / SDK (WASM, relayer) | 4 errors |
| Testing (chai, hre.fhevm) | 3 errors |
| Decryption Callback | 2 errors |
| **Total** | **30+ with exact fixes** |

---

## Project Structure

```
zama-fhevm-skill/
├── README.md
├── WHAT-WE-BUILT.md
├── SUBMISSION.md
├── DEPLOYMENT.md
├── SKILL.md                          # Claude Code skill (900+ lines)
├── CLAUDE.md                         # Claude Code project instructions
├── AGENTS.md                         # OpenAI Codex instructions
│
├── .cursor/rules/
│   ├── fhevm-core.mdc
│   ├── fhevm-solidity.mdc
│   ├── fhevm-frontend.mdc
│   └── fhevm-testing.mdc
│
├── .windsurfrules
├── .github/copilot-instructions.md
├── .clinerules/fhevm.md
│
├── errors/
│   └── ERRORS.md                     # 30+ error catalog
│
└── mcp-server/                       # @just-jelly/mcp-server v2.2.6
    ├── package.json
    ├── tsconfig.json
    ├── README.md
    ├── dist/                         # Compiled output
    └── src/
        ├── index.ts                  # 32 tools registered
        ├── config/networks.ts        # Sepolia/mainnet/localhost
        ├── tools/
        │   ├── wallet.ts             # setup_mcp_config, check_wallet_balance, get_faucet_links
        │   ├── protocol.ts           # get_protocol_addresses, verify_on_etherscan,
        │   │                         # watch_decryption_callback, get_confidential_wrapper_code
        │   ├── scaffold.ts           # scaffold_fhevm_project
        │   ├── generate.ts           # 8 contract patterns
        │   ├── errors.ts             # 30+ error patterns
        │   ├── acl.ts                # ACL check + patterns
        │   ├── verify.ts             # static analysis
        │   ├── encrypt.ts            # encryption guide
        │   ├── read.ts               # balance reading
        │   ├── deploy.ts             # deployment (FHEVM_PRIVATE_KEY forwarding)
        │   ├── test.ts               # test runner
        │   ├── compile.ts            # compiler
        │   ├── frontend.ts           # frontend + hardhat + vite + deps
        │   ├── tutorial.ts           # tutorials + type reference + coprocessor
        │   └── listtools.ts          # list all tools
        └── utils/
            ├── fhevm.ts              # ethers provider context
            └── exec.ts               # shell exec (supports env var injection)
```

---

## Comparison vs Prior Work

| Feature | Prior Work | This Package |
|---|---|---|
| SKILL.md | Basic 200-line intro | 900+ lines, all concepts |
| MCP Server | ❌ None | ✅ 32 real tools |
| Wallet + key management | ❌ None | ✅ FHEVM_PRIVATE_KEY in config, no .env needed |
| Protocol address book | ❌ None | ✅ Full Sepolia: 8 cToken wrappers + staking + governance |
| Cursor Rules | ❌ None | ✅ 4 context-aware rules |
| Windsurf | ❌ None | ✅ Complete |
| Copilot | ❌ None | ✅ Complete |
| Cline | ❌ None | ✅ Complete |
| Error Decoder | ❌ None | ✅ 30+ errors with fixes |
| Contract Templates | ❌ None | ✅ 8 production patterns |
| Static Analysis | ❌ None | ✅ Automated verification |
| Gas Guidance | ❌ None | ✅ Full cost model |
| Live Network Calls | ❌ None | ✅ ACL checks, balance reads |
| Etherscan Verification | ❌ None | ✅ Auto-verify after deploy |

---

## License

BSD-3-Clause-Clear — same as Zama's fhEVM codebase.
