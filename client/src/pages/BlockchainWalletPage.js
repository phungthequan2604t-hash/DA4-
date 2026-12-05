import React, { useEffect, useMemo, useState } from "react";
import { Modal, Tag } from "antd";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../components/Layout";
import MetaMaskWidget from "../components/MetaMaskWidget";
import { apiRequest } from "../utils/api";
import { requestTestTokenFaucet } from "../utils/metamask";

const TX_STATUS_TABS = [
  { key: "all", label: "Tất cả" },
  { key: "confirmed", label: "Thành công" },
  { key: "pending", label: "Đang chờ" },
  { key: "failed", label: "Thất bại" },
];

export default function BlockchainWalletPage() {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [orders, setOrders] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [statusTab, setStatusTab] = useState("all");
  const [detailModal, setDetailModal] = useState(null);
  const [mmState, setMmState] = useState(null);
  const [fauceting, setFauceting] = useState(false);
  const [walletRefreshKey, setWalletRefreshKey] = useState(0);
  const [onChainDetail, setOnChainDetail] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cfgRes, walletRes] = await Promise.all([
        apiRequest("/api/v1/blockchain/config"),
        apiRequest("/api/v1/blockchain/wallet/mine"),
      ]);
      if (cfgRes.success) setConfig(cfgRes.data);
      if (walletRes.success && walletRes.data) {
        setWallet(walletRes.data.wallet);
        setOrders(walletRes.data.orders || []);
        setTransactions(walletRes.data.transactions || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const primaryRate = (config?.rates || [])[0] || null;

  const filteredTx = useMemo(() => {
    if (statusTab === "all") return transactions;
    return transactions.filter((t) => t.status === statusTab);
  }, [transactions, statusTab]);

  const handleFaucet = async () => {
    if (!primaryRate?.tokenAddress) return;
    setFauceting(true);
    try {
      await requestTestTokenFaucet(
        primaryRate.tokenAddress,
        primaryRate.decimals || 6,
        "500",
        primaryRate
      );
      setWalletRefreshKey((k) => k + 1);
      toast.success(`Đã nhận 500 ${primaryRate.tokenSymbol} thử nghiệm!`);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setFauceting(false);
    }
  };

  const handleOpenDetail = async (type, item) => {
    setDetailModal({ type, item });
    setOnChainDetail(null);
    const targetOrderId = type === "order" ? item._id : item.orderId;
    if (targetOrderId) {
      const res = await apiRequest(`/api/v1/blockchain/orders/${targetOrderId}`);
      if (res.success && res.data) {
        setDetailModal({
          type,
          item: type === "order" ? res.data.order || item : res.data.transaction || item,
          orderInfo: res.data.order || null,
        });
        setOnChainDetail(res.data.onChainOrder || null);
      }
    }
  };

  const handleRequestRefund = async (orderId) => {
    const reason = window.prompt("Nhập lý do yêu cầu hoàn tiền:");
    if (!reason || !reason.trim()) return;
    const res = await apiRequest(`/api/v1/blockchain/orders/${orderId}/refund-request`, {
      method: "POST",
      body: JSON.stringify({ reason: reason.trim() }),
    });
    if (res.success) {
      toast.success(res.message);
      loadData();
    } else {
      toast.error(res.message || "Không thể gửi yêu cầu hoàn tiền");
    }
  };

  const renderStatusTag = (st) => {
    const map = {
      paid: ["green", "Đã thanh toán"],
      confirmed: ["green", "Thành công"],
      pending: ["gold", "Đang chờ"],
      awaiting_verification: ["orange", "Chờ đối soát VNĐ"],
      confirming: ["processing", "Đang xác nhận Block"],
      failed: ["red", "Thất bại"],
      expired: ["default", "Hết hạn"],
      refund_requested: ["purple", "Yêu cầu hoàn tiền"],
      refunded: ["cyan", "Đã hoàn tiền"],
      cancelled: ["default", "Đã hủy"],
    };
    const [color, label] = map[st] || ["default", st];
    return <Tag color={color}>{label}</Tag>;
  };

  return (
    <Layout title="Ví Blockchain & Lịch sử thanh toán">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
        </div>
      ) : (
        <div className="d-flex flex-column gap-4">
          <MetaMaskWidget
            rateDoc={primaryRate}
            linkedWallet={wallet}
            onWalletUpdated={() => loadData()}
            onAccountStateChange={setMmState}
            refreshTrigger={walletRefreshKey}
          />

          <div className="panel-card">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h5 className="fw-bold mb-0">Thông tin ví liên kết & Mạng thử nghiệm</h5>
                <small className="text-muted">
                  {primaryRate?.disclaimer ||
                    "Hệ thống chỉ sử dụng Testnet / Localhost để thử nghiệm, không dùng tiền thật."}
                </small>
              </div>
              {primaryRate?.tokenAddress && mmState && (
                <button
                  type="button"
                  disabled={fauceting}
                  className="btn btn-sm btn-outline-primary"
                  onClick={handleFaucet}
                >
                  {fauceting
                    ? "Đang nhận token..."
                    : `Nhận 500 ${primaryRate.tokenSymbol} thử nghiệm`}
                </button>
              )}
            </div>

            <div className="row g-3 small">
              <div className="col-md-4">
                <div className="p-3 rounded border bg-light">
                  <div className="text-muted">Ví đã xác minh với tài khoản DA4</div>
                  <div className="fw-bold mt-1">
                    {wallet?.status === "linked" ? (
                      <code className="text-success">{wallet.walletAddress}</code>
                    ) : (
                      "Chưa liên kết ví"
                    )}
                  </div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="p-3 rounded border bg-light">
                  <div className="text-muted">Tỷ giá hệ thống đang áp dụng</div>
                  <div className="fw-bold mt-1">
                    1 {primaryRate?.tokenSymbol || "tUSDC"} ={" "}
                    {Number(primaryRate?.vndPerToken || 25000).toLocaleString("vi-VN")} VNĐ
                  </div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="p-3 rounded border bg-light">
                  <div className="text-muted">Smart Contract Thanh toán</div>
                  <div className="fw-bold mt-1 text-truncate">
                    <code>{primaryRate?.paymentContractAddress || "Chưa cấu hình"}</code>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="panel-card">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h5 className="fw-bold mb-0">Lịch sử giao dịch Blockchain ({filteredTx.length})</h5>
              <div className="btn-group btn-group-sm">
                {TX_STATUS_TABS.map((t) => {
                  const cnt =
                    t.key === "all"
                      ? transactions.length
                      : transactions.filter((tx) => tx.status === t.key).length;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      className={`btn ${
                        statusTab === t.key ? "btn-primary" : "btn-outline-secondary"
                      }`}
                      onClick={() => setStatusTab(t.key)}
                    >
                      {t.label} ({cnt})
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredTx.length === 0 ? (
              <p className="text-muted mb-0">Chưa có giao dịch Blockchain nào trong mục này.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle small">
                  <thead className="table-light">
                    <tr>
                      <th>Mã đơn</th>
                      <th>Transaction Hash</th>
                      <th>Người thanh toán</th>
                      <th>Gia sư</th>
                      <th>Số tiền</th>
                      <th>Trạng thái</th>
                      <th>Thời gian</th>
                      <th className="text-end">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTx.map((tx) => (
                      <tr key={tx._id}>
                        <td>
                          <div className="fw-semibold">{tx.orderCode || tx.txType}</div>
                          {tx.targetTitle && (
                            <div className="text-muted" style={{ fontSize: 11 }}>
                              {tx.targetTitle}
                            </div>
                          )}
                        </td>
                        <td>
                          <code>{tx.txHash ? `${tx.txHash.slice(0, 14)}...` : "—"}</code>
                        </td>
                        <td>
                          <div>{tx.payerName || "Sinh viên"}</div>
                          <div className="text-muted" style={{ fontSize: 11 }}>
                            <code>{tx.walletAddress ? `${tx.walletAddress.slice(0, 8)}...${tx.walletAddress.slice(-4)}` : ""}</code>
                          </div>
                        </td>
                        <td>{tx.teacherName || "—"}</td>
                        <td>
                          <div>
                            <strong>{tx.tokenAmount} {tx.tokenSymbol}</strong>
                          </div>
                          <div className="text-muted">
                            {Number(tx.amountVnd || 0).toLocaleString("vi-VN")} VNĐ
                          </div>
                        </td>
                        <td>{renderStatusTag(tx.status)}</td>
                        <td>{dayjs(tx.createdAt).format("DD/MM/YYYY HH:mm")}</td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-1">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handleOpenDetail("tx", tx)}
                            >
                              Xem
                            </button>
                            {tx.explorerTxUrl && (
                              <a
                                href={tx.explorerTxUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-sm btn-outline-dark"
                              >
                                Explorer
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="panel-card">
            <h5 className="fw-bold mb-3">Đơn hàng thanh toán VNĐ & MetaMask ({orders.length})</h5>
            {orders.length === 0 ? (
              <p className="text-muted mb-0">Bạn chưa có đơn hàng thanh toán nào.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle small">
                  <thead className="table-light">
                    <tr>
                      <th>Mã đơn</th>
                      <th>Nội dung</th>
                      <th>Phương thức</th>
                      <th>Số tiền VNĐ</th>
                      <th>Token quy đổi</th>
                      <th>Trạng thái</th>
                      <th className="text-end">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((ord) => (
                      <tr key={ord._id}>
                        <td>
                          <strong>{ord.orderCode}</strong>
                        </td>
                        <td>{ord.targetTitle}</td>
                        <td>
                          {ord.paymentMethod === "metamask_token"
                            ? "MetaMask Crypto"
                            : "Chuyển khoản VNĐ / VietQR"}
                        </td>
                        <td>{Number(ord.amountVnd).toLocaleString("vi-VN")} VNĐ</td>
                        <td>
                          {ord.paymentMethod === "metamask_token"
                            ? `${ord.tokenAmount} ${ord.tokenSymbol}`
                            : "—"}
                        </td>
                        <td>{renderStatusTag(ord.status)}</td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-1">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => handleOpenDetail("order", ord)}
                            >
                              Chi tiết
                            </button>
                            {ord.status === "paid" && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-warning"
                                onClick={() => handleRequestRefund(ord._id)}
                              >
                                Hoàn tiền
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        title="Chi tiết giao dịch"
        open={Boolean(detailModal)}
        onCancel={() => {
          setDetailModal(null);
          setOnChainDetail(null);
        }}
        footer={null}
      >
        {detailModal && (
          <div className="small d-flex flex-column gap-2">
            {detailModal.type === "tx" ? (
              <>
                <div><strong>TxHash:</strong> <code>{detailModal.item.txHash}</code></div>
                <div><strong>Mã đơn:</strong> {detailModal.item.orderCode}</div>
                {(detailModal.item.targetTitle || detailModal.orderInfo?.targetTitle) && (
                  <div><strong>Nội dung:</strong> {detailModal.item.targetTitle || detailModal.orderInfo?.targetTitle}</div>
                )}
                <div><strong>Người thanh toán:</strong> {detailModal.item.payerName || detailModal.orderInfo?.payerName || "Sinh viên"}</div>
                {(detailModal.item.teacherName || detailModal.orderInfo?.teacherName) && (
                  <div><strong>Gia sư:</strong> {detailModal.item.teacherName || detailModal.orderInfo?.teacherName}</div>
                )}
                <div><strong>Ví gửi:</strong> <code>{detailModal.item.walletAddress}</code></div>
                <div><strong>Contract:</strong> <code>{detailModal.item.contractAddress}</code></div>
                <div><strong>Số token:</strong> {detailModal.item.tokenAmount} {detailModal.item.tokenSymbol}</div>
                <div><strong>Quy đổi VNĐ:</strong> {Number(detailModal.item.amountVnd || 0).toLocaleString("vi-VN")} VNĐ</div>
                <div><strong>Trạng thái:</strong> {renderStatusTag(detailModal.item.status)}</div>
                <div><strong>Thời gian:</strong> {dayjs(detailModal.item.createdAt).format("DD/MM/YYYY HH:mm:ss")}</div>
                <div><strong>Block / Confirmations:</strong> #{detailModal.item.blockNumber} ({detailModal.item.confirmations} xác nhận)</div>
                <div><strong>Gas Fee:</strong> {detailModal.item.gasFeeNative} ETH</div>
                <div><strong>Mạng:</strong> {detailModal.item.networkName} (Chain ID: {detailModal.item.networkId})</div>
                {onChainDetail?.deployed && (
                  <div className="p-2 rounded bg-light border">
                    <strong>Đối chiếu Smart Contract:</strong>{" "}
                    {onChainDetail.paid ? "Đã ghi nhận thanh toán on-chain" : "Chưa ghi nhận on-chain"}
                    {onChainDetail.refunded ? " (Đã hoàn tiền)" : ""}
                  </div>
                )}
                {detailModal.item.errorMessage && (
                  <div className="text-danger"><strong>Lỗi:</strong> {detailModal.item.errorMessage}</div>
                )}
              </>
            ) : (
              <>
                <div><strong>Mã đơn hàng:</strong> {detailModal.item.orderCode}</div>
                <div><strong>Nội dung:</strong> {detailModal.item.targetTitle}</div>
                {detailModal.item.payerName && (
                  <div><strong>Người thanh toán:</strong> {detailModal.item.payerName}</div>
                )}
                {detailModal.item.teacherName && (
                  <div><strong>Gia sư:</strong> {detailModal.item.teacherName}</div>
                )}
                <div><strong>Học phí VNĐ:</strong> {Number(detailModal.item.amountVnd).toLocaleString("vi-VN")} VNĐ</div>
                <div><strong>Phương thức:</strong> {detailModal.item.paymentMethod}</div>
                <div><strong>Trạng thái:</strong> {renderStatusTag(detailModal.item.status)}</div>
                <div><strong>Thời gian tạo:</strong> {dayjs(detailModal.item.createdAt).format("DD/MM/YYYY HH:mm:ss")}</div>
                <div><strong>Tỷ giá lúc tạo:</strong> 1 {detailModal.item.tokenSymbol} = {Number(detailModal.item.exchangeRateVndPerToken).toLocaleString("vi-VN")} VNĐ</div>
                <div><strong>Số token:</strong> {detailModal.item.tokenAmount} {detailModal.item.tokenSymbol}</div>
                {detailModal.item.bankReferenceCode && (
                  <div><strong>Mã GD Ngân hàng:</strong> {detailModal.item.bankReferenceCode}</div>
                )}
                {detailModal.item.txHash && (
                  <div><strong>TxHash:</strong> <code>{detailModal.item.txHash}</code></div>
                )}
                {onChainDetail?.deployed && (
                  <div className="p-2 rounded bg-light border">
                    <strong>Đối chiếu Smart Contract:</strong>{" "}
                    {onChainDetail.paid ? "Đã ghi nhận thanh toán on-chain" : "Chưa ghi nhận on-chain"}
                  </div>
                )}
                {detailModal.item.failureReason && (
                  <div className="text-danger"><strong>Ghi chú lỗi:</strong> {detailModal.item.failureReason}</div>
                )}
              </>
            )}
          </div>
        )}
      </Modal>
    </Layout>
  );
}
