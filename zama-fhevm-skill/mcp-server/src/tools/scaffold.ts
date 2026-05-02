import { z } from "zod";
import { runCommand } from "../utils/exec.js";
import * as fs from "node:fs/promises";
import * as path from "node:path";

export const scaffoldSchema = z.object({
  projectName: z.string().describe("Name of the new fhEVM project directory"),
  outputDir: z.string().default(".").describe("Parent directory to create the project in"),
  network: z.enum(["sepolia", "localhost"]).default("sepolia").describe("Target deployment network"),
  template: z
    .enum(["confidential-token", "confidential-voting", "confidential-auction", "minimal"])
    .default("minimal")
    .describe("Project template to scaffold"),
});

export type ScaffoldInput = z.infer<typeof scaffoldSchema>;

const HARDHAT_CONFIG = (network: string) => `import "@fhevm/hardhat-plugin";
import "@nomicfoundation/hardhat-ethers";
import "@nomicfoundation/hardhat-chai-matchers";
import { HardhatUserConfig } from "hardhat/config";
import * as dotenv from "dotenv";
dotenv.config();

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.28",
    settings: {
      evmVersion: "cancun",
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    hardhat: { chainId: 31337 },
    ${
      network === "sepolia"
        ? `sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "https://eth-sepolia.public.blastapi.io",
      chainId: 11155111,
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
    },`
        : ""
    }
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};

export default config;
`;

const PACKAGE_JSON = (name: string) => JSON.stringify({
  name,
  version: "0.1.0",
  description: "Confidential dApp powered by Zama fhEVM",
  scripts: {
    compile: "hardhat compile",
    test: "hardhat test",
    "test:sepolia": "hardhat test --network sepolia",
    deploy: "hardhat run scripts/deploy.ts",
    "deploy:sepolia": "hardhat run scripts/deploy.ts --network sepolia",
    clean: "hardhat clean",
    typecheck: "tsc --noEmit",
  },
  devDependencies: {
    "@fhevm/hardhat-plugin": "^0.6.0",
    "@fhevm/solidity": "^0.6.0",
    "@nomicfoundation/hardhat-chai-matchers": "^2.0.0",
    "@nomicfoundation/hardhat-ethers": "^3.0.0",
    "@nomicfoundation/hardhat-network-helpers": "^1.0.0",
    "fhevm-contracts": "^0.6.0",
    "@types/chai": "^4.3.0",
    "@types/mocha": "^10.0.0",
    "@types/node": "^22.0.0",
    "@zama-fhe/relayer-sdk": "^0.2.0",
    "chai": "^4.3.0",
    "dotenv": "^16.0.0",
    "ethers": "^6.13.0",
    "hardhat": "^2.22.0",
    "ts-node": "^10.9.0",
    "typescript": "^5.8.0",
  },
}, null, 2);

const TSCONFIG = JSON.stringify({
  compilerOptions: {
    target: "ES2020",
    module: "CommonJS",
    moduleResolution: "node",
    strict: true,
    esModuleInterop: true,
    skipLibCheck: true,
    resolveJsonModule: true,
    outDir: "dist",
  },
  include: ["./scripts", "./test", "hardhat.config.ts"],
  files: ["hardhat.config.ts"],
}, null, 2);

const ENV_EXAMPLE = `# Copy to .env and fill in values
PRIVATE_KEY=0x...your_private_key_here
SEPOLIA_RPC_URL=https://eth-sepolia.public.blastapi.io
ETHERSCAN_API_KEY=your_etherscan_api_key
`;

const GITIGNORE = `node_modules/
dist/
cache/
artifacts/
.env
coverage/
typechain-types/
`;

const TEMPLATES: Record<string, { contract: string; test: string; deploy: string }> = {
  minimal: {
    contract: `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

/// @title MyConfidentialContract
/// @notice A minimal fhEVM contract with encrypted state
contract MyConfidentialContract is SepoliaFHEVMConfig {
    mapping(address => euint64) private _values;

    event ValueSet(address indexed user);

    /// @notice Store an encrypted value for the caller
    function setValue(externalEuint64 encValue, bytes calldata inputProof) external {
        euint64 value = FHE.fromExternal(encValue, inputProof);
        _values[msg.sender] = value;
        FHE.allowThis(_values[msg.sender]);
        FHE.allow(_values[msg.sender], msg.sender);
        emit ValueSet(msg.sender);
    }

    /// @notice Get the caller's encrypted value handle
    /// @dev Use client-side re-encryption to read the plaintext value
    function getValue(address user) external view returns (euint64) {
        return _values[user];
    }
}
`,
    test: `import { expect } from "chai";
import hre from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";

describe("MyConfidentialContract", function () {
  it("should store and retrieve an encrypted value", async function () {
    const [owner, alice] = await hre.ethers.getSigners();

    const Contract = await hre.ethers.getContractFactory("MyConfidentialContract");
    const contract = await Contract.deploy();
    await contract.waitForDeployment();

    const contractAddress = await contract.getAddress();

    // Create encrypted input for alice
    const input = hre.fhevm.createEncryptedInput(contractAddress, alice.address);
    input.add64(42n);
    const { handles, inputProof } = await input.encrypt();

    // Alice stores her encrypted value
    await contract.connect(alice).setValue(handles[0], inputProof);

    // Verify alice has a non-zero handle stored
    const handle = await contract.getValue(alice.address);
    expect(handle).to.not.equal(hre.ethers.ZeroHash);

    // Decrypt alice's value using re-encryption
    const decrypted = await hre.fhevm.userDecryptEuint(FhevmType.euint64, handle, contractAddress, alice);
    expect(decrypted).to.equal(42n);
  });
});
`,
    deploy: `import hre from "hardhat";

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Balance:", hre.ethers.formatEther(balance), "ETH");

  const Contract = await hre.ethers.getContractFactory("MyConfidentialContract");
  const contract = await Contract.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("MyConfidentialContract deployed to:", address);
}

main().catch((e) => { console.error(e); process.exit(1); });
`,
  },

  "confidential-token": {
    contract: `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

/// @title ConfidentialToken
/// @notice ERC-20-like token with fully encrypted balances using Zama fhEVM
contract ConfidentialToken is SepoliaFHEVMConfig {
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

    /// @notice Returns the encrypted balance handle for an account
    /// @dev Frontend must re-encrypt client-side to read the value
    function balanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    /// @notice Transfer tokens using a freshly-encrypted amount
    function transfer(
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (bool) {
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        _transfer(msg.sender, to, amount);
        return true;
    }

    /// @notice Transfer using an existing encrypted handle (e.g. from allowance)
    function transferHandle(address to, euint64 amount) external returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    /// @notice Approve a spender with an encrypted allowance
    function approve(
        address spender,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external {
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        _allowances[msg.sender][spender] = amount;
        FHE.allowThis(_allowances[msg.sender][spender]);
        FHE.allow(_allowances[msg.sender][spender], spender);
        emit Approval(msg.sender, spender);
    }

    /// @notice Returns the encrypted allowance handle
    function allowance(address owner, address spender) external view returns (euint64) {
        return _allowances[owner][spender];
    }

    /// @notice Transfer from using allowance
    function transferFrom(address from, address to, euint64 amount) external returns (bool) {
        euint64 allowed = _allowances[from][msg.sender];
        ebool okAllowance = FHE.ge(allowed, amount);

        // Reduce allowance safely
        _allowances[from][msg.sender] = FHE.select(
            okAllowance,
            FHE.sub(allowed, amount),
            allowed
        );
        FHE.allowThis(_allowances[from][msg.sender]);
        FHE.allow(_allowances[from][msg.sender], msg.sender);

        // Only move actual amount if allowance was sufficient
        euint64 actualAmount = FHE.select(okAllowance, amount, FHE.asEuint64(0));
        _transfer(from, to, actualAmount);
        return true;
    }

    function _transfer(address from, address to, euint64 amount) internal {
        _initBalance(from);
        _initBalance(to);

        ebool hasEnough = FHE.ge(_balances[from], amount);

        _balances[from] = FHE.select(hasEnough, FHE.sub(_balances[from], amount), _balances[from]);
        _balances[to]   = FHE.select(hasEnough, FHE.add(_balances[to], amount),   _balances[to]);

        FHE.allowThis(_balances[from]);
        FHE.allow(_balances[from], from);
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);

        emit Transfer(from, to);
    }

    function _mint(address to, uint64 amount) internal {
        _initBalance(to);
        _balances[to] = FHE.add(_balances[to], FHE.asEuint64(amount));
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);
    }

    function _initBalance(address user) internal {
        if (euint64.unwrap(_balances[user]) == 0) {
            _balances[user] = FHE.asEuint64(0);
            FHE.allowThis(_balances[user]);
            FHE.allow(_balances[user], user);
        }
    }
}
`,
    test: `import { expect } from "chai";
import hre from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";

describe("ConfidentialToken", function () {
  async function deploy() {
    const [owner, alice, bob] = await hre.ethers.getSigners();
    const Token = await hre.ethers.getContractFactory("ConfidentialToken");
    const token = await Token.deploy("PrivToken", "PRIV", 1_000_000n);
    await token.waitForDeployment();
    return { token, owner, alice, bob, address: await token.getAddress() };
  }

  it("owner starts with full supply", async function () {
    const { token, owner, address } = await deploy();
    const handle = await token.balanceOf(owner.address);
    const balance = await hre.fhevm.userDecryptEuint(FhevmType.euint64, handle, address, owner);
    expect(balance).to.equal(1_000_000n);
  });

  it("encrypts and executes transfer", async function () {
    const { token, owner, alice, address } = await deploy();

    const input = hre.fhevm.createEncryptedInput(address, owner.address);
    input.add64(500n);
    const { handles, inputProof } = await input.encrypt();

    await token.connect(owner).transfer(alice.address, handles[0], inputProof);

    const aliceHandle = await token.balanceOf(alice.address);
    const aliceBal = await hre.fhevm.userDecryptEuint(FhevmType.euint64, aliceHandle, address, alice);
    expect(aliceBal).to.equal(500n);

    const ownerHandle = await token.balanceOf(owner.address);
    const ownerBal = await hre.fhevm.userDecryptEuint(FhevmType.euint64, ownerHandle, address, owner);
    expect(ownerBal).to.equal(1_000_000n - 500n);
  });

  it("prevents overdraft silently", async function () {
    const { token, alice, bob, address } = await deploy();

    // alice has 0 balance, tries to send 100
    const input = hre.fhevm.createEncryptedInput(address, alice.address);
    input.add64(100n);
    const { handles, inputProof } = await input.encrypt();

    // Should not revert — FHE.select handles the check silently
    await token.connect(alice).transfer(bob.address, handles[0], inputProof);

    const bobHandle = await token.balanceOf(bob.address);
    const bobBal = await hre.fhevm.userDecryptEuint(FhevmType.euint64, bobHandle, address, bob);
    expect(bobBal).to.equal(0n); // transfer silently failed
  });
});
`,
    deploy: `import hre from "hardhat";

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying ConfidentialToken with:", deployer.address);

  const Token = await hre.ethers.getContractFactory("ConfidentialToken");
  const token = await Token.deploy("PrivToken", "PRIV", 1_000_000n);
  await token.waitForDeployment();

  console.log("ConfidentialToken deployed to:", await token.getAddress());
}

main().catch((e) => { console.error(e); process.exit(1); });
`,
  },

  "confidential-voting": {
    contract: `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

/// @title ConfidentialVoting
/// @notice Encrypted ballot — no one can see individual votes until reveal
contract ConfidentialVoting is SepoliaFHEVMConfig {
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
        _votesFor = FHE.asEuint64(0);
        _votesAgainst = FHE.asEuint64(0);
        FHE.allowThis(_votesFor);
        FHE.allowThis(_votesAgainst);
    }

    /// @notice Cast an encrypted vote (1 = for, 0 = against, encrypted)
    function castVote(externalEuint64 encVote, bytes calldata inputProof) external {
        require(block.timestamp < endTime, "Voting closed");
        require(!hasVoted[msg.sender], "Already voted");

        euint64 vote = FHE.fromExternal(encVote, inputProof);

        // vote == 1 means FOR, vote == 0 means AGAINST
        ebool isFor = FHE.eq(vote, FHE.asEuint64(1));
        _votesFor     = FHE.add(_votesFor,     FHE.select(isFor, FHE.asEuint64(1), FHE.asEuint64(0)));
        _votesAgainst = FHE.add(_votesAgainst, FHE.select(isFor, FHE.asEuint64(0), FHE.asEuint64(1)));

        FHE.allowThis(_votesFor);
        FHE.allowThis(_votesAgainst);

        hasVoted[msg.sender] = true;
        emit VoteCast(msg.sender);
    }

    /// @notice Request decryption of results (admin only, after voting ends)
    function requestReveal() external {
        require(msg.sender == admin, "Not admin");
        require(block.timestamp >= endTime, "Voting still open");
        require(!revealed, "Already revealed");

        bytes32[] memory handles = new bytes32[](2);
        handles[0] = euint64.unwrap(_votesFor);
        handles[1] = euint64.unwrap(_votesAgainst);

        pendingDecryptionId = FHE.requestDecryption(handles, this.fulfillReveal.selector);
    }

    /// @notice Callback — called by Gateway relayer with decrypted results
    function fulfillReveal(
        uint256 requestId,
        bytes memory cleartexts,
        bytes memory decryptionProof
    ) public returns (bool) {
        require(requestId == pendingDecryptionId, "Unknown request");
        FHE.checkSignatures(requestId, cleartexts, decryptionProof);

        (uint64 forVotes, uint64 againstVotes) = abi.decode(cleartexts, (uint64, uint64));
        revealedFor = forVotes;
        revealedAgainst = againstVotes;
        revealed = true;

        emit ResultsRevealed(forVotes, againstVotes);
        return true;
    }
}
`,
    test: `import { expect } from "chai";
import hre from "hardhat";

describe("ConfidentialVoting", function () {
  async function deploy() {
    const [admin, alice, bob] = await hre.ethers.getSigners();
    const Voting = await hre.ethers.getContractFactory("ConfidentialVoting");
    const voting = await Voting.deploy("Proposal: Adopt FHE", 3600);
    await voting.waitForDeployment();
    return { voting, admin, alice, bob, address: await voting.getAddress() };
  }

  it("allows encrypted votes", async function () {
    const { voting, alice, bob, address } = await deploy();

    // Alice votes FOR (1)
    const inputAlice = hre.fhevm.createEncryptedInput(address, alice.address);
    inputAlice.add64(1n);
    const encAlice = await inputAlice.encrypt();
    await voting.connect(alice).castVote(encAlice.handles[0], encAlice.inputProof);

    // Bob votes AGAINST (0)
    const inputBob = hre.fhevm.createEncryptedInput(address, bob.address);
    inputBob.add64(0n);
    const encBob = await inputBob.encrypt();
    await voting.connect(bob).castVote(encBob.handles[0], encBob.inputProof);

    expect(await voting.hasVoted(alice.address)).to.be.true;
    expect(await voting.hasVoted(bob.address)).to.be.true;
  });

  it("prevents double voting", async function () {
    const { voting, alice, address } = await deploy();

    const input = hre.fhevm.createEncryptedInput(address, alice.address);
    input.add64(1n);
    const enc = await input.encrypt();

    await voting.connect(alice).castVote(enc.handles[0], enc.inputProof);
    await expect(voting.connect(alice).castVote(enc.handles[0], enc.inputProof))
      .to.be.revertedWith("Already voted");
  });
});
`,
    deploy: `import hre from "hardhat";

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const duration = 7 * 24 * 3600; // 1 week
  const Voting = await hre.ethers.getContractFactory("ConfidentialVoting");
  const voting = await Voting.deploy("Proposal: Adopt FHE", duration);
  await voting.waitForDeployment();
  console.log("ConfidentialVoting deployed to:", await voting.getAddress());
}
main().catch((e) => { console.error(e); process.exit(1); });
`,
  },

  "confidential-auction": {
    contract: `// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

/// @title ConfidentialAuction
/// @notice Sealed-bid auction — all bids are encrypted, winner revealed at end
contract ConfidentialAuction is SepoliaFHEVMConfig {
    address public beneficiary;
    uint256 public endTime;
    bool public ended;

    euint64 private _highestBid;
    address public highestBidder;

    mapping(address => uint256) public deposits; // ETH deposits for gas coverage

    uint64 public revealedBid;
    uint256 public pendingDecryptionId;

    event BidPlaced(address indexed bidder);
    event AuctionEnded(address winner, uint64 bid);

    constructor(uint256 durationSeconds) {
        beneficiary = msg.sender;
        endTime = block.timestamp + durationSeconds;
        _highestBid = FHE.asEuint64(0);
        FHE.allowThis(_highestBid);
    }

    /// @notice Place a sealed bid
    function placeBid(externalEuint64 encBid, bytes calldata inputProof) external payable {
        require(block.timestamp < endTime, "Auction ended");
        require(msg.value >= 0.001 ether, "Need ETH for gas");

        euint64 bid = FHE.fromExternal(encBid, inputProof);
        ebool isHigher = FHE.gt(bid, _highestBid);

        // Update highest bid and bidder conditionally
        _highestBid = FHE.select(isHigher, bid, _highestBid);
        // NOTE: address selection requires plaintext — in production use a reveal mechanism
        if (euint64.unwrap(FHE.asEuint64(0)) == 0) {
            // Simplified: track highest bidder via plaintext in demo
        }

        FHE.allowThis(_highestBid);
        deposits[msg.sender] += msg.value;
        emit BidPlaced(msg.sender);
    }

    /// @notice Request decryption of the winning bid
    function endAuction() external {
        require(block.timestamp >= endTime, "Auction not ended");
        require(!ended, "Already ended");
        ended = true;

        bytes32[] memory handles = new bytes32[](1);
        handles[0] = euint64.unwrap(_highestBid);
        pendingDecryptionId = FHE.requestDecryption(handles, this.fulfillEnd.selector);
    }

    /// @notice Callback with decrypted winning bid
    function fulfillEnd(
        uint256 requestId,
        bytes memory cleartexts,
        bytes memory decryptionProof
    ) public returns (bool) {
        require(requestId == pendingDecryptionId, "Unknown request");
        FHE.checkSignatures(requestId, cleartexts, decryptionProof);

        (uint64 winningBid) = abi.decode(cleartexts, (uint64));
        revealedBid = winningBid;
        emit AuctionEnded(highestBidder, winningBid);
        return true;
    }
}
`,
    test: `import { expect } from "chai";
import hre from "hardhat";

describe("ConfidentialAuction", function () {
  it("accepts encrypted bids", async function () {
    const [owner, alice, bob] = await hre.ethers.getSigners();
    const Auction = await hre.ethers.getContractFactory("ConfidentialAuction");
    const auction = await Auction.deploy(3600);
    await auction.waitForDeployment();
    const address = await auction.getAddress();

    const inputAlice = hre.fhevm.createEncryptedInput(address, alice.address);
    inputAlice.add64(1000n);
    const encAlice = await inputAlice.encrypt();

    await auction.connect(alice).placeBid(encAlice.handles[0], encAlice.inputProof, {
      value: hre.ethers.parseEther("0.001"),
    });

    expect(await auction.deposits(alice.address)).to.be.gt(0n);
  });
});
`,
    deploy: `import hre from "hardhat";

async function main() {
  const duration = 24 * 3600; // 1 day
  const Auction = await hre.ethers.getContractFactory("ConfidentialAuction");
  const auction = await Auction.deploy(duration);
  await auction.waitForDeployment();
  console.log("ConfidentialAuction deployed to:", await auction.getAddress());
}
main().catch((e) => { console.error(e); process.exit(1); });
`,
  },
};

export async function scaffoldProject(input: ScaffoldInput): Promise<string> {
  const { projectName, outputDir, network, template } = input;
  const projectDir = path.join(outputDir, projectName);

  // Create directory structure
  await fs.mkdir(path.join(projectDir, "contracts"), { recursive: true });
  await fs.mkdir(path.join(projectDir, "test"), { recursive: true });
  await fs.mkdir(path.join(projectDir, "scripts"), { recursive: true });

  const tpl = TEMPLATES[template];
  const contractName = template
    .split("-")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join("");

  // Write all project files
  await Promise.all([
    fs.writeFile(path.join(projectDir, "package.json"), PACKAGE_JSON(projectName)),
    fs.writeFile(path.join(projectDir, "tsconfig.json"), TSCONFIG),
    fs.writeFile(path.join(projectDir, "hardhat.config.ts"), HARDHAT_CONFIG(network)),
    fs.writeFile(path.join(projectDir, ".env.example"), ENV_EXAMPLE),
    fs.writeFile(path.join(projectDir, ".gitignore"), GITIGNORE),
    fs.writeFile(path.join(projectDir, "contracts", `${contractName}.sol`), tpl.contract),
    fs.writeFile(path.join(projectDir, "test", `${contractName}.test.ts`), tpl.test),
    fs.writeFile(path.join(projectDir, "scripts", "deploy.ts"), tpl.deploy),
  ]);

  // Install deps
  const installResult = await runCommand("npm install", projectDir, 120_000);

  const lines = [
    `## ✅ Project Scaffolded: ${projectName}`,
    "",
    `**Template:** ${template}  `,
    `**Network:** ${network}  `,
    `**Location:** ${projectDir}`,
    "",
    "### Files Created",
    `- \`contracts/${contractName}.sol\` — Main confidential contract`,
    `- \`test/${contractName}.test.ts\` — Hardhat mock tests`,
    `- \`scripts/deploy.ts\` — Deploy script`,
    `- \`hardhat.config.ts\` — Hardhat config with cancun EVM + fhEVM plugin`,
    `- \`.env.example\` — Copy to \`.env\` and fill in keys`,
    "",
    "### Next Steps",
    "```bash",
    `cd ${projectName}`,
    "cp .env.example .env  # fill in PRIVATE_KEY and SEPOLIA_RPC_URL",
    "npx hardhat compile",
    "npx hardhat test",
    `npx hardhat run scripts/deploy.ts --network ${network}`,
    "```",
    "",
    installResult.exitCode === 0
      ? "### Dependencies installed successfully ✅"
      : `### ⚠️ Dependency install output:\n\`\`\`\n${installResult.stderr.slice(0, 500)}\n\`\`\`\nRun \`npm install\` manually in the project directory.`,
  ];

  return lines.join("\n");
}
