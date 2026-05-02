/**
 * fhEVM instance management for server-side / Node.js usage.
 * The relayer-sdk is browser-first; here we initialise it with ethers
 * provider rather than window.ethereum.
 */

import { JsonRpcProvider, Wallet } from "ethers";
import { getNetwork, type NetworkConfig } from "../config/networks.js";

export interface FhevmContext {
  provider: JsonRpcProvider;
  wallet: Wallet;
  network: NetworkConfig;
  networkName: string;
}

let _context: FhevmContext | null = null;

/**
 * Initialize the fhEVM context for server-side operations.
 * Call this once before using any tool that needs on-chain access.
 */
export async function initFhevmContext(
  networkName: string,
  privateKey?: string,
  rpcUrlOverride?: string
): Promise<FhevmContext> {
  const network = getNetwork(networkName);
  const rpcUrl = rpcUrlOverride ?? network.rpcUrl;

  const provider = new JsonRpcProvider(rpcUrl);

  // Use provided key, env var, or generate a read-only ephemeral wallet
  const key =
    privateKey ??
    process.env.PRIVATE_KEY ??
    process.env.FHEVM_PRIVATE_KEY ??
    Wallet.createRandom().privateKey;

  const wallet = new Wallet(key, provider);

  _context = { provider, wallet, network, networkName };
  return _context;
}

export function getContext(): FhevmContext {
  if (!_context) {
    // Default to Sepolia without signing capability if never initialized
    const network = getNetwork("sepolia");
    const provider = new JsonRpcProvider(network.rpcUrl);
    const ephemeral = Wallet.createRandom();
    const wallet = new Wallet(ephemeral.privateKey, provider);
    _context = { provider, wallet, network, networkName: "sepolia" };
  }
  return _context as FhevmContext;
}

/**
 * Format a BigInt balance for display.
 */
export function formatBalance(value: bigint, decimals = 0): string {
  if (decimals === 0) return value.toString();
  const divisor = 10n ** BigInt(decimals);
  const whole = value / divisor;
  const frac = value % divisor;
  return `${whole}.${frac.toString().padStart(decimals, "0")}`;
}

/**
 * Resolve an address: if it looks like an ENS name, try to resolve it.
 */
export async function resolveAddress(addressOrEns: string): Promise<string> {
  const ctx = getContext();
  if (addressOrEns.startsWith("0x") && addressOrEns.length === 42) {
    return addressOrEns;
  }
  const resolved = await ctx.provider.resolveName(addressOrEns);
  if (!resolved) throw new Error(`Could not resolve ENS name: ${addressOrEns}`);
  return resolved;
}
