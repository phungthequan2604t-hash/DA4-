import { ethers } from "ethers";

export function isMetaMaskInstalled() {
  return typeof window !== "undefined" && Boolean(window.ethereum && window.ethereum.isMetaMask);
}

export function getProviderSafe() {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error("Không tìm thấy tiện ích mở rộng MetaMask trên trình duyệt.");
  }
  return new ethers.BrowserProvider(window.ethereum);
}

export function getNetworkLabel(chainId) {
  const map = {
    1: "Ethereum Mainnet",
    11155111: "Sepolia Testnet",
    137: "Polygon Mainnet",
    80002: "Polygon Amoy Testnet",
    56: "BNB Smart Chain",
    97: "BSC Testnet",
    31337: "Hardhat Localhost (31337)",
  };
  return map[Number(chainId)] || `Chain ID ${chainId}`;
}

export function shortenAddress(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function translateWalletError(err) {
  const code = err?.code || err?.info?.error?.code;
  const msg = String(err?.shortMessage || err?.reason || err?.message || "");
  if (code === 4001 || code === "ACTION_REJECTED" || /user rejected/i.test(msg)) {
    return "Bạn đã từ chối thao tác trên MetaMask.";
  }
  if (code === -32002) {
    return "MetaMask đang mở cửa sổ chờ xác nhận. Vui lòng kiểm tra tiện ích MetaMask.";
  }
  return msg || "Lỗi kết nối MetaMask.";
}

export async function connectMetaMask(tokenRateDoc = null) {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error("Vui lòng cài đặt tiện ích MetaMask trên trình duyệt trước.");
  }
  try {
    await window.ethereum.request({ method: "eth_requestAccounts" });
    return await readCurrentMetaMaskState(tokenRateDoc);
  } catch (err) {
    throw new Error(translateWalletError(err));
  }
}

export async function readCurrentMetaMaskState(tokenRateDoc = null) {
  if (typeof window === "undefined" || !window.ethereum) return null;
  const provider = new ethers.BrowserProvider(window.ethereum);
  const accounts = await provider.listAccounts();
  if (!accounts || accounts.length === 0) return null;
  const address = accounts[0].address.toLowerCase();
  const network = await provider.getNetwork();
  const chainId = Number(network.chainId);
  const rawBalance = await provider.getBalance(address);
  const balanceEth = ethers.formatEther(rawBalance);

  let tokenBalance = null;
  if (
    tokenRateDoc &&
    tokenRateDoc.tokenAddress &&
    Number(tokenRateDoc.networkId) === chainId &&
    ethers.isAddress(tokenRateDoc.tokenAddress)
  ) {
    try {
      const erc20 = new ethers.Contract(
        tokenRateDoc.tokenAddress,
        ["function balanceOf(address) view returns (uint256)"],
        provider
      );
      const rawTok = await erc20.balanceOf(address);
      tokenBalance = ethers.formatUnits(rawTok, tokenRateDoc.decimals || 6);
    } catch {
      tokenBalance = null;
    }
  }

  return {
    address,
    chainId,
    networkName: getNetworkLabel(chainId),
    balanceEth: Number(balanceEth).toFixed(4),
    tokenBalance,
  };
}

export async function switchToNetwork(rateDoc) {
  if (!window.ethereum || !rateDoc?.networkId) return;
  const hexChainId = "0x" + Number(rateDoc.networkId).toString(16);
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: hexChainId }],
    });
  } catch (err) {
    if (err?.code === 4902 && rateDoc.rpcUrl) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: hexChainId,
            chainName: rateDoc.networkName || getNetworkLabel(rateDoc.networkId),
            rpcUrls: [rateDoc.rpcUrl],
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
            ...(rateDoc.explorerUrl ? { blockExplorerUrls: [rateDoc.explorerUrl] } : {}),
          },
        ],
      });
    } else {
      throw new Error(translateWalletError(err));
    }
  }
}

export async function signMessageWithMetaMask(message) {
  try {
    const provider = getProviderSafe();
    const signer = await provider.getSigner();
    return await signer.signMessage(message);
  } catch (err) {
    throw new Error(translateWalletError(err));
  }
}

export async function requestTestTokenFaucet(tokenAddress, decimals = 6, amountHuman = "500") {
  try {
    const provider = getProviderSafe();
    const signer = await provider.getSigner();
    const token = new ethers.Contract(
      tokenAddress,
      ["function faucet(uint256 amount) external"],
      signer
    );
    const tx = await token.faucet(ethers.parseUnits(String(amountHuman), decimals));
    await tx.wait();
    return tx.hash;
  } catch (err) {
    throw new Error(translateWalletError(err));
  }
}

export async function executeOrderPaymentOnMetaMask(order, rateDoc) {
  if (!order.contractAddress || !order.tokenAddress || !order.tokenAmountUnits) {
    throw new Error("Đơn hàng thiếu thông tin Smart Contract hoặc Token.");
  }

  try {
    let provider = getProviderSafe();
    const net = await provider.getNetwork();
    if (Number(net.chainId) !== Number(order.networkId)) {
      await switchToNetwork(rateDoc || { networkId: order.networkId, networkName: order.networkName });
      provider = getProviderSafe();
    }

    const signer = await provider.getSigner();
    const payer = (await signer.getAddress()).toLowerCase();

    const erc20 = new ethers.Contract(
      order.tokenAddress,
      [
        "function balanceOf(address) view returns (uint256)",
        "function allowance(address owner, address spender) view returns (uint256)",
        "function approve(address spender, uint256 amount) external returns (bool)",
      ],
      signer
    );

    const requiredUnits = ethers.toBigInt(order.tokenAmountUnits);
    const currentBal = await erc20.balanceOf(payer);
    if (currentBal < requiredUnits) {
      const balFormatted = ethers.formatUnits(currentBal, order.tokenDecimals || 6);
      throw new Error(
        `Số dư ${order.tokenSymbol} không đủ (hiện có ${balFormatted}, cần ${order.tokenAmount}).`
      );
    }

    const nativeBal = await provider.getBalance(payer);
    if (nativeBal <= ethers.toBigInt(0)) {
      throw new Error("Ví không đủ phí gas (ETH) để gửi giao dịch.");
    }

    const currentAllowance = await erc20.allowance(payer, order.contractAddress);
    if (currentAllowance < requiredUnits) {
      const approveTx = await erc20.approve(order.contractAddress, requiredUnits);
      await approveTx.wait();
    }

    const paymentContract = new ethers.Contract(
      order.contractAddress,
      ["function payOrder(string orderId, address token, uint256 amount) external"],
      signer
    );

    const payTx = await paymentContract.payOrder(order.orderCode, order.tokenAddress, requiredUnits);
    const receipt = await payTx.wait();
    return {
      txHash: String(receipt.hash).toLowerCase(),
      payer,
    };
  } catch (err) {
    throw new Error(translateWalletError(err));
  }
}
