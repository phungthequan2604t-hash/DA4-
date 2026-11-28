import React, { useEffect, useState } from "react";
import { Pagination } from "antd";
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

  const handleAction = async (id, action) => {
    try {
      const res = await apiRequest(`/api/v1/teacher/appointments/${id}`, {
        method: "PUT",
        body: JSON.stringify({ _id: id, status: action }),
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

  return (
    <Layout title="Quản lý Lịch hẹn của Giảng viên">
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
                          <div className="fw-semibold">
                            {appointment.studentID?.name || "Không rõ"}
                          </div>
                          <small className="text-muted">
                            {appointment.studentID?.email}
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
                          <div>{appointment.subject || "—"}</div>
                          {appointment.note && (
                            <small className="text-muted">{appointment.note}</small>
                          )}
                        </td>
                        <td>
                          <span className={`badge bg-${mauTrangThaiLichHen(appointment.status)}`}>
                            {trangThaiTiengViet(appointment.status)}
                          </span>
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-2">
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
                                  onClick={() => handleAction(appointment._id, "rejected")}
                                >
                                  Từ chối
                                </button>
                              </>
                            )}
                            {appointment.status === "accepted" && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary"
                                  onClick={() => handleAction(appointment._id, "completed")}
                                >
                                  Hoàn thành
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => handleAction(appointment._id, "cancelled")}
                                >
                                  Hủy lịch
                                </button>
                              </>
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
    </Layout>
  );
};

export default TeacherAppointments;

