import React, { useEffect, useState } from "react";
import { Modal, Pagination, Tag } from "antd";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import {
  hinhThucDayTiengViet,
  mauTrangThaiLichHen,
  trangThaiDuyetTiengViet,
  trangThaiTiengViet,
} from "../../utils/vi";

function AdminTeachers() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0 });
  const [search, setSearch] = useState("");
  const [approvalStatus, setApprovalStatus] = useState("all");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [detailModal, setDetailModal] = useState({ open: false, data: null, loading: false });
  const [rejectModal, setRejectModal] = useState({ open: false, teacherId: null, reason: "" });

  const fetchTeachers = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
        search: search.trim(),
        approvalStatus,
        status,
      });
      const res = await apiRequest(`/api/v1/admin/teachers?${params.toString()}`);
      if (res.success) {
        setItems(res.data.items || []);
        setPagination(res.data.pagination || { page: 1, limit: 8, total: 0 });
      } else {
        toast.error(res.message || "Không thể tải danh sách gia sư");
      }
    } catch (error) {
      toast.error("Lỗi khi tải danh sách gia sư");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [approvalStatus, status]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchTeachers(1);
  };

  const openDetail = async (id) => {
    setDetailModal({ open: true, data: null, loading: true });
    const res = await apiRequest(`/api/v1/admin/teachers/${id}`);
    if (res.success) {
      setDetailModal({ open: true, data: res.data, loading: false });
    } else {
      toast.error(res.message || "Không thể tải chi tiết gia sư");
      setDetailModal({ open: false, data: null, loading: false });
    }
  };

  const handleToggleBlock = async (teacher) => {
    const res = await apiRequest(`/api/v1/admin/teachers/${teacher._id}/block`, {
      method: "PATCH",
      body: JSON.stringify({ isBlocked: !teacher.isBlocked }),
    });
    if (res.success) {
      toast.success(res.message);
      fetchTeachers(pagination.page);
    } else {
      toast.error(res.message || "Không thể cập nhật trạng thái khóa");
    }
  };

  const handleApproval = async (teacherId, nextStatus, rejectionReason = "") => {
    const res = await apiRequest(`/api/v1/admin/teachers/${teacherId}/approval`, {
      method: "PATCH",
      body: JSON.stringify({ approvalStatus: nextStatus, rejectionReason }),
    });
    if (res.success) {
      toast.success(res.message);
      setRejectModal({ open: false, teacherId: null, reason: "" });
      fetchTeachers(pagination.page);
    } else {
      toast.error(res.message || "Không thể cập nhật duyệt hồ sơ");
    }
  };

  const renderApprovalTag = (value) => {
    const val = value || "approved";
    const color = val === "approved" ? "green" : val === "rejected" ? "red" : "gold";
    return <Tag color={color}>{trangThaiDuyetTiengViet(val)}</Tag>;
  };

  return (
    <Layout title="Quản lý Gia sư / Giảng viên">
      <div className="panel-card">
        <form onSubmit={handleSearch} className="row g-2 align-items-center mb-3">
          <div className="col-12 col-md-4">
            <input
              type="text"
              className="form-control"
              placeholder="Tìm tên, email, môn học, chuyên môn, Tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-3">
            <select
              className="form-select"
              value={approvalStatus}
              onChange={(e) => setApprovalStatus(e.target.value)}
            >
              <option value="all">Tất cả duyệt hồ sơ</option>
              <option value="approved">Đã duyệt</option>
              <option value="pending">Chờ duyệt</option>
              <option value="rejected">Đã từ chối</option>
            </select>
          </div>
          <div className="col-6 col-md-3">
            <select
              className="form-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">Tất cả tài khoản</option>
              <option value="active">Đang hoạt động</option>
              <option value="blocked">Đã khóa</option>
            </select>
          </div>
          <div className="col-12 col-md-2">
            <button type="submit" className="btn btn-primary w-100">
              <i className="ri-search-line me-1" />
              Tìm
            </button>
          </div>
        </form>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Gia sư</th>
                    <th>Chuyên môn & Môn học</th>
                    <th>Trình độ / Hình thức</th>
                    <th>Duyệt hồ sơ</th>
                    <th>Tài khoản</th>
                    <th className="text-end">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        Không có gia sư nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    items.map((tc) => (
                      <tr key={tc._id}>
                        <td>
                          <div className="fw-semibold">{tc.name}</div>
                          <small className="text-muted">{tc.email}</small>
                        </td>
                        <td>
                          <div>{tc.speciality || "Chưa cập nhật"}</div>
                          <div className="mt-1 d-flex flex-wrap gap-1">
                            {(tc.tags || []).slice(0, 3).map((tag) => (
                              <Tag color="blue" key={tag}>
                                {tag}
                              </Tag>
                            ))}
                          </div>
                        </td>
                        <td>
                          <div className="small">{tc.degree || "Chưa cập nhật"}</div>
                          <small className="text-muted">
                            {hinhThucDayTiengViet(tc.teachingMode)}
                          </small>
                        </td>
                        <td>{renderApprovalTag(tc.approvalStatus)}</td>
                        <td>
                          {tc.isBlocked ? (
                            <Tag color="red">Đã khóa</Tag>
                          ) : (
                            <Tag color="green">Hoạt động</Tag>
                          )}
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => openDetail(tc._id)}
                            >
                              Chi tiết
                            </button>
                            {tc.approvalStatus !== "approved" && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-success"
                                onClick={() => handleApproval(tc._id, "approved")}
                              >
                                Duyệt
                              </button>
                            )}
                            {tc.approvalStatus !== "rejected" && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() =>
                                  setRejectModal({ open: true, teacherId: tc._id, reason: "" })
                                }
                              >
                                Từ chối
                              </button>
                            )}
                            <button
                              type="button"
                              className={`btn btn-sm ${
                                tc.isBlocked ? "btn-success" : "btn-outline-warning"
                              }`}
                              onClick={() => handleToggleBlock(tc)}
                            >
                              {tc.isBlocked ? "Mở khóa" : "Khóa"}
                            </button>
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
                onChange={(page) => fetchTeachers(page)}
                showSizeChanger={false}
              />
            </div>
          </>
        )}
      </div>

      <Modal
        title="Chi tiết hồ sơ gia sư"
        open={detailModal.open}
        onCancel={() => setDetailModal({ open: false, data: null, loading: false })}
        footer={null}
        width={760}
      >
        {detailModal.loading ? (
          <div className="text-center py-4">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : (
          detailModal.data && (
            <div>
              <div className="row g-2 mb-3">
                <div className="col-sm-6">
                  <strong>Họ tên:</strong> {detailModal.data.teacher.name}
                </div>
                <div className="col-sm-6">
                  <strong>Email:</strong> {detailModal.data.teacher.email}
                </div>
                <div className="col-sm-6">
                  <strong>Chuyên môn:</strong>{" "}
                  {detailModal.data.teacher.speciality || "Chưa cập nhật"}
                </div>
                <div className="col-sm-6">
                  <strong>Trình độ:</strong>{" "}
                  {detailModal.data.teacher.degree || "Chưa cập nhật"}
                </div>
                <div className="col-sm-6">
                  <strong>Kinh nghiệm:</strong>{" "}
                  {detailModal.data.teacher.experience || "Chưa cập nhật"}
                </div>
                <div className="col-sm-6">
                  <strong>Hình thức giảng dạy:</strong>{" "}
                  {hinhThucDayTiengViet(detailModal.data.teacher.teachingMode)}
                </div>
                <div className="col-12">
                  <strong>Môn học giảng dạy:</strong>{" "}
                  {(detailModal.data.teacher.subjects || []).length > 0
                    ? detailModal.data.teacher.subjects.join(", ")
                    : "Chưa cập nhật"}
                </div>
                <div className="col-12">
                  <strong>Tag:</strong>{" "}
                  {(detailModal.data.teacher.tags || []).length > 0
                    ? detailModal.data.teacher.tags.map((t) => (
                        <Tag color="blue" key={t}>
                          {t}
                        </Tag>
                      ))
                    : "Chưa gắn Tag"}
                </div>
                {detailModal.data.teacher.bio && (
                  <div className="col-12">
                    <strong>Giới thiệu:</strong> {detailModal.data.teacher.bio}
                  </div>
                )}
              </div>

              <h6 className="fw-bold mt-3">Lịch làm việc / Lịch rảnh</h6>
              {(detailModal.data.teacher.availability || []).length === 0 ? (
                <p className="text-muted small">Gia sư chưa thiết lập lịch rảnh.</p>
              ) : (
                <ul className="list-group mb-3">
                  {detailModal.data.teacher.availability.map((slot, idx) => (
                    <li className="list-group-item py-2" key={idx}>
                      <strong>{slot.dayOfWeek}{slot.date?` (${slot.date.split("-").reverse().join("/")})`:""}:</strong> {slot.startTime} - {slot.endTime} {slot.fromPeriod?` · Tiết ${slot.fromPeriod}–${slot.toPeriod}`:""}
                      {slot.note ? ` (${slot.note})` : ""}
                    </li>
                  ))}
                </ul>
              )}

              <h6 className="fw-bold mt-3">
                Lịch hẹn gần đây ({detailModal.data.appointments.length})
              </h6>
              {detailModal.data.appointments.length === 0 ? (
                <p className="text-muted small mb-0">Chưa có lịch hẹn nào.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm">
                    <thead>
                      <tr>
                        <th>Sinh viên</th>
                        <th>Thời gian</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailModal.data.appointments.map((app) => (
                        <tr key={app._id}>
                          <td>{app.studentID?.name || "Không rõ"}</td>
                          <td>{dayjs(app.scheduleDateTime).format("DD/MM/YYYY HH:mm")}</td>
                          <td>
                            <span className={`badge bg-${mauTrangThaiLichHen(app.status)}`}>
                              {trangThaiTiengViet(app.status)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        )}
      </Modal>

      <Modal
        title="Từ chối hồ sơ gia sư"
        open={rejectModal.open}
        onCancel={() => setRejectModal({ open: false, teacherId: null, reason: "" })}
        onOk={() => handleApproval(rejectModal.teacherId, "rejected", rejectModal.reason)}
        okText="Xác nhận từ chối"
        cancelText="Hủy"
        okButtonProps={{ danger: true }}
      >
        <label className="form-label">Lý do từ chối (tùy chọn):</label>
        <textarea
          className="form-control"
          rows={3}
          placeholder="Ví dụ: Vui lòng bổ sung bằng cấp và môn học giảng dạy..."
          value={rejectModal.reason}
          onChange={(e) => setRejectModal((prev) => ({ ...prev, reason: e.target.value }))}
        />
      </Modal>
    </Layout>
  );
}

export default AdminTeachers;
