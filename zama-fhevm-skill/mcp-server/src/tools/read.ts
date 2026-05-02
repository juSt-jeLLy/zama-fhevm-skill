import { z } from "zod";
import { JsonRpcProvider, Contract } from "ethers";
import { getNetwork } from "../config/networks.js";

export const getBalanceSchema = z.object({
  contractAddress: z.string().describe("The confidential token contract address"),
  userAddress: z.string().describe("The address whose encrypted balance to retrieve"),
  network: z.string().default("sepolia"),
  abiFunction: z.string().default("balanceOf").describe("ABI function name that returns the encrypted handle"),
});

export const readStateSchema = z.object({
  contractAddress: z.string().describe("Contract address to read from"),
  functionName: z.string().describe("View function name to call"),
  args: z.array(z.string()).default([]).describe("Function arguments as strings"),
  abi: z.array(z.any()).optional().describe("Contract ABI as JSON array (uses minimal ABI if omitted)"),
  network: z.string().default("sepolia"),
});

export async function getEncryptedBalance(input: z.infer<typeof getBalanceSchema>): Promise<string> {
  const { contractAddress, userAddress, network: networkName, abiFunction } = input;

  let net;
  try {
    net = getNetwork(networkName);
  } catch (e) {
    return `❌ ${String(e)}`;
  }

  const provider = new JsonRpcProvider(net.rpcUrl);

  // Minimal ABI for reading encrypted handle
  const abi = [
    `function ${abiFunction}(address account) external view returns (bytes32)`,
  ];

  let handle: string;
  try {
    const contract = new Contract(contractAddress, abi, provider);
    handle = await contract[abiFunction](userAddress) as string;
  } catch (err) {
    return [
      "## ❌ Failed to Read Encrypted Balance",
      "",
      `**Error:** ${String(err)}`,
      "",
      "**Common causes:**",
      "- Wrong contractAddress or it's not deployed on this network",
      "- Wrong function name (check the contract ABI)",
      "- RPC connection issue",
    ].join("\n");
  }

  const isZero = handle === "0x" + "0".repeat(64);

  const lines = [
    "## Encrypted Balance Handle",
    "",
    `**Contract:** \`${contractAddress}\`  `,
    `**User:** \`${userAddress}\`  `,
    `**Network:** ${net.name}`,
    "",
    `**Handle (bytes32):** \`${handle}\``,
    isZero ? "\n⚠️ **Handle is zero** — this user has no balance yet or the balance was never initialized." : "",
    "",
    "### What This Handle Is",
    "This is NOT the balance — it's an encrypted pointer to the value stored in the coprocessor.",
    "To read the actual balance, the user must re-encrypt client-side (they are the only ones who can).",
    "",
    "### Frontend: Re-encrypt to Read Balance",
    "",
    "```typescript",
    `import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk";`,
    `import { BrowserProvider, Contract } from "ethers";`,
    "",
    "const provider = new BrowserProvider(window.ethereum);",
    "const signer = await provider.getSigner();",
    `const userAddress = "${userAddress}";`,
    "",
    "const instance = await createInstance(SepoliaConfig);",
    "",
    "// 1. Get the encrypted handle",
    `const contract = new Contract("${contractAddress}", abi, provider);`,
    `const handle = await contract.${abiFunction}(userAddress);`,
    "",
    "// 2. Generate ephemeral keypair + EIP-712 signature",
    "const { publicKey, privateKey } = instance.generateKeypair();",
    `const eip712 = instance.createEIP712(publicKey, "${contractAddress}");`,
    "const signature = await signer.signTypedData(",
    "    eip712.domain,",
    "    { Reencrypt: eip712.types.Reencrypt },",
    "    eip712.message",
    ");",
    "",
    "// 3. Re-encrypt via Gateway and decrypt locally",
    "const balance = await instance.reencrypt(",
    "    handle,",
    "    privateKey,",
    "    publicKey,",
    "    signature,",
    `    "${contractAddress}",`,
    "    userAddress",
    ");",
    "console.log('Balance:', balance.toString());",
    "```",
    "",
    `**Current handle value:** \`${handle}\``,
  ];

  return lines.join("\n");
}

export async function readContractState(input: z.infer<typeof readStateSchema>): Promise<string> {
  const { contractAddress, functionName, args, abi: userAbi, network: networkName } = input;

  let net;
  try {
    net = getNetwork(networkName);
  } catch (e) {
    return `❌ ${String(e)}`;
  }

  const provider = new JsonRpcProvider(net.rpcUrl);

  // Build ABI — either user-provided or infer a generic view function
  const abi = userAbi ?? [
    `function ${functionName}(${args.map((_, i) => `address arg${i}`).join(", ")}) external view returns (bytes32)`,
  ];

  let result: unknown;
  try {
    const contract = new Contract(contractAddress, abi, provider);
    result = await contract[functionName](...args);
  } catch (err) {
    return [
      `## ❌ Failed to Call \`${functionName}\``,
      "",
      `**Error:** ${String(err)}`,
      "",
      "If this function returns an encrypted type (`euintXX`, `ebool`, `eaddress`),",
      "the raw handle (`bytes32`) is returned. Use `get_encrypted_balance` for re-encryption guidance.",
    ].join("\n");
  }

  const resultStr = typeof result === "bigint" ? result.toString() : JSON.stringify(result, null, 2);

  return [
    `## Contract Read: \`${functionName}\``,
    "",
    `**Contract:** \`${contractAddress}\`  `,
    `**Network:** ${net.name}`,
    "",
    "**Result:**",
    "```",
    resultStr,
    "```",
    "",
    typeof result === "string" && result.startsWith("0x") && result.length === 66
      ? "This looks like a **bytes32 encrypted handle**. Use `get_encrypted_balance` to re-encrypt and read it."
      : "",
  ].join("\n");
}
