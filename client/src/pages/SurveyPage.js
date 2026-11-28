import React, { useEffect, useState } from "react";
import { Tag } from "antd";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";
import Layout from "../components/Layout";
import { apiRequest } from "../utils/api";
import { setUser } from "../redux/userSlice";
import { hinhThucDayTiengViet } from "../utils/vi";

const LEVEL_OPTIONS = [
  "THPT / Luyện thi đại học",
  "Đại học năm 1 - 2",
  "Đại học năm 3 - 4",
  "Cao học / Nghiên cứu",
  "Người đi làm / Nâng cao kỹ năng",
];

const GOAL_OPTIONS = [
  "Củng cố kiến thức nền tảng",
  "Ôn thi cuối kỳ / Đạt điểm cao",
  "Hướng dẫn đồ án / Bài tập lớn",
  "Luyện chứng chỉ chuyên môn / Ngoại ngữ",
];

const DAY_OPTIONS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];

const TIME_SLOT_OPTIONS = [
  "Buổi sáng (08:00 - 11:30)",
  "Buổi chiều (13:30 - 17:00)",
  "Buổi tối (18:00 - 21:30)",
  "Linh hoạt cả ngày",
];

function SurveyPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [systemTags, setSystemTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [customSubject, setCustomSubject] = useState("");
  const [level, setLevel] = useState(LEVEL_OPTIONS[1]);
  const [goal, setGoal] = useState(GOAL_OPTIONS[0]);
  const [preferredDays, setPreferredDays] = useState(["Thứ 2", "Thứ 4", "Thứ 6"]);
  const [preferredTimeSlot, setPreferredTimeSlot] = useState(TIME_SLOT_OPTIONS[2]);
  const [teachingMode, setTeachingMode] = useState("both");
  const [maxFee, setMaxFee] = useState("");
  const [extraNotes, setExtraNotes] = useState("");

  const [analysisResult, setAnalysisResult] = useState(null);

  useEffect(() => {
    async function loadInit() {
      setLoading(true);
      try {
        const [tagsRes, profileRes] = await Promise.all([
          apiRequest("/api/v1/user/tags"),
          apiRequest("/api/v1/user/student/profile"),
        ]);

        if (tagsRes.success && Array.isArray(tagsRes.data)) {
          setSystemTags(tagsRes.data);
        }

        if (profileRes.success && profileRes.data?.surveyAnswers) {
          const sa = profileRes.data.surveyAnswers;
          setSelectedSubjects(Array.isArray(sa.subjects) ? sa.subjects : []);
          if (sa.level) setLevel(sa.level);
          if (sa.goal) setGoal(sa.goal);
          if (Array.isArray(sa.preferredDays)) setPreferredDays(sa.preferredDays);
          if (sa.preferredTimeSlot) setPreferredTimeSlot(sa.preferredTimeSlot);
          if (sa.teachingMode) setTeachingMode(sa.teachingMode);
          if (sa.maxFee) setMaxFee(String(sa.maxFee));
          if (sa.extraNotes) setExtraNotes(sa.extraNotes);
        }
      } finally {
        setLoading(false);
      }
    }
    loadInit();
  }, []);

  const toggleSubject = (name) => {
    setSelectedSubjects((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleAddCustomSubject = () => {
    const clean = customSubject.trim();
    if (!clean) return;
    if (!selectedSubjects.includes(clean)) {
      setSelectedSubjects((prev) => [...prev, clean]);
    }
    setCustomSubject("");
  };

  const toggleDay = (day) => {
    setPreferredDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedSubjects.length === 0) {
      toast.error("Vui lòng chọn hoặc nhập ít nhất 1 môn học cần học");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest("/api/v1/user/student/survey", {
        method: "POST",
        body: JSON.stringify({
          subjects: selectedSubjects,
          level,
          goal,
          preferredDays,
          preferredTimeSlot,
          teachingMode,
          maxFee: Number(maxFee || 0),
          extraNotes,
        }),
      });

      if (res.success && res.data) {
        setAnalysisResult(res.data);
        toast.success(res.message || "Đã phân tích nhu cầu và gợi ý gia sư phù hợp!");
        const profileRes = await apiRequest("/api/v1/user/get-user-info-by-id", {
          method: "POST",
        });
        if (profileRes.success && profileRes.data) {
          dispatch(setUser(profileRes.data));
        }
      } else {
        toast.error(res.message || "Không thể gửi khảo sát");
      }
    } catch (error) {
      toast.error("Lỗi khi phân tích khảo sát");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout title="Khảo sát Nhu cầu Học tập & Gợi ý Gia sư">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : (
        <div className="row g-4">
          <div className="col-12 col-lg-7">
            <form onSubmit={handleSubmit} className="panel-card">
              <h5 className="fw-bold mb-1">Bộ câu hỏi khảo sát nhu cầu học tập</h5>
              <p className="text-muted small mb-4">
                Câu trả lời của bạn sẽ được phân tích thành các Tag học viên để đối chiếu và
                chấm điểm phù hợp với từng gia sư.
              </p>

              <div className="mb-4">
                <label className="form-label fw-semibold">
                  1. Môn học / Kỹ năng bạn cần học *
                </label>
                <div className="d-flex flex-wrap gap-2 mb-2">
                  {systemTags.map((tag) => {
                    const active = selectedSubjects.includes(tag.name);
                    return (
                      <button
                        type="button"
                        key={tag._id}
                        onClick={() => toggleSubject(tag.name)}
                        className={`btn btn-sm ${
                          active ? "btn-primary" : "btn-outline-primary"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {tag.name}
                      </button>
                    );
                  })}
                </div>
                <div className="input-group input-group-sm mt-2">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Hoặc nhập thêm môn học khác (ví dụ: Java, Vật lý đại cương)..."
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={handleAddCustomSubject}
                  >
                    Thêm môn
                  </button>
                </div>
                {selectedSubjects.length > 0 && (
                  <div className="mt-2 d-flex flex-wrap gap-1">
                    {selectedSubjects.map((s) => (
                      <Tag
                        key={s}
                        color="blue"
                        closable
                        onClose={() => toggleSubject(s)}
                      >
                        {s}
                      </Tag>
                    ))}
                  </div>
                )}
              </div>

              <div className="row g-3 mb-4">
                <div className="col-md-6">
                  <label className="form-label fw-semibold">2. Trình độ / Lớp học</label>
                  <select
                    className="form-select"
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                  >
                    {LEVEL_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">3. Mục tiêu học tập</label>
                  <select
                    className="form-select"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                  >
                    {GOAL_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mb-4">
                <label className="form-label fw-semibold">4. Thời gian học mong muốn</label>
                <div className="d-flex flex-wrap gap-2 mb-2">
                  {DAY_OPTIONS.map((day) => {
                    const active = preferredDays.includes(day);
                    return (
                      <button
                        type="button"
                        key={day}
                        onClick={() => toggleDay(day)}
                        className={`btn btn-sm ${
                          active ? "btn-dark" : "btn-outline-secondary"
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
                <select
                  className="form-select mt-2"
                  value={preferredTimeSlot}
                  onChange={(e) => setPreferredTimeSlot(e.target.value)}
                >
                  {TIME_SLOT_OPTIONS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              <div className="row g-3 mb-4">
                <div className="col-md-6">
                  <label className="form-label fw-semibold">5. Hình thức học mong muốn</label>
                  <select
                    className="form-select"
                    value={teachingMode}
                    onChange={(e) => setTeachingMode(e.target.value)}
                  >
                    <option value="both">Linh hoạt (Online & Offline)</option>
                    <option value="online">Trực tuyến (Online)</option>
                    <option value="offline">Trực tiếp (Offline)</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-semibold">
                    Học phí tối đa mong muốn (VNĐ/buổi)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="50000"
                    className="form-control"
                    placeholder="Không giới hạn nếu để trống"
                    value={maxFee}
                    onChange={(e) => setMaxFee(e.target.value)}
                  />
                </div>
              </div>

              <div className="mb-4">
                <label className="form-label fw-semibold">Yêu cầu bổ sung (tùy chọn)</label>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="Ví dụ: Cần gia sư nhiệt tình, có bài tập thực hành mỗi tuần..."
                  value={extraNotes}
                  onChange={(e) => setExtraNotes(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary btn-lg w-100"
              >
                {submitting
                  ? "Đang phân tích và chấm điểm gia sư..."
                  : "Phân tích nhu cầu & Đề xuất gia sư"}
              </button>
            </form>
          </div>

          <div className="col-12 col-lg-5">
            <div className="panel-card h-100">
              <h5 className="fw-bold mb-2">Kết quả phân tích & Xếp hạng gia sư</h5>
              {!analysisResult ? (
                <div className="text-center py-5 text-muted">
                  <i className="ri-magic-line fs-1 d-block mb-2 text-primary" />
                  Hoàn thành khảo sát bên trái để hệ thống chuyển đổi thành Tag học viên và
                  đề xuất gia sư phù hợp nhất.
                </div>
              ) : (
                <div>
                  <div className="p-3 rounded bg-light border mb-3">
                    <div className="small fw-semibold mb-2">
                      Tag học viên được phân tích:
                    </div>
                    <div className="d-flex flex-wrap gap-1">
                      {(analysisResult.learningTags || []).map((t) => (
                        <Tag color="geekblue" key={t}>
                          #{t}
                        </Tag>
                      ))}
                    </div>
                  </div>

                  <div className="small fw-semibold mb-2">
                    Top gia sư phù hợp ({(analysisResult.recommendedTeachers || []).length}):
                  </div>
                  <div className="d-flex flex-column gap-2">
                    {(analysisResult.recommendedTeachers || []).slice(0, 5).map((tc) => (
                      <div key={tc.id} className="p-3 rounded border">
                        <div className="d-flex justify-content-between align-items-start">
                          <div>
                            <div className="fw-bold">{tc.name}</div>
                            <div className="small text-muted">
                              {tc.speciality || "Gia sư"} •{" "}
                              {hinhThucDayTiengViet(tc.teachingMode)}
                            </div>
                          </div>
                          <span className="match-pill">Phù hợp {tc.matchScore}%</span>
                        </div>
                        {(tc.matchReasons || []).length > 0 && (
                          <div className="small text-success mt-1">
                            {tc.matchReasons.join(" • ")}
                          </div>
                        )}
                        <div className="mt-2 d-flex justify-content-between align-items-center">
                          <small className="text-muted">
                            {tc.hourlyRate > 0
                              ? `${Number(tc.hourlyRate).toLocaleString("vi-VN")} đ/buổi`
                              : "Thỏa thuận"}
                          </small>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => navigate(`/teacher/book-appointment/${tc.id}`)}
                          >
                            Xem & Đặt lịch
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

export default SurveyPage;

