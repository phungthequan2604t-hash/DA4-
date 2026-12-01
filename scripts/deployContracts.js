const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const network = await hre.ethers.provider.getNetwork();
  const chainId = Number(network.chainId);

  console.log("Trien khai Smart Contracts voi vi:", deployer.address, "Chain ID:", chainId);

  const TestUSDC = await hre.ethers.getContractFactory("DA4TestUSDC");
  const initialSupply = hre.ethers.parseUnits("1000000", 6);
  const usdc = await TestUSDC.deploy(initialSupply);
  await usdc.waitForDeployment();
  const usdcAddress = await usdc.getAddress();

  const TutorPayment = await hre.ethers.getContractFactory("DA4TutorPayment");
  const treasuryAddress = process.env.TREASURY_WALLET_ADDRESS || deployer.address;
  const payment = await TutorPayment.deploy(treasuryAddress, usdcAddress);
  await payment.waitForDeployment();
  const paymentAddress = await payment.getAddress();

  const CertRegistry = await hre.ethers.getContractFactory("DA4CertificateRegistry");
  const certRegistry = await CertRegistry.deploy();
  await certRegistry.waitForDeployment();
  const certAddress = await certRegistry.getAddress();

  const usdcArtifact = await hre.artifacts.readArtifact("DA4TestUSDC");
  const paymentArtifact = await hre.artifacts.readArtifact("DA4TutorPayment");
  const certArtifact = await hre.artifacts.readArtifact("DA4CertificateRegistry");

  const configData = {
    networkName: hre.network.name,
    chainId,
    treasuryAddress: treasuryAddress.toLowerCase(),
    contracts: {
      DA4TestUSDC: {
        address: usdcAddress.toLowerCase(),
        symbol: "tUSDC",
        decimals: 6,
        abi: usdcArtifact.abi,
      },
      DA4TutorPayment: {
        address: paymentAddress.toLowerCase(),
        abi: paymentArtifact.abi,
      },
      DA4CertificateRegistry: {
        address: certAddress.toLowerCase(),
        abi: certArtifact.abi,
      },
    },
    deployedAt: new Date().toISOString(),
  };

  const outPath = path.join(__dirname, "..", "config", "deployedContracts.json");
  fs.writeFileSync(outPath, JSON.stringify(configData, null, 2), "utf8");

  console.log("DA4TestUSDC:", usdcAddress);
  console.log("DA4TutorPayment:", paymentAddress);
  console.log("DA4CertificateRegistry:", certAddress);
  console.log("Da luu cau hinh tai:", outPath);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
