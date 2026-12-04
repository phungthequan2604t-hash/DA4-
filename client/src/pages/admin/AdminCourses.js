import React, { useEffect, useState, useCallback } from "react";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import toast from "react-hot-toast";
import dayjs from "dayjs";

const STATUS_LABEL = {
  draft: { text: "Bản nháp", badge: "secondary" },
  pending: { text: "Chờ duyệt", badge: "warning" },
  rejected: { text: "Từ chối", badge: "danger" },
  published: { text: "Đã duyệt", badge: "success" },
};

const price = c => c.feeVnd > 0 ? c.feeVnd : Number(c.fee||0)*(Number(c.fee||0)<10000?1000:1);
const money = (n) => Number(n || 0).toLocaleString("vi-VN") + " VNĐ";
const fmtDate = (d) =>
  d ? dayjs(d + "T12:00:00").format("DD/MM/YYYY") : "—";

function ConfirmModal({ show, title, message, onConfirm, onCancel, danger }) {
  if (!show) return null;
  return (
    <div
      className="modal show d-block"
      style={{ background: "rgba(0,0,0,0.4)" }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">{title}</h5>
            <button className="btn-close" onClick={onCancel} />
          </div>
          <div className="modal-body">{message}</div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={onCancel}>
              Huỷ
            </button>
            <button
              className={`btn ${danger ? "btn-danger" : "btn-success"}`}
              onClick={onConfirm}
            >
              Xác nhận
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function RejectModal({ show, onConfirm, onCancel }) {
  const [reason, setReason] = useState("");
  useEffect(() => { if (show) setReason(""); }, [show]);
  if (!show) return null;
  return (
    <div
      className="modal show d-block"
      style={{ background: "rgba(0,0,0,0.4)" }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title text-danger">
              <i className="ri-close-circle-line me-2" />
              Từ chối bài đăng
            </h5>
            <button className="btn-close" onClick={onCancel} />
          </div>
          <div className="modal-body">
            <label className="form-label fw-semibold">
              Lý do từ chối <span className="text-danger">*</span>
            </label>
            <textarea
              className="form-control"
              rows={4}
              placeholder="Nhập lý do từ chối để gia sư biết và chỉnh sửa lại..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={onCancel}>
              Huỷ
            </button>
            <button
              className="btn btn-danger"
              disabled={!reason.trim()}
              onClick={() => onConfirm(reason.trim())}
            >
              Từ chối
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CourseDetailModal({ course, onClose }) {
  if (!course) return null;
  const totalPeriods = course.lessons?.reduce(
    (n, l) => n + l.toPeriod - l.fromPeriod + 1,
    0
  ) || 0;
  return (
    <div
      className="modal show d-block"
      style={{ background: "rgba(0,0,0,0.5)" }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content">
          <div className="modal-header">
            <div>
              <h5 className="modal-title fw-bold mb-0">{course.title}</h5>
              <small className="text-muted">
                Gia sư: <strong>{course.teacherName}</strong> · Môn:{" "}
                {course.subject}
              </small>
            </div>
            <button className="btn-close" onClick={onClose} />
          </div>
          <div className="modal-body">
            <div className="row g-3 mb-3">
              <div className="col-sm-6">
                <div className="p-3 rounded border bg-light">
                  <div className="small text-muted mb-1">Học phí</div>
                  <div className="fw-bold text-primary fs-5">
                    {money(price(course))}
                  </div>
                </div>
              </div>
              <div className="col-sm-6">
                <div className="p-3 rounded border bg-light">
                  <div className="small text-muted mb-1">Sĩ số / Doanh thu tối đa</div>
                  <div className="fw-bold">
                    {course.capacity} học viên · {money(price(course) * course.capacity)}
                  </div>
                </div>
              </div>
              <div className="col-sm-6">
                <div className="p-3 rounded border bg-light">
                  <div className="small text-muted mb-1">Thời gian</div>
                  <div className="fw-semibold">
                    {fmtDate(course.startDate)} → {fmtDate(course.endDate)}
                  </div>
                  <div className="small text-muted">
                    Hạn đăng ký: {fmtDate(course.deadline)}
                  </div>
                </div>
              </div>
              <div className="col-sm-6">
                <div className="p-3 rounded border bg-light">
                  <div className="small text-muted mb-1">Phòng học · Số tiết</div>
                  <div className="fw-semibold">
                    Phòng {course.room} · {totalPeriods} tiết
                  </div>
                  <div className="small text-muted">
                    Tiết {course.fromPeriod}–{course.toPeriod} ·{" "}
                    {course.lessons?.length} buổi
                  </div>
                </div>
              </div>
            </div>

            <div className="mb-3">
              <div className="fw-semibold mb-1">Mô tả khóa học</div>
              <p className="text-secondary" style={{ whiteSpace: "pre-wrap" }}>
                {course.description || <em>Chưa có mô tả</em>}
              </p>
            </div>

            {course.roadmap && (
              <div className="mb-3">
                <div className="fw-semibold mb-1">Lộ trình học</div>
                <p className="text-secondary" style={{ whiteSpace: "pre-wrap" }}>
                  {course.roadmap}
                </p>
              </div>
            )}

            {course.reason && (
              <div className="alert alert-danger py-2 mb-3">
                <i className="ri-error-warning-line me-1" />
                <strong>Lý do từ chối trước:</strong> {course.reason}
              </div>
            )}

            <div>
              <div className="fw-semibold mb-2">
                Lịch học ({course.lessons?.length} buổi)
              </div>
              <div
                className="border rounded p-2"
                style={{ maxHeight: 220, overflowY: "auto" }}
              >
                {course.lessons?.map((l, i) => (
                  <div
                    key={l._id || i}
                    className="d-flex justify-content-between align-items-center py-1 border-bottom"
                  >
                    <span>
                      <strong>Buổi {i + 1}:</strong>{" "}
                      {fmtDate(l.date)}
                    </span>
                    <span className="text-muted small">
                      Tiết {l.fromPeriod}–{l.toPeriod} · {l.startTime}–
                      {l.endTime}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminCourses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [filterStatus, setFilterStatus] = useState("pending");
  const [search, setSearch] = useState("");

  const [detailCourse, setDetailCourse] = useState(null);
  const [approveTarget, setApproveTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/api/v1/courses/mine");
      if (res.success) setCourses(res.data || []);
      else toast.error(res.message || "Không thể tải danh sách bài đăng");
    } catch {
      toast.error("Lỗi kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCourses(); }, [fetchCourses]);

  const doApprove = async (id) => {
    setBusy(true);
    try {
      const res = await apiRequest(`/api/v1/courses/${id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ approve: true }),
      });
      if (res.success) {
        toast.success("Đã phê duyệt bài đăng!");
        await fetchCourses();
      } else {
        toast.error(res.message || "Phê duyệt thất bại");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ");
    } finally {
      setBusy(false);
      setApproveTarget(null);
    }
  };

  const doReject = async (id, reason) => {
    setBusy(true);
    try {
      const res = await apiRequest(`/api/v1/courses/${id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ approve: false, reason }),
      });
      if (res.success) {
        toast.success("Đã từ chối bài đăng");
        await fetchCourses();
      } else {
        toast.error(res.message || "Từ chối thất bại");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ");
    } finally {
      setBusy(false);
      setRejectTarget(null);
    }
  };

  const filtered = courses.filter((c) => {
    const matchStatus = filterStatus === "all" || c.status === filterStatus;
    const matchSearch =
      (c.title + " " + c.teacherName + " " + c.subject)
        .toLowerCase()
        .includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  const counts = {
    all: courses.length,
    pending: courses.filter((c) => c.status === "pending").length,
    published: courses.filter((c) => c.status === "published").length,
    rejected: courses.filter((c) => c.status === "rejected").length,
    draft: courses.filter((c) => c.status === "draft").length,
  };

  return (
    <Layout title="Quản lý bài đăng Diễn đàn">
      {/* Confirm approve modal */}
      <ConfirmModal
        show={!!approveTarget}
        title="Xác nhận phê duyệt"
        message={
          <span>
            Bạn có chắc muốn <strong className="text-success">phê duyệt</strong>{" "}
            khóa học <strong>"{approveTarget?.title}"</strong> của gia sư{" "}
            <strong>{approveTarget?.teacherName}</strong>? Bài đăng sẽ hiển thị
            công khai trên Diễn đàn.
          </span>
        }
        onConfirm={() => doApprove(approveTarget._id)}
        onCancel={() => setApproveTarget(null)}
        danger={false}
      />

      {/* Reject modal */}
      <RejectModal
        show={!!rejectTarget}
        onConfirm={(reason) => doReject(rejectTarget._id, reason)}
        onCancel={() => setRejectTarget(null)}
      />

      {/* Detail modal */}
      <CourseDetailModal
        course={detailCourse}
        onClose={() => setDetailCourse(null)}
      />

      <div className="container-fluid px-0">
        {/* Stats bar */}
        <div className="row g-3 mb-4">
          {[
            {
              key: "pending",
              label: "Chờ duyệt",
              icon: "ri-time-line",
              bg: "#fef3c7",
              color: "#b45309",
            },
            {
              key: "published",
              label: "Đã duyệt",
              icon: "ri-checkbox-circle-line",
              bg: "#dcfce7",
              color: "#15803d",
            },
            {
              key: "rejected",
              label: "Từ chối",
              icon: "ri-close-circle-line",
              bg: "#fee2e2",
              color: "#b91c1c",
            },
            {
              key: "draft",
              label: "Bản nháp",
              icon: "ri-draft-line",
              bg: "#f1f5f9",
              color: "#475569",
            },
          ].map((s) => (
            <div className="col-6 col-md-3" key={s.key}>
              <div
                className="stat-card d-flex align-items-center gap-3 p-3"
                style={{ cursor: "pointer", borderLeft: `4px solid ${s.color}` }}
                onClick={() => setFilterStatus(s.key)}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    background: s.bg,
                    color: s.color,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 20,
                    flexShrink: 0,
                  }}
                >
                  <i className={s.icon} />
                </div>
                <div>
                  <div className="text-muted small">{s.label}</div>
                  <div className="fw-bold fs-4">{counts[s.key]}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Filter + Search */}
        <div className="panel-card mb-3">
          <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between">
            <div className="d-flex gap-2 flex-wrap">
              {[
                { key: "pending", label: "Chờ duyệt" },
                { key: "published", label: "Đã duyệt" },
                { key: "rejected", label: "Từ chối" },
                { key: "draft", label: "Bản nháp" },
                { key: "all", label: "Tất cả" },
              ].map((f) => (
                <button
                  key={f.key}
                  className={`btn btn-sm ${
                    filterStatus === f.key
                      ? "btn-primary"
                      : "btn-outline-secondary"
                  }`}
                  onClick={() => setFilterStatus(f.key)}
                >
                  {f.label}
                  {counts[f.key] > 0 && (
                    <span className="badge bg-white text-dark ms-1">
                      {counts[f.key]}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className="input-group" style={{ maxWidth: 300 }}>
              <span className="input-group-text">
                <i className="ri-search-line" />
              </span>
              <input
                className="form-control"
                placeholder="Tìm khóa học, gia sư, môn..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="panel-card p-0 overflow-hidden">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" />
              <p className="mt-2 text-muted">Đang tải danh sách bài đăng...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-5 text-muted">
              <i className="ri-inbox-line" style={{ fontSize: 40 }} />
              <p className="mt-2">Không có bài đăng nào.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Khóa học</th>
                    <th>Gia sư</th>
                    <th>Thời gian</th>
                    <th>Học phí</th>
                    <th>Sĩ số</th>
                    <th>Trạng thái</th>
                    <th className="text-end">Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c) => {
                    const st = STATUS_LABEL[c.status] || {
                      text: c.status,
                      badge: "secondary",
                    };
                    return (
                      <tr key={c._id}>
                        <td style={{ maxWidth: 220 }}>
                          <div className="fw-semibold text-dark text-truncate">
                            {c.title}
                          </div>
                          <div className="small text-muted">{c.subject}</div>
                          {c.reason && c.status === "rejected" && (
                            <div
                              className="small text-danger mt-1"
                              style={{
                                maxWidth: 200,
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              <i className="ri-error-warning-line me-1" />
                              {c.reason}
                            </div>
                          )}
                        </td>
                        <td>
                          <div className="fw-medium">{c.teacherName}</div>
                          <div className="small text-muted">
                            Phòng {c.room}
                          </div>
                        </td>
                        <td>
                          <div className="small">
                            {fmtDate(c.startDate)} →{" "}
                            {fmtDate(c.endDate)}
                          </div>
                          <div className="small text-muted">
                            Hạn ĐK: {fmtDate(c.deadline)}
                          </div>
                        </td>
                        <td>
                          <span className="fw-semibold text-primary">
                            {money(price(c))}
                          </span>
                        </td>
                        <td>
                          <span>
                            {c.students?.length ?? 0}/{c.capacity}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge bg-${st.badge} bg-opacity-15 text-${st.badge} border border-${st.badge} border-opacity-25`}
                            style={{ fontSize: 12, padding: "4px 10px" }}
                          >
                            {st.text}
                          </span>
                        </td>
                        <td>
                          <div className="d-flex gap-1 justify-content-end flex-wrap">
                            <button
                              className="btn btn-sm btn-outline-secondary"
                              title="Xem chi tiết"
                              onClick={() => setDetailCourse(c)}
                            >
                              <i className="ri-eye-line" />
                            </button>
                            {c.status === "pending" && (
                              <>
                                <button
                                  className="btn btn-sm btn-success"
                                  disabled={busy}
                                  title="Phê duyệt"
                                  onClick={() => setApproveTarget(c)}
                                >
                                  <i className="ri-check-line me-1" />
                                  Duyệt
                                </button>
                                <button
                                  className="btn btn-sm btn-danger"
                                  disabled={busy}
                                  title="Từ chối"
                                  onClick={() => setRejectTarget(c)}
                                >
                                  <i className="ri-close-line me-1" />
                                  Từ chối
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="text-muted small mt-2">
          Hiển thị {filtered.length} / {courses.length} bài đăng
        </div>
      </div>
    </Layout>
  );
}
