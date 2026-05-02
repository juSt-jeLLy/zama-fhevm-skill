import { expect } from "chai";
import hre from "hardhat";

describe("MyConfidentialContract", function () {
  it("should store and retrieve an encrypted value", async function () {
    const [owner, alice] = await hre.ethers.getSigners();

    const Contract = await hre.ethers.getContractFactory("MyConfidentialContract");
    const contract = await Contract.deploy();
    await contract.waitForDeployment();

    const contractAddress = await contract.getAddress();

    // Create encrypted input for alice
    const input = hre.fhevm.createEncryptedInput(contractAddress, alice.address);
    input.add64(42n);
    const { handles, inputProof } = await input.encrypt();

    // Alice stores her encrypted value
    await contract.connect(alice).setValue(handles[0], inputProof);

    // Verify alice has a non-zero handle stored
    const handle = await contract.getValue(alice.address);
    expect(handle).to.not.equal(hre.ethers.ZeroHash);

    // Decrypt alice's value using re-encryption
    const decrypted = await hre.fhevm.userDecryptUint64(
      handle,
      contractAddress,
      alice,
    );
    expect(decrypted).to.equal(42n);
  });
});
