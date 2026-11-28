import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pagination, Rate } from "antd";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../components/Layout";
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
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [detailModal, setDetailModal] = useState({ open: false, data: null });
  const [cancelModal, setCancelModal] = useState({ open: false, id: null, reason: "" });
  const [reviewModal, setReviewModal] = useState({
    open: false,
    session: null,
    rating: 5,
    comment: "",
    submitting: false,
  });

  const fetchAppointments = async () => {
    setIsLoading(true);
    try {
      const data = await apiRequest("/api/v1/user/appointments");
      setAppointments(Array.isArray(data) ? data : []);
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
      if (statusFilter !== "all" && app.status !== statusFilter) return false;
      if (dateFilter && !String(app.scheduleDateTime || "").startsWith(dateFilter)) {
        return false;
      }
      if (search.trim()) {
        const kw = search.trim().toLowerCase();
        const teacherName = String(app.teacherID?.name || "").toLowerCase();
        const subject = String(app.subject || "").toLowerCase();
        if (!teacherName.includes(kw) && !subject.includes(kw)) return false;
      }
      return true;
    });
  }, [appointments, statusFilter, dateFilter, search]);

  const pagedAppointments = filteredAppointments.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  const handleCancelAppointment = async () => {
    if (!cancelModal.id) return;
    try {
      const res = await apiRequest(
        `/api/v1/user/update-appointment/${cancelModal.id}`,
        {
          method: "PUT",
          body: JSON.stringify({
            _id: cancelModal.id,
            status: "cancelled",
            cancelReason: cancelModal.reason,
          }),
        }
      );
      if (res.success) {
        toast.success("Đã hủy lịch hẹn");
        setCancelModal({ open: false, id: null, reason: "" });
        fetchAppointments();
      } else {
        toast.error(thongBaoTiengViet(res.message));
      }
    } catch (error) {
      toast.error("Không thể hủy lịch hẹn");
    }
  };

  const handleDeleteAppointment = async (id) => {
    try {
      const res = await apiRequest(`/api/v1/user/delete-appointment/${id}`, {
        method: "DELETE",
        body: JSON.stringify({ _id: id }),
      });
      toast.success(thongBaoTiengViet(res.message) || "Đã xóa lịch hẹn");
      fetchAppointments();
    } catch (error) {
      toast.error("Không thể xóa lịch hẹn");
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
          rating: reviewModal.rating,
          comment: reviewModal.comment,
        }),
      });
      if (res.success) {
        toast.success(res.message || "Đã gửi đánh giá gia sư!");
        setReviewModal({
          open: false,
          session: null,
          rating: 5,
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

  return (
    <Layout title="Lịch hẹn của tôi">
      <div className="panel-card">
        <div className="d-flex flex-wrap gap-2 mb-3">
          {STATUS_TABS.map((tab) => {
            const count =
              tab.key === "all"
                ? appointments.length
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
            <label className="form-label small text-muted mb-1">
              Tìm theo gia sư / môn học
            </label>
            <input
              type="text"
              className="form-control"
              placeholder="Nhập tên giảng viên hoặc môn học..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="col-8 col-md-3">
            <label className="form-label small text-muted mb-1">Lọc theo ngày</label>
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
          <div className="col-4 col-md-auto">
            <button
              type="button"
              className="btn btn-outline-secondary w-100"
              onClick={() => {
                setStatusFilter("all");
                setDateFilter("");
                setSearch("");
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
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Giảng viên</th>
                    <th>Thời gian học</th>
                    <th>Môn học & Hình thức</th>
                    <th>Trạng thái</th>
                    <th className="text-end">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedAppointments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center text-muted py-4">
                        Không có lịch hẹn nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    pagedAppointments.map((appointment) => (
                      <tr key={appointment._id}>
                        <td>
                          <div className="fw-semibold">
                            {appointment.teacherID?.name || "Không rõ"}
                          </div>
                          <small className="text-muted">
                            {appointment.teacherID?.speciality}
                          </small>
                        </td>
                        <td>
                          <div>{dayjs(appointment.scheduleDateTime).format("DD/MM/YYYY")}</div>
                          <small className="text-muted">
                            {appointment.startTime ||
                              dayjs(appointment.scheduleDateTime).format("HH:mm")}
                            {appointment.endTime ? ` - ${appointment.endTime}` : ""}
                          </small>
                        </td>
                        <td>
                          <div>{appointment.subject || "Buổi tư vấn 1:1"}</div>
                          <small className="text-muted">
                            {hinhThucDayTiengViet(
                              appointment.teachingMode ||
                                appointment.teacherID?.teachingMode
                            )}
                          </small>
                        </td>
                        <td>
                          <span
                            className={`badge bg-${mauTrangThaiLichHen(
                              appointment.status
                            )}`}
                          >
                            {trangThaiTiengViet(appointment.status)}
                          </span>
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex flex-wrap justify-content-end gap-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() =>
                                setDetailModal({ open: true, data: appointment })
                              }
                            >
                              Chi tiết
                            </button>

                            {(appointment.status === "pending" ||
                              appointment.status === "accepted") && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() =>
                                  setCancelModal({
                                    open: true,
                                    id: appointment._id,
                                    reason: "",
                                  })
                                }
                              >
                                Hủy lịch
                              </button>
                            )}

                            {appointment.status === "completed" &&
                              !appointment.isReviewed && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-warning fw-semibold"
                                  onClick={() =>
                                    setReviewModal({
                                      open: true,
                                      session: appointment,
                                      rating: 5,
                                      comment: "",
                                      submitting: false,
                                    })
                                  }
                                >
                                  <i className="ri-star-line me-1" />
                                  Đánh giá
                                </button>
                              )}

                            {appointment.status === "completed" &&
                              appointment.isReviewed && (
                                <span className="badge bg-success-subtle text-success border border-success-subtle align-self-center">
                                  Đã đánh giá
                                </span>
                              )}

                            {(appointment.status === "cancelled" ||
                              appointment.status === "rejected") && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => handleDeleteAppointment(appointment._id)}
                              >
                                Xóa
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {filteredAppointments.length > pageSize && (
              <div className="d-flex justify-content-end mt-3">
                <Pagination
                  current={page}
                  pageSize={pageSize}
                  total={filteredAppointments.length}
                  onChange={(p) => setPage(p)}
                  showSizeChanger={false}
                />
              </div>
            )}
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
          <div className="d-flex flex-column gap-2">
            <div>
              <strong>Giảng viên:</strong> {detailModal.data.teacherID?.name} (
              {detailModal.data.teacherID?.email})
            </div>
            <div>
              <strong>Thời gian hẹn:</strong>{" "}
              {dayjs(detailModal.data.scheduleDateTime).format("DD/MM/YYYY HH:mm")}
            </div>
            <div>
              <strong>Môn học:</strong> {detailModal.data.subject || "Buổi tư vấn 1:1"}
            </div>
            <div>
              <strong>Hình thức:</strong>{" "}
              {hinhThucDayTiengViet(
                detailModal.data.teachingMode ||
                  detailModal.data.teacherID?.teachingMode
              )}
            </div>
            <div>
              <strong>Ghi chú:</strong> {detailModal.data.note || "Không có ghi chú"}
            </div>
            {detailModal.data.cancelReason && (
              <div>
                <strong>Lý do hủy:</strong> {detailModal.data.cancelReason}
              </div>
            )}
            <div>
              <strong>Trạng thái:</strong>{" "}
              <span
                className={`badge bg-${mauTrangThaiLichHen(detailModal.data.status)}`}
              >
                {trangThaiTiengViet(detailModal.data.status)}
              </span>
            </div>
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
        <label className="form-label">Lý do hủy lịch (tùy chọn):</label>
        <textarea
          className="form-control"
          rows={3}
          placeholder="Ví dụ: Có lịch thi đột xuất, xin dời sang buổi khác..."
          value={cancelModal.reason}
          onChange={(e) =>
            setCancelModal((prev) => ({ ...prev, reason: e.target.value }))
          }
        />
      </Modal>

      <Modal
        title={`Đánh giá gia sư ${reviewModal.session?.teacherID?.name || ""}`}
        open={reviewModal.open}
        onCancel={() =>
          setReviewModal({
            open: false,
            session: null,
            rating: 5,
            comment: "",
            submitting: false,
          })
        }
        onOk={handleSubmitReview}
        okText={reviewModal.submitting ? "Đang gửi..." : "Gửi đánh giá"}
        cancelText="Hủy"
        confirmLoading={reviewModal.submitting}
      >
        <div className="mb-3">
          <label className="form-label d-block fw-semibold">Mức độ hài lòng *</label>
          <Rate
            value={reviewModal.rating}
            onChange={(val) =>
              setReviewModal((prev) => ({ ...prev, rating: val || 5 }))
            }
          />
        </div>
        <div>
          <label className="form-label fw-semibold">Nhận xét về buổi học</label>
          <textarea
            className="form-control"
            rows={3}
            placeholder="Chia sẻ trải nghiệm học tập của bạn..."
            value={reviewModal.comment}
            onChange={(e) =>
              setReviewModal((prev) => ({ ...prev, comment: e.target.value }))
            }
          />
        </div>
      </Modal>
    </Layout>
  );
};

export default UserAppointment;
