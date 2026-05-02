export interface NetworkConfig {
  name: string;
  chainId: number;
  rpcUrl: string;
  relayerUrl: string;
  gatewayChainId: number;
  contracts: {
    aclContractAddress: string;
    kmsContractAddress: string;
    inputVerifierContractAddress: string;
    verifyingContractAddressDecryption: string;
    verifyingContractAddressInputVerification: string;
  };
  blockExplorer?: string;
  faucet?: string;
}

export const NETWORKS: Record<string, NetworkConfig> = {
  sepolia: {
    name: "Ethereum Sepolia",
    chainId: 11155111,
    rpcUrl: "https://eth-sepolia.public.blastapi.io",
    relayerUrl: "https://relayer.testnet.zama.cloud",
    gatewayChainId: 55815,
    contracts: {
      aclContractAddress: "0x687820221192C5B662b25367F70076A37bc79b6c",
      kmsContractAddress: "0x1364cBBf2cDF5032C47d8226a6f6FBD2AFCDacAC",
      inputVerifierContractAddress: "0xbc91f3daD1A5F19F8390c400196e58073B6a0BC4",
      verifyingContractAddressDecryption: "0xb6E160B1ff80D67Bfe90A85eE06Ce0A2613607D1",
      verifyingContractAddressInputVerification: "0x7048C39f048125eDa9d678AEbaDfB22F7900a29F",
    },
    blockExplorer: "https://sepolia.etherscan.io",
    faucet: "https://sepoliafaucet.com",
  },

  ethereum: {
    name: "Ethereum Mainnet",
    chainId: 1,
    rpcUrl: "https://eth.llamarpc.com",
    relayerUrl: "https://relayer.mainnet.zama.cloud",
    gatewayChainId: 55816,
    contracts: {
      aclContractAddress: "0x1234560000000000000000000000000000000001",
      kmsContractAddress: "0x1234560000000000000000000000000000000002",
      inputVerifierContractAddress: "0x1234560000000000000000000000000000000003",
      verifyingContractAddressDecryption: "0x1234560000000000000000000000000000000004",
      verifyingContractAddressInputVerification: "0x1234560000000000000000000000000000000005",
    },
    blockExplorer: "https://etherscan.io",
  },

  localhost: {
    name: "Local Hardhat Node",
    chainId: 31337,
    rpcUrl: "http://127.0.0.1:8545",
    relayerUrl: "http://127.0.0.1:7077",
    gatewayChainId: 31337,
    contracts: {
      aclContractAddress: "0x0000000000000000000000000000000000000000",
      kmsContractAddress: "0x0000000000000000000000000000000000000000",
      inputVerifierContractAddress: "0x0000000000000000000000000000000000000000",
      verifyingContractAddressDecryption: "0x0000000000000000000000000000000000000000",
      verifyingContractAddressInputVerification: "0x0000000000000000000000000000000000000000",
    },
  },
};

export function getNetwork(networkName: string): NetworkConfig {
  const network = NETWORKS[networkName.toLowerCase()];
  if (!network) {
    throw new Error(
      `Unknown network "${networkName}". Supported: ${Object.keys(NETWORKS).join(", ")}`
    );
  }
  // Prefer FHEVM_RPC_URL from MCP config env over the hardcoded public fallback
  const envRpcUrl = process.env.FHEVM_RPC_URL;
  if (envRpcUrl && (networkName.toLowerCase() === "sepolia" || networkName.toLowerCase() === "ethereum")) {
    return { ...network, rpcUrl: envRpcUrl };
  }
  return network;
}

export const DEFAULT_NETWORK = "sepolia";
