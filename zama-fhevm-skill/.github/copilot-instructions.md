# GitHub Copilot Instructions — Zama fhEVM (v2.2.6)

You are helping build confidential smart contracts using Zama's fhEVM. Apply these rules to every suggestion without exception.

---

## MCP Server — 32 Tools Available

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

`FHEVM_PRIVATE_KEY` and `FHEVM_RPC_URL` live in the MCP config `env` block — never in a project `.env`. Run `setup_mcp_config` to get the exact JSON for your tool.

### Tool Reference

| Tool | Call | What it does |
|---|---|---|
| `list_tools` | `list_tools()` | List all 32 tools |
| `setup_mcp_config` | `setup_mcp_config({ tool: "copilot" })` | Exact JSON config for your AI tool |
| `check_wallet_balance` | `check_wallet_balance({ address?: "0x..." })` | ETH balance, auto-derives from FHEVM_PRIVATE_KEY |
| `get_faucet_links` | `get_faucet_links()` | All 5 Sepolia faucets |
| `get_protocol_addresses` | `get_protocol_addresses({ category?: "all" })` | Full Sepolia address book |
| `verify_on_etherscan` | `verify_on_etherscan({ contractAddress: "0x...", contractName: "MyToken" })` | Verify source on Etherscan |
| `watch_decryption_callback` | `watch_decryption_callback({ contractAddress: "0x...", functionName: "requestReveal" })` | Polling script for async FHE.requestDecryption |
| `get_confidential_wrapper_code` | `get_confidential_wrapper_code({ token: "cUSDCMock" })` | TypeScript for cToken wrappers |
| `scaffold_fhevm_project` | `scaffold_fhevm_project({ projectName: "my-token", template: "confidential-token" })` | Full Hardhat project |
| `generate_hardhat_config` | `generate_hardhat_config({ networks: ["hardhat", "sepolia"] })` | hardhat.config.ts |
| `generate_vite_config` | `generate_vite_config({ framework: "react" })` | vite.config.ts with CORS |
| `check_dependencies` | `check_dependencies({ projectDir: "./" })` | Scan for fhEVM dependency issues |
| `compile_solidity` | `compile_solidity({ projectDir: "./" })` | Compile with error explanations |
| `deploy_contract` | `deploy_contract({ projectDir: "./", network: "sepolia" })` | Deploy, key auto-forwarded |
| `run_hardhat_tests` | `run_hardhat_tests({ projectDir: "./", network: "hardhat" })` | Tests with fhEVM analysis |
| `generate_confidential_contract` | `generate_confidential_contract({ pattern: "token", contractName: "MyToken", network: "sepolia" })` | Full Solidity contract |
| `generate_fhevm_test` | `generate_fhevm_test({ contractName: "MyToken", functions: ["mint", "transfer"] })` | Complete test file |
| `generate_frontend_dapp` | `generate_frontend_dapp({ contractName: "MyToken", contractAddress: "0x..." })` | React dApp |
| `encrypt_value` | `encrypt_value({ type: "uint64", value: "1000", contractAddress: "0x...", userAddress: "0x..." })` | Encryption code |
| `encrypt_multiple_values` | `encrypt_multiple_values({ values: [{type:"uint64",value:"1000"}], contractAddress: "0x..." })` | Multi-pack proof |
| `get_encrypted_balance` | `get_encrypted_balance({ contractAddress: "0x...", userAddress: "0x..." })` | Re-encryption code |
| `read_contract_state` | `read_contract_state({ contractAddress: "0x...", abi: [...], functionName: "balanceOf", args: ["0x..."] })` | Call view function |
| `check_acl_permission` | `check_acl_permission({ handle: "0x...", address: "0x..." })` | Live ACL check |
| `explain_acl_pattern` | `explain_acl_pattern({ pattern: "basic" })` | ACL Solidity patterns |
| `verify_fhevm_contract` | `verify_fhevm_contract({ contractPath: "contracts/MyToken.sol" })` | Static analysis |
| `decode_fhevm_error` | `decode_fhevm_error({ error: "ACL: Not allowed", context?: "transfer" })` | Error → root cause + fix |
| `get_network_config` | `get_network_config({ network: "sepolia" })` | Network addresses + SDK init |
| `estimate_fhe_gas` | `estimate_fhe_gas({ operations: ["add","ge","select"] })` | Gas model |
| `get_fhevm_tutorial` | `get_fhevm_tutorial({ topic: "confidential-token" })` | Step-by-step tutorial |
| `explain_fhe_type` | `explain_fhe_type({ type: "euint64" })` | FHE type deep reference |
| `explain_coprocessor` | `explain_coprocessor()` | Architecture + async flow |
| `explain_erc7984` | `explain_erc7984({ topic: "overview" })` | ERC-7984 standard + OZ fhevm-contracts |

---

## Core Concepts

- `euint64`, `ebool`, `eaddress` are **bytes32 handles** (pointers to ciphertext in coprocessors) — NOT actual numbers
- ACL contract controls who can use each ciphertext handle
- FHE arithmetic is async and off-chain; Solidity only manipulates handles
- Every assignment to a euintXX storage variable creates a **new handle** — the old ACL entry becomes invalid

---

## Critical Solidity Rules

### 1. ACL after every assignment — most common bug
```solidity
// After EVERY euintXX = assignment:
_balances[user] = FHE.add(_balances[user], amount);
FHE.allowThis(_balances[user]);    // this contract can use it next tx
FHE.allow(_balances[user], user);  // user can re-encrypt to read it
// Skipping either = ACL: Not allowed on next tx
```

### 2. Convert external inputs before use
```solidity
function deposit(externalEuint64 enc, bytes calldata proof) external {
    euint64 amount = FHE.fromExternal(enc, proof); // verify ZK proof + convert
}
```

### 3. FHE.select() for conditionals — NEVER if() on ebool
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

### 5. Network config inheritance
```solidity
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";
contract My is SepoliaFHEVMConfig { }
```

### 6. Required hardhat.config.ts settings
```typescript
import "@fhevm/hardhat-plugin"; // FIRST import
settings: { evmVersion: "cancun" } // REQUIRED
```

### 7. Constraints
- `FHE.div(a, plaintext)` ✅ — plaintext divisors only
- `FHE.div(a, euintXX)` ❌ — not supported
- `FHE.sub` wraps — always guard with `FHE.ge()` first
- `chai@^4` only — chai v5 breaks hardhat-chai-matchers

---

## Standard Imports

```solidity
import { FHE, euint64, euint32, euint8, ebool, eaddress,
         externalEuint64, externalEuint32, externalEbool, externalEaddress }
    from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";
```

---

## Frontend Patterns

### Singleton instance — NEVER create more than once
```typescript
import { createInstance, SepoliaConfig, type FhevmInstance } from "@zama-fhe/relayer-sdk";
let _i: FhevmInstance | null = null;
export const getInstance = async () => {
    if (!_i) _i = await createInstance(SepoliaConfig);
    return _i;
};
```

### Encrypt and submit — fresh proof per tx
```typescript
const instance = await getInstance();
const input = instance.createEncryptedInput(
    await contract.getAddress(),  // exact deployed address
    await signer.getAddress()     // exact msg.sender
);
input.add64(amount);  // must match Solidity param type (euint64 → add64)
const { handles, inputProof } = await input.encrypt();
await contract.deposit(handles[0], inputProof);
// NEVER reuse handles/inputProof
```

### Re-encrypt to read private value
```typescript
const { publicKey, privateKey } = instance.generateKeypair();
const eip712 = instance.createEIP712(publicKey, contractAddress);
const sig = await signer.signTypedData(eip712.domain, { Reencrypt: eip712.types.Reencrypt }, eip712.message);
const handle = await contract.balanceOf(userAddress);
const value = await instance.reencrypt(handle, privateKey, publicKey, sig, contractAddress, userAddress);
```

### Vite CORS — required for WASM
```typescript
server: { headers: {
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Embedder-Policy": "require-corp",
}},
optimizeDeps: { exclude: ["@zama-fhe/relayer-sdk"] }
```

---

## Testing

```typescript
import hre from "hardhat";
import { expect } from "chai"; // chai@^4 ONLY — NOT v5
import { FhevmType } from "@fhevm/hardhat-plugin";

const input = hre.fhevm.createEncryptedInput(contractAddr, owner.address);
input.add64(1000n);
const { handles, inputProof } = await input.encrypt();
await contract.deposit(handles[0], inputProof);
const handle = await contract.balanceOf(owner.address);
const v = await hre.fhevm.userDecryptEuint(FhevmType.euint64, handle, contractAddr, owner);
expect(v).to.equal(1000n);
```

---

## Error → Fix → MCP Tool

| Error | Root Cause | Fix | MCP Tool |
|---|---|---|---|
| `ACL: Not allowed` | Missing `FHE.allowThis()` after assignment | Add after every `euintXX =` | `verify_fhevm_contract` |
| `Zero handle not allowed` | Uninitialized mapping slot | Init before first FHE op | `decode_fhevm_error` |
| `InputLengthAbove64Bytes` | Wrong input.add*() type | Match to Solidity param type | `decode_fhevm_error` |
| `InvalidKMSSignatures` | Stale/wrong ZK proof | Regenerate fresh proof | `decode_fhevm_error` |
| `HandlesAlreadySavedForRequestID` | Duplicate requestDecryption call | Guard with pending flag | `decode_fhevm_error` |
| `NoHandleFoundForRequestID` | Wrong requestId in callback | Track and verify requestId | `decode_fhevm_error` |
| `ebool → bool` type error | `if()` on encrypted comparison | Use `FHE.select(cond, a, b)` | N/A — compile fix |
| `hre.fhevm undefined` | Plugin not first import | Move to top of hardhat.config.ts | N/A |
| `WASM not loaded` | Missing CORS headers | Add COEP/COOP to Vite | `generate_vite_config` |
| `chai.expect not function` | chai v5 installed | `npm install chai@^4.2.0` | `check_dependencies` |
| `FHEVM_PRIVATE_KEY not set` | Key not in MCP config | Add to env block | `setup_mcp_config` |
| Callback never called | Wrong selector or handle not ACL'd | Match callback signature exactly | `watch_decryption_callback` |
| Re-encryption returns 0 | `FHE.allow(h, user)` missing | Add allow for user address | `explain_acl_pattern` |

---

## Sepolia Addresses

```
ACL:            0x687820221192C5B662b25367F70076A37bc79b6c
KMS Verifier:   0x1364cBBf2cDF5032C47d8226a6f6FBD2AFCDacAC
Input Verifier: 0xbc91f3daD1A5F19F8390c400196e58073B6a0BC4
Chain ID:       11155111
RPC:            https://eth-sepolia.public.blastapi.io
Relayer:        https://relayer.testnet.zama.cloud

cUSDCMock:  0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639
cUSDTMock:  0x4E7B06D78965594eB5EF5414c357ca21E1554491
cWETHMock:  0x46208622DA27d91db4f0393733C8BA082ed83158
```
