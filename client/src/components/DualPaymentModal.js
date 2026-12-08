import React, { useEffect, useState } from "react";
import { Modal, Tag } from "antd";
import toast from "react-hot-toast";
import { apiRequest } from "../utils/api";
import MetaMaskWidget from "./MetaMaskWidget";
import {
  executeOrderPaymentOnMetaMask,
  requestTestTokenFaucet,
} from "../utils/metamask";

export default function DualPaymentModal({
  open,
  onClose,
  targetType,
  targetId,
  title,
  amountVnd,
  onSuccess,
}) {
  const [method, setMethod] = useState("vnd_vietqr");
  const [config, setConfig] = useState(null);
  const [selectedRate, setSelectedRate] = useState(null);
  const [order, setOrder] = useState(null);
  const [mmState, setMmState] = useState(null);
  const [linkedWallet, setLinkedWallet] = useState(null);
  const [busy, setBusy] = useState(false);
  const [bankRef, setBankRef] = useState("");
  const [proofNote, setProofNote] = useState("");
  const [proofFileUrl, setProofFileUrl] = useState("");
  const [walletRefreshKey, setWalletRefreshKey] = useState(0);

  useEffect(() => {
    if (!open) {
      setOrder(null);
      setBankRef("");
      setProofNote("");
      setProofFileUrl("");
      return;
    }
    async function loadCfg() {
      const [cfgRes, walletRes] = await Promise.all([
        apiRequest("/api/v1/blockchain/config"),
        apiRequest("/api/v1/blockchain/wallet/mine"),
      ]);
      if (cfgRes.success && cfgRes.data) {
        setConfig(cfgRes.data);
        setSelectedRate((cfgRes.data.rates || [])[0] || null);
      }
      if (walletRes.success && walletRes.data) {
        setLinkedWallet(walletRes.data.wallet || null);
      }
    }
    loadCfg();
  }, [open]);

  const handleCreateOrder = async (chosenMethod = method) => {
    setBusy(true);
    try {
      const res = await apiRequest("/api/v1/blockchain/orders", {
        method: "POST",
        body: JSON.stringify({
          targetType,
          targetId,
          paymentMethod: chosenMethod,
          networkId: selectedRate?.networkId,
        }),
      });
      if (res.success && res.data) {
        setOrder(res.data);
        toast.success("Đã tạo đơn hàng với mức giá được khóa từ máy chủ");
      } else {
        toast.error(res.message || "Không thể tạo đơn thanh toán");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUploadReceipt = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await apiRequest("/api/v1/user/upload", {
        method: "POST",
        body: JSON.stringify({ dataUrl: reader.result, prefix: "receipt" }),
      });
      if (res.success) {
        setProofFileUrl(res.data.url);
        toast.success("Đã tải lên ảnh biên lai");
      } else {
        toast.error(res.message || "Không thể tải ảnh");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitVndProof = async () => {
    if (!order) return;
    if (!bankRef.trim() && !proofFileUrl) {
      toast.error("Vui lòng nhập mã giao dịch ngân hàng hoặc tải lên ảnh biên lai");
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest(`/api/v1/blockchain/orders/${order._id}/vnd-proof`, {
        method: "POST",
        body: JSON.stringify({
          bankReferenceCode: bankRef.trim(),
          proofNote: proofNote.trim(),
          proofImageUrl: proofFileUrl,
        }),
      });
      if (res.success) {
        setOrder(res.data);
        toast.success(res.message);
        if (onSuccess) onSuccess(res.data);
      } else {
        toast.error(res.message || "Không thể gửi thông tin chuyển khoản");
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePayWithMetaMask = async () => {
    if (busy) return;
    if (!mmState?.address) {
      toast.error("Vui lòng kết nối ví MetaMask trước khi thanh toán.");
      return;
    }
    if (
      linkedWallet?.status === "linked" &&
      linkedWallet?.isVerified &&
      linkedWallet.walletAddress !== mmState.address
    ) {
      toast.error(
        `Ví MetaMask đang chọn (${mmState.address.slice(0, 6)}...${mmState.address.slice(-4)}) không khớp với ví đã liên kết tài khoản DA4.`
      );
      return;
    }
    if (order?.status === "paid") {
      toast.error("Đơn hàng này đã được thanh toán thành công.");
      return;
    }

    setBusy(true);
    let currentOrder = order;
    try {
      if (
        !currentOrder ||
        currentOrder.paymentMethod !== "metamask_token" ||
        ["failed", "expired", "cancelled"].includes(currentOrder.status)
      ) {
        const createRes = await apiRequest("/api/v1/blockchain/orders", {
          method: "POST",
          body: JSON.stringify({
            targetType,
            targetId,
            paymentMethod: "metamask_token",
            networkId: selectedRate?.networkId,
          }),
        });
        if (!createRes.success) {
          toast.error(createRes.message || "Không thể tạo đơn thanh toán MetaMask");
          return;
        }
        currentOrder = createRes.data;
        setOrder(currentOrder);
        toast("Kiểm tra tổng tiền đã khóa rồi nhấn thanh toán lần nữa.");
        return;
      }

      const { txHash, payer } = await executeOrderPaymentOnMetaMask(
        currentOrder,
        selectedRate,
        linkedWallet?.status === "linked" && linkedWallet?.isVerified
          ? linkedWallet.walletAddress
          : ""
      );
      toast.success("Giao dịch đã gửi lên Blockchain, hệ thống đang xác minh...");

      const verifyRes = await apiRequest(
        `/api/v1/blockchain/orders/${currentOrder._id}/verify-metamask`,
        {
          method: "POST",
          body: JSON.stringify({ txHash, payerWalletAddress: payer }),
        }
      );

      setWalletRefreshKey((k) => k + 1);
      if (verifyRes.success && verifyRes.data?.status === "paid") {
        setOrder(verifyRes.data);
        toast.success(verifyRes.message);
        if (onSuccess) {
          onSuccess(verifyRes.data);
        }
      } else if (verifyRes.success) {
        setOrder(verifyRes.data);
        toast(verifyRes.message || "Giao dịch đang chờ xác nhận trên Blockchain");
      } else {
        setOrder(verifyRes.data || currentOrder);
        toast.error(verifyRes.message || "Xác minh giao dịch chưa thành công");
      }
    } catch (err) {
      if (err?.txHash && currentOrder?._id) {
        await apiRequest(`/api/v1/blockchain/orders/${currentOrder._id}/verify-metamask`, {
          method: "POST",
          body: JSON.stringify({
            txHash: err.txHash,
            payerWalletAddress: mmState?.address || "",
          }),
        }).catch(() => {});
      }
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleFaucet = async () => {
    if (!selectedRate?.tokenAddress) return;
    setBusy(true);
    try {
      await requestTestTokenFaucet(
        selectedRate.tokenAddress,
        selectedRate.decimals || 6,
        "500",
        selectedRate
      );
      setWalletRefreshKey((k) => k + 1);
      toast.success(`Đã nhận 500 ${selectedRate.tokenSymbol} thử nghiệm vào ví!`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const rateVal = selectedRate?.vndPerToken || 25000;
  const base = order?.baseAmountVnd ?? (order ? order.amountVnd : Math.round(Number(amountVnd || 0)));
  const bps = order ? (order.platformFeeBps ?? 0) : (config?.platformFeeBps ?? 0);
  const fee = order ? (order.platformFeeVnd ?? 0) : Math.round(base * bps / 10000);
  const total = order?.amountVnd ?? base + fee;
  const previewToken = total > 0 ? (total / rateVal).toFixed(6) : "0";
  const bankInfo = config?.bankInfo || {};
  const qrUrl = order
    ? `https://img.vietqr.io/image/MB-${bankInfo.accountNumber || "0123456789"}-compact2.png?amount=${
        order.amountVnd
      }&addInfo=${encodeURIComponent(order.orderCode)}`
    : "";

  return (
    <Modal
      title="Chọn phương thức thanh toán"
      open={open}
      onCancel={onClose}
      footer={null}
      width={720}
    >
      <div className="d-flex flex-column gap-3">
        <div className="p-3 rounded-3 bg-light border d-flex justify-content-between align-items-center">
          <div>
            <div className="small text-muted">Nội dung thanh toán</div>
            <div className="fw-bold">{title}</div>
          </div>
          <div className="text-end">
            <div className="small text-muted">Học phí niêm yết</div>
            <div className="h4 fw-bold text-primary mb-0">
              {Number(amountVnd || 0).toLocaleString("vi-VN")} VNĐ
            </div>
          </div>
        </div>

        <div className="border rounded p-3 small">
          <div>Học phí gốc: {base.toLocaleString("vi-VN")} đ</div>
          <div>Phí nền tảng ({bps / 100}%): {fee.toLocaleString("vi-VN")} đ</div>
          <strong>Tổng thanh toán: {total.toLocaleString("vi-VN")} đ</strong>
          <div className="text-muted">{order ? "Giá đã khóa theo đơn hàng" : "Dự kiến, giá chính thức do máy chủ xác nhận"}</div>
        </div>
        <div className="row g-2">
          <div className="col-6">
            <button
              type="button"
              className={`btn w-100 py-2 text-start ${
                method !== "metamask_token" ? "btn-primary" : "btn-outline-secondary"
              }`}
              onClick={() => {
                setMethod("vnd_vietqr");
                setOrder(null);
              }}
            >
              <div className="fw-bold">1. Chuyển khoản VNĐ / VietQR</div>
              <small className="opacity-75">Thanh toán tiền Việt truyền thống</small>
            </button>
          </div>
          <div className="col-6">
            <button
              type="button"
              className={`btn w-100 py-2 text-start ${
                method === "metamask_token" ? "btn-dark" : "btn-outline-secondary"
              }`}
              onClick={() => {
                setMethod("metamask_token");
                setOrder(null);
              }}
            >
              <div className="fw-bold">2. MetaMask – Crypto Token</div>
              <small className="opacity-75">Quy đổi minh bạch theo tỷ giá hệ thống</small>
            </button>
          </div>
        </div>

        {method !== "metamask_token" ? (
          <div className="border rounded-3 p-3">
            {!order ? (
              <div className="text-center py-3">
                <p className="small text-muted mb-3">
                  Nhấn tạo đơn hàng để lấy mã nội dung chuyển khoản và thông tin VietQR chính xác.
                  Đơn hàng chỉ xác nhận Đã thanh toán sau khi Quản trị viên đối soát hợp lệ.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  className="btn btn-primary"
                  onClick={() => handleCreateOrder("vnd_vietqr")}
                >
                  {busy ? "Đang tạo đơn..." : "Tạo đơn chuyển khoản VNĐ"}
                </button>
              </div>
            ) : (
              <div className="row g-3 align-items-center">
                <div className="col-md-5 text-center">
                  <img
                    src={qrUrl}
                    alt="VietQR"
                    className="img-fluid rounded border"
                    style={{ maxHeight: 220 }}
                  />
                  <div className="small text-muted mt-1">Quét mã VietQR bằng app ngân hàng</div>
                </div>
                <div className="col-md-7 small d-flex flex-column gap-2">
                  <div>
                    <strong>Mã đơn hàng / Nội dung CK:</strong>{" "}
                    <Tag color="blue">{order.orderCode}</Tag>
                  </div>
                  <div>
                    <strong>Ngân hàng:</strong> {bankInfo.bankName}
                  </div>
                  <div>
                    <strong>Số tài khoản:</strong> <code>{bankInfo.accountNumber}</code>
                  </div>
                  <div>
                    <strong>Chủ tài khoản:</strong> {bankInfo.accountName}
                  </div>
                  <div>
                    <strong>Số tiền VNĐ:</strong>{" "}
                    <strong className="text-primary">
                      {Number(order.amountVnd).toLocaleString("vi-VN")} VNĐ
                    </strong>
                  </div>
                  <div>
                    <strong>Trạng thái:</strong>{" "}
                    <Tag color={order.status === "paid" ? "green" : "gold"}>
                      {order.status === "paid"
                        ? "Đã thanh toán"
                        : order.status === "awaiting_verification"
                        ? "Chờ Admin xác minh"
                        : "Chưa thanh toán"}
                    </Tag>
                  </div>

                  {order.status === "pending" && (
                    <div className="border-top pt-2 mt-1 d-flex flex-column gap-2">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Mã giao dịch ngân hàng (FT...) *"
                        value={bankRef}
                        onChange={(e) => setBankRef(e.target.value)}
                      />
                      <div className="d-flex gap-2 align-items-center">
                        <label className="btn btn-sm btn-outline-secondary mb-0">
                          Tải ảnh biên lai
                          <input type="file" accept="image/*" hidden onChange={handleUploadReceipt} />
                        </label>
                        {proofFileUrl && <span className="text-success small">Đã đính kèm ảnh</span>}
                      </div>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Ghi chú thêm (tùy chọn)"
                        value={proofNote}
                        onChange={(e) => setProofNote(e.target.value)}
                      />
                      <button
                        type="button"
                        disabled={busy}
                        className="btn btn-sm btn-success"
                        onClick={handleSubmitVndProof}
                      >
                        {busy ? "Đang gửi..." : "Gửi bằng chứng chuyển khoản để xác minh"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            <MetaMaskWidget
              rateDoc={selectedRate}
              linkedWallet={linkedWallet}
              onWalletUpdated={setLinkedWallet}
              onAccountStateChange={setMmState}
              compact
              refreshTrigger={walletRefreshKey}
            />

            <div className="border rounded-3 p-3 bg-light small">
              <div className="alert alert-warning py-2 px-3 small mb-2">
                {selectedRate?.disclaimer ||
                  "Token thử nghiệm trên Testnet/Localhost dùng cho trình diễn DA4, không phải tài sản tiền thật."}
              </div>

              <div className="row g-2">
                <div className="col-6">
                  <span className="text-muted">Học phí VNĐ gốc:</span>
                  <div className="fw-bold">{Number(amountVnd).toLocaleString("vi-VN")} VNĐ</div>
                </div>
                <div className="col-6">
                  <span className="text-muted">Tỷ giá quy đổi:</span>
                  <div className="fw-bold">
                    1 {selectedRate?.tokenSymbol || "tUSDC"} ={" "}
                    {Number(rateVal).toLocaleString("vi-VN")} VNĐ
                  </div>
                </div>
                <div className="col-6">
                  <span className="text-muted">Số token phải thanh toán:</span>
                  <div className="h5 fw-bold text-primary mb-0">
                    {order?.tokenAmount || previewToken}{" "}
                    {order?.tokenSymbol || selectedRate?.tokenSymbol || "tUSDC"}
                  </div>
                </div>
                <div className="col-6">
                  <span className="text-muted">Mạng Blockchain:</span>
                  <div className="fw-bold">
                    {selectedRate?.networkName || "Chưa cấu hình mạng"}
                  </div>
                </div>
                <div className="col-12">
                  <span className="text-muted">Smart Contract nhận thanh toán: </span>
                  <code>{selectedRate?.paymentContractAddress || "Chưa triển khai"}</code>
                </div>
                {mmState && (
                  <div className="col-12">
                    <span className="text-muted">Số dư ví hiện tại: </span>
                    <strong>{mmState.balanceEth} ETH</strong>
                    {mmState.tokenBalance !== null && (
                      <span
                        className={`ms-2 fw-bold ${
                          Number(mmState.tokenBalance) < Number(order?.tokenAmount || previewToken)
                            ? "text-danger"
                            : "text-success"
                        }`}
                      >
                        · {Number(mmState.tokenBalance).toLocaleString("vi-VN")}{" "}
                        {selectedRate?.tokenSymbol || "tUSDC"}
                      </span>
                    )}
                  </div>
                )}
                {order && (
                  <>
                    <div className="col-6">
                      <span className="text-muted">Mã đơn hàng:</span>{" "}
                      <Tag color="blue">{order.orderCode}</Tag>
                    </div>
                    <div className="col-6">
                      <span className="text-muted">Trạng thái:</span>{" "}
                      <Tag
                        color={
                          order.status === "paid"
                            ? "green"
                            : order.status === "failed"
                            ? "red"
                            : "gold"
                        }
                      >
                        {order.status}
                      </Tag>
                    </div>
                  </>
                )}
              </div>

              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3 pt-2 border-top">
                {selectedRate?.tokenAddress && (
                  <button
                    type="button"
                    disabled={busy || !mmState}
                    className="btn btn-sm btn-outline-primary"
                    onClick={handleFaucet}
                  >
                    Nhận 500 {selectedRate.tokenSymbol} thử nghiệm (Faucet)
                  </button>
                )}

                <button
                  type="button"
                  disabled={
                    busy || !config ||
                    !selectedRate?.paymentContractAddress ||
                    !mmState?.address ||
                    order?.status === "paid"
                  }
                  className="btn btn-dark fw-semibold"
                  onClick={handlePayWithMetaMask}
                >
                  {busy
                    ? "Đang xử lý & xác minh trên Blockchain..."
                    : !order ? "Tạo đơn và kiểm tra tổng tiền" : `Thanh toán ${order?.tokenAmount || previewToken} ${
                        selectedRate?.tokenSymbol || "tUSDC"
                      } bằng MetaMask`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
