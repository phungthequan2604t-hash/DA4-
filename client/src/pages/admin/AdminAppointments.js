import React, { useEffect, useState } from "react";
import { Modal, Pagination } from "antd";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import {
  hinhThucDayTiengViet,
  mauTrangThaiLichHen,
  trangThaiTiengViet,
} from "../../utils/vi";

function AdminAppointments() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 });
  const [studentSearch, setStudentSearch] = useState("");
  const [teacherSearch, setTeacherSearch] = useState("");
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [detailModal, setDetailModal] = useState({ open: false, data: null });

  const fetchAppointments = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
        studentSearch: studentSearch.trim(),
        teacherSearch: teacherSearch.trim(),
        date,
        status,
      });
      const res = await apiRequest(`/api/v1/admin/appointments?${params.toString()}`);
      if (res.success) {
        setItems(res.data.items || []);
        setPagination(res.data.pagination || { page: 1, limit: 10, total: 0 });
      } else {
        toast.error(res.message || "Không thể tải danh sách lịch hẹn");
      }
    } catch (error) {
      toast.error("Lỗi khi tải danh sách lịch hẹn");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, date]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    fetchAppointments(1);
  };

  const handleStatusChange = async (id, nextStatus) => {
    const res = await apiRequest(`/api/v1/admin/appointments/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.success) {
      toast.success(res.message);
      fetchAppointments(pagination.page);
    } else {
      toast.error(res.message || "Không thể cập nhật trạng thái");
    }
  };

  return (
    <Layout title="Quản lý Lịch hẹn">
      <div className="panel-card">
        <form onSubmit={handleFilterSubmit} className="row g-2 align-items-end mb-3">
          <div className="col-12 col-md-3">
            <label className="form-label small text-muted mb-1">Sinh viên</label>
            <input
              type="text"
              className="form-control"
              placeholder="Tên hoặc email sinh viên"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
            />
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label small text-muted mb-1">Gia sư / Giảng viên</label>
            <input
              type="text"
              className="form-control"
              placeholder="Tên hoặc email gia sư"
              value={teacherSearch}
              onChange={(e) => setTeacherSearch(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Ngày hẹn</label>
            <input
              type="date"
              className="form-control"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Trạng thái</label>
            <select
              className="form-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">Tất cả</option>
              <option value="pending">Chờ xác nhận</option>
              <option value="accepted">Đã xác nhận</option>
              <option value="completed">Đã hoàn thành</option>
              <option value="cancelled">Đã hủy</option>
              <option value="rejected">Đã từ chối</option>
            </select>
          </div>
          <div className="col-12 col-md-2 d-flex gap-2">
            <button type="submit" className="btn btn-primary w-100">
              Lọc
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => {
                setStudentSearch("");
                setTeacherSearch("");
                setDate("");
                setStatus("all");
              }}
              title="Đặt lại bộ lọc"
            >
              <i className="ri-refresh-line" />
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
                    <th>Sinh viên</th>
                    <th>Gia sư</th>
                    <th>Thời gian hẹn</th>
                    <th>Môn học</th>
                    <th>Trạng thái</th>
                    <th className="text-end">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        Không có lịch hẹn nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    items.map((app) => (
                      <tr key={app._id}>
                        <td>
                          <div className="fw-semibold">{app.studentID?.name || "Không rõ"}</div>
                          <small className="text-muted">{app.studentID?.email}</small>
                        </td>
                        <td>
                          <div className="fw-semibold">{app.teacherID?.name || "Không rõ"}</div>
                          <small className="text-muted">{app.teacherID?.speciality}</small>
                        </td>
                        <td>
                          <div>{dayjs(app.scheduleDateTime).format("DD/MM/YYYY")}</div>
                          <small className="text-muted">
                            {app.startTime || dayjs(app.scheduleDateTime).format("HH:mm")}
                            {app.endTime ? ` - ${app.endTime}` : ""}
                          </small>
                        </td>
                        <td>{app.subject || "—"}</td>
                        <td>
                          <span className={`badge bg-${mauTrangThaiLichHen(app.status)}`}>
                            {trangThaiTiengViet(app.status)}
                          </span>
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex align-items-center gap-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => setDetailModal({ open: true, data: app })}
                            >
                              Chi tiết
                            </button>
                            <select
                              className="form-select form-select-sm"
                              style={{ width: "145px" }}
                              value={app.status}
                              onChange={(e) => handleStatusChange(app._id, e.target.value)}
                            >
                              <option value="pending">Chờ xác nhận</option>
                              <option value="accepted">Đã xác nhận</option>
                              <option value="completed">Đã hoàn thành</option>
                              <option value="cancelled">Đã hủy</option>
                              <option value="rejected">Đã từ chối</option>
                            </select>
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
        title="Chi tiết lịch hẹn"
        open={detailModal.open}
        onCancel={() => setDetailModal({ open: false, data: null })}
        footer={null}
      >
        {detailModal.data && (
          <div className="d-flex flex-column gap-2">
            <div>
              <strong>Sinh viên:</strong> {detailModal.data.studentID?.name} (
              {detailModal.data.studentID?.email})
            </div>
            <div>
              <strong>Gia sư:</strong> {detailModal.data.teacherID?.name} (
              {detailModal.data.teacherID?.email})
            </div>
            <div>
              <strong>Thời gian hẹn:</strong>{" "}
              {dayjs(detailModal.data.scheduleDateTime).format("DD/MM/YYYY HH:mm")}
            </div>
            <div>
              <strong>Môn học:</strong> {detailModal.data.subject || "Chưa ghi rõ"}
            </div>
            <div>
              <strong>Hình thức:</strong>{" "}
              {hinhThucDayTiengViet(
                detailModal.data.teachingMode || detailModal.data.teacherID?.teachingMode
              )}
            </div>
            <div>
              <strong>Ghi chú:</strong> {detailModal.data.note || "Không có ghi chú"}
            </div>
            <div>
              <strong>Trạng thái:</strong>{" "}
              <span className={`badge bg-${mauTrangThaiLichHen(detailModal.data.status)}`}>
                {trangThaiTiengViet(detailModal.data.status)}
              </span>
            </div>
            <div>
              <strong>Ngày tạo yêu cầu:</strong>{" "}
              {dayjs(detailModal.data.createdAt).format("DD/MM/YYYY HH:mm")}
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
}

export default AdminAppointments;
