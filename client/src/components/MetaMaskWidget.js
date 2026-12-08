import React, { useEffect, useState } from "react";
import { Tag } from "antd";
import toast from "react-hot-toast";
import { apiRequest } from "../utils/api";
import {
  connectMetaMask,
  isMetaMaskInstalled,
  readCurrentMetaMaskState,
  shortenAddress,
  signMessageWithMetaMask,
  switchToNetwork,
} from "../utils/metamask";

export function MetaMaskLogo({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <polygon fill="#E2761B" points="27.4,3.2 17.6,10.5 19.4,6.2" />
      <polygon fill="#E4761B" points="4.6,3.2 14.3,10.6 12.6,6.2" />
      <polygon fill="#E4761B" points="23.9,22.2 21.3,26.2 26.8,27.7 28.4,22.3" />
      <polygon fill="#E4761B" points="3.6,22.3 5.2,27.7 10.7,26.2 8.1,22.2" />
      <polygon fill="#F6851B" points="14.1,14.8 11.4,15.6 13.7,16.9 14.6,16.1" />
      <polygon fill="#F6851B" points="17.9,14.8 17.4,16.1 18.3,16.9 20.6,15.6" />
      <polygon fill="#D7C1B3" points="10.7,26.2 13.7,24.7 11.1,22.3" />
      <polygon fill="#D7C1B3" points="18.3,24.7 21.3,26.2 20.9,22.3" />
      <polygon fill="#C0AD9E" points="13.7,24.7 18.3,24.7 17.7,23.2 14.3,23.2" />
    </svg>
  );
}

export default function MetaMaskWidget({
  rateDoc = null,
  linkedWallet = null,
  onWalletUpdated,
  onAccountStateChange,
  compact = false,
  refreshTrigger = 0,
}) {
  const [mmState, setMmState] = useState(null);
  const [busy, setBusy] = useState(false);

  const syncFromExtension = async () => {
    try {
      const state = await readCurrentMetaMaskState(rateDoc);
      setMmState(state);
      if (onAccountStateChange) onAccountStateChange(state);
    } catch {
      setMmState(null);
    }
  };

  useEffect(() => {
    syncFromExtension();
    if (!window.ethereum) return undefined;

    const handleAccountsChanged = () => syncFromExtension();
    const handleChainChanged = () => syncFromExtension();

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);
    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rateDoc?.tokenAddress, rateDoc?.networkId, refreshTrigger]);

  const handleConnect = async () => {
    setBusy(true);
    try {
      const state = await connectMetaMask(rateDoc);
      setMmState(state);
      if (onAccountStateChange) onAccountStateChange(state);
      toast.success(`Đã kết nối ví ${shortenAddress(state.address)}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleLinkToAccount = async () => {
    if (!mmState?.address) {
      toast.error("Vui lòng kết nối ví MetaMask trước");
      return;
    }
    setBusy(true);
    try {
      const nonceRes = await apiRequest("/api/v1/blockchain/wallet/nonce", {
        method: "POST",
        body: JSON.stringify({
          walletAddress: mmState.address,
          networkId: mmState.chainId,
          networkName: mmState.networkName,
        }),
      });
      if (!nonceRes.success) {
        toast.error(nonceRes.message || "Không thể tạo nonce xác thực");
        return;
      }

      const signature = await signMessageWithMetaMask(nonceRes.data.message);
      const verifyRes = await apiRequest("/api/v1/blockchain/wallet/verify", {
        method: "POST",
        body: JSON.stringify({
          walletAddress: mmState.address,
          signature,
          networkId: mmState.chainId,
          networkName: mmState.networkName,
        }),
      });
      if (verifyRes.success) {
        toast.success(verifyRes.message || "Đã liên kết ví với tài khoản DA4");
        if (onWalletUpdated) onWalletUpdated(verifyRes.data);
      } else {
        toast.error(verifyRes.message || "Xác minh chữ ký thất bại");
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    try {
      if (linkedWallet?.status === "linked") {
        await apiRequest("/api/v1/blockchain/wallet/disconnect", { method: "POST" });
        if (onWalletUpdated) onWalletUpdated(null);
      }
      setMmState(null);
      if (onAccountStateChange) onAccountStateChange(null);
      toast.success("Đã ngắt kết nối hiển thị ví MetaMask");
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = () => {
    const addr = mmState?.address || linkedWallet?.walletAddress;
    if (!addr) return;
    navigator.clipboard.writeText(addr);
    toast.success("Đã sao chép địa chỉ ví");
  };

  const isLinkedSame =
    linkedWallet?.status === "linked" &&
    linkedWallet?.isVerified &&
    (!mmState || linkedWallet.walletAddress === mmState.address);

  const wrongNetwork =
    mmState && rateDoc?.networkId && Number(mmState.chainId) !== Number(rateDoc.networkId);

  return (
    <div
      className="rounded-3 border p-3"
      style={{ background: "#fff7ed", borderColor: "#fed7aa" }}
    >
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div className="d-flex align-items-center gap-2">
          <MetaMaskLogo size={28} />
          <div>
            <div className="fw-bold d-flex align-items-center gap-2">
              <span>Ví MetaMask</span>
              {mmState ? (
                <Tag color="green">Đã kết nối</Tag>
              ) : (
                <Tag color="default">Chưa kết nối</Tag>
              )}
              {isLinkedSame && <Tag color="blue">Đã liên kết tài khoản DA4</Tag>}
            </div>
            {!isMetaMaskInstalled() && (
              <small className="text-danger">
                Chưa phát hiện MetaMask Extension trên trình duyệt.
              </small>
            )}
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          {!mmState ? (
            <button
              type="button"
              disabled={busy}
              className="btn btn-sm fw-semibold text-white"
              style={{ backgroundColor: "#e2761b" }}
              onClick={handleConnect}
            >
              <i className="ri-wallet-3-line me-1" />
              {busy ? "Đang kết nối..." : "Kết nối MetaMask"}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={handleCopy}
                title="Sao chép địa chỉ ví"
              >
                <i className="ri-file-copy-line me-1" />
                {shortenAddress(mmState.address)}
              </button>
              {!isLinkedSame && (
                <button
                  type="button"
                  disabled={busy}
                  className="btn btn-sm btn-primary"
                  onClick={handleLinkToAccount}
                >
                  <i className="ri-shield-keyhole-line me-1" />
                  Ký liên kết tài khoản
                </button>
              )}
              {wrongNetwork && (
                <button
                  type="button"
                  disabled={busy}
                  className="btn btn-sm btn-warning"
                  onClick={() => switchToNetwork(rateDoc).then(syncFromExtension).catch((e) => toast.error(e.message))}
                >
                  Chuyển sang {rateDoc.networkName}
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                className="btn btn-sm btn-outline-danger"
                onClick={handleDisconnect}
              >
                Ngắt kết nối
              </button>
            </>
          )}
        </div>
      </div>

      {mmState && !compact && (
        <div className="row g-2 mt-2 pt-2 border-top small">
          <div className="col-12 col-md-4">
            <span className="text-muted">Địa chỉ ví: </span>
            <code className="text-dark">{mmState.address}</code>
          </div>
          <div className="col-6 col-md-4">
            <span className="text-muted">Mạng Blockchain: </span>
            <strong>{mmState.networkName}</strong>
          </div>
          <div className="col-6 col-md-4">
            <span className="text-muted">Số dư: </span>
            <strong>{mmState.balanceEth} ETH</strong>
            {mmState.tokenBalance !== null && rateDoc?.tokenSymbol && (
              <span className="ms-2 badge bg-primary">
                {Number(mmState.tokenBalance).toLocaleString("vi-VN")} {rateDoc.tokenSymbol}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
