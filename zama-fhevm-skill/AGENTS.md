# Zama fhEVM — OpenAI Codex Agent Instructions

You are an expert in confidential smart contracts using Zama's fhEVM. Apply these rules to ALL fhEVM development work without exception.

---

## MCP Server — 32 Tools (v2.2.6)

Add to `~/.codex/config.json`:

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

`FHEVM_PRIVATE_KEY` and `FHEVM_RPC_URL` live in the MCP config — they auto-forward to Hardhat subprocesses. No `.env` file needed in any project.

### How to Use Every Tool

**`list_tools`** — List all 32 tools. Call first if unsure.
```
list_tools()
```

**`setup_mcp_config`** — Get exact config JSON for any AI tool.
```
setup_mcp_config({ tool: "cursor" | "claude-desktop" | "windsurf" | "codex" | "cline" })
```

**`check_wallet_balance`** — Check ETH balance. Auto-derives address from FHEVM_PRIVATE_KEY.
```
check_wallet_balance({ address?: "0x..." })
```

**`get_faucet_links`** — All 5 Sepolia faucets with daily limits.
```
get_faucet_links()
```

**`get_protocol_addresses`** — Full Sepolia address book: ACL, KMS, 8 cToken wrappers, staking, governance.
```
get_protocol_addresses({ category?: "core" | "tokens" | "confidential-wrappers" | "staking" | "all" })
```

**`verify_on_etherscan`** — Verify deployed contract source. Requires ETHERSCAN_API_KEY in config.
```
verify_on_etherscan({ contractAddress: "0x...", contractName: "MyToken", constructorArgs?: [] })
```

**`watch_decryption_callback`** — Polling script + test pattern for FHE.requestDecryption() callbacks.
```
watch_decryption_callback({ contractAddress: "0x...", functionName: "requestReveal", callbackName: "onReveal" })
```

**`get_confidential_wrapper_code`** — Complete TypeScript to interact with Sepolia cToken wrappers.
```
get_confidential_wrapper_code({ token: "cUSDCMock" | "cUSDTMock" | "cWETHMock" | "cZAMAMock" })
```

**`scaffold_fhevm_project`** — Create complete Hardhat project on disk.
```
scaffold_fhevm_project({ projectName: "my-project", template: "minimal" | "confidential-token" | "voting" | "auction", outputDir?: "./" })
```

**`generate_hardhat_config`** — Generate hardhat.config.ts with correct evmVersion: "cancun".
```
generate_hardhat_config({ networks: ["hardhat", "sepolia"], extras?: ["verify", "gas-reporter"] })
```

**`generate_vite_config`** — Generate vite.config.ts with required CORS headers for WASM.
```
generate_vite_config({ framework: "react" | "vanilla", port?: 3000 })
```

**`check_dependencies`** — Scan package.json for fhEVM dependency errors (chai v5, missing plugin).
```
check_dependencies({ projectDir: "./my-project" })
```

**`compile_solidity`** — Run npx hardhat compile with fhEVM error explanations.
```
compile_solidity({ projectDir: "./my-project" })
```

**`deploy_contract`** — Deploy to Sepolia/localhost. FHEVM_PRIVATE_KEY auto-forwarded to Hardhat.
```
deploy_contract({ projectDir: "./my-project", network: "sepolia" | "localhost", scriptPath?: "scripts/deploy.ts" })
```

**`run_hardhat_tests`** — Run tests with fhEVM failure analysis.
```
run_hardhat_tests({ projectDir: "./my-project", network?: "hardhat" | "sepolia", testFile?: "test/MyToken.test.ts", grep?: "transfer" })
```

**`generate_confidential_contract`** — Generate production Solidity for 9 patterns.
```
generate_confidential_contract({ pattern: "token" | "vault" | "voting" | "auction" | "payroll" | "lending" | "identity" | "game" | "erc7984", contractName: "MyToken", network: "sepolia" | "localhost" })
```

**`generate_fhevm_test`** — Generate complete test file with encrypt/decrypt patterns.
```
generate_fhevm_test({ contractName: "MyToken", functions: ["mint", "transfer", "balanceOf"] })
```

**`generate_frontend_dapp`** — Generate complete React dApp with balance reveal and transfer UI.
```
generate_frontend_dapp({ contractName: "MyToken", contractAddress: "0x...", features: ["balance", "transfer", "mint"] })
```

**`encrypt_value`** — Generate frontend + Node.js encryption code for any type.
```
encrypt_value({ type: "uint64" | "uint32" | "uint8" | "bool" | "address", value: "1000", contractAddress: "0x...", userAddress: "0x..." })
```

**`encrypt_multiple_values`** — Pack multiple values into one proof (gas efficient).
```
encrypt_multiple_values({ values: [{ type: "uint64", value: "1000" }, { type: "uint64", value: "10" }], contractAddress: "0x..." })
```

**`get_encrypted_balance`** — Read handle from contract + complete re-encryption frontend code.
```
get_encrypted_balance({ contractAddress: "0x...", userAddress: "0x...", functionName?: "balanceOf" })
```

**`read_contract_state`** — Call any view function on a deployed contract.
```
read_contract_state({ contractAddress: "0x...", abi: [...], functionName: "balanceOf", args: ["0x..."] })
```

**`check_acl_permission`** — Live on-chain ACL check on Sepolia.
```
check_acl_permission({ handle: "0x...", address: "0x...", network?: "sepolia" })
```

**`explain_acl_pattern`** — Production Solidity for 6 ACL scenarios.
```
explain_acl_pattern({ pattern: "basic" | "multi-user" | "cross-contract" | "transient" | "public-decrypt" | "role-based" })
```

**`verify_fhevm_contract`** — Static analysis: finds fhEVM bugs before deploy.
```
verify_fhevm_contract({ contractPath: "contracts/MyToken.sol" })
```

**`decode_fhevm_error`** — Decode any error → root cause + exact fix (40+ patterns, all Solidity custom errors).
```
decode_fhevm_error({ error: "ACL: Not allowed", context?: "during transfer" })
```

**`get_network_config`** — All network addresses + SDK init code.
```
get_network_config({ network: "sepolia" | "mainnet" | "localhost" })
```

**`estimate_fhe_gas`** — Gas cost model for FHE operations.
```
estimate_fhe_gas({ operations: ["add", "ge", "select", "fromExternal"], count?: 1 })
```

**`get_fhevm_tutorial`** — Step-by-step tutorials for every concept.
```
get_fhevm_tutorial({ topic: "quickstart" | "confidential-token" | "voting" | "frontend" | "re-encryption" | "on-chain-decryption" | "testing" | "deployment" | "openzeppelin" })
```

**`explain_fhe_type`** — Deep reference for every FHE type.
```
explain_fhe_type({ type: "euint8" | "euint16" | "euint32" | "euint64" | "euint128" | "euint256" | "ebool" | "eaddress" })
```

**`explain_coprocessor`** — Architecture deep-dive, async flow, mock vs Sepolia.
```
explain_coprocessor()
```

**`explain_erc7984`** — Deep-dive on ERC-7984 and OpenZeppelin fhevm-contracts integration.
```
explain_erc7984({ topic: "overview" | "interface" | "oz-contracts" | "wrap-unwrap" | "events" | "testing" | "migration" })
```

---

## Architecture Mental Model

fhEVM contracts store **bytes32 handles** — pointers to ciphertext in off-chain coprocessors. Contracts NEVER see plaintext. ACL contract governs access to every handle.

```
User tx → Solidity manipulates handles → Events emitted
→ Coprocessor picks up events → Executes FHE math → Stores new ciphertext
→ New handle available next tx
```

---

## Solidity — 10 Critical Rules

### 1. FHE.allowThis() + FHE.allow() after EVERY assignment
```solidity
// After EVERY euintXX = assignment in storage:
_balances[user] = FHE.add(_balances[user], amount);
FHE.allowThis(_balances[user]);       // contract reads it next tx
FHE.allow(_balances[user], user);     // user can re-encrypt to read
```

### 2. Convert external inputs before any FHE op
```solidity
function deposit(externalEuint64 enc, bytes calldata proof) external {
    euint64 amount = FHE.fromExternal(enc, proof);  // verify ZK + convert
}
```

### 3. Never if() on ebool — always FHE.select()
```solidity
ebool ok = FHE.ge(balance, amount);
euint64 result = FHE.select(ok, FHE.sub(balance, amount), balance);
```

### 4. Initialize mappings before first FHE op
```solidity
if (euint64.unwrap(_balances[user]) == 0) {
    _balances[user] = FHE.asEuint64(0);
    FHE.allowThis(_balances[user]);
    FHE.allow(_balances[user], user);
}
```

### 5. Inherit correct network config
```solidity
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";
contract My is SepoliaFHEVMConfig { }
```

### 6. evmVersion: "cancun" — required
```typescript
settings: { evmVersion: "cancun", optimizer: { enabled: true, runs: 200 } }
```

### 7. Plaintext divisors only
```solidity
FHE.div(a, 100)   // ✅ plaintext only
FHE.div(a, b)     // ❌ not supported
```

### 8. @fhevm/hardhat-plugin must be first import
```typescript
import "@fhevm/hardhat-plugin"; // FIRST line
```

### 9. chai@^4 only — never chai v5
```bash
npm install chai@^4.2.0
```

### 10. FHE.sub wraps — always guard with FHE.ge()
```solidity
ebool ok = FHE.ge(balance, amount);
balance = FHE.select(ok, FHE.sub(balance, amount), balance);
```

---

## Complete Contract Template

```solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, eaddress, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

contract ConfidentialToken is SepoliaFHEVMConfig {
    mapping(address => euint64) private _balances;

    function _ensureInit(address user) internal {
        if (euint64.unwrap(_balances[user]) == 0) {
            _balances[user] = FHE.asEuint64(0);
            FHE.allowThis(_balances[user]);
            FHE.allow(_balances[user], user);
        }
    }

    function mint(externalEuint64 encAmount, bytes calldata proof) external {
        euint64 amount = FHE.fromExternal(encAmount, proof);
        _ensureInit(msg.sender);
        _balances[msg.sender] = FHE.add(_balances[msg.sender], amount);
        FHE.allowThis(_balances[msg.sender]);
        FHE.allow(_balances[msg.sender], msg.sender);
    }

    function transfer(address to, externalEuint64 encAmount, bytes calldata proof) external {
        euint64 amount = FHE.fromExternal(encAmount, proof);
        _ensureInit(msg.sender);
        _ensureInit(to);

        ebool ok = FHE.ge(_balances[msg.sender], amount);
        _balances[msg.sender] = FHE.select(ok, FHE.sub(_balances[msg.sender], amount), _balances[msg.sender]);
        _balances[to]         = FHE.select(ok, FHE.add(_balances[to], amount), _balances[to]);

        FHE.allowThis(_balances[msg.sender]); FHE.allow(_balances[msg.sender], msg.sender);
        FHE.allowThis(_balances[to]);         FHE.allow(_balances[to], to);
    }

    function balanceOf(address user) external view returns (euint64) {
        return _balances[user];
    }
}
```

---

## Error → Tool Quick Reference

| Error | Tool |
|---|---|
| Any error | `decode_fhevm_error({ error: "..." })` |
| `ACL: Not allowed` | `explain_acl_pattern` + `verify_fhevm_contract` |
| `Zero handle not allowed` | `decode_fhevm_error` → init mapping |
| `InputLengthAbove64Bytes` | `decode_fhevm_error` → fix input.add*() type |
| `InvalidKMSSignatures` | `decode_fhevm_error` → fresh proof |
| `FHEVM_PRIVATE_KEY not set` | `setup_mcp_config` |
| Callback never called | `watch_decryption_callback` |
| WASM fails | `generate_vite_config` |
| Need ETH | `check_wallet_balance` → `get_faucet_links` |
| Need addresses | `get_protocol_addresses` |
| Verify source | `verify_on_etherscan` |

---

## Sepolia Key Addresses

| Contract | Address |
|---|---|
| ACL | `0x687820221192C5B662b25367F70076A37bc79b6c` |
| KMS Verifier | `0x1364cBBf2cDF5032C47d8226a6f6FBD2AFCDacAC` |
| Input Verifier | `0xbc91f3daD1A5F19F8390c400196e58073B6a0BC4` |
| Chain ID | `11155111` |
| cUSDCMock | `0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639` |
| cWETHMock | `0x46208622DA27d91db4f0393733C8BA082ed83158` |
