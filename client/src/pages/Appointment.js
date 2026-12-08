import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pagination, Rate, Tag } from "antd";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../components/Layout";
import DualPaymentModal from "../components/DualPaymentModal";
import { apiRequest } from "../utils/api";
import {
  hinhThucDayTiengViet,
  mauTrangThaiLichHen,
  thongBaoTiengViet,
  trangThaiTiengViet,
} from "../utils/vi";

const STATUS_TABS = [
  { key: "all", label: "Tất cả" },
  { key: "pending", label: "Chờ xác nhận" },
  { key: "accepted", label: "Đã xác nhận" },
  { key: "completed", label: "Đã hoàn thành" },
  { key: "rejected", label: "Đã từ chối" },
  { key: "cancelled", label: "Đã hủy" },
];

const UserAppointment = () => {
  const [appointments, setAppointments] = useState([]);
  const [serverSummary, setServerSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [detailModal, setDetailModal] = useState({ open: false, data: null });
  const [cancelModal, setCancelModal] = useState({ open: false, id: null, reason: "" });
  const [rescheduleModal, setRescheduleModal] = useState({
    open: false,
    id: null,
    newDate: "",
    newStartTime: "09:00",
    newEndTime: "10:00",
    reason: "",
    submitting: false,
  });
  const [paySession, setPaySession] = useState(null);
  const [reviewModal, setReviewModal] = useState({
    open: false,
    session: null,
    criteria: {
      teachingQuality: 5,
      communication: 5,
      attitude: 5,
      supportLevel: 5,
      effectiveness: 5,
    },
    comment: "",
    submitting: false,
  });

  const fetchAppointments = async () => {
    setIsLoading(true);
    try {
      const res = await apiRequest("/api/v1/user/appointments");
      if (Array.isArray(res)) {
        setAppointments(res);
        setServerSummary(null);
      } else if (res.success && res.data) {
        setAppointments(Array.isArray(res.data.items) ? res.data.items : []);
        setServerSummary(res.data.summary || null);
      } else {
        setAppointments([]);
        setServerSummary(null);
        if (res.message) toast.error(res.message);
      }
    } catch (error) {
      toast.error("Không thể tải danh sách lịch hẹn");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((app) => {
      if (statusFilter !== "all") {
        if (statusFilter === "accepted") {
          if (app.status !== "accepted" && app.status !== "confirmed") return false;
        } else if (app.status !== statusFilter) {
          return false;
        }
      }
      if (dateFilter) {
        const appDate = app.date || String(app.scheduleDateTime || "").slice(0, 10);
        if (appDate !== dateFilter && !String(app.scheduleDateTime || "").startsWith(dateFilter)) {
          return false;
        }
      }
      if (search.trim()) {
        const kw = search.trim().toLowerCase();
        const teacherName = String(app.teacherID?.name || "").toLowerCase();
        const speciality = String(app.teacherID?.speciality || "").toLowerCase();
        const subject = String(app.subject || "").toLowerCase();
        if (!teacherName.includes(kw) && !subject.includes(kw) && !speciality.includes(kw)) return false;
      }
      return true;
    });
  }, [appointments, statusFilter, dateFilter, search]);

  const pagedAppointments = filteredAppointments.slice((page - 1) * pageSize, page * pageSize);

  const handleCancelAppointment = async () => {
    if (!cancelModal.id) return;
    const res = await apiRequest(`/api/v1/user/update-appointment/${cancelModal.id}`, {
      method: "PUT",
      body: JSON.stringify({
        _id: cancelModal.id,
        status: "cancelled",
        cancelReason: cancelModal.reason,
      }),
    });
    if (res.success) {
      toast.success("Đã hủy lịch hẹn");
      setCancelModal({ open: false, id: null, reason: "" });
      fetchAppointments();
    } else {
      toast.error(thongBaoTiengViet(res.message));
    }
  };

  const handleConfirmCompletion = async (id) => {
    const res = await apiRequest(`/api/v1/user/appointments/${id}/confirm-completion`, {
      method: "POST",
    });
    if (res.success) {
      toast.success(res.message);
      fetchAppointments();
    } else {
      toast.error(res.message);
    }
  };

  const handleRespondReschedule = async (id, decision) => {
    const res = await apiRequest(`/api/v1/user/appointments/${id}/reschedule-respond`, {
      method: "PATCH",
      body: JSON.stringify({ decision }),
    });
    if (res.success) {
      toast.success(res.message);
      fetchAppointments();
    } else {
      toast.error(res.message);
    }
  };

  const handleReportNoShow = async (id) => {
    const res = await apiRequest(`/api/v1/user/appointments/${id}/report-no-show`, {
      method: "POST",
      body: JSON.stringify({ disputed: false, reason: "Gia sư không tham gia buổi học" }),
    });
    if (res.success) {
      toast.success(res.message);
      fetchAppointments();
    } else {
      toast.error(res.message);
    }
  };

  const handleSubmitReschedule = async () => {
    setRescheduleModal((p) => ({ ...p, submitting: true }));
    try {
      const res = await apiRequest(`/api/v1/user/appointments/${rescheduleModal.id}/reschedule`, {
        method: "POST",
        body: JSON.stringify({
          newDate: rescheduleModal.newDate,
          newStartTime: rescheduleModal.newStartTime,
          newEndTime: rescheduleModal.newEndTime,
          reason: rescheduleModal.reason,
        }),
      });
      if (res.success) {
        toast.success(res.message);
        setRescheduleModal({
          open: false,
          id: null,
          newDate: "",
          newStartTime: "09:00",
          newEndTime: "10:00",
          reason: "",
          submitting: false,
        });
        fetchAppointments();
      } else {
        toast.error(res.message);
        setRescheduleModal((p) => ({ ...p, submitting: false }));
      }
    } catch {
      setRescheduleModal((p) => ({ ...p, submitting: false }));
    }
  };

  const handleSubmitReview = async () => {
    if (!reviewModal.session) return;
    setReviewModal((prev) => ({ ...prev, submitting: true }));
    try {
      const res = await apiRequest("/api/v1/user/reviews", {
        method: "POST",
        body: JSON.stringify({
          sessionID: reviewModal.session._id,
          criteria: reviewModal.criteria,
          comment: reviewModal.comment,
        }),
      });
      if (res.success) {
        toast.success(res.message || "Đã gửi đánh giá gia sư!");
        setReviewModal({
          open: false,
          session: null,
          criteria: {
            teachingQuality: 5,
            communication: 5,
            attitude: 5,
            supportLevel: 5,
            effectiveness: 5,
          },
          comment: "",
          submitting: false,
        });
        fetchAppointments();
      } else {
        toast.error(res.message || "Không thể gửi đánh giá");
        setReviewModal((prev) => ({ ...prev, submitting: false }));
      }
    } catch (error) {
      toast.error("Lỗi khi gửi đánh giá");
      setReviewModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const getSessionVnd = (app) => {
    if (app?.priceVnd > 0) return app.priceVnd;
    const unit = Number(app?.payRatePerPeriod || app?.teacherID?.hourlyRate || 0);
    const periods = Math.max(1, Number(app?.payPeriods || 1));
    const raw = unit * periods;
    return raw >= 10000 ? raw : raw * 1000;
  };

  return (
    <Layout title="Lịch hẹn của tôi">
      <div className="panel-card">
        <div className="d-flex flex-wrap gap-2 mb-3">
          {STATUS_TABS.map((tab) => {
            const count =
              serverSummary && typeof serverSummary[tab.key === "all" ? "total" : tab.key] === "number"
                ? serverSummary[tab.key === "all" ? "total" : tab.key]
                : tab.key === "all"
                ? appointments.length
                : tab.key === "accepted"
                ? appointments.filter((a) => a.status === "accepted" || a.status === "confirmed").length
                : appointments.filter((a) => a.status === tab.key).length;
            return (
              <button
                key={tab.key}
                type="button"
                className={`btn btn-sm ${
                  statusFilter === tab.key ? "btn-primary" : "btn-outline-secondary"
                }`}
                onClick={() => {
                  setStatusFilter(tab.key);
                  setPage(1);
                }}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="row g-2 align-items-end mb-3">
          <div className="col-12 col-md-5">
            <input
              type="text"
              className="form-control"
              placeholder="Tìm tên gia sư hoặc môn học..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="col-8 col-md-3">
            <input
              type="date"
              className="form-control"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="col-4 col-md-2">
            <button
              type="button"
              className="btn btn-outline-secondary w-100"
              onClick={() => {
                setSearch("");
                setDateFilter("");
                setStatusFilter("all");
                setPage(1);
              }}
            >
              Đặt lại
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table table-hover align-middle small">
                <thead className="table-light">
                  <tr>
                    <th>Gia sư</th>
                    <th>Thời gian</th>
                    <th>Môn học & Thanh toán</th>
                    <th>Trạng thái</th>
                    <th className="text-end">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedAppointments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center text-muted py-4">
                        Không có lịch hẹn nào.
                      </td>
                    </tr>
                  ) : (
                    pagedAppointments.map((app) => {
                      const feeVnd = getSessionVnd(app);
                      return (
                        <tr key={app._id}>
                          <td>
                            <div className="fw-semibold">{app.teacherID?.name || "Gia sư"}</div>
                            {app.teacherID?._id && (
                              <Link
                                to={`/chat?role=teacher&id=${app.teacherID._id}`}
                                className="text-decoration-none"
                              >
                                <i className="ri-chat-3-line me-1" /> Nhắn tin
                              </Link>
                            )}
                          </td>
                          <td>
                            <div>{dayjs(app.scheduleDateTime).format("DD/MM/YYYY")}</div>
                            <small className="text-muted">
                              {app.startTime || dayjs(app.scheduleDateTime).format("HH:mm")}
                              {app.endTime ? ` - ${app.endTime}` : ""}
                            </small>
                          </td>
                          <td>
                            <div>{app.subject || "Tư vấn 1:1"}</div>
                            {feeVnd > 0 && (
                              <div className="mt-1">
                                <span className="fw-semibold">{feeVnd.toLocaleString("vi-VN")} VNĐ</span>{" "}
                                <Tag color={app.paymentStatus === "paid" ? "green" : "gold"}>
                                  {app.paymentStatus === "paid" ? "Đã thanh toán" : "Chưa thanh toán"}
                                </Tag>
                              </div>
                            )}
                            {app.rescheduleRequest?.status === "pending" && (
                              <div className="mt-1 p-2 bg-warning-subtle rounded">
                                Đổi lịch đề xuất: {app.rescheduleRequest.newDate} ({app.rescheduleRequest.newStartTime}-
                                {app.rescheduleRequest.newEndTime})
                                {app.rescheduleRequest.requestedByRole === "teacher" && (
                                  <div className="d-flex gap-1 mt-1">
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-success py-0"
                                      onClick={() => handleRespondReschedule(app._id, "accepted")}
                                    >
                                      Đồng ý
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-danger py-0"
                                      onClick={() => handleRespondReschedule(app._id, "rejected")}
                                    >
                                      Từ chối
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                          <td>
                            <span className={`badge bg-${mauTrangThaiLichHen(app.status)}`}>
                              {trangThaiTiengViet(app.status)}
                            </span>
                          </td>
                          <td className="text-end">
                            <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => setDetailModal({ open: true, data: app })}
                              >
                                Chi tiết
                              </button>
                              {feeVnd > 0 &&
                                app.paymentStatus !== "paid" &&
                                ["pending", "accepted", "confirmed"].includes(app.status) && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-primary"
                                    onClick={() => setPaySession({ ...app, feeVnd })}
                                  >
                                    Thanh toán
                                  </button>
                                )}
                              {(app.status === "accepted" || app.status === "confirmed") && (
                                <>
                                  {!app.studentConfirmedComplete && (
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-success"
                                      onClick={() => handleConfirmCompletion(app._id)}
                                    >
                                      Xác nhận xong
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-primary"
                                    onClick={() =>
                                      setRescheduleModal({
                                        open: true,
                                        id: app._id,
                                        newDate: dayjs(app.scheduleDateTime).format("YYYY-MM-DD"),
                                        newStartTime: app.startTime || "09:00",
                                        newEndTime: app.endTime || "10:00",
                                        reason: "",
                                        submitting: false,
                                      })
                                    }
                                  >
                                    Đổi lịch
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-dark"
                                    onClick={() => handleReportNoShow(app._id)}
                                  >
                                    Báo vắng
                                  </button>
                                </>
                              )}
                              {["pending", "accepted", "confirmed"].includes(app.status) && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => setCancelModal({ open: true, id: app._id, reason: "" })}
                                >
                                  Hủy
                                </button>
                              )}
                              {app.status === "completed" && !app.isReviewed && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-warning"
                                  onClick={() =>
                                    setReviewModal({
                                      open: true,
                                      session: app,
                                      criteria: {
                                        teachingQuality: 5,
                                        communication: 5,
                                        attitude: 5,
                                        supportLevel: 5,
                                        effectiveness: 5,
                                      },
                                      comment: "",
                                      submitting: false,
                                    })
                                  }
                                >
                                  Đánh giá 5 tiêu chí
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="d-flex justify-content-end mt-3">
              <Pagination
                current={page}
                pageSize={pageSize}
                total={filteredAppointments.length}
                onChange={(p) => setPage(p)}
                showSizeChanger={false}
              />
            </div>
          </>
        )}
      </div>

      <Modal
        title="Chi tiết lịch hẹn"
        open={detailModal.open}
        onCancel={() => setDetailModal({ open: false, data: null })}
        footer={null}
      >
        {detailModal.data && (
          <div className="d-flex flex-column gap-2 small">
            <div><strong>Gia sư:</strong> {detailModal.data.teacherID?.name}</div>
            <div><strong>Thời gian:</strong> {dayjs(detailModal.data.scheduleDateTime).format("DD/MM/YYYY HH:mm")}</div>
            <div><strong>Môn học:</strong> {detailModal.data.subject || "1:1"}</div>
            <div><strong>Hình thức:</strong> {hinhThucDayTiengViet(detailModal.data.teachingMode)}</div>
            <div><strong>Ghi chú:</strong> {detailModal.data.note || "—"}</div>
            {detailModal.data.rejectReason && (
              <div className="text-danger"><strong>Lý do từ chối:</strong> {detailModal.data.rejectReason}</div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        title="Xác nhận hủy lịch hẹn"
        open={cancelModal.open}
        onCancel={() => setCancelModal({ open: false, id: null, reason: "" })}
        onOk={handleCancelAppointment}
        okText="Xác nhận hủy"
        cancelText="Đóng"
        okButtonProps={{ danger: true }}
      >
        <textarea
          className="form-control"
          rows={3}
          placeholder="Lý do hủy lịch..."
          value={cancelModal.reason}
          onChange={(e) => setCancelModal((prev) => ({ ...prev, reason: e.target.value }))}
        />
      </Modal>

      <Modal
        title="Đề xuất đổi lịch học"
        open={rescheduleModal.open}
        onCancel={() => setRescheduleModal((p) => ({ ...p, open: false }))}
        onOk={handleSubmitReschedule}
        confirmLoading={rescheduleModal.submitting}
        okText="Gửi đề xuất"
        cancelText="Hủy"
      >
        <div className="d-flex flex-column gap-2 small">
          <input
            type="date"
            className="form-control"
            value={rescheduleModal.newDate}
            onChange={(e) => setRescheduleModal((p) => ({ ...p, newDate: e.target.value }))}
          />
          <div className="row g-2">
            <div className="col-6">
              <input
                type="time"
                className="form-control"
                value={rescheduleModal.newStartTime}
                onChange={(e) => setRescheduleModal((p) => ({ ...p, newStartTime: e.target.value }))}
              />
            </div>
            <div className="col-6">
              <input
                type="time"
                className="form-control"
                value={rescheduleModal.newEndTime}
                onChange={(e) => setRescheduleModal((p) => ({ ...p, newEndTime: e.target.value }))}
              />
            </div>
          </div>
          <input
            type="text"
            className="form-control"
            placeholder="Lý do đổi lịch"
            value={rescheduleModal.reason}
            onChange={(e) => setRescheduleModal((p) => ({ ...p, reason: e.target.value }))}
          />
        </div>
      </Modal>

      <Modal
        title={`Đánh giá 5 tiêu chí: ${reviewModal.session?.teacherID?.name || ""}`}
        open={reviewModal.open}
        onCancel={() => setReviewModal((p) => ({ ...p, open: false }))}
        onOk={handleSubmitReview}
        okText="Gửi đánh giá"
        cancelText="Hủy"
        confirmLoading={reviewModal.submitting}
      >
        <div className="d-flex flex-column gap-2 small mb-3">
          {[
            ["teachingQuality", "Chất lượng giảng dạy"],
            ["communication", "Khả năng truyền đạt"],
            ["attitude", "Thái độ chuyên nghiệp"],
            ["supportLevel", "Mức độ hỗ trợ"],
            ["effectiveness", "Hiệu quả học tập"],
          ].map(([k, label]) => (
            <div key={k} className="d-flex justify-content-between align-items-center">
              <span className="fw-medium">{label}:</span>
              <Rate
                value={reviewModal.criteria[k]}
                onChange={(val) =>
                  setReviewModal((p) => ({
                    ...p,
                    criteria: { ...p.criteria, [k]: val || 5 },
                  }))
                }
              />
            </div>
          ))}
        </div>
        <textarea
          className="form-control"
          rows={3}
          placeholder="Chia sẻ trải nghiệm buổi học của bạn..."
          value={reviewModal.comment}
          onChange={(e) => setReviewModal((prev) => ({ ...prev, comment: e.target.value }))}
        />
      </Modal>

      <DualPaymentModal
        open={Boolean(paySession)}
        onClose={() => setPaySession(null)}
        targetType="session"
        targetId={paySession?._id}
        title={`Lịch hẹn ${paySession?.subject || "1:1"} với ${paySession?.teacherID?.name || ""}`}
        amountVnd={paySession?.feeVnd || 0}
        onSuccess={() => {
          setPaySession(null);
          fetchAppointments();
        }}
      />
    </Layout>
  );
};

export default UserAppointment;
