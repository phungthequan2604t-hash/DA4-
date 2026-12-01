import React, { useEffect, useState } from "react";
import { Modal, Tag } from "antd";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";

export default function TeacherEarningsPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [appealTarget, setAppealTarget] = useState(null);
  const [appealReason, setAppealReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/api/v1/rankings/earnings/mine");
      if (res.success && res.data) {
        setData(res.data);
      } else {
        toast.error(res.message || "Không thể tải dữ liệu thu nhập");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmitAppeal = async () => {
    if (!appealTarget || !appealReason.trim()) {
      toast.error("Vui lòng nhập nội dung giải trình / khiếu nại");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest(`/api/v1/rankings/earnings/${appealTarget._id}/appeal`, {
        method: "POST",
        body: JSON.stringify({ reason: appealReason.trim() }),
      });
      if (res.success) {
        toast.success(res.message);
        setAppealTarget(null);
        setAppealReason("");
        loadData();
      } else {
        toast.error(res.message || "Không thể gửi khiếu nại");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const s = data?.summary || {};
  const perf = data?.performance || {};
  const earnings = data?.earnings || [];
  const payouts = data?.payouts || [];

  return (
    <Layout title="Thu nhập, Thưởng & Chi trả Gia sư">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
        </div>
      ) : (
        <div className="d-flex flex-column gap-4">
          <div className="panel-card d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <div className="small text-muted">Cấp bậc hiệu suất hiện tại</div>
              <div className="h4 fw-bold mb-0">
                Hạng {perf.tier || "Bronze"}{" "}
                <Tag color="blue">Thưởng +{perf.bonusPercent || 0}%</Tag>
              </div>
              <small className="text-muted">
                Điểm xếp hạng: {perf.score || 0}/100 · Mức thưởng tăng theo Bronze / Silver / Gold / Diamond
              </small>
            </div>
            <div className="text-end">
              <div className="small text-muted">Số dư chờ thanh toán</div>
              <div className="h3 fw-bold text-success mb-0">
                {Number(s.availableBalance || 0).toLocaleString("vi-VN")} VNĐ
              </div>
            </div>
          </div>

          <div className="row g-3">
            {[
              { label: "Tổng thu nhập thực nhận", value: s.totalNet, color: "text-primary" },
              { label: "Thu nhập tuần này", value: s.weeklyNet, color: "text-dark" },
              { label: "Thu nhập tháng này", value: s.monthlyNet, color: "text-dark" },
              { label: "Thu nhập cơ bản", value: s.totalGross, color: "text-dark" },
              { label: "Tổng tiền thưởng", value: s.totalBonus, color: "text-success" },
              { label: "Tổng khấu trừ", value: s.totalDeduction, color: "text-danger" },
            ].map((card) => (
              <div className="col-6 col-md-4 col-lg-2" key={card.label}>
                <div className="panel-card h-100 p-3">
                  <div className="small text-muted">{card.label}</div>
                  <div className={`h6 fw-bold mt-2 mb-0 ${card.color}`}>
                    {Number(card.value || 0).toLocaleString("vi-VN")} đ
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="panel-card">
            <h5 className="fw-bold mb-3">Chi tiết thu nhập, thưởng & khấu trừ ({earnings.length})</h5>
            {earnings.length === 0 ? (
              <p className="text-muted mb-0">Chưa có bản ghi thu nhập nào.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle small">
                  <thead className="table-light">
                    <tr>
                      <th>Loại</th>
                      <th>Lý do / Nguồn</th>
                      <th>Cơ bản</th>
                      <th>Thưởng</th>
                      <th>Khấu trừ</th>
                      <th>Thực nhận</th>
                      <th>Trạng thái</th>
                      <th className="text-end">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {earnings.map((e) => (
                      <tr key={e._id}>
                        <td>
                          <Tag
                            color={
                              e.sourceType === "deduction"
                                ? "red"
                                : e.sourceType === "bonus" || e.sourceType === "weekly_top_reward"
                                ? "green"
                                : "blue"
                            }
                          >
                            {e.sourceType}
                          </Tag>
                        </td>
                        <td>
                          <div>{e.reason}</div>
                          {e.adminResolutionNote && (
                            <small className="text-muted">Phản hồi Admin: {e.adminResolutionNote}</small>
                          )}
                        </td>
                        <td>{Number(e.grossAmountVnd || 0).toLocaleString("vi-VN")} đ</td>
                        <td className="text-success">
                          +{Number(e.bonusAmountVnd || 0).toLocaleString("vi-VN")} đ
                        </td>
                        <td className="text-danger">
                          -{Number(e.deductionAmountVnd || 0).toLocaleString("vi-VN")} đ
                        </td>
                        <td className="fw-bold">
                          {Number(e.netAmountVnd || 0).toLocaleString("vi-VN")} đ
                        </td>
                        <td>
                          <Tag color={e.status === "waived" ? "default" : "blue"}>{e.status}</Tag>
                        </td>
                        <td className="text-end">
                          {e.sourceType === "deduction" && e.disputeStatus === "none" && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-warning"
                              onClick={() => {
                                setAppealTarget(e);
                                setAppealReason("");
                              }}
                            >
                              Khiếu nại
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="panel-card">
            <h5 className="fw-bold mb-3">Lịch sử chi trả thu nhập ({payouts.length})</h5>
            {payouts.length === 0 ? (
              <p className="text-muted mb-0">Chưa có phiếu chi trả nào.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle small">
                  <thead className="table-light">
                    <tr>
                      <th>Mã phiếu chi</th>
                      <th>Phương thức</th>
                      <th>Số tiền VNĐ</th>
                      <th>TxHash / Thông tin CK</th>
                      <th>Trạng thái</th>
                      <th>Ngày chi trả</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.map((p) => (
                      <tr key={p._id}>
                        <td><strong>{p.payoutCode}</strong></td>
                        <td>{p.method === "metamask_token" ? "MetaMask Crypto" : "Chuyển khoản VNĐ"}</td>
                        <td className="fw-bold text-success">
                          {Number(p.totalAmountVnd).toLocaleString("vi-VN")} VNĐ
                        </td>
                        <td>
                          <code>{p.txHash || p.recipientBankInfo || "—"}</code>
                        </td>
                        <td>
                          <Tag color={p.status === "paid" ? "green" : "gold"}>{p.status}</Tag>
                        </td>
                        <td>{p.paidAt ? dayjs(p.paidAt).format("DD/MM/YYYY HH:mm") : "Chờ duyệt"}</td>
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
        title="Khiếu nại khoản khấu trừ"
        open={Boolean(appealTarget)}
        onCancel={() => setAppealTarget(null)}
        onOk={handleSubmitAppeal}
        confirmLoading={submitting}
        okText="Gửi khiếu nại"
        cancelText="Đóng"
      >
        <p className="small text-muted">
          Khoản khấu trừ: <strong>{appealTarget?.reason}</strong>
        </p>
        <textarea
          className="form-control"
          rows={3}
          placeholder="Trình bày minh chứng / lý do khiếu nại để Admin xem xét..."
          value={appealReason}
          onChange={(e) => setAppealReason(e.target.value)}
        />
      </Modal>
    </Layout>
  );
}
