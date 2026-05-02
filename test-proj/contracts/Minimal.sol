// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint64, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaFHEVMConfig } from "@fhevm/solidity/config/FHEVMConfig.sol";

/// @title MyConfidentialContract
/// @notice A minimal fhEVM contract with encrypted state
contract MyConfidentialContract is SepoliaFHEVMConfig {
    mapping(address => euint64) private _values;

    event ValueSet(address indexed user);

    /// @notice Store an encrypted value for the caller
    function setValue(externalEuint64 encValue, bytes calldata inputProof) external {
        euint64 value = FHE.fromExternal(encValue, inputProof);
        _values[msg.sender] = value;
        FHE.allowThis(_values[msg.sender]);
        FHE.allow(_values[msg.sender], msg.sender);
        emit ValueSet(msg.sender);
    }

    /// @notice Get the caller's encrypted value handle
    /// @dev Use client-side re-encryption to read the plaintext value
    function getValue(address user) external view returns (euint64) {
        return _values[user];
    }
}
