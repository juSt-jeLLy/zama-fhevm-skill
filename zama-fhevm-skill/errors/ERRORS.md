# fhEVM Complete Error Reference

> Linked to `decode_fhevm_error` MCP tool — paste any error into your AI and it maps to this catalog.
> Version: v2.2.6 | Source: Zama fhEVM contracts, community forum, real deployment experience

---

## Quick Diagnostic Checklist

Run through this before digging deeper:

1. ✅ Did you call `FHE.allowThis(handle)` after **every** ciphertext assignment?
2. ✅ Did you call `FHE.allow(handle, userAddress)` for every address that reads it?
3. ✅ Is every encrypted mapping initialized before first use (not `bytes32(0)`)?
4. ✅ Did you convert `externalEuintXX` via `FHE.fromExternal(enc, proof)` before use?
5. ✅ Is `evmVersion: "cancun"` set in `hardhat.config.ts`?
6. ✅ Does your contract inherit the right config for the deployment network?
7. ✅ Is your `inputProof` generated for the exact `(contractAddress, msg.sender)` pair?
8. ✅ Are you using `chai@^4` (not v5)?
9. ✅ Are the CORS headers set in Vite for WASM?
10. ✅ Is `@fhevm/hardhat-plugin` the **first** import in `hardhat.config.ts`?
11. ✅ Is `FHEVM_PRIVATE_KEY` set in your MCP config `env` block (not in a project `.env`)?
12. ✅ Is your encrypted input value within the range of the type? (e.g. euint8 max = 255)

---

## Table of Contents

1. [ACL / Access Control Errors](#1-acl--access-control-errors)
2. [Handle Errors](#2-handle-errors)
3. [Input Proof / ZK Verification Errors](#3-input-proof--zk-verification-errors)
4. [Input Length / Type Errors (Solidity Custom Errors)](#4-input-length--type-errors-solidity-custom-errors)
5. [Decryption / KMS / Callback Errors](#5-decryption--kms--callback-errors)
6. [Hardhat / Compilation Errors](#6-hardhat--compilation-errors)
7. [Solidity Type Errors](#7-solidity-type-errors)
8. [Gas / Computation Errors](#8-gas--computation-errors)
9. [Frontend / SDK / WASM Errors](#9-frontend--sdk--wasm-errors)
10. [Testing Errors](#10-testing-errors)
11. [Deployment / Network Errors](#11-deployment--network-errors)
12. [OpenZeppelin Confidential Contracts Errors](#12-openzeppelin-confidential-contracts-errors)
13. [MCP Server / Config Errors](#13-mcp-server--config-errors)

---

## 1. ACL / Access Control Errors

### `ACL: Not allowed` / `ACL_NotAllowed`

**Source:** `ACL.sol` — `checkAllowedCaller()` / `isAllowed()`
**When:** Any tx where a contract tries to use a ciphertext handle it no longer has permission to access.
**Root cause:** `FHE.allowThis()` was not called after the last ciphertext assignment. Each assignment produces a **new handle** — the old ACL entry is invalid.

```solidity
// ❌ WRONG — _balances[user] reassigned, new handle has no ACL entry
_balances[user] = FHE.add(_balances[user], amount);
// Next tx: ACL: Not allowed

// ✅ CORRECT — re-grant after every assignment
_balances[user] = FHE.add(_balances[user], amount);
FHE.allowThis(_balances[user]);       // this contract reads it next tx
FHE.allow(_balances[user], user);     // user reads/re-encrypts it
```

**Prevention:** Add `FHE.allowThis()` immediately after every `euintXX =` assignment. Use `verify_fhevm_contract` MCP tool to scan for missing ACL grants before deploying.

---

### `ACL: handle is not allowed for decryption`

**Source:** `ACL.sol` — `allowForDecryption()` check
**When:** `FHE.requestDecryption()` called on a handle that the KMS/Gateway isn't permitted to decrypt.
**Root cause:** The handle must be explicitly approved before decryption is requested.

```solidity
// ✅ Correct pattern for on-chain decryption request
function requestReveal() external {
    // Step 1: ensure handle has ACL permission
    FHE.allowThis(_encryptedResult);

    // Step 2: build handles array
    bytes32[] memory handles = new bytes32[](1);
    handles[0] = euint64.unwrap(_encryptedResult);

    // Step 3: request decryption via Gateway
    FHE.requestDecryption(handles, this.onReveal.selector);
}
```

---

### `ACL: handle does not exist` / `ACL: Non-existing handle`

**Source:** `ACL.sol`
**When:** A handle value (`bytes32(0)` or any unregistered bytes32) is passed to an FHE operation.
**Root cause:** Reading from an uninitialized encrypted mapping slot. Default value is `bytes32(0)` — not a valid FHE handle.

```solidity
// ❌ newUser has never deposited — _balances[newUser] is bytes32(0)
_balances[newUser] = FHE.add(_balances[newUser], amount); // ← crash

// ✅ Initialize before first FHE operation
function _ensureInit(address user) internal {
    if (euint64.unwrap(_balances[user]) == 0) {
        _balances[user] = FHE.asEuint64(0);
        FHE.allowThis(_balances[user]);
        FHE.allow(_balances[user], user);
    }
}
```

---

### `Sender not allowed` / Transient permission failure

**Source:** `ACL.sol` — `allowedTransient()` check
**When:** A contract tries to use a ciphertext handle passed from another contract in the same tx, without transient ACL grant.
**Root cause:** Cross-contract ciphertext passing requires `FHE.allowTransient()`.

```solidity
// ❌ WRONG — otherContract can't use myHandle
function executeViaRouter(euint64 myHandle) external {
    router.process(myHandle);  // Router has no ACL for myHandle
}

// ✅ CORRECT
function executeViaRouter(euint64 myHandle) external {
    FHE.allowTransient(myHandle, address(router));  // grant transient access
    router.process(myHandle);
}
```

**Note:** Transient allowances expire at the end of the transaction. Use `FHE.allow()` for persistent cross-contract permissions.

---

### `ACL: caller is not allowed to call this function`

**Source:** `ACL.sol` — `onlyAllowed` modifier
**When:** A non-privileged address tries to call an ACL administrative function.
**Root cause:** ACL admin functions are restricted to the contract owner / deployer.

---

### Re-encryption returns wrong value / `FHE.allow()` missing for user

**When:** `instance.reencrypt()` returns 0 or throws, even though the contract stores the value correctly.
**Root cause:** `FHE.allow(handle, userAddress)` was never called — only `FHE.allowThis()`. The user does not have re-encryption permission.

```solidity
// Must BOTH be called after every assignment:
FHE.allowThis(_balances[user]);   // contract can read next tx
FHE.allow(_balances[user], user); // ← user can re-encrypt (view balance)
```

---

## 2. Handle Errors

### `Zero handle not allowed`

**Source:** `InputVerifier.sol` / FHE precompile
**When:** `bytes32(0)` is passed as a handle to any FHE operation.
**Root cause:** Uninitialized mapping slot (default `bytes32(0)`) or unassigned state variable.

```solidity
euint64 private _secret;  // ← default: bytes32(0)

function compute() external {
    // ❌ _secret is bytes32(0) — crash
    _result = FHE.add(_secret, FHE.asEuint64(1));
}

// ✅ Initialize in constructor
constructor() {
    _secret = FHE.asEuint64(0);
    FHE.allowThis(_secret);
}
```

---

### `Invalid handle type` / `UnsupportedHandleType`

**Source:** `FHE.sol` — type bits in handle
**When:** A handle's type bits don't match the expected FHE operation type. e.g. passing `euint32` where `euint64` is expected.
**Root cause:** Implicit type mismatch, or mixing bit widths without explicit cast.

```solidity
// Explicit casts required when mixing sizes:
euint32 small = FHE.fromExternal(enc32, proof);   // euint32
euint64 big   = FHE.asEuint64(small);             // ✅ explicit upcast
euint128 huge = FHE.asEuint128(big);              // ✅ explicit upcast

// ⚠️ Downcast truncates high bits — use carefully
euint32 truncated = FHE.asEuint32(big);           // loses high 32 bits
```

**Type casting rules:**
| From | To | Safe? |
|---|---|---|
| `euint8` → `euint64` | upcast | ✅ always safe |
| `euint64` → `euint8` | downcast | ⚠️ high bits lost |
| `euint64` → `eaddress` | forbidden | ❌ use `FHE.asEaddress()` only on euint160 |
| `euint64` → `ebool` | forbidden | ❌ use `FHE.gt(x, FHE.asEuint64(0))` |

---

### `Handle not verified` / Unverified external handle used

**Source:** `InputVerifier.sol`
**When:** An `externalEuintXX` handle was used in an FHE computation before being verified via `FHE.fromExternal()`.
**Root cause:** `externalEuintXX` is a raw user-submitted handle — it's untrusted until ZK-verified.

```solidity
// ❌ WRONG — externalEuint64 is NOT verified
function deposit(externalEuint64 enc, bytes calldata proof) external {
    _balance = FHE.add(_balance, enc);  // type error + unverified
}

// ✅ CORRECT
function deposit(externalEuint64 enc, bytes calldata proof) external {
    euint64 amount = FHE.fromExternal(enc, proof);  // verify ZK proof + convert
    _balance = FHE.add(_balance, amount);
    FHE.allowThis(_balance);
    FHE.allow(_balance, msg.sender);
}
```

---

### `HandlesAlreadySavedForRequestID`

**Source:** `FHE.sol` / DecryptionOracle
**When:** `FHE.requestDecryption()` called twice with the same `requestId`.
**Root cause:** Duplicate decryption requests for the same operation — callback not yet received.

```solidity
// ✅ Guard against duplicate requests
mapping(uint256 => bool) private _pendingDecryption;

function requestReveal() external {
    require(!_pendingDecryption[currentRequestId], "Already pending");
    uint256 reqId = FHE.requestDecryption(handles, this.onReveal.selector);
    _pendingDecryption[reqId] = true;
}
```

---

### `NoHandleFoundForRequestID`

**Source:** `FHE.sol` / DecryptionOracle
**When:** Decryption callback called with a `requestId` that has no associated handles.
**Root cause:** The callback was called with a wrong or stale `requestId`, or the request was already fulfilled.

```solidity
// ✅ Verify requestId in callback
function onReveal(
    uint256 requestId,
    bytes memory cleartexts,
    bytes memory signatures
) public returns (bool) {
    require(msg.sender == address(FHE.getDecryptionOracle()), "Only oracle");
    FHE.checkSignatures(requestId, cleartexts, signatures);
    // ...
    return true;
}
```

---

## 3. Input Proof / ZK Verification Errors

### `Proof verification failed` / `InvalidKMSSignatures` / `Invalid ZK proof`

**Source:** `InputVerifier.sol` — `verifyCiphertext()`
**When:** The ZK proof submitted with the encrypted input fails verification.
**Root causes (in order of frequency):**
1. Proof generated for wrong `contractAddress`
2. Proof generated for wrong `msg.sender` (signer mismatch)
3. Stale proof reused from a previous transaction
4. Wrong network (Sepolia proof used on mainnet or vice versa)
5. Input value out of range for the encrypted type

```typescript
// ✅ Always generate fresh proof for the exact contract + sender pair
const contractAddress = await myContract.getAddress(); // NOT hardcoded!
const userAddress = await signer.getAddress();

const instance = await getInstance();
const input = instance.createEncryptedInput(contractAddress, userAddress);
input.add64(1000n);  // value must fit in euint64 (max 2^64 - 1)
const { handles, inputProof } = await input.encrypt();

// NEVER reuse this proof for a different tx or contract
await myContract.deposit(handles[0], inputProof);
```

**Debug checklist:**
- Run `check_wallet_balance` to confirm you're on the right network
- Use `await contract.getAddress()` — never hardcode deployed addresses
- Generate new proof per transaction — never cache `inputProof`

---

### `Proof bound to wrong contract`

**Source:** `InputVerifier.sol`
**When:** `createEncryptedInput(A, sender)` but the transaction is sent to contract B.
**Root cause:** The contract address in the proof doesn't match the receiving contract.

```typescript
// ❌ Wrong: hardcoded stale address
const input = instance.createEncryptedInput("0xOldAddress", userAddress);

// ✅ Correct: always fetch current address
const input = instance.createEncryptedInput(
    await contract.getAddress(),  // live address
    await signer.getAddress()
);
```

---

### `InputLengthAbove64Bytes` / `InputLengthAbove128Bytes` / `InputLengthAbove256Bytes`

**Source:** `FHE.sol` (Solidity custom errors — from actual fhEVM contract source)
**When:** The encrypted input ciphertext is longer than what the target type can accept.
**Root cause:** Mismatched encryption type. e.g., encrypting as `euint256` but calling `FHE.fromExternal` expecting `euint64`.

```typescript
// ❌ WRONG — adding euint256 value but contract expects euint64
input.add256(bigValue);  // creates 256-bit ciphertext
// Contract: euint64 amount = FHE.fromExternal(enc, proof); ← InputLengthAbove64Bytes

// ✅ CORRECT — match encryption type to Solidity parameter type
input.add64(value);      // creates 64-bit ciphertext for euint64 parameter
input.add32(value);      // for euint32
input.add8(value);       // for euint8
input.addBool(value);    // for ebool
```

**Type mapping table:**

| Solidity type | Frontend call | Max value |
|---|---|---|
| `euint8` | `input.add8(n)` | 255 |
| `euint16` | `input.add16(n)` | 65,535 |
| `euint32` | `input.add32(n)` | 4,294,967,295 |
| `euint64` | `input.add64(n)` | 18,446,744,073,709,551,615 |
| `euint128` | `input.add128(n)` | 2^128 - 1 |
| `euint256` | `input.add256(n)` | 2^256 - 1 |
| `ebool` | `input.addBool(b)` | true / false |
| `eaddress` | `input.addAddress(addr)` | any address |

---

## 4. Input Length / Type Errors (Solidity Custom Errors)

These are custom errors from the actual fhEVM Solidity source:

### `InputLengthAbove64Bytes(uint256 inputLength)`

Ciphertext blob for a `euint8`/`euint16`/`euint32`/`euint64` input exceeds 64 bytes. Fix: use the correct `input.add8()` / `add16()` / `add32()` / `add64()` matching the Solidity parameter type.

### `InputLengthAbove128Bytes(uint256 inputLength)`

Ciphertext blob for a `euint128` input exceeds 128 bytes. Fix: use `input.add128(n)` on the frontend.

### `InputLengthAbove256Bytes(uint256 inputLength)`

Ciphertext blob for a `euint256` / `eaddress` input exceeds 256 bytes. Fix: use `input.add256(n)` or `input.addAddress(addr)`.

### `UnsupportedHandleType`

**Source:** `FHE.sol`
**When:** A handle with unknown type bits is passed to the FHE engine.
**Root cause:** Handle corrupted, or manually constructed bytes32 passed instead of a real FHE handle.

```solidity
// ❌ NEVER manually construct handles
bytes32 fakeHandle = bytes32(uint256(1));
euint64 fake = euint64.wrap(fakeHandle);  // UnsupportedHandleType

// ✅ Always use FHE API to get handles
euint64 real = FHE.asEuint64(0);
euint64 real2 = FHE.fromExternal(enc, proof);
```

---

## 5. Decryption / KMS / Callback Errors

### Callback never triggered after `FHE.requestDecryption()`

**When:** `FHE.requestDecryption()` tx succeeds but the callback function is never called.
**Root causes:**
1. Wrong callback selector (parameter types don't match)
2. Handle not ACL-approved for the Gateway
3. Relayer not watching the chain
4. Callback gas limit exceeded

```solidity
// ✅ Exact callback signature required — parameter names don't matter, types do
function onReveal(
    uint256 requestId,        // uint256, always first
    bytes memory cleartexts,  // ABI-encoded decrypted values
    bytes memory proof        // KMS signatures
) public returns (bool) {     // must return bool
    FHE.checkSignatures(requestId, cleartexts, proof);
    uint64 result = abi.decode(cleartexts, (uint64));
    // for 2 handles: (uint64 a, uint64 b) = abi.decode(cleartexts, (uint64, uint64));
    // for bool:      bool b = abi.decode(cleartexts, (bool));
    return true;
}
```

**Use `watch_decryption_callback` MCP tool** for a complete polling script:
```
Ask your AI: "Watch for the decryption callback on my contract"
→ AI calls: watch_decryption_callback({ contractAddress: "0x...", functionName: "requestReveal" })
→ Returns a complete Node.js polling script + Hardhat test pattern
```

---

### `HandlesAlreadySavedForRequestID`

Already covered in [Handle Errors](#handlesalreadysavedforrequestid). Duplicate `FHE.requestDecryption()` calls.

---

### `NoHandleFoundForRequestID`

Already covered in [Handle Errors](#nohandlefoundforrequestid). Stale or wrong requestId in callback.

---

### `InvalidKMSSignatures`

**Source:** `FHE.sol` — `checkSignatures()` internal
**When:** The KMS signature bundle attached to the decryption callback is invalid.
**Root cause:** Network mismatch, KMS downtime, or tampered callback data.

```solidity
// ✅ Always call FHE.checkSignatures() at the top of every callback
function onReveal(uint256 reqId, bytes memory cleartexts, bytes memory sigs) public returns (bool) {
    FHE.checkSignatures(reqId, cleartexts, sigs);  // ← required, reverts if invalid
    uint64 value = abi.decode(cleartexts, (uint64));
    emit Revealed(value);
    return true;
}
```

---

### `Re-encryption signature invalid` / KMS returns 0

**When:** `instance.reencrypt()` returns 0 or throws despite the contract having the value.
**Root causes:**
1. `FHE.allow(handle, userAddress)` was never called
2. Wrong contract address in re-encryption request
3. Expired or invalid EIP-712 signature
4. Keypair not fresh (reused across sessions)

```typescript
// ✅ Complete re-encryption pattern — all fields required
async function readBalance(contractAddress: string): Promise<bigint> {
    const instance = await getInstance();
    const provider = new BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const userAddress = await signer.getAddress();

    // Generate fresh keypair every time
    const { publicKey, privateKey } = instance.generateKeypair();

    // Create EIP-712 payload for THIS contract
    const eip712 = instance.createEIP712(publicKey, contractAddress);

    // User signs it
    const signature = await signer.signTypedData(
        eip712.domain,
        { Reencrypt: eip712.types.Reencrypt },
        eip712.message
    );

    // Fetch handle from contract
    const contract = new Contract(contractAddress, ABI, provider);
    const handle = await contract.balanceOf(userAddress);

    // Re-encrypt via KMS
    return await instance.reencrypt(
        handle,
        privateKey,
        publicKey,
        signature,
        contractAddress,   // must match EIP-712
        userAddress        // must match signer
    );
}
```

---

### Decryption returns unexpected value / silent wrong result

**When:** `hre.fhevm.userDecryptEuint()` returns a different value than expected.
**Root causes:**
1. Wrong signer (decrypting with a different wallet than the one granted access)
2. Reading before FHE operation is committed on Sepolia
3. `FHE.select()` silently chose the wrong branch (balance insufficient → transfer no-op)

```typescript
import { FhevmType } from "@fhevm/hardhat-plugin";
// Debug: check every signer's balance separately
const ownerBalance = await hre.fhevm.userDecryptEuint(
    FhevmType.euint64, await contract.balanceOf(owner.address), addr, owner // owner signer
);
const aliceBalance = await hre.fhevm.userDecryptEuint(
    FhevmType.euint64, await contract.balanceOf(alice.address), addr, alice // alice signer, NOT owner
);
```

---

## 6. Hardhat / Compilation Errors

### Missing `evmVersion: "cancun"`

**When:** Compilation succeeds but runtime fails with opcode errors, or TFHE precompile calls revert.
**Root cause:** fhEVM requires `TSTORE`/`TLOAD` (transient storage) and custom precompile opcodes introduced in Cancun.

```typescript
// hardhat.config.ts — required
solidity: {
    version: "0.8.28",    // or 0.8.27, 0.8.24+
    settings: {
        evmVersion: "cancun",    // ← REQUIRED — missing = runtime failures
        optimizer: {
            enabled: true,
            runs: 200            // 800 in Zama's template for better bytecode
        },
    },
},
```

---

### `hre.fhevm is undefined`

**When:** Tests throw `TypeError: Cannot read properties of undefined (reading 'createEncryptedInput')`.
**Root cause:** `@fhevm/hardhat-plugin` is not the first import in `hardhat.config.ts`.

```typescript
// hardhat.config.ts — order matters!
import "@fhevm/hardhat-plugin";               // ← MUST be first
import "@nomicfoundation/hardhat-ethers";
import "@nomicfoundation/hardhat-chai-matchers";
import "@nomicfoundation/hardhat-verify";     // for Etherscan
import "hardhat-gas-reporter";
```

---

### Wrong network config contract

```solidity
// ✅ Sepolia testnet (most common for development):
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";
contract MyToken is SepoliaFHEVMConfig { ... }

// ✅ Ethereum mainnet:
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";
contract MyToken is ZamaEthereumConfig { ... }

// ✅ Local Hardhat mock mode (NO config needed — plugin auto-configures):
contract MyToken { ... }  // no config inheritance for local tests
```

**Error symptom:** All FHE operations succeed on-chain but coprocessor never responds — wrong contract addresses silently route operations to wrong network.

---

### `Cannot find module '@fhevm/solidity'`

```bash
npm install @fhevm/solidity @fhevm/hardhat-plugin

# Or with pnpm:
npm install @fhevm/solidity @fhevm/hardhat-plugin
```

---

### `TypeScript error: Property 'fhevm' does not exist on type 'HardhatRuntimeEnvironment'`

```typescript
// Add to tsconfig.json:
{
    "include": ["hardhat.config.ts", "test/**/*.ts", "scripts/**/*.ts"],
    "compilerOptions": {
        "types": ["hardhat/types", "@fhevm/hardhat-plugin"]
    }
}
```

---

### Compilation fails on `euint64.unwrap()` / `euint64.wrap()`

```bash
# Requires Solidity 0.8.24+ — update in hardhat.config.ts:
solidity: { version: "0.8.28" }
```

---

### Missing CORS headers in vite.config.ts

```typescript
// vite.config.ts — required for fhEVM WASM (SharedArrayBuffer needs COEP/COOP)
export default defineConfig({
    plugins: [react()],
    server: {
        headers: {
            "Cross-Origin-Opener-Policy": "same-origin",        // COOP
            "Cross-Origin-Embedder-Policy": "require-corp",     // COEP
        },
    },
    optimizeDeps: {
        exclude: ["@zama-fhe/relayer-sdk"],  // don't pre-bundle WASM
    },
});
```

---

## 7. Solidity Type Errors

### `externalEuint64 is not implicitly convertible to expected type euint64`

```solidity
// ❌ WRONG — externalEuint64 cannot be used directly in FHE operations
function deposit(externalEuint64 enc, bytes calldata proof) external {
    _balance = FHE.add(_balance, enc);   // compile error
}

// ✅ CORRECT — always call FHE.fromExternal first
function deposit(externalEuint64 enc, bytes calldata proof) external {
    euint64 amount = FHE.fromExternal(enc, proof);  // verify + convert
    _balance = FHE.add(_balance, amount);
    FHE.allowThis(_balance);
    FHE.allow(_balance, msg.sender);
}
```

---

### `Type ebool is not implicitly convertible to expected type bool`

```solidity
// ❌ WRONG — ebool is NOT a Solidity bool
if (FHE.ge(balance, amount)) {  // compile error
    transfer(...);
}

// ✅ CORRECT — FHE.select() for all encrypted conditional logic
ebool sufficient = FHE.ge(balance, amount);
euint64 newBal = FHE.select(sufficient, FHE.sub(balance, amount), balance);
```

---

### `FHE.div with encrypted divisor` / operator not supported

```solidity
// ❌ NOT SUPPORTED — encrypted divisors are computationally infeasible in TFHE
euint64 result = FHE.div(total, numUsers);   // numUsers cannot be euint64
euint64 mod    = FHE.rem(total, slots);      // slots cannot be euint64

// ✅ CORRECT — plaintext divisors only
euint64 half   = FHE.div(total, 2);          // divide by constant
euint64 pct    = FHE.div(total, 100);        // percentage calculation
euint64 mod10  = FHE.rem(total, 10);         // modulo by constant
```

---

### `FHE.mul overflow` — result exceeds type range

```solidity
// euint64 * euint64 can overflow if both values are large
euint64 a = ...; // could be up to 2^64
euint64 b = ...; // could be up to 2^64

// ✅ Use larger type for intermediate multiplication
euint128 product = FHE.mul(FHE.asEuint128(a), FHE.asEuint128(b));
// then downcast if you know the result fits
euint64 safe = FHE.asEuint64(product); // ⚠️ truncates if > 2^64
```

---

### `FHE.sub underflow` — encrypted subtraction wraps

```solidity
// FHE.sub wraps around — no revert on underflow
euint64 result = FHE.sub(FHE.asEuint64(5), FHE.asEuint64(10));
// result = 2^64 - 5 (wraps, does NOT revert)

// ✅ ALWAYS use FHE.ge() guard before subtraction
ebool ok = FHE.ge(balance, amount);
euint64 safeResult = FHE.select(ok, FHE.sub(balance, amount), balance);
```

---

### `eaddress cannot be compared with ==`

```solidity
// eaddress comparison requires FHE.eq()
// ❌ WRONG
if (recipient == someEaddress) { ... }

// ✅ CORRECT
ebool same = FHE.eq(recipient, someEaddress);
// then use FHE.select() for the conditional
```

---

### `FHE.not()` on non-ebool type

```solidity
// ❌ WRONG — FHE.not() only accepts ebool
euint64 notValue = FHE.not(myUint64);  // type error

// ✅ CORRECT — FHE.not() for ebool only
ebool flag = FHE.asEbool(true);
ebool negated = FHE.not(flag);

// For bitwise NOT on euint:
euint64 bitNot = FHE.xor(myUint64, FHE.asEuint64(type(uint64).max)); // XOR all 1s
```

---

## 8. Gas / Computation Errors

### `Transaction reverted: out of gas` on FHE operations

**Root cause:** FHE operations are extremely gas-intensive. Estimated costs:

| Operation | Approx. Gas Cost |
|---|---|
| `FHE.add(euint64, euint64)` | ~100,000 gas |
| `FHE.mul(euint64, euint64)` | ~150,000 gas |
| `FHE.ge(euint64, euint64)` | ~90,000 gas |
| `FHE.select(ebool, euint64, euint64)` | ~70,000 gas |
| `FHE.fromExternal(externalEuint64, proof)` | ~130,000 gas |
| `FHE.requestDecryption(1 handle)` | ~200,000 gas |
| `FHE.allowThis(handle)` | ~5,000 gas |
| `FHE.allow(handle, address)` | ~5,000 gas |
| Single confidential transfer | ~800,000 gas total |

```typescript
// Always set explicit gas limit for FHE transactions
const tx = await contract.confidentialTransfer(to, handles[0], inputProof, {
    gasLimit: 1_000_000  // 1M gas — adjust based on operation count
});
```

Use `estimate_fhe_gas` MCP tool for detailed gas model and optimization strategies.

---

### FHE operations silently no-op / `FHE.select()` always picks one branch

**When:** Transfer or conditional operation seems to execute but produces wrong result.
**Root cause:** `FHE.select(condition, ifTrue, ifFalse)` — if the condition is always false, `ifFalse` is always returned (silently, no revert).

```typescript
import { FhevmType } from "@fhevm/hardhat-plugin";
// Debug pattern — check the condition value in tests
const balHandle = await contract.balanceOf(sender.address);
const bal = await hre.fhevm.userDecryptEuint(FhevmType.euint64, balHandle, contractAddr, sender);
console.log("Sender balance:", bal.toString());
console.log("Trying to transfer:", amount.toString());
// If bal < amount, FHE.ge() returns false → FHE.select picks ifFalse → no-op
```

---

### `Block gas limit exceeded` deploying fhEVM contract

**Root cause:** Complex contracts with many FHE operations may hit Hardhat's default block gas limit.

```typescript
// hardhat.config.ts — increase block gas limit for testing
networks: {
    hardhat: {
        blockGasLimit: 30_000_000,  // increase if needed
        chainId: 31337,
    }
}
```

---

## 9. Frontend / SDK / WASM Errors

### `Cannot read properties of undefined (reading 'wasm')` / WASM load failure

**Root cause:** SharedArrayBuffer is blocked without CORS headers. Required for WASM thread initialization.

```typescript
// vite.config.ts — mandatory headers
server: {
    headers: {
        "Cross-Origin-Opener-Policy": "same-origin",
        "Cross-Origin-Embedder-Policy": "require-corp",
    },
},
optimizeDeps: { exclude: ["@zama-fhe/relayer-sdk"] }
```

For production builds, also add to your server/CDN response headers.

---

### `Failed to fetch public key` / Relayer unreachable

**Root cause:** Wrong relayer URL or Zama testnet temporarily down.

```typescript
// ✅ Always use SepoliaConfig — correct URLs bundled
import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk";
const instance = await createInstance(SepoliaConfig);
// SepoliaConfig.relayerUrl = "https://relayer.testnet.zama.cloud"
// SepoliaConfig.chainId = 11155111
```

Check [community.zama.org](https://community.zama.org) for status updates.

---

### `createInstance is not a function` / module import error

```bash
# Install correct package
npm install @zama-fhe/relayer-sdk

# NOT the old package names:
# npm install fhevmjs  ← old name
# npm install @zama-ai/fhevm  ← old name
```

---

### Re-encryption returns 0n / value always zero

**Checklist:**
1. Is `FHE.allow(handle, userAddress)` called in the contract? (not just `FHE.allowThis()`)
2. Is the `contractAddress` in `createEIP712` the same as the deployed contract?
3. Is the `userAddress` in `reencrypt()` the same as the wallet that called the contract?
4. Is the handle a real encrypted value (not `bytes32(0)`)?

```typescript
// Debug: check if the handle is valid
const handle = await contract.balanceOf(userAddress);
console.log("Handle:", handle); // should NOT be 0x0000...0000
```

---

### `window.ethereum is undefined` / MetaMask not detected

```typescript
// Always check before using
if (!window.ethereum) {
    alert("Please install MetaMask to use this dApp");
    return;
}
const provider = new BrowserProvider(window.ethereum);
```

---

### `network changed` / chain mismatch

```typescript
// Listen for network changes
window.ethereum.on("chainChanged", () => {
    window.location.reload();  // reset state on network change
});

// Check chain at startup
const network = await provider.getNetwork();
if (network.chainId !== 11155111n) {
    alert("Please switch to Sepolia testnet");
}
```

---

### `EIP-712 signature rejected by user` / MetaMask popup dismissed

**Root cause:** User dismissed the MetaMask re-encryption signature popup.
**Fix:** Explain to the user that the signature is for read-only re-encryption — it doesn't spend gas or approve tokens.

```typescript
try {
    const sig = await signer.signTypedData(
        eip712.domain,
        { Reencrypt: eip712.types.Reencrypt },
        eip712.message
    );
    // proceed with reencrypt
} catch (err) {
    if (err.code === 4001) {
        // User rejected — show friendly message
        alert("Signature required to decrypt your private balance — no gas is spent.");
    }
}
```

---

## 10. Testing Errors

### chai v5 incompatibility

```bash
# Force chai v4
npm install chai@^4.2.0

# Or in package.json overrides:
"overrides": { "chai": "^4.2.0" }

# pnpm equivalent:
"pnpm": { "overrides": { "chai": "^4.2.0" } }
```

**Symptoms:**
- `expect(...).to.be.revertedWith` is not a function
- `expect(...).to.be.reverted` throws instead of asserting
- chai matchers from `@nomicfoundation/hardhat-chai-matchers` silently broken

---

### `userDecryptUint64 is not a function` / `hre.fhevm.userDecrypt*` missing

**Root cause:** The `@fhevm/hardhat-plugin` v0.4+ renamed all typed decrypt functions. `userDecryptUint64`, `userDecryptBool`, etc. no longer exist — use the unified `userDecryptEuint` with a `FhevmType` enum.

```typescript
// Ensure @fhevm/hardhat-plugin is imported first in hardhat.config.ts
import "@fhevm/hardhat-plugin";  // ← MUST be first

// ❌ OLD API (v0.3 and earlier — now removed):
// hre.fhevm.userDecryptUint64(handle, addr, signer)
// hre.fhevm.userDecryptBool(handle, addr, signer)
// hre.fhevm.userDecryptUint32(handle, addr, signer)

// ✅ NEW API (v0.4+):
import { FhevmType } from "@fhevm/hardhat-plugin";
const value = await hre.fhevm.userDecryptEuint(FhevmType.euint64, handle, contractAddress, signer);
const bool  = await hre.fhevm.userDecryptEbool(handle, contractAddress, signer);
const u32   = await hre.fhevm.userDecryptEuint(FhevmType.euint32, handle, contractAddress, signer);
```

---

### Transfer succeeds but balance stays 0

**Root cause:** `FHE.select()` silent overdraft protection. Transfer is a no-op when balance < amount — no revert, no event.

```typescript
import { FhevmType } from "@fhevm/hardhat-plugin";
// Debug pattern
const senderBalance = await hre.fhevm.userDecryptEuint(
    FhevmType.euint64, await contract.balanceOf(sender.address), contractAddr, sender
);
console.log(`Sender: ${senderBalance}, Transfer amount: ${amount}`);
// If senderBalance < amount → FHE.ge() is false → FHE.select picks ifFalse → no-op
```

---

### Tests pass in mock mode but fail on Sepolia

**Common causes:**
1. **Missing `SepoliaFHEVMConfig`** — contract was tested without config inheritance; add `is SepoliaFHEVMConfig` for Sepolia
2. **ACL permissions** — mock mode is permissive; Sepolia enforces all ACL rules strictly
3. **Async coprocessor** — on Sepolia, FHE results are async; test must poll/wait for callback
4. **Gas estimation** — mock uses 0 FHE gas; Sepolia uses real costs

```typescript
// For Sepolia tests — wait for FHE computation
const tx = await contract.deposit(handles[0], inputProof);
await tx.wait();

// FHE computation is async — wait for coprocessor
await new Promise(r => setTimeout(r, 3000)); // 3-5 seconds typical

const handle = await contract.balanceOf(owner.address);
const value = await hre.fhevm.userDecryptEuint(FhevmType.euint64, handle, addr, owner);
```

---

### `Error: account not found` / no accounts in Hardhat

```typescript
// hardhat.config.ts
networks: {
    sepolia: {
        url: process.env.FHEVM_RPC_URL || "https://eth-sepolia.public.blastapi.io",
        accounts: process.env.FHEVM_PRIVATE_KEY
            ? [process.env.FHEVM_PRIVATE_KEY]
            : [],
        chainId: 11155111,
    }
}
// FHEVM_PRIVATE_KEY comes from MCP config env block — run setup_mcp_config
```

---

### `not enough ETH` / transaction failed with insufficient funds

Use `check_wallet_balance` MCP tool, then `get_faucet_links` for all 5 Sepolia faucets:

| Faucet | Limit | Requires |
|---|---|---|
| Alchemy Faucet | 0.5 ETH/day | Alchemy account |
| Infura Faucet | 0.5 ETH/day | Infura account |
| QuickNode Faucet | 1 ETH/day | QuickNode account |
| PoW Faucet | Variable | CPU mining |
| pk910 Faucet | 1 ETH/day | Browser PoW |

---

## 11. Deployment / Network Errors

### `Contract deployment failed: no private key`

**Root cause:** `FHEVM_PRIVATE_KEY` not in MCP config env block.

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

Run `setup_mcp_config` MCP tool to get the exact config for your AI tool.

---

### `Nonce too high` / nonce mismatch

**Root cause:** Pending transactions on the deployer account.

```bash
# Reset Hardhat nonce tracking for local dev
npx hardhat clean
# For Sepolia — wait for pending txs to confirm, or check mempool
```

---

### `Cannot estimate gas` / transaction always fails in estimation

**Root cause:** The transaction would revert — simulation fails. Common cause: wrong function parameters or ACL error.

```typescript
// Try calling the view version first to diagnose
try {
    await contract.myFunction.staticCall(...params);
} catch (e) {
    console.log("Static call error:", e.message);  // shows real revert reason
}
```

---

### `Contract source code already verified` / Etherscan verify fails

Already verified — no action needed. Use the existing link.

---

### Etherscan shows "Contract Source Code Not Verified"

Use `verify_on_etherscan` MCP tool:

```
Ask AI: "Verify my deployed contract on Etherscan"
→ AI calls: verify_on_etherscan({ contractAddress: "0x...", contractName: "MyToken" })
→ Requires ETHERSCAN_API_KEY in MCP config env block
```

---

### `insufficient funds for gas * price + value`

The deployer wallet has insufficient ETH. Use `check_wallet_balance` + `get_faucet_links` MCP tools.

---

## 12. OpenZeppelin fhevm-contracts Errors

When using `fhevm-contracts` (ERC-7984 tokens — `npm install fhevm-contracts`):

### Missing `_update()` override

```solidity
// ConfidentialERC20 requires overriding _update for ACL
import { ConfidentialERC20 } from "fhevm-contracts/contracts/token/ERC20/ConfidentialERC20.sol";

contract MyToken is ConfidentialERC20 {
    // ❌ WRONG — not overriding _update causes ACL errors on transfer
    
    // ✅ CORRECT
    function _update(address from, address to, euint64 value) internal override {
        super._update(from, to, value);
        // Grant permissions to new balance holders
        if (from != address(0)) {
            FHE.allow(_balances[from], from);
        }
        if (to != address(0)) {
            FHE.allow(_balances[to], to);
        }
    }
}
```

---

### Confidential ERC-20 approval confusion

```solidity
// Confidential ERC-20 approvals use encrypted amounts
function approve(address spender, externalEuint64 encAmount, bytes calldata proof) external {
    euint64 amount = FHE.fromExternal(encAmount, proof);
    _approve(msg.sender, spender, amount);
    FHE.allow(_allowances[msg.sender][spender], spender);
    FHE.allowThis(_allowances[msg.sender][spender]);
}
```

---

## 13. MCP Server / Config Errors

### `FHEVM_PRIVATE_KEY not set` during deploy

Add the key to your AI tool's MCP config `env` block. Use `setup_mcp_config` tool to get the exact JSON for your tool (Claude Desktop, Cursor, Windsurf, etc.).

---

### `Server not found` / No hammer icon in Claude Desktop

1. Validate your config JSON syntax: `node -e "JSON.parse(require('fs').readFileSync('path/to/config.json','utf8'))" `
2. Restart Claude Desktop completely (Cmd+Q, not just close window)
3. Check if `npx -y @just-jelly/mcp-server` works in your terminal

---

### `npx: command not found`

```bash
# Install Node.js 18+ first
node --version  # should be 18+
npm install -g npm  # update npm
```

---

### Tool returns empty result / no output

Some tools require setup: `compile_solidity` needs a Hardhat project, `deploy_contract` needs `FHEVM_PRIVATE_KEY`, `check_acl_permission` needs a valid handle. Run `list_tools` to see all prerequisites.

---

## MCP Tool → Error Mapping

Use these tools directly from your AI chat to diagnose errors:

| Error Type | MCP Tool to Call |
|---|---|
| Any error message | `decode_fhevm_error` |
| Missing ACL grants | `verify_fhevm_contract` → `explain_acl_pattern` |
| Dependency issues | `check_dependencies` |
| Config setup | `setup_mcp_config` |
| Low wallet balance | `check_wallet_balance` → `get_faucet_links` |
| Contract verification | `verify_on_etherscan` |
| Gas estimation | `estimate_fhe_gas` |
| Network addresses | `get_network_config` → `get_protocol_addresses` |
| Decryption callback | `watch_decryption_callback` |
| Frontend setup | `generate_vite_config` → `generate_frontend_dapp` |
| Test failures | `run_hardhat_tests` → `generate_fhevm_test` |
| General learning | `get_fhevm_tutorial` → `explain_fhe_type` |

---

## Links

| Resource | URL |
|---|---|
| Zama Protocol Docs | https://docs.zama.ai/protocol |
| fhEVM Solidity Guides | https://docs.zama.ai/protocol/solidity-guides |
| Relayer SDK Guide | https://docs.zama.ai/protocol/relayer-sdk-guides |
| fhEVM GitHub | https://github.com/zama-ai/fhevm |
| fhevm-solidity GitHub | https://github.com/zama-ai/fhevm-solidity |
| Hardhat Template | https://github.com/zama-ai/fhevm-hardhat-template |
| React Template | https://github.com/zama-ai/fhevm-react-template |
| OpenZeppelin Confidential | https://github.com/OpenZeppelin/openzeppelin-confidential-contracts |
| Community Forum | https://community.zama.org |
| Sepolia Explorer | https://sepolia.etherscan.io |
| MCP Server (npm) | https://www.npmjs.com/package/@just-jelly/mcp-server |
