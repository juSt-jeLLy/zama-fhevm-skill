# fhEVM Development — Claude Code Instructions

This project uses Zama's fhEVM for confidential smart contracts. Follow these rules precisely.

---

## MCP Server — 32 Tools Available (v2.2.6)

The `@just-jelly/mcp-server` is connected. Call these tools directly in chat. **Always start with `list_tools` if unsure.**

### Setup & Config Tools

#### `setup_mcp_config`
Generates the exact JSON config block for any AI tool.
```
"Show me how to connect the MCP server to Cursor"
"Generate my Claude Desktop config with my private key"
→ setup_mcp_config({ tool: "cursor" | "claude-desktop" | "windsurf" | "codex" | "cline" })
```
Output: ready-to-paste JSON showing exactly where `FHEVM_PRIVATE_KEY` and `FHEVM_RPC_URL` go.

#### `check_wallet_balance`
Checks ETH balance of the deployer wallet. Auto-derives address from `FHEVM_PRIVATE_KEY`.
```
"Do I have enough ETH to deploy?"
"What's my wallet address and balance?"
→ check_wallet_balance({ address?: "0x..." })  // address optional — uses FHEVM_PRIVATE_KEY if omitted
```

#### `get_faucet_links`
Returns all 5 Sepolia faucets with daily limits and requirements.
```
"I need testnet ETH"
"Where can I get Sepolia ETH?"
→ get_faucet_links()
```

### Protocol & Network Tools

#### `get_protocol_addresses`
Full Sepolia address book: ACL, KMS, InputVerifier, Zama tokens, all 8 confidential token wrappers (cUSDCMock, cUSDTMock, cWETHMock, cBRONMock, cZAMAMock, ctGBPMock, cXAUtMock, ctGBP), staking, governance, fees.
```
"What's the ACL contract address on Sepolia?"
"Show me all confidential token wrappers"
"Give me all protocol addresses"
→ get_protocol_addresses({ category?: "core" | "tokens" | "confidential-wrappers" | "staking" | "governance" | "all" })
```

#### `verify_on_etherscan`
Verifies deployed contract source on Etherscan. Requires `ETHERSCAN_API_KEY` in MCP config.
```
"Verify my deployed contract on Etherscan"
"Submit source code verification for 0x1234..."
→ verify_on_etherscan({ contractAddress: "0x...", contractName: "MyToken", constructorArgs?: ["arg1"] })
```

#### `watch_decryption_callback`
Generates a complete polling script + Hardhat test pattern for `FHE.requestDecryption()` async callbacks.
```
"How do I wait for my decryption callback?"
"Generate polling code for FHE.requestDecryption"
→ watch_decryption_callback({ contractAddress: "0x...", functionName: "requestReveal", callbackName: "onReveal" })
```

#### `get_confidential_wrapper_code`
Returns complete TypeScript for interacting with any Sepolia cToken wrapper: mint underlying → wrap → transfer → re-encrypt balance.
```
"How do I use cUSDCMock?"
"Give me code to wrap USDC on Sepolia"
→ get_confidential_wrapper_code({ token: "cUSDCMock" | "cUSDTMock" | "cWETHMock" | "cZAMAMock" })
```

### Project Setup Tools

#### `scaffold_fhevm_project`
Creates a complete Hardhat project on disk with contracts, tests, deploy scripts, and `hardhat.config.ts`.
```
"Create a new confidential token project called PrivateCoin"
"Start a new fhEVM auction project"
→ scaffold_fhevm_project({ projectName: "my-project", template: "minimal" | "confidential-token" | "voting" | "auction", outputDir?: "./my-project" })
```
Templates: `minimal` (bare bones), `confidential-token` (ERC-20 like), `voting` (blind vote), `auction` (sealed bid).

#### `generate_hardhat_config`
Generates a complete `hardhat.config.ts` with correct `evmVersion: "cancun"`, networks, and optional plugins.
```
"Generate a hardhat config for my project"
"Create hardhat.config.ts with Etherscan verification"
→ generate_hardhat_config({ networks: ["hardhat", "sepolia"], extras: ["verify", "gas-reporter"] })
```

#### `generate_vite_config`
Generates `vite.config.ts` with required CORS headers for fhEVM WASM (COEP/COOP) and Zod SDK exclusion.
```
"Create a Vite config for my fhEVM frontend"
→ generate_vite_config({ framework: "react" | "vanilla", port?: 3000 })
```

#### `check_dependencies`
Scans `package.json` for common fhEVM dependency errors (chai v5, missing plugin, wrong versions).
```
"Check my dependencies for fhEVM issues"
"Why are my tests broken?"
→ check_dependencies({ projectDir: "./my-project" })
```

### Compile & Deploy Tools

#### `compile_solidity`
Runs `npx hardhat compile` and returns fhEVM-specific error explanations for any failures.
```
"Compile my contracts"
"Why is my compilation failing?"
→ compile_solidity({ projectDir: "./my-project" })
```

#### `deploy_contract`
Deploys to Sepolia or localhost. `FHEVM_PRIVATE_KEY` from MCP config is automatically forwarded to Hardhat — no `.env` file needed.
```
"Deploy to Sepolia"
"Deploy my contract to localhost for testing"
→ deploy_contract({ projectDir: "./my-project", network: "sepolia" | "localhost", scriptPath?: "scripts/deploy.ts" })
```

#### `run_hardhat_tests`
Runs `npx hardhat test` with fhEVM-specific failure analysis.
```
"Run my tests"
"Run tests on Sepolia network"
→ run_hardhat_tests({ projectDir: "./my-project", network?: "hardhat" | "sepolia", testFile?: "test/MyToken.test.ts", grep?: "transfer" })
```

### Code Generation Tools

#### `generate_confidential_contract`
Generates a complete, production-ready Solidity contract for 9 patterns.
```
"Generate a confidential ERC-20 token"
"Create a blind auction contract"
"Generate an ERC-7984 confidential token"
→ generate_confidential_contract({
    pattern: "token" | "vault" | "voting" | "auction" | "payroll" | "lending" | "identity" | "game" | "erc7984",
    contractName: "MyToken",
    network: "sepolia" | "localhost"
  })
```

#### `generate_fhevm_test`
Generates a complete test file with encrypt/decrypt patterns for any contract.
```
"Generate tests for my ConfidentialToken contract"
→ generate_fhevm_test({ contractName: "ConfidentialToken", functions: ["mint", "transfer", "balanceOf"] })
```

#### `generate_frontend_dapp`
Generates a complete React dApp with wallet connection, balance display (re-encryption), and transfer UI.
```
"Generate a frontend for my token contract"
→ generate_frontend_dapp({ contractName: "MyToken", contractAddress: "0x...", features: ["balance", "transfer", "mint"] })
```

### Encryption Tools

#### `encrypt_value`
Generates complete frontend + Node.js code to encrypt a value for a specific contract function.
```
"How do I encrypt 1000 USDC for the deposit function?"
"Generate encryption code for euint64"
→ encrypt_value({ type: "uint64" | "uint32" | "uint8" | "bool" | "address", value: "1000", contractAddress: "0x...", userAddress: "0x..." })
```

#### `encrypt_multiple_values`
Generates code to pack multiple values into one proof (gas efficient).
```
"Encrypt amount and fee together in one proof"
→ encrypt_multiple_values({ values: [{ type: "uint64", value: "1000" }, { type: "uint64", value: "10" }], contractAddress: "0x..." })
```

#### `get_encrypted_balance`
Reads a ciphertext handle from a contract and generates the full re-encryption frontend code.
```
"How do I read the encrypted balance?"
"Generate code to reveal my balance"
→ get_encrypted_balance({ contractAddress: "0x...", userAddress: "0x...", functionName?: "balanceOf" })
```

#### `read_contract_state`
Calls any view function on a deployed contract and returns the result.
```
"Call balanceOf on my contract"
"Read the current winner of the auction"
→ read_contract_state({ contractAddress: "0x...", abi: [...], functionName: "balanceOf", args: ["0x..."] })
```

### ACL Tools

#### `check_acl_permission`
Live on-chain check: does this address have permission to use this ciphertext handle?
```
"Check if 0xABC has ACL access to handle 0x123"
→ check_acl_permission({ handle: "0x...", address: "0x...", network?: "sepolia" })
```

#### `explain_acl_pattern`
Returns production Solidity code for 6 ACL scenarios.
```
"How do I set up ACL for a multi-party contract?"
"Show me the cross-contract ACL pattern"
→ explain_acl_pattern({ pattern: "basic" | "multi-user" | "cross-contract" | "transient" | "public-decrypt" | "role-based" })
```

### Analysis & Error Tools

#### `verify_fhevm_contract`
Static analysis: scans your Solidity source for fhEVM bugs before deployment.
```
"Check my contract for fhEVM issues"
"Scan for missing ACL grants"
→ verify_fhevm_contract({ contractPath: "contracts/MyToken.sol" })
```
Checks: missing `FHE.allowThis()`, unverified external inputs, `if(ebool)` usage, uninitialized mappings, wrong evmVersion, chai v5.

#### `decode_fhevm_error`
Decodes any fhEVM error → root cause + exact fix. Covers 40+ patterns including all Solidity custom errors from fhEVM contracts.
```
"I'm getting ACL: Not allowed"
"What does InputLengthAbove64Bytes mean?"
"Decode this error: InvalidKMSSignatures"
→ decode_fhevm_error({ error: "ACL: Not allowed", context?: "during transfer" })
```

### Network & Gas Tools

#### `get_network_config`
All Sepolia/mainnet/localhost addresses + SDK initialization code.
```
"What's the ACL address on Sepolia?"
"Give me the network config for mainnet"
→ get_network_config({ network: "sepolia" | "mainnet" | "localhost" })
```

#### `estimate_fhe_gas`
Gas cost model for FHE operations + optimization strategies.
```
"How much gas does a confidential transfer cost?"
"Estimate gas for my contract's operations"
→ estimate_fhe_gas({ operations: ["add", "ge", "select", "fromExternal", "allowThis"], count?: 1 })
```

### Tutorial Tools

#### `get_fhevm_tutorial`
Step-by-step tutorials for every fhEVM concept.
```
"Walk me through building a confidential token"
"How does re-encryption work?"
"Tutorial on on-chain decryption"
→ get_fhevm_tutorial({ topic: "quickstart" | "confidential-token" | "voting" | "frontend" | "re-encryption" | "on-chain-decryption" | "testing" | "deployment" | "openzeppelin" })
```

#### `explain_fhe_type`
Deep reference for every FHE type with operations table, casting rules, and gas costs.
```
"Explain euint64"
"What operations can I do on ebool?"
"How do I cast between FHE types?"
→ explain_fhe_type({ type: "euint8" | "euint16" | "euint32" | "euint64" | "euint128" | "euint256" | "ebool" | "eaddress" })
```

#### `explain_coprocessor`
Architecture deep-dive: how the fhEVM coprocessor works, async flow, gas model, mock vs Sepolia.
```
"How does the fhEVM coprocessor work?"
"Why are FHE operations async?"
→ explain_coprocessor()
```

#### `explain_erc7984`
Deep-dive on ERC-7984 (Confidential Token Standard) and OpenZeppelin fhevm-contracts integration.
```
"What is ERC-7984?"
"How do I use OpenZeppelin ConfidentialERC20?"
"Show me the wrap/unwrap pattern for confidential tokens"
"How do I migrate an ERC-20 to ERC-7984?"
→ explain_erc7984({ topic: "overview" | "interface" | "oz-contracts" | "wrap-unwrap" | "events" | "testing" | "migration" })
```

#### `list_tools`
Lists all 32 tools with descriptions.
```
"What tools are available?"
→ list_tools()
```

---

## Critical Solidity Rules

### 1. FHE.allowThis() after every ciphertext assignment
```solidity
_balances[user] = FHE.add(_balances[user], amount);
FHE.allowThis(_balances[user]);       // REQUIRED — or next tx fails with ACL: Not allowed
FHE.allow(_balances[user], user);     // REQUIRED — or user can't read their balance
```

### 2. Convert external inputs before use
```solidity
euint64 amount = FHE.fromExternal(enc, proof);  // verify ZK proof + convert
```

### 3. Never if() on ebool — always FHE.select()
```solidity
ebool ok = FHE.ge(balance, amount);
euint64 result = FHE.select(ok, FHE.sub(balance, amount), balance);
```

### 4. Initialize mappings before first FHE op
```solidity
if (euint64.unwrap(_balances[user]) == 0) {
    _balances[user] = FHE.asEuint64(0);
    FHE.allowThis(_balances[user]);
    FHE.allow(_balances[user], user);
}
```

### 5. Required config
- `evmVersion: "cancun"` in hardhat.config.ts
- `is SepoliaFHEVMConfig` for Sepolia
- `@fhevm/hardhat-plugin` first import
- `chai@^4` (not v5)
- `FHEVM_PRIVATE_KEY` in MCP config env block

### 6. FHE.sub wraps — always guard
```solidity
ebool ok = FHE.ge(balance, amount);
balance = FHE.select(ok, FHE.sub(balance, amount), balance);
```

---

## Error → MCP Tool Quick Reference

| Error | Tool to Call |
|---|---|
| Any error message | `decode_fhevm_error({ error: "..." })` |
| `ACL: Not allowed` | `explain_acl_pattern` → `verify_fhevm_contract` |
| `Zero handle not allowed` | `decode_fhevm_error` → fix mapping init |
| `InputLengthAbove64Bytes` | `decode_fhevm_error` → fix input.add*() type |
| `InvalidKMSSignatures` | `decode_fhevm_error` → regenerate proof |
| `FHEVM_PRIVATE_KEY not set` | `setup_mcp_config` |
| Callback never called | `watch_decryption_callback` |
| WASM load fails | `generate_vite_config` |
| Low ETH balance | `check_wallet_balance` → `get_faucet_links` |
| Need contract address | `get_protocol_addresses` |
| Verify on Etherscan | `verify_on_etherscan` |
| Dependency issues | `check_dependencies` |
| Unknown pattern | `get_fhevm_tutorial` → `explain_fhe_type` |
