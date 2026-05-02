import { z } from "zod";

// ── generate_frontend_dapp ────────────────────────────────────────────────────

export const frontendDappSchema = z.object({
  contractName: z.string().describe("Name of the deployed contract"),
  contractAddress: z.string().default("0xYOUR_CONTRACT_ADDRESS").describe("Deployed contract address on Sepolia"),
  features: z.array(z.enum([
    "balance",
    "transfer",
    "deposit",
    "voting",
    "dark-mode",
  ])).default(["balance", "transfer"]).describe("Features to include in the dApp"),
});

export function generateFrontendDapp(input: z.infer<typeof frontendDappSchema>): string {
  const { contractName, contractAddress, features } = input;

  return [
    `## Generated Frontend dApp: ${contractName}`,
    "",
    "### 1. Install dependencies",
    "",
    "```bash",
    "npm create vite@latest my-fhevm-app -- --template react-ts",
    "cd my-fhevm-app",
    "npm install @zama-fhe/relayer-sdk ethers",
    "```",
    "",
    "### 2. vite.config.ts (REQUIRED — WASM needs special headers)",
    "",
    "```typescript",
    "import { defineConfig } from 'vite';",
    "import react from '@vitejs/plugin-react';",
    "",
    "export default defineConfig({",
    "  plugins: [react()],",
    "  optimizeDeps: {",
    "    exclude: ['@zama-fhe/relayer-sdk'], // don't pre-bundle WASM",
    "  },",
    "  server: {",
    "    headers: {",
    "      'Cross-Origin-Opener-Policy': 'same-origin',",
    "      'Cross-Origin-Embedder-Policy': 'require-corp',",
    "    },",
    "  },",
    "});",
    "```",
    "",
    "### 3. src/utils/fhevm.ts — Singleton instance",
    "",
    "```typescript",
    "import { createInstance, SepoliaConfig, type FhevmInstance } from '@zama-fhe/relayer-sdk';",
    "",
    "let _instance: FhevmInstance | null = null;",
    "",
    "export async function getFhevmInstance(): Promise<FhevmInstance> {",
    "    if (!_instance) {",
    "        _instance = await createInstance(SepoliaConfig);",
    "    }",
    "    return _instance;",
    "}",
    "```",
    "",
    "### 4. src/hooks/useContract.ts",
    "",
    "```typescript",
    "import { BrowserProvider, Contract, JsonRpcSigner } from 'ethers';",
    "import { useState, useEffect } from 'react';",
    "import ABI from '../abi/" + contractName + ".json';",
    "",
    `const CONTRACT_ADDRESS = '${contractAddress}';`,
    "",
    "export function useContract() {",
    "    const [contract, setContract] = useState<Contract | null>(null);",
    "    const [signer, setSigner] = useState<JsonRpcSigner | null>(null);",
    "    const [address, setAddress] = useState<string | null>(null);",
    "",
    "    async function connect() {",
    "        if (!window.ethereum) throw new Error('No wallet found');",
    "        const provider = new BrowserProvider(window.ethereum);",
    "        await provider.send('eth_requestAccounts', []);",
    "        const s = await provider.getSigner();",
    "        const addr = await s.getAddress();",
    "        setSigner(s);",
    "        setAddress(addr);",
    "        setContract(new Contract(CONTRACT_ADDRESS, ABI, s));",
    "    }",
    "",
    "    return { contract, signer, address, connect };",
    "}",
    "```",
    "",
    ...(features.includes("balance") ? [
      "### 5. src/components/EncryptedBalance.tsx",
      "",
      "```tsx",
      "import { useState } from 'react';",
      "import { getFhevmInstance } from '../utils/fhevm';",
      "import { useContract } from '../hooks/useContract';",
      "",
      "export function EncryptedBalance() {",
      "    const { contract, signer, address } = useContract();",
      "    const [balance, setBalance] = useState<string | null>(null);",
      "    const [loading, setLoading] = useState(false);",
      "",
      `    async function revealBalance() {`,
      "        if (!contract || !signer || !address) return;",
      "        setLoading(true);",
      "        try {",
      "            const handle = await contract.balanceOf(address);",
      "            if (!handle || handle === 0n) { setBalance('0'); return; }",
      "",
      "            const instance = await getFhevmInstance();",
      "            const { publicKey, privateKey } = instance.generateKeypair();",
      `            const eip712 = instance.createEIP712(publicKey, '${contractAddress}');`,
      "            const sig = await signer.signTypedData(",
      "                eip712.domain,",
      "                { Reencrypt: eip712.types.Reencrypt },",
      "                eip712.message",
      "            );",
      "            const value = await instance.reencrypt(",
      `                handle, privateKey, publicKey, sig, '${contractAddress}', address`,
      "            );",
      "            setBalance(value.toString());",
      "        } finally { setLoading(false); }",
      "    }",
      "",
      "    return (",
      "        <div>",
      "            <h3>Encrypted Balance</h3>",
      "            <p>{balance !== null ? `Balance: ${balance}` : 'Balance: hidden 🔒'}</p>",
      "            <button onClick={revealBalance} disabled={loading}>",
      "                {loading ? 'Decrypting...' : 'Reveal My Balance'}",
      "            </button>",
      "        </div>",
      "    );",
      "}",
      "```",
      "",
    ] : []),
    ...(features.includes("transfer") ? [
      "### Transfer component",
      "",
      "```tsx",
      "import { useState } from 'react';",
      "import { getFhevmInstance } from '../utils/fhevm';",
      "import { useContract } from '../hooks/useContract';",
      "",
      "export function Transfer() {",
      "    const { contract, address } = useContract();",
      "    const [to, setTo] = useState('');",
      "    const [amount, setAmount] = useState('');",
      "    const [loading, setLoading] = useState(false);",
      "    const [status, setStatus] = useState('');",
      "",
      "    async function send() {",
      "        if (!contract || !address) return;",
      "        setLoading(true); setStatus('Encrypting...');",
      "        try {",
      "            const instance = await getFhevmInstance();",
      `            const input = instance.createEncryptedInput('${contractAddress}', address);`,
      "            input.add64(BigInt(amount));",
      "            const { handles, inputProof } = await input.encrypt();",
      "            setStatus('Sending transaction...');",
      "            const tx = await contract.transfer(to, handles[0], inputProof);",
      "            await tx.wait();",
      "            setStatus('Transfer complete!');",
      "        } catch (e: any) {",
      "            setStatus(`Error: ${e.message}`);",
      "        } finally { setLoading(false); }",
      "    }",
      "",
      "    return (",
      "        <div>",
      "            <h3>Transfer</h3>",
      "            <input placeholder='Recipient address' value={to} onChange={e => setTo(e.target.value)} />",
      "            <input placeholder='Amount' type='number' value={amount} onChange={e => setAmount(e.target.value)} />",
      "            <button onClick={send} disabled={loading}>{loading ? 'Sending...' : 'Transfer'}</button>",
      "            {status && <p>{status}</p>}",
      "        </div>",
      "    );",
      "}",
      "```",
      "",
    ] : []),
    "### Next steps",
    "1. Copy your contract ABI to `src/abi/" + contractName + ".json`",
    "2. Update CONTRACT_ADDRESS with your deployed address",
    "3. Add MetaMask / wallet connection",
    "4. Run: `npm run dev`",
  ].join("\n");
}

// ── generate_hardhat_config ───────────────────────────────────────────────────

export const hardhatConfigSchema = z.object({
  networks: z.array(z.enum(["sepolia", "mainnet", "localhost", "hardhat"])).default(["sepolia", "hardhat"]),
  features: z.array(z.enum(["etherscan", "gas-reporter", "solhint", "typechain"])).default([]),
  solidityVersion: z.string().default("0.8.28"),
});

export function generateHardhatConfig(input: z.infer<typeof hardhatConfigSchema>): string {
  const { networks, features, solidityVersion } = input;

  const hasEtherscan = features.includes("etherscan");
  const hasGasReporter = features.includes("gas-reporter");
  const hasTypechain = features.includes("typechain");

  const imports = [
    `import "@fhevm/hardhat-plugin"; // ← MUST be first import`,
    `import "@nomicfoundation/hardhat-ethers";`,
    hasEtherscan ? `import "@nomicfoundation/hardhat-verify";` : null,
    hasGasReporter ? `import "hardhat-gas-reporter";` : null,
    hasTypechain ? `import "@typechain/hardhat";` : null,
    `import { HardhatUserConfig } from "hardhat/config";`,
    `import * as dotenv from "dotenv";`,
    `dotenv.config();`,
  ].filter(Boolean).join("\n");

  const networkConfigs = networks.map((n) => {
    if (n === "sepolia") {
      return `    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "https://eth-sepolia.public.blastapi.io",
      accounts: process.env.PRIVATE_KEY ? [\`0x\${process.env.PRIVATE_KEY.replace(/^0x/, "")}\`] : [],
      chainId: 11155111,
    },`;
    }
    if (n === "mainnet") {
      return `    mainnet: {
      url: process.env.MAINNET_RPC_URL || "https://eth-mainnet.public.blastapi.io",
      accounts: process.env.PRIVATE_KEY ? [\`0x\${process.env.PRIVATE_KEY.replace(/^0x/, "")}\`] : [],
      chainId: 1,
    },`;
    }
    return null;
  }).filter(Boolean).join("\n");

  const extraConfig = [
    hasEtherscan ? `  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY || "",
  },` : null,
    hasGasReporter ? `  gasReporter: {
    enabled: process.env.REPORT_GAS === "true",
    currency: "USD",
  },` : null,
  ].filter(Boolean).join("\n");

  return [
    "## Generated hardhat.config.ts",
    "",
    "```typescript",
    imports,
    "",
    "const config: HardhatUserConfig = {",
    "  solidity: {",
    `    version: "${solidityVersion}",`,
    "    settings: {",
    `      evmVersion: "cancun", // REQUIRED for fhEVM`,
    "      optimizer: { enabled: true, runs: 200 },",
    "    },",
    "  },",
    "  networks: {",
    "    hardhat: {},",
    networkConfigs,
    "  },",
    extraConfig,
    "};",
    "",
    "export default config;",
    "```",
    "",
    "### .env file",
    "",
    "```env",
    "PRIVATE_KEY=0x_your_deployer_private_key",
    "SEPOLIA_RPC_URL=https://eth-sepolia.public.blastapi.io",
    hasEtherscan ? "ETHERSCAN_API_KEY=your_api_key" : "",
    hasGasReporter ? "REPORT_GAS=true" : "",
    "```",
    "",
    "### Install dependencies",
    "",
    "```bash",
    "npm install --save-dev hardhat @fhevm/hardhat-plugin @fhevm/solidity",
    "npm install --save-dev @nomicfoundation/hardhat-ethers ethers",
    "npm install --save-dev typescript ts-node @types/node dotenv",
    "npm install --save-dev chai@^4 @types/chai",
    hasEtherscan ? "npm install --save-dev @nomicfoundation/hardhat-verify" : "",
    hasGasReporter ? "npm install --save-dev hardhat-gas-reporter" : "",
    hasTypechain ? "npm install --save-dev @typechain/hardhat typechain @typechain/ethers-v6" : "",
    "```",
  ].filter(s => s !== null).join("\n");
}

// ── generate_vite_config ──────────────────────────────────────────────────────

export const viteConfigSchema = z.object({
  framework: z.enum(["react", "react-ts", "vue", "vue-ts", "vanilla-ts"]).default("react-ts"),
  port: z.number().default(5173),
});

export function generateViteConfig(input: z.infer<typeof viteConfigSchema>): string {
  const isReact = input.framework.startsWith("react");
  const isTs = input.framework.endsWith("ts");

  return [
    "## Generated vite.config.ts for fhEVM dApp",
    "",
    "> The CORS headers are REQUIRED — fhEVM SDK uses WebAssembly with SharedArrayBuffer which needs cross-origin isolation.",
    "",
    "```typescript",
    `import { defineConfig } from "vite";`,
    isReact ? `import react from "@vitejs/plugin-react";` : `import vue from "@vitejs/plugin-vue";`,
    "",
    "export default defineConfig({",
    `  plugins: [${isReact ? "react()" : "vue()"}],`,
    "",
    "  // Exclude fhEVM SDK from Vite pre-bundling — it contains WASM",
    "  optimizeDeps: {",
    `    exclude: ["@zama-fhe/relayer-sdk"],`,
    "  },",
    "",
    "  server: {",
    `    port: ${input.port},`,
    "    // REQUIRED: SharedArrayBuffer (needed by WASM) requires these headers",
    "    headers: {",
    `      "Cross-Origin-Opener-Policy": "same-origin",`,
    `      "Cross-Origin-Embedder-Policy": "require-corp",`,
    "    },",
    "  },",
    "",
    "  // Same headers needed in production build preview",
    "  preview: {",
    "    headers: {",
    `      "Cross-Origin-Opener-Policy": "same-origin",`,
    `      "Cross-Origin-Embedder-Policy": "require-corp",`,
    "    },",
    "  },",
    "});",
    "```",
    "",
    "### Install",
    "```bash",
    `npm create vite@latest my-app -- --template ${input.framework}`,
    "cd my-app",
    isReact ? "npm install @vitejs/plugin-react" : "npm install @vitejs/plugin-vue",
    "npm install @zama-fhe/relayer-sdk ethers",
    "```",
    "",
    "### Verify WASM loads",
    "```typescript",
    `import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk";`,
    "",
    "// This must succeed without error",
    "const instance = await createInstance(SepoliaConfig);",
    `console.log("fhEVM ready:", !!instance);`,
    "```",
    "",
    "### If you get 'SharedArrayBuffer is not defined'",
    "Your server is not sending the CORS headers. Check:",
    "1. vite.config.ts has both `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy`",
    "2. If deploying to Vercel/Netlify, add headers in their config (vercel.json / _headers)",
    "",
    "**Vercel (vercel.json):**",
    "```json",
    `{`,
    `  "headers": [`,
    `    {`,
    `      "source": "/(.*)",`,
    `      "headers": [`,
    `        { "key": "Cross-Origin-Opener-Policy", "value": "same-origin" },`,
    `        { "key": "Cross-Origin-Embedder-Policy", "value": "require-corp" }`,
    `      ]`,
    `    }`,
    `  ]`,
    `}`,
    "```",
  ].join("\n");
}

// ── check_dependencies ────────────────────────────────────────────────────────

export const checkDepsSchema = z.object({
  projectPath: z.string().describe("Path to the project directory containing package.json"),
});

import * as fs from "node:fs/promises";
import * as path from "node:path";

export async function checkDependencies(input: z.infer<typeof checkDepsSchema>): Promise<string> {
  const pkgPath = path.join(input.projectPath, "package.json");

  let pkg: Record<string, any>;
  try {
    const raw = await fs.readFile(pkgPath, "utf-8");
    pkg = JSON.parse(raw);
  } catch {
    return `❌ Could not read package.json at: ${pkgPath}`;
  }

  const allDeps = {
    ...pkg.dependencies ?? {},
    ...pkg.devDependencies ?? {},
  };

  const issues: string[] = [];
  const ok: string[] = [];

  // Check chai version
  const chaiVersion = allDeps["chai"];
  if (chaiVersion) {
    if (chaiVersion.startsWith("5") || chaiVersion === "^5" || chaiVersion.includes("5.")) {
      issues.push("❌ **chai** — v5 detected. Must be `^4.2.0`. Run: `npm install chai@^4.2.0`");
    } else {
      ok.push("✅ chai version is compatible");
    }
  } else {
    issues.push("⚠️ **chai** not found — needed for tests. Run: `npm install --save-dev chai@^4.2.0`");
  }

  // Check fhEVM plugin
  if (allDeps["@fhevm/hardhat-plugin"]) {
    ok.push("✅ @fhevm/hardhat-plugin installed");
  } else {
    issues.push("❌ **@fhevm/hardhat-plugin** missing. Run: `npm install --save-dev @fhevm/hardhat-plugin`");
  }

  // Check fhEVM solidity
  if (allDeps["@fhevm/solidity"]) {
    ok.push("✅ @fhevm/solidity installed");
  } else {
    issues.push("❌ **@fhevm/solidity** missing. Run: `npm install --save-dev @fhevm/solidity`");
  }

  // Check ethers version
  const ethersVersion = allDeps["ethers"];
  if (ethersVersion) {
    if (ethersVersion.startsWith("5") || ethersVersion === "^5") {
      issues.push("⚠️ **ethers** — v5 detected. fhEVM works best with ethers v6. Consider upgrading: `npm install ethers@^6`");
    } else {
      ok.push("✅ ethers v6 installed");
    }
  } else {
    issues.push("⚠️ **ethers** not found — needed for contract interaction");
  }

  // Check hardhat
  if (allDeps["hardhat"]) {
    ok.push("✅ hardhat installed");
  } else {
    issues.push("❌ **hardhat** missing. Run: `npm install --save-dev hardhat`");
  }

  // Check for relayer SDK (frontend)
  if (allDeps["@zama-fhe/relayer-sdk"]) {
    ok.push("✅ @zama-fhe/relayer-sdk installed (frontend SDK)");
  }

  // Check hardhat-ethers
  if (allDeps["@nomicfoundation/hardhat-ethers"]) {
    ok.push("✅ @nomicfoundation/hardhat-ethers installed");
  } else {
    issues.push("⚠️ **@nomicfoundation/hardhat-ethers** missing. Run: `npm install --save-dev @nomicfoundation/hardhat-ethers`");
  }

  const result = [
    `## Dependency Check: ${pkg.name ?? "unknown"}`,
    "",
    `**Location:** \`${pkgPath}\``,
    "",
  ];

  if (issues.length === 0) {
    result.push("### ✅ All fhEVM dependencies look correct");
  } else {
    result.push(`### ❌ ${issues.length} issue(s) found`);
    result.push("");
    for (const issue of issues) {
      result.push(issue);
    }
  }

  if (ok.length > 0) {
    result.push("");
    result.push("### Passing checks");
    for (const item of ok) {
      result.push(item);
    }
  }

  return result.join("\n");
}
