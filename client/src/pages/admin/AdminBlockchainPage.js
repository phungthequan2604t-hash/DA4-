import PlatformRevenue from "./PlatformRevenue";
import React, { useEffect, useState } from "react";
import { Modal, Tabs, Tag } from "antd";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest, resolveAssetUrl } from "../../utils/api";

export default function AdminBlockchainPage() {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState({ wallets: [], orders: [], transactions: [], rates: [] });
  const [rankCfg, setRankCfg] = useState(null);
  const [snapshots, setSnapshots] = useState([]);
  const [earningsData, setEarningsData] = useState({ earnings: [], payouts: [], teachers: [] });

  const [rateForm, setRateForm] = useState({
    tokenSymbol: "tUSDC",
    tokenName: "DA4 Test USD Coin",
    tokenAddress: "",
    vndPerToken: 25000,
    networkId: 31337,
    networkName: "Hardhat Localhost (31337)",
    rpcUrl: "http://127.0.0.1:8545",
    explorerUrl: "",
    paymentContractAddress: "",
    certificateContractAddress: "",
    treasuryAddress: "",
    confirmationsRequired: 1,
  });

  const [adjForm, setAdjForm] = useState({
    teacherID: "",
    type: "bonus",
    amountVnd: 100000,
    reason: "",
    evidenceNote: "",
    verified: false,
  });

  const [payoutForm, setPayoutForm] = useState({
    teacherID: "",
    amountVnd: 200000,
    method: "vnd_bank",
    recipientBankInfo: "",
    txHash: "",
    note: "",
    approveAndPay: true,
  });

  const [verifyModal, setVerifyModal] = useState(null);
  const [verifyNote, setVerifyNote] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [ovRes, cfgRes, snapRes, earnRes] = await Promise.all([
        apiRequest("/api/v1/admin/blockchain/overview"),
        apiRequest("/api/v1/admin/rankings/config"),
        apiRequest("/api/v1/rankings/weekly-snapshots"),
        apiRequest("/api/v1/admin/earnings"),
      ]);
      if (ovRes.success && ovRes.data) {
        setOverview(ovRes.data);
        if ((ovRes.data.rates || [])[0]) {
          setRateForm((prev) => ({ ...prev, ...ovRes.data.rates[0] }));
        }
      }
      if (cfgRes.success && cfgRes.data) setRankCfg(cfgRes.data);
      if (snapRes.success) setSnapshots(snapRes.data || []);
      if (earnRes.success && earnRes.data) setEarningsData(earnRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleVerifyVndOrder = async (approve) => {
    if (!verifyModal) return;
    setBusy(true);
    try {
      const res = await apiRequest(`/api/v1/admin/blockchain/orders/${verifyModal._id}/verify-vnd`, {
        method: "PATCH",
        body: JSON.stringify({ approve, note: verifyNote }),
      });
      if (res.success) {
        toast.success(res.message);
        setVerifyModal(null);
        setVerifyNote("");
        loadAll();
      } else {
        toast.error(res.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRefundOrder = async (orderId, approve) => {
    const refundTxHash = approve ? window.prompt("Nhập TxHash / Mã tham chiếu hoàn tiền (tùy chọn):") || "" : "";
    const res = await apiRequest(`/api/v1/admin/blockchain/orders/${orderId}/refund`, {
      method: "PATCH",
      body: JSON.stringify({ approve, refundTxHash }),
    });
    if (res.success) {
      toast.success(res.message);
      loadAll();
    } else {
      toast.error(res.message);
    }
  };

  const handleSaveRate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest("/api/v1/admin/blockchain/rates", {
        method: "POST",
        body: JSON.stringify(rateForm),
      });
      if (res.success) {
        toast.success(res.message);
        loadAll();
      } else {
        toast.error(res.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRankingConfig = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest("/api/v1/admin/rankings/config", {
        method: "PUT",
        body: JSON.stringify(rankCfg),
      });
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleFinalizeWeek = async () => {
    setBusy(true);
    try {
      const res = await apiRequest("/api/v1/admin/rankings/finalize-week", {
        method: "POST",
        body: JSON.stringify({}),
      });
      if (res.success) {
        toast.success(res.message);
        loadAll();
      } else {
        toast.error(res.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAdjustEarning = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest("/api/v1/admin/earnings/adjust", {
        method: "POST",
        body: JSON.stringify(adjForm),
      });
      if (res.success) {
        toast.success(res.message);
        setAdjForm((p) => ({ ...p, reason: "", evidenceNote: "", verified: false }));
        loadAll();
      } else {
        toast.error(res.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResolveDispute = async (id, decision) => {
    const note = window.prompt("Ghi chú xử lý khiếu nại:") || "";
    const res = await apiRequest(`/api/v1/admin/earnings/${id}/resolve-dispute`, {
      method: "PATCH",
      body: JSON.stringify({ decision, note }),
    });
    if (res.success) {
      toast.success(res.message);
      loadAll();
    } else {
      toast.error(res.message);
    }
  };

  const handleCreatePayout = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest("/api/v1/admin/payouts", {
        method: "POST",
        body: JSON.stringify(payoutForm),
      });
      if (res.success) {
        toast.success(res.message);
        loadAll();
      } else {
        toast.error(res.message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Quản trị Blockchain, Thanh toán, Top Gia sư & Thu nhập">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
        </div>
      ) : (
        <div className="panel-card">
          <Tabs
            items={[
              {key:"platform-revenue",label:"Doanh thu nền tảng",children:<PlatformRevenue />},
              {
                key: "orders",
                label: `Đơn hàng (${overview.orders.length})`,
                children: (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle small">
                      <thead className="table-light">
                        <tr>
                          <th>Mã đơn</th>
                          <th>Nội dung</th>
                          <th>Phương thức</th>
                          <th>VNĐ</th>
                          <th>Token</th>
                          <th>Trạng thái</th>
                          <th className="text-end">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.orders.map((o) => (
                          <tr key={o._id}>
                            <td><strong>{o.orderCode}</strong></td>
                            <td>{o.targetTitle}</td>
                            <td>{o.paymentMethod}</td>
                            <td>{Number(o.amountVnd).toLocaleString("vi-VN")} đ</td>
                            <td>{o.paymentMethod === "metamask_token" ? `${o.tokenAmount} ${o.tokenSymbol}` : "—"}</td>
                            <td><Tag color={o.status === "paid" ? "green" : "gold"}>{o.status}</Tag></td>
                            <td className="text-end">
                              {o.status === "awaiting_verification" && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary"
                                  onClick={() => setVerifyModal(o)}
                                >
                                  Đối soát VNĐ
                                </button>
                              )}
                              {o.status === "refund_requested" && (
                                <div className="d-inline-flex gap-1">
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-success"
                                    onClick={() => handleRefundOrder(o._id, true)}
                                  >
                                    Hoàn tiền
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-danger"
                                    onClick={() => handleRefundOrder(o._id, false)}
                                  >
                                    Từ chối
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ),
              },
              {
                key: "transactions",
                label: `Giao dịch Blockchain (${overview.transactions.length})`,
                children: (
                  <div className="table-responsive">
                    <div className="alert alert-info small py-2">
                      Sổ cái giao dịch Blockchain chỉ đọc nhằm bảo toàn tính minh bạch, không thể chỉnh sửa từ Admin UI.
                    </div>
                    <table className="table table-sm align-middle small">
                      <thead className="table-light">
                        <tr>
                          <th>TxHash</th>
                          <th>Loại</th>
                          <th>Mã đơn</th>
                          <th>Ví</th>
                          <th>Giá trị</th>
                          <th>Mạng</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.transactions.map((t) => (
                          <tr key={t._id}>
                            <td><code>{t.txHash.slice(0, 16)}...</code></td>
                            <td>{t.txType}</td>
                            <td>{t.orderCode || "—"}</td>
                            <td><code>{t.walletAddress || "—"}</code></td>
                            <td>{t.tokenAmount} {t.tokenSymbol} ({Number(t.amountVnd || 0).toLocaleString("vi-VN")} đ)</td>
                            <td>{t.networkName}</td>
                            <td><Tag color={t.status === "confirmed" ? "green" : "red"}>{t.status}</Tag></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ),
              },
              {
                key: "wallets",
                label: `Ví đã liên kết (${overview.wallets.length})`,
                children: (
                  <div className="table-responsive">
                    <table className="table table-sm align-middle small">
                      <thead className="table-light">
                        <tr>
                          <th>User ID</th>
                          <th>Vai trò</th>
                          <th>Địa chỉ ví</th>
                          <th>Mạng</th>
                          <th>Trạng thái</th>
                          <th>Ngày liên kết</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.wallets.map((w) => (
                          <tr key={w._id}>
                            <td><code>{w.userId}</code></td>
                            <td>{w.userRole}</td>
                            <td><code>{w.walletAddress}</code></td>
                            <td>{w.networkName} ({w.networkId})</td>
                            <td><Tag color={w.status === "linked" ? "green" : "default"}>{w.status}</Tag></td>
                            <td>{w.linkedAt ? dayjs(w.linkedAt).format("DD/MM/YYYY HH:mm") : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ),
              },
              {
                key: "rates",
                label: "Tỷ giá, Token & Mạng",
                children: (
                  <form onSubmit={handleSaveRate} className="row g-3 small">
                    <div className="col-md-3">
                      <label className="form-label fw-medium">Token Symbol</label>
                      <input className="form-control" value={rateForm.tokenSymbol} onChange={(e) => setRateForm((p) => ({ ...p, tokenSymbol: e.target.value }))} />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-medium">Tỷ giá (VNĐ / 1 Token)</label>
                      <input type="number" className="form-control" value={rateForm.vndPerToken} onChange={(e) => setRateForm((p) => ({ ...p, vndPerToken: Number(e.target.value) }))} />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-medium">Chain ID</label>
                      <input type="number" className="form-control" value={rateForm.networkId} onChange={(e) => setRateForm((p) => ({ ...p, networkId: Number(e.target.value) }))} />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-medium">Số Confirmations</label>
                      <input type="number" min={1} className="form-control" value={rateForm.confirmationsRequired} onChange={(e) => setRateForm((p) => ({ ...p, confirmationsRequired: Number(e.target.value) }))} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-medium">Tên mạng Blockchain</label>
                      <input className="form-control" value={rateForm.networkName} onChange={(e) => setRateForm((p) => ({ ...p, networkName: e.target.value }))} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-medium">RPC URL</label>
                      <input className="form-control" value={rateForm.rpcUrl} onChange={(e) => setRateForm((p) => ({ ...p, rpcUrl: e.target.value }))} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-medium">Token Contract Address</label>
                      <input className="form-control" value={rateForm.tokenAddress} onChange={(e) => setRateForm((p) => ({ ...p, tokenAddress: e.target.value }))} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-medium">Payment Smart Contract Address</label>
                      <input className="form-control" value={rateForm.paymentContractAddress} onChange={(e) => setRateForm((p) => ({ ...p, paymentContractAddress: e.target.value }))} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-medium">Certificate Contract Address</label>
                      <input className="form-control" value={rateForm.certificateContractAddress} onChange={(e) => setRateForm((p) => ({ ...p, certificateContractAddress: e.target.value }))} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-medium">Explorer URL (tùy chọn)</label>
                      <input className="form-control" value={rateForm.explorerUrl} onChange={(e) => setRateForm((p) => ({ ...p, explorerUrl: e.target.value }))} />
                    </div>
                    <div className="col-12">
                      <button type="submit" disabled={busy} className="btn btn-primary">
                        Lưu cấu hình mạng & tỷ giá
                      </button>
                    </div>
                  </form>
                ),
              },
              {
                key: "ranking",
                label: "Xếp hạng & Chốt Top Tuần",
                children: (
                  <div className="d-flex flex-column gap-4">
                    {rankCfg && (
                      <form onSubmit={handleSaveRankingConfig} className="row g-2 small border rounded p-3 bg-light">
                        <div className="col-12 fw-bold mb-1">Cấu hình trọng số (40/25/20/10/5) & Thưởng cấp độ</div>
                        {[
                          ["ratingWeight", "Đánh giá SV (%)"],
                          ["learningOutcomeWeight", "KQ học tập (%)"],
                          ["completedCoursesWeight", "Khóa HT (%)"],
                          ["completionRateWeight", "Tỷ lệ lịch (%)"],
                          ["responsivenessWeight", "Phản hồi (%)"],
                          ["silverBonusPercent", "Thưởng Silver (%)"],
                          ["goldBonusPercent", "Thưởng Gold (%)"],
                          ["diamondBonusPercent", "Thưởng Diamond (%)"],
                        ].map(([k, label]) => (
                          <div className="col-6 col-md-3" key={k}>
                            <label className="form-label mb-1">{label}</label>
                            <input
                              type="number"
                              className="form-control form-control-sm"
                              value={rankCfg[k] ?? 0}
                              onChange={(e) => setRankCfg((p) => ({ ...p, [k]: Number(e.target.value) }))}
                            />
                          </div>
                        ))}
                        <div className="col-12 mt-2 d-flex gap-2">
                          <button type="submit" disabled={busy} className="btn btn-sm btn-primary">
                            Lưu trọng số
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            className="btn btn-sm btn-success"
                            onClick={handleFinalizeWeek}
                          >
                            Chốt Top 1–3 Tuần này & Tạo ảnh tuyên dương
                          </button>
                        </div>
                      </form>
                    )}

                    <div>
                      <h6 className="fw-bold">Lịch sử Tuần đã chốt ({snapshots.length})</h6>
                      {snapshots.map((snap) => (
                        <div key={snap._id} className="border rounded p-3 mb-2 small">
                          <div className="fw-bold mb-2">{snap.weekLabel} ({snap.weekKey})</div>
                          <div className="row g-2">
                            {(snap.topTutors || []).map((t) => (
                              <div className="col-md-4" key={t.rank}>
                                {t.posterUrl && (
                                  <img
                                    src={resolveAssetUrl(t.posterUrl)}
                                    alt={t.teacherName}
                                    className="img-fluid rounded border mb-1"
                                  />
                                )}
                                <div className="d-flex justify-content-between align-items-center">
                                  <span>Top {t.rank}: {t.teacherName} ({t.score}đ)</span>
                                  {t.posterUrl && (
                                    <a href={resolveAssetUrl(t.posterUrl)} download className="btn btn-sm btn-outline-primary py-0">
                                      Tải
                                    </a>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ),
              },
              {
                key: "earnings",
                label: "Thu nhập, Thưởng/Khấu trừ & Chi trả",
                children: (
                  <div className="d-flex flex-column gap-4 small">
                    <div className="row g-3">
                      <div className="col-md-6">
                        <form onSubmit={handleAdjustEarning} className="border rounded p-3 d-flex flex-column gap-2">
                          <h6 className="fw-bold mb-1">Thưởng / Khấu trừ có xác minh</h6>
                          <select
                            className="form-select form-select-sm"
                            value={adjForm.teacherID}
                            onChange={(e) => setAdjForm((p) => ({ ...p, teacherID: e.target.value }))}
                            required
                          >
                            <option value="">-- Chọn Gia sư --</option>
                            {earningsData.teachers.map((t) => (
                              <option key={t._id} value={t._id}>{t.name} ({t.email})</option>
                            ))}
                          </select>
                          <div className="row g-2">
                            <div className="col-6">
                              <select
                                className="form-select form-select-sm"
                                value={adjForm.type}
                                onChange={(e) => setAdjForm((p) => ({ ...p, type: e.target.value }))}
                              >
                                <option value="bonus">Thưởng thành tích</option>
                                <option value="deduction">Khấu trừ chất lượng (tối đa 15%)</option>
                              </select>
                            </div>
                            <div className="col-6">
                              <input
                                type="number"
                                min={1000}
                                className="form-control form-control-sm"
                                placeholder="Số tiền VNĐ"
                                value={adjForm.amountVnd}
                                onChange={(e) => setAdjForm((p) => ({ ...p, amountVnd: Number(e.target.value) }))}
                              />
                            </div>
                          </div>
                          <input
                            className="form-control form-control-sm"
                            placeholder="Lý do rõ ràng *"
                            value={adjForm.reason}
                            onChange={(e) => setAdjForm((p) => ({ ...p, reason: e.target.value }))}
                            required
                          />
                          <input
                            className="form-control form-control-sm"
                            placeholder="Căn cứ đánh giá / bằng chứng xác minh"
                            value={adjForm.evidenceNote}
                            onChange={(e) => setAdjForm((p) => ({ ...p, evidenceNote: e.target.value }))}
                          />
                          {adjForm.type === "deduction" && (
                            <div className="form-check">
                              <input
                                id="verify-deduction"
                                type="checkbox"
                                className="form-check-input"
                                checked={adjForm.verified}
                                onChange={(e) => setAdjForm((p) => ({ ...p, verified: e.target.checked }))}
                              />
                              <label className="form-check-label" htmlFor="verify-deduction">
                                Xác nhận đã kiểm tra căn cứ đánh giá (không trừ oan chỉ vì SV thi trượt)
                              </label>
                            </div>
                          )}
                          <button type="submit" disabled={busy} className="btn btn-sm btn-primary">
                            Ghi nhận
                          </button>
                        </form>
                      </div>

                      <div className="col-md-6">
                        <form onSubmit={handleCreatePayout} className="border rounded p-3 d-flex flex-column gap-2">
                          <h6 className="fw-bold mb-1">Chi trả thu nhập cho Gia sư</h6>
                          <select
                            className="form-select form-select-sm"
                            value={payoutForm.teacherID}
                            onChange={(e) => setPayoutForm((p) => ({ ...p, teacherID: e.target.value }))}
                            required
                          >
                            <option value="">-- Chọn Gia sư --</option>
                            {earningsData.teachers.map((t) => (
                              <option key={t._id} value={t._id}>{t.name} ({t.email})</option>
                            ))}
                          </select>
                          <div className="row g-2">
                            <div className="col-6">
                              <input
                                type="number"
                                min={10000}
                                className="form-control form-control-sm"
                                placeholder="Số tiền chi (VNĐ)"
                                value={payoutForm.amountVnd}
                                onChange={(e) => setPayoutForm((p) => ({ ...p, amountVnd: Number(e.target.value) }))}
                              />
                            </div>
                            <div className="col-6">
                              <select
                                className="form-select form-select-sm"
                                value={payoutForm.method}
                                onChange={(e) => setPayoutForm((p) => ({ ...p, method: e.target.value }))}
                              >
                                <option value="vnd_bank">Chuyển khoản VNĐ</option>
                                <option value="metamask_token">MetaMask Token</option>
                              </select>
                            </div>
                          </div>
                          {payoutForm.method === "metamask_token" ? (
                            <input
                              className="form-control form-control-sm"
                              placeholder="Transaction Hash chi trả Crypto"
                              value={payoutForm.txHash}
                              onChange={(e) => setPayoutForm((p) => ({ ...p, txHash: e.target.value }))}
                            />
                          ) : (
                            <input
                              className="form-control form-control-sm"
                              placeholder="Số TK / Ngân hàng nhận của gia sư"
                              value={payoutForm.recipientBankInfo}
                              onChange={(e) => setPayoutForm((p) => ({ ...p, recipientBankInfo: e.target.value }))}
                            />
                          )}
                          <button type="submit" disabled={busy} className="btn btn-sm btn-success">
                            Phê duyệt & Chi trả
                          </button>
                        </form>
                      </div>
                    </div>

                    <div className="table-responsive">
                      <table className="table table-sm align-middle">
                        <thead className="table-light">
                          <tr>
                            <th>Gia sư</th>
                            <th>Loại</th>
                            <th>Lý do</th>
                            <th>Thực nhận</th>
                            <th>Khiếu nại</th>
                            <th className="text-end">Xử lý</th>
                          </tr>
                        </thead>
                        <tbody>
                          {earningsData.earnings.map((e) => (
                            <tr key={e._id}>
                              <td>{e.teacherID?.name || "—"}</td>
                              <td>{e.sourceType}</td>
                              <td>
                                {e.reason}
                                {e.appealReason && <div className="text-warning-emphasis">Khiếu nại: {e.appealReason}</div>}
                              </td>
                              <td>{Number(e.netAmountVnd).toLocaleString("vi-VN")} đ</td>
                              <td>{e.disputeStatus}</td>
                              <td className="text-end">
                                {e.disputeStatus === "appealing" && (
                                  <div className="d-inline-flex gap-1">
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-success py-0"
                                      onClick={() => handleResolveDispute(e._id, "resolved_waived")}
                                    >
                                      Hủy khấu trừ
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-danger py-0"
                                      onClick={() => handleResolveDispute(e._id, "resolved_kept")}
                                    >
                                      Giữ nguyên
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}

      <Modal
        title="Đối soát bằng chứng chuyển khoản VNĐ"
        open={Boolean(verifyModal)}
        onCancel={() => setVerifyModal(null)}
        footer={null}
      >
        {verifyModal && (
          <div className="small d-flex flex-column gap-2">
            <div><strong>Mã đơn:</strong> {verifyModal.orderCode}</div>
            <div><strong>Số tiền:</strong> {Number(verifyModal.amountVnd).toLocaleString("vi-VN")} VNĐ</div>
            <div><strong>Mã GD Ngân hàng:</strong> {verifyModal.bankReferenceCode || "Không có"}</div>
            <div><strong>Ghi chú SV:</strong> {verifyModal.proofNote || "—"}</div>
            {verifyModal.proofImageUrl && (
              <img
                src={resolveAssetUrl(verifyModal.proofImageUrl)}
                alt="Biên lai"
                className="img-fluid rounded border"
              />
            )}
            <textarea
              className="form-control mt-2"
              rows={2}
              placeholder="Ghi chú đối soát của Admin..."
              value={verifyNote}
              onChange={(e) => setVerifyNote(e.target.value)}
            />
            <div className="d-flex justify-content-end gap-2 mt-2">
              <button
                type="button"
                disabled={busy}
                className="btn btn-danger btn-sm"
                onClick={() => handleVerifyVndOrder(false)}
              >
                Từ chối
              </button>
              <button
                type="button"
                disabled={busy}
                className="btn btn-success btn-sm"
                onClick={() => handleVerifyVndOrder(true)}
              >
                Xác nhận đã nhận tiền & Kích hoạt
              </button>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
}
