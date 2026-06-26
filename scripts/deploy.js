// Betterways55: deploy the contract and print the address da
const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const WorkloToken = await hre.ethers.getContractFactory("WorkloToken");
  const token = await WorkloToken.deploy(deployer.address);
  await token.waitForDeployment();

  const addr = await token.getAddress();
  console.log("WorkloToken deployed to:", addr);

  // Betterways55: save address to a file, app container will read it da
  const fs = require("fs");
  const path = require("path");
  fs.writeFileSync(
    path.join(__dirname, "..", "devops", "contract-address.txt"),
    addr
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
