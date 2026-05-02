import { z } from "zod";

export const generateContractSchema = z.object({
  contractName: z.string().describe("Name of the contract to generate (PascalCase)"),
  pattern: z.enum([
    "token",
    "vault",
    "voting",
    "auction",
    "payroll",
    "lending",
    "identity",
    "game",
    "erc7984",
  ]).describe("Contract pattern to generate"),
  network: z.enum(["sepolia", "ethereum"]).default("sepolia"),
  features: z.array(z.enum([
    "access-control",
    "pausable",
    "upgradeable",
    "public-decryption",
    "multi-token",
  ])).default([]).describe("Additional features to include"),
});

export const generateTestSchema = z.object({
  contractName: z.string().describe("Contract name to generate tests for"),
  functions: z.array(z.object({
    name: z.string(),
    encrypted: z.boolean().default(true),
    params: z.array(z.object({
      name: z.string(),
      type: z.string(),
    })).default([]),
  })).describe("Functions to generate test cases for"),
  network: z.enum(["hardhat", "sepolia"]).default("hardhat"),
});

const CONFIG_IMPORT = (network: string) =>
  network === "sepolia"
    ? `import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";`
    : `import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";`;

const CONFIG_NAME = (network: string) =>
  network === "sepolia" ? "SepoliaFHEVMConfig" : "ZamaEthereumConfig";

const PATTERNS: Record<string, (name: string, network: string) => string> = {
  token: (name, network) => `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
${CONFIG_IMPORT(network)}

/// @title ${name}
/// @notice Confidential fungible token with encrypted balances and transfers
/// @dev Balances are stored as FHE ciphertext handles — only owners can decrypt
contract ${name} is ${CONFIG_NAME(network)} {
    string public name;
    string public symbol;
    uint8 public constant decimals = 6;

    mapping(address => euint64) private _balances;
    mapping(address => mapping(address => euint64)) private _allowances;

    event Transfer(address indexed from, address indexed to);
    event Approval(address indexed owner, address indexed spender);

    constructor(string memory _name, string memory _symbol, uint64 initialSupply) {
        name = _name;
        symbol = _symbol;
        _mint(msg.sender, initialSupply);
    }

    /// @notice Returns encrypted balance handle — use client-side re-encryption to read
    function balanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    /// @notice Transfer with fresh encrypted amount from user
    function transfer(address to, externalEuint64 encAmount, bytes calldata proof) external returns (bool) {
        euint64 amount = FHE.fromExternal(encAmount, proof);
        _transfer(msg.sender, to, amount);
        return true;
    }

    /// @notice Transfer using an existing encrypted handle
    function transferEncrypted(address to, euint64 amount) external returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    /// @notice Approve spender with encrypted allowance
    function approve(address spender, externalEuint64 encAmount, bytes calldata proof) external {
        euint64 amount = FHE.fromExternal(encAmount, proof);
        _allowances[msg.sender][spender] = amount;
        FHE.allowThis(_allowances[msg.sender][spender]);
        FHE.allow(_allowances[msg.sender][spender], spender);
        FHE.allow(_allowances[msg.sender][spender], msg.sender);
        emit Approval(msg.sender, spender);
    }

    /// @notice Returns encrypted allowance handle
    function allowance(address owner, address spender) external view returns (euint64) {
        return _allowances[owner][spender];
    }

    /// @notice Spend from allowance
    function transferFrom(address from, address to, euint64 amount) external returns (bool) {
        euint64 allowed = _allowances[from][msg.sender];
        ebool ok = FHE.ge(allowed, amount);
        _allowances[from][msg.sender] = FHE.select(ok, FHE.sub(allowed, amount), allowed);
        FHE.allowThis(_allowances[from][msg.sender]);
        FHE.allow(_allowances[from][msg.sender], msg.sender);
        euint64 actual = FHE.select(ok, amount, FHE.asEuint64(0));
        _transfer(from, to, actual);
        return true;
    }

    function _transfer(address from, address to, euint64 amount) internal {
        _ensureInit(from);
        _ensureInit(to);
        ebool ok = FHE.ge(_balances[from], amount);
        _balances[from] = FHE.select(ok, FHE.sub(_balances[from], amount), _balances[from]);
        _balances[to]   = FHE.select(ok, FHE.add(_balances[to],   amount), _balances[to]);
        FHE.allowThis(_balances[from]); FHE.allow(_balances[from], from);
        FHE.allowThis(_balances[to]);   FHE.allow(_balances[to],   to);
        emit Transfer(from, to);
    }

    function _mint(address to, uint64 amount) internal {
        _ensureInit(to);
        _balances[to] = FHE.add(_balances[to], FHE.asEuint64(amount));
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);
    }

    function _ensureInit(address user) internal {
        if (euint64.unwrap(_balances[user]) == 0) {
            _balances[user] = FHE.asEuint64(0);
            FHE.allowThis(_balances[user]);
            FHE.allow(_balances[user], user);
        }
    }
}`,

  vault: (name, network) => `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
${CONFIG_IMPORT(network)}

/// @title ${name}
/// @notice Confidential vault — deposits and balances are fully encrypted
contract ${name} is ${CONFIG_NAME(network)} {
    address public owner;
    mapping(address => euint64) private _deposits;
    uint256 public totalUsers;

    event Deposited(address indexed user);
    event Withdrawn(address indexed user);

    modifier onlyOwner() { require(msg.sender == owner, "Not owner"); _; }

    constructor() { owner = msg.sender; }

    /// @notice Deposit an encrypted amount into the vault
    function deposit(externalEuint64 encAmount, bytes calldata proof) external {
        euint64 amount = FHE.fromExternal(encAmount, proof);
        if (euint64.unwrap(_deposits[msg.sender]) == 0) { totalUsers++; }
        _deposits[msg.sender] = FHE.add(_deposits[msg.sender], amount);
        FHE.allowThis(_deposits[msg.sender]);
        FHE.allow(_deposits[msg.sender], msg.sender);
        FHE.allow(_deposits[msg.sender], owner);
        emit Deposited(msg.sender);
    }

    /// @notice Withdraw — encrypted amount, private balance remains private
    function withdraw(externalEuint64 encAmount, bytes calldata proof) external {
        require(euint64.unwrap(_deposits[msg.sender]) != 0, "No deposit");
        euint64 amount = FHE.fromExternal(encAmount, proof);
        ebool ok = FHE.ge(_deposits[msg.sender], amount);
        _deposits[msg.sender] = FHE.select(ok, FHE.sub(_deposits[msg.sender], amount), _deposits[msg.sender]);
        FHE.allowThis(_deposits[msg.sender]);
        FHE.allow(_deposits[msg.sender], msg.sender);
        FHE.allow(_deposits[msg.sender], owner);
        emit Withdrawn(msg.sender);
    }

    /// @notice Get encrypted deposit handle for a user
    function balanceOf(address user) external view returns (euint64) {
        require(msg.sender == user || msg.sender == owner, "Unauthorized");
        return _deposits[user];
    }
}`,

  voting: (name, network) => `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
${CONFIG_IMPORT(network)}

/// @title ${name}
/// @notice Sealed-ballot voting — individual votes stay encrypted until reveal
contract ${name} is ${CONFIG_NAME(network)} {
    address public admin;
    string public proposal;
    uint256 public endTime;
    bool public revealed;

    euint64 private _votesFor;
    euint64 private _votesAgainst;
    mapping(address => bool) public hasVoted;

    uint64 public revealedFor;
    uint64 public revealedAgainst;
    uint256 public pendingDecryptionId;

    event VoteCast(address indexed voter);
    event ResultsRevealed(uint64 votesFor, uint64 votesAgainst);

    constructor(string memory _proposal, uint256 durationSeconds) {
        admin = msg.sender;
        proposal = _proposal;
        endTime = block.timestamp + durationSeconds;
        _votesFor = FHE.asEuint64(0); FHE.allowThis(_votesFor);
        _votesAgainst = FHE.asEuint64(0); FHE.allowThis(_votesAgainst);
    }

    /// @notice Cast encrypted vote — 1 = for, 0 = against
    function castVote(externalEuint64 encVote, bytes calldata proof) external {
        require(block.timestamp < endTime, "Voting closed");
        require(!hasVoted[msg.sender], "Already voted");
        euint64 vote = FHE.fromExternal(encVote, proof);
        ebool isFor = FHE.eq(vote, FHE.asEuint64(1));
        _votesFor     = FHE.add(_votesFor,     FHE.select(isFor, FHE.asEuint64(1), FHE.asEuint64(0)));
        _votesAgainst = FHE.add(_votesAgainst, FHE.select(isFor, FHE.asEuint64(0), FHE.asEuint64(1)));
        FHE.allowThis(_votesFor); FHE.allowThis(_votesAgainst);
        hasVoted[msg.sender] = true;
        emit VoteCast(msg.sender);
    }

    /// @notice Request public decryption of results
    function requestReveal() external {
        require(msg.sender == admin, "Not admin");
        require(block.timestamp >= endTime, "Still voting");
        require(!revealed, "Already revealed");
        bytes32[] memory handles = new bytes32[](2);
        handles[0] = euint64.unwrap(_votesFor);
        handles[1] = euint64.unwrap(_votesAgainst);
        pendingDecryptionId = FHE.requestDecryption(handles, this.fulfillReveal.selector);
    }

    function fulfillReveal(uint256 reqId, bytes memory cleartexts, bytes memory proof) public returns (bool) {
        require(reqId == pendingDecryptionId, "Unknown request");
        FHE.checkSignatures(reqId, cleartexts, proof);
        (revealedFor, revealedAgainst) = abi.decode(cleartexts, (uint64, uint64));
        revealed = true;
        emit ResultsRevealed(revealedFor, revealedAgainst);
        return true;
    }
}`,

  payroll: (name, network) => `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
${CONFIG_IMPORT(network)}

/// @title ${name}
/// @notice Confidential on-chain payroll — salaries stay encrypted, payments are private
contract ${name} is ${CONFIG_NAME(network)} {
    address public employer;
    mapping(address => euint64) private _salaries;
    mapping(address => uint256) public lastPayment;
    uint256 public constant PAYMENT_INTERVAL = 30 days;

    event EmployeeAdded(address indexed employee);
    event PaymentSent(address indexed employee);

    modifier onlyEmployer() { require(msg.sender == employer, "Not employer"); _; }

    constructor() { employer = msg.sender; }

    /// @notice Set employee salary (encrypted, only employer can set)
    function setSalary(address employee, externalEuint64 encSalary, bytes calldata proof) external onlyEmployer {
        euint64 salary = FHE.fromExternal(encSalary, proof);
        _salaries[employee] = salary;
        FHE.allowThis(_salaries[employee]);
        FHE.allow(_salaries[employee], employee);
        FHE.allow(_salaries[employee], employer);
        emit EmployeeAdded(employee);
    }

    /// @notice Get salary handle — only employee or employer can read
    function getSalary(address employee) external view returns (euint64) {
        require(msg.sender == employee || msg.sender == employer, "Unauthorized");
        return _salaries[employee];
    }

    /// @notice Trigger payment for employee (off-chain token transfer integration point)
    function processPayment(address employee) external onlyEmployer {
        require(block.timestamp >= lastPayment[employee] + PAYMENT_INTERVAL, "Too soon");
        require(euint64.unwrap(_salaries[employee]) != 0, "Employee not registered");
        lastPayment[employee] = block.timestamp;
        emit PaymentSent(employee);
        // Integration: call confidential token transfer here
    }
}`,

  lending: (name, network) => `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
${CONFIG_IMPORT(network)}

/// @title ${name}
/// @notice Confidential lending — loan amounts and credit scores stay private
contract ${name} is ${CONFIG_NAME(network)} {
    address public admin;

    mapping(address => euint64) private _collateral;
    mapping(address => euint64) private _borrowed;
    mapping(address => euint64) private _creditScore;

    event CollateralDeposited(address indexed borrower);
    event LoanIssued(address indexed borrower);
    event LoanRepaid(address indexed borrower);

    constructor() { admin = msg.sender; }

    /// @notice Deposit collateral (encrypted amount)
    function depositCollateral(externalEuint64 encAmount, bytes calldata proof) external {
        euint64 amount = FHE.fromExternal(encAmount, proof);
        if (euint64.unwrap(_collateral[msg.sender]) == 0) {
            _collateral[msg.sender] = FHE.asEuint64(0);
        }
        _collateral[msg.sender] = FHE.add(_collateral[msg.sender], amount);
        FHE.allowThis(_collateral[msg.sender]);
        FHE.allow(_collateral[msg.sender], msg.sender);
        FHE.allow(_collateral[msg.sender], admin);
        emit CollateralDeposited(msg.sender);
    }

    /// @notice Borrow — encrypted amount, checked against collateral privately
    function borrow(externalEuint64 encAmount, bytes calldata proof) external {
        euint64 amount = FHE.fromExternal(encAmount, proof);
        // Ensure borrowed <= 80% of collateral (simplified: 4/5 ratio)
        euint64 maxBorrow = FHE.div(_collateral[msg.sender], 5);
        maxBorrow = FHE.mul(maxBorrow, FHE.asEuint64(4));  // Note: mul by plaintext only in production
        ebool ok = FHE.le(FHE.add(_borrowed[msg.sender], amount), maxBorrow);
        if (euint64.unwrap(_borrowed[msg.sender]) == 0) {
            _borrowed[msg.sender] = FHE.asEuint64(0);
        }
        _borrowed[msg.sender] = FHE.select(ok, FHE.add(_borrowed[msg.sender], amount), _borrowed[msg.sender]);
        FHE.allowThis(_borrowed[msg.sender]);
        FHE.allow(_borrowed[msg.sender], msg.sender);
        FHE.allow(_borrowed[msg.sender], admin);
        emit LoanIssued(msg.sender);
    }

    /// @notice Get encrypted collateral / borrowed handles
    function getCollateral(address borrower) external view returns (euint64) {
        require(msg.sender == borrower || msg.sender == admin, "Unauthorized");
        return _collateral[borrower];
    }

    function getBorrowed(address borrower) external view returns (euint64) {
        require(msg.sender == borrower || msg.sender == admin, "Unauthorized");
        return _borrowed[borrower];
    }
}`,

  identity: (name, network) => `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64, eaddress, externalEaddress } from "@fhevm/solidity/lib/FHE.sol";
${CONFIG_IMPORT(network)}

/// @title ${name}
/// @notice Confidential identity — age/credit score verified without revealing values
contract ${name} is ${CONFIG_NAME(network)} {
    address public issuer;

    mapping(address => euint64) private _age;
    mapping(address => euint64) private _creditScore;
    mapping(address => bool) public registered;

    event IdentityRegistered(address indexed user);
    event AgeVerified(address indexed user, bool eligible);

    constructor() { issuer = msg.sender; }

    /// @notice Issuer registers encrypted identity attributes
    function registerIdentity(
        address user,
        externalEuint64 encAge,
        externalEuint64 encCreditScore,
        bytes calldata proof
    ) external {
        require(msg.sender == issuer, "Not issuer");
        _age[user]         = FHE.fromExternal(encAge, proof);
        _creditScore[user] = FHE.fromExternal(encCreditScore, proof);
        FHE.allowThis(_age[user]);         FHE.allow(_age[user], user);
        FHE.allowThis(_creditScore[user]); FHE.allow(_creditScore[user], user);
        registered[user] = true;
        emit IdentityRegistered(user);
    }

    /// @notice Verify user is 18+ without revealing actual age
    function verifyAdult(address user) external view returns (ebool) {
        require(registered[user], "Not registered");
        return FHE.ge(_age[user], FHE.asEuint64(18));
    }

    /// @notice Verify credit score meets threshold without revealing score
    function meetsCreditThreshold(address user, uint64 threshold) external view returns (ebool) {
        require(registered[user], "Not registered");
        return FHE.ge(_creditScore[user], FHE.asEuint64(threshold));
    }

    /// @notice Get encrypted age handle (user only)
    function getAge(address user) external view returns (euint64) {
        require(msg.sender == user || msg.sender == issuer, "Unauthorized");
        return _age[user];
    }
}`,

  auction: (name, network) => `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
${CONFIG_IMPORT(network)}

/// @title ${name}
/// @notice Sealed-bid auction — all bids are encrypted, winner revealed at end
contract ${name} is ${CONFIG_NAME(network)} {
    address public beneficiary;
    uint256 public endTime;
    bool public ended;

    euint64 private _highestBid;
    mapping(address => euint64) private _bids;
    mapping(address => uint256) public ethDeposits;

    uint64 public revealedHighestBid;
    uint256 public pendingDecryptionId;

    event BidPlaced(address indexed bidder);
    event AuctionEnded(uint64 revealedBid);

    constructor(uint256 durationSeconds) {
        beneficiary = msg.sender;
        endTime = block.timestamp + durationSeconds;
        _highestBid = FHE.asEuint64(0);
        FHE.allowThis(_highestBid);
    }

    /// @notice Place a sealed bid
    function placeBid(externalEuint64 encBid, bytes calldata proof) external payable {
        require(block.timestamp < endTime, "Auction ended");
        euint64 bid = FHE.fromExternal(encBid, proof);

        // Update highest bid if this one is higher
        ebool isHigher = FHE.gt(bid, _highestBid);
        _highestBid = FHE.select(isHigher, bid, _highestBid);
        FHE.allowThis(_highestBid);

        // Store individual bid for potential refund logic
        _bids[msg.sender] = bid;
        FHE.allowThis(_bids[msg.sender]);
        FHE.allow(_bids[msg.sender], msg.sender);

        ethDeposits[msg.sender] += msg.value;
        emit BidPlaced(msg.sender);
    }

    /// @notice End auction and request decryption of winner
    function endAuction() external {
        require(block.timestamp >= endTime, "Auction still active");
        require(!ended, "Already ended");
        ended = true;
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = euint64.unwrap(_highestBid);
        pendingDecryptionId = FHE.requestDecryption(handles, this.fulfillEnd.selector);
    }

    function fulfillEnd(uint256 reqId, bytes memory cleartexts, bytes memory proof) public returns (bool) {
        require(reqId == pendingDecryptionId, "Unknown request");
        FHE.checkSignatures(reqId, cleartexts, proof);
        revealedHighestBid = abi.decode(cleartexts, (uint64));
        emit AuctionEnded(revealedHighestBid);
        return true;
    }
}`,

  game: (name, network) => `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, euint8, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
${CONFIG_IMPORT(network)}

/// @title ${name}
/// @notice Confidential on-chain game with hidden state using FHE
contract ${name} is ${CONFIG_NAME(network)} {
    struct Game {
        address player;
        euint64 secret;      // hidden value / hand / position
        euint64 stake;       // encrypted stake amount
        bool active;
        uint256 startTime;
    }

    mapping(uint256 => Game) public games;
    mapping(address => uint256) public activeGame;
    uint256 public gameCount;

    uint64 public constant TIMEOUT = 1 hours;

    event GameCreated(uint256 indexed gameId, address indexed player);
    event GameResolved(uint256 indexed gameId);

    /// @notice Start a game with an encrypted secret (e.g. chosen number)
    function createGame(externalEuint64 encSecret, externalEuint64 encStake, bytes calldata proof) external {
        euint64 secret = FHE.fromExternal(encSecret, proof);
        euint64 stake  = FHE.fromExternal(encStake,  proof);

        uint256 gameId = ++gameCount;
        games[gameId] = Game({
            player: msg.sender,
            secret: secret,
            stake: stake,
            active: true,
            startTime: block.timestamp,
        });

        FHE.allowThis(games[gameId].secret);
        FHE.allowThis(games[gameId].stake);
        FHE.allow(games[gameId].secret, msg.sender);

        activeGame[msg.sender] = gameId;
        emit GameCreated(gameId, msg.sender);
    }

    /// @notice Compare player secret with a guess (encrypted comparison)
    function checkGuess(uint256 gameId, externalEuint64 encGuess, bytes calldata proof) external view returns (ebool) {
        Game storage g = games[gameId];
        require(g.active, "Game not active");
        euint64 guess = FHE.fromExternal(encGuess, proof);
        return FHE.eq(g.secret, guess);
    }

    /// @notice Get encrypted secret handle (player only)
    function getSecret(uint256 gameId) external view returns (euint64) {
        require(games[gameId].player == msg.sender, "Not your game");
        return games[gameId].secret;
    }
}`,

  erc7984: (name, network) => `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
${CONFIG_IMPORT(network)}

/// @title ${name} — ERC-7984 Confidential Fungible Token
/// @notice Implements the Confidential Fungible Token standard (ERC-7984) using Zama fhEVM.
/// @dev   Balances and allowances are FHE-encrypted euint64 ciphertexts.
///        Only the account holder can decrypt their balance via client-side re-encryption.
///        Transfer/Approval events emit a uint256 PLACEHOLDER (never the real amount).
///        Total supply is public; individual balances are private.
///        This is a standalone implementation using @fhevm/solidity (FHE.* API).
///        For the Zama OZ base contracts see: npm install fhevm-contracts
contract ${name} is ${CONFIG_NAME(network)} {
    // ── ERC-7984 spec: events must NOT leak amounts ─────────────────────────
    uint256 private constant _PLACEHOLDER = type(uint256).max;

    string  public name;
    string  public symbol;
    uint8   public constant decimals = 6;
    uint64  public totalSupply;
    address public owner;

    /// @notice Encrypted balances — only the account holder can decrypt via re-encryption
    mapping(address => euint64) private _balances;

    /// @notice Encrypted allowances — only owner & spender can decrypt
    mapping(address => mapping(address => euint64)) private _allowances;

    /// @dev Per ERC-7984: amount is replaced with placeholder to preserve privacy
    event Transfer(address indexed from, address indexed to, uint256 placeholder);
    event Approval(address indexed owner, address indexed spender, uint256 placeholder);
    event Mint(address indexed to, uint64 amount);  // mint amount IS public (total supply is public)

    error Unauthorized();

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    constructor(string memory _name, string memory _symbol) {
        name  = _name;
        symbol = _symbol;
        owner  = msg.sender;
    }

    // ── Mint ─────────────────────────────────────────────────────────────────

    /// @notice Mint plaintext amount to address (owner only)
    /// @dev    Total supply is public; individual balances remain private
    function mint(address to, uint64 amount) external onlyOwner {
        _mint(to, amount);
    }

    // ── Transfer ─────────────────────────────────────────────────────────────

    /// @notice Transfer via encrypted input + ZK proof (standard user path from frontend)
    function transfer(address to, externalEuint64 encAmount, bytes calldata proof) external returns (bool) {
        euint64 amount = FHE.fromExternal(encAmount, proof);
        _transfer(msg.sender, to, amount);
        return true;
    }

    /// @notice Transfer via already-allowed handle (contract-to-contract)
    function transfer(address to, euint64 amount) external returns (bool) {
        require(FHE.isAllowed(amount, msg.sender), "ERC7984: handle not allowed");
        _transfer(msg.sender, to, amount);
        return true;
    }

    // ── Approve ──────────────────────────────────────────────────────────────

    /// @notice Approve via encrypted input + ZK proof
    function approve(address spender, externalEuint64 encAmount, bytes calldata proof) external returns (bool) {
        euint64 amount = FHE.fromExternal(encAmount, proof);
        _approve(msg.sender, spender, amount);
        return true;
    }

    /// @notice Approve via already-allowed handle (contract-to-contract)
    function approve(address spender, euint64 amount) external returns (bool) {
        require(FHE.isAllowed(amount, msg.sender), "ERC7984: handle not allowed");
        _approve(msg.sender, spender, amount);
        return true;
    }

    // ── TransferFrom ─────────────────────────────────────────────────────────

    /// @notice Transfer from \`from\` using msg.sender's allowance (input + proof path)
    function transferFrom(
        address from,
        address to,
        externalEuint64 encAmount,
        bytes calldata proof
    ) external returns (bool) {
        euint64 amount = FHE.fromExternal(encAmount, proof);
        _spendAllowance(from, msg.sender, amount);
        _transfer(from, to, amount);
        return true;
    }

    /// @notice Transfer from \`from\` using msg.sender's allowance (handle path)
    function transferFrom(address from, address to, euint64 amount) external returns (bool) {
        require(FHE.isAllowed(amount, msg.sender), "ERC7984: handle not allowed");
        _spendAllowance(from, msg.sender, amount);
        _transfer(from, to, amount);
        return true;
    }

    // ── View ─────────────────────────────────────────────────────────────────

    /// @notice Returns encrypted balance handle — use re-encryption on the frontend to read
    /// @dev    The caller is allowed to use this handle only if FHE.allow was called for them
    function balanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    /// @notice Returns encrypted allowance handle
    function allowance(address _owner, address spender) external view returns (euint64) {
        return _allowances[_owner][spender];
    }

    // ── Internal ─────────────────────────────────────────────────────────────

    function _mint(address to, uint64 amount) internal {
        euint64 encAmount = FHE.asEuint64(amount);
        _balances[to] = FHE.add(_balances[to], encAmount);
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);
        totalSupply += amount;
        emit Mint(to, amount);
    }

    function _transfer(address from, address to, euint64 amount) internal {
        // Silent cap: if sender lacks funds, transfer 0 — no revert, no information leak
        ebool   hasFunds   = FHE.le(amount, _balances[from]);
        euint64 safeAmount = FHE.select(hasFunds, amount, FHE.asEuint64(0));

        _balances[from] = FHE.sub(_balances[from], safeAmount);
        FHE.allowThis(_balances[from]);
        FHE.allow(_balances[from], from);

        _balances[to] = FHE.add(_balances[to], safeAmount);
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);

        emit Transfer(from, to, _PLACEHOLDER);
    }

    function _approve(address _owner, address spender, euint64 amount) internal {
        _allowances[_owner][spender] = amount;
        FHE.allowThis(_allowances[_owner][spender]);
        FHE.allow(_allowances[_owner][spender], _owner);
        FHE.allow(_allowances[_owner][spender], spender);
        emit Approval(_owner, spender, _PLACEHOLDER);
    }

    function _spendAllowance(address _owner, address spender, euint64 amount) internal {
        euint64 current  = _allowances[_owner][spender];
        // Silent cap: if allowance insufficient, new allowance becomes 0 (no revert, no leak)
        ebool   ok       = FHE.le(amount, current);
        euint64 newAllow = FHE.select(ok, FHE.sub(current, amount), FHE.asEuint64(0));
        _allowances[_owner][spender] = newAllow;
        FHE.allowThis(_allowances[_owner][spender]);
        FHE.allow(_allowances[_owner][spender], _owner);
        FHE.allow(_allowances[_owner][spender], spender);
    }
}`,
};

export async function generateContract(input: z.infer<typeof generateContractSchema>): Promise<string> {
  const { contractName, pattern, network } = input;

  const generator = PATTERNS[pattern];
  if (!generator) {
    return `❌ Unknown pattern: ${pattern}. Available: ${Object.keys(PATTERNS).join(", ")}`;
  }

  const source = generator(contractName, network);

  return [
    `## Generated Contract: \`${contractName}.sol\``,
    "",
    `**Pattern:** ${pattern}  `,
    `**Network Config:** ${network === "sepolia" ? "SepoliaFHEVMConfig" : "ZamaEthereumConfig"}`,
    "",
    "### Contract Source",
    "",
    "```solidity",
    source,
    "```",
    "",
    "### Save to file",
    "```bash",
    `# Save to your contracts directory:`,
    `cat > contracts/${contractName}.sol << 'EOF'`,
    source,
    "EOF",
    "```",
    "",
    "### Next Steps",
    "1. Review and customize the generated contract",
    "2. Run `compile_solidity` to verify it compiles",
    "3. Run `verify_fhevm_contract` for static analysis",
    "4. Run `generate_test` to scaffold tests",
    "5. Run `run_hardhat_tests` to validate",
  ].join("\n");
}

export async function generateTest(input: z.infer<typeof generateTestSchema>): Promise<string> {
  const { contractName, functions, network } = input;

  const testCases = functions.map(({ name, encrypted, params }) => {
    if (!encrypted) {
      return `
  it("should call ${name}", async function () {
    const [owner] = await hre.ethers.getSigners();
    const contract = await hre.ethers.deployContract("${contractName}");
    await contract.waitForDeployment();
    const tx = await contract.${name}(${params.map(p => `/* ${p.name}: ${p.type} */`).join(", ")});
    await tx.wait();
    // Add assertions here
  });`;
    }

    return `
  it("should execute ${name} with encrypted inputs", async function () {
    const [owner] = await hre.ethers.getSigners();
    const contract = await hre.ethers.deployContract("${contractName}");
    await contract.waitForDeployment();
    const contractAddress = await contract.getAddress();

    // Create encrypted input
    const input = hre.fhevm.createEncryptedInput(contractAddress, owner.address);
    input.add64(100n); // example: 100 as euint64
    const { handles, inputProof } = await input.encrypt();

    // Call ${name}
    const tx = await contract.${name}(
      handles[0],  // externalEuint64
      inputProof,  // bytes proof
      ${params.filter(p => !p.name.includes("enc") && !p.name.includes("proof")).map(p => `/* ${p.name}: ${p.type} */`).join(", ")}
    );
    await tx.wait();

    // Read encrypted result and decrypt
    // const resultHandle = await contract.getResult(owner.address);
    // const result = await hre.fhevm.userDecryptEuint(FhevmType.euint64, resultHandle, contractAddress, owner);
    // expect(result).to.equal(100n);
  });`;
  });

  const source = `import { expect } from "chai";
import hre from "hardhat";

describe("${contractName}", function () {
  async function deployFixture() {
    const [owner, alice, bob] = await hre.ethers.getSigners();
    const Contract = await hre.ethers.getContractFactory("${contractName}");
    const contract = await Contract.deploy();
    await contract.waitForDeployment();
    const contractAddress = await contract.getAddress();
    return { contract, owner, alice, bob, contractAddress };
  }
${testCases.join("\n")}
});
`;

  return [
    `## Generated Tests: \`${contractName}.test.ts\``,
    "",
    `**Network:** ${network} (mock mode)`,
    "",
    "```typescript",
    source,
    "```",
    "",
    "### Key Testing APIs",
    "",
    "```typescript",
    "// Encrypt a value for a specific contract + user",
    "const input = hre.fhevm.createEncryptedInput(contractAddress, userAddress);",
    "input.add64(amount);   // euint64",
    "input.add32(amount);   // euint32",
    "input.addBool(true);   // ebool",
    "const { handles, inputProof } = await input.encrypt();",
    "",
    "// Import FhevmType (needed for typed decrypt calls)",
    "import { FhevmType } from '@fhevm/hardhat-plugin';",
    "",
    "// Decrypt a user's encrypted value (requires ACL allow + user signature)",
    "const value = await hre.fhevm.userDecryptEuint(FhevmType.euint64, handle, contractAddress, signer);",
    "const value32 = await hre.fhevm.userDecryptEuint(FhevmType.euint32, handle, contractAddress, signer);",
    "const flag = await hre.fhevm.userDecryptEbool(handle, contractAddress, signer);",
    "",
    "// In mock/local tests (no user signature needed):",
    "const val = await hre.fhevm.decryptEuint(FhevmType.euint64, handle);",
    "const bool = await hre.fhevm.decryptEbool(handle);",
    "```",
  ].join("\n");
}
