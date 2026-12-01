import React, { useEffect, useState } from "react";
import { Modal, Pagination, Rate, Tag } from "antd";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import {
  mauTrangThaiLichHen,
  thongBaoTiengViet,
  trangThaiTiengViet,
} from "../../utils/vi";

const TeacherAppointments = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0 });
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [date, setDate] = useState("");

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    newDate: "",
    newStartTime: "09:00",
    newEndTime: "10:00",
    reason: "",
  });
  const [studentReviewTarget, setStudentReviewTarget] = useState(null);
  const [studentReviewForm, setStudentReviewForm] = useState({ rating: 5, comment: "" });
  const [submitting, setSubmitting] = useState(false);

  const fetchAppointments = async (page = 1) => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
        status: statusFilter,
        search: search.trim(),
        date,
      });
      const res = await apiRequest(`/api/v1/teacher/appointments?${params.toString()}`);
      if (res.success && res.data) {
        setAppointments(res.data.items || []);
        setPagination(res.data.pagination || { page: 1, limit: 8, total: 0 });
      } else {
        toast.error(res.message || "Không thể tải danh sách lịch hẹn");
      }
    } catch (error) {
      toast.error("Lỗi khi tải danh sách lịch hẹn");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, date]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchAppointments(1);
  };

  const handleAction = async (id, action, reason = "") => {
    try {
      const res = await apiRequest(`/api/v1/teacher/appointments/${id}`, {
        method: "PUT",
        body: JSON.stringify({ _id: id, status: action, rejectReason: reason }),
      });
      if (res.success) {
        toast.success(thongBaoTiengViet(res.message));
        fetchAppointments(pagination.page);
      } else {
        toast.error(thongBaoTiengViet(res.message));
      }
    } catch (error) {
      toast.error("Không thể cập nhật trạng thái lịch hẹn");
    }
  };

  const handleConfirmCompletion = async (id) => {
    const res = await apiRequest(`/api/v1/user/appointments/${id}/confirm-completion`, {
      method: "POST",
    });
    if (res.success) {
      toast.success(res.message || "Đã xác nhận hoàn thành buổi học");
      fetchAppointments(pagination.page);
    } else {
      toast.error(res.message || "Không thể xác nhận");
    }
  };

  const handleRespondReschedule = async (id, decision) => {
    const res = await apiRequest(`/api/v1/user/appointments/${id}/reschedule-respond`, {
      method: "PATCH",
      body: JSON.stringify({ decision }),
    });
    if (res.success) {
      toast.success(res.message);
      fetchAppointments(pagination.page);
    } else {
      toast.error(res.message || "Không thể phản hồi đổi lịch");
    }
  };

  const handleReportNoShow = async (id, disputed) => {
    const res = await apiRequest(`/api/v1/user/appointments/${id}/report-no-show`, {
      method: "POST",
      body: JSON.stringify({
        disputed,
        reason: disputed ? "Giáo viên báo cáo tranh chấp buổi học" : "Sinh viên vắng mặt không lý do",
      }),
    });
    if (res.success) {
      toast.success(res.message);
      fetchAppointments(pagination.page);
    } else {
      toast.error(res.message || "Không thể gửi báo cáo");
    }
  };

  const handleSubmitReschedule = async () => {
    if (!rescheduleTarget || !rescheduleForm.newDate || !rescheduleForm.newStartTime || !rescheduleForm.newEndTime) {
      toast.error("Vui lòng chọn ngày và khung giờ mới");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest(`/api/v1/user/appointments/${rescheduleTarget._id}/reschedule`, {
        method: "POST",
        body: JSON.stringify(rescheduleForm),
      });
      if (res.success) {
        toast.success(res.message || "Đã gửi yêu cầu đổi lịch");
        setRescheduleTarget(null);
        fetchAppointments(pagination.page);
      } else {
        toast.error(res.message || "Không thể đổi lịch");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitStudentReview = async () => {
    if (!studentReviewTarget) return;
    setSubmitting(true);
    try {
      const res = await apiRequest("/api/v1/teacher/student-reviews", {
        method: "POST",
        body: JSON.stringify({
          sessionID: studentReviewTarget._id,
          rating: studentReviewForm.rating,
          comment: studentReviewForm.comment,
        }),
      });
      if (res.success) {
        toast.success(res.message || "Đã đánh giá sinh viên");
        setStudentReviewTarget(null);
        fetchAppointments(pagination.page);
      } else {
        toast.error(res.message || "Không thể gửi đánh giá");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout title="Quản lý Lịch hẹn của Gia sư">
      <div className="panel-card">
        <form onSubmit={handleSearch} className="row g-2 align-items-end mb-3">
          <div className="col-12 col-md-4">
            <label className="form-label small text-muted mb-1">Tìm sinh viên / môn học</label>
            <input
              type="text"
              className="form-control"
              placeholder="Tên, email sinh viên hoặc môn học..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small text-muted mb-1">Trạng thái</label>
            <select
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="pending">Chờ xác nhận</option>
              <option value="accepted">Đã xác nhận</option>
              <option value="completed">Đã hoàn thành</option>
              <option value="rejected">Đã từ chối</option>
              <option value="cancelled">Đã hủy</option>
              <option value="no_show">Vắng mặt</option>
              <option value="disputed">Tranh chấp</option>
            </select>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small text-muted mb-1">Ngày hẹn</label>
            <input
              type="date"
              className="form-control"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="col-12 col-md-2 d-flex gap-2">
            <button type="submit" className="btn btn-primary w-100">
              Lọc
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => {
                setSearch("");
                setDate("");
                setStatusFilter("all");
              }}
              title="Đặt lại"
            >
              <i className="ri-refresh-line" />
            </button>
          </div>
        </form>

        {isLoading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Sinh viên</th>
                    <th>Ngày và giờ</th>
                    <th>Môn học & Ghi chú</th>
                    <th>Trạng thái</th>
                    <th className="text-end">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center text-muted py-4">
                        Không có lịch hẹn nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    appointments.map((appointment) => (
                      <tr key={appointment._id}>
                        <td>
                          <div className="fw-semibold">{appointment.studentID?.name || "Không rõ"}</div>
                          <small className="text-muted d-block">{appointment.studentID?.email}</small>
                          {Array.isArray(appointment.studentID?.tags) &&
                            appointment.studentID.tags.length > 0 && (
                              <div className="mt-1 d-flex flex-wrap gap-1">
                                {appointment.studentID.tags.slice(0, 3).map((tag) => (
                                  <Tag key={tag} color="blue" style={{ fontSize: 11 }}>
                                    {tag}
                                  </Tag>
                                ))}
                              </div>
                            )}
                          {appointment.studentID?._id && (
                            <Link
                              to={`/chat?role=student&id=${appointment.studentID._id}`}
                              className="small text-decoration-none d-inline-block mt-1"
                            >
                              <i className="ri-message-2-line me-1" /> Nhắn tin
                            </Link>
                          )}
                        </td>
                        <td>
                          <div>{dayjs(appointment.scheduleDateTime).format("DD/MM/YYYY")}</div>
                          <small className="text-muted">
                            {appointment.startTime || dayjs(appointment.scheduleDateTime).format("HH:mm")}
                            {appointment.endTime ? ` - ${appointment.endTime}` : ""}
                          </small>
                        </td>
                        <td>
                          <div>{appointment.subject || "—"}</div>
                          {appointment.note && <small className="text-muted d-block">{appointment.note}</small>}
                          {appointment.rejectReason && (
                            <small className="text-danger d-block">
                              Lý do từ chối: {appointment.rejectReason}
                            </small>
                          )}
                          {appointment.rescheduleRequest?.status === "pending" && (
                            <div className="mt-1 p-2 bg-warning-subtle rounded small">
                              <strong>Đề xuất đổi lịch:</strong> {appointment.rescheduleRequest.newDate}{" "}
                              ({appointment.rescheduleRequest.newStartTime} -{" "}
                              {appointment.rescheduleRequest.newEndTime})
                              {appointment.rescheduleRequest.requestedByRole === "student" && (
                                <div className="d-flex gap-1 mt-1">
                                  <button
                                    type="button"
                                    className="btn btn-xs btn-success btn-sm py-0"
                                    onClick={() => handleRespondReschedule(appointment._id, "accepted")}
                                  >
                                    Đồng ý
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-xs btn-danger btn-sm py-0"
                                    onClick={() => handleRespondReschedule(appointment._id, "rejected")}
                                  >
                                    Từ chối
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`badge bg-${mauTrangThaiLichHen(appointment.status)}`}>
                            {trangThaiTiengViet(appointment.status)}
                          </span>
                          {appointment.status === "accepted" && (
                            <div className="small text-muted mt-1">
                              GV: {appointment.teacherConfirmedComplete ? "Đã XN" : "Chưa XN"} · SV:{" "}
                              {appointment.studentConfirmedComplete ? "Đã XN" : "Chưa XN"}
                            </div>
                          )}
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                            {appointment.status === "pending" && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-success"
                                  onClick={() => handleAction(appointment._id, "accepted")}
                                >
                                  Chấp nhận
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger"
                                  onClick={() => {
                                    setRejectTarget(appointment);
                                    setRejectReason("");
                                  }}
                                >
                                  Từ chối
                                </button>
                              </>
                            )}
                            {appointment.status === "accepted" && (
                              <>
                                {!appointment.teacherConfirmedComplete && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-primary"
                                    onClick={() => handleConfirmCompletion(appointment._id)}
                                  >
                                    Xác nhận xong
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-primary"
                                  onClick={() => {
                                    setRescheduleTarget(appointment);
                                    setRescheduleForm({
                                      newDate: dayjs(appointment.scheduleDateTime).format("YYYY-MM-DD"),
                                      newStartTime: appointment.startTime || "09:00",
                                      newEndTime: appointment.endTime || "10:00",
                                      reason: "",
                                    });
                                  }}
                                >
                                  Đổi lịch
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-dark"
                                  onClick={() => handleReportNoShow(appointment._id, false)}
                                >
                                  SV vắng
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => handleAction(appointment._id, "cancelled")}
                                >
                                  Hủy
                                </button>
                              </>
                            )}
                            {appointment.status === "completed" && !appointment.isStudentReviewed && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-success"
                                onClick={() => {
                                  setStudentReviewTarget(appointment);
                                  setStudentReviewForm({ rating: 5, comment: "" });
                                }}
                              >
                                Nhận xét SV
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

            <div className="d-flex justify-content-end mt-3">
              <Pagination
                current={pagination.page}
                pageSize={pagination.limit}
                total={pagination.total}
                onChange={(page) => fetchAppointments(page)}
                showSizeChanger={false}
              />
            </div>
          </>
        )}
      </div>

      <Modal
        title="Từ chối lịch hẹn"
        open={Boolean(rejectTarget)}
        onCancel={() => setRejectTarget(null)}
        onOk={async () => {
          await handleAction(rejectTarget._id, "rejected", rejectReason);
          setRejectTarget(null);
        }}
        okText="Xác nhận từ chối"
        okButtonProps={{ danger: true }}
        cancelText="Đóng"
      >
        <label className="form-label small fw-medium">Lý do từ chối (gửi thông báo tới sinh viên)</label>
        <textarea
          className="form-control"
          rows={3}
          placeholder="Ví dụ: Trùng lịch giảng dạy đột xuất..."
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
        />
      </Modal>

      <Modal
        title="Đề xuất đổi lịch hẹn"
        open={Boolean(rescheduleTarget)}
        onCancel={() => setRescheduleTarget(null)}
        onOk={handleSubmitReschedule}
        confirmLoading={submitting}
        okText="Gửi đề xuất"
        cancelText="Hủy"
      >
        <div className="d-flex flex-column gap-2">
          <div>
            <label className="form-label small">Ngày mới</label>
            <input
              type="date"
              className="form-control"
              value={rescheduleForm.newDate}
              onChange={(e) => setRescheduleForm((p) => ({ ...p, newDate: e.target.value }))}
            />
          </div>
          <div className="row g-2">
            <div className="col-6">
              <label className="form-label small">Giờ bắt đầu</label>
              <input
                type="time"
                className="form-control"
                value={rescheduleForm.newStartTime}
                onChange={(e) => setRescheduleForm((p) => ({ ...p, newStartTime: e.target.value }))}
              />
            </div>
            <div className="col-6">
              <label className="form-label small">Giờ kết thúc</label>
              <input
                type="time"
                className="form-control"
                value={rescheduleForm.newEndTime}
                onChange={(e) => setRescheduleForm((p) => ({ ...p, newEndTime: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="form-label small">Lý do đổi lịch</label>
            <input
              type="text"
              className="form-control"
              value={rescheduleForm.reason}
              onChange={(e) => setRescheduleForm((p) => ({ ...p, reason: e.target.value }))}
            />
          </div>
        </div>
      </Modal>

      <Modal
        title={`Nhận xét sinh viên: ${studentReviewTarget?.studentID?.name || ""}`}
        open={Boolean(studentReviewTarget)}
        onCancel={() => setStudentReviewTarget(null)}
        onOk={handleSubmitStudentReview}
        confirmLoading={submitting}
        okText="Gửi nhận xét"
        cancelText="Hủy"
      >
        <div className="mb-2">
          <div className="small fw-medium mb-1">Thái độ học tập & chuẩn bị bài:</div>
          <Rate
            value={studentReviewForm.rating}
            onChange={(val) => setStudentReviewForm((p) => ({ ...p, rating: val || 5 }))}
          />
        </div>
        <div>
          <label className="form-label small fw-medium">Nhận xét chi tiết</label>
          <textarea
            className="form-control"
            rows={3}
            placeholder="Sinh viên tích cực, chuẩn bị bài tốt..."
            value={studentReviewForm.comment}
            onChange={(e) => setStudentReviewForm((p) => ({ ...p, comment: e.target.value }))}
          />
        </div>
      </Modal>
    </Layout>
  );
};

export default TeacherAppointments;
