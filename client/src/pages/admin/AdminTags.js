import React, { useEffect, useState } from "react";
import { Modal, Pagination, Popconfirm, Tag } from "antd";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import { loaiTagTiengViet } from "../../utils/vi";

const EMPTY_FORM = {
  name: "",
  category: "subject",
  subject: "",
  description: "",
  isActive: true,
};

function AdminTags() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 });
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [modalState, setModalState] = useState({ open: false, editingId: null, form: EMPTY_FORM });

  const fetchTags = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
        search: search.trim(),
        category,
      });
      const res = await apiRequest(`/api/v1/admin/tags?${params.toString()}`);
      if (res.success) {
        setItems(res.data.items || []);
        setPagination(res.data.pagination || { page: 1, limit: 10, total: 0 });
      } else {
        toast.error(res.message || "Không thể tải danh sách Tag");
      }
    } catch (error) {
      toast.error("Lỗi khi tải danh sách Tag");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTags(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchTags(1);
  };

  const openCreateModal = () => {
    setModalState({ open: true, editingId: null, form: EMPTY_FORM });
  };

  const openEditModal = (tag) => {
    setModalState({
      open: true,
      editingId: tag._id,
      form: {
        name: tag.name,
        category: tag.category || "subject",
        subject: tag.subject || "",
        description: tag.description || "",
        isActive: tag.isActive !== false,
      },
    });
  };

  const handleSave = async () => {
    if (!modalState.form.name.trim()) {
      toast.error("Vui lòng nhập tên Tag");
      return;
    }

    const isEdit = Boolean(modalState.editingId);
    const url = isEdit
      ? `/api/v1/admin/tags/${modalState.editingId}`
      : "/api/v1/admin/tags";
    const method = isEdit ? "PUT" : "POST";

    const res = await apiRequest(url, {
      method,
      body: JSON.stringify(modalState.form),
    });

    if (res.success) {
      toast.success(res.message);
      setModalState({ open: false, editingId: null, form: EMPTY_FORM });
      fetchTags(pagination.page);
    } else {
      toast.error(res.message || "Không thể lưu Tag");
    }
  };

  const handleDelete = async (id) => {
    const res = await apiRequest(`/api/v1/admin/tags/${id}`, {
      method: "DELETE",
    });
    if (res.success) {
      toast.success(res.message);
      fetchTags(pagination.page);
    } else {
      toast.error(res.message || "Không thể xóa Tag");
    }
  };

  return (
    <Layout title="Quản lý Tag & Môn học">
      <div className="panel-card">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <form onSubmit={handleSearch} className="d-flex flex-wrap gap-2 flex-grow-1">
            <input
              type="text"
              className="form-control"
              style={{ maxWidth: "280px" }}
              placeholder="Tìm tên Tag, môn học..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="form-select"
              style={{ maxWidth: "180px" }}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="all">Tất cả phân loại</option>
              <option value="subject">Môn học</option>
              <option value="speciality">Chuyên môn</option>
              <option value="skill">Kỹ năng</option>
            </select>
            <button type="submit" className="btn btn-outline-primary">
              Tìm kiếm
            </button>
          </form>

          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <i className="ri-add-line me-1" />
            Thêm Tag mới
          </button>
        </div>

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
                    <th>Tên Tag</th>
                    <th>Phân loại</th>
                    <th>Môn học / Chuyên môn</th>
                    <th>Gia sư đang gắn</th>
                    <th>Trạng thái</th>
                    <th className="text-end">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        Chưa có Tag nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    items.map((tag) => (
                      <tr key={tag._id}>
                        <td>
                          <div className="fw-semibold">{tag.name}</div>
                          <small className="text-muted">{tag.slug}</small>
                        </td>
                        <td>
                          <Tag color="geekblue">{loaiTagTiengViet(tag.category)}</Tag>
                        </td>
                        <td>
                          <div>{tag.subject || "—"}</div>
                          {tag.description && (
                            <small className="text-muted">{tag.description}</small>
                          )}
                        </td>
                        <td>{tag.teacherCount ?? 0} gia sư</td>
                        <td>
                          {tag.isActive !== false ? (
                            <Tag color="green">Đang bật</Tag>
                          ) : (
                            <Tag color="default">Đã ẩn</Tag>
                          )}
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => openEditModal(tag)}
                            >
                              Sửa
                            </button>
                            <Popconfirm
                              title="Xóa Tag này?"
                              description="Tag sẽ được gỡ khỏi các hồ sơ gia sư đang dùng."
                              okText="Xóa"
                              cancelText="Hủy"
                              okButtonProps={{ danger: true }}
                              onConfirm={() => handleDelete(tag._id)}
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
                onChange={(page) => fetchTags(page)}
                showSizeChanger={false}
              />
            </div>
          </>
        )}
      </div>

      <Modal
        title={modalState.editingId ? "Cập nhật Tag / Môn học" : "Thêm Tag / Môn học mới"}
        open={modalState.open}
        onCancel={() => setModalState({ open: false, editingId: null, form: EMPTY_FORM })}
        onOk={handleSave}
        okText="Lưu Tag"
        cancelText="Hủy"
      >
        <div className="d-flex flex-column gap-3">
          <div>
            <label className="form-label fw-medium">Tên Tag *</label>
            <input
              type="text"
              className="form-control"
              placeholder="Ví dụ: Lập trình React"
              value={modalState.form.name}
              onChange={(e) =>
                setModalState((prev) => ({
                  ...prev,
                  form: { ...prev.form, name: e.target.value },
                }))
              }
            />
          </div>
          <div>
            <label className="form-label fw-medium">Phân loại</label>
            <select
              className="form-select"
              value={modalState.form.category}
              onChange={(e) =>
                setModalState((prev) => ({
                  ...prev,
                  form: { ...prev.form, category: e.target.value },
                }))
              }
            >
              <option value="subject">Môn học</option>
              <option value="speciality">Chuyên môn</option>
              <option value="skill">Kỹ năng</option>
            </select>
          </div>
          <div>
            <label className="form-label fw-medium">Môn học / Lĩnh vực</label>
            <input
              type="text"
              className="form-control"
              placeholder="Ví dụ: Công nghệ thông tin"
              value={modalState.form.subject}
              onChange={(e) =>
                setModalState((prev) => ({
                  ...prev,
                  form: { ...prev.form, subject: e.target.value },
                }))
              }
            />
          </div>
          <div>
            <label className="form-label fw-medium">Mô tả ngắn</label>
            <textarea
              className="form-control"
              rows={2}
              value={modalState.form.description}
              onChange={(e) =>
                setModalState((prev) => ({
                  ...prev,
                  form: { ...prev.form, description: e.target.value },
                }))
              }
            />
          </div>
          <div className="form-check">
            <input
              id="tag-active-switch"
              type="checkbox"
              className="form-check-input"
              checked={modalState.form.isActive}
              onChange={(e) =>
                setModalState((prev) => ({
                  ...prev,
                  form: { ...prev.form, isActive: e.target.checked },
                }))
              }
            />
            <label className="form-check-label" htmlFor="tag-active-switch">
              Hiển thị để gợi ý gia sư và cho phép gắn vào hồ sơ
            </label>
          </div>
        </div>
      </Modal>
    </Layout>
  );
}

export default AdminTags;
