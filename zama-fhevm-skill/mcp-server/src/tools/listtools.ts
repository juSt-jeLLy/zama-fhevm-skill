export function listAllTools(): string {
  const tools = [
    {
      name: "list_tools",
      category: "Meta",
      description: "Lists all available fhEVM MCP tools with descriptions. You are here.",
      usage: "list_tools()",
    },

    // ── Wallet & Config ────────────────────────────────────────────────────
    {
      name: "setup_mcp_config",
      category: "Wallet & Config",
      description: "Generates the exact MCP config JSON to paste into your AI tool (Claude Desktop, Cursor, Windsurf, Codex, Cline). Shows where to put FHEVM_PRIVATE_KEY and FHEVM_RPC_URL.",
      usage: 'setup_mcp_config({ tool: "claude-desktop" })',
    },
    {
      name: "check_wallet_balance",
      category: "Wallet & Config",
      description: "Checks ETH balance on Sepolia. Auto-derives wallet address from FHEVM_PRIVATE_KEY in MCP config if no address provided.",
      usage: 'check_wallet_balance({ address: "0x..." })',
    },
    {
      name: "get_faucet_links",
      category: "Wallet & Config",
      description: "Returns all 5 active Sepolia ETH faucets with daily limits, requirements (GitHub account, mainnet balance, etc), and direct links.",
      usage: "get_faucet_links()",
    },

    // ── Protocol Addresses ─────────────────────────────────────────────────
    {
      name: "get_protocol_addresses",
      category: "Protocol Addresses",
      description: "Returns the full Sepolia fhEVM address book: core contracts (ACL, KMS, InputVerifier, GatewayContract), Zama tokens, all 8 confidential token wrappers, staking, governance, fee contracts.",
      usage: 'get_protocol_addresses({ network: "sepolia" })',
    },
    {
      name: "verify_on_etherscan",
      category: "Protocol Addresses",
      description: "Verifies a deployed contract on Etherscan using `npx hardhat verify`. Requires ETHERSCAN_API_KEY in MCP config env.",
      usage: 'verify_on_etherscan({ projectDir: "./my-project", contractAddress: "0x...", network: "sepolia" })',
    },
    {
      name: "watch_decryption_callback",
      category: "Protocol Addresses",
      description: "Returns a polling script + test pattern for waiting on FHE.requestDecryption() async callbacks. Shows how to detect when the gateway has fulfilled the decryption.",
      usage: 'watch_decryption_callback({ contractAddress: "0x..." })',
    },
    {
      name: "get_confidential_wrapper_code",
      category: "Protocol Addresses",
      description: "Returns complete TypeScript for interacting with any of the 8 Sepolia cToken wrappers (cUSDCMock, cUSDTMock, cWETHMock, etc): mint→wrap→transfer→balance flow.",
      usage: 'get_confidential_wrapper_code({ token: "cUSDCMock", action: "all" })',
    },

    // ── Project Setup ──────────────────────────────────────────────────────
    {
      name: "scaffold_fhevm_project",
      category: "Project Setup",
      description: "Creates a complete Hardhat project from a template — hardhat.config.ts (with evmVersion:cancun), contract, test, deploy script, package.json, .env.example. Templates: minimal, confidential-token, voting, auction.",
      usage: 'scaffold_fhevm_project({ template: "confidential-token", projectName: "my-app", network: "sepolia" })',
    },
    {
      name: "generate_hardhat_config",
      category: "Project Setup",
      description: "Generates a complete hardhat.config.ts with correct fhEVM settings. Options: networks (sepolia/mainnet/localhost), extras (etherscan verify, gas reporter, typechain), Solidity version.",
      usage: 'generate_hardhat_config({ networks: ["sepolia"], features: ["etherscan"] })',
    },
    {
      name: "generate_vite_config",
      category: "Project Setup",
      description: "Generates a Vite config with the required CORS headers for fhEVM WASM (Cross-Origin-Opener-Policy + Cross-Origin-Embedder-Policy). Without these headers the SDK silently fails.",
      usage: 'generate_vite_config({ framework: "react-ts" })',
    },
    {
      name: "check_dependencies",
      category: "Project Setup",
      description: "Reads package.json and checks all fhEVM dependencies for correctness — chai version (must be v4, not v5), plugin presence, ethers version, SDK packages.",
      usage: 'check_dependencies({ projectPath: "./my-project" })',
    },

    // ── Compile & Deploy ──────────────────────────────────────────────────
    {
      name: "compile_solidity",
      category: "Compile & Deploy",
      description: "Runs `npx hardhat compile` in the project directory. Returns compilation output with fhEVM-specific error explanations if it fails.",
      usage: 'compile_solidity({ projectDir: "./my-project" })',
    },
    {
      name: "deploy_contract",
      category: "Compile & Deploy",
      description: "Deploys a compiled contract using a Hardhat deploy script. Supports Sepolia (real) and localhost (Hardhat node). Returns deployed address + Etherscan link.",
      usage: 'deploy_contract({ projectDir: "./my-project", network: "sepolia", scriptPath: "scripts/deploy.ts" })',
    },
    {
      name: "run_hardhat_tests",
      category: "Compile & Deploy",
      description: "Runs Hardhat tests with fhEVM failure analysis. Supports mock mode (fast, local, synchronous) and Sepolia (real FHE, async). Returns results with fhEVM-specific failure explanations.",
      usage: 'run_hardhat_tests({ projectDir: "./my-project", network: "hardhat", testPattern: "*.test.ts" })',
    },

    // ── Contract Generation ───────────────────────────────────────────────
    {
      name: "generate_confidential_contract",
      category: "Code Generation",
      description: "Generates a complete production-ready fhEVM Solidity contract from a pattern. Patterns: token, vault, voting, auction, payroll, lending, identity, game. All ACL calls correct.",
      usage: 'generate_confidential_contract({ contractName: "SecretToken", pattern: "token", network: "sepolia" })',
    },
    {
      name: "generate_fhevm_test",
      category: "Code Generation",
      description: "Generates Hardhat test boilerplate for an fhEVM contract with correct encrypted input / re-encryption / mock decrypt patterns. Includes beforeEach setup and multiple test cases.",
      usage: 'generate_fhevm_test({ contractName: "SecretToken", functions: [{ name: "transfer", encrypted: true }] })',
    },
    {
      name: "generate_frontend_dapp",
      category: "Code Generation",
      description: "Generates a complete React/TypeScript frontend dApp with fhEVM SDK setup, correct Vite config, singleton instance pattern, balance reveal component, and transfer component.",
      usage: 'generate_frontend_dapp({ contractName: "SecretToken", contractAddress: "0x...", features: ["balance", "transfer"] })',
    },

    // ── Encryption & Reading ──────────────────────────────────────────────
    {
      name: "encrypt_value",
      category: "Encryption",
      description: "Generates complete frontend + Node.js encryption code for sending an encrypted value to a specific contract/function. Includes the full createEncryptedInput → encrypt() → pass to contract flow.",
      usage: 'encrypt_value({ value: "1000", type: "uint64", contractAddress: "0x...", userAddress: "0x..." })',
    },
    {
      name: "encrypt_multiple_values",
      category: "Encryption",
      description: "Generates code for packing multiple encrypted values into one input proof (gas efficient — one fromExternal() verifies all). Shows both frontend and Solidity sides.",
      usage: 'encrypt_multiple_values({ values: [{ name: "amount", type: "uint64" }, { name: "flag", type: "bool" }] })',
    },
    {
      name: "get_encrypted_balance",
      category: "Encryption",
      description: "Reads a ciphertext handle from a deployed contract and generates complete re-encryption frontend code (generateKeypair → createEIP712 → signTypedData → reencrypt).",
      usage: 'get_encrypted_balance({ contractAddress: "0x...", userAddress: "0x...", functionName: "balanceOf", network: "sepolia" })',
    },
    {
      name: "read_contract_state",
      category: "Encryption",
      description: "Calls any view function on a deployed contract and returns the result. Useful for reading public state, encrypted handles, booleans.",
      usage: 'read_contract_state({ contractAddress: "0x...", abi: [...], functionName: "totalSupply", args: [] })',
    },

    // ── ACL ───────────────────────────────────────────────────────────────
    {
      name: "check_acl_permission",
      category: "ACL",
      description: "Makes a live on-chain call to the ACL contract on Sepolia to check if an address has permission to use a ciphertext handle. Returns isAllowed, isPersistentlyAllowed, isDecryptable.",
      usage: 'check_acl_permission({ handle: "0x...", address: "0x...", network: "sepolia" })',
    },
    {
      name: "explain_acl_pattern",
      category: "ACL",
      description: "Returns production-ready Solidity code for a specific ACL scenario: balance-mapping, transfer, allowance, cross-contract, public-decryption, transient.",
      usage: 'explain_acl_pattern({ scenario: "transfer" })',
    },

    // ── Static Analysis & Errors ──────────────────────────────────────────
    {
      name: "verify_fhevm_contract",
      category: "Analysis",
      description: "Reads a Solidity file and performs static analysis for fhEVM bugs: missing FHE.allowThis(), unverified external inputs, if(ebool), wrong network config, encrypted divisors, uninitialized handles.",
      usage: 'verify_fhevm_contract({ contractPath: "./contracts/MyToken.sol", strictMode: true })',
    },
    {
      name: "decode_fhevm_error",
      category: "Analysis",
      description: "Decodes any fhEVM error message → root cause + exact fix. Covers 40+ patterns including all real Solidity custom errors from fhEVM source (InputLengthAbove64Bytes, HandlesAlreadySavedForRequestID, InvalidKMSSignatures, etc).",
      usage: 'decode_fhevm_error({ error: "ACL: Not allowed", context: "calling transfer()" })',
    },

    // ── Network & Gas ─────────────────────────────────────────────────────
    {
      name: "get_network_config",
      category: "Network",
      description: "Returns all fhEVM network addresses + SDK initialization code for Sepolia, Ethereum mainnet, or localhost. Includes ACL, KMS, InputVerifier, relayer URLs, chain IDs.",
      usage: 'get_network_config({ network: "sepolia" })',
    },
    {
      name: "estimate_fhe_gas",
      category: "Network",
      description: "Returns gas cost estimates and optimization tips for FHE operations. Operations: add, sub, mul, div, compare, select, fromExternal, requestDecryption, allowThis, allow, overview.",
      usage: 'estimate_fhe_gas({ operation: "overview" })',
    },

    // ── Learning & Tutorials ──────────────────────────────────────────────
    {
      name: "get_fhevm_tutorial",
      category: "Tutorials",
      description: "Step-by-step tutorial for a specific fhEVM topic. Topics: quickstart, first-contract, confidential-token, encrypted-voting, frontend-setup, re-encryption, on-chain-decryption, testing, deployment, openzeppelin.",
      usage: 'get_fhevm_tutorial({ topic: "quickstart" })',
    },
    {
      name: "explain_fhe_type",
      category: "Tutorials",
      description: "Explains an encrypted type in depth: when to use it, import syntax, usage examples, casting, gas cost, limits. Types: euint8/16/32/64/128/256, ebool, eaddress, eint8/16/32/64, all.",
      usage: 'explain_fhe_type({ type: "euint64" })',
    },
    {
      name: "explain_coprocessor",
      category: "Tutorials",
      description: "Explains the fhEVM coprocessor/gateway architecture: overview, architecture diagram, async operation flow, gas model, mock vs real mode comparison.",
      usage: 'explain_coprocessor({ aspect: "architecture" })',
    },
    {
      name: "explain_erc7984",
      category: "Tutorials",
      description: "Deep reference for ERC-7984 (Confidential Fungible Token standard) and OpenZeppelin Confidential Contracts. Topics: overview, interface (IConfidentialERC20), oz-contracts (Mintable/WithErrors/Votes/Vesting), wrap-unwrap (Gateway callback pattern), events (PLACEHOLDER pattern), testing, migration (ERC-20 → ERC-7984). Use topic='all' for the full reference.",
      usage: 'explain_erc7984({ topic: "overview" })',
    },
  ];

  const byCategory: Record<string, typeof tools> = {};
  for (const t of tools) {
    if (!byCategory[t.category]) byCategory[t.category] = [];
    byCategory[t.category].push(t);
  }

  const lines = [
    `## Zama fhEVM MCP Server — ${tools.length} Available Tools`,
    "",
    "This server gives AI agents real tools for building confidential smart contracts on Zama's fhEVM.",
    "",
  ];

  for (const [category, categoryTools] of Object.entries(byCategory)) {
    lines.push(`### ${category} (${categoryTools.length} tools)`);
    lines.push("");
    for (const t of categoryTools) {
      lines.push(`#### \`${t.name}\``);
      lines.push(t.description);
      lines.push(`> Example: \`${t.usage}\``);
      lines.push("");
    }
  }

  lines.push("---");
  lines.push(`**Total:** ${tools.length} tools across ${Object.keys(byCategory).length} categories`);
  lines.push("");
  lines.push("**Quick start:** Call `get_fhevm_tutorial({ topic: 'quickstart' })` to get started.");

  return lines.join("\n");
}
