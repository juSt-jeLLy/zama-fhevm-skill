import { z } from "zod";
import { getNetwork } from "../config/networks.js";

export const encryptValueSchema = z.object({
  value: z.union([z.number(), z.string()]).describe("Plaintext value to encrypt (number or bigint string)"),
  type: z.enum(["uint8", "uint16", "uint32", "uint64", "uint128", "bool", "address"]).describe("Encrypted type to produce"),
  contractAddress: z.string().describe("The contract address this input is bound to (0x...)"),
  userAddress: z.string().describe("The msg.sender address that will submit the transaction (0x...)"),
  network: z.string().default("sepolia").describe("Network name (sepolia, localhost)"),
});

export type EncryptValueInput = z.infer<typeof encryptValueSchema>;

export async function encryptValue(input: EncryptValueInput): Promise<string> {
  const { value, type, contractAddress, userAddress, network: networkName } = input;

  // Validate addresses
  if (!contractAddress.startsWith("0x") || contractAddress.length !== 42) {
    return "❌ Invalid contractAddress — must be a 42-character hex string starting with 0x";
  }
  if (!userAddress.startsWith("0x") || userAddress.length !== 42) {
    return "❌ Invalid userAddress — must be a 42-character hex string starting with 0x";
  }

  let net;
  try {
    net = getNetwork(networkName);
  } catch (e) {
    return `❌ ${String(e)}`;
  }

  // Build code snippet explaining the encryption
  const bigValue = BigInt(value.toString());
  const solType = type === "bool" ? "externalEbool" : type === "address" ? "externalEaddress" : `externalE${type}`;
  const fheType = type === "bool" ? "ebool" : type === "address" ? "eaddress" : `e${type}`;
  const addMethod = type === "bool" ? "addBool" : type === "address" ? "addAddress" : `add${type.charAt(0).toUpperCase() + type.slice(1)}`;

  const lines = [
    `## Encryption Guide`,
    "",
    `**Value:** \`${bigValue}\`  `,
    `**Type:** \`${fheType}\` (Solidity) / \`${solType}\` (parameter)  `,
    `**Contract:** \`${contractAddress}\`  `,
    `**Sender:** \`${userAddress}\`  `,
    `**Network:** ${net.name} (Chain ID: ${net.chainId})`,
    "",
    "### Solidity Contract Side",
    "",
    "Your function must accept the external type + inputProof:",
    "```solidity",
    `function myFunction(${solType} encValue, bytes calldata inputProof) external {`,
    `    ${fheType} value = FHE.fromExternal(encValue, inputProof);`,
    `    // use value in FHE operations`,
    `    myStoredValue = value;`,
    `    FHE.allowThis(myStoredValue);`,
    `    FHE.allow(myStoredValue, msg.sender);`,
    "}",
    "```",
    "",
    "### Frontend: TypeScript Encryption Code",
    "",
    "```typescript",
    `import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk";`,
    `import { BrowserProvider, Contract } from "ethers";`,
    "",
    "// Initialize (do this once, cache the result)",
    "const instance = await createInstance(SepoliaConfig);",
    "",
    "// Get signer from wallet",
    "const provider = new BrowserProvider(window.ethereum);",
    "const signer = await provider.getSigner();",
    `// Verify userAddress matches: ${userAddress}`,
    "",
    "// Create and encrypt the input",
    `const input = instance.createEncryptedInput(`,
    `    "${contractAddress}",  // contract this input is for`,
    `    "${userAddress}"       // msg.sender that will call the function`,
    ");",
    `input.${addMethod}(${type === "bool" ? (bigValue ? "true" : "false") : bigValue + "n"});`,
    "const { handles, inputProof } = await input.encrypt();",
    "",
    "// Call your contract",
    `const contract = new Contract("${contractAddress}", abi, signer);`,
    "const tx = await contract.myFunction(",
    "    handles[0],   // the externalEuintXX handle",
    "    inputProof    // the ZK proof",
    ");",
    "await tx.wait();",
    "```",
    "",
    "### Node.js / Server-Side",
    "",
    "```typescript",
    `import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk/node";`,
    `import { Wallet, JsonRpcProvider } from "ethers";`,
    "",
    `const provider = new JsonRpcProvider("${net.rpcUrl}");`,
    `const wallet = new Wallet(process.env.PRIVATE_KEY!, provider);`,
    "",
    "const instance = await createInstance(SepoliaConfig);",
    `const input = instance.createEncryptedInput("${contractAddress}", wallet.address);`,
    `input.${addMethod}(${type === "bool" ? (bigValue ? "true" : "false") : bigValue + "n"});`,
    "const { handles, inputProof } = await input.encrypt();",
    "```",
    "",
    "### Key Rules",
    "- The proof is bound to **this exact contract + sender pair** — do not reuse across calls",
    "- Each `createEncryptedInput()` call generates a fresh proof",
    "- Pack multiple values into one input: `input.add64(amount); input.add64(fee);` → `handles[0]`, `handles[1]`",
  ];

  return lines.join("\n");
}

export const multiEncryptSchema = z.object({
  values: z.array(z.object({
    value: z.union([z.number(), z.string()]),
    type: z.enum(["uint8", "uint16", "uint32", "uint64", "uint128", "bool"]),
  })).describe("Multiple values to pack into one encrypted input"),
  contractAddress: z.string(),
  userAddress: z.string(),
});

export async function encryptMultiple(input: z.infer<typeof multiEncryptSchema>): Promise<string> {
  const { values, contractAddress, userAddress } = input;

  const addCalls = values.map(({ value, type }, i) => {
    const addMethod = type === "bool" ? "addBool" : `add${type.charAt(0).toUpperCase() + type.slice(1)}`;
    const v = BigInt(value.toString());
    return `input.${addMethod}(${type === "bool" ? !!v : v + "n"}); // handles[${i}]`;
  });

  const lines = [
    "## Multi-Value Encryption",
    "",
    "Pack multiple values into one encrypted input for gas efficiency:",
    "",
    "```typescript",
    `const input = instance.createEncryptedInput("${contractAddress}", "${userAddress}");`,
    ...addCalls,
    "const { handles, inputProof } = await input.encrypt();",
    "// inputProof covers ALL values above — pass once to the contract",
    "```",
    "",
    "### Corresponding Solidity",
    "",
    "```solidity",
    "function myFunction(",
    ...values.map(({ type }, i) => {
      const solType = type === "bool" ? "externalEbool" : `externalE${type}`;
      return `    ${solType} enc${i},`;
    }),
    "    bytes calldata inputProof",
    ") external {",
    ...values.map(({ type }, i) => {
      const fheType = type === "bool" ? "ebool" : `e${type}`;
      return `    ${fheType} val${i} = FHE.fromExternal(enc${i}, inputProof);`;
    }),
    "    // use val0, val1, ... in FHE operations",
    "}",
    "```",
  ];

  return lines.join("\n");
}
