import React, { useEffect, useState } from "react";
import { Modal, Pagination, Popconfirm, Tag } from "antd";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import { mauTrangThaiLichHen, trangThaiTiengViet } from "../../utils/vi";

function AdminStudents() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0 });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [detailModal, setDetailModal] = useState({ open: false, data: null, loading: false });

  const fetchStudents = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
        search: search.trim(),
        status,
      });
      const res = await apiRequest(`/api/v1/admin/students?${params.toString()}`);
      if (res.success) {
        setItems(res.data.items || []);
        setPagination(res.data.pagination || { page: 1, limit: 8, total: 0 });
      } else {
        toast.error(res.message || "Không thể tải danh sách sinh viên");
      }
    } catch (error) {
      toast.error("Lỗi kết nối khi tải danh sách sinh viên");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchStudents(1);
  };

  const openDetail = async (id) => {
    setDetailModal({ open: true, data: null, loading: true });
    const res = await apiRequest(`/api/v1/admin/students/${id}`);
    if (res.success) {
      setDetailModal({ open: true, data: res.data, loading: false });
    } else {
      toast.error(res.message || "Không thể tải chi tiết sinh viên");
      setDetailModal({ open: false, data: null, loading: false });
    }
  };

  const handleToggleBlock = async (student) => {
    const res = await apiRequest(`/api/v1/admin/students/${student._id}/block`, {
      method: "PATCH",
      body: JSON.stringify({ isBlocked: !student.isBlocked }),
    });
    if (res.success) {
      toast.success(res.message);
      fetchStudents(pagination.page);
    } else {
      toast.error(res.message || "Không thể cập nhật trạng thái");
    }
  };

  const handleDelete = async (id) => {
    const res = await apiRequest(`/api/v1/admin/students/${id}`, {
      method: "DELETE",
    });
    if (res.success) {
      toast.success(res.message);
      fetchStudents(pagination.page);
    } else {
      toast.error(res.message || "Không thể xóa tài khoản");
    }
  };

  return (
    <Layout title="Quản lý Sinh viên">
      <div className="panel-card">
        <form onSubmit={handleSearch} className="row g-2 align-items-center mb-3">
          <div className="col-12 col-md-5">
            <input
              type="text"
              className="form-control"
              placeholder="Tìm theo tên, email, mã sinh viên, ngành..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-3">
            <select
              className="form-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="blocked">Đã khóa</option>
            </select>
          </div>
          <div className="col-6 col-md-auto">
            <button type="submit" className="btn btn-primary w-100">
              <i className="ri-search-line me-1" />
              Tìm kiếm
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
                    <th>Họ và tên</th>
                    <th>Email</th>
                    <th>Ngày tạo</th>
                    <th>Trạng thái</th>
                    <th className="text-end">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center text-muted py-4">
                        Không có sinh viên nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    items.map((st) => (
                      <tr key={st._id}>
                        <td className="fw-semibold">{st.name}</td>
                        <td>{st.email}</td>
                        <td>{dayjs(st.createdAt).format("DD/MM/YYYY")}</td>
                        <td>
                          {st.isBlocked ? (
                            <Tag color="red">Đã khóa</Tag>
                          ) : (
                            <Tag color="green">Hoạt động</Tag>
                          )}
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => openDetail(st._id)}
                            >
                              Chi tiết
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${
                                st.isBlocked ? "btn-outline-success" : "btn-outline-warning"
                              }`}
                              onClick={() => handleToggleBlock(st)}
                            >
                              {st.isBlocked ? "Mở khóa" : "Khóa"}
                            </button>
                            <Popconfirm
                              title="Xác nhận xóa tài khoản sinh viên?"
                              description="Thao tác này sẽ xóa vĩnh viễn sinh viên và các lịch hẹn liên quan."
                              okText="Xóa"
                              cancelText="Hủy"
                              okButtonProps={{ danger: true }}
                              onConfirm={() => handleDelete(st._id)}
                            >
                              <button type="button" className="btn btn-sm btn-outline-danger">
                                Xóa
                              </button>
                            </Popconfirm>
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
                onChange={(page) => fetchStudents(page)}
                showSizeChanger={false}
              />
            </div>
          </>
        )}
      </div>

      <Modal
        title="Chi tiết hồ sơ sinh viên"
        open={detailModal.open}
        onCancel={() => setDetailModal({ open: false, data: null, loading: false })}
        footer={null}
        width={680}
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
                  <strong>Họ tên:</strong> {detailModal.data.student.name}
                </div>
                <div className="col-sm-6">
                  <strong>Email:</strong> {detailModal.data.student.email}
                </div>
                <div className="col-sm-6">
                  <strong>Mã sinh viên:</strong>{" "}
                  {detailModal.data.student.studentCode || "Chưa cập nhật"}
                </div>
                <div className="col-sm-6">
                  <strong>Ngành học:</strong>{" "}
                  {detailModal.data.student.major || "Chưa cập nhật"}
                </div>
                <div className="col-sm-6">
                  <strong>Số điện thoại:</strong>{" "}
                  {detailModal.data.student.phone || "Chưa cập nhật"}
                </div>
                <div className="col-sm-6">
                  <strong>Trạng thái:</strong>{" "}
                  {detailModal.data.student.isBlocked ? "Đã khóa" : "Đang hoạt động"}
                </div>
              </div>

              <h6 className="fw-bold mt-3">Lịch hẹn gần đây ({detailModal.data.appointments.length})</h6>
              {detailModal.data.appointments.length === 0 ? (
                <p className="text-muted small mb-0">Sinh viên chưa có lịch hẹn nào.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm">
                    <thead>
                      <tr>
                        <th>Gia sư</th>
                        <th>Thời gian</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailModal.data.appointments.map((app) => (
                        <tr key={app._id}>
                          <td>{app.teacherID?.name || "Không rõ"}</td>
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
    </Layout>
  );
}

export default AdminStudents;
