#!/usr/bin/env node
/**
 * Zama fhEVM MCP Server v2.2.6
 *
 * 32 tools for AI coding agents building confidential smart contracts on Zama's fhEVM.
 *
 * Categories:
 *   Meta          — list_tools
 *   Wallet/Config — setup_mcp_config, check_wallet_balance, get_faucet_links
 *   Protocol      — get_protocol_addresses, verify_on_etherscan, watch_decryption_callback, get_confidential_wrapper_code
 *   Project Setup — scaffold, hardhat config, vite config, dependency check
 *   Compile/Deploy — compile, deploy, test
 *   Code Gen      — contracts (9 patterns incl. erc7984), tests, frontend dApp
 *   Encryption    — encrypt value/multiple, read balance/state
 *   ACL           — check permission, explain patterns
 *   Analysis      — static verify, error decode
 *   Network       — network config, gas estimates
 *   Tutorials     — tutorials, type reference, coprocessor, ERC-7984 + OZ Confidential Contracts
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// ── Existing tools ────────────────────────────────────────────────────────────
import { scaffoldSchema, scaffoldProject } from "./tools/scaffold.js";
import { compileSchema, compileSolidity } from "./tools/compile.js";
import { deploySchema, deployContract } from "./tools/deploy.js";
import { encryptValueSchema, encryptValue, multiEncryptSchema, encryptMultiple } from "./tools/encrypt.js";
import { getBalanceSchema, readStateSchema, getEncryptedBalance, readContractState } from "./tools/read.js";
import { checkAclSchema, explainAclSchema, checkAclPermission, explainAcl } from "./tools/acl.js";
import { runTestsSchema, runHardhatTests } from "./tools/test.js";
import { verifyContractSchema, verifyFhevmContract } from "./tools/verify.js";
import { generateContractSchema, generateTestSchema, generateContract, generateTest } from "./tools/generate.js";
import { decodeErrorSchema, decodeError } from "./tools/errors.js";
import { getNetwork, NETWORKS } from "./config/networks.js";

// ── v2.0.0 tools ──────────────────────────────────────────────────────────────
import { fheTypeSchema, explainFheType, tutorialSchema, getFhevmTutorial, coprocessorSchema, explainCoprocessor } from "./tools/tutorial.js";
import { frontendDappSchema, generateFrontendDapp, hardhatConfigSchema, generateHardhatConfig, viteConfigSchema, generateViteConfig, checkDepsSchema, checkDependencies } from "./tools/frontend.js";
import { listAllTools } from "./tools/listtools.js";

// ── v2.1.0 tools ──────────────────────────────────────────────────────────────
import { setupMcpConfigSchema, setupMcpConfig, checkWalletSchema, checkWalletBalance, faucetSchema, getFaucetLinks } from "./tools/wallet.js";
import { protocolAddressesSchema, getProtocolAddresses, verifyEtherscanSchema, verifyOnEtherscan, watchDecryptionSchema, watchDecryptionCallback, wrapperAbiSchema, getConfidentialWrapperCode } from "./tools/protocol.js";

// ── v2.2.6 tools ──────────────────────────────────────────────────────────────
import { erc7984Schema, explainErc7984 } from "./tools/erc7984.js";

// ── Server setup ──────────────────────────────────────────────────────────────

const server = new McpServer({
  name: "zama-fhevm",
  version: "2.2.6",
  description:
    "32 production tools for building confidential dApps with Zama's fhEVM. ERC-7984 confidential token standard, OpenZeppelin Confidential Contracts, wrap/unwrap, wallet setup, full Sepolia protocol address book, deploy with private key from MCP config, compile/test contracts, encrypt values, decode errors, and step-by-step tutorials.",
});

// ═══════════════════════════════════════════════════════════════════════════════
// META
// ═══════════════════════════════════════════════════════════════════════════════

server.tool(
  "list_tools",
  "List all 32 available fhEVM MCP tools with descriptions, categories, and usage examples. Call this first if you are unsure which tool to use.",
  {},
  async () => {
    return { content: [{ type: "text", text: listAllTools() }] };
  }
);

// ═══════════════════════════════════════════════════════════════════════════════
// WALLET & CONFIG  (NEW in v2.1.0)
// ═══════════════════════════════════════════════════════════════════════════════

server.tool(
  "setup_mcp_config",
  "Generate the exact MCP config JSON to add to Claude/Cursor/Windsurf/Codex/Cline. Shows where to put FHEVM_PRIVATE_KEY and FHEVM_RPC_URL so every deploy tool works automatically — no .env file needed in your project.",
  setupMcpConfigSchema.shape,
  async (args) => {
    const result = setupMcpConfig(setupMcpConfigSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "check_wallet_balance",
  "Check the ETH balance of a wallet on Sepolia. If no address is provided, derives it from FHEVM_PRIVATE_KEY in the MCP config. Shows balance, Etherscan link, and faucet links if balance is low.",
  checkWalletSchema.shape,
  async (args) => {
    const result = await checkWalletBalance(checkWalletSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "get_faucet_links",
  "Get a list of Sepolia ETH faucets with daily limits, requirements, and direct links. Optionally include your wallet address for convenience.",
  faucetSchema.shape,
  async (args) => {
    const result = getFaucetLinks(faucetSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

// ═══════════════════════════════════════════════════════════════════════════════
// PROTOCOL ADDRESSES  (NEW in v2.1.0))
// ═══════════════════════════════════════════════════════════════════════════════

server.tool(
  "get_protocol_addresses",
  "Complete Zama Sepolia protocol address book: core fhEVM contracts (ACL, KMS, InputVerifier), Zama tokens, confidential token wrappers (cUSDCMock, cUSDTMock, cWETHMock, cBRONMock, cZAMAMock), staking, governance, fees. Source: docs.zama.org.",
  protocolAddressesSchema.shape,
  async (args) => {
    const result = getProtocolAddresses(protocolAddressesSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "verify_on_etherscan",
  "Verify a deployed contract's source code on Etherscan. Uses ETHERSCAN_API_KEY from MCP config. Returns verified source link. Handles missing plugin, wrong constructor args, already-verified cases.",
  verifyEtherscanSchema.shape,
  async (args) => {
    const result = await verifyOnEtherscan(verifyEtherscanSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "watch_decryption_callback",
  "Get a polling script and Hardhat test pattern to wait for FHE.requestDecryption() callbacks. Explains the Gateway async flow, callback requirements (FHE.checkSignatures), and troubleshooting (wrong selector, missing ACL grant).",
  watchDecryptionSchema.shape,
  async (args) => {
    const result = await watchDecryptionCallback(watchDecryptionSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "get_confidential_wrapper_code",
  "Get complete TypeScript code for interacting with deployed Sepolia confidential token wrappers: cUSDCMock, cUSDTMock, cWETHMock, cBRONMock, cZAMAMock, ctGBPMock, cXAUtMock. Actions: wrap (mint underlying + wrap), unwrap, transfer, read encrypted balance.",
  wrapperAbiSchema.shape,
  async (args) => {
    const result = getConfidentialWrapperCode(wrapperAbiSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

// ═══════════════════════════════════════════════════════════════════════════════
// PROJECT SETUP
// ═══════════════════════════════════════════════════════════════════════════════

server.tool(
  "scaffold_fhevm_project",
  "Create a new fhEVM project from a template with correct Hardhat config, contract, tests, and deploy script. Templates: minimal, confidential-token, voting, auction.",
  scaffoldSchema.shape,
  async (args) => {
    const result = await scaffoldProject(scaffoldSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "generate_hardhat_config",
  "Generate a complete hardhat.config.ts with correct fhEVM settings: evmVersion cancun, plugin first, network configs for Sepolia/mainnet/localhost. Optional: etherscan verify, gas reporter, typechain. FHEVM_PRIVATE_KEY from MCP config flows through automatically.",
  hardhatConfigSchema.shape,
  async (args) => {
    const result = generateHardhatConfig(hardhatConfigSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "generate_vite_config",
  "Generate a Vite config with the REQUIRED Cross-Origin CORS headers for fhEVM WASM (SharedArrayBuffer). Without these headers the fhEVM SDK silently fails in the browser.",
  viteConfigSchema.shape,
  async (args) => {
    const result = generateViteConfig(viteConfigSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "check_dependencies",
  "Read package.json and verify all fhEVM dependencies are correct: chai must be v4 (not v5), plugin present, ethers v6, SDK packages. Returns issues with exact fix commands.",
  checkDepsSchema.shape,
  async (args) => {
    const result = await checkDependencies(checkDepsSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

// ═══════════════════════════════════════════════════════════════════════════════
// COMPILE & DEPLOY
// ═══════════════════════════════════════════════════════════════════════════════

server.tool(
  "compile_solidity",
  "Compile Solidity contracts in a Hardhat project. Returns compilation output with fhEVM-specific error explanations if compilation fails.",
  compileSchema.shape,
  async (args) => {
    const result = await compileSolidity(compileSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "deploy_contract",
  "Deploy a compiled fhEVM contract to Sepolia or local Hardhat. FHEVM_PRIVATE_KEY and FHEVM_RPC_URL from the MCP config are automatically forwarded to the Hardhat subprocess — no .env file needed. Returns deployed address with Etherscan links.",
  deploySchema.shape,
  async (args) => {
    const result = await deployContract(deploySchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "run_hardhat_tests",
  "Run Hardhat tests for an fhEVM project. Supports mock mode (fast, no real FHE) and Sepolia (real encryption). Returns test results with fhEVM-specific failure analysis.",
  runTestsSchema.shape,
  async (args) => {
    const result = await runHardhatTests(runTestsSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

// ═══════════════════════════════════════════════════════════════════════════════
// CODE GENERATION
// ═══════════════════════════════════════════════════════════════════════════════

server.tool(
  "generate_confidential_contract",
  "Generate a production-ready fhEVM Solidity contract from a pattern: token, vault, voting, auction, payroll, lending, identity, or game. Returns complete source with all ACL calls correct.",
  generateContractSchema.shape,
  async (args) => {
    const result = await generateContract(generateContractSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "generate_fhevm_test",
  "Generate Hardhat test boilerplate for an fhEVM contract with encrypted input/decrypt patterns. Returns a test file with createEncryptedInput and re-encryption usage.",
  generateTestSchema.shape,
  async (args) => {
    const result = await generateTest(generateTestSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "generate_frontend_dapp",
  "Generate a complete React/TypeScript frontend dApp with fhEVM SDK setup, correct Vite config (CORS headers), singleton instance, encrypted balance reveal component, and transfer component.",
  frontendDappSchema.shape,
  async (args) => {
    const result = generateFrontendDapp(frontendDappSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

// ═══════════════════════════════════════════════════════════════════════════════
// ENCRYPTION & READING
// ═══════════════════════════════════════════════════════════════════════════════

server.tool(
  "encrypt_value",
  "Generate complete frontend and Node.js encryption code for submitting an encrypted value to a specific fhEVM contract. Explains the createEncryptedInput flow, ZK proof, and correct Solidity parameter types.",
  encryptValueSchema.shape,
  async (args) => {
    const result = await encryptValue(encryptValueSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "encrypt_multiple_values",
  "Generate code for packing multiple encrypted values into a single input proof for gas efficiency. One encrypt() call validates all values. Shows both frontend and Solidity sides.",
  multiEncryptSchema.shape,
  async (args) => {
    const result = await encryptMultiple(multiEncryptSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "get_encrypted_balance",
  "Read an encrypted balance handle from a deployed fhEVM contract and generate the complete frontend re-encryption code (generateKeypair → createEIP712 → signTypedData → reencrypt).",
  getBalanceSchema.shape,
  async (args) => {
    const result = await getEncryptedBalance(getBalanceSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "read_contract_state",
  "Call any view function on a deployed fhEVM contract and return the result. Useful for inspecting public state, encrypted handles, or boolean flags.",
  readStateSchema.shape,
  async (args) => {
    const result = await readContractState(readStateSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

// ═══════════════════════════════════════════════════════════════════════════════
// ACL
// ═══════════════════════════════════════════════════════════════════════════════

server.tool(
  "check_acl_permission",
  "Live on-chain check: query the ACL contract on Sepolia to see if an address has permission to use a ciphertext handle. Returns isAllowed, isPersistentlyAllowed, isDecryptable.",
  checkAclSchema.shape,
  async (args) => {
    const result = await checkAclPermission(checkAclSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "explain_acl_pattern",
  "Show production-ready Solidity code for a specific ACL pattern: balance-mapping, transfer, allowance, cross-contract, public-decryption, or transient.",
  explainAclSchema.shape,
  async (args) => {
    const result = explainAcl(explainAclSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

// ═══════════════════════════════════════════════════════════════════════════════
// ANALYSIS & ERRORS
// ═══════════════════════════════════════════════════════════════════════════════

server.tool(
  "verify_fhevm_contract",
  "Static analysis of a Solidity file for fhEVM-specific bugs: missing FHE.allowThis(), unverified external inputs, ebool in if(), wrong network config, encrypted divisors. Returns prioritized issues with exact fixes.",
  verifyContractSchema.shape,
  async (args) => {
    const result = await verifyFhevmContract(verifyContractSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "decode_fhevm_error",
  "Decode any fhEVM error message or revert reason → root cause + exact fix. Covers 30+ known patterns: ACL errors, handle errors, ZK proof failures, WASM issues, config mistakes, testing errors.",
  decodeErrorSchema.shape,
  async (args) => {
    const input = decodeErrorSchema.parse(args);
    const result = decodeError(input.error, input.context);
    return { content: [{ type: "text", text: result }] };
  }
);

// ═══════════════════════════════════════════════════════════════════════════════
// NETWORK & GAS
// ═══════════════════════════════════════════════════════════════════════════════

server.tool(
  "get_network_config",
  "Get complete fhEVM network configuration for Sepolia, Ethereum mainnet, or localhost. Returns chain IDs, all contract addresses, relayer URLs, and SDK initialization code.",
  {
    network: z.string().default("sepolia").describe("Network name: sepolia, ethereum, or localhost"),
  },
  async (args) => {
    const networkName = (args.network as string) || "sepolia";
    let net;
    try {
      net = getNetwork(networkName);
    } catch (e) {
      return {
        content: [{
          type: "text",
          text: `❌ ${String(e)}\n\nAvailable networks: ${Object.keys(NETWORKS).join(", ")}`,
        }],
      };
    }

    const text = [
      `## Network Config: ${net.name}`,
      "",
      `| Parameter | Value |`,
      `|---|---|`,
      `| **Chain ID** | \`${net.chainId}\` |`,
      `| **RPC URL** | \`${net.rpcUrl}\` |`,
      `| **Relayer URL** | \`${net.relayerUrl}\` |`,
      `| **Gateway Chain ID** | \`${net.gatewayChainId}\` |`,
      `| **ACL Contract** | \`${net.contracts.aclContractAddress}\` |`,
      `| **KMS Verifier** | \`${net.contracts.kmsContractAddress}\` |`,
      `| **Input Verifier** | \`${net.contracts.inputVerifierContractAddress}\` |`,
      `| **Decryption Verifier** | \`${net.contracts.verifyingContractAddressDecryption}\` |`,
      `| **Input Verification** | \`${net.contracts.verifyingContractAddressInputVerification}\` |`,
      net.blockExplorer ? `| **Block Explorer** | ${net.blockExplorer} |` : "",
      net.faucet ? `| **Faucet** | ${net.faucet} |` : "",
      "",
      "### SDK Quickstart (recommended)",
      "```typescript",
      `import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk";`,
      `const instance = await createInstance(SepoliaConfig);`,
      "```",
      "",
      "### Manual SDK Init",
      "```typescript",
      `import { createInstance } from "@zama-fhe/relayer-sdk";`,
      `const instance = await createInstance({`,
      `  aclContractAddress:               "${net.contracts.aclContractAddress}",`,
      `  kmsContractAddress:               "${net.contracts.kmsContractAddress}",`,
      `  inputVerifierContractAddress:     "${net.contracts.inputVerifierContractAddress}",`,
      `  verifyingContractAddressDecryption:        "${net.contracts.verifyingContractAddressDecryption}",`,
      `  verifyingContractAddressInputVerification: "${net.contracts.verifyingContractAddressInputVerification}",`,
      `  chainId:        ${net.chainId},`,
      `  gatewayChainId: ${net.gatewayChainId},`,
      `  network:    "${net.rpcUrl}",`,
      `  relayerUrl: "${net.relayerUrl}",`,
      `});`,
      "```",
      "",
      "### Solidity Config",
      "```solidity",
      networkName === "sepolia"
        ? `import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";\ncontract MyContract is SepoliaFHEVMConfig { ... }`
        : networkName === "ethereum"
          ? `import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";\ncontract MyContract is ZamaEthereumConfig { ... }`
          : `// Local/Hardhat — no config needed, @fhevm/hardhat-plugin injects it\ncontract MyContract { ... }`,
      "```",
    ].join("\n");

    return { content: [{ type: "text", text: text }] };
  }
);

server.tool(
  "estimate_fhe_gas",
  "Get gas cost estimates and optimization tips for fhEVM operations. Explains the two-layer cost model (L1 EVM gas + coprocessor compute).",
  {
    operation: z
      .enum(["add", "sub", "mul", "div", "compare", "select", "fromExternal", "requestDecryption", "allowThis", "allow", "overview"])
      .describe("FHE operation to estimate gas for, or 'overview' for the full cost table"),
  },
  async (args) => {
    const op = args.operation as string;

    const costs: Record<string, string> = {
      overview: `## fhEVM Gas Cost Model

fhEVM has a **two-layer cost model**:

| Layer | What you pay | When |
|---|---|---|
| **L1 EVM** | Handle storage, ACL writes, calldata | Every tx |
| **Coprocessor** | Actual TFHE arithmetic (off-chain) | Async, currently subsidized on testnet |

### Relative L1 On-Chain Gas Costs (euint64)

| Operation | Relative Cost | Notes |
|---|---|---|
| \`FHE.fromExternal()\` | ●●●● High | Verifies ZK proof |
| \`FHE.requestDecryption()\` | ●●●● High | Emits full ciphertext handles |
| \`FHE.allow()\` | ●●● Medium | Persistent ACL write |
| \`FHE.allowThis()\` | ●●● Medium | Persistent ACL write |
| \`FHE.allowTransient()\` | ●● Low | Transient storage (EIP-1153) |
| \`FHE.add/sub()\` | ● Minimal | Only emits event + handle |
| \`FHE.mul()\` | ● Minimal | Only emits event + handle |
| \`FHE.select()\` | ● Minimal | Only emits event + handle |
| \`FHE.eq/ne/lt/ge()\` | ● Minimal | Only emits event + handle |

### Key Optimization Strategies

1. **Use FHE.allowTransient() over FHE.allow()** when passing handles within one tx (saves ~10k gas per call)
2. **Pack multiple encrypted inputs** into one proof (one \`fromExternal\` call validates all)
3. **Avoid redundant ACL grants** — if sender and receiver are the same, one FHE.allow() is enough
4. **Minimize FHE.requestDecryption()** — it's expensive and async; use client-side re-encrypt when possible
5. **Batch state writes** — avoid multiple individual assignments when one FHE.select() works`,

      add: `## FHE.add Gas Cost\n\n\`FHE.add(a, b)\` — Low on-chain gas\n\nThe operation only emits an event. Actual FHE addition is done by the coprocessor.\n\n**Optimization:** Chain additions:\n\`\`\`solidity\neuint64 total = FHE.add(FHE.add(a, b), c); // one ACL write\nFHE.allowThis(total);\n\`\`\``,

      select: `## FHE.select Gas Cost\n\n\`FHE.select(condition, a, b)\` — Low on-chain gas.\n\n**Always use instead of if(ebool):**\n\`\`\`solidity\nebool ok = FHE.ge(balance, amount);\neuint64 result = FHE.select(ok, FHE.sub(balance, amount), balance);\n\`\`\``,

      fromExternal: `## FHE.fromExternal Gas Cost\n\nHighest on-chain gas — verifies ZK proof.\n\n**Pack multiple values into one proof:**\n\`\`\`typescript\ninput.add64(amount1); input.add64(amount2); input.addBool(flag);\nconst { handles, inputProof } = await input.encrypt(); // one proof for all\n\`\`\``,

      allowThis: `## FHE.allowThis Gas Cost\n\nMedium gas (persistent ACL storage write). Must be called after every assignment.\n\n**Use FHE.allowTransient() for same-tx passes:**\n\`\`\`solidity\nFHE.allowTransient(handle, address(otherContract)); // cheaper\nFHE.allowThis(storedHandle); // required for cross-tx\n\`\`\``,

      requestDecryption: `## FHE.requestDecryption Gas Cost\n\nHigh gas. Use only when contract needs the plaintext value.\n\n**Prefer client-side re-encryption** when user just needs to read their own data:\n\`\`\`typescript\n// ✅ Cheaper: client-side re-encryption\nconst balance = await instance.reencrypt(handle, privKey, pubKey, sig, contract, user);\n\`\`\``,
    };

    const text = costs[op] ?? costs["overview"];
    return { content: [{ type: "text", text: text }] };
  }
);

// ═══════════════════════════════════════════════════════════════════════════════
// TUTORIALS & LEARNING
// ═══════════════════════════════════════════════════════════════════════════════

server.tool(
  "get_fhevm_tutorial",
  "Step-by-step tutorials for fhEVM development. Topics: quickstart (10-min intro), first-contract, confidential-token, encrypted-voting, frontend-setup, re-encryption, on-chain-decryption, testing, deployment, openzeppelin.",
  tutorialSchema.shape,
  async (args) => {
    const result = getFhevmTutorial(tutorialSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "explain_fhe_type",
  "Deep explanation of any fhEVM encrypted type: euint8/16/32/64/128/256, ebool, eaddress, eint8/16/32/64. Covers when to use it, imports, full usage examples, casting rules, gas cost. Use 'all' for the complete type reference table.",
  fheTypeSchema.shape,
  async (args) => {
    const result = explainFheType(fheTypeSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "explain_coprocessor",
  "Explains the fhEVM coprocessor/gateway architecture. Aspects: overview, architecture (diagram), async-flow (how operations complete), gas-model (two-layer costs), mock-mode (Hardhat mock vs Sepolia differences).",
  coprocessorSchema.shape,
  async (args) => {
    const result = explainCoprocessor(coprocessorSchema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "explain_erc7984",
  "Deep reference for ERC-7984 (Confidential Fungible Token standard) and OpenZeppelin Confidential Contracts. Topics: overview (what ERC-7984 is and why it matters), interface (IConfidentialERC20 full spec), oz-contracts (ConfidentialERC20Mintable/WithErrors/Votes/VestingWallet), wrap-unwrap (ERC-20 ↔ confidential token with Gateway callback), events (PLACEHOLDER pattern — why amounts must not appear in logs), testing (mock + Sepolia patterns), migration (ERC-20 → ERC-7984 step by step), all (full reference). Use generate_confidential_contract with pattern='erc7984' to get a deployable implementation.",
  erc7984Schema.shape,
  async (args) => {
    const result = explainErc7984(erc7984Schema.parse(args));
    return { content: [{ type: "text", text: result }] };
  }
);

// ═══════════════════════════════════════════════════════════════════════════════
// Start server
// ═══════════════════════════════════════════════════════════════════════════════

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write("[fhevm-mcp] v2.2.6 — 32 tools ready. Start with list_tools() or setup_mcp_config().\n");
}

main().catch((err) => {
  process.stderr.write(`[fhevm-mcp] Fatal error: ${err}\n`);
  process.exit(1);
});
