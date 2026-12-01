import React, { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { Tag } from "antd";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest, resolveAssetUrl } from "../../utils/api";
import { setUser } from "../../redux/userSlice";
import { trangThaiDuyetTiengViet, mauTrangThaiDuyet } from "../../utils/vi";

const periods = Array.from({ length: 15 }, (_, i) => ({
  id: i + 1,
  start: `${String(i < 5 ? 7 + i : i < 10 ? 13 + i - 5 : 18 + i - 10).padStart(2, "0")}:00`,
  end: `${String(i < 5 ? 7 + i : i < 10 ? 13 + i - 5 : 18 + i - 10).padStart(2, "0")}:50`,
}));
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
const dateLabel = (d) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" }) : "";

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function TeacherProfile() {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [uploadingField, setUploadingField] = useState("");
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const [meta, setMeta] = useState({
    approvalStatus: "pending_profile",
    rejectionReason: "",
    reviewNote: "",
    isEmailVerified: true,
  });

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
    voiceIntroUrl: "",
    voiceIntroDuration: 0,
    voiceIntroTitle: "",
    voiceRegion: "",
    facebookUrl: "",
    facebookPublic: true,
    isAcceptingStudents: true,
    daysOff: [],
    certificates: [],
    experienceProof: "",
    bio: "",
    availability: [],
  });

  const [newDayOff, setNewDayOff] = useState("");
  const [newCert, setNewCert] = useState({ title: "", issuer: "", year: "", fileUrl: "" });
  const [newSlot, setNewSlot] = useState({ date: today(), fromPeriod: 1, toPeriod: 5, room: "", note: "" });
  const changeSlot = (patch) => setNewSlot((p) => ({ ...p, ...patch }));

  const loadProfile = async () => {
    setLoading(true);
    const res = await apiRequest("/api/v1/teacher/profile");
    if (res.success && res.data) {
      const t = res.data;
      setMeta({
        approvalStatus: t.approvalStatus || "approved",
        rejectionReason: t.rejectionReason || "",
        reviewNote: t.reviewNote || "",
        isEmailVerified: t.isEmailVerified !== false,
      });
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
        voiceIntroUrl: t.voiceIntroUrl || "",
        voiceIntroDuration: t.voiceIntroDuration || 0,
        voiceIntroTitle: t.voiceIntroTitle || "",
        voiceRegion: t.voiceRegion || "",
        facebookUrl: t.facebookUrl || "",
        facebookPublic: t.facebookPublic !== false,
        isAcceptingStudents: t.isAcceptingStudents !== false,
        daysOff: Array.isArray(t.daysOff) ? t.daysOff : [],
        certificates: Array.isArray(t.certificates) ? t.certificates : [],
        experienceProof: t.experienceProof || "",
        bio: t.bio || "",
        availability: Array.isArray(t.availability) ? t.availability : [],
      });
    } else {
      toast.error(res.message || "Không thể tải hồ sơ cá nhân");
    }
    setLoading(false);
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const uploadBase64 = async (dataUrl, prefix) => {
    const res = await apiRequest("/api/v1/user/upload", {
      method: "POST",
      body: JSON.stringify({ dataUrl, prefix }),
    });
    if (!res.success || !res.data?.url) {
      throw new Error(res.message || "Tải tệp lên thất bại");
    }
    return res.data.url;
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ảnh đại diện tối đa 5MB");
      return;
    }
    setUploadingField("avatar");
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const url = await uploadBase64(dataUrl, "avatar");
      setForm((p) => ({ ...p, avatar: url }));
      toast.success("Đã tải ảnh đại diện");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingField("");
    }
  };

  const detectDuration = (url) =>
    new Promise((resolve) => {
      const audio = new Audio(resolveAssetUrl(url));
      audio.addEventListener("loadedmetadata", () => {
        resolve(Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0);
      });
      audio.addEventListener("error", () => resolve(0));
    });

  const handleVoiceFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Tệp ghi âm tối đa 10MB");
      return;
    }
    setUploadingField("voice");
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const url = await uploadBase64(dataUrl, "voice");
      const dur = await detectDuration(url);
      setForm((p) => ({
        ...p,
        voiceIntroUrl: url,
        voiceIntroDuration: dur,
        voiceIntroTitle: p.voiceIntroTitle || file.name.replace(/\.[^.]+$/, ""),
      }));
      toast.success("Đã tải lên đoạn ghi âm giới thiệu");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingField("");
    }
  };

  const handleToggleRecord = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        setUploadingField("voice");
        try {
          const dataUrl = await readFileAsDataUrl(blob);
          const url = await uploadBase64(dataUrl, "voice-rec");
          const dur = await detectDuration(url);
          setForm((p) => ({
            ...p,
            voiceIntroUrl: url,
            voiceIntroDuration: dur,
            voiceIntroTitle: p.voiceIntroTitle || "Ghi âm giới thiệu trực tiếp",
          }));
          toast.success("Đã lưu đoạn ghi âm mới");
        } catch (err) {
          toast.error(err.message);
        } finally {
          setUploadingField("");
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      toast.error("Không thể truy cập micro trên trình duyệt này");
    }
  };

  const handleCertFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Tệp chứng chỉ tối đa 5MB");
      return;
    }
    setUploadingField("cert");
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const url = await uploadBase64(dataUrl, "cert");
      setNewCert((p) => ({ ...p, fileUrl: url }));
      toast.success("Đã tải lên tệp chứng chỉ");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingField("");
    }
  };

  const handleAddCert = () => {
    if (!newCert.title.trim()) {
      toast.error("Vui lòng nhập tên bằng cấp / chứng chỉ");
      return;
    }
    setForm((p) => ({
      ...p,
      certificates: [...p.certificates, { ...newCert, title: newCert.title.trim() }],
    }));
    setNewCert({ title: "", issuer: "", year: "", fileUrl: "" });
  };

  const handleAddSlot = () => {
    if (
      form.availability.some(
        (s) => s.date === newSlot.date && s.fromPeriod <= newSlot.toPeriod && s.toPeriod >= newSlot.fromPeriod
      )
    ) {
      return toast.error("Trùng lịch gia sư");
    }
    setForm((prev) => ({
      ...prev,
      availability: [
        ...prev.availability,
        {
          ...newSlot,
          dayOfWeek: dateLabel(newSlot.date),
          startTime: periods[newSlot.fromPeriod - 1].start,
          endTime: periods[newSlot.toPeriod - 1].end,
        },
      ],
    }));
    setNewSlot((prev) => ({ ...prev, note: "", room: "" }));
  };

  const handleRemoveSlot = (index) => {
    setForm((prev) => ({
      ...prev,
      availability: prev.availability.filter((_, idx) => idx !== index),
    }));
  };

  const buildPayload = () => ({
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
    voiceIntroUrl: form.voiceIntroUrl.trim(),
    voiceIntroDuration: Number(form.voiceIntroDuration || 0),
    voiceIntroTitle: form.voiceIntroTitle.trim(),
    voiceRegion: form.voiceRegion,
    facebookUrl: form.facebookUrl.trim(),
    facebookPublic: Boolean(form.facebookPublic),
    isAcceptingStudents: Boolean(form.isAcceptingStudents),
    daysOff: form.daysOff,
    certificates: form.certificates,
    experienceProof: form.experienceProof.trim(),
    bio: form.bio.trim(),
    availability: form.availability,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Họ tên không được để trống");
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest("/api/v1/teacher/profile", {
        method: "PUT",
        body: JSON.stringify(buildPayload()),
      });
      if (res.success && res.data) {
        toast.success(res.message || "Cập nhật hồ sơ thành công");
        setMeta((m) => ({
          ...m,
          approvalStatus: res.data.approvalStatus || m.approvalStatus,
        }));
        dispatch(
          setUser({
            id: res.data._id,
            name: res.data.name,
            email: res.data.email,
            avatar: res.data.avatar,
            role: "teacher",
            approvalStatus: res.data.approvalStatus,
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

  const handleSubmitForAdminReview = async () => {
    setSubmittingReview(true);
    try {
      const saveRes = await apiRequest("/api/v1/teacher/profile", {
        method: "PUT",
        body: JSON.stringify(buildPayload()),
      });
      if (!saveRes.success) {
        toast.error(saveRes.message || "Vui lòng kiểm tra lại thông tin hồ sơ trước khi gửi duyệt");
        return;
      }
      const res = await apiRequest("/api/v1/teacher/submit-review", { method: "POST" });
      if (res.success) {
        toast.success(res.message || "Đã gửi hồ sơ chờ Admin xét duyệt");
        setMeta((m) => ({ ...m, approvalStatus: res.data?.approvalStatus || "pending_review" }));
      } else {
        toast.error(res.message || "Chưa đủ điều kiện gửi xét duyệt");
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <Layout title="Hồ sơ, Giọng nói & Lịch rảnh Gia sư">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          <div className="panel-card d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
              <div className="d-flex align-items-center gap-2 mb-1">
                <span className="fw-bold">Trạng thái xét duyệt hồ sơ:</span>
                <Tag color={mauTrangThaiDuyet(meta.approvalStatus)}>
                  {trangThaiDuyetTiengViet(meta.approvalStatus)}
                </Tag>
              </div>
              {meta.rejectionReason && (
                <div className="small text-danger">Lý do từ chối: {meta.rejectionReason}</div>
              )}
              {meta.reviewNote && (
                <div className="small text-warning-emphasis">Ghi chú từ Admin: {meta.reviewNote}</div>
              )}
              {meta.approvalStatus !== "approved" && (
                <div className="small text-muted">
                  Bạn cần hoàn thiện chuyên môn, bằng cấp/chứng chỉ và bấm gửi hồ sơ để Admin phê duyệt trước khi nhận đặt lịch.
                </div>
              )}
            </div>
            <div className="d-flex flex-wrap gap-2">
              <Link to="/teacher/onboarding" className="btn btn-outline-primary btn-sm">
                <i className="ri-guide-line me-1" /> Quy trình 6 bước
              </Link>
              {meta.approvalStatus !== "approved" && (
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  onClick={handleSubmitForAdminReview}
                  disabled={submittingReview}
                >
                  <i className="ri-send-plane-line me-1" />
                  {submittingReview ? "Đang gửi..." : "Gửi hồ sơ chờ Admin xét duyệt"}
                </button>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="row g-3">
            <div className="col-12 col-lg-7 d-flex flex-column gap-3">
              <div className="panel-card">
                <h5 className="fw-bold mb-3">1. Thông tin cá nhân & Chuyên môn</h5>
                <div className="row g-3">
                  <div className="col-12 d-flex align-items-center gap-3">
                    {form.avatar ? (
                      <img
                        src={resolveAssetUrl(form.avatar)}
                        alt={form.name}
                        className="rounded-circle object-fit-cover border"
                        style={{ width: 64, height: 64 }}
                      />
                    ) : (
                      <div
                        className="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center fw-bold"
                        style={{ width: 64, height: 64, fontSize: 22 }}
                      >
                        {(form.name || "G").charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="flex-grow-1">
                      <label className="form-label fw-medium mb-1">Ảnh đại diện (tải từ máy hoặc nhập URL)</label>
                      <div className="d-flex flex-wrap gap-2">
                        <label className="btn btn-sm btn-outline-primary mb-0">
                          {uploadingField === "avatar" ? "Đang tải..." : "Chọn ảnh"}
                          <input type="file" accept="image/*" hidden onChange={handleAvatarUpload} />
                        </label>
                        <input
                          type="text"
                          className="form-control form-control-sm flex-grow-1"
                          placeholder="Hoặc dán URL ảnh đại diện..."
                          value={form.avatar}
                          onChange={(e) => setForm((p) => ({ ...p, avatar: e.target.value }))}
                        />
                      </div>
                    </div>
                  </div>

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
                    <label className="form-label fw-medium">Trình độ / Học vị *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Ví dụ: Thạc sĩ Khoa học máy tính"
                      value={form.degree}
                      onChange={(e) => setForm((p) => ({ ...p, degree: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-medium">Chuyên môn chính *</label>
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
                    <label className="form-label fw-medium">Các môn học phụ trách (cách nhau bởi dấu phẩy) *</label>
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
                      placeholder="Ví dụ: 5 năm giảng dạy đại học"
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
                      placeholder="Ví dụ: 200000"
                      value={form.hourlyRate}
                      onChange={(e) => setForm((p) => ({ ...p, hourlyRate: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-8">
                    <label className="form-label fw-medium">Link Facebook cá nhân (tùy chọn)</label>
                    <input
                      type="url"
                      className="form-control"
                      placeholder="https://www.facebook.com/ten_cua_ban"
                      value={form.facebookUrl}
                      onChange={(e) => setForm((p) => ({ ...p, facebookUrl: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-4 d-flex align-items-end">
                    <div className="form-check mb-2">
                      <input
                        id="fb-public-check"
                        type="checkbox"
                        className="form-check-input"
                        checked={form.facebookPublic}
                        onChange={(e) => setForm((p) => ({ ...p, facebookPublic: e.target.checked }))}
                      />
                      <label className="form-check-label small" htmlFor="fb-public-check">
                        Hiển thị Facebook cho học viên
                      </label>
                    </div>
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

              <div className="panel-card">
                <h5 className="fw-bold mb-3">2. Ghi âm giới thiệu giọng nói (Voice Intro)</h5>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-medium">Vùng giọng nói</label>
                    <select
                      className="form-select"
                      value={form.voiceRegion}
                      onChange={(e) => setForm((p) => ({ ...p, voiceRegion: e.target.value }))}
                    >
                      <option value="">-- Chọn vùng giọng --</option>
                      <option value="bac">Giọng Bắc</option>
                      <option value="trung">Giọng Trung</option>
                      <option value="nam">Giọng Nam</option>
                      <option value="khac">Giọng khác</option>
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-medium">Tiêu đề đoạn giới thiệu</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Ví dụ: Chào các bạn, mình là giảng viên..."
                      value={form.voiceIntroTitle}
                      onChange={(e) => setForm((p) => ({ ...p, voiceIntroTitle: e.target.value }))}
                    />
                  </div>
                  <div className="col-12 d-flex flex-wrap gap-2 align-items-center">
                    <label className="btn btn-outline-primary btn-sm mb-0">
                      <i className="ri-upload-cloud-line me-1" />
                      {uploadingField === "voice" ? "Đang tải..." : "Tải file MP3/WAV/M4A"}
                      <input type="file" accept="audio/*" hidden onChange={handleVoiceFileUpload} />
                    </label>
                    <button
                      type="button"
                      className={`btn btn-sm ${recording ? "btn-danger" : "btn-outline-dark"}`}
                      onClick={handleToggleRecord}
                    >
                      <i className={recording ? "ri-stop-circle-line me-1" : "ri-mic-line me-1"} />
                      {recording ? "Dừng ghi âm" : "Ghi âm trực tiếp"}
                    </button>
                    {form.voiceIntroUrl && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() =>
                          setForm((p) => ({ ...p, voiceIntroUrl: "", voiceIntroDuration: 0 }))
                        }
                      >
                        <i className="ri-delete-bin-line me-1" /> Xóa đoạn ghi âm
                      </button>
                    )}
                  </div>
                  {form.voiceIntroUrl && (
                    <div className="col-12 bg-light rounded p-3">
                      <div className="d-flex justify-content-between small mb-2">
                        <strong>{form.voiceIntroTitle || "Đoạn giới thiệu giọng nói"}</strong>
                        <span className="text-muted">Thời lượng: {form.voiceIntroDuration || 0} giây</span>
                      </div>
                      <audio controls className="w-100" src={resolveAssetUrl(form.voiceIntroUrl)} />
                    </div>
                  )}
                </div>
              </div>

              <div className="panel-card">
                <h5 className="fw-bold mb-3">3. Bằng cấp, Chứng chỉ & Minh chứng kinh nghiệm</h5>
                <div className="row g-2 mb-3">
                  <div className="col-md-5">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Tên bằng cấp / chứng chỉ *"
                      value={newCert.title}
                      onChange={(e) => setNewCert((p) => ({ ...p, title: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-4">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Đơn vị cấp"
                      value={newCert.issuer}
                      onChange={(e) => setNewCert((p) => ({ ...p, issuer: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-3">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Năm cấp"
                      value={newCert.year}
                      onChange={(e) => setNewCert((p) => ({ ...p, year: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-8 d-flex gap-2 align-items-center">
                    <label className="btn btn-sm btn-outline-secondary mb-0">
                      {uploadingField === "cert" ? "Đang tải..." : "Đính kèm ảnh/PDF"}
                      <input type="file" accept="image/*,.pdf" hidden onChange={handleCertFileUpload} />
                    </label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Hoặc link tệp minh chứng"
                      value={newCert.fileUrl}
                      onChange={(e) => setNewCert((p) => ({ ...p, fileUrl: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-4">
                    <button type="button" className="btn btn-sm btn-primary w-100" onClick={handleAddCert}>
                      + Thêm chứng chỉ
                    </button>
                  </div>
                </div>

                {form.certificates.length > 0 && (
                  <div className="list-group mb-3">
                    {form.certificates.map((cert, idx) => (
                      <div key={idx} className="list-group-item d-flex justify-content-between align-items-center">
                        <div className="small">
                          <strong>{cert.title}</strong>
                          {cert.issuer ? ` — ${cert.issuer}` : ""}
                          {cert.year ? ` (${cert.year})` : ""}
                          {cert.fileUrl && (
                            <div>
                              <a href={resolveAssetUrl(cert.fileUrl)} target="_blank" rel="noreferrer">
                                Xem tài liệu đính kèm
                              </a>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              certificates: p.certificates.filter((_, i) => i !== idx),
                            }))
                          }
                        >
                          <i className="ri-delete-bin-line" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <label className="form-label fw-medium small">Mô tả / Link minh chứng kinh nghiệm giảng dạy</label>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="Link CV, hợp đồng giảng dạy, portfolio dự án đã hướng dẫn..."
                  value={form.experienceProof}
                  onChange={(e) => setForm((p) => ({ ...p, experienceProof: e.target.value }))}
                />
              </div>
            </div>

            <div className="col-12 col-lg-5">
              <div className="panel-card h-100 d-flex flex-column justify-content-between">
                <div>
                  <h5 className="fw-bold mb-3">4. Trạng thái nhận học viên & Lịch rảnh</h5>

                  <div className="form-check form-switch mb-3">
                    <input
                      id="accepting-switch"
                      type="checkbox"
                      className="form-check-input"
                      checked={form.isAcceptingStudents}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, isAcceptingStudents: e.target.checked }))
                      }
                    />
                    <label className="form-check-label fw-medium" htmlFor="accepting-switch">
                      Đang mở nhận học viên mới
                    </label>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-medium small">Ngày nghỉ (không nhận lịch)</label>
                    <div className="d-flex gap-2 mb-2">
                      <input
                        type="date"
                        className="form-control form-control-sm"
                        min={today()}
                        value={newDayOff}
                        onChange={(e) => setNewDayOff(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => {
                          if (newDayOff && !form.daysOff.includes(newDayOff)) {
                            setForm((p) => ({ ...p, daysOff: [...p.daysOff, newDayOff] }));
                            setNewDayOff("");
                          }
                        }}
                      >
                        Thêm
                      </button>
                    </div>
                    <div className="d-flex flex-wrap gap-1">
                      {form.daysOff.map((d) => (
                        <Tag
                          key={d}
                          closable
                          onClose={() =>
                            setForm((p) => ({ ...p, daysOff: p.daysOff.filter((x) => x !== d) }))
                          }
                        >
                          {d}
                        </Tag>
                      ))}
                    </div>
                  </div>

                  <hr />
                  <h6 className="fw-bold mb-2">Quản lý lịch rảnh theo tiết</h6>
                  <div className="row g-2 mb-3">
                    <div className="col-12">
                      <label className="small">Ngày đăng ký lịch</label>
                      <input
                        type="date"
                        className="form-control"
                        min={today()}
                        value={newSlot.date}
                        onChange={(e) => changeSlot({ date: e.target.value })}
                      />
                      <div className="text-primary small mt-1">{dateLabel(newSlot.date)}</div>
                    </div>
                    <div className="col-6">
                      <label className="small">Từ tiết</label>
                      <select
                        className="form-select"
                        value={newSlot.fromPeriod}
                        onChange={(e) => {
                          const n = +e.target.value;
                          changeSlot({ fromPeriod: n, toPeriod: n });
                        }}
                      >
                        {periods.map((p) => (
                          <option key={p.id} value={p.id}>
                            Tiết {p.id} ({p.start})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="small">Đến tiết</label>
                      <select
                        className="form-select"
                        value={newSlot.toPeriod}
                        onChange={(e) => changeSlot({ toPeriod: +e.target.value })}
                      >
                        {periods
                          .filter(
                            (p) =>
                              p.id >= newSlot.fromPeriod &&
                              Math.floor((p.id - 1) / 5) === Math.floor((newSlot.fromPeriod - 1) / 5)
                          )
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              Tiết {p.id} ({p.end})
                            </option>
                          ))}
                      </select>
                    </div>
                    <div className="col-12 bg-light rounded p-2 small">
                      {periods[newSlot.fromPeriod - 1].start} – {periods[newSlot.toPeriod - 1].end} ·{" "}
                      {(newSlot.toPeriod - newSlot.fromPeriod + 1) * 50} phút học
                    </div>
                    <div className="col-12">
                      <input
                        className="form-control"
                        placeholder="Ghi chú (không bắt buộc)"
                        value={newSlot.note}
                        onChange={(e) => setNewSlot((p) => ({ ...p, note: e.target.value }))}
                      />
                    </div>
                    <div className="col-12">
                      <button type="button" className="btn btn-outline-primary w-100" onClick={handleAddSlot}>
                        + Thêm lịch rảnh
                      </button>
                      <small className="text-muted">Nhấn Lưu hồ sơ để lưu thay đổi.</small>
                    </div>
                  </div>

                  <h6 className="fw-semibold mb-2">Danh sách khung giờ ({form.availability.length})</h6>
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
                            <div className="fw-semibold small">
                              {slot.date ? dateLabel(slot.date) : slot.dayOfWeek}: {slot.startTime} -{" "}
                              {slot.endTime}{" "}
                              {slot.fromPeriod && ` · Tiết ${slot.fromPeriod}–${slot.toPeriod}`}
                            </div>
                            {slot.note && <small className="text-muted">{slot.note}</small>}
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

                <button type="submit" disabled={saving} className="btn btn-primary btn-lg w-100 mt-3">
                  {saving ? "Đang lưu thay đổi..." : "Lưu hồ sơ & lịch rảnh"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}

export default TeacherProfile;
