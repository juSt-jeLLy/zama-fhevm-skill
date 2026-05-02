import { z } from "zod";
import { JsonRpcProvider, Contract } from "ethers";
import { runCommand } from "../utils/exec.js";

// ── Full Sepolia Protocol Address Book (from docs.zama.org) ──────────────────

const SEPOLIA_ADDRESSES = {
  // Core fhEVM protocol
  core: {
    aclContract:             "0x687820221192C5B662b25367F70076A37bc79b6c",
    kmsVerifier:             "0x1364cBBf2cDF5032C47d8226a6f6FBD2AFCDacAC",
    inputVerifier:           "0xbc91f3daD1A5F19F8390c400196e58073B6a0BC4",
    decryptionVerifier:      "0xb6E160B1ff80D67Bfe90A85eE06Ce0A2613607D1",
    inputVerification:       "0x7048C39f048125eDa9d678AEbaDfB22F7900a29F",
  },
  // Tokens
  tokens: {
    zamaToken:               "0xa798B04149e7a61cc95B7D114AD420e8969eA268",
    zamaOftAdapter:          "0x55D5258841e9Fd304007683ff4637b0a80fb0e62",
  },
  // Confidential wrapper registry
  wrappersRegistry:          "0x2f0750Bbb0A246059d80e94c454586a7F27a128e",
  // Confidential token wrappers (mock — mintable underlying)
  confidentialWrappers: {
    cUSDCMock: {
      wrapper:    "0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639",
      underlying: "0x9b5Cd13b8eFbB58Dc25A05CF411D8056058aDFfF",
      symbol: "cUSDCMock",
    },
    cUSDTMock: {
      wrapper:    "0x4E7B06D78965594eB5EF5414c357ca21E1554491",
      underlying: "0xa7dA08FafDC9097Cc0E7D4f113A61e31d7e8e9b0",
      symbol: "cUSDTMock",
    },
    cWETHMock: {
      wrapper:    "0x46208622DA27d91db4f0393733C8BA082ed83158",
      underlying: "0xff54739b16576FA5402F211D0b938469Ab9A5f3F",
      symbol: "cWETHMock",
    },
    cBRONMock: {
      wrapper:    "0xaa5612FA27c927a0c7961f5AEFEE5ba3A0F9C891",
      underlying: "0xFf021fB13cA64e5354c62c954b949a88cfDEb25E",
      symbol: "cBRONMock",
    },
    cZAMAMock: {
      wrapper:    "0xf2D628d2598aF4eAF94CB76a437Ff86CA78FfbFB",
      underlying: "0x75355a85c6FB9df5f0C80FF54e8747EEe9a0BF57",
      symbol: "cZAMAMock",
    },
    ctGBPMock: {
      wrapper:    "0xfCE5c7069c5525eF6c8C2b2E35A745bA20a2F7CC",
      underlying: "0x93c931278A2aad1916783F952f94276eA5111442",
      symbol: "ctGBPMock",
    },
    cXAUtMock: {
      wrapper:    "0xe4FcF848739845BC81Dee1d5352cf3844F0a60C7",
      underlying: "0x24377AE4AA0C45ecEe71225007f17c5D423dd940",
      symbol: "cXAUtMock",
    },
    // Non-mock (restricted minting)
    ctGBP: {
      wrapper:    "0x167DC962808B32CFFFc7e14B5018c0bE06A3A208",
      underlying: "0xf6Ef9ADB61A48E29E36bc873070A46A3D2667ff3",
      symbol: "ctGBP",
    },
  },
  // Staking
  staking: {
    protocolStaking: {
      kms:         "0x0309b4308A6AC121B9b3A960aC7Bc9bd8256cf38",
      coprocessor: "0xc22E393D2A1C1BD65c88d34a3bE4DD77e8952E71",
    },
    stakingAsset:    "0x9216F67a276B4bf1D883C4Ec24095C2bc53C2ef4",
  },
  // Governance
  governance: {
    protocolDao:              "0x08e8a84c3c8c7cba165B1adcf67Ae4639eF84f52",
    governanceOAppSender:     "0x909692c2f4979ca3fa11B5859d499308A1ec4932",
  },
  // Pausing
  pausing: {
    pauserSet:                "0xc62392B4100a1bD45AbDBf91E70f1E4349402b46",
    pauserSetWrapper:         "0xEd03Be6711787f3068885137723504a075514040",
  },
  // Fees
  fees: {
    protocolFeesBurner:       "0xFda98943FB461310A5d26769606D302Ea89890e3",
  },
};

// ── get_protocol_addresses ────────────────────────────────────────────────────

export const protocolAddressesSchema = z.object({
  category: z.enum([
    "all",
    "core",
    "tokens",
    "confidential-wrappers",
    "staking",
    "governance",
  ]).default("all"),
});

export function getProtocolAddresses(input: z.infer<typeof protocolAddressesSchema>): string {
  const lines = [
    "## Zama fhEVM — Sepolia Protocol Addresses",
    "",
    "> Source: [docs.zama.org/protocol/protocol-apps/addresses/testnet/sepolia](https://docs.zama.org/protocol/protocol-apps/addresses/testnet/sepolia)",
    "",
  ];

  const { category } = input;

  if (category === "all" || category === "core") {
    lines.push(
      "### Core fhEVM Contracts",
      "",
      "| Contract | Address |",
      "|---|---|",
      `| ACL | \`${SEPOLIA_ADDRESSES.core.aclContract}\` |`,
      `| KMS Verifier | \`${SEPOLIA_ADDRESSES.core.kmsVerifier}\` |`,
      `| Input Verifier | \`${SEPOLIA_ADDRESSES.core.inputVerifier}\` |`,
      `| Decryption Verifier | \`${SEPOLIA_ADDRESSES.core.decryptionVerifier}\` |`,
      `| Input Verification | \`${SEPOLIA_ADDRESSES.core.inputVerification}\` |`,
      "",
      "**Solidity config for Sepolia:**",
      "```solidity",
      `import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";`,
      `contract MyContract is SepoliaFHEVMConfig { ... }`,
      "```",
      "",
    );
  }

  if (category === "all" || category === "tokens") {
    lines.push(
      "### Zama Tokens",
      "",
      "| Token | Address | Explorer |",
      "|---|---|---|",
      `| Zama Token | \`${SEPOLIA_ADDRESSES.tokens.zamaToken}\` | [Etherscan](https://sepolia.etherscan.io/address/${SEPOLIA_ADDRESSES.tokens.zamaToken}) |`,
      `| Zama OFT Adapter | \`${SEPOLIA_ADDRESSES.tokens.zamaOftAdapter}\` | [Etherscan](https://sepolia.etherscan.io/address/${SEPOLIA_ADDRESSES.tokens.zamaOftAdapter}) |`,
      "",
    );
  }

  if (category === "all" || category === "confidential-wrappers") {
    lines.push(
      "### Confidential Token Wrappers (Mock — public mintable underlying)",
      "",
      "> The mock underlying tokens have a public `mint(address, uint256)` — max 1,000,000 tokens per call.",
      "",
      "| Symbol | Wrapper | Underlying |",
      "|---|---|---|",
    );
    for (const [, info] of Object.entries(SEPOLIA_ADDRESSES.confidentialWrappers)) {
      lines.push(`| \`${info.symbol}\` | [\`${info.wrapper.slice(0,10)}...\`](https://sepolia.etherscan.io/address/${info.wrapper}) | [\`${info.underlying.slice(0,10)}...\`](https://sepolia.etherscan.io/address/${info.underlying}) |`);
    }
    lines.push(
      "",
      "**Get mock tokens for testing:**",
      "```typescript",
      `// Mint mock USDC (underlying) then wrap it`,
      `const MOCK_USDC = "0x9b5Cd13b8eFbB58Dc25A05CF411D8056058aDFfF";`,
      `const CUSDC_WRAPPER = "0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639";`,
      ``,
      `const mockToken = new Contract(MOCK_USDC, ["function mint(address,uint256)"], signer);`,
      `await mockToken.mint(myAddress, 1_000_000n * 10n**6n); // 1M USDC`,
      "",
      `// Approve wrapper then wrap`,
      `const erc20 = new Contract(MOCK_USDC, ["function approve(address,uint256)"], signer);`,
      `await erc20.approve(CUSDC_WRAPPER, 1_000_000n * 10n**6n);`,
      "",
      `// Wrapper's wrap function — see WrappersRegistry for ABI`,
      "```",
      "",
      `**Wrappers Registry:** \`${SEPOLIA_ADDRESSES.wrappersRegistry}\``,
      "",
    );
  }

  if (category === "all" || category === "staking") {
    lines.push(
      "### Staking Contracts",
      "",
      "| Role | Address |",
      "|---|---|",
      `| Protocol Staking — KMS | \`${SEPOLIA_ADDRESSES.staking.protocolStaking.kms}\` |`,
      `| Protocol Staking — Coprocessor | \`${SEPOLIA_ADDRESSES.staking.protocolStaking.coprocessor}\` |`,
      `| Staking Asset Token | \`${SEPOLIA_ADDRESSES.staking.stakingAsset}\` |`,
      "",
    );
  }

  if (category === "all" || category === "governance") {
    lines.push(
      "### Governance & Admin",
      "",
      "| Contract | Address |",
      "|---|---|",
      `| Protocol DAO | \`${SEPOLIA_ADDRESSES.governance.protocolDao}\` |`,
      `| Governance OApp Sender | \`${SEPOLIA_ADDRESSES.governance.governanceOAppSender}\` |`,
      `| Pauser Set | \`${SEPOLIA_ADDRESSES.pausing.pauserSet}\` |`,
      `| Protocol Fees Burner | \`${SEPOLIA_ADDRESSES.fees.protocolFeesBurner}\` |`,
      "",
    );
  }

  return lines.join("\n");
}

// ── verify_on_etherscan ───────────────────────────────────────────────────────

export const verifyEtherscanSchema = z.object({
  projectDir: z.string().describe("Hardhat project root directory"),
  contractAddress: z.string().describe("Deployed contract address to verify"),
  contractName: z.string().optional().describe("Contract name (e.g. 'contracts/MyToken.sol:MyToken')"),
  constructorArgs: z.array(z.string()).default([]).describe("Constructor arguments in order"),
  network: z.enum(["sepolia", "ethereum"]).default("sepolia"),
});

export async function verifyOnEtherscan(input: z.infer<typeof verifyEtherscanSchema>): Promise<string> {
  const { projectDir, contractAddress, contractName, constructorArgs, network } = input;

  const etherscanKey = process.env.ETHERSCAN_API_KEY ?? process.env.FHEVM_ETHERSCAN_KEY;
  if (!etherscanKey) {
    return [
      "## ❌ Etherscan Verification — Missing API Key",
      "",
      "Add `ETHERSCAN_API_KEY` to your MCP config env block:",
      "",
      "```json",
      "{",
      '  "mcpServers": {',
      '    "fhevm": {',
      '      "command": "npx",',
      '      "args": ["-y", "@just-jelly/mcp-server"],',
      '      "env": {',
      '        "FHEVM_PRIVATE_KEY": "0x...",',
      '        "ETHERSCAN_API_KEY": "your_key_from_etherscan.io"',
      '      }',
      "    }",
      "  }",
      "}",
      "```",
      "",
      "Get a free API key at [etherscan.io/myapikey](https://etherscan.io/myapikey).",
    ].join("\n");
  }

  const argsStr = constructorArgs.length > 0 ? ` ${constructorArgs.join(" ")}` : "";
  const nameFlag = contractName ? ` --contract ${contractName}` : "";
  const cmd = `ETHERSCAN_API_KEY=${etherscanKey} npx hardhat verify --network ${network}${nameFlag} ${contractAddress}${argsStr}`;

  const result = await runCommand(cmd, projectDir, 120_000);
  const output = result.stdout + "\n" + result.stderr;

  if (result.exitCode !== 0) {
    const lines = [
      "## ❌ Etherscan Verification Failed",
      "",
      "```",
      output.slice(0, 2000),
      "```",
      "",
    ];

    if (output.includes("Already Verified")) {
      return [
        "## ✅ Contract Already Verified",
        "",
        `Contract \`${contractAddress}\` is already verified on Etherscan.`,
        `[View on Etherscan](https://${network === "sepolia" ? "sepolia." : ""}etherscan.io/address/${contractAddress}#code)`,
      ].join("\n");
    }

    if (output.includes("constructor arguments")) {
      lines.push(
        "### Fix: Wrong constructor arguments",
        "Provide them in the same order as the Solidity constructor:",
        "```",
        `verify_on_etherscan({ contractAddress: "${contractAddress}", constructorArgs: ["arg1", "arg2"] })`,
        "```",
      );
    } else if (output.includes("@nomicfoundation/hardhat-verify")) {
      lines.push(
        "### Fix: Missing verify plugin",
        "```bash",
        "npm install --save-dev @nomicfoundation/hardhat-verify",
        "```",
        "Then add to hardhat.config.ts:",
        "```typescript",
        'import "@nomicfoundation/hardhat-verify";',
        "```",
      );
    }

    return lines.join("\n");
  }

  const explorerBase = network === "sepolia" ? "https://sepolia.etherscan.io" : "https://etherscan.io";

  return [
    "## ✅ Contract Verified on Etherscan",
    "",
    `**Address:** \`${contractAddress}\``,
    `**Network:** ${network}`,
    `**View:** [${explorerBase}/address/${contractAddress}#code](${explorerBase}/address/${contractAddress}#code)`,
    "",
    "```",
    output.slice(0, 1000),
    "```",
  ].join("\n");
}

// ── watch_decryption_callback ─────────────────────────────────────────────────

export const watchDecryptionSchema = z.object({
  contractAddress: z.string().describe("Contract address that called FHE.requestDecryption"),
  requestId: z.string().optional().describe("The pending request ID returned by FHE.requestDecryption"),
  callbackFunctionName: z.string().default("fulfillReveal").describe("Name of the callback function in the contract"),
  network: z.string().default("sepolia"),
  pollSeconds: z.number().default(15).describe("How many seconds to wait between polls (default 15)"),
  maxAttempts: z.number().default(8).describe("Maximum number of poll attempts before giving up (default 8)"),
});

export async function watchDecryptionCallback(input: z.infer<typeof watchDecryptionSchema>): Promise<string> {
  const { contractAddress, requestId, callbackFunctionName, network: networkName, pollSeconds, maxAttempts } = input;

  // We can't actually do long polling in an MCP tool call (it'd block for minutes).
  // Instead, provide the TypeScript code the user/AI should run to watch for the callback,
  // plus check the current state of the contract.
  const checkCode = `
import { JsonRpcProvider, Contract } from "ethers";

const PROVIDER_URL = "${networkName === "sepolia" ? "https://eth-sepolia.public.blastapi.io" : "http://127.0.0.1:8545"}";
const CONTRACT_ADDRESS = "${contractAddress}";
${requestId ? `const EXPECTED_REQUEST_ID = ${requestId}n;` : ""}

// Minimal ABI — just the state we need to poll
const ABI = [
  "function revealed() view returns (bool)",     // or whatever your 'done' flag is
  "function publicResult() view returns (uint64)", // or your result var
  "function pendingDecryptionId() view returns (uint256)",
];

const provider = new JsonRpcProvider(PROVIDER_URL);
const contract = new Contract(CONTRACT_ADDRESS, ABI, provider);

async function waitForCallback(maxAttempts = ${maxAttempts}, intervalMs = ${pollSeconds * 1000}) {
  console.log("Watching for ${callbackFunctionName} callback...");

  for (let i = 0; i < maxAttempts; i++) {
    try {
      const revealed = await contract.revealed();
      if (revealed) {
        const result = await contract.publicResult();
        console.log("✅ Callback fired! Result:", result.toString());
        return result;
      }
    } catch (e) {
      // function may not exist — adjust ABI to match your contract
    }

    console.log(\`Attempt \${i + 1}/\${maxAttempts} — callback not yet fired, waiting \${intervalMs/1000}s...\`);
    await new Promise(r => setTimeout(r, intervalMs));
  }

  console.log("❌ Callback did not fire within the expected time.");
  console.log("Check: https://sepolia.etherscan.io/address/${contractAddress}");
}

waitForCallback().catch(console.error);
`.trim();

  return [
    "## Watch for FHE Decryption Callback",
    "",
    "> FHE.requestDecryption() is async. The Gateway calls your callback after ~1-3 Sepolia blocks (~15-45 seconds).",
    "",
    "### Contract details",
    `| Field | Value |`,
    `|---|---|`,
    `| Contract | \`${contractAddress}\` |`,
    requestId ? `| Request ID | \`${requestId}\` |` : "| Request ID | (check pending_decryption_id in contract) |",
    `| Callback | \`${callbackFunctionName}\` |`,
    `| Network | ${networkName} |`,
    "",
    "### What the Gateway does",
    "1. Watches the blockchain for DecryptionRequest events",
    "2. Fetches the ciphertext from the coprocessor DB",
    "3. Decrypts using the KMS master key",
    "4. Calls your callback with: `(requestId, cleartexts, decryptionProof)`",
    "5. Your callback must call `FHE.checkSignatures(reqId, cleartexts, proof)` first",
    "",
    "### Polling script (run in Node.js)",
    "",
    "```typescript",
    checkCode,
    "```",
    "",
    "### Hardhat test — wait for callback",
    "",
    "```typescript",
    `// After calling requestReveal():`,
    `const tx = await contract.requestReveal();`,
    `await tx.wait();`,
    ``,
    `// Poll for callback (mock mode: instant; Sepolia: ~15-45s)`,
    `let revealed = false;`,
    `for (let i = 0; i < ${maxAttempts}; i++) {`,
    `  revealed = await contract.revealed();`,
    `  if (revealed) break;`,
    `  console.log(\`Waiting for callback... (\${i + 1}/${maxAttempts})\`);`,
    `  await new Promise(r => setTimeout(r, ${pollSeconds * 1000}));`,
    `}`,
    ``,
    `expect(revealed).to.be.true;`,
    `const result = await contract.publicResult();`,
    `console.log("Decrypted result:", result.toString());`,
    "```",
    "",
    "### Troubleshooting: callback never fires",
    "",
    "| Cause | Fix |",
    "|---|---|",
    "| Wrong callback selector | Ensure `this.callbackName.selector` matches the exact function signature |",
    "| Handle not ACL-approved | Call `FHE.allowThis(handle)` before `requestDecryption` |",
    "| Gateway not watching | Check Zama status: [community.zama.org](https://community.zama.org) |",
    "| Wrong config contract | Contract must inherit `SepoliaFHEVMConfig` |",
    "| Missing `FHE.checkSignatures()` | Add it as the first line in your callback |",
  ].join("\n");
}

// ── get_confidential_wrapper_abi ──────────────────────────────────────────────

export const wrapperAbiSchema = z.object({
  token: z.enum(["cUSDCMock", "cUSDTMock", "cWETHMock", "cBRONMock", "cZAMAMock", "ctGBPMock", "cXAUtMock", "ctGBP"]),
  action: z.enum(["wrap", "unwrap", "transfer", "balance", "approve", "all"]).default("all"),
});

export function getConfidentialWrapperCode(input: z.infer<typeof wrapperAbiSchema>): string {
  const info = SEPOLIA_ADDRESSES.confidentialWrappers[input.token];
  const { token, action } = input;

  const lines = [
    `## Confidential Token: ${token}`,
    "",
    `| Field | Address |`,
    `|---|---|`,
    `| **Wrapper** | \`${info.wrapper}\` |`,
    `| **Underlying** | \`${info.underlying}\` |`,
    `| **Etherscan** | [View wrapper](https://sepolia.etherscan.io/address/${info.wrapper}) |`,
    "",
  ];

  const isMock = token.includes("Mock");

  if (isMock && (action === "wrap" || action === "all")) {
    lines.push(
      "### Step 1: Mint underlying mock token (1M limit per call)",
      "",
      "```typescript",
      `import { BrowserProvider, Contract } from "ethers";`,
      "",
      `const UNDERLYING = "${info.underlying}";`,
      `const provider = new BrowserProvider(window.ethereum);`,
      `const signer = await provider.getSigner();`,
      `const userAddress = await signer.getAddress();`,
      "",
      `const underlying = new Contract(UNDERLYING, [`,
      `  "function mint(address to, uint256 amount) external",`,
      `  "function approve(address spender, uint256 amount) external returns (bool)",`,
      `  "function balanceOf(address) view returns (uint256)",`,
      `], signer);`,
      "",
      `// Mint 1000 tokens (assuming 6 decimals like USDC)`,
      `await underlying.mint(userAddress, 1_000n * 10n**6n);`,
      "```",
      "",
    );
  }

  if (action === "wrap" || action === "all") {
    lines.push(
      "### Wrap underlying → confidential token",
      "",
      "```typescript",
      `import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk";`,
      "",
      `const WRAPPER = "${info.wrapper}";`,
      `const UNDERLYING = "${info.underlying}";`,
      "",
      `// 1. Approve wrapper to spend your underlying tokens`,
      `await underlying.approve(WRAPPER, 1_000n * 10n**6n);`,
      "",
      `// 2. Encrypt the wrap amount`,
      `const instance = await createInstance(SepoliaConfig);`,
      `const input = instance.createEncryptedInput(WRAPPER, userAddress);`,
      `input.add64(1_000n * 10n**6n); // amount to wrap`,
      `const { handles, inputProof } = await input.encrypt();`,
      "",
      `// 3. Wrap`,
      `const wrapperContract = new Contract(WRAPPER, [`,
      `  "function wrap(uint256 amount, externalEuint64 encAmount, bytes calldata proof) external",`,
      `], signer);`,
      `await wrapperContract.wrap(1_000n * 10n**6n, handles[0], inputProof);`,
      "```",
      "",
    );
  }

  if (action === "balance" || action === "all") {
    lines.push(
      "### Read encrypted balance",
      "",
      "```typescript",
      `const wrapperContract = new Contract(WRAPPER, [`,
      `  "function balanceOf(address account) external view returns (euint64)",`,
      `], provider);`,
      "",
      `const handle = await wrapperContract.balanceOf(userAddress);`,
      `if (handle === 0n) { console.log("No balance"); return; }`,
      "",
      `// Re-encrypt to read the value`,
      `const instance = await createInstance(SepoliaConfig);`,
      `const { publicKey, privateKey } = instance.generateKeypair();`,
      `const eip712 = instance.createEIP712(publicKey, WRAPPER);`,
      `const sig = await signer.signTypedData(eip712.domain, { Reencrypt: eip712.types.Reencrypt }, eip712.message);`,
      `const balance = await instance.reencrypt(handle, privateKey, publicKey, sig, WRAPPER, userAddress);`,
      `console.log("Confidential balance:", balance.toString());`,
      "```",
      "",
    );
  }

  if (action === "transfer" || action === "all") {
    lines.push(
      "### Transfer confidential tokens",
      "",
      "```typescript",
      `// Encrypt transfer amount`,
      `const input = instance.createEncryptedInput(WRAPPER, userAddress);`,
      `input.add64(100n * 10n**6n); // send 100 tokens`,
      `const { handles, inputProof } = await input.encrypt();`,
      "",
      `const wrapperContract = new Contract(WRAPPER, [`,
      `  "function transfer(address to, externalEuint64 encAmount, bytes calldata proof) external returns (bool)",`,
      `], signer);`,
      `await wrapperContract.transfer(recipientAddress, handles[0], inputProof);`,
      "```",
      "",
    );
  }

  return lines.join("\n");
}
