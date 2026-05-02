---
name: zama-fhevm
description: Build confidential smart contracts and dApps using Zama's fhEVM (Fully Homomorphic Encryption Virtual Machine). Covers encrypted types, FHE operations, access control, input proofs, decryption patterns, frontend integration, testing, and anti-patterns. Use this skill whenever the user wants to build with Zama Protocol, fhEVM, TFHE, or confidential smart contracts.
---

# Zama fhEVM — AI Agent Skill

## What is fhEVM?

fhEVM is Zama's framework for confidential smart contracts on EVM-compatible blockchains. It uses Fully Homomorphic Encryption (FHE) to allow computation directly on encrypted data — balances, amounts, addresses, and logic stay encrypted on-chain at all times.

**Key mental model:** Contracts never see plaintext values. They manipulate `bytes32` handles (pointers) to encrypted values stored off-chain in coprocessors. Operations emit events; coprocessors execute the actual FHE math asynchronously.

**Package:** `@fhevm/solidity` (Solidity) + `@zama-fhe/relayer-sdk` (JavaScript frontend)
**Official docs:** https://docs.zama.org/protocol
**GitHub:** https://github.com/zama-ai/fhevm

---

## 1. Project Setup

### 1a. Install Dependencies

```bash
# Solidity / Hardhat
npm install --save-dev hardhat @fhevm/hardhat-plugin @fhevm/solidity
npm install --save-dev @nomicfoundation/hardhat-ethers @nomicfoundation/hardhat-chai-matchers
npm install --save-dev ethers typescript ts-node @types/mocha
npm install --save-dev chai@^4.2.0   # ⚠️ MUST be chai v4, NOT v5

# OpenZeppelin fhevm-contracts (for ERC-7984 tokens)
npm install fhevm-contracts

# Frontend
npm install @zama-fhe/relayer-sdk ethers
```

### 1b. hardhat.config.ts

```typescript
import "@fhevm/hardhat-plugin";
import "@nomicfoundation/hardhat-ethers";
import "@nomicfoundation/hardhat-chai-matchers";
import { HardhatUserConfig } from "hardhat/config";

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.28",
    settings: {
      evmVersion: "cancun",  // ⚠️ REQUIRED — fhEVM will fail without this
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    hardhat: {
      chainId: 31337,
    },
    sepolia: {
      url: process.env.FHEVM_RPC_URL || process.env.SEPOLIA_RPC_URL || "https://eth-sepolia.public.blastapi.io",
      chainId: 11155111,
      accounts: (process.env.FHEVM_PRIVATE_KEY || process.env.PRIVATE_KEY)
        ? [(process.env.FHEVM_PRIVATE_KEY || process.env.PRIVATE_KEY)!]
        : [],
    },
  },
};

export default config;
```

### 1c. Setting Your Private Key

The recommended approach is to put your key in the **MCP server config** — it automatically forwards to Hardhat, and you never need a `.env` file in your project:

```json
{
  "mcpServers": {
    "fhevm": {
      "command": "npx",
      "args": ["-y", "@just-jelly/mcp-server"],
      "env": {
        "FHEVM_PRIVATE_KEY": "0x_your_deployer_private_key",
        "FHEVM_RPC_URL":     "https://eth-sepolia.public.blastapi.io",
        "ETHERSCAN_API_KEY": "optional_for_verification"
      }
    }
  }
}
```

If you prefer a `.env` file for local dev without the MCP server:

```
FHEVM_PRIVATE_KEY=0x...
FHEVM_RPC_URL=https://eth-sepolia.public.blastapi.io
```

> **Variable names:** `FHEVM_PRIVATE_KEY` and `FHEVM_RPC_URL` are the canonical names — they won't collide with other tools. The hardhat.config.ts template above also accepts the legacy `PRIVATE_KEY` / `SEPOLIA_RPC_URL` as fallbacks.

---

## 2. Solidity Contract Structure

### 2a. Required Imports and Inheritance

Every fhEVM contract MUST inherit a config contract. Choose based on deployment target:

```solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, euint32, euint8, ebool, eaddress,
         externalEuint64, externalEuint32, externalEbool, externalEaddress }
    from "@fhevm/solidity/lib/FHE.sol";

// ✅ For Sepolia testnet:
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";
contract MyContract is SepoliaFHEVMConfig { ... }

// ✅ For Ethereum mainnet:
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";
contract MyContract is ZamaEthereumConfig { ... }

// ✅ For local Hardhat testing (mock mode):
// No config needed — @fhevm/hardhat-plugin injects a mock automatically
contract MyContract { ... }
```

---

## 3. Encrypted Types Reference

### 3a. State Storage Types (used in mappings, storage variables)

| Solidity Type | Plaintext Equivalent | Common Use |
|---|---|---|
| `ebool` | `bool` | Flags, conditions |
| `euint8` | `uint8` | Small counters, percentages |
| `euint16` | `uint16` | Medium values |
| `euint32` | `uint32` | Amounts, IDs |
| `euint64` | `uint64` | **Balances, token amounts** (most common) |
| `euint128` | `uint128` | Large values |
| `euint256` | `uint256` | Max precision |
| `eaddress` | `address` | Private recipient addresses |

### 3b. External (Input) Types (used as function parameters from users)

These accept user-submitted encrypted values and MUST be converted before use:

| Parameter Type | Convert To | Conversion Call |
|---|---|---|
| `externalEbool` | `ebool` | `FHE.fromExternal(val, proof)` |
| `externalEuint8` | `euint8` | `FHE.fromExternal(val, proof)` |
| `externalEuint16` | `euint16` | `FHE.fromExternal(val, proof)` |
| `externalEuint32` | `euint32` | `FHE.fromExternal(val, proof)` |
| `externalEuint64` | `euint64` | `FHE.fromExternal(val, proof)` |
| `externalEuint128` | `euint128` | `FHE.fromExternal(val, proof)` |
| `externalEuint256` | `euint256` | `FHE.fromExternal(val, proof)` |
| `externalEaddress` | `eaddress` | `FHE.fromExternal(val, proof)` |

**You cannot use external types directly in FHE operations.** Always convert first.

---

## 4. FHE Operations

### 4a. Type Casting / Conversion

```solidity
// Plaintext → encrypted
euint64 amount = FHE.asEuint64(1000);
ebool flag = FHE.asEbool(true);
eaddress addr = FHE.asEaddress(msg.sender);

// Between encrypted types
euint64 big = FHE.asEuint64(small32);    // upcast
euint32 small = FHE.asEuint32(big64);    // downcast (truncates!)

// External input → usable encrypted type (always pair with inputProof)
euint64 userAmount = FHE.fromExternal(externalAmount, inputProof);
```

### 4b. Arithmetic

```solidity
euint64 sum  = FHE.add(a, b);          // encrypted + encrypted
euint64 diff = FHE.sub(a, b);          // encrypted - encrypted
euint64 prod = FHE.mul(a, b);          // encrypted * encrypted
euint64 div  = FHE.div(a, 10);         // encrypted / plaintext ONLY
euint64 rem  = FHE.rem(a, 10);         // encrypted % plaintext ONLY
euint64 neg  = FHE.neg(a);             // negation
euint64 mn   = FHE.min(a, b);
euint64 mx   = FHE.max(a, b);
```

**⚠️ `div` and `rem` only support plaintext divisors.** Encrypted divisors are not supported.

### 4c. Comparison (always returns `ebool`)

```solidity
ebool eq  = FHE.eq(a, b);
ebool ne  = FHE.ne(a, b);
ebool lt  = FHE.lt(a, b);
ebool le  = FHE.le(a, b);
ebool gt  = FHE.gt(a, b);
ebool ge  = FHE.ge(a, b);
```

### 4d. Bitwise Operations

```solidity
euint64 and_ = FHE.and(a, b);
euint64 or_  = FHE.or(a, b);
euint64 xor_ = FHE.xor(a, b);
euint64 not_ = FHE.not(a);
euint64 shl  = FHE.shl(a, plainBits);   // shift left by plaintext amount
euint64 shr  = FHE.shr(a, plainBits);   // shift right by plaintext amount
```

### 4e. Conditional Selection (encrypted if-else)

```solidity
// Returns a if condition is true, b if false — without revealing which
euint64 result = FHE.select(condition, a, b);

// Example: safe subtraction (clamp to zero)
ebool hasEnough = FHE.ge(balance, amount);
euint64 newBalance = FHE.select(hasEnough, FHE.sub(balance, amount), balance);
```

**`FHE.select` is the correct way to branch on encrypted conditions.** Never use plaintext `if` statements on decrypted values in contract logic.

### 4f. Randomness

```solidity
euint64 rand = FHE.randEuint64();    // random encrypted integer
euint8  rand8 = FHE.randEuint8();
ebool   randBool = FHE.randEbool();
```

---

## 5. Access Control (ACL)

**Critical:** Every ciphertext handle requires explicit permission grants or it cannot be used — even by the contract that created it.

### 5a. Permission Types

| Function | Scope | When to use |
|---|---|---|
| `FHE.allowThis(ct)` | Persistent, this contract only | After storing any ciphertext in state |
| `FHE.allow(ct, addr)` | Persistent, specific address | Grant user ability to re-encrypt/read their value |
| `FHE.allowTransient(ct, addr)` | Single transaction only | Passing encrypted values between contracts in one tx |
| `FHE.makePubliclyDecryptable(ct)` | Anyone, permanently | Making a value fully public |

### 5b. The Golden Rule: Always Allow After Write

```solidity
function deposit(externalEuint64 encAmount, bytes calldata inputProof) external {
    euint64 amount = FHE.fromExternal(encAmount, inputProof);
    _balances[msg.sender] = FHE.add(_balances[msg.sender], amount);

    // ✅ REQUIRED: allow this contract to read across transactions
    FHE.allowThis(_balances[msg.sender]);
    // ✅ REQUIRED: allow the user to re-encrypt and read their own balance
    FHE.allow(_balances[msg.sender], msg.sender);
}
```

**Forgetting `FHE.allowThis` is the most common bug.** Without it, the contract cannot access its own stored ciphertext on the next transaction.

### 5c. Granting access to other contracts

```solidity
// Allow another contract to use this ciphertext (e.g. a router/DEX)
FHE.allow(myEncryptedValue, address(otherContract));

// Transient: pass to another contract within same tx
FHE.allowTransient(myEncryptedValue, address(otherContract));
```

---

## 6. Input Proof Pattern (Accepting User Encrypted Data)

When users submit encrypted values from the frontend, always use this pattern:

### Solidity Contract Side

```solidity
// ✅ Correct: use externalEuintXX + bytes inputProof as parameters
function transfer(
    address to,
    externalEuint64 encryptedAmount,
    bytes calldata inputProof
) external {
    // Convert + verify the ZK proof in one call
    euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);

    // Now use `amount` normally
    ebool hasEnough = FHE.ge(_balances[msg.sender], amount);
    euint64 newSenderBal = FHE.select(hasEnough, FHE.sub(_balances[msg.sender], amount), _balances[msg.sender]);
    euint64 newRecipientBal = FHE.select(hasEnough, FHE.add(_balances[to], amount), _balances[to]);

    _balances[msg.sender] = newSenderBal;
    _balances[to] = newRecipientBal;

    FHE.allowThis(_balances[msg.sender]);
    FHE.allow(_balances[msg.sender], msg.sender);
    FHE.allowThis(_balances[to]);
    FHE.allow(_balances[to], to);
}
```

### Frontend: Creating the Encrypted Input

```typescript
import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk";
import { BrowserProvider, Contract } from "ethers";

const provider = new BrowserProvider(window.ethereum);
const signer = await provider.getSigner();
const userAddress = await signer.getAddress();

// Initialize fhEVM instance (do this once and cache it)
const instance = await createInstance(SepoliaConfig);

// Encrypt value for a specific contract
const contractAddress = "0xYourContractAddress";
const input = instance.createEncryptedInput(contractAddress, userAddress);
input.add64(BigInt(1000));            // add a euint64 value
const encrypted = await input.encrypt();

// Call contract — pass handle + proof
const contract = new Contract(contractAddress, abi, signer);
const tx = await contract.transfer(
    recipientAddress,
    encrypted.handles[0],   // externalEuint64
    encrypted.inputProof    // bytes proof
);
await tx.wait();
```

---

## 7. Decryption Patterns

There are two distinct decryption flows. Choose based on who should see the result.

### 7a. User Re-encryption (View Own Private Data — frontend only)

This is for users viewing their own private data (e.g., their balance). The data is re-encrypted under the user's ephemeral key and decrypted client-side. **No plaintext ever appears on-chain.**

**Solidity:** Return the encrypted handle (bytes32) — no contract changes needed.

```solidity
function balanceOf(address account) external view returns (euint64) {
    return _balances[account];
}
```

**Frontend re-encryption flow:**

```typescript
import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk";
import { BrowserProvider, Contract } from "ethers";

const provider = new BrowserProvider(window.ethereum);
const signer = await provider.getSigner();
const userAddress = await signer.getAddress();

const instance = await createInstance(SepoliaConfig);

// Generate ephemeral keypair + EIP-712 signature
const { publicKey, privateKey } = instance.generateKeypair();
const eip712 = instance.createEIP712(publicKey, contractAddress);
const signature = await signer.signTypedData(
    eip712.domain,
    { Reencrypt: eip712.types.Reencrypt },
    eip712.message
);

// Fetch the encrypted handle from chain
const contract = new Contract(contractAddress, abi, provider);
const handle = await contract.balanceOf(userAddress);

// Re-encrypt via Gateway + decrypt locally
const decrypted = await instance.reencrypt(
    handle,
    privateKey,
    publicKey,
    signature,
    contractAddress,
    userAddress
);

console.log("Balance:", decrypted.toString());
```

### 7b. Public/Contract Decryption (async callback pattern)

Use when the contract itself needs to act on a decrypted value — e.g., reveal a game result, trigger a payout, update public state.

```solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

contract AuctionReveal is SepoliaFHEVMConfig {
    euint64 private _highestBid;
    address public winner;
    uint64 public revealedBid;
    uint256 public pendingRequestId;

    // Step 1: Request decryption
    function revealWinner() external {
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = euint64.unwrap(_highestBid);

        // FHE.requestDecryption returns a requestId
        pendingRequestId = FHE.requestDecryption(
            cts,
            this.fulfillReveal.selector   // callback selector
        );
    }

    // Step 2: Callback — called by the Gateway relayer
    // IMPORTANT: Must validate it comes from the Gateway
    function fulfillReveal(
        uint256 requestId,
        uint64 decryptedBid,
        bytes[] memory signatures
    ) external {
        require(requestId == pendingRequestId, "Unknown request");
        // Gateway calls this automatically — verify via the config's oracle
        revealedBid = decryptedBid;
        // Act on the decrypted result
    }
}
```

**⚠️ Never store decrypted values that should remain private.** Public decryption permanently exposes the plaintext on-chain.

---

## 8. Complete Contract Example — Confidential ERC-20

```solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

contract ConfidentialToken is SepoliaFHEVMConfig {
    string public name;
    string public symbol;

    mapping(address => euint64) private _balances;
    mapping(address => mapping(address => euint64)) private _allowances;

    event Transfer(address indexed from, address indexed to);

    constructor(string memory _name, string memory _symbol, uint64 initialSupply) {
        name = _name;
        symbol = _symbol;

        // Mint initial supply to deployer (plaintext → encrypted)
        _balances[msg.sender] = FHE.asEuint64(initialSupply);
        FHE.allowThis(_balances[msg.sender]);
        FHE.allow(_balances[msg.sender], msg.sender);
    }

    // Returns encrypted handle — user must re-encrypt client-side to read
    function balanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    // Transfer with user-submitted encrypted amount
    function transfer(
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (bool) {
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        _transfer(msg.sender, to, amount);
        return true;
    }

    // Internal transfer (works with existing encrypted handles)
    function _transfer(address from, address to, euint64 amount) internal {
        // Safe subtraction — balance stays unchanged if insufficient
        ebool hasEnough = FHE.ge(_balances[from], amount);

        euint64 newFromBal = FHE.select(
            hasEnough,
            FHE.sub(_balances[from], amount),
            _balances[from]
        );
        euint64 newToBal = FHE.select(
            hasEnough,
            FHE.add(_balances[to], amount),
            _balances[to]
        );

        _balances[from] = newFromBal;
        _balances[to]   = newToBal;

        // ⚠️ Always re-grant access after reassigning ciphertext handles
        FHE.allowThis(_balances[from]);
        FHE.allow(_balances[from], from);
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);

        emit Transfer(from, to);
    }

    // Approve spender (encrypted allowance)
    function approve(
        address spender,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external {
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        _allowances[msg.sender][spender] = amount;
        FHE.allowThis(_allowances[msg.sender][spender]);
        FHE.allow(_allowances[msg.sender][spender], spender);
    }

    // TransferFrom using existing encrypted allowance handle
    function transferFrom(address from, address to, euint64 amount) external {
        euint64 allowed = _allowances[from][msg.sender];
        ebool okAllowance = FHE.ge(allowed, amount);

        // Reduce allowance
        _allowances[from][msg.sender] = FHE.select(
            okAllowance,
            FHE.sub(allowed, amount),
            allowed
        );
        FHE.allowThis(_allowances[from][msg.sender]);

        // Only transfer if allowance is sufficient
        euint64 actualAmount = FHE.select(okAllowance, amount, FHE.asEuint64(0));
        _transfer(from, to, actualAmount);
    }
}
```

---

## 9. ERC-7984 Confidential Token (OpenZeppelin)

For production confidential tokens, use the OpenZeppelin standard:

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { ConfidentialERC20 } from "fhevm-contracts/contracts/token/ERC20/ConfidentialERC20.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

contract MyConfidentialToken is SepoliaFHEVMConfig, ConfidentialERC20 {
    constructor(uint64 initialSupply)
        ConfidentialERC20("MyToken", "MTK")
    {
        _mint(msg.sender, initialSupply);
    }
}
```

ERC-7984 uses `euint64` for all amounts. Key methods:
- `confidentialBalanceOf(address)` → `bytes32` handle
- `confidentialTransfer(address to, externalEuint64 amount, bytes inputProof)`
- `confidentialTransferFrom(address from, address to, euint64 amount)`

---

## 10. Testing

### 10a. In-Memory Mock (fastest — for TDD and CI)

```bash
npx hardhat test
```

The `@fhevm/hardhat-plugin` automatically intercepts FHE calls with a mock that simulates encryption without real cryptographic cost. **All tests run in plaintext under the hood.**

```typescript
// test/ConfidentialToken.test.ts
import { ethers } from "hardhat";
import { expect } from "chai";
import { createInstances } from "@fhevm/hardhat-plugin";

describe("ConfidentialToken", function () {
  it("should transfer encrypted balance", async function () {
    const [owner, alice] = await ethers.getSigners();

    const Token = await ethers.getContractFactory("ConfidentialToken");
    const token = await Token.deploy("TestToken", "TTK", 10000n);
    await token.waitForDeployment();

    // Create mock fhEVM instances for each signer
    const instances = await createInstances([owner.address, alice.address]);

    // Encrypt 500 for transfer from owner to alice
    const input = instances[owner.address].createEncryptedInput(
      await token.getAddress(),
      owner.address
    );
    input.add64(500n);
    const { handles, inputProof } = await input.encrypt();

    // Execute transfer
    await token.connect(owner).transfer(alice.address, handles[0], inputProof);

    // Re-encrypt and check alice's balance
    const aliceHandle = await token.balanceOf(alice.address);
    const { publicKey, privateKey } = instances[alice.address].generateKeypair();
    const decrypted = await instances[alice.address].reencrypt(
      aliceHandle,
      privateKey,
      publicKey,
      "0x",  // mock mode: no real signature needed
      await token.getAddress(),
      alice.address
    );

    expect(decrypted).to.equal(500n);
  });
});
```

### 10b. Sepolia Testnet

```bash
npx hardhat test --network sepolia
```

Use real wallet + RPC. Transactions are slower (real FHE coprocessors). Requires testnet ETH from a faucet.

---

## 11. Frontend Integration — React + Vite

### 11a. Initialize once (cache the instance)

```typescript
// src/fhevm.ts
import { createInstance, SepoliaConfig, FhevmInstance } from "@zama-fhe/relayer-sdk";

let _instance: FhevmInstance | null = null;

export async function getFhevmInstance(): Promise<FhevmInstance> {
  if (!_instance) {
    _instance = await createInstance(SepoliaConfig);
  }
  return _instance;
}
```

### 11b. Encrypt user input before calling contract

```typescript
import { getFhevmInstance } from "./fhevm";
import { BrowserProvider, Contract } from "ethers";

async function encryptAndTransfer(to: string, amount: bigint) {
  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  const userAddress = await signer.getAddress();
  const contractAddress = "0x...";

  const instance = await getFhevmInstance();

  // Build encrypted input
  const input = instance.createEncryptedInput(contractAddress, userAddress);
  input.add64(amount);
  const { handles, inputProof } = await input.encrypt();

  const contract = new Contract(contractAddress, abi, signer);
  const tx = await contract.transfer(to, handles[0], inputProof);
  await tx.wait();
}
```

### 11c. Decrypt user's own private value

```typescript
import { getFhevmInstance } from "./fhevm";
import { BrowserProvider, Contract } from "ethers";

async function getMyBalance(contractAddress: string, abi: any[]): Promise<bigint> {
  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  const userAddress = await signer.getAddress();

  const instance = await getFhevmInstance();
  const contract = new Contract(contractAddress, abi, provider);

  // Get the encrypted handle
  const handle = await contract.balanceOf(userAddress);
  if (!handle || handle === "0x" + "00".repeat(32)) return 0n;

  // Generate ephemeral keypair
  const { publicKey, privateKey } = instance.generateKeypair();

  // Sign the public key (EIP-712) to prove ownership
  const eip712 = instance.createEIP712(publicKey, contractAddress);
  const signature = await signer.signTypedData(
    eip712.domain,
    { Reencrypt: eip712.types.Reencrypt },
    eip712.message
  );

  // Re-encrypt via Gateway + decrypt locally
  const balance = await instance.reencrypt(
    handle,
    privateKey,
    publicKey,
    signature,
    contractAddress,
    userAddress
  );

  return balance;
}
```

### 11d. Vite config (required for WASM)

```typescript
// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ["@zama-fhe/relayer-sdk"],  // prevent Vite from bundling WASM
  },
  server: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",  // required for WASM threads
    },
  },
});
```

---

## 12. Anti-Patterns and Common Mistakes

### ❌ Forgetting `FHE.allowThis` after storing a ciphertext

```solidity
// ❌ WRONG — next transaction cannot access this balance
_balances[user] = FHE.add(_balances[user], amount);

// ✅ CORRECT
_balances[user] = FHE.add(_balances[user], amount);
FHE.allowThis(_balances[user]);
FHE.allow(_balances[user], user);
```

### ❌ Using external types directly in FHE operations

```solidity
// ❌ WRONG — externalEuint64 is not a euint64
function deposit(externalEuint64 amount, bytes calldata proof) external {
    _balance = FHE.add(_balance, amount);  // compile error
}

// ✅ CORRECT — convert first
function deposit(externalEuint64 amount, bytes calldata proof) external {
    euint64 verified = FHE.fromExternal(amount, proof);
    _balance = FHE.add(_balance, verified);
    FHE.allowThis(_balance);
}
```

### ❌ Using wrong network config

```solidity
// ❌ WRONG on Sepolia — silently breaks FHE operations
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";
contract MyContract is ZamaEthereumConfig { ... }

// ✅ CORRECT for Sepolia
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";
contract MyContract is SepoliaFHEVMConfig { ... }
```

### ❌ Missing `evmVersion: "cancun"` in hardhat config

```typescript
// ❌ WRONG — will cause runtime failures
settings: { optimizer: { enabled: true } }

// ✅ CORRECT
settings: { evmVersion: "cancun", optimizer: { enabled: true, runs: 200 } }
```

### ❌ Using plaintext if-else on encrypted conditions

```solidity
// ❌ WRONG — you can't branch on ebool with regular if
if (FHE.ge(balance, amount)) { ... }  // ebool is not a bool

// ✅ CORRECT — use FHE.select
ebool ok = FHE.ge(balance, amount);
euint64 result = FHE.select(ok, FHE.sub(balance, amount), balance);
```

### ❌ Using chai v5 with hardhat-chai-matchers

```bash
# ❌ WRONG
npm install chai

# ✅ CORRECT — must be v4
npm install chai@^4.2.0
```

### ❌ Encrypted divisor in div/rem

```solidity
// ❌ WRONG — not supported
euint64 result = FHE.div(a, b);  // b must be plaintext

// ✅ CORRECT
euint64 result = FHE.div(a, 100);  // plaintext divisor only
```

### ❌ Trying to log or return plaintext encrypted values

```solidity
// ❌ WRONG — euint64 is bytes32 handle, not a real number
emit Transfer(from, to, _balances[to]);  // exposes handle, not amount

// ✅ CORRECT — emit event without the amount
emit Transfer(from, to);
```

### ❌ Initializing fhEVM instance inside a component render

```typescript
// ❌ WRONG — creates new instance every render
function MyComponent() {
  const instance = await createInstance(SepoliaConfig); // expensive WASM init
}

// ✅ CORRECT — initialize once, cache globally
const instance = await getFhevmInstance(); // uses cached singleton
```

### ❌ Forgetting WASM headers in Vite

Without `Cross-Origin-Embedder-Policy: require-corp` and `Cross-Origin-Opener-Policy: same-origin`, the `@zama-fhe/relayer-sdk` WASM will fail to load in browsers.

---

## 13. Sepolia Testnet Network Config

| Parameter | Value |
|---|---|
| Network | Ethereum Sepolia |
| Chain ID | `11155111` |
| RPC URL | `https://eth-sepolia.public.blastapi.io` |
| Relayer URL | `https://relayer.testnet.zama.cloud` |
| Gateway Chain ID | `55815` |
| ACL Contract | `0x687820221192C5B662b25367F70076A37bc79b6c` |
| KMS Verifier | `0x1364cBBf2cDF5032C47d8226a6f6FBD2AFCDacAC` |
| Input Verifier | `0xbc91f3daD1A5F19F8390c400196e58073B6a0BC4` |

Use `SepoliaConfig` from `@zama-fhe/relayer-sdk` — it bundles all of the above automatically.

**Testnet ETH faucets:** https://www.alchemy.com/faucets/ethereum-sepolia or https://sepoliafaucet.com

---

## 14. Deployment

### Hardhat deploy script

```typescript
// scripts/deploy.ts
import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  const Token = await ethers.getContractFactory("ConfidentialToken");
  const token = await Token.deploy("MyToken", "MTK", 1_000_000n);
  await token.waitForDeployment();

  console.log("ConfidentialToken deployed to:", await token.getAddress());
}

main().catch(console.error);
```

```bash
# Deploy to Sepolia
npx hardhat run scripts/deploy.ts --network sepolia
```

---

## 15. Official Resources

| Resource | URL |
|---|---|
| Zama Protocol Docs | https://docs.zama.org/protocol |
| Solidity Guide | https://docs.zama.org/protocol/solidity-guides |
| Relayer SDK Guide | https://docs.zama.org/protocol/relayer-sdk-guides |
| fhEVM GitHub | https://github.com/zama-ai/fhevm |
| fhevm-solidity | https://github.com/zama-ai/fhevm-solidity |
| Hardhat Template | https://github.com/zama-ai/fhevm-hardhat-template |
| React Template | https://github.com/zama-ai/fhevm-react-template |
| OpenZeppelin Confidential | https://github.com/OpenZeppelin/openzeppelin-confidential-contracts |
| Zama Community Forum | https://community.zama.org |
| fhEVM Examples | https://github.com/zama-ai/fhevm/tree/main/examples |
| Litepaper | https://docs.zama.org/protocol/zama-protocol-litepaper |

---

## 16. MCP Server — 32 Tools (v2.2.6)

The `@just-jelly/mcp-server` package gives any MCP-compatible AI assistant real fhEVM tools to call — not just documentation.

### Connect (all AI tools use the same config structure)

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

| Platform | Config file path |
|---|---|
| Claude Desktop (Mac) | `~/Library/Application Support/Claude/claude_desktop_config.json` |
| Claude Desktop (Windows) | `%APPDATA%\Claude\claude_desktop_config.json` |
| Cursor | `.cursor/mcp.json` in project root |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` |
| Codex CLI | `~/.codex/config.json` |

Run `setup_mcp_config` to get the exact config block for your AI tool.

### All 32 Tools

| Category | Tools |
|---|---|
| **Meta** | `list_tools` |
| **Wallet & Config** | `setup_mcp_config`, `check_wallet_balance`, `get_faucet_links` |
| **Protocol** | `get_protocol_addresses`, `verify_on_etherscan`, `watch_decryption_callback`, `get_confidential_wrapper_code` |
| **Project Setup** | `scaffold_fhevm_project`, `generate_hardhat_config`, `generate_vite_config`, `check_dependencies` |
| **Compile & Deploy** | `compile_solidity`, `deploy_contract`, `run_hardhat_tests` |
| **Code Generation** | `generate_confidential_contract` (9 patterns incl. `erc7984`), `generate_fhevm_test`, `generate_frontend_dapp` |
| **Encryption** | `encrypt_value`, `encrypt_multiple_values`, `get_encrypted_balance`, `read_contract_state` |
| **ACL** | `check_acl_permission`, `explain_acl_pattern` |
| **Analysis & Errors** | `verify_fhevm_contract`, `decode_fhevm_error` |
| **Network & Gas** | `get_network_config`, `estimate_fhe_gas` |
| **Tutorials** | `get_fhevm_tutorial`, `explain_fhe_type`, `explain_coprocessor`, `explain_erc7984` |
