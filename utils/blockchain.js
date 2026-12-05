const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { ethers } = require("ethers");
const ExchangeRate = require("../models/exchangeRateModel");

const DEPLOYED_PATH = path.join(__dirname, "..", "config", "deployedContracts.json");

const EXPLORER_BASES = {
  1: "https://etherscan.io",
  11155111: "https://sepolia.etherscan.io",
  137: "https://polygonscan.com",
  80002: "https://amoy.polygonscan.com",
  56: "https://bscscan.com",
  97: "https://testnet.bscscan.com",
  1337: "",
  31337: "",
};

function getDefaultChainId() {
  return Number(process.env.BLOCKCHAIN_CHAIN_ID || 1337);
}

function loadDeployedConfig() {
  try {
    if (fs.existsSync(DEPLOYED_PATH)) {
      return JSON.parse(fs.readFileSync(DEPLOYED_PATH, "utf8"));
    }
  } catch {
    // ignore invalid file
  }
  return null;
}

function getExplorerTxUrl(networkId, txHash, customExplorerBase = "") {
  if (!txHash) return "";
  const base = (customExplorerBase || EXPLORER_BASES[Number(networkId)] || "").replace(/\/+$/, "");
  if (!base) return "";
  return `${base}/tx/${txHash}`;
}

function getRpcUrlForRate(rateDoc) {
  if (rateDoc?.rpcUrl) return rateDoc.rpcUrl;
  return process.env.BLOCKCHAIN_RPC_URL || "http://127.0.0.1:8545";
}

function buildSiweMessage({
  domain = "localhost:3000",
  address,
  statement = "Xác nhận liên kết ví MetaMask với tài khoản TutorBooking DA4.",
  uri = "http://localhost:3000",
  chainId = getDefaultChainId(),
  nonce,
  issuedAt = new Date().toISOString(),
  role = "student",
}) {
  const checksumAddr = ethers.getAddress(address);
  return [
    `${domain} wants you to sign in with your Ethereum account:`,
    checksumAddr,
    "",
    `${statement} (Vai trò: ${role})`,
    "",
    `URI: ${uri}`,
    "Version: 1",
    `Chain ID: ${chainId}`,
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
  ].join("\n");
}

function verifyWalletSignature(message, signature, expectedAddress) {
  try {
    const recovered = ethers.verifyMessage(message, signature);
    return recovered.toLowerCase() === String(expectedAddress).toLowerCase();
  } catch {
    return false;
  }
}

async function ensureDefaultExchangeRates() {
  const deployed = loadDeployedConfig();
  const chainId = Number(process.env.BLOCKCHAIN_CHAIN_ID || deployed?.chainId || 1337);
  const isLocalHardhat = chainId === 1337 || chainId === 31337;
  const rpcUrl = process.env.BLOCKCHAIN_RPC_URL || (isLocalHardhat ? "http://127.0.0.1:8545" : "");
  const usdcAddress = (
    process.env.TEST_USDC_ADDRESS ||
    deployed?.contracts?.DA4TestUSDC?.address ||
    ""
  ).toLowerCase();
  const paymentAddress = (
    process.env.PAYMENT_CONTRACT_ADDRESS ||
    deployed?.contracts?.DA4TutorPayment?.address ||
    ""
  ).toLowerCase();
  const certAddress = (
    process.env.CERTIFICATE_CONTRACT_ADDRESS ||
    deployed?.contracts?.DA4CertificateRegistry?.address ||
    ""
  ).toLowerCase();
  const treasuryAddress = (
    process.env.TREASURY_WALLET_ADDRESS ||
    deployed?.treasuryAddress ||
    ""
  ).toLowerCase();

  if (chainId === 1337) {
    await ExchangeRate.updateMany(
      { networkId: 31337, tokenSymbol: "tUSDC", isActive: true },
      { $set: { isActive: false } }
    );
  }

  let rate = await ExchangeRate.findOne({ networkId: chainId, tokenSymbol: "tUSDC" });
  if (!rate) {
    rate = await ExchangeRate.create({
      tokenSymbol: "tUSDC",
      tokenName: "DA4 Test USD Coin",
      tokenAddress: usdcAddress,
      decimals: 6,
      vndPerToken: Number(process.env.DEFAULT_VND_PER_USDC || 25000),
      networkId: chainId,
      networkName:
        process.env.BLOCKCHAIN_NETWORK_NAME ||
        (isLocalHardhat ? `Hardhat Localhost (${chainId})` : `Chain ${chainId}`),
      rpcUrl,
      explorerUrl: EXPLORER_BASES[chainId] || "",
      paymentContractAddress: paymentAddress,
      certificateContractAddress: certAddress,
      treasuryAddress,
      confirmationsRequired: isLocalHardhat ? 1 : 2,
      isTestnet: true,
      isActive: true,
    });
  } else if (deployed && Number(deployed.chainId) === chainId) {
    let dirty = false;
    if (!rate.isActive) {
      rate.isActive = true;
      dirty = true;
    }
    if (usdcAddress && rate.tokenAddress !== usdcAddress) {
      rate.tokenAddress = usdcAddress;
      dirty = true;
    }
    if (paymentAddress && rate.paymentContractAddress !== paymentAddress) {
      rate.paymentContractAddress = paymentAddress;
      dirty = true;
    }
    if (certAddress && rate.certificateContractAddress !== certAddress) {
      rate.certificateContractAddress = certAddress;
      dirty = true;
    }
    if (treasuryAddress && rate.treasuryAddress !== treasuryAddress) {
      rate.treasuryAddress = treasuryAddress;
      dirty = true;
    }
    if (rpcUrl && !rate.rpcUrl) {
      rate.rpcUrl = rpcUrl;
      dirty = true;
    }
    if (process.env.BLOCKCHAIN_NETWORK_NAME && rate.networkName !== process.env.BLOCKCHAIN_NETWORK_NAME) {
      rate.networkName = process.env.BLOCKCHAIN_NETWORK_NAME;
      dirty = true;
    }
    if (dirty) await rate.save();
  }
  return rate;
}

const PAYMENT_EVENT_ABI = [
  "event OrderPaid(bytes32 indexed orderKey, string orderId, address indexed payer, address indexed token, uint256 amount, uint256 timestamp)",
  "function getOrder(string orderId) view returns (address payer, address token, uint256 amount, uint256 paidAt, bool paid, bool refunded)",
];

const CERT_REGISTRY_ABI = [
  "function registerCertificate(string certCode, bytes32 documentHash) external",
  "function verifyCertificate(string certCode, bytes32 expectedHash) external view returns (bool exists, bool valid, bytes32 storedHash, uint256 issuedAt)",
];

async function verifyPaymentTransaction({
  txHash,
  expectedOrderCode,
  expectedTokenAddress,
  expectedTokenUnits,
  expectedPayer,
  expectedContractAddress,
  rateDoc,
}) {
  const rpcUrl = getRpcUrlForRate(rateDoc);
  if (!rpcUrl) {
    throw new Error("Chưa cấu hình Blockchain RPC URL cho mạng này");
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const net = await provider.getNetwork();
  if (Number(net.chainId) !== Number(rateDoc.networkId)) {
    return {
      status: "failed",
      reason: `Mạng RPC (${Number(net.chainId)}) không khớp với mạng đơn hàng (${rateDoc.networkId})`,
    };
  }

  const tx = await provider.getTransaction(txHash);
  if (!tx) {
    return { status: "not_found", reason: "Không tìm thấy Transaction Hash trên mạng Blockchain" };
  }

  const receipt = await provider.getTransactionReceipt(txHash);
  if (!receipt) {
    return { status: "pending", confirmations: 0, reason: "Giao dịch đang chờ đưa vào block" };
  }

  if (Number(receipt.status) !== 1) {
    return {
      status: "failed",
      blockNumber: Number(receipt.blockNumber || 0),
      confirmations: 0,
      reason: "Giao dịch thất bại (reverted) trên Blockchain",
    };
  }

  const currentBlock = await provider.getBlockNumber();
  const confirmations = Math.max(1, currentBlock - Number(receipt.blockNumber) + 1);
  const requiredConfirmations = Number(rateDoc.confirmationsRequired || 1);

  if (expectedPayer && tx.from.toLowerCase() !== expectedPayer.toLowerCase()) {
    return {
      status: "failed",
      reason: "Địa chỉ ví gửi giao dịch không khớp với ví đã liên kết của tài khoản",
    };
  }

  if (!tx.to || tx.to.toLowerCase() !== String(expectedContractAddress).toLowerCase()) {
    return {
      status: "failed",
      reason: "Giao dịch không được gửi đến Smart Contract thanh toán của DA4",
    };
  }

  const iface = new ethers.Interface(PAYMENT_EVENT_ABI);
  let matchedEvent = null;

  for (const log of receipt.logs || []) {
    if (String(log.address).toLowerCase() !== String(expectedContractAddress).toLowerCase()) {
      continue;
    }
    try {
      const parsed = iface.parseLog(log);
      if (parsed && parsed.name === "OrderPaid") {
        matchedEvent = parsed.args;
        break;
      }
    } catch {
      // skip other logs
    }
  }

  if (!matchedEvent) {
    return {
      status: "failed",
      reason: "Không tìm thấy sự kiện thanh toán hợp lệ OrderPaid trong giao dịch",
    };
  }

  if (String(matchedEvent.orderId) !== String(expectedOrderCode)) {
    return {
      status: "failed",
      reason: `Mã đơn hàng trên Blockchain (${matchedEvent.orderId}) không khớp (${expectedOrderCode})`,
    };
  }

  if (String(matchedEvent.token).toLowerCase() !== String(expectedTokenAddress).toLowerCase()) {
    return {
      status: "failed",
      reason: "Loại token thanh toán không đúng hợp đồng token của đơn hàng",
    };
  }

  if (BigInt(matchedEvent.amount.toString()) < BigInt(expectedTokenUnits)) {
    return {
      status: "failed",
      reason: "Số lượng token thanh toán trên Blockchain nhỏ hơn giá trị đơn hàng",
    };
  }

  try {
    const paymentContract = new ethers.Contract(expectedContractAddress, PAYMENT_EVENT_ABI, provider);
    const [onChainPayer, onChainToken, onChainAmount, , onChainPaid] = await paymentContract.getOrder(
      expectedOrderCode
    );
    if (!onChainPaid) {
      return {
        status: "failed",
        reason: "Trạng thái đơn hàng trên Smart Contract chưa được đánh dấu đã thanh toán",
      };
    }
    if (
      String(onChainPayer).toLowerCase() !== String(matchedEvent.payer).toLowerCase() ||
      String(onChainToken).toLowerCase() !== String(matchedEvent.token).toLowerCase() ||
      BigInt(onChainAmount.toString()) < BigInt(expectedTokenUnits)
    ) {
      return {
        status: "failed",
        reason: "Dữ liệu đơn hàng trên Smart Contract không khớp với giao dịch",
      };
    }
  } catch {
    // fallback to verified OrderPaid log if view call is unavailable
  }

  const gasUsed = receipt.gasUsed ? receipt.gasUsed.toString() : "0";
  const gasPrice = receipt.gasPrice || tx.gasPrice || 0n;
  const gasFeeNative = receipt.gasUsed
    ? ethers.formatEther(BigInt(receipt.gasUsed) * BigInt(gasPrice))
    : "0";

  if (confirmations < requiredConfirmations) {
    return {
      status: "pending",
      confirmations,
      blockNumber: Number(receipt.blockNumber),
      gasUsed,
      gasFeeNative,
      reason: `Đang chờ đủ ${requiredConfirmations} xác nhận (hiện tại: ${confirmations})`,
    };
  }

  return {
    status: "confirmed",
    confirmations,
    blockNumber: Number(receipt.blockNumber),
    gasUsed,
    gasFeeNative,
    payer: String(matchedEvent.payer).toLowerCase(),
    token: String(matchedEvent.token).toLowerCase(),
    amountUnits: matchedEvent.amount.toString(),
  };
}

function hashCertificateDocument(teacherId, cert) {
  const hash = crypto.createHash("sha256");
  const canonical = JSON.stringify({
    teacherId: String(teacherId),
    title: String(cert.title || "").trim(),
    issuer: String(cert.issuer || "").trim(),
    year: String(cert.year || "").trim(),
    fileUrl: String(cert.fileUrl || "").trim(),
  });
  hash.update(canonical);

  if (cert.fileUrl && /^\/(uploads|private-credentials)\/[a-zA-Z0-9_.-]+$/.test(String(cert.fileUrl))) {
    const abs = path.join(__dirname, "..", String(cert.fileUrl).replace(/^\/+/, ""));
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      hash.update(fs.readFileSync(abs));
    }
  }
  return "0x" + hash.digest("hex");
}

async function registerCertificateOnChain({ certCode, documentHash, rateDoc }) {
  const contractAddress = rateDoc?.certificateContractAddress || process.env.CERTIFICATE_CONTRACT_ADDRESS;
  const rpcUrl = getRpcUrlForRate(rateDoc);
  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;

  if (!contractAddress || !rpcUrl || !privateKey) {
    return {
      onChain: false,
      reason: "Chưa cấu hình DEPLOYER_PRIVATE_KEY / RPC / CertificateContract để ghi on-chain",
    };
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const wallet = new ethers.Wallet(privateKey, provider);
  const contract = new ethers.Contract(contractAddress, CERT_REGISTRY_ABI, wallet);
  const tx = await contract.registerCertificate(certCode, documentHash);
  const receipt = await tx.wait();

  return {
    onChain: true,
    txHash: String(receipt.hash).toLowerCase(),
    blockNumber: Number(receipt.blockNumber || 0),
    networkId: Number(rateDoc?.networkId || getDefaultChainId()),
    networkName: rateDoc?.networkName || "Blockchain",
    explorerTxUrl: getExplorerTxUrl(rateDoc?.networkId || getDefaultChainId(), receipt.hash, rateDoc?.explorerUrl),
  };
}

async function getOnChainOrderState({ orderCode, contractAddress, rateDoc }) {
  if (!orderCode || !contractAddress || !ethers.isAddress(contractAddress)) {
    return null;
  }
  const rpcUrl = getRpcUrlForRate(rateDoc);
  if (!rpcUrl) return null;
  try {
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const code = await provider.getCode(contractAddress);
    if (!code || code === "0x") {
      return { deployed: false };
    }
    const contract = new ethers.Contract(contractAddress, PAYMENT_EVENT_ABI, provider);
    const [payer, token, amount, paidAt, paid, refunded] = await contract.getOrder(orderCode);
    return {
      deployed: true,
      payer: String(payer).toLowerCase(),
      token: String(token).toLowerCase(),
      amountUnits: amount.toString(),
      paidAt: Number(paidAt),
      paid: Boolean(paid),
      refunded: Boolean(refunded),
    };
  } catch {
    return null;
  }
}

async function verifyContractsDeployedOnRpc(rateDoc) {
  const rpcUrl = getRpcUrlForRate(rateDoc);
  if (!rpcUrl || !rateDoc?.tokenAddress || !rateDoc?.paymentContractAddress) {
    return { ok: false, reason: "Chưa cấu hình đầy đủ RPC hoặc địa chỉ Smart Contract" };
  }
  try {
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const net = await provider.getNetwork();
    if (Number(net.chainId) !== Number(rateDoc.networkId)) {
      return {
        ok: false,
        reason: `Hardhat Node đang chạy Chain ID ${Number(net.chainId)}, không khớp với cấu hình Chain ID ${rateDoc.networkId}`,
      };
    }
    const [tokenCode, paymentCode] = await Promise.all([
      provider.getCode(rateDoc.tokenAddress),
      provider.getCode(rateDoc.paymentContractAddress),
    ]);
    if (!tokenCode || tokenCode === "0x" || !paymentCode || paymentCode === "0x") {
      return {
        ok: false,
        reason: "Smart Contract chưa được triển khai trên mạng Hardhat Local hiện tại",
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: "Không thể kết nối tới Hardhat Local RPC (http://127.0.0.1:8545)",
    };
  }
}

async function verifyCertificateOnChain({ certCode, documentHash, rateDoc }) {
  const contractAddress = rateDoc?.certificateContractAddress || process.env.CERTIFICATE_CONTRACT_ADDRESS;
  const rpcUrl = getRpcUrlForRate(rateDoc);
  if (!contractAddress || !rpcUrl) {
    return { checkedOnChain: false, reason: "Chưa có cấu hình Smart Contract chứng chỉ" };
  }
  try {
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const contract = new ethers.Contract(contractAddress, CERT_REGISTRY_ABI, provider);
    const [exists, valid, storedHash, issuedAt] = await contract.verifyCertificate(certCode, documentHash);
    return {
      checkedOnChain: true,
      exists,
      valid,
      storedHash,
      issuedAt: Number(issuedAt),
    };
  } catch (err) {
    return { checkedOnChain: false, reason: err.message };
  }
}

module.exports = {
  loadDeployedConfig,
  getExplorerTxUrl,
  buildSiweMessage,
  verifyWalletSignature,
  ensureDefaultExchangeRates,
  verifyPaymentTransaction,
  getOnChainOrderState,
  verifyContractsDeployedOnRpc,
  hashCertificateDocument,
  registerCertificateOnChain,
  verifyCertificateOnChain,
};
