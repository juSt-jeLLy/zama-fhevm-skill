# Zama fhEVM AI Agent Skill Package — Submission

**npm:** [`@just-jelly/mcp-server`](https://www.npmjs.com/package/@just-jelly/mcp-server) — **v2.2.6** — published May 2026
**GitHub:** https://github.com/juSt-jeLLy/zama-fhevm-skill

---

## What Was Built

A production-grade AI agent skill package for fhEVM — three parts that work together to give any AI coding assistant accurate fhEVM knowledge and real executable tools.

---

### Part 1 — MCP Server (npm package, live on npm)

An [MCP](https://modelcontextprotocol.io) server published to npm as `@just-jelly/mcp-server`. Any AI tool that supports MCP gains **32 real fhEVM tools** it can call.

```bash
npx -y @just-jelly/mcp-server
```

**Connect to any AI tool:**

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

Works with: Claude Desktop, Claude Code CLI, Cursor, Windsurf, OpenAI Codex, Cline.

> **Private key design:** `FHEVM_PRIVATE_KEY` lives in the MCP config `env` block — never in a project `.env` file. When deploy tools run Hardhat, the key is automatically forwarded.

**32 tools across 10 categories:**

| Category | Tools |
|---|---|
| **Meta** | `list_tools` |
| **Wallet & Config** | `setup_mcp_config`, `check_wallet_balance`, `get_faucet_links` |
| **Protocol** | `get_protocol_addresses`, `verify_on_etherscan`, `watch_decryption_callback`, `get_confidential_wrapper_code` |
| **Project Setup** | `scaffold_fhevm_project`, `generate_hardhat_config`, `generate_vite_config`, `check_dependencies` |
| **Compile & Deploy** | `compile_solidity`, `deploy_contract`, `run_hardhat_tests` |
| **Code Generation** | `generate_confidential_contract` (9 patterns: token/vault/voting/auction/payroll/lending/identity/game/**erc7984**), `generate_fhevm_test`, `generate_frontend_dapp` |
| **Encryption** | `encrypt_value`, `encrypt_multiple_values`, `get_encrypted_balance`, `read_contract_state` |
| **ACL** | `check_acl_permission`, `explain_acl_pattern` |
| **Analysis & Errors** | `verify_fhevm_contract`, `decode_fhevm_error` |
| **Network & Gas** | `get_network_config`, `estimate_fhe_gas` |
| **Tutorials** | `get_fhevm_tutorial`, `explain_fhe_type`, `explain_coprocessor`, **`explain_erc7984`** |

**v2.2.6 additions (this release — ERC-7984 + OZ Confidential Contracts):**
- `explain_erc7984` — new dedicated tool: 7 topics (overview, interface, oz-contracts, wrap-unwrap, events, testing, migration) covering the full ERC-7984 Confidential Fungible Token standard and all Zama OpenZeppelin Confidential Contracts (ConfidentialERC20Mintable, ConfidentialERC20WithErrors, ConfidentialERC20Wrapped, ConfidentialWETH, ConfidentialERC20Votes, ConfidentialVestingWallet, EncryptedErrors)
- `generate_confidential_contract` now supports **`pattern: "erc7984"`** — generates a production-ready standalone ERC-7984 implementation using `FHE.*` API with encrypted balances/allowances, dual transfer overloads (encrypted input + ZK proof, or pre-allowed handle), silent cap on insufficient balance (no revert = no info leak), PLACEHOLDER events, and `FHE.allowThis`/`FHE.allow` on every mutation
- Both additions directly address the bounty judging criterion: _"OpenZeppelin Confidential Contracts and ERC-7984 (confidential token standard — encrypted balances, private transfers, wrapping between ERC-7984 and ERC-20)"_

**v2.2.5 additions:**
- Fixed `FHEVM_RPC_URL` env var not forwarded to network tools
- Fixed `userDecryptEuint64` → `userDecryptEuint(FhevmType.euint64, ...)` API mismatch for `@fhevm/hardhat-plugin` v0.4.2
- `decode_fhevm_error` expanded to 55+ patterns, 13 categories, all fhEVM Solidity custom errors
- All rules files updated with full tool-by-tool MCP documentation

**v2.1.0 additions:**
- `setup_mcp_config` — generates exact config JSON for every AI tool
- `check_wallet_balance` — checks ETH balance, auto-derives address from `FHEVM_PRIVATE_KEY`
- `get_faucet_links` — all 5 Sepolia faucets with daily limits
- `get_protocol_addresses` — complete Sepolia address book: ACL, KMS, InputVerifier, Zama tokens, all 8 confidential token wrappers, staking, governance, fees
- `verify_on_etherscan` — auto-verify after deploy
- `watch_decryption_callback` — polling script + Hardhat test pattern for async FHE.requestDecryption()
- `get_confidential_wrapper_code` — TypeScript to mint, wrap, transfer, re-encrypt on any cToken wrapper

**v2.0.0 additions:**
- `get_fhevm_tutorial` — 10 step-by-step tutorials
- `explain_fhe_type` — full FHE type reference
- `explain_coprocessor` — architecture deep-dive
- `generate_frontend_dapp` — complete React dApp
- `generate_hardhat_config`, `generate_vite_config`, `check_dependencies`

**v1.0.0 (initial):**
- `scaffold_fhevm_project`, `compile_solidity`, `deploy_contract`, `encrypt_value`, `encrypt_multiple_values`, `get_encrypted_balance`, `read_contract_state`, `check_acl_permission`, `explain_acl_pattern`, `run_hardhat_tests`, `verify_fhevm_contract`, `generate_confidential_contract`, `generate_fhevm_test`, `decode_fhevm_error`, `get_network_config`, `estimate_fhe_gas`

---

### Part 2 — Multi-Framework AI Rules

Rules files for every major AI coding tool. Drop the right file into a project and the AI immediately stops hallucinating fhEVM code.

| File | Tool | Key Feature |
|---|---|---|
| `SKILL.md` (900+ lines) | Claude Code skill | Comprehensive guide with full API reference |
| `CLAUDE.md` | Claude Code project | Tool-by-tool MCP documentation with all 32 tools |
| `AGENTS.md` | OpenAI Codex | Full tool reference with every call signature |
| `.cursor/rules/fhevm-core.mdc` | Cursor | Always-active, full 32-tool MCP config |
| `.cursor/rules/fhevm-solidity.mdc` | Cursor | Activates on `*.sol` files |
| `.cursor/rules/fhevm-frontend.mdc` | Cursor | Activates on `src/**/*.{ts,tsx}` |
| `.cursor/rules/fhevm-testing.mdc` | Cursor | Activates on `*.test.{ts,js}` |
| `.windsurfrules` | Windsurf | Full 32-tool listing + all 5 cToken addresses |
| `.github/copilot-instructions.md` | GitHub Copilot | Complete tool table with call signatures |
| `.clinerules/fhevm.md` | Cline / RooCode | Every tool with example calls |

Every rules file includes:
- Full MCP config block with `FHEVM_PRIVATE_KEY` and `FHEVM_RPC_URL` env fields
- Complete tool reference (all 32 tools) with call signatures and descriptions
- Error → MCP tool mapping table
- All critical Solidity patterns

---

### Part 3 — fhEVM Error Decoder

`errors/ERRORS.md` — 55+ fhEVM errors across 13 categories with root cause, exact code fix, and prevention rule. Sourced from:
- Zama fhEVM Solidity contract source (`FHE.sol`, `ACL.sol`, `InputVerifier.sol`)
- Zama documentation and community forum
- Real deployment experience on Sepolia

**Error categories:**
1. ACL / Access Control Errors (6 errors)
2. Handle Errors (5 errors including `HandlesAlreadySavedForRequestID`, `NoHandleFoundForRequestID`, `UnsupportedHandleType`)
3. Input Proof / ZK Verification (3 errors including `InputLengthAbove64Bytes/128Bytes/256Bytes`, `InvalidKMSSignatures`)
4. Input Length / Type Errors — Solidity Custom Errors (4 errors, directly from fhEVM source)
5. Decryption / KMS / Callback Errors (5 errors)
6. Hardhat / Compilation Errors (6 errors)
7. Solidity Type Errors (5 errors)
8. Gas / Computation Errors (3 errors)
9. Frontend / SDK / WASM Errors (6 errors)
10. Testing Errors (4 errors)
11. Deployment / Network Errors (4 errors)
12. OpenZeppelin Confidential Contracts Errors (2 errors)
13. MCP Server / Config Errors (3 errors)

Also integrated into the MCP server's `decode_fhevm_error` tool (40+ patterns with real regex matching) for real-time decoding during development.

---

## Why It Matters

AI coding agents hallucinate fhEVM code constantly — every tested model fails these without explicit rules:

1. **Missing `FHE.allowThis()`** — single most common bug. `ACL: Not allowed` on next tx.
2. **`if(ebool)` instead of `FHE.select()`** — compile error.
3. **`bytes32(0)` as FHE operand** — immediate revert.
4. **Stale/reused `inputProof`** — ZK verification failure.
5. **Wrong `evmVersion`** — deployment failure.
6. **chai v5** — all hardhat matchers silently broken.
7. **Missing CORS headers** — fhEVM WASM never loads.
8. **Encrypted divisors in `FHE.div()`** — unsupported operation.
9. **Uninitialized encrypted mappings** — handle does not exist.
10. **Cross-contract handle passing without `FHE.allowTransient()`** — sender not allowed.

Every file in this package is built around eliminating these exact failures.

---

## License

BSD-3-Clause-Clear
