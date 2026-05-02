import { z } from "zod";

// ── explain_fhe_type ──────────────────────────────────────────────────────────

export const fheTypeSchema = z.object({
  type: z.enum([
    "euint8", "euint16", "euint32", "euint64", "euint128", "euint256",
    "ebool", "eaddress", "eint8", "eint16", "eint32", "eint64",
    "all",
  ]).describe("FHE encrypted type to explain, or 'all' for the full reference"),
});

const TYPE_DOCS: Record<string, string> = {
  euint8: `## euint8 — Encrypted 8-bit Unsigned Integer
Range: 0 to 255

**When to use:** Small counters, enumerated states, short identifiers, game pieces, small percentages.

**Import:**
\`\`\`solidity
import { FHE, euint8, externalEuint8 } from "@fhevm/solidity/lib/FHE.sol";
\`\`\`

**Usage:**
\`\`\`solidity
euint8 level = FHE.asEuint8(1);
euint8 maxLevel = FHE.asEuint8(255);
ebool isMax = FHE.eq(level, maxLevel);
euint8 next = FHE.add(level, FHE.asEuint8(1));
FHE.allowThis(next);
\`\`\`

**Casting:**
\`\`\`solidity
euint8  a = FHE.asEuint8(42);
euint16 b = FHE.asEuint16(a);   // upcast — safe
euint8  c = FHE.asEuint8(b);    // downcast — truncates high bits
\`\`\`

**Gas:** Lowest cost per bit. Prefer when range is small.`,

  euint16: `## euint16 — Encrypted 16-bit Unsigned Integer
Range: 0 to 65,535

**When to use:** Quantities, prices in small units, inventory counts, percentage basis points (0-10000).

**Import:**
\`\`\`solidity
import { FHE, euint16, externalEuint16 } from "@fhevm/solidity/lib/FHE.sol";
\`\`\`

**Usage:**
\`\`\`solidity
euint16 basisPoints = FHE.asEuint16(500); // 5% = 500 bps
euint16 fee = FHE.div(FHE.mul(amount16, basisPoints), 10000);
FHE.allowThis(fee);
\`\`\``,

  euint32: `## euint32 — Encrypted 32-bit Unsigned Integer
Range: 0 to ~4.3 billion

**When to use:** Unix timestamps, block numbers, moderate token amounts, IDs.

**Import:**
\`\`\`solidity
import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
\`\`\`

**Usage:**
\`\`\`solidity
euint32 timestamp = FHE.asEuint32(uint32(block.timestamp));
euint32 expiry = FHE.add(timestamp, FHE.asEuint32(86400)); // +1 day
ebool expired = FHE.gt(FHE.asEuint32(uint32(block.timestamp)), expiry);
FHE.allowThis(expiry);
\`\`\``,

  euint64: `## euint64 — Encrypted 64-bit Unsigned Integer
Range: 0 to ~18.4 quintillion

**When to use:** Token balances (ERC-20 amounts), ETH values, large integers. THE most common type.

**Import:**
\`\`\`solidity
import { FHE, euint64, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
\`\`\`

**The full workflow:**
\`\`\`solidity
// Solidity — receive, use, store
function deposit(externalEuint64 enc, bytes calldata proof) external {
    euint64 amount = FHE.fromExternal(enc, proof);   // 1. verify
    _ensureInit(msg.sender);                          // 2. init if needed
    _balances[msg.sender] = FHE.add(_balances[msg.sender], amount); // 3. operate
    FHE.allowThis(_balances[msg.sender]);             // 4. allowThis ALWAYS
    FHE.allow(_balances[msg.sender], msg.sender);     // 5. allow user
}
\`\`\`

\`\`\`typescript
// TypeScript frontend — encrypt and send
const input = instance.createEncryptedInput(contractAddress, userAddress);
input.add64(1000n);                                  // add value
const { handles, inputProof } = await input.encrypt(); // encrypt
await contract.deposit(handles[0], inputProof);       // send
\`\`\`

\`\`\`typescript
// TypeScript frontend — re-encrypt to read
const handle = await contract.balanceOf(userAddress);
const { publicKey, privateKey } = instance.generateKeypair();
const eip712 = instance.createEIP712(publicKey, contractAddress);
const sig = await signer.signTypedData(eip712.domain, { Reencrypt: eip712.types.Reencrypt }, eip712.message);
const balance = await instance.reencrypt(handle, privateKey, publicKey, sig, contractAddress, userAddress);
console.log("Balance:", balance.toString());
\`\`\``,

  euint128: `## euint128 — Encrypted 128-bit Unsigned Integer
Range: 0 to ~3.4 × 10^38

**When to use:** Very large token amounts (18 decimal tokens), hash fragments, cryptographic values.

\`\`\`solidity
import { FHE, euint128, externalEuint128 } from "@fhevm/solidity/lib/FHE.sol";

euint128 largeAmount = FHE.asEuint128(1e18); // 1 token with 18 decimals
FHE.allowThis(largeAmount);
\`\`\`

**Note:** Higher gas cost than euint64. Only use when range requires it.`,

  euint256: `## euint256 — Encrypted 256-bit Unsigned Integer
Range: 0 to 2^256 - 1

**When to use:** Keccak hashes, maximum-range values, compatibility with uint256 state.

\`\`\`solidity
import { FHE, euint256, externalEuint256 } from "@fhevm/solidity/lib/FHE.sol";

euint256 hash = FHE.asEuint256(uint256(keccak256("secret")));
FHE.allowThis(hash);
\`\`\`

**Warning:** Highest gas cost of all integer types. Only use when 128-bit is insufficient.`,

  ebool: `## ebool — Encrypted Boolean

**When to use:** Encrypted flags, votes (for/against), feature toggles, validation results.

**Critical rule:** ebool CANNOT be used in if() statements. Use FHE.select() instead.

\`\`\`solidity
import { FHE, ebool, externalEbool } from "@fhevm/solidity/lib/FHE.sol";

// ❌ WRONG — compile error
ebool isAdult = FHE.ge(age, FHE.asEuint64(18));
if (isAdult) { ... } // ERROR: ebool is not bool

// ✅ CORRECT — use FHE.select()
ebool isAdult = FHE.ge(age, FHE.asEuint64(18));
euint64 benefit = FHE.select(isAdult, FHE.asEuint64(100), FHE.asEuint64(0));
FHE.allowThis(benefit);
\`\`\`

**Encrypt a bool:**
\`\`\`typescript
input.addBool(true);   // vote "for"
input.addBool(false);  // vote "against"
\`\`\`

**ebool operations:** FHE.and(), FHE.or(), FHE.xor(), FHE.not()`,

  eaddress: `## eaddress — Encrypted Ethereum Address

**When to use:** Hidden beneficiaries, private recipients, confidential whitelists.

\`\`\`solidity
import { FHE, eaddress, externalEaddress } from "@fhevm/solidity/lib/FHE.sol";

mapping(address => eaddress) private _beneficiaries;

function setBeneficiary(externalEaddress encAddr, bytes calldata proof) external {
    eaddress beneficiary = FHE.fromExternal(encAddr, proof);
    _beneficiaries[msg.sender] = beneficiary;
    FHE.allowThis(_beneficiaries[msg.sender]);
    FHE.allow(_beneficiaries[msg.sender], msg.sender);
}

// Compare encrypted addresses
ebool sameAddress = FHE.eq(_beneficiaries[user], otherEncAddress);
\`\`\`

\`\`\`typescript
// Frontend: encrypt an address
input.addAddress("0xAbCd...1234");
\`\`\``,

  eint8: `## eint8 — Encrypted Signed 8-bit Integer
Range: -128 to 127

**When to use:** Temperature changes, signed deltas, relative scores.

\`\`\`solidity
import { FHE, eint8, externalEint8 } from "@fhevm/solidity/lib/FHE.sol";

eint8 delta = FHE.asEint8(-5);  // negative delta
eint8 score = FHE.add(currentScore, delta);
FHE.allowThis(score);
\`\`\`

**Note:** Signed types have the same operations as unsigned but handle two's complement.`,

  eint16: `## eint16 — Encrypted Signed 16-bit Integer — Range: -32,768 to 32,767`,
  eint32: `## eint32 — Encrypted Signed 32-bit Integer — Range: -2,147,483,648 to 2,147,483,647`,
  eint64: `## eint64 — Encrypted Signed 64-bit Integer — Range: -(2^63) to 2^63-1`,
};

TYPE_DOCS.all = `## Complete fhEVM Type Reference

### Unsigned Integer Types

| Type | Bits | Max Value | Gas Cost | Best For |
|---|---|---|---|---|
| \`euint8\` | 8 | 255 | Lowest | Counters, levels, small enums |
| \`euint16\` | 16 | 65,535 | Low | Quantities, basis points |
| \`euint32\` | 32 | 4.3B | Low-med | Timestamps, moderate amounts |
| \`euint64\` | 64 | 18.4 quintillion | Medium | **Token balances — most common** |
| \`euint128\` | 128 | 3.4×10^38 | High | 18-decimal token amounts |
| \`euint256\` | 256 | 2^256-1 | Highest | Hashes, max-range values |

### Signed Integer Types

| Type | Range |
|---|---|
| \`eint8\` | -128 to 127 |
| \`eint16\` | -32,768 to 32,767 |
| \`eint32\` | -2.1B to 2.1B |
| \`eint64\` | -9.2Q to 9.2Q |

### Special Types

| Type | Use Case |
|---|---|
| \`ebool\` | Encrypted boolean — use FHE.select(), never if() |
| \`eaddress\` | Encrypted Ethereum address |

### External Types (function parameters only)

\`externalEuint8/16/32/64/128/256\`, \`externalEbool\`, \`externalEaddress\`

These are for function parameters receiving encrypted input from users. Must be converted with \`FHE.fromExternal()\` before use.

### Casting Between Types

\`\`\`solidity
euint8  a = FHE.asEuint8(42);
euint64 b = FHE.asEuint64(a);    // upcast — safe, zero-extends
euint8  c = FHE.asEuint8(b);     // downcast — truncates high bits
eint64  d = FHE.asEint64(b);     // reinterpret as signed
ebool   e = FHE.asEbool(FHE.asEuint8(1)); // 0=false, nonzero=true
\`\`\`

### Full Operation Reference

| Operation | Types Supported | Notes |
|---|---|---|
| \`FHE.add(a, b)\` | euintXX, eintXX | |
| \`FHE.sub(a, b)\` | euintXX, eintXX | Wraps on underflow |
| \`FHE.mul(a, b)\` | euintXX, eintXX | b can be plaintext scalar |
| \`FHE.div(a, b)\` | euintXX | b MUST be plaintext uint |
| \`FHE.rem(a, b)\` | euintXX | b MUST be plaintext uint |
| \`FHE.and(a, b)\` | euintXX, ebool | Bitwise AND |
| \`FHE.or(a, b)\` | euintXX, ebool | Bitwise OR |
| \`FHE.xor(a, b)\` | euintXX, ebool | Bitwise XOR |
| \`FHE.not(a)\` | euintXX, ebool | Bitwise NOT |
| \`FHE.shl(a, b)\` | euintXX | b = plaintext uint |
| \`FHE.shr(a, b)\` | euintXX | b = plaintext uint |
| \`FHE.rotl(a, b)\` | euintXX | b = plaintext uint |
| \`FHE.rotr(a, b)\` | euintXX | b = plaintext uint |
| \`FHE.eq(a, b)\` | any | Returns ebool |
| \`FHE.ne(a, b)\` | any | Returns ebool |
| \`FHE.lt(a, b)\` | euintXX, eintXX | Returns ebool |
| \`FHE.le(a, b)\` | euintXX, eintXX | Returns ebool |
| \`FHE.gt(a, b)\` | euintXX, eintXX | Returns ebool |
| \`FHE.ge(a, b)\` | euintXX, eintXX | Returns ebool |
| \`FHE.min(a, b)\` | euintXX, eintXX | Returns encrypted min |
| \`FHE.max(a, b)\` | euintXX, eintXX | Returns encrypted max |
| \`FHE.select(c, a, b)\` | ebool, any, any | Encrypted conditional |
| \`FHE.fromExternal(e, p)\` | externalXX | Verify ZK proof + convert |
| \`FHE.asEuintXX(v)\` | uint/plaintext | Encrypt a plaintext |
| \`FHE.asEbool(v)\` | uint8/bool | Encrypt a bool |
| \`FHE.allowThis(h)\` | any handle | Grant contract access |
| \`FHE.allow(h, a)\` | any handle | Grant address access |
| \`FHE.allowTransient(h, a)\` | any handle | Same-tx only |
| \`FHE.requestDecryption(h, cb)\` | bytes32[] | Async on-chain decrypt |
| \`FHE.makePubliclyDecryptable(h)\` | any handle | Mark for public decrypt |`;

export function explainFheType(input: z.infer<typeof fheTypeSchema>): string {
  const doc = TYPE_DOCS[input.type];
  return doc ?? `Unknown type: ${input.type}. Use one of: ${Object.keys(TYPE_DOCS).join(", ")}`;
}

// ── get_fhevm_tutorial ────────────────────────────────────────────────────────

export const tutorialSchema = z.object({
  topic: z.enum([
    "quickstart",
    "first-contract",
    "confidential-token",
    "encrypted-voting",
    "frontend-setup",
    "re-encryption",
    "on-chain-decryption",
    "testing",
    "deployment",
    "openzeppelin",
  ]).describe("Tutorial topic to explain step by step"),
});

const TUTORIALS: Record<string, string> = {
  quickstart: `## fhEVM Quickstart — From Zero to Deployed in 10 Minutes

### Step 1: Create project

\`\`\`bash
mkdir my-fhevm-app && cd my-fhevm-app
npm init -y
npm install --save-dev hardhat @fhevm/hardhat-plugin @fhevm/solidity @nomicfoundation/hardhat-ethers ethers
npm install --save-dev typescript ts-node @types/node chai@^4 @types/chai
\`\`\`

### Step 2: hardhat.config.ts

\`\`\`typescript
import "@fhevm/hardhat-plugin"; // ← MUST be first
import "@nomicfoundation/hardhat-ethers";
import { HardhatUserConfig } from "hardhat/config";

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.28",
    settings: {
      evmVersion: "cancun", // ← REQUIRED
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "https://eth-sepolia.public.blastapi.io",
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
    },
  },
};
export default config;
\`\`\`

### Step 3: Write your first contract (contracts/Counter.sol)

\`\`\`solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64 } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

contract Counter is SepoliaFHEVMConfig {
    euint64 private _count;

    constructor() {
        _count = FHE.asEuint64(0);
        FHE.allowThis(_count);
    }

    function increment() external {
        _count = FHE.add(_count, FHE.asEuint64(1));
        FHE.allowThis(_count);
        FHE.allow(_count, msg.sender);
    }

    function getCount() external view returns (euint64) {
        return _count;
    }
}
\`\`\`

### Step 4: Compile

\`\`\`bash
npx hardhat compile
\`\`\`

### Step 5: Write a test (test/Counter.test.ts)

\`\`\`typescript
import "@fhevm/hardhat-plugin";
import { ethers } from "hardhat";
import { expect } from "chai";

describe("Counter", function () {
  it("increments encrypted count", async function () {
    const [owner] = await ethers.getSigners();
    const instance = await (hre as any).fhevm.createInstance();

    const Counter = await ethers.getContractFactory("Counter");
    const counter = await Counter.deploy();

    await counter.increment();

    const handle = await counter.getCount();
    const value = instance.decrypt(await counter.getAddress(), handle);
    expect(value).to.equal(1n);
  });
});
\`\`\`

### Step 6: Run tests

\`\`\`bash
npx hardhat test
\`\`\`

### Step 7: Deploy to Sepolia

\`\`\`bash
PRIVATE_KEY=0x... npx hardhat run scripts/deploy.ts --network sepolia
\`\`\``,

  "first-contract": `## Your First fhEVM Contract — Complete Guide

The core pattern every fhEVM contract follows:

### The Template

\`\`\`solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

contract MyFirst is SepoliaFHEVMConfig {
    // 1. Store encrypted state as mapping of handles
    mapping(address => euint64) private _values;

    // 2. Receive encrypted input from user
    function store(externalEuint64 encValue, bytes calldata inputProof) external {
        // 3. Verify ZK proof and convert to usable type
        euint64 value = FHE.fromExternal(encValue, inputProof);

        // 4. Initialize if first use
        if (euint64.unwrap(_values[msg.sender]) == 0) {
            _values[msg.sender] = FHE.asEuint64(0);
        }

        // 5. Perform FHE operation
        _values[msg.sender] = FHE.add(_values[msg.sender], value);

        // 6. ALWAYS grant permissions after assignment
        FHE.allowThis(_values[msg.sender]);   // contract can use next tx
        FHE.allow(_values[msg.sender], msg.sender); // user can read
    }

    // 7. Return handle — user re-encrypts client-side to read
    function getValue(address user) external view returns (euint64) {
        return _values[user];
    }
}
\`\`\`

### The Golden Rules

1. \`FHE.allowThis()\` after EVERY assignment — no exceptions
2. \`FHE.fromExternal()\` before using any external input
3. Initialize mapping slots before first FHE operation
4. Never \`if(ebool)\` — always \`FHE.select()\`
5. Users read via client-side re-encryption, not on-chain decryption`,

  "confidential-token": `## Build a Confidential ERC-20 Token

### What makes it different from ERC-20
- Balances are \`euint64\` handles, not \`uint256\`
- Transfers use FHE.select() to prevent overdrafts without revealing balances
- Users read their balance via re-encryption (not a simple view call)
- Transfer amounts are encrypted — nobody sees how much was transferred

### Contract structure

\`\`\`solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;
import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

contract ConfidentialToken is SepoliaFHEVMConfig {
    string public name;
    string public symbol;

    mapping(address => euint64) private _balances;

    constructor(string memory _name, string memory _symbol) {
        name = _name; symbol = _symbol;
    }

    function mint(address to, uint64 amount) external {
        _ensureInit(to);
        _balances[to] = FHE.add(_balances[to], FHE.asEuint64(amount));
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);
    }

    function transfer(address to, externalEuint64 enc, bytes calldata proof) external {
        euint64 amount = FHE.fromExternal(enc, proof);
        _ensureInit(msg.sender);
        _ensureInit(to);

        ebool ok = FHE.ge(_balances[msg.sender], amount);  // check balance
        _balances[msg.sender] = FHE.select(ok,
            FHE.sub(_balances[msg.sender], amount),
            _balances[msg.sender]  // no change if insufficient
        );
        _balances[to] = FHE.select(ok,
            FHE.add(_balances[to], amount),
            _balances[to]  // no change if sender had insufficient
        );

        FHE.allowThis(_balances[msg.sender]); FHE.allow(_balances[msg.sender], msg.sender);
        FHE.allowThis(_balances[to]);         FHE.allow(_balances[to], to);
    }

    function balanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    function _ensureInit(address user) internal {
        if (euint64.unwrap(_balances[user]) == 0) {
            _balances[user] = FHE.asEuint64(0);
            FHE.allowThis(_balances[user]);
            FHE.allow(_balances[user], user);
        }
    }
}
\`\`\`

### Frontend: transfer tokens

\`\`\`typescript
async function transfer(to: string, amount: bigint) {
    const instance = await getFhevmInstance();
    const input = instance.createEncryptedInput(contractAddress, userAddress);
    input.add64(amount);
    const { handles, inputProof } = await input.encrypt();
    await token.transfer(to, handles[0], inputProof);
}
\`\`\`

### Frontend: read balance

\`\`\`typescript
async function getBalance(address: string): Promise<bigint> {
    const handle = await token.balanceOf(address);
    if (handle === 0n) return 0n; // not initialized

    const instance = await getFhevmInstance();
    const { publicKey, privateKey } = instance.generateKeypair();
    const eip712 = instance.createEIP712(publicKey, contractAddress);
    const sig = await signer.signTypedData(eip712.domain, { Reencrypt: eip712.types.Reencrypt }, eip712.message);
    return await instance.reencrypt(handle, privateKey, publicKey, sig, contractAddress, address);
}
\`\`\``,

  "frontend-setup": `## Frontend Setup for fhEVM dApp

### 1. Install SDK

\`\`\`bash
npm install @zama-fhe/relayer-sdk
\`\`\`

### 2. Vite config (REQUIRED — WASM needs special CORS headers)

\`\`\`typescript
// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ["@zama-fhe/relayer-sdk"], // don't pre-bundle WASM
  },
  server: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
  },
});
\`\`\`

### 3. fhEVM instance singleton

\`\`\`typescript
// src/utils/fhevm.ts
import { createInstance, SepoliaConfig, type FhevmInstance } from "@zama-fhe/relayer-sdk";

let _instance: FhevmInstance | null = null;

export async function getFhevmInstance(): Promise<FhevmInstance> {
    if (!_instance) {
        _instance = await createInstance(SepoliaConfig);
    }
    return _instance;
}
\`\`\`

### 4. Encrypt and send

\`\`\`typescript
import { getFhevmInstance } from "./utils/fhevm";
import { BrowserProvider, Contract } from "ethers";

async function sendEncryptedValue(amount: bigint) {
    const provider = new BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const userAddress = await signer.getAddress();

    const instance = await getFhevmInstance();
    const input = instance.createEncryptedInput(CONTRACT_ADDRESS, userAddress);
    input.add64(amount);
    const { handles, inputProof } = await input.encrypt();

    const contract = new Contract(CONTRACT_ADDRESS, ABI, signer);
    const tx = await contract.deposit(handles[0], inputProof);
    await tx.wait();
}
\`\`\`

### 5. Read encrypted value (re-encryption)

\`\`\`typescript
async function readEncryptedBalance(address: string): Promise<bigint> {
    const provider = new BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = new Contract(CONTRACT_ADDRESS, ABI, provider);

    const handle = await contract.balanceOf(address);
    if (handle === 0n) return 0n;

    const instance = await getFhevmInstance();
    const { publicKey, privateKey } = instance.generateKeypair();
    const eip712 = instance.createEIP712(publicKey, CONTRACT_ADDRESS);
    const sig = await signer.signTypedData(
        eip712.domain,
        { Reencrypt: eip712.types.Reencrypt },
        eip712.message
    );

    return await instance.reencrypt(
        handle, privateKey, publicKey, sig, CONTRACT_ADDRESS, address
    );
}
\`\`\`

### 6. React component example

\`\`\`typescript
import { useState } from "react";
import { getFhevmInstance } from "./utils/fhevm";

function EncryptedBalance({ contractAddress, userAddress }: Props) {
    const [balance, setBalance] = useState<bigint | null>(null);
    const [loading, setLoading] = useState(false);

    async function reveal() {
        setLoading(true);
        try {
            const val = await readEncryptedBalance(userAddress);
            setBalance(val);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div>
            {balance !== null ? <p>Balance: {balance.toString()}</p> : <p>Balance: hidden</p>}
            <button onClick={reveal} disabled={loading}>
                {loading ? "Decrypting..." : "Reveal Balance"}
            </button>
        </div>
    );
}
\`\`\``,

  "re-encryption": `## Re-encryption — How Users Read Their Own Encrypted Data

Re-encryption lets a user read their own encrypted value WITHOUT decrypting it on-chain.
The contract never sees the plaintext. The user gets a version encrypted to their temporary key.

### How it works

1. User generates a one-time keypair (publicKey, privateKey)
2. User signs an EIP-712 message proving they own the address
3. KMS Gateway re-encrypts the ciphertext under the user's publicKey
4. User decrypts locally with their privateKey
5. Nobody else can read the value

### Complete TypeScript code

\`\`\`typescript
import { getFhevmInstance } from "./utils/fhevm";
import { BrowserProvider, Contract } from "ethers";

async function reencryptAndRead(
    contractAddress: string,
    handle: bigint,  // the euint64 handle returned by the contract
    userAddress: string
): Promise<bigint> {
    const provider = new BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const instance = await getFhevmInstance();

    // 1. Generate one-time keypair
    const { publicKey, privateKey } = instance.generateKeypair();

    // 2. Create EIP-712 authorization
    const eip712 = instance.createEIP712(publicKey, contractAddress);

    // 3. User signs — this is what appears in MetaMask
    const signature = await signer.signTypedData(
        eip712.domain,
        { Reencrypt: eip712.types.Reencrypt },
        eip712.message
    );

    // 4. Re-encrypt + decrypt in one call
    const plaintext = await instance.reencrypt(
        handle,           // ciphertext handle from contract
        privateKey,       // user's temporary private key
        publicKey,        // user's temporary public key
        signature,        // EIP-712 signature
        contractAddress,  // contract that owns the ciphertext
        userAddress       // must match signer
    );

    return plaintext; // now you have the plaintext bigint
}
\`\`\`

### In Hardhat tests (mock mode)

\`\`\`typescript
// In mock mode, re-encryption is synchronous
const handle = await contract.balanceOf(user.address);
const instance = await hre.fhevm.createInstance();
const value = instance.decrypt(contractAddress, handle);
console.log("Balance:", value.toString()); // immediate, no signature needed
\`\`\`

### Common errors

| Error | Cause | Fix |
|---|---|---|
| KMS signature invalid | stale keypair or wrong address | Generate fresh keypair per read |
| handle is 0 | uninitialized slot | Check \`euint64.unwrap(handle) !== 0\` first |
| Not allowed | FHE.allow() not called | Contract must call FHE.allow(handle, userAddress) |`,

  "on-chain-decryption": `## On-Chain Decryption — Public Reveal via Gateway

Use this when the CONTRACT needs to act on a plaintext value (e.g., reveal auction winner, publish vote results).
For users reading their own data, use re-encryption instead — it's cheaper.

### The two-step async flow

1. Contract calls \`FHE.requestDecryption(handles, callbackSelector)\`
2. Gateway chain processes the request (~1-2 blocks on Sepolia)
3. Gateway calls your callback with the plaintext values + KMS proof
4. Callback verifies proof and stores/acts on plaintext

### Complete pattern

\`\`\`solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64 } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

contract RevealExample is SepoliaFHEVMConfig {
    euint64 private _result;
    uint64 public publicResult;         // set after decryption
    uint256 public pendingRequestId;
    bool public revealed;

    event ResultRevealed(uint64 value);

    function storeResult(uint64 val) external {
        _result = FHE.asEuint64(val);
        FHE.allowThis(_result);
    }

    /// @notice Step 1: Request decryption
    function requestReveal() external {
        require(!revealed, "Already revealed");
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = euint64.unwrap(_result);

        // Gateway will call fulfillReveal when done
        pendingRequestId = FHE.requestDecryption(handles, this.fulfillReveal.selector);
    }

    /// @notice Step 2: Gateway calls this with the plaintext
    function fulfillReveal(
        uint256 requestId,
        bytes memory cleartexts,      // ABI-encoded plaintext values
        bytes memory decryptionProof  // KMS signatures — MUST verify
    ) public returns (bool) {
        require(requestId == pendingRequestId, "Unknown request");
        FHE.checkSignatures(requestId, cleartexts, decryptionProof); // ← REQUIRED
        publicResult = abi.decode(cleartexts, (uint64));
        revealed = true;
        emit ResultRevealed(publicResult);
        return true;
    }
}
\`\`\`

### Decoding multiple handles

\`\`\`solidity
// If you requested 2 handles:
bytes32[] memory handles = new bytes32[](2);
handles[0] = euint64.unwrap(value1);
handles[1] = euint64.unwrap(value2);
pendingRequestId = FHE.requestDecryption(handles, this.myCallback.selector);

// Callback decodes both:
function myCallback(uint256 reqId, bytes memory cleartexts, bytes memory proof) public returns (bool) {
    FHE.checkSignatures(reqId, cleartexts, proof);
    (uint64 v1, uint64 v2) = abi.decode(cleartexts, (uint64, uint64));
    // act on v1 and v2
    return true;
}
\`\`\`

### Waiting for callback in TypeScript

\`\`\`typescript
const tx = await contract.requestReveal();
const receipt = await tx.wait();

// Wait for callback (Gateway takes ~1-2 Sepolia blocks)
await new Promise(resolve => setTimeout(resolve, 15000)); // wait 15s

const result = await contract.publicResult();
console.log("Revealed:", result.toString());
\`\`\``,

  testing: `## Testing fhEVM Contracts

### Setup

\`\`\`typescript
// hardhat.config.ts — plugin must be FIRST
import "@fhevm/hardhat-plugin";
import "@nomicfoundation/hardhat-ethers";

// package.json — chai MUST be v4
// "chai": "^4.2.0"  (NOT v5)
\`\`\`

### Basic test structure

\`\`\`typescript
import "@fhevm/hardhat-plugin";
import { ethers, hre } from "hardhat";
import { expect } from "chai";
import type { FhevmInstance } from "@fhevm/hardhat-plugin";

describe("MyContract", function () {
    let contract: any;
    let instance: FhevmInstance;
    let owner: any;
    let alice: any;

    beforeEach(async function () {
        [owner, alice] = await ethers.getSigners();
        const Factory = await ethers.getContractFactory("MyContract");
        contract = await Factory.deploy();
        instance = await (hre as any).fhevm.createInstance();
    });

    it("stores encrypted value", async function () {
        const contractAddr = await contract.getAddress();

        // Encrypt in mock mode (sync, no network)
        const input = instance.createEncryptedInput(contractAddr, owner.address);
        input.add64(1000n);
        const { handles, inputProof } = input.encrypt(); // sync in mock

        await contract.store(handles[0], inputProof);

        const handle = await contract.getValue(owner.address);
        const value = instance.decrypt(contractAddr, handle);
        expect(value).to.equal(1000n);
    });

    it("transfer respects balance", async function () {
        const contractAddr = await contract.getAddress();

        // Mint 500 to owner
        await contract.mint(owner.address, 500n);

        // Try to transfer 1000 (should silently no-op)
        const input = instance.createEncryptedInput(contractAddr, owner.address);
        input.add64(1000n);
        const { handles, inputProof } = input.encrypt();
        await contract.transfer(alice.address, handles[0], inputProof);

        const ownerBal = instance.decrypt(contractAddr, await contract.balanceOf(owner.address));
        expect(ownerBal).to.equal(500n); // unchanged — transfer was silently rejected
    });
});
\`\`\`

### Mock vs Real mode

| Feature | Hardhat Mock | Sepolia |
|---|---|---|
| input.encrypt() | Synchronous | Async (awaited) |
| FHE operations | Instant | ~10s coprocessor delay |
| ACL checks | Simulated | Real on-chain |
| Gas costs | Estimated | Real ETH |
| Re-encryption | \`instance.decrypt()\` | Full EIP-712 flow |
| Network needed | No | Yes |

**Use mock for unit tests. Use Sepolia for integration tests only.**

### Testing encrypted comparisons

\`\`\`typescript
it("ge comparison works", async function () {
    const contractAddr = await contract.getAddress();

    // Store 100
    const input = instance.createEncryptedInput(contractAddr, owner.address);
    input.add64(100n);
    const { handles, inputProof } = input.encrypt();
    await contract.store(handles[0], inputProof);

    // Check if >= 50 (should be true → result = 1)
    const resultHandle = await contract.checkThreshold(FHE.asEuint64(50n));
    const result = instance.decrypt(contractAddr, resultHandle);
    expect(result).to.equal(1n); // ebool true = 1n
});
\`\`\``,

  deployment: `## Deploying fhEVM Contracts to Sepolia

### Prerequisites

1. **Sepolia ETH** — Get from [sepoliafaucet.com](https://sepoliafaucet.com) or [Alchemy faucet](https://sepoliafaucet.com)
2. **Sepolia RPC** — Free from [blastapi.io](https://blastapi.io) or [alchemy.com](https://alchemy.com)
3. **Private key** — A dedicated deployer wallet (not your main wallet)

### hardhat.config.ts

\`\`\`typescript
import "@fhevm/hardhat-plugin"; // must be first
import "@nomicfoundation/hardhat-ethers";
import { HardhatUserConfig } from "hardhat/config";

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.28",
    settings: {
      evmVersion: "cancun", // REQUIRED
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "https://eth-sepolia.public.blastapi.io",
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
      chainId: 11155111,
    },
  },
};
export default config;
\`\`\`

### Deploy script (scripts/deploy.ts)

\`\`\`typescript
import { ethers } from "hardhat";

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("Deploying from:", deployer.address);
    console.log("Balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)));

    const Factory = await ethers.getContractFactory("MyContract");
    const contract = await Factory.deploy();
    await contract.waitForDeployment();

    const address = await contract.getAddress();
    console.log("Deployed to:", address);
    console.log("Explorer:", \`https://sepolia.etherscan.io/address/\${address}\`);
}

main().catch(console.error);
\`\`\`

### Deploy command

\`\`\`bash
PRIVATE_KEY=0x... SEPOLIA_RPC_URL=https://... npx hardhat run scripts/deploy.ts --network sepolia
\`\`\`

### Verify on Etherscan

\`\`\`bash
npm install --save-dev @nomicfoundation/hardhat-verify

# In hardhat.config.ts:
etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY,
},

# Run:
npx hardhat verify --network sepolia 0xYourContractAddress "ConstructorArg1"
\`\`\`

### Post-deployment checklist

- [ ] Contract address saved
- [ ] Etherscan verified
- [ ] Frontend updated with new address
- [ ] Frontend \`createEncryptedInput(newAddress, ...)\` uses new address
- [ ] Test one transaction on Sepolia before going live`,

  openzeppelin: `## Using OpenZeppelin Confidential Contracts with fhEVM

OpenZeppelin provides fhEVM-compatible base contracts at [github.com/OpenZeppelin/openzeppelin-contracts-fhe](https://github.com/OpenZeppelin/openzeppelin-contracts-fhe).

### Install

\`\`\`bash
npm install @openzeppelin/contracts-fhe
\`\`\`

### ConfidentialERC20 base contract

\`\`\`solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import "@openzeppelin/contracts-fhe/token/ERC20/ConfidentialERC20.sol";

/// @notice Your token inherits all the confidential ERC-20 logic
contract MyToken is ConfidentialERC20 {
    constructor(string memory name, string memory symbol) ConfidentialERC20(name, symbol) {
        // Mint initial supply to deployer
        _mint(msg.sender, 1_000_000 * 10**6); // 1M tokens, 6 decimals
    }
}
\`\`\`

What you get for free:
- Encrypted balances mapping
- Encrypted allowances
- transfer() with overflow-safe FHE.select()
- approve() and transferFrom()
- Correct ACL patterns throughout
- balanceOf() returning euint64 handle

### ConfidentialAccessControl

\`\`\`solidity
import "@openzeppelin/contracts-fhe/access/ConfidentialAccessControl.sol";

contract MyProtocol is ConfidentialAccessControl {
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN");

    function sensitiveAction() external onlyRole(ADMIN_ROLE) {
        // only ADMIN_ROLE holders can call
    }
}
\`\`\`

### Combining with Zama's fhEVM

\`\`\`solidity
import "@openzeppelin/contracts-fhe/token/ERC20/ConfidentialERC20.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

// Inherit both
contract MyToken is ConfidentialERC20, SepoliaFHEVMConfig {
    constructor() ConfidentialERC20("MyToken", "MTK") {}
}
\`\`\`

### Resources
- GitHub: https://github.com/OpenZeppelin/openzeppelin-contracts-fhe
- Docs: https://docs.openzeppelin.com/contracts-fhe`,

  "encrypted-voting": `## Build Encrypted Voting Contract

Sealed-ballot voting where individual votes stay encrypted until admin reveals results.

### How it works
1. Voters encrypt their vote (1=for, 0=against) client-side
2. Contract accumulates encrypted vote tallies using FHE.add()
3. After voting ends, admin calls requestReveal()
4. Gateway decrypts the totals and triggers the callback
5. Results are published on-chain

### Contract

\`\`\`solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;
import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

contract Vote is SepoliaFHEVMConfig {
    address public admin;
    string public question;
    uint256 public endTime;

    euint64 private _votesFor;
    euint64 private _votesAgainst;
    mapping(address => bool) public voted;

    uint64 public resultFor;
    uint64 public resultAgainst;
    bool public revealed;
    uint256 public decryptionRequestId;

    constructor(string memory _question, uint256 duration) {
        admin = msg.sender;
        question = _question;
        endTime = block.timestamp + duration;
        _votesFor = FHE.asEuint64(0); FHE.allowThis(_votesFor);
        _votesAgainst = FHE.asEuint64(0); FHE.allowThis(_votesAgainst);
    }

    function castVote(externalEuint64 encVote, bytes calldata proof) external {
        require(block.timestamp < endTime, "Voting closed");
        require(!voted[msg.sender], "Already voted");
        euint64 vote = FHE.fromExternal(encVote, proof);
        ebool isFor = FHE.eq(vote, FHE.asEuint64(1));
        _votesFor     = FHE.add(_votesFor, FHE.select(isFor, FHE.asEuint64(1), FHE.asEuint64(0)));
        _votesAgainst = FHE.add(_votesAgainst, FHE.select(isFor, FHE.asEuint64(0), FHE.asEuint64(1)));
        FHE.allowThis(_votesFor); FHE.allowThis(_votesAgainst);
        voted[msg.sender] = true;
    }

    function revealResults() external {
        require(msg.sender == admin, "Not admin");
        require(block.timestamp >= endTime, "Not ended");
        bytes32[] memory handles = new bytes32[](2);
        handles[0] = euint64.unwrap(_votesFor);
        handles[1] = euint64.unwrap(_votesAgainst);
        decryptionRequestId = FHE.requestDecryption(handles, this.fulfillReveal.selector);
    }

    function fulfillReveal(uint256 reqId, bytes memory cleartexts, bytes memory proof) public returns (bool) {
        FHE.checkSignatures(reqId, cleartexts, proof);
        (resultFor, resultAgainst) = abi.decode(cleartexts, (uint64, uint64));
        revealed = true;
        return true;
    }
}
\`\`\`

### Frontend: cast vote

\`\`\`typescript
async function castVote(voteFor: boolean) {
    const instance = await getFhevmInstance();
    const input = instance.createEncryptedInput(CONTRACT_ADDRESS, userAddress);
    input.add64(voteFor ? 1n : 0n); // encrypt the vote
    const { handles, inputProof } = await input.encrypt();
    await contract.castVote(handles[0], inputProof);
}
\`\`\``,
};

export function getFhevmTutorial(input: z.infer<typeof tutorialSchema>): string {
  return TUTORIALS[input.topic] ?? `Tutorial not found. Available: ${Object.keys(TUTORIALS).join(", ")}`;
}

// ── explain_coprocessor ───────────────────────────────────────────────────────

export const coprocessorSchema = z.object({
  aspect: z.enum([
    "overview",
    "architecture",
    "async-flow",
    "gas-model",
    "mock-mode",
  ]).default("overview"),
});

export function explainCoprocessor(input: z.infer<typeof coprocessorSchema>): string {
  const docs: Record<string, string> = {
    overview: `## fhEVM Coprocessor — Overview

The fhEVM coprocessor is an off-chain service that performs the actual FHE (Fully Homomorphic Encryption) arithmetic.

### Why off-chain?

Real TFHE operations (addition, multiplication on ciphertexts) require milliseconds to seconds of compute and hundreds of MB of memory. This is impossible on-chain. The coprocessor makes this practical.

### Key insight

Your Solidity contract never runs FHE math. It only:
1. Emits events describing the operations to perform
2. Stores the resulting **handles** (bytes32 references to ciphertexts)

The coprocessor watches for these events, executes the FHE math off-chain, and stores results in a ciphertext database. The handles are the keys to look up results in that database.

### Components

| Component | Role |
|---|---|
| **EVM** | Runs Solidity, stores handles, emits events |
| **Coprocessor** | Executes FHE math, stores ciphertext DB |
| **ACL Contract** | On-chain permission registry for handle access |
| **KMS** | Key Management Service — holds the master FHE key |
| **Gateway** | Bridges EVM ↔ KMS for decryption requests |
| **Relayer** | Routes re-encryption requests for users |`,

    architecture: `## fhEVM Architecture — Deep Dive

\`\`\`
User Transaction
      │
      ▼
┌─────────────────────────────────────────────────┐
│  Ethereum / Sepolia EVM                         │
│                                                  │
│  Contract.transfer(enc, proof)                  │
│    └─ FHE.fromExternal() → validates ZK proof   │
│    └─ FHE.add(a, b) → emits ComputationEvent   │  ← No actual math!
│    └─ FHE.allowThis() → writes to ACL contract │
│    └─ handle stored in state                    │
└──────────────────┬──────────────────────────────┘
                   │ Events picked up
                   ▼
┌─────────────────────────────────────────────────┐
│  Zama Coprocessor (off-chain)                   │
│                                                  │
│  Reads ComputationEvent                         │
│  Fetches ciphertexts from DB using handles      │
│  Executes: TFHE.add(ct_a, ct_b) → ct_result    │  ← Real FHE here
│  Stores ct_result in ciphertext DB              │
│  New handle (bytes32) maps to ct_result         │
└──────────────────┬──────────────────────────────┘
                   │ Result handle available
                   ▼
┌─────────────────────────────────────────────────┐
│  On next transaction                            │
│  Contract reads handle → coprocessor provides  │
│  FHE operations on result handle work fine     │
└─────────────────────────────────────────────────┘
\`\`\`

### Ciphertext Database

Ciphertexts are identified by their \`bytes32\` handle. The handle is deterministically derived from:
- Input values
- Operation type
- Block context

This is why handles are meaningless unless you have the FHE key — you can't decrypt from the handle alone.

### ACL Contract

\`0x687820221192C5B662b25367F70076A37bc79b6c\` (Sepolia)

Every FHE.allow() call writes a permission entry here. The coprocessor checks ACL before serving any ciphertext.`,

    "async-flow": `## fhEVM Async Operation Flow

### Regular transaction flow

\`\`\`
tx submitted → EVM runs → handles updated → tx mined (1 block)
Then separately: coprocessor computes FHE result (async, ~1-3 blocks later)
\`\`\`

**Important:** When you read a handle after a FHE operation, the RESULT may not be available immediately on Sepolia (unlike mock mode where it's instant).

### Practical implications

\`\`\`typescript
// ✅ This works fine — handles are available after tx mines
const tx = await contract.transfer(to, handles[0], inputProof);
await tx.wait(); // wait for tx to mine

// The handle is updated in state
const newBalanceHandle = await contract.balanceOf(user);
// But on Sepolia, the ciphertext behind this handle may take 1-3 blocks
// to be computed by the coprocessor

// For testing: mock mode is instant
// For Sepolia: add a wait or use event polling
await new Promise(r => setTimeout(r, 10000)); // wait for coprocessor
\`\`\`

### requestDecryption flow (async callback)

\`\`\`
contract calls FHE.requestDecryption(handles, callbackSelector)
  │
  ├─ Event emitted with request ID
  │
  ▼ (~1-2 Sepolia blocks later)
Gateway sees the event
  │
  ├─ Fetches ciphertext from coprocessor DB
  ├─ Decrypts using KMS
  └─ Calls: contract.callbackSelector(requestId, cleartexts, proof)
       │
       └─ Your callback stores the plaintext ✅
\`\`\``,

    "gas-model": `## fhEVM Gas Model

### Two-layer costs

**Layer 1 — On-chain EVM gas (you pay in ETH):**
- ACL writes (FHE.allow, FHE.allowThis): ~20-30k gas each
- FHE.fromExternal (ZK proof verify): ~50-80k gas
- FHE.requestDecryption: ~40-60k gas
- FHE.add/mul/select (event emit only): ~5-15k gas

**Layer 2 — Coprocessor compute (currently subsidized on testnet):**
- The actual FHE arithmetic runs off-chain
- On mainnet: paid via coprocessor fee mechanism (TBD)
- On Sepolia: free during testnet

### Optimization tips

| Strategy | Savings |
|---|---|
| Use FHE.allowTransient() instead of FHE.allow() for same-tx | ~15k gas per call |
| Pack multiple inputs into one proof | Saves one FHE.fromExternal() call |
| Use smaller types (euint8 vs euint64) | Reduces coprocessor compute time |
| Minimize FHE.requestDecryption() | ~60k gas each, use re-encrypt instead |
| Chain FHE operations before storing | One ACL write instead of many |

### Real gas numbers (approximate, Sepolia)

\`\`\`
deploy(ConfidentialToken):    ~800,000 gas
mint(100 tokens):             ~150,000 gas
transfer():                   ~250,000 gas
FHE.fromExternal() call:      ~80,000 gas
FHE.requestDecryption():      ~60,000 gas
FHE.allowThis():              ~25,000 gas
FHE.allow():                  ~25,000 gas
FHE.allowTransient():         ~8,000 gas
\`\`\``,

    "mock-mode": `## Hardhat Mock Mode vs Sepolia

### Mock Mode (default: \`npx hardhat test\`)

The @fhevm/hardhat-plugin intercepts all FHE operations and simulates them:
- No coprocessor needed
- No Sepolia ETH needed
- Operations are synchronous
- Tests run in seconds not minutes
- \`input.encrypt()\` is synchronous (no \`await\`)
- \`instance.decrypt()\` works immediately

\`\`\`typescript
// Mock mode test
const input = instance.createEncryptedInput(contractAddr, user.address);
input.add64(1000n);
const { handles, inputProof } = input.encrypt(); // SYNC — no await
await contract.store(handles[0], inputProof);
const value = instance.decrypt(contractAddr, await contract.getValue(user.address));
// value is immediately available
\`\`\`

### Sepolia Mode (\`--network sepolia\`)

Real FHE, real coprocessor, real gas:
- \`input.encrypt()\` is async (must await)
- Coprocessor result available after ~1-3 blocks
- Re-encryption requires full EIP-712 flow
- Gateway decryption takes 1-2 blocks

\`\`\`typescript
// Sepolia mode test
const { handles, inputProof } = await input.encrypt(); // ASYNC — await required
await contract.store(handles[0], inputProof);
await new Promise(r => setTimeout(r, 15000)); // wait for coprocessor
// Then re-encrypt to read
\`\`\`

### Recommendation

Write all your tests against mock mode. Only run on Sepolia for final integration verification.`,
  };

  return docs[input.aspect];
}
