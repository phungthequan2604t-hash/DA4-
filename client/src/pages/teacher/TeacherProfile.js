import React, { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import { setUser } from "../../redux/userSlice";

const periods=Array.from({length:15},(_,i)=>({id:i+1,start:`${String(i<5?7+i:i<10?13+i-5:18+i-10).padStart(2,'0')}:00`,end:`${String(i<5?7+i:i<10?13+i-5:18+i-10).padStart(2,'0')}:50`}));
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const dateLabel=d=>d?new Date(d+'T12:00:00').toLocaleDateString('vi-VN',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'}):'';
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

  const [newSlot,setNewSlot]=useState({date:today(),fromPeriod:1,toPeriod:5,room:'',note:''});
  const changeSlot=(patch)=>{setNewSlot(p=>({...p,...patch}));};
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
    if(form.availability.some(s=>s.date===newSlot.date&&s.fromPeriod<=newSlot.toPeriod&&s.toPeriod>=newSlot.fromPeriod))return toast.error('Trùng lịch gia sư');
    setForm((prev) => ({
      ...prev,
      availability: [...prev.availability, { ...newSlot, dayOfWeek:dateLabel(newSlot.date), startTime:periods[newSlot.fromPeriod-1].start,endTime:periods[newSlot.toPeriod-1].end }],
    }));
    setNewSlot((prev) => ({ ...prev, note: "", room:"" }));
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
                  <label className="form-label fw-medium">Học phí dự kiến (Cá / tiết)</label>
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
                  <div className="col-12"><label>Ngày đăng ký lịch</label><input type="date" className="form-control" min={today()} value={newSlot.date} onChange={e=>changeSlot({date:e.target.value})}/><div className="text-primary mt-1">{dateLabel(newSlot.date)}</div></div>
                  <div className="col-6"><label>Từ tiết</label><select className="form-select" value={newSlot.fromPeriod} onChange={e=>{const n=+e.target.value;changeSlot({fromPeriod:n,toPeriod:n});}}>{periods.map(p=><option key={p.id} value={p.id}>Tiết {p.id} ({p.start})</option>)}</select></div>
                  <div className="col-6"><label>Đến tiết</label><select className="form-select" value={newSlot.toPeriod} onChange={e=>changeSlot({toPeriod:+e.target.value})}>{periods.filter(p=>p.id>=newSlot.fromPeriod&&Math.floor((p.id-1)/5)===Math.floor((newSlot.fromPeriod-1)/5)).map(p=><option key={p.id} value={p.id}>Tiết {p.id} ({p.end})</option>)}</select></div>
                  <div className="col-12 bg-light rounded p-2">{periods[newSlot.fromPeriod-1].start} – {periods[newSlot.toPeriod-1].end} · {(newSlot.toPeriod-newSlot.fromPeriod+1)*50} phút học</div>
                  <div className="col-12"><input className="form-control" placeholder="Ghi chú (không bắt buộc)" value={newSlot.note} onChange={e=>setNewSlot(p=>({...p,note:e.target.value}))}/></div>
                  <div className="col-12"><button type="button" className="btn btn-outline-primary w-100"  onClick={handleAddSlot}>+ Thêm lịch rảnh</button><small className="text-muted">Nhấn Lưu hồ sơ để lưu lịch.</small></div>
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
                            {slot.date?dateLabel(slot.date):slot.dayOfWeek}: {slot.startTime} - {slot.endTime} {slot.fromPeriod&&` · Tiết ${slot.fromPeriod}–${slot.toPeriod}`}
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
