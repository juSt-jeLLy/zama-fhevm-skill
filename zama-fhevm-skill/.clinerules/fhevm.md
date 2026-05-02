# Cline / RooCode — Zama fhEVM Rules (v2.2.6)

Apply these rules to all fhEVM smart contract and frontend development.

---

## MCP Server — 32 Tools (v2.2.6)

Add to Cline → Settings → MCP Servers:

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

`FHEVM_PRIVATE_KEY` and `FHEVM_RPC_URL` live in the MCP config — they auto-forward to Hardhat subprocesses. No `.env` file needed in any project. Run `setup_mcp_config` to get the exact JSON.

### Every Tool — How to Call

**`list_tools`** — List all 32 tools with descriptions.

**`setup_mcp_config`** — Get exact config JSON for your AI tool.
```
setup_mcp_config({ tool: "cline" | "cursor" | "claude-desktop" | "windsurf" | "codex" })
```

**`check_wallet_balance`** — Check ETH. Auto-derives address from FHEVM_PRIVATE_KEY.
```
check_wallet_balance({ address?: "0x..." })
```

**`get_faucet_links`** — All 5 Sepolia faucets with limits.
```
get_faucet_links()
```

**`get_protocol_addresses`** — Full Sepolia address book: ACL, KMS, 8 cToken wrappers, staking.
```
get_protocol_addresses({ category?: "core" | "tokens" | "confidential-wrappers" | "all" })
```

**`verify_on_etherscan`** — Verify contract source. Requires ETHERSCAN_API_KEY in config.
```
verify_on_etherscan({ contractAddress: "0x...", contractName: "MyToken" })
```

**`watch_decryption_callback`** — Polling script for FHE.requestDecryption() async callbacks.
```
watch_decryption_callback({ contractAddress: "0x...", functionName: "requestReveal", callbackName: "onReveal" })
```

**`get_confidential_wrapper_code`** — Complete TypeScript for Sepolia cToken wrappers.
```
get_confidential_wrapper_code({ token: "cUSDCMock" | "cUSDTMock" | "cWETHMock" | "cZAMAMock" })
```

**`scaffold_fhevm_project`** — Create complete Hardhat project on disk.
```
scaffold_fhevm_project({ projectName: "my-token", template: "minimal" | "confidential-token" | "voting" | "auction", outputDir?: "./" })
```

**`generate_hardhat_config`** — Generate hardhat.config.ts with evmVersion: "cancun".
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

**`compile_solidity`** — Run hardhat compile with fhEVM error explanations.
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
generate_confidential_contract({ pattern: "token" | "vault" | "voting" | "auction" | "payroll" | "lending" | "identity" | "game" | "erc7984", contractName: "MyToken", network: "sepolia" })
```

**`generate_fhevm_test`** — Generate complete test file with encrypt/decrypt patterns.
```
generate_fhevm_test({ contractName: "MyToken", functions: ["mint", "transfer", "balanceOf"] })
```

**`generate_frontend_dapp`** — Generate complete React dApp with balance reveal + transfer UI.
```
generate_frontend_dapp({ contractName: "MyToken", contractAddress: "0x...", features: ["balance", "transfer", "mint"] })
```

**`encrypt_value`** — Generate frontend + Node.js encryption code for any type.
```
encrypt_value({ type: "uint64" | "uint32" | "uint8" | "bool" | "address", value: "1000", contractAddress: "0x...", userAddress: "0x..." })
```

**`encrypt_multiple_values`** — Pack multiple values into one proof (gas efficient).
```
encrypt_multiple_values({ values: [{ type: "uint64", value: "1000" }, { type: "bool", value: "true" }], contractAddress: "0x..." })
```

**`get_encrypted_balance`** — Read handle from contract + complete re-encryption frontend code.
```
get_encrypted_balance({ contractAddress: "0x...", userAddress: "0x...", functionName?: "balanceOf" })
```

**`read_contract_state`** — Call any view function on a deployed contract.
```
read_contract_state({ contractAddress: "0x...", abi: [...], functionName: "balanceOf", args: ["0x..."] })
```

**`check_acl_permission`** — Live on-chain ACL check.
```
check_acl_permission({ handle: "0x...", address: "0x...", network?: "sepolia" })
```

**`explain_acl_pattern`** — Production Solidity for 6 ACL scenarios.
```
explain_acl_pattern({ pattern: "basic" | "multi-user" | "cross-contract" | "transient" | "public-decrypt" | "role-based" })
```

**`verify_fhevm_contract`** — Static analysis: finds missing ACL grants, unverified inputs, and wrong patterns.
```
verify_fhevm_contract({ contractPath: "contracts/MyToken.sol" })
```

**`decode_fhevm_error`** — Decode any error → root cause + exact fix. Covers 40+ patterns including all fhEVM Solidity custom errors.
```
decode_fhevm_error({ error: "ACL: Not allowed", context?: "during transfer" })
decode_fhevm_error({ error: "InputLengthAbove64Bytes" })
decode_fhevm_error({ error: "InvalidKMSSignatures" })
decode_fhevm_error({ error: "HandlesAlreadySavedForRequestID" })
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

**`explain_fhe_type`** — Deep reference for every FHE type, operations table, casting.
```
explain_fhe_type({ type: "euint8" | "euint16" | "euint32" | "euint64" | "euint128" | "euint256" | "ebool" | "eaddress" })
```

**`explain_coprocessor`** — Architecture, async flow, mock vs Sepolia.
```
explain_coprocessor()
```

**`explain_erc7984`** — Deep-dive on ERC-7984 and OpenZeppelin fhevm-contracts integration.
```
explain_erc7984({ topic: "overview" | "interface" | "oz-contracts" | "wrap-unwrap" | "events" | "testing" | "migration" })
```

---

## What is fhEVM?

Zama's fhEVM enables confidential smart contracts using Fully Homomorphic Encryption. Contracts store **bytes32 handles** (pointers to encrypted values in off-chain coprocessors) — not plaintext numbers. The ACL contract enforces access control for every ciphertext handle.

---

## Solidity Rules — Never Break These

### 1. FHE.allowThis() + FHE.allow() after EVERY assignment
```solidity
// After EVERY euintXX assignment in storage:
_balances[user] = FHE.add(_balances[user], amount);
FHE.allowThis(_balances[user]);       // contract reads it next tx — REQUIRED
FHE.allow(_balances[user], user);     // user can re-encrypt — REQUIRED
```

### 2. Convert external inputs before any FHE op
```solidity
function deposit(externalEuint64 enc, bytes calldata proof) external {
    euint64 amount = FHE.fromExternal(enc, proof); // verify ZK proof + convert
    // now use amount in FHE operations
}
```

### 3. Never if() on ebool — always FHE.select()
```solidity
// ❌ COMPILE ERROR
if (FHE.ge(balance, amount)) { ... }

// ✅ CORRECT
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

### 5. Required hardhat.config.ts config
```typescript
import "@fhevm/hardhat-plugin"; // FIRST import — required
settings: {
    evmVersion: "cancun", // REQUIRED — missing = deployment failure
    optimizer: { enabled: true, runs: 200 }
}
networks: {
    sepolia: {
        url: process.env.FHEVM_RPC_URL || "https://eth-sepolia.public.blastapi.io",
        accounts: process.env.FHEVM_PRIVATE_KEY ? [process.env.FHEVM_PRIVATE_KEY] : []
    }
}
```

### 6. Correct config contract per network
```solidity
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";
contract My is SepoliaFHEVMConfig { }  // Sepolia

// import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";
// contract My is ZamaEthereumConfig { }  // Mainnet

// Local Hardhat — NO config inheritance needed
```

### 7. Plaintext divisors only
```solidity
FHE.div(a, 100)   // ✅ plaintext divisor
FHE.div(a, b)     // ❌ encrypted divisor not supported
```

### 8. FHE.sub wraps — always guard
```solidity
ebool ok = FHE.ge(balance, amount);
balance = FHE.select(ok, FHE.sub(balance, amount), balance); // safe
```

### 9. chai@^4 only in tests
```bash
npm install chai@^4.2.0  # NOT v5
```

---

## Frontend Rules

### SDK singleton — create once, reuse everywhere
```typescript
import { createInstance, SepoliaConfig, type FhevmInstance } from "@zama-fhe/relayer-sdk";
let _instance: FhevmInstance | null = null;
export async function getInstance() {
    if (!_instance) _instance = await createInstance(SepoliaConfig);
    return _instance;
}
```

### Encrypt value for contract call — generate fresh every tx
```typescript
const instance = await getInstance();
const input = instance.createEncryptedInput(contractAddress, userAddress);
input.add64(amount);    // euint64 — or add32, add16, add8, addBool, addAddress
const { handles, inputProof } = await input.encrypt();
await contract.deposit(handles[0], inputProof);
// NEVER reuse handles/inputProof across transactions
```

### Type matching — must match Solidity parameter type
| Solidity param | Frontend call | Max value |
|---|---|---|
| `externalEuint8` | `input.add8(n)` | 255 |
| `externalEuint32` | `input.add32(n)` | ~4.3B |
| `externalEuint64` | `input.add64(n)` | ~18.4 quintillion |
| `externalEuint128` | `input.add128(n)` | 2^128 - 1 |
| `externalEbool` | `input.addBool(b)` | true/false |
| `externalEaddress` | `input.addAddress(addr)` | any address |

### Re-encrypt to read private value
```typescript
const { publicKey, privateKey } = instance.generateKeypair();
const eip712 = instance.createEIP712(publicKey, contractAddress);
const sig = await signer.signTypedData(
    eip712.domain, { Reencrypt: eip712.types.Reencrypt }, eip712.message
);
const handle = await contract.balanceOf(userAddress);
const balance = await instance.reencrypt(
    handle, privateKey, publicKey, sig, contractAddress, userAddress
);
```

### Vite config for WASM — required
```typescript
server: { headers: {
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Embedder-Policy": "require-corp",
}},
optimizeDeps: { exclude: ["@zama-fhe/relayer-sdk"] }
```

---

## Testing Rules

```typescript
import hre from "hardhat";
import { expect } from "chai"; // chai@^4 ONLY
import { FhevmType } from "@fhevm/hardhat-plugin";

const input = hre.fhevm.createEncryptedInput(contractAddr, signer.address);
input.add64(1000n);
const { handles, inputProof } = await input.encrypt();
await contract.deposit(handles[0], inputProof);

const handle = await contract.balanceOf(signer.address);
const value = await hre.fhevm.userDecryptEuint(FhevmType.euint64, handle, contractAddr, signer);
expect(value).to.equal(1000n);
```

---

## Error → MCP Tool Reference

| Error | Tool |
|---|---|
| Any error | `decode_fhevm_error({ error: "..." })` |
| `ACL: Not allowed` | `verify_fhevm_contract` → `explain_acl_pattern` |
| `Zero handle not allowed` | `decode_fhevm_error` → init mapping |
| `InputLengthAbove64Bytes` | `decode_fhevm_error` → match input.add*() to Solidity type |
| `InvalidKMSSignatures` | `decode_fhevm_error` → fresh proof |
| `HandlesAlreadySavedForRequestID` | `decode_fhevm_error` → guard duplicate requests |
| `NoHandleFoundForRequestID` | `decode_fhevm_error` → verify requestId |
| `FHEVM_PRIVATE_KEY not set` | `setup_mcp_config` |
| Callback never called | `watch_decryption_callback` |
| WASM fails | `generate_vite_config` |
| Need ETH | `check_wallet_balance` → `get_faucet_links` |
| Need addresses | `get_protocol_addresses` |
| Verify source | `verify_on_etherscan` |

---

## Key Addresses (Sepolia)

```
ACL Contract:   0x687820221192C5B662b25367F70076A37bc79b6c
KMS Verifier:   0x1364cBBf2cDF5032C47d8226a6f6FBD2AFCDacAC
Input Verifier: 0xbc91f3daD1A5F19F8390c400196e58073B6a0BC4
Chain ID:       11155111
RPC:            https://eth-sepolia.public.blastapi.io
Relayer:        https://relayer.testnet.zama.cloud

cUSDCMock:  0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639
cUSDTMock:  0x4E7B06D78965594eB5EF5414c357ca21E1554491
cWETHMock:  0x46208622DA27d91db4f0393733C8BA082ed83158
cBRONMock:  0xaa5612FA27c927a0c7961f5AEFEE5ba3A0F9C891
cZAMAMock:  0xf2D628d2598aF4eAF94CB76a437Ff86CA78FfbFB
```

Run `get_protocol_addresses` for the complete book.
