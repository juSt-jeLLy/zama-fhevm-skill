import { z } from "zod";

export const decodeErrorSchema = z.object({
  error: z.string().describe("The error message, revert reason, Solidity custom error name, or any description of what went wrong"),
  context: z.string().optional().describe("Optional: what operation was being performed (deploy, transfer, mint, test, etc.)"),
});

interface ErrorEntry {
  pattern: RegExp | string;
  category: string;
  rootCause: string;
  fix: string;
  example: string;
  docs?: string;
}

const ERROR_CATALOG: ErrorEntry[] = [

  // ── ACL Errors ──────────────────────────────────────────────────────────────
  {
    pattern: /ACL.*not allowed|ACL_NotAllowed|not allowed for|isAllowed.*false/i,
    category: "ACL — Access Control: Missing FHE.allowThis()",
    rootCause:
      "The calling contract does not have permission to use this ciphertext handle. " +
      "FHE.allowThis() was never called after the last assignment — or the assignment produced a NEW handle that invalidated the old ACL entry. " +
      "Every assignment (=) to a euintXX storage variable produces a new handle.",
    fix: `Call FHE.allowThis() and FHE.allow() immediately after EVERY ciphertext assignment:

\`\`\`solidity
// ❌ WRONG — reassigns _balances[user] but never updates ACL
_balances[user] = FHE.add(_balances[user], amount);
// Next transaction reverts: ACL: Not allowed

// ✅ CORRECT — re-grant permissions after every = assignment
_balances[user] = FHE.add(_balances[user], amount);
FHE.allowThis(_balances[user]);       // this contract can use it next tx
FHE.allow(_balances[user], user);     // user can re-encrypt/read it
\`\`\`

Run \`verify_fhevm_contract\` MCP tool to scan all your .sol files for missing ACL grants before deploying.`,
    example: "Triggered whenever a function modifies an encrypted mapping but omits FHE.allowThis() after the assignment.",
    docs: "https://docs.zama.ai/protocol/solidity-guides/acl",
  },
  {
    pattern: /handle is not allowed for decryption|not allowed.*decrypt/i,
    category: "ACL — Decryption Permission Missing",
    rootCause:
      "FHE.requestDecryption() was called on a handle that the Gateway/KMS is not permitted to decrypt. " +
      "The handle must have ACL permission before decryption can be requested.",
    fix: `Grant ACL permission before calling requestDecryption:

\`\`\`solidity
// Step 1: ensure ACL
FHE.allowThis(_encryptedResult);

// Step 2: build handles array
bytes32[] memory handles = new bytes32[](1);
handles[0] = euint64.unwrap(_encryptedResult);

// Step 3: request
FHE.requestDecryption(handles, this.onReveal.selector);
\`\`\`

Use \`watch_decryption_callback\` MCP tool for the complete polling script.`,
    example: "Triggered when FHE.requestDecryption is called on a handle without a prior FHE.allowThis().",
  },
  {
    pattern: /handle does not exist|ACL.*non.?existing|nonexistent handle/i,
    category: "ACL — Non-Existent Handle (uninitialized mapping)",
    rootCause:
      "A bytes32 handle was used that was never produced by a valid FHE operation. " +
      "Most commonly caused by reading from an uninitialized mapping slot — the Solidity default value is bytes32(0) which is not a valid FHE handle.",
    fix: `Initialize encrypted mappings before first use:

\`\`\`solidity
// ❌ newUser mapping slot is bytes32(0) — crash
_balances[newUser] = FHE.add(_balances[newUser], amount);

// ✅ Initialize before first FHE operation
function _ensureInit(address user) internal {
    if (euint64.unwrap(_balances[user]) == 0) {
        _balances[user] = FHE.asEuint64(0);
        FHE.allowThis(_balances[user]);
        FHE.allow(_balances[user], user);
    }
}
// Call _ensureInit(user) at the top of every function that accesses _balances[user]
\`\`\``,
    example: "Triggered when accessing _balances[newAddress] before any deposit has been made.",
  },
  {
    pattern: /Sender not allowed|sender not allowed|transient.*denied|allowTransient/i,
    category: "ACL — Transient Permission: Cross-Contract Handle Passing",
    rootCause:
      "A transient allowance check failed. When passing an encrypted handle to another contract in the same tx, " +
      "you must call FHE.allowTransient() before the external call. Transient allowances expire at end-of-tx.",
    fix: `Grant transient access before calling another contract:

\`\`\`solidity
// ❌ WRONG — other contract has no ACL for myHandle
router.processEncrypted(myHandle);

// ✅ CORRECT — grant transient access first
FHE.allowTransient(myHandle, address(router));
router.processEncrypted(myHandle);
// Transient allowance expires at end of this transaction
\`\`\`

For persistent cross-contract access, use FHE.allow() instead.`,
    example: "Triggered in AMM/DeFi patterns where a router contract tries to use handles from a token contract.",
  },
  {
    pattern: /re.?encryption.*returns.*0|reencrypt.*zero|allow.*user.*missing/i,
    category: "ACL — Re-encryption Returns 0 (FHE.allow missing for user)",
    rootCause:
      "instance.reencrypt() returns 0 because the user address was never granted FHE.allow(). " +
      "FHE.allowThis() only grants the CONTRACT permission — you must also call FHE.allow(handle, userAddress) for the user to read their value.",
    fix: `Always call BOTH after every assignment:

\`\`\`solidity
_balances[user] = FHE.add(_balances[user], amount);
FHE.allowThis(_balances[user]);   // contract reads next tx — REQUIRED
FHE.allow(_balances[user], user); // user re-encrypts — REQUIRED for balance display
\`\`\``,
    example: "Balance display shows 0 even though deposit succeeded.",
  },

  // ── Handle Errors ────────────────────────────────────────────────────────────
  {
    pattern: /Zero handle not allowed|zero handle|bytes32.*0.*FHE/i,
    category: "Handle — Zero / Uninitialized Handle",
    rootCause:
      "bytes32(0) was passed to an FHE operation. This happens when reading from an uninitialized " +
      "mapping slot (Solidity default = bytes32(0)) or when a state variable was declared but never assigned.",
    fix: `Initialize ALL encrypted state before first use:

\`\`\`solidity
// State variable
euint64 private _secret;  // ← bytes32(0) by default

// ❌ WRONG
_result = FHE.add(_secret, someValue); // crash: zero handle

// ✅ CORRECT — initialize in constructor
constructor() {
    _secret = FHE.asEuint64(0);
    FHE.allowThis(_secret);
}

// For mappings — check before every access:
if (euint64.unwrap(_balances[user]) == 0) {
    _balances[user] = FHE.asEuint64(0);
    FHE.allowThis(_balances[user]);
    FHE.allow(_balances[user], user);
}
\`\`\``,
    example: "Triggered when FHE.add(uninitializedMapping[user], amount) is called for a new user.",
  },
  {
    pattern: /UnsupportedHandleType|Invalid handle type|handle type mismatch/i,
    category: "Handle — Unsupported or Invalid Handle Type",
    rootCause:
      "The handle's type bits (encoded in bytes32) do not match the expected FHE operation type, " +
      "OR a manually constructed bytes32 was used instead of a real FHE handle. " +
      "Source: FHE.sol — UnsupportedHandleType custom error.",
    fix: `Never manually construct handles. Use explicit type casts:

\`\`\`solidity
// ❌ NEVER — manually constructed handle
bytes32 fake = bytes32(uint256(1));
euint64 bad = euint64.wrap(fake);  // UnsupportedHandleType

// ✅ CORRECT — always use FHE API
euint64 real = FHE.asEuint64(0);
euint64 verified = FHE.fromExternal(enc, proof);

// ✅ Type casting between sizes — MUST be explicit
euint32 small = FHE.asEuint32(amount);
euint64 big   = FHE.asEuint64(small);    // upcast — always safe
euint32 trunc = FHE.asEuint32(big);      // downcast — loses high bits
\`\`\``,
    example: "Triggered when a handle is stored as bytes32 and restored without using euint64.wrap() correctly.",
  },
  {
    pattern: /Handle not verified|handle.*not.*verified|unverified.*input/i,
    category: "Handle — Unverified External Input Used in FHE Op",
    rootCause:
      "A user-submitted externalEuintXX handle was used in an FHE computation before being verified via FHE.fromExternal(). " +
      "externalEuintXX is untrusted user input — it MUST be ZK-verified before use.",
    fix: `Always call FHE.fromExternal() before using external inputs:

\`\`\`solidity
// ❌ WRONG — externalEuint64 is NOT a verified euint64
function deposit(externalEuint64 amount, bytes calldata proof) external {
    _balance = FHE.add(_balance, amount); // type error + security violation
}

// ✅ CORRECT — verify + convert first
function deposit(externalEuint64 amount, bytes calldata proof) external {
    euint64 verified = FHE.fromExternal(amount, proof); // verify ZK proof
    _balance = FHE.add(_balance, verified);
    FHE.allowThis(_balance);
    FHE.allow(_balance, msg.sender);
}
\`\`\``,
    example: "Compile error: 'externalEuint64 is not implicitly convertible to euint64'.",
  },
  {
    pattern: /HandlesAlreadySaved|duplicate.*requestDecryption|already.*requested.*decrypt/i,
    category: "Handle — Duplicate Decryption Request (HandlesAlreadySavedForRequestID)",
    rootCause:
      "FHE.requestDecryption() was called twice with the same requestId, or the handles for this request were already registered. " +
      "Source: FHE.sol — HandlesAlreadySavedForRequestID custom error.",
    fix: `Guard against duplicate requests:

\`\`\`solidity
mapping(uint256 => bool) private _pendingDecrypt;
uint256 private _lastRequestId;

function requestReveal() external {
    require(!_pendingDecrypt[_lastRequestId], "Decryption already pending");

    bytes32[] memory handles = new bytes32[](1);
    handles[0] = euint64.unwrap(_encryptedResult);
    FHE.allowThis(_encryptedResult);

    _lastRequestId = FHE.requestDecryption(handles, this.onReveal.selector);
    _pendingDecrypt[_lastRequestId] = true;
}

function onReveal(uint256 reqId, bytes memory cleartexts, bytes memory sigs) public returns (bool) {
    FHE.checkSignatures(reqId, cleartexts, sigs);
    _pendingDecrypt[reqId] = false;  // clear after callback
    uint64 result = abi.decode(cleartexts, (uint64));
    return true;
}
\`\`\``,
    example: "Triggered when a UI calls requestReveal() twice before the first callback arrives.",
  },
  {
    pattern: /NoHandleFound|no handle.*requestId|wrong.*requestId.*callback/i,
    category: "Handle — No Handle Found for RequestID",
    rootCause:
      "The decryption callback was invoked with a requestId that has no associated handles — " +
      "either wrong requestId, request already fulfilled, or handles were never saved. " +
      "Source: FHE.sol — NoHandleFoundForRequestID custom error.",
    fix: `Verify requestId in the callback and only process pending ones:

\`\`\`solidity
function onReveal(uint256 reqId, bytes memory cleartexts, bytes memory sigs) public returns (bool) {
    require(_pendingDecrypt[reqId], "Unknown requestId");  // guard
    FHE.checkSignatures(reqId, cleartexts, sigs);
    // ...
    return true;
}
\`\`\``,
    example: "Triggered when old requestId used with a new deployment, or callback called twice.",
  },

  // ── Input Proof Errors ───────────────────────────────────────────────────────
  {
    pattern: /invalid proof|proof verification failed|ZK proof|InputVerifier|InvalidKMSSignatures/i,
    category: "Input Proof — ZKPoK Verification Failed / InvalidKMSSignatures",
    rootCause:
      "The zero-knowledge proof is invalid. Sources: InputVerifier.sol, FHE.sol — InvalidKMSSignatures. " +
      "Causes: (1) proof for wrong contractAddress, (2) proof for wrong msg.sender, " +
      "(3) stale reused proof, (4) wrong network (Sepolia vs mainnet), " +
      "(5) encrypted value out of range for the type.",
    fix: `Generate a fresh proof for the exact contract + sender pair every transaction:

\`\`\`typescript
// ✅ Always get the live address — never hardcode after redeployment
const contractAddress = await myContract.getAddress();
const userAddress = await signer.getAddress();

const instance = await getInstance(); // singleton fhEVM instance
const input = instance.createEncryptedInput(contractAddress, userAddress);
input.add64(1000n);  // must match Solidity parameter type (euint64)

const { handles, inputProof } = await input.encrypt();
// NEVER reuse handles/inputProof across transactions

await myContract.deposit(handles[0], inputProof);
\`\`\`

Type matching:
- euint8 → input.add8(n) — max 255
- euint32 → input.add32(n) — max ~4.3B
- euint64 → input.add64(n) — max ~18.4 quintillion
- ebool → input.addBool(b)`,
    example: "Triggered when frontend caches an inputProof and reuses it for a second transaction.",
    docs: "https://docs.zama.ai/protocol/relayer-sdk-guides/encrypt-input",
  },
  {
    pattern: /proof.*bound to wrong|bound to contract|wrong.*contract.*proof/i,
    category: "Input Proof — Wrong Contract Binding",
    rootCause:
      "The encrypted input was created with a different contract address than the one receiving the tx. " +
      "Every proof is cryptographically bound to (contractAddress, msg.sender).",
    fix: `Always use the live deployed address:

\`\`\`typescript
// ❌ WRONG — hardcoded or stale address from before redeployment
const input = instance.createEncryptedInput("0xOldAddress", userAddress);

// ✅ CORRECT — fetch current address from the contract object
const input = instance.createEncryptedInput(
    await myContract.getAddress(),  // live address
    await signer.getAddress()
);
\`\`\``,
    example: "Triggered after redeploying a contract without updating the frontend address.",
  },
  {
    pattern: /InputLengthAbove64|InputLengthAbove128|InputLengthAbove256|input.*too.*long/i,
    category: "Input Proof — Input Ciphertext Too Long for Type",
    rootCause:
      "The encrypted input ciphertext is larger than the target type can hold. " +
      "Source: FHE.sol custom errors: InputLengthAbove64Bytes, InputLengthAbove128Bytes, InputLengthAbove256Bytes. " +
      "Caused by mismatched encryption type (e.g., encrypting as euint256 but contract expects euint64).",
    fix: `Match the frontend encryption type to the Solidity parameter type:

\`\`\`typescript
// Solidity parameter: euint64 → Frontend: input.add64()
// Solidity parameter: euint32 → Frontend: input.add32()
// Solidity parameter: euint8  → Frontend: input.add8()
// Solidity parameter: ebool   → Frontend: input.addBool()
// Solidity parameter: euint128→ Frontend: input.add128()
// Solidity parameter: euint256→ Frontend: input.add256()
// Solidity parameter: eaddress→ Frontend: input.addAddress(addr)

const input = instance.createEncryptedInput(contractAddr, userAddr);
input.add64(1000n);   // ✅ matches externalEuint64 in Solidity
const { handles, inputProof } = await input.encrypt();
\`\`\``,
    example: "Triggered when add256() is used on the frontend but the Solidity function expects externalEuint64.",
  },

  // ── Config / Setup Errors ────────────────────────────────────────────────────
  {
    pattern: /evmVersion|cancun|tstore|tload|transient.*opcode|not.*cancun/i,
    category: "Hardhat — Missing evmVersion: 'cancun'",
    rootCause:
      "fhEVM requires at least the Cancun EVM version. Without it, TFHE precompiles and transient storage " +
      "opcodes (TSTORE/TLOAD) are unavailable, causing runtime failures.",
    fix: `Set evmVersion in hardhat.config.ts:

\`\`\`typescript
solidity: {
    version: "0.8.28",
    settings: {
        evmVersion: "cancun",            // ← REQUIRED
        optimizer: { enabled: true, runs: 200 },
    },
},
\`\`\``,
    example: "Deployment reverts with opcode-not-found or TFHE precompile errors.",
  },
  {
    pattern: /wrong.*network.*config|SepoliaFHEVMConfig.*mainnet|ZamaEthereum.*sepolia|config.*contract.*wrong/i,
    category: "Config — Wrong Network Config Contract",
    rootCause:
      "Using SepoliaFHEVMConfig on mainnet (or ZamaEthereumConfig on Sepolia) causes all FHE operations " +
      "to silently fail — the internal contract addresses point to the wrong network.",
    fix: `Match config contract to deployment network:

\`\`\`solidity
// Sepolia testnet:
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";
contract My is SepoliaFHEVMConfig { ... }

// Ethereum mainnet:
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";
contract My is ZamaEthereumConfig { ... }

// Local Hardhat — no config needed (plugin injects mock automatically)
contract My { ... }
\`\`\`

Use \`get_network_config\` MCP tool for all network addresses.`,
    example: "Contract works in mock mode but all FHE ops silently fail on Sepolia.",
  },
  {
    pattern: /hre\.fhevm.*undefined|fhevm.*not.*defined|createEncryptedInput.*not.*function/i,
    category: "Hardhat — @fhevm/hardhat-plugin Not First Import",
    rootCause:
      "@fhevm/hardhat-plugin must be the very first import in hardhat.config.ts to properly extend the HRE. " +
      "If another plugin imports first, hre.fhevm is never attached.",
    fix: `Move @fhevm/hardhat-plugin to be the FIRST import:

\`\`\`typescript
// hardhat.config.ts
import "@fhevm/hardhat-plugin";               // ← MUST be first line
import "@nomicfoundation/hardhat-ethers";
import "@nomicfoundation/hardhat-chai-matchers";
import "@nomicfoundation/hardhat-verify";
import "hardhat-gas-reporter";
// ... rest of imports
\`\`\``,
    example: "Error: Cannot read properties of undefined (reading 'createEncryptedInput') in tests.",
  },
  {
    pattern: /chai.*v5|chai.*version.*5|chai.*incompatible|expect.*not.*function/i,
    category: "Testing — chai v5 Incompatible with @fhevm/hardhat-plugin",
    rootCause:
      "@nomicfoundation/hardhat-chai-matchers requires chai v4. chai v5 uses ESM-only exports " +
      "that break the matchers and cause silent failures.",
    fix: `Force chai v4:

\`\`\`bash
npm install chai@^4.2.0
\`\`\`

Or in package.json:
\`\`\`json
{
  "overrides": { "chai": "^4.2.0" }
}
\`\`\`

pnpm:
\`\`\`json
{
  "pnpm": { "overrides": { "chai": "^4.2.0" } }
}
\`\`\``,
    example: "Error: 'expect(tx).to.be.revertedWith' is not a function after npm install.",
  },
  {
    pattern: /chai.*is not.*function|Cannot find module.*chai|chai.*import.*error/i,
    category: "Testing — chai Import Error",
    rootCause: "chai is not installed or is the wrong version. @fhevm/hardhat-plugin needs chai@^4.",
    fix: `\`\`\`bash
npm install --save-dev chai@^4.2.0 @nomicfoundation/hardhat-chai-matchers
\`\`\``,
    example: "Error: Cannot find module 'chai' or chai.expect is not a function.",
  },

  // ── Frontend / SDK Errors ────────────────────────────────────────────────────
  {
    pattern: /WASM|wasm.*not.*loaded|SharedArrayBuffer|Cross-Origin|COEP|COOP/i,
    category: "Frontend — WASM Load Failed (Missing CORS Headers)",
    rootCause:
      "The fhEVM SDK uses a TFHE WASM binary that requires SharedArrayBuffer, which needs " +
      "Cross-Origin-Opener-Policy: same-origin and Cross-Origin-Embedder-Policy: require-corp headers. " +
      "Without these, the browser blocks WASM thread initialization.",
    fix: `Add to vite.config.ts:

\`\`\`typescript
export default defineConfig({
    plugins: [react()],
    server: {
        headers: {
            "Cross-Origin-Opener-Policy": "same-origin",
            "Cross-Origin-Embedder-Policy": "require-corp",
        },
    },
    optimizeDeps: {
        exclude: ["@zama-fhe/relayer-sdk"],  // ← prevents Vite from pre-bundling WASM
    },
});
\`\`\`

Use \`generate_vite_config\` MCP tool for a complete vite.config.ts.`,
    example: "Error: Cannot read properties of undefined (reading 'wasm') when calling createInstance().",
  },
  {
    pattern: /relayerUrl|relayer.*unreachable|relayer.*failed|Failed to fetch.*public.*key|gateway.*url/i,
    category: "Frontend — Relayer Connection Failed",
    rootCause:
      "The relayer URL is incorrect or the Zama testnet relayer is temporarily unreachable. " +
      "The relayer is required for fetching the public FHE key and processing re-encryption requests.",
    fix: `Always use SepoliaConfig — correct URLs are bundled:

\`\`\`typescript
import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk";
const instance = await createInstance(SepoliaConfig);
// SepoliaConfig includes:
//   relayerUrl: "https://relayer.testnet.zama.cloud"
//   chainId: 11155111
\`\`\`

Check status at https://community.zama.org for outages.`,
    example: "Error: Failed to fetch public key when calling createInstance() with a manual config.",
  },
  {
    pattern: /reencrypt.*failed|signature.*invalid.*reencrypt|EIP-712.*reencrypt|KMS.*signature/i,
    category: "Frontend — Re-encryption EIP-712 Signature Invalid",
    rootCause:
      "The EIP-712 signature for re-encryption is invalid or rejected. " +
      "Causes: wrong domain params, address mismatch between signer and handle owner, or user rejected MetaMask popup.",
    fix: `Use the instance helper to generate the correct EIP-712 payload:

\`\`\`typescript
const { publicKey, privateKey } = instance.generateKeypair(); // fresh every read
const eip712 = instance.createEIP712(publicKey, contractAddress);
const signature = await signer.signTypedData(
    eip712.domain,
    { Reencrypt: eip712.types.Reencrypt },
    eip712.message
);
const handle = await contract.balanceOf(userAddress);
const value = await instance.reencrypt(
    handle, privateKey, publicKey, signature, contractAddress, userAddress
);
\`\`\``,
    example: "Error: KMS signature verification failed when calling instance.reencrypt().",
  },
  {
    pattern: /createEncryptedInput.*undefined|instance.*not.*initialized|fhevm.*not.*ready/i,
    category: "Frontend — fhEVM Instance Not Initialized",
    rootCause:
      "createInstance() was not awaited, or the fhEVM singleton was used before WASM initialization completed. " +
      "Creating multiple instances also causes issues.",
    fix: `Use the singleton pattern — create once, reuse everywhere:

\`\`\`typescript
// src/fhevm.ts — singleton
import { createInstance, SepoliaConfig, type FhevmInstance } from "@zama-fhe/relayer-sdk";
let _instance: FhevmInstance | null = null;

export async function getInstance(): Promise<FhevmInstance> {
    if (!_instance) {
        _instance = await createInstance(SepoliaConfig); // awaited, cached
    }
    return _instance;
}

// In any component/function:
const instance = await getInstance(); // always await
const input = instance.createEncryptedInput(addr, user);
\`\`\``,
    example: "Error: Cannot read properties of null (reading 'createEncryptedInput').",
  },

  // ── Coprocessor / Gateway Errors ─────────────────────────────────────────────
  {
    pattern: /coprocessor.*failed|coprocessor.*unreachable|FHE operation.*failed|async.*FHE.*timeout/i,
    category: "Coprocessor — FHE Operation Failed or Timed Out",
    rootCause:
      "The off-chain FHE coprocessor failed to process the encrypted operation. " +
      "On Sepolia this can be caused by rate limiting, coprocessor downtime, or unsupported operation types.",
    fix: `For local development, use Hardhat mock mode (no coprocessor):
\`\`\`bash
npx hardhat test  # mock mode — instant, no real FHE
\`\`\`

For Sepolia — FHE operations are async. Add a wait:
\`\`\`typescript
const tx = await contract.deposit(handles[0], inputProof);
await tx.wait();
await new Promise(r => setTimeout(r, 3000)); // wait for coprocessor
const handle = await contract.balanceOf(owner.address);
\`\`\`

Check https://community.zama.org for outage reports.`,
    example: "Transaction confirms but FHE result never appears — coprocessor not processing.",
  },
  {
    pattern: /callback.*not called|requestDecryption.*timeout|decryption.*pending|callback.*never/i,
    category: "Decryption — Callback Never Triggered",
    rootCause:
      "FHE.requestDecryption() submitted but callback never called. Causes: " +
      "(1) callback selector mismatch (parameter types changed), " +
      "(2) handle not ACL-approved for the Gateway, " +
      "(3) relayer not watching this chain, " +
      "(4) callback function panics inside.",
    fix: `Callback signature must match EXACTLY:

\`\`\`solidity
// Register selector:
FHE.requestDecryption(handles, this.myCallback.selector);

// Function must have EXACT signature:
function myCallback(
    uint256 requestId,        // always first
    bytes memory cleartexts,  // ABI-encoded decrypted values
    bytes memory proof        // KMS signatures
) public returns (bool) {
    FHE.checkSignatures(requestId, cleartexts, proof);
    uint64 value = abi.decode(cleartexts, (uint64));
    // for 2 handles: (uint64 a, uint64 b) = abi.decode(cleartexts, (uint64, uint64))
    // for bool: bool b = abi.decode(cleartexts, (bool))
    return true; // must return bool
}
\`\`\`

Use \`watch_decryption_callback\` MCP tool for a complete polling + test pattern.`,
    example: "Triggered when callback parameter types were changed after FHE.requestDecryption was already registered.",
  },

  // ── Solidity Compilation Errors ───────────────────────────────────────────────
  {
    pattern: /externalEuint.*not.*assignable|cannot.*use.*externalEuint.*directly|externalEuint.*implicitly/i,
    category: "Solidity — External Type Used Before Verification",
    rootCause:
      "externalEuintXX types are raw user-submitted handles — they cannot be used in FHE operations directly. " +
      "They must be converted via FHE.fromExternal() which verifies the ZK proof.",
    fix: `\`\`\`solidity
// ❌ COMPILE ERROR
function deposit(externalEuint64 amount, bytes calldata proof) external {
    _balance = FHE.add(_balance, amount); // type error
}

// ✅ CORRECT
function deposit(externalEuint64 amount, bytes calldata proof) external {
    euint64 verified = FHE.fromExternal(amount, proof); // verify + convert
    _balance = FHE.add(_balance, verified);
    FHE.allowThis(_balance);
    FHE.allow(_balance, msg.sender);
}
\`\`\``,
    example: "Compile error: Type externalEuint64 is not implicitly convertible to expected type euint64.",
  },
  {
    pattern: /ebool.*not.*bool|cannot.*use.*ebool.*if|if.*ebool|ebool.*condition/i,
    category: "Solidity — ebool Used in if() Statement",
    rootCause:
      "ebool is not a Solidity bool. It is a bytes32 handle to an encrypted boolean. " +
      "It cannot be used in if() or with && / || operators.",
    fix: `Replace all if(ebool) with FHE.select():

\`\`\`solidity
// ❌ COMPILE ERROR
ebool ok = FHE.ge(balance, amount);
if (ok) { transfer(); } // ebool is not bool

// ✅ CORRECT — all encrypted branching uses FHE.select()
ebool ok = FHE.ge(balance, amount);
euint64 result = FHE.select(ok, FHE.sub(balance, amount), balance);
// FHE.select(condition, ifTrue, ifFalse) — both branches always evaluated
\`\`\``,
    example: "Compile error: Type ebool is not implicitly convertible to expected type bool.",
  },
  {
    pattern: /div.*encrypted.*divisor|rem.*encrypted.*divisor|FHE\.div.*euint|encrypted.*div.*not.*supported/i,
    category: "Solidity — Encrypted Divisor in div/rem (Not Supported)",
    rootCause:
      "FHE.div() and FHE.rem() only accept plaintext (uint) divisors. " +
      "Encrypted divisors are computationally infeasible in current TFHE schemes — " +
      "division by an unknown secret requires garbled circuits not available in this fhEVM version.",
    fix: `\`\`\`solidity
// ❌ NOT SUPPORTED
euint64 r = FHE.div(a, b);    // b cannot be euint64
euint64 m = FHE.rem(a, b);   // b cannot be euint64

// ✅ PLAINTEXT DIVISORS ONLY
euint64 half    = FHE.div(a, 2);      // halve
euint64 pct     = FHE.div(a, 100);    // percentage
euint64 mod     = FHE.rem(a, 1000);   // modulo

// For variable (plaintext) divisors:
function computeShare(euint64 total, uint64 numParts) external {
    euint64 share = FHE.div(total, numParts); // numParts is plaintext uint64
    ...
}
\`\`\``,
    example: "Attempting to split an encrypted amount by an encrypted number of recipients.",
  },
  {
    pattern: /FHE\.sub.*underflow|subtraction.*underflow.*wrap|wrapped.*subtract/i,
    category: "Solidity — FHE.sub Underflow Wraps (No Revert)",
    rootCause:
      "FHE.sub() wraps around on underflow — it does NOT revert. " +
      "5 - 10 = 2^64 - 5 in encrypted arithmetic. This is a common silent bug.",
    fix: `Always guard with FHE.ge() before subtraction:

\`\`\`solidity
// ❌ DANGEROUS — wraps silently on underflow
_balance = FHE.sub(_balance, amount);

// ✅ CORRECT — guard with FHE.ge()
ebool ok = FHE.ge(_balance, amount);
_balance = FHE.select(ok, FHE.sub(_balance, amount), _balance);
FHE.allowThis(_balance);
FHE.allow(_balance, msg.sender);
\`\`\``,
    example: "Transfer appears to succeed but sender's balance is now astronomically large (wrapped underflow).",
  },

  // ── Gas Errors ────────────────────────────────────────────────────────────────
  {
    pattern: /out of gas|gas.*limit.*exceeded|transaction.*gas|FHE.*gas/i,
    category: "Gas — FHE Operation Out of Gas",
    rootCause:
      "FHE operations consume significantly more gas than standard EVM operations. " +
      "A single confidential transfer can cost 500k-1M gas. Default MetaMask gas estimates often fail for FHE txs.",
    fix: `Set explicit gas limits for FHE transactions:

\`\`\`typescript
// Frontend — set explicit gas limit
const tx = await contract.confidentialTransfer(
    toAddress, handles[0], inputProof,
    { gasLimit: 1_000_000 }  // 1M gas — adjust based on operation count
);

// FHE gas cost reference:
// add/sub euint64:    ~100,000 gas
// mul euint64:        ~150,000 gas
// ge/le comparison:   ~90,000 gas
// FHE.select():       ~70,000 gas
// fromExternal():     ~130,000 gas
// requestDecryption:  ~200,000 gas
// allowThis/allow:    ~5,000 gas each
\`\`\`

Use \`estimate_fhe_gas\` MCP tool for detailed gas model per operation count.`,
    example: "MetaMask shows 'transaction may fail' or tx reverts with out-of-gas.",
  },

  // ── Deployment Errors ─────────────────────────────────────────────────────────
  {
    pattern: /FHEVM_PRIVATE_KEY.*not.*set|no.*private.*key|private.*key.*missing|deployer.*key/i,
    category: "Deployment — FHEVM_PRIVATE_KEY Not Configured",
    rootCause:
      "The FHEVM_PRIVATE_KEY environment variable is not set. " +
      "It must be in the MCP server config env block — not in a project .env file.",
    fix: `Add FHEVM_PRIVATE_KEY to your MCP config env block:

\`\`\`json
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
\`\`\`

Run \`setup_mcp_config\` MCP tool to get the exact JSON for your AI tool (Claude, Cursor, Windsurf, etc.).
Then run \`check_wallet_balance\` to confirm the key is valid and the wallet has ETH.`,
    example: "Error: No accounts configured. Set FHEVM_PRIVATE_KEY in MCP config env block.",
  },
  {
    pattern: /insufficient funds|not enough.*ETH|balance.*too.*low|fund.*deployer/i,
    category: "Deployment — Insufficient ETH for Gas",
    rootCause: "The deployer wallet has insufficient ETH to pay for deployment gas fees.",
    fix: `Get Sepolia testnet ETH from faucets:

Run \`get_faucet_links\` MCP tool for all 5 faucets with daily limits.

Quick reference:
- Alchemy Faucet: 0.5 ETH/day — https://sepoliafaucet.com
- Infura Faucet: 0.5 ETH/day — https://www.infura.io/faucet/sepolia
- QuickNode Faucet: 1 ETH/day — https://faucet.quicknode.com
- PoW Faucet (no login): https://sepolia-faucet.pk910.de

Run \`check_wallet_balance\` MCP tool to see current balance.`,
    example: "Transaction fails: insufficient funds for gas * price + value.",
  },
  {
    pattern: /nonce.*too.*high|nonce.*mismatch|nonce.*incorrect/i,
    category: "Deployment — Nonce Mismatch",
    rootCause: "Pending transactions on the deployer account causing nonce tracking mismatch.",
    fix: `\`\`\`bash
# For Hardhat local — reset nonce
npx hardhat clean

# For Sepolia — wait for all pending txs, then retry
# Check mempool: https://sepolia.etherscan.io/address/YOUR_ADDRESS
\`\`\``,
    example: "Error: nonce too high. Expected nonce 5, got 8.",
  },
  {
    pattern: /cannot estimate gas|always.*reverts|simulation.*failed|eth_call.*revert/i,
    category: "Deployment — Transaction Simulation Reverts",
    rootCause:
      "Gas estimation fails because the transaction would revert. " +
      "The simulation shows the contract would revert before any gas is spent.",
    fix: `Use staticCall to get the real revert reason:

\`\`\`typescript
try {
    // Simulate without sending
    await contract.myFunction.staticCall(...params);
} catch (e) {
    console.log("Revert reason:", e.message);
    // Shows actual ACL error, input proof error, etc.
}
\`\`\``,
    example: "Error: cannot estimate gas; transaction may fail or may require manual gas limit.",
  },

  // ── Catch-all for OpenZeppelin confidential ───────────────────────────────────
  {
    pattern: /ERC20Confidential|ConfidentialERC20|_update.*override.*missing|confidential.*token.*error/i,
    category: "OpenZeppelin Confidential — ERC20Confidential Pattern Error",
    rootCause:
      "Using fhevm-contracts requires overriding _update() to maintain ACL permissions " +
      "after ERC-7984 token transfers.",
    fix: `Override _update in your confidential ERC-20:

\`\`\`solidity
import "fhevm-contracts/contracts/token/ERC20/ConfidentialERC20.sol";

contract MyToken is ERC20Confidential {
    function _update(address from, address to, euint64 value) internal override {
        super._update(from, to, value);
        if (from != address(0)) {
            FHE.allow(_balances[from], from);
            FHE.allowThis(_balances[from]);
        }
        if (to != address(0)) {
            FHE.allow(_balances[to], to);
            FHE.allowThis(_balances[to]);
        }
    }
}
\`\`\``,
    example: "Inheriting ERC20Confidential but not overriding _update causes ACL failures after transfer.",
  },
];

export function decodeError(errorMessage: string, context?: string): string {
  const lowerMsg = errorMessage.toLowerCase();

  for (const entry of ERROR_CATALOG) {
    const matches =
      entry.pattern instanceof RegExp
        ? entry.pattern.test(errorMessage)
        : lowerMsg.includes(entry.pattern.toLowerCase());

    if (matches) {
      const lines: string[] = [
        `## ${entry.category}`,
        "",
      ];
      if (context) {
        lines.push(`**Context:** ${context}`, "");
      }
      lines.push(
        `### Root Cause`,
        entry.rootCause,
        "",
        `### Fix`,
        entry.fix,
        "",
        `### When This Typically Occurs`,
        entry.example,
      );
      if (entry.docs) {
        lines.push("", `### Docs`, entry.docs);
      }
      return lines.join("\n");
    }
  }

  // Generic fallback with full checklist
  return [
    "## Unknown fhEVM Error — Full Diagnostic Checklist",
    "",
    context ? `**Context:** ${context}\n` : "",
    "This error was not matched to a known pattern. Work through the checklist:",
    "",
    "**ACL (most common):**",
    "1. After EVERY `euintXX` assignment → call `FHE.allowThis()` AND `FHE.allow(handle, userAddr)`",
    "2. Cross-contract handle passing → call `FHE.allowTransient()` before the external call",
    "3. `FHE.requestDecryption()` → call `FHE.allowThis()` on the handle first",
    "",
    "**Handle validity:**",
    "4. Every `mapping(address => euintXX)` slot → initialize before first FHE op",
    "5. Never manually construct bytes32 handles — use FHE API only",
    "6. externalEuintXX → call `FHE.fromExternal(enc, proof)` before using",
    "",
    "**Config:**",
    "7. `evmVersion: 'cancun'` in hardhat.config.ts solidity settings",
    "8. Contract inherits `SepoliaFHEVMConfig` for Sepolia / `ZamaEthereumConfig` for mainnet",
    "9. `@fhevm/hardhat-plugin` is the FIRST import in hardhat.config.ts",
    "10. `chai@^4` installed — NOT chai v5",
    "",
    "**Frontend:**",
    "11. Vite has `Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Embedder-Policy: require-corp`",
    "12. Input proof generated fresh per tx — never reused",
    "13. `createEncryptedInput(contractAddr, signerAddr)` — exact live addresses",
    "",
    "**Deployment:**",
    "14. `FHEVM_PRIVATE_KEY` in MCP config env block — run `setup_mcp_config` for format",
    "15. Wallet has Sepolia ETH — run `check_wallet_balance` and `get_faucet_links`",
    "",
    "**Resources:**",
    "- https://docs.zama.ai/protocol",
    "- https://community.zama.org",
    "- Run `get_fhevm_tutorial` for step-by-step guides",
    "- Run `verify_fhevm_contract` to scan your .sol for known issues",
  ].join("\n");
}
