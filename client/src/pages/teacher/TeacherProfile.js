import React, { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import { setUser } from "../../redux/userSlice";

const DAYS_OF_WEEK = [
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
  "Chủ nhật",
];

function TeacherProfile() {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    avatar: "",
    phone: "",
    degree: "",
    speciality: "",
    subjectsText: "",
    experience: "",
    hourlyRate: "",
    teachingMode: "both",
    bio: "",
    availability: [],
  });

  const [newSlot, setNewSlot] = useState({
    dayOfWeek: "Thứ 2",
    startTime: "09:00",
    endTime: "11:30",
    note: "",
  });

  useEffect(() => {
    async function loadProfile() {
      setLoading(true);
      const res = await apiRequest("/api/v1/teacher/profile");
      if (res.success && res.data) {
        const t = res.data;
        setForm({
          name: t.name || "",
          email: t.email || "",
          avatar: t.avatar || "",
          phone: t.phone || "",
          degree: t.degree || "",
          speciality: t.speciality || "",
          subjectsText: (t.subjects || []).join(", "),
          experience: t.experience || "",
          hourlyRate: t.hourlyRate ? String(t.hourlyRate) : "",
          teachingMode: t.teachingMode || "both",
          bio: t.bio || "",
          availability: Array.isArray(t.availability) ? t.availability : [],
        });
      } else {
        toast.error(res.message || "Không thể tải hồ sơ cá nhân");
      }
      setLoading(false);
    }
    loadProfile();
  }, []);

  const handleAddSlot = () => {
    if (!newSlot.startTime || !newSlot.endTime) {
      toast.error("Vui lòng chọn giờ bắt đầu và kết thúc");
      return;
    }
    if (newSlot.startTime >= newSlot.endTime) {
      toast.error("Giờ kết thúc phải lớn hơn giờ bắt đầu");
      return;
    }
    setForm((prev) => ({
      ...prev,
      availability: [...prev.availability, { ...newSlot }],
    }));
    setNewSlot((prev) => ({ ...prev, note: "" }));
  };

  const handleRemoveSlot = (index) => {
    setForm((prev) => ({
      ...prev,
      availability: prev.availability.filter((_, idx) => idx !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Họ tên không được để trống");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        avatar: form.avatar.trim(),
        phone: form.phone.trim(),
        degree: form.degree.trim(),
        speciality: form.speciality.trim(),
        subjects: form.subjectsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        experience: form.experience.trim(),
        hourlyRate: Number(form.hourlyRate || 0),
        teachingMode: form.teachingMode,
        bio: form.bio.trim(),
        availability: form.availability,
      };
      const res = await apiRequest("/api/v1/teacher/profile", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      if (res.success) {
        toast.success(res.message || "Cập nhật hồ sơ thành công");
        dispatch(
          setUser({
            id: res.data._id,
            name: res.data.name,
            email: res.data.email,
            role: "teacher",
            speciality: res.data.speciality,
            subjects: res.data.subjects,
            tags: res.data.tags,
            degree: res.data.degree,
            experience: res.data.experience,
            teachingMode: res.data.teachingMode,
            availability: res.data.availability,
          })
        );
      } else {
        toast.error(res.message || "Không thể cập nhật hồ sơ");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout title="Hồ sơ & Lịch rảnh Giảng viên">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="row g-3">
          <div className="col-12 col-lg-7">
            <div className="panel-card">
              <h5 className="fw-bold mb-3">Thông tin chuyên môn & Giảng dạy</h5>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Họ và tên *</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Email</label>
                  <input type="email" className="form-control" value={form.email} disabled />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Số điện thoại</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="09xx xxx xxx"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Trình độ / Bằng cấp</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ví dụ: Thạc sĩ Khoa học máy tính"
                    value={form.degree}
                    onChange={(e) => setForm((p) => ({ ...p, degree: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Chuyên môn chính</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ví dụ: Công nghệ phần mềm"
                    value={form.speciality}
                    onChange={(e) => setForm((p) => ({ ...p, speciality: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Hình thức dạy học</label>
                  <select
                    className="form-select"
                    value={form.teachingMode}
                    onChange={(e) => setForm((p) => ({ ...p, teachingMode: e.target.value }))}
                  >
                    <option value="both">Trực tuyến & Trực tiếp</option>
                    <option value="online">Trực tuyến (Online)</option>
                    <option value="offline">Trực tiếp (Offline)</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label fw-medium">
                    Các môn học phụ trách (cách nhau bởi dấu phẩy)
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ví dụ: Lập trình Web, Cơ sở dữ liệu, Giải thuật"
                    value={form.subjectsText}
                    onChange={(e) => setForm((p) => ({ ...p, subjectsText: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Kinh nghiệm giảng dạy</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ví dụ: 5 năm giảng dạy đại học và hướng dẫn đồ án"
                    value={form.experience}
                    onChange={(e) => setForm((p) => ({ ...p, experience: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Học phí dự kiến (VNĐ / buổi)</label>
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    className="form-control"
                    placeholder="Ví dụ: 200000 (để 0 nếu miễn phí/thỏa thuận)"
                    value={form.hourlyRate}
                    onChange={(e) => setForm((p) => ({ ...p, hourlyRate: e.target.value }))}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label fw-medium">URL ảnh đại diện (tùy chọn)</label>
                  <input
                    type="url"
                    className="form-control"
                    placeholder="https://..."
                    value={form.avatar}
                    onChange={(e) => setForm((p) => ({ ...p, avatar: e.target.value }))}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label fw-medium">Giới thiệu bản thân</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    placeholder="Mô tả phong cách giảng dạy, thế mạnh hướng dẫn sinh viên..."
                    value={form.bio}
                    onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-5">
            <div className="panel-card h-100 d-flex flex-column justify-content-between">
              <div>
                <h5 className="fw-bold mb-3">Quản lý lịch rảnh nhận lịch hẹn</h5>
                <div className="row g-2 mb-3">
                  <div className="col-12">
                    <label className="form-label small text-muted mb-1">Ngày trong tuần</label>
                    <select
                      className="form-select"
                      value={newSlot.dayOfWeek}
                      onChange={(e) =>
                        setNewSlot((p) => ({ ...p, dayOfWeek: e.target.value }))
                      }
                    >
                      {DAYS_OF_WEEK.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-6">
                    <label className="form-label small text-muted mb-1">Từ giờ</label>
                    <input
                      type="time"
                      className="form-control"
                      value={newSlot.startTime}
                      onChange={(e) =>
                        setNewSlot((p) => ({ ...p, startTime: e.target.value }))
                      }
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label small text-muted mb-1">Đến giờ</label>
                    <input
                      type="time"
                      className="form-control"
                      value={newSlot.endTime}
                      onChange={(e) =>
                        setNewSlot((p) => ({ ...p, endTime: e.target.value }))
                      }
                    />
                  </div>
                  <div className="col-12">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Ghi chú (ví dụ: Phòng B204 hoặc Google Meet)"
                      value={newSlot.note}
                      onChange={(e) => setNewSlot((p) => ({ ...p, note: e.target.value }))}
                    />
                  </div>
                  <div className="col-12">
                    <button
                      type="button"
                      className="btn btn-outline-primary w-100"
                      onClick={handleAddSlot}
                    >
                      <i className="ri-add-line me-1" />
                      Thêm khung giờ rảnh
                    </button>
                  </div>
                </div>

                <h6 className="fw-semibold mb-2">
                  Danh sách khung giờ ({form.availability.length})
                </h6>
                {form.availability.length === 0 ? (
                  <p className="text-muted small">Chưa có khung giờ rảnh nào.</p>
                ) : (
                  <div className="list-group mb-3">
                    {form.availability.map((slot, index) => (
                      <div
                        key={index}
                        className="list-group-item d-flex justify-content-between align-items-center"
                      >
                        <div>
                          <div className="fw-semibold">
                            {slot.dayOfWeek}: {slot.startTime} - {slot.endTime}
                          </div>
                          {slot.note && (
                            <small className="text-muted">{slot.note}</small>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleRemoveSlot(index)}
                        >
                          <i className="ri-delete-bin-line" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="btn btn-primary btn-lg w-100 mt-3"
              >
                {saving ? "Đang lưu thay đổi..." : "Lưu hồ sơ & lịch rảnh"}
              </button>
            </div>
          </div>
        </form>
      )}
    </Layout>
  );
}

export default TeacherProfile;
