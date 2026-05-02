import { z } from "zod";
import { JsonRpcProvider, Contract } from "ethers";
import { getNetwork } from "../config/networks.js";

export const checkAclSchema = z.object({
  handle: z.string().describe("The bytes32 ciphertext handle to check (0x...)"),
  address: z.string().describe("The address to check permissions for (contract or EOA)"),
  network: z.string().default("sepolia"),
});

const ACL_ABI = [
  "function isAllowed(bytes32 handle, address account) external view returns (bool)",
  "function isPersistentlyAllowed(bytes32 handle, address account) external view returns (bool)",
  "function allowedForDecryption(bytes32 handle) external view returns (bool)",
];

export async function checkAclPermission(input: z.infer<typeof checkAclSchema>): Promise<string> {
  const { handle, address, network: networkName } = input;

  let net;
  try {
    net = getNetwork(networkName);
  } catch (e) {
    return `❌ ${String(e)}`;
  }

  if (net.contracts.aclContractAddress === "0x0000000000000000000000000000000000000000") {
    return [
      "## ℹ️ ACL Check — Local Network",
      "",
      "ACL checks are not available on localhost (Hardhat mock mode).",
      "In mock mode, all ACL permissions are simulated and always pass.",
      "",
      "To check ACL on a real network, use `--network sepolia`.",
    ].join("\n");
  }

  const provider = new JsonRpcProvider(net.rpcUrl);
  const acl = new Contract(net.contracts.aclContractAddress, ACL_ABI, provider);

  let isAllowed = false;
  let isPersistent = false;
  let isDecryptable = false;
  let error = "";

  try {
    [isAllowed, isPersistent, isDecryptable] = await Promise.all([
      acl.isAllowed(handle, address).catch(() => false) as Promise<boolean>,
      acl.isPersistentlyAllowed(handle, address).catch(() => false) as Promise<boolean>,
      acl.allowedForDecryption(handle).catch(() => false) as Promise<boolean>,
    ]);
  } catch (err) {
    error = String(err);
  }

  if (error) {
    return [
      "## ❌ ACL Check Failed",
      "",
      `**Error:** ${error}`,
      "",
      "Check that the handle is a valid 32-byte hex string and the network is correct.",
    ].join("\n");
  }

  const status = isAllowed || isPersistent ? "✅ ALLOWED" : "❌ NOT ALLOWED";

  const lines = [
    `## ACL Permission Check: ${status}`,
    "",
    `**Handle:** \`${handle}\`  `,
    `**Address:** \`${address}\`  `,
    `**Network:** ${net.name}`,
    `**ACL Contract:** \`${net.contracts.aclContractAddress}\``,
    "",
    "| Permission | Status |",
    "|---|---|",
    `| Allowed (any) | ${isAllowed ? "✅ Yes" : "❌ No"} |`,
    `| Persistently Allowed | ${isPersistent ? "✅ Yes" : "❌ No"} |`,
    `| Allowed for Decryption | ${isDecryptable ? "✅ Yes" : "❌ No"} |`,
    "",
  ];

  if (!isAllowed && !isPersistent) {
    lines.push(
      "### Fix: Grant ACL Permission",
      "",
      "In the contract that created this ciphertext, add the appropriate allow call:",
      "",
      "```solidity",
      "// After creating or modifying the encrypted value:",
      "FHE.allowThis(myEncryptedValue);        // allow THIS contract to use it",
      `FHE.allow(myEncryptedValue, ${address !== "0x..." ? `address(${address})` : "targetAddress"}); // allow specific address`,
      "",
      "// For passing to another contract in the same tx:",
      "FHE.allowTransient(myEncryptedValue, address(otherContract));",
      "```",
      "",
      "**Remember:** ACL permissions must be granted EVERY TIME you reassign an encrypted variable.",
      "After `_balances[user] = FHE.add(...)`, you must call `FHE.allowThis(_balances[user])` again."
    );
  } else if (isAllowed && !isDecryptable) {
    lines.push(
      "### Note",
      "This address can USE the ciphertext in FHE operations, but cannot publicly DECRYPT it.",
      "For public decryption, call `FHE.makePubliclyDecryptable(handle)` or `FHE.requestDecryption()`."
    );
  } else {
    lines.push("### Status: Permissions are correctly set ✅");
  }

  return lines.join("\n");
}

export const explainAclSchema = z.object({
  scenario: z.enum([
    "balance-mapping",
    "transfer",
    "allowance",
    "cross-contract",
    "public-decryption",
    "transient",
  ]).describe("ACL scenario to explain"),
});

export function explainAcl(input: z.infer<typeof explainAclSchema>): string {
  const scenarios: Record<string, string> = {
    "balance-mapping": `## ACL Pattern: Encrypted Balance Mapping

\`\`\`solidity
mapping(address => euint64) private _balances;

function deposit(externalEuint64 enc, bytes calldata proof) external {
    euint64 amount = FHE.fromExternal(enc, proof);

    // Initialize if first deposit
    if (euint64.unwrap(_balances[msg.sender]) == 0) {
        _balances[msg.sender] = FHE.asEuint64(0);
    }

    _balances[msg.sender] = FHE.add(_balances[msg.sender], amount);

    // ✅ REQUIRED after every assignment:
    FHE.allowThis(_balances[msg.sender]);   // contract can use it next tx
    FHE.allow(_balances[msg.sender], msg.sender); // user can re-encrypt it
}
\`\`\``,

    transfer: `## ACL Pattern: Transfer Between Addresses

\`\`\`solidity
function _transfer(address from, address to, euint64 amount) internal {
    ebool ok = FHE.ge(_balances[from], amount);
    _balances[from] = FHE.select(ok, FHE.sub(_balances[from], amount), _balances[from]);
    _balances[to]   = FHE.select(ok, FHE.add(_balances[to], amount),   _balances[to]);

    // ✅ Re-grant for BOTH sender and recipient after transfer
    FHE.allowThis(_balances[from]);
    FHE.allow(_balances[from], from);  // sender keeps read access

    FHE.allowThis(_balances[to]);
    FHE.allow(_balances[to], to);      // recipient gets read access
}
\`\`\``,

    allowance: `## ACL Pattern: Encrypted Allowances

\`\`\`solidity
mapping(address => mapping(address => euint64)) private _allowances;

function approve(address spender, externalEuint64 enc, bytes calldata proof) external {
    euint64 amount = FHE.fromExternal(enc, proof);
    _allowances[msg.sender][spender] = amount;

    FHE.allowThis(_allowances[msg.sender][spender]);        // contract uses it in transferFrom
    FHE.allow(_allowances[msg.sender][spender], spender);   // spender can check their limit
    FHE.allow(_allowances[msg.sender][spender], msg.sender); // owner can also see it
}
\`\`\``,

    "cross-contract": `## ACL Pattern: Cross-Contract Encrypted Values

\`\`\`solidity
// Contract A passes an encrypted value to Contract B
function passToRouter(euint64 amount, address routerAddress) external {
    // Transient: B can use it only in this tx
    FHE.allowTransient(amount, routerAddress);
    IRouter(routerAddress).receiveEncrypted(amount);
}

// Contract B receives it
interface IRouter {
    function receiveEncrypted(euint64 amount) external;
}
\`\`\``,

    "public-decryption": `## ACL Pattern: Public Decryption via Gateway

\`\`\`solidity
function revealResult() external {
    // Allow anyone to decrypt (makes value public forever)
    FHE.makePubliclyDecryptable(_result);

    // OR: request async decryption with callback
    bytes32[] memory handles = new bytes32[](1);
    handles[0] = euint64.unwrap(_result);
    FHE.requestDecryption(handles, this.onDecrypt.selector);
}

function onDecrypt(
    uint256 requestId,
    bytes memory cleartexts,
    bytes memory proof
) public returns (bool) {
    FHE.checkSignatures(requestId, cleartexts, proof);
    uint64 plainResult = abi.decode(cleartexts, (uint64));
    revealedResult = plainResult;
    return true;
}
\`\`\``,

    transient: `## ACL Pattern: Transient Allowance (Same-TX Only)

\`\`\`solidity
// Use transient for gas savings when passing handles within one transaction
function swap(euint64 tokenIn) external {
    // ✅ Cheaper than FHE.allow() — only valid this tx
    FHE.allowTransient(tokenIn, address(poolContract));
    poolContract.executeSwap(tokenIn, msg.sender);
}

// In pool contract:
function executeSwap(euint64 amount, address user) external {
    // amount is accessible because of allowTransient above
    euint64 out = FHE.mul(amount, FHE.asEuint64(exchangeRate));
    _balances[user] = FHE.add(_balances[user], out);
    FHE.allowThis(_balances[user]);
    FHE.allow(_balances[user], user);
}
\`\`\``,
  };

  return scenarios[input.scenario] ?? "Unknown scenario. Available: balance-mapping, transfer, allowance, cross-contract, public-decryption, transient";
}
