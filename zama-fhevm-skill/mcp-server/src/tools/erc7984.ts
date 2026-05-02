import { z } from "zod";

export const erc7984Schema = z.object({
  topic: z
    .enum([
      "overview",
      "interface",
      "oz-contracts",
      "wrap-unwrap",
      "events",
      "testing",
      "migration",
      "all",
    ])
    .default("overview")
    .describe(
      "Which aspect of ERC-7984 to explain: overview | interface | oz-contracts | wrap-unwrap | events | testing | migration | all"
    ),
});

const OVERVIEW = `
## ERC-7984 — Confidential Fungible Token Standard

ERC-7984 is Ethereum's confidential token standard, co-authored by Zama and the fhEVM team.
It extends ERC-20 so that **balances and transfer amounts are fully encrypted on-chain** using
Fully Homomorphic Encryption. No one — not miners, not nodes, not block explorers — can see
what any account holds or how much was transferred.

### Why ERC-7984 exists

Standard ERC-20 leaks everything:
- \`balanceOf(addr)\` → plaintext uint256, visible to anyone
- \`Transfer\` event → from, to, amount all public
- DeFi front-running, MEV extraction, competitive intelligence attacks

ERC-7984 fixes this:
- \`balanceOf(addr)\` → \`euint64\` (FHE ciphertext handle — only the owner can decrypt)
- \`Transfer\` event → emits \`type(uint256).max\` as a placeholder, never the real amount
- Transfer inputs are zero-knowledge proofs — the contract verifies the proof without seeing the plaintext

### Key design decisions

| Property | ERC-20 | ERC-7984 |
|---|---|---|
| \`balanceOf\` return type | \`uint256\` | \`euint64\` |
| \`transfer\` input | plaintext \`uint256\` | encrypted \`einput\` + ZK \`proof\` |
| \`approve\` input | plaintext \`uint256\` | encrypted \`einput\` + ZK \`proof\` |
| Event amounts | plaintext | \`type(uint256).max\` placeholder |
| Total supply | encrypted | **public** \`uint64\` (supply is visible, balances are not) |
| Max token amount | 2^256 | 2^64 (~18.4 × 10^18 with 6 decimals = 18.4 trillion tokens) |

### The fhEVM-contracts library

Zama ships production-ready OZ-style base contracts you can inherit from:

\`\`\`bash
npm install fhevm-contracts @openzeppelin/contracts
\`\`\`

Available base contracts:
| Contract | Use case |
|---|---|
| \`ConfidentialERC20\` | Abstract base — encrypted balances + transfers |
| \`ConfidentialERC20Mintable\` | Adds \`mint(to, amount)\` (owner only, plaintext supply) |
| \`ConfidentialERC20WithErrors\` | Adds encrypted error codes on failed transfers |
| \`ConfidentialERC20Wrapped\` | Wraps any ERC-20 into a confidential equivalent |
| \`ConfidentialWETH\` | Wraps native ETH into confidential cWETH |
| \`ConfidentialERC20Votes\` | Governance token with encrypted voting power |

> **API note:** \`fhevm-contracts\` uses the legacy \`TFHE.*\` API from \`"fhevm/lib/TFHE.sol"\`.  
> The \`generate_confidential_contract\` tool generates standalone ERC-7984 contracts using  
> the new \`FHE.*\` API from \`"@fhevm/solidity/lib/FHE.sol"\` — they are functionally equivalent.
`;

const INTERFACE = `
## IConfidentialERC20 — The ERC-7984 Interface

The canonical interface defined in \`fhevm-contracts/contracts/token/ERC20/IConfidentialERC20.sol\`:

\`\`\`solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

// IConfidentialERC20 — ERC-7984 interface (simplified for clarity)
interface IConfidentialERC20 {
    // ── Events ────────────────────────────────────────────────────────────────
    // Per ERC-7984 spec: amounts in events MUST be replaced with a placeholder
    // to avoid leaking encrypted information via the event log.

    event Approval(address indexed owner, address indexed spender, uint256 placeholder);
    event Transfer(address indexed from, address indexed to, uint256 placeholder);

    // ── State-changing functions ──────────────────────────────────────────────

    /// @notice Approve via encrypted input + ZK proof (user-facing, from frontend)
    function approve(address spender, einput encryptedAmount, bytes calldata inputProof)
        external returns (bool);

    /// @notice Approve via already-allowed encrypted handle (contract-to-contract)
    function approve(address spender, euint64 amount)
        external returns (bool);

    /// @notice Transfer via encrypted input + ZK proof (user-facing)
    function transfer(address to, einput encryptedAmount, bytes calldata inputProof)
        external returns (bool);

    /// @notice Transfer via already-allowed handle (internal / contract-to-contract)
    function transfer(address to, euint64 amount)
        external returns (bool);

    /// @notice TransferFrom via encrypted input + ZK proof
    function transferFrom(address from, address to, einput encryptedAmount, bytes calldata inputProof)
        external returns (bool);

    /// @notice TransferFrom via already-allowed handle
    function transferFrom(address from, address to, euint64 amount)
        external returns (bool);

    // ── View functions ────────────────────────────────────────────────────────

    /// @notice Returns ENCRYPTED balance — caller must re-encrypt to read plaintext
    function balanceOf(address account) external view returns (euint64);

    /// @notice Returns ENCRYPTED allowance handle
    function allowance(address owner, address spender) external view returns (euint64);

    /// @notice Total supply is PUBLIC — only individual balances are private
    function totalSupply() external view returns (uint64);

    function name() external view returns (string memory);
    function symbol() external view returns (string memory);
    function decimals() external view returns (uint8);
}
\`\`\`

### Key implementation rules

1. **Never revert on insufficient balance** — the real amount is private, so reverting would leak info.
   Instead use \`FHE.select(hasFunds, amount, FHE.asEuint64(0))\` to silently transfer 0.

2. **Always call \`FHE.allowThis()\` after every balance/allowance mutation** — or the next tx reverts.

3. **Always call \`FHE.allow(handle, recipient)\`** — so the recipient can re-encrypt to read their balance.

4. **Use \`FHE.fromExternal(einput, proof)\`** to verify all inputs before any FHE operation.

5. **Placeholder events** — emit \`type(uint256).max\` (or any fixed sentinel), never a real amount.

### Frontend pattern to read an encrypted balance

\`\`\`typescript
import { createInstance } from "fhevmjs";

const fhevm = await createInstance({ network: window.ethereum });

// Get the encrypted handle from the contract
const handle = await token.balanceOf(userAddress);  // returns euint64 handle

// Re-encrypt with user's EIP-712 signature
const { publicKey, signature } = await fhevm.generateKeypair();
const eip712 = fhevm.createEIP712(publicKey, token.target);
const sig = await signer.signTypedData(eip712.domain, eip712.types, eip712.message);

// Decrypt on client side
const plainBalance = await fhevm.reencrypt(handle, privateKey, publicKey, sig, userAddress, token.target);
console.log("Balance:", plainBalance.toString());
\`\`\`
`;

const OZ_CONTRACTS = `
## OpenZeppelin Confidential Contracts (fhevm-contracts)

Zama's fhevm-contracts library is the "OpenZeppelin" for confidential tokens.
Install: \`npm install fhevm-contracts @openzeppelin/contracts\`

> **API note:** These contracts use the legacy \`TFHE.*\` API from \`"fhevm/lib/TFHE.sol"\`.

### ConfidentialERC20Mintable — The simplest starting point

\`\`\`solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { ConfidentialERC20Mintable } from "fhevm-contracts/contracts/token/ERC20/extensions/ConfidentialERC20Mintable.sol";

contract MyToken is ConfidentialERC20Mintable {
    constructor(address owner)
        ConfidentialERC20Mintable("My Confidential Token", "MCT", owner)
    {}
    // Inherits: transfer, transferFrom, approve, balanceOf (euint64), mint, totalSupply
}
\`\`\`

\`\`\`bash
# hardhat.config.ts — required paths
paths: { sources: "./contracts", tests: "./test" }
solidity: { version: "0.8.24", settings: { evmVersion: "cancun" } }
\`\`\`

### ConfidentialERC20WithErrors — Know if a transfer failed (privately)

\`\`\`solidity
import { ConfidentialERC20WithErrorsMintable } from
    "fhevm-contracts/contracts/token/ERC20/extensions/ConfidentialERC20WithErrorsMintable.sol";

contract MyTokenWithErrors is ConfidentialERC20WithErrorsMintable {
    constructor(address owner)
        ConfidentialERC20WithErrorsMintable("My Token", "MTK", owner) {}
}

// In TypeScript tests — check if a specific transfer succeeded:
const transferId = /* read from Transfer event */;
const errorHandle = await token.getErrorCodeForTransferId(transferId);
// 0 = NO_ERROR, 1 = INSUFFICIENT_BALANCE, 2 = INSUFFICIENT_APPROVAL
// Re-encrypt errorHandle to read the plaintext error code
\`\`\`

### ConfidentialERC20Votes — Governance with encrypted voting power

\`\`\`solidity
import { ConfidentialERC20Votes } from
    "fhevm-contracts/contracts/governance/ConfidentialERC20Votes.sol";

// Extends ConfidentialERC20 + EIP712 + Ownable2Step
// Supports: delegate(), delegateBySig(), getPriorVotes()
// Voting power is encrypted — even delegatees can't see the exact amount
\`\`\`

### ConfidentialVestingWallet — Private vesting schedules

\`\`\`solidity
import { ConfidentialVestingWallet } from
    "fhevm-contracts/contracts/finance/ConfidentialVestingWallet.sol";

// Vests tokens over time — vested amount is encrypted until release
// Cliff variant available: ConfidentialVestingWalletCliff
\`\`\`

### EncryptedErrors utility

\`\`\`solidity
import { EncryptedErrors } from "fhevm-contracts/contracts/utils/EncryptedErrors.sol";

// Base contract for tracking encrypted error codes on any operation
// Inherits: _errorDefineIfNot, _errorChangeIf, _errorSave, _errorGetCodeEmitted
\`\`\`
`;

const WRAP_UNWRAP = `
## ERC-7984 Wrap / Unwrap Pattern

The wrap/unwrap pattern converts standard ERC-20 tokens into confidential equivalents.
Users deposit plaintext tokens and receive encrypted cTokens 1:1 (decimal-adjusted).

### How it works

\`\`\`
User ──wrap(100 USDC)──► Contract ──holds 100 USDC──► mints 100 cUSDC (encrypted balance)
User ──unwrap(50)──────► Contract: 1. encrypt "can_unwrap = balance >= 50"
                                   2. send to Gateway for decryption
                                   3. Gateway callback: if yes → send 50 USDC back
\`\`\`

### Why the Gateway callback is needed

Unwrapping requires comparing the user's *encrypted* balance against the requested plaintext amount.
Since the balance is an FHE ciphertext, the comparison (\`TFHE.le\`) yields an *encrypted* boolean.
To actually transfer ERC-20 back, the contract needs a plaintext decision — so it requests a
Gateway decryption and handles the callback asynchronously.

### Standalone implementation using FHE.* API

\`\`\`solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool } from "@fhevm/solidity/lib/FHE.sol";
import { FHE as Gateway } from "@fhevm/solidity/lib/FHE.sol";  // Gateway is part of FHE lib
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";
import { IERC20, SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @notice Wraps any ERC-20 into an ERC-7984 confidential token
contract ConfidentialWrapper is SepoliaFHEVMConfig {
    using SafeERC20 for IERC20;

    uint256 private constant _PLACEHOLDER = type(uint256).max;

    IERC20  public immutable underlying;
    uint8   public immutable underlyingDecimals;
    string  public name;
    string  public symbol;
    uint8   public constant decimals = 6;

    mapping(address => euint64) private _balances;
    uint64  public totalSupply;

    struct UnwrapRequest {
        address account;
        uint64  amount;
    }
    mapping(uint256 => UnwrapRequest) public unwrapRequests;
    mapping(address => bool) public isRestricted;  // locked while unwrap pending

    event Transfer(address indexed from, address indexed to, uint256 placeholder);
    event Wrap(address indexed account, uint64 amount);
    event Unwrap(address indexed account, uint64 amount);

    constructor(address _underlying, uint8 _decimals) {
        underlying         = IERC20(_underlying);
        underlyingDecimals = _decimals;
        name   = string.concat("Confidential ", "Token");
        symbol = string.concat("c", "TKN");
    }

    /// @notice Deposit ERC-20 and receive encrypted cTokens
    function wrap(uint256 amount) external {
        underlying.safeTransferFrom(msg.sender, address(this), amount);
        // Decimal adjustment: underlying may have 18 decimals, cToken has 6
        uint64 adjusted = uint64(amount / 10 ** (underlyingDecimals - decimals));
        euint64 enc = FHE.asEuint64(adjusted);
        _balances[msg.sender] = FHE.add(_balances[msg.sender], enc);
        FHE.allowThis(_balances[msg.sender]);
        FHE.allow(_balances[msg.sender], msg.sender);
        totalSupply += adjusted;
        emit Wrap(msg.sender, adjusted);
    }

    /// @notice Request async unwrap — Gateway will call back with decrypted boolean
    /// @dev    Uses FHE.requestDecryption for the "can_unwrap" encrypted boolean
    function unwrap(uint64 amount) external {
        require(!isRestricted[msg.sender], "Unwrap pending");
        isRestricted[msg.sender] = true;

        ebool canUnwrap = FHE.le(FHE.asEuint64(amount), _balances[msg.sender]);

        // Request Gateway decryption — callback: callbackUnwrap(requestId, bool)
        uint256[] memory cts = new uint256[](1);
        cts[0] = FHE.toUint256(canUnwrap);
        uint256 requestId = FHE.requestDecryption(
            cts,
            this.callbackUnwrap.selector,
            0,
            block.timestamp + 1 days,
            false
        );
        unwrapRequests[requestId] = UnwrapRequest(msg.sender, amount);
    }

    /// @notice Gateway decryption callback
    function callbackUnwrap(uint256 requestId, bool canUnwrap) external onlyGateway {
        UnwrapRequest memory req = unwrapRequests[requestId];
        isRestricted[req.account] = false;

        if (canUnwrap) {
            euint64 enc = FHE.asEuint64(req.amount);
            _balances[req.account] = FHE.sub(_balances[req.account], enc);
            FHE.allowThis(_balances[req.account]);
            FHE.allow(_balances[req.account], req.account);
            totalSupply -= req.amount;

            uint256 toReturn = uint256(req.amount) * 10 ** (underlyingDecimals - decimals);
            underlying.safeTransfer(req.account, toReturn);
            emit Unwrap(req.account, req.amount);
        }
        delete unwrapRequests[requestId];
    }

    function balanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }
}
\`\`\`

### Using the official fhevm-contracts base (TFHE.* API)

\`\`\`solidity
import { ConfidentialERC20Wrapped } from
    "fhevm-contracts/contracts/token/ERC20/ConfidentialERC20Wrapped.sol";

contract MyWrappedToken is ConfidentialERC20Wrapped {
    constructor(address erc20, uint256 maxDecryptionDelay)
        ConfidentialERC20Wrapped(erc20, maxDecryptionDelay) {}
    // Inherits: wrap(uint256), unwrap(uint64), callbackUnwrap(requestId, bool)
}
\`\`\`

### Testing wrap/unwrap in Hardhat (mock mode)

\`\`\`typescript
import { getFhevmHardhatPlugin } from "@fhevm/hardhat-plugin";

it("wrap and unwrap", async function () {
    const { instance } = await getFhevmHardhatPlugin().setup();

    // Wrap 100 tokens
    const erc20 = await ethers.getContractAt("ERC20", UNDERLYING_ADDRESS);
    await erc20.approve(wrapper.target, 100e6);
    await wrapper.wrap(100e6);

    // Check encrypted balance (mock mode — decrypt directly)
    const fhevm = getFhevmHardhatPlugin();
    const handle = await wrapper.balanceOf(user.address);
    const balance = await fhevm.decryptEuint(FhevmType.euint64, handle);
    expect(balance).to.equal(100n);

    // Unwrap 50 — in mock mode the gateway callback fires in the same tx
    await wrapper.unwrap(50n);
    await fhevm.awaitCoprocessor();  // wait for mock gateway callback

    const newBalance = await fhevm.decryptEuint(FhevmType.euint64, await wrapper.balanceOf(user.address));
    expect(newBalance).to.equal(50n);
});
\`\`\`
`;

const EVENTS = `
## ERC-7984 Events — The PLACEHOLDER Pattern

ERC-7984 mandates that events **must not** emit real token amounts.
Amounts in events are replaced with \`type(uint256).max\` (all bits set = 0xFFFF...FFFF).

### Why this matters

Event logs are public. If \`Transfer(from, to, amount)\` emitted a real amount, the privacy
guarantee is broken — anyone watching the chain would know how much was transferred.

### Correct pattern

\`\`\`solidity
uint256 private constant _PLACEHOLDER = type(uint256).max;

event Transfer(address indexed from, address indexed to, uint256 placeholder);
event Approval(address indexed owner, address indexed spender, uint256 placeholder);

function _transfer(address from, address to, euint64 amount) internal {
    // ... FHE balance updates ...
    emit Transfer(from, to, _PLACEHOLDER);  // ✅ amount hidden
}

function _approve(address owner, address spender, euint64 amount) internal {
    // ... FHE allowance update ...
    emit Approval(owner, spender, _PLACEHOLDER);  // ✅ amount hidden
}
\`\`\`

### Anti-patterns that break privacy

\`\`\`solidity
// ❌ WRONG — leaks the transfer amount
emit Transfer(from, to, plainAmountYouSomehowHave);

// ❌ WRONG — even encrypted handle IDs can be fingerprinted over time
emit Transfer(from, to, uint256(euint64.unwrap(amount)));

// ❌ WRONG — total supply delta leaks information
emit Transfer(address(0), to, _totalSupply);
\`\`\`

### ConfidentialERC20WithErrors — tracking failures without leaking amounts

The WithErrors extension emits a \`transferId\` instead of a placeholder, which maps to
an encrypted error code that only the sender/receiver can re-encrypt to read.

\`\`\`solidity
// Transfer event in WithErrors variant:
event Transfer(address indexed from, address indexed to, uint256 transferId);
//                                                              ^^^^^^^^^^
//                                    This is a transfer counter, not an amount!
//                                    Sender/receiver can then call:
//                                    getErrorCodeForTransferId(transferId) → euint8
\`\`\`
`;

const TESTING = `
## Testing ERC-7984 Contracts

### Hardhat mock mode (no real FHE — fast local testing)

\`\`\`typescript
import { ethers } from "hardhat";
import { getFhevmHardhatPlugin, FhevmType } from "@fhevm/hardhat-plugin";
import { expect } from "chai";

describe("ERC-7984 Token", function () {
    let token: any;
    let owner: any, alice: any, bob: any;
    let fhevm: any;

    beforeEach(async function () {
        [owner, alice, bob] = await ethers.getSigners();
        const Token = await ethers.getContractFactory("MyERC7984Token");
        token = await Token.deploy("My Token", "MTK");
        fhevm = getFhevmHardhatPlugin();
    });

    it("mint and check encrypted balance", async function () {
        await token.connect(owner).mint(alice.address, 1000n);

        const handle = await token.balanceOf(alice.address);
        // In mock mode — direct decrypt (no EIP-712 needed)
        const balance = await fhevm.decryptEuint(FhevmType.euint64, handle);
        expect(balance).to.equal(1000n);
    });

    it("transfer via encrypted input", async function () {
        await token.mint(alice.address, 500n);

        // Create encrypted input (mock: plaintext internally, encrypted on Sepolia)
        const instance = await fhevm.createInstance();
        const { handles, inputProof } = instance.createEncryptedInput(token.target, alice.address)
            .add64(200n)
            .encrypt();

        await token.connect(alice)["transfer(address,bytes32,bytes)"](
            bob.address, handles[0], inputProof
        );

        const aliceBal = await fhevm.decryptEuint(FhevmType.euint64, await token.balanceOf(alice.address));
        const bobBal   = await fhevm.decryptEuint(FhevmType.euint64, await token.balanceOf(bob.address));
        expect(aliceBal).to.equal(300n);
        expect(bobBal).to.equal(200n);
    });

    it("transfer caps silently if insufficient balance", async function () {
        await token.mint(alice.address, 100n);

        const instance = await fhevm.createInstance();
        const { handles, inputProof } = instance.createEncryptedInput(token.target, alice.address)
            .add64(999n)  // more than alice has
            .encrypt();

        // Should NOT revert — should silently transfer 0
        await expect(
            token.connect(alice)["transfer(address,bytes32,bytes)"](bob.address, handles[0], inputProof)
        ).to.not.be.reverted;

        const aliceBal = await fhevm.decryptEuint(FhevmType.euint64, await token.balanceOf(alice.address));
        expect(aliceBal).to.equal(100n);  // unchanged
    });

    it("approve and transferFrom", async function () {
        await token.mint(alice.address, 300n);

        const instance = await fhevm.createInstance();
        const { handles: approveHandles, inputProof: approveProof } =
            instance.createEncryptedInput(token.target, alice.address).add64(150n).encrypt();

        await token.connect(alice)["approve(address,bytes32,bytes)"](
            bob.address, approveHandles[0], approveProof
        );

        const { handles: transferHandles, inputProof: transferProof } =
            instance.createEncryptedInput(token.target, bob.address).add64(100n).encrypt();

        await token.connect(bob)["transferFrom(address,address,bytes32,bytes)"](
            alice.address, bob.address, transferHandles[0], transferProof
        );

        const aliceBal = await fhevm.decryptEuint(FhevmType.euint64, await token.balanceOf(alice.address));
        expect(aliceBal).to.equal(200n);
    });
});
\`\`\`

### Sepolia testing notes

On Sepolia, FHE operations are real — use \`userDecryptEuint\` from \`@fhevm/hardhat-plugin\` with an EIP-712 signature:

\`\`\`typescript
const balance = await fhevm.userDecryptEuint(
    FhevmType.euint64,
    handle,
    token.target,
    alice  // signer — signs the EIP-712 re-encryption request
);
\`\`\`
`;

const MIGRATION = `
## Migrating from Standard ERC-20 to ERC-7984

### What changes in the contract

| ERC-20 | ERC-7984 |
|---|---|
| \`mapping(address => uint256) _balances\` | \`mapping(address => euint64) _balances\` |
| \`transfer(to, amount)\` | \`transfer(to, einput enc, bytes proof)\` |
| \`approve(spender, amount)\` | \`approve(spender, einput enc, bytes proof)\` |
| \`balanceOf(addr)\` returns \`uint256\` | \`balanceOf(addr)\` returns \`euint64\` |
| Revert on insufficient balance | Silent: transfer 0 instead |
| Emit real amount in events | Emit \`type(uint256).max\` placeholder |
| \`if (amount > balance)\` | \`FHE.le(amount, balance)\` → \`ebool\` |

### Frontend migration

\`\`\`typescript
// ── BEFORE (ERC-20) ──────────────────────────────────────────────────────────
const balance = await token.balanceOf(userAddress);  // plaintext BigInt
console.log("Balance:", balance.toString());

// ── AFTER (ERC-7984) ──────────────────────────────────────────────────────────
import { createInstance } from "fhevmjs";

const fhevm = await createInstance({ network: window.ethereum });
const { publicKey, privateKey } = fhevm.generateKeypair();
const eip712 = fhevm.createEIP712(publicKey, tokenAddress);
const signature = await signer.signTypedData(eip712.domain, eip712.types, eip712.message);

const handle = await token.balanceOf(userAddress);   // euint64 handle
const balance = await fhevm.reencrypt(handle, privateKey, publicKey, signature, userAddress, tokenAddress);
console.log("Balance:", balance.toString());

// ── Transfer (ERC-20) ─────────────────────────────────────────────────────────
await token.transfer(recipientAddress, ethers.parseUnits("100", 6));

// ── Transfer (ERC-7984) ───────────────────────────────────────────────────────
const input = fhevm.createEncryptedInput(tokenAddress, senderAddress);
input.add64(100_000_000n);  // 100 tokens with 6 decimals
const { handles, inputProof } = await input.encrypt();

await token["transfer(address,bytes32,bytes)"](
    recipientAddress,
    handles[0],      // einput — the encrypted value handle
    inputProof       // ZK proof that the handle is valid
);
\`\`\`

### Hardhat config required changes

\`\`\`typescript
// Add to hardhat.config.ts:
import "@fhevm/hardhat-plugin";  // must be FIRST import

solidity: {
    version: "0.8.24",
    settings: { evmVersion: "cancun" }  // ← required for fhEVM opcodes
}

networks: {
    sepolia: {
        url: process.env.FHEVM_RPC_URL || "",
        accounts: [process.env.FHEVM_PRIVATE_KEY || ""],
        chainId: 11155111
    }
}
\`\`\`

### Installation

\`\`\`bash
npm install @fhevm/solidity @fhevm/hardhat-plugin fhevmjs
npm install --save-dev hardhat @nomicfoundation/hardhat-ethers ethers

# Optional: OZ base contracts (legacy TFHE.* API)
npm install fhevm-contracts @openzeppelin/contracts
\`\`\`
`;

export function explainErc7984(input: { topic: string }): string {
  const { topic } = input;

  const sections: Record<string, string> = {
    overview: OVERVIEW,
    interface: INTERFACE,
    "oz-contracts": OZ_CONTRACTS,
    "wrap-unwrap": WRAP_UNWRAP,
    events: EVENTS,
    testing: TESTING,
    migration: MIGRATION,
  };

  if (topic === "all") {
    return [
      "# ERC-7984 Confidential Fungible Token — Complete Reference",
      "",
      OVERVIEW,
      "---",
      INTERFACE,
      "---",
      OZ_CONTRACTS,
      "---",
      WRAP_UNWRAP,
      "---",
      EVENTS,
      "---",
      TESTING,
      "---",
      MIGRATION,
    ].join("\n");
  }

  const content = sections[topic];
  if (!content) {
    return `❌ Unknown topic: "${topic}". Available: overview | interface | oz-contracts | wrap-unwrap | events | testing | migration | all`;
  }
  return content;
}
