import React, { useEffect, useState } from "react";
import { Tag } from "antd";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import { loaiTagTiengViet } from "../../utils/vi";

function TeacherTags() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [assignedTags, setAssignedTags] = useState([]);
  const [suggestedTags, setSuggestedTags] = useState([]);
  const [availableTags, setAvailableTags] = useState([]);

  const loadTags = async () => {
    setLoading(true);
    const res = await apiRequest("/api/v1/teacher/tags");
    if (res.success && res.data) {
      setAssignedTags(res.data.assignedTags || []);
      setSuggestedTags(res.data.suggestedTags || []);
      setAvailableTags(res.data.availableTags || []);
    } else {
      toast.error(res.message || "Không thể tải danh sách Tag");
    }
    setLoading(false);
  };

  useEffect(() => {
    loadTags();
  }, []);

  const toggleTag = (name) => {
    setAssignedTags((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const applySuggested = () => {
    setAssignedTags((prev) => [...new Set([...prev, ...suggestedTags])]);
    toast.success("Đã áp dụng các Tag gợi ý theo hồ sơ của bạn");
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await apiRequest("/api/v1/teacher/tags", {
        method: "PUT",
        body: JSON.stringify({ tags: assignedTags }),
      });
      if (res.success) {
        toast.success(res.message || "Lưu Tag thành công");
        setAssignedTags(res.data?.tags || assignedTags);
      } else {
        toast.error(res.message || "Không thể lưu Tag");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout title="Quản lý Tag giảng dạy">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : (
        <div className="row g-3">
          <div className="col-12 col-lg-5">
            <div className="panel-card h-100">
              <h5 className="fw-bold mb-2">Tag đang gắn với hồ sơ của bạn</h5>
              <p className="text-muted small">
                Sinh viên sẽ tìm thấy bạn nhanh hơn khi lọc gia sư theo các Tag này.
              </p>

              <div className="d-flex flex-wrap gap-2 mb-4">
                {assignedTags.length === 0 ? (
                  <span className="text-muted small">Bạn chưa chọn Tag nào.</span>
                ) : (
                  assignedTags.map((tag) => (
                    <Tag
                      key={tag}
                      color="blue"
                      closable
                      onClose={() => toggleTag(tag)}
                      style={{ fontSize: "13px", padding: "4px 10px" }}
                    >
                      {tag}
                    </Tag>
                  ))
                )}
              </div>

              {suggestedTags.length > 0 && (
                <div className="border rounded p-3 bg-light mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <strong className="small">Gợi ý tự động từ môn học & chuyên môn:</strong>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-success"
                      onClick={applySuggested}
                    >
                      Áp dụng tất cả
                    </button>
                  </div>
                  <div className="d-flex flex-wrap gap-1">
                    {suggestedTags.map((tag) => (
                      <Tag
                        key={tag}
                        color="cyan"
                        style={{ cursor: "pointer" }}
                        onClick={() => !assignedTags.includes(tag) && toggleTag(tag)}
                      >
                        + {tag}
                      </Tag>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={saving}
                className="btn btn-primary w-100"
                onClick={handleSave}
              >
                {saving ? "Đang lưu..." : "Lưu danh sách Tag"}
              </button>
            </div>
          </div>

          <div className="col-12 col-lg-7">
            <div className="panel-card h-100">
              <h5 className="fw-bold mb-2">Danh sách Tag hệ thống</h5>
              <p className="text-muted small">
                Bấm chọn hoặc bỏ chọn các Tag do quản trị viên cung cấp.
              </p>

              {availableTags.length === 0 ? (
                <p className="text-muted">Hệ thống chưa có Tag nào.</p>
              ) : (
                <div className="row g-2">
                  {availableTags.map((tag) => {
                    const selected = assignedTags.includes(tag.name);
                    return (
                      <div className="col-12 col-sm-6" key={tag._id}>
                        <div
                          onClick={() => toggleTag(tag.name)}
                          className={`p-3 rounded border h-100 ${
                            selected ? "border-primary bg-primary-subtle" : "bg-white"
                          }`}
                          style={{ cursor: "pointer" }}
                        >
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <span className="fw-semibold">{tag.name}</span>
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => {}}
                              className="form-check-input"
                            />
                          </div>
                          <div className="small text-muted">
                            {loaiTagTiengViet(tag.category)}
                            {tag.subject ? ` • ${tag.subject}` : ""}
                          </div>
                          {tag.description && (
                            <div className="text-muted mt-1" style={{ fontSize: "12px" }}>
                              {tag.description}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

export default TeacherTags;
