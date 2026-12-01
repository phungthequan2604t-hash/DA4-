import React, { useEffect, useState } from "react";
import { Modal, Tag } from "antd";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import { useSelector } from "react-redux";
import Layout from "../components/Layout";
import DualPaymentModal from "../components/DualPaymentModal";
import { apiRequest } from "../utils/api";

function ExamRetakePage() {
  const { user } = useSelector((state) => state.user);
  const role = user?.role || "student";
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [createModal, setCreateModal] = useState(false);
  const [examForm, setExamForm] = useState({
    courseID: "",
    title: "",
    description: "",
    durationMinutes: 30,
    passingScore: 60,
    questions: [
      {
        type: "mcq",
        questionText: "",
        options: ["", "", "", ""],
        correctOptionIndex: 0,
        essayKeywords: "",
        points: 10,
      },
    ],
  });

  const [activeExam, setActiveExam] = useState(null);
  const [payRetakeTarget, setPayRetakeTarget] = useState(null);
  const [answers, setAnswers] = useState({});
  const [timeLeftSec, setTimeLeftSec] = useState(0);
  const [submittingExam, setSubmittingExam] = useState(false);

  const [retakeModal, setRetakeModal] = useState({
    open: false,
    submission: null,
    teachers: [],
    newTeacherID: "",
    note: "",
    submitting: false,
  });

  const loadData = async () => {
    setLoading(true);
    const res = await apiRequest("/api/v1/exams/mine");
    if (res.success && res.data) {
      setData(res.data);
      const courses = res.data.courses || res.data.enrolledCourses || [];
      if (courses.length > 0 && !examForm.courseID) {
        setExamForm((p) => ({ ...p, courseID: courses[0]._id }));
      }
    } else {
      toast.error(res.message || "Không thể tải dữ liệu bài thi");
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeExam || timeLeftSec <= 0) return;
    const timer = setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeExam, timeLeftSec]);

  const handleAddQuestion = (type) => {
    setExamForm((prev) => ({
      ...prev,
      questions: [
        ...prev.questions,
        {
          type,
          questionText: "",
          options: type === "mcq" ? ["", "", "", ""] : [],
          correctOptionIndex: 0,
          essayKeywords: "",
          points: 10,
        },
      ],
    }));
  };

  const handleCreateExam = async () => {
    const res = await apiRequest("/api/v1/exams", {
      method: "POST",
      body: JSON.stringify(examForm),
    });
    if (res.success) {
      toast.success(res.message);
      setCreateModal(false);
      loadData();
    } else {
      toast.error(res.message || "Không thể tạo bài thi");
    }
  };

  const handleStartExam = (exam) => {
    setActiveExam(exam);
    setAnswers({});
    setTimeLeftSec((exam.durationMinutes || 30) * 60);
  };

  const handleSubmitExam = async () => {
    if (!activeExam) return;
    setSubmittingExam(true);
    try {
      const payloadAnswers = (activeExam.questions || []).map((q, idx) => ({
        questionIndex: idx,
        selectedOption: answers[idx]?.selectedOption,
        essayAnswer: answers[idx]?.essayAnswer || "",
      }));
      const res = await apiRequest(`/api/v1/exams/${activeExam._id}/submit`, {
        method: "POST",
        body: JSON.stringify({ answers: payloadAnswers }),
      });
      if (res.success) {
        toast.success(res.message);
        setActiveExam(null);
        loadData();
      } else {
        toast.error(res.message || "Không thể nộp bài thi");
      }
    } finally {
      setSubmittingExam(false);
    }
  };

  const openRetakeModal = async (submission) => {
    const tRes = await apiRequest("/api/v1/user/book-appointment");
    const approvedTeachers = tRes.success ? tRes.data || [] : [];
    setRetakeModal({
      open: true,
      submission,
      teachers: approvedTeachers,
      newTeacherID:
        approvedTeachers[0]?.id ||
        submission.teacherID?._id ||
        submission.teacherID ||
        "",
      note: "",
      submitting: false,
    });
  };

  const handleRegisterRetake = async () => {
    if (!retakeModal.submission) return;
    setRetakeModal((p) => ({ ...p, submitting: true }));
    try {
      const res = await apiRequest("/api/v1/exams/retakes", {
        method: "POST",
        body: JSON.stringify({
          examSubmissionID: retakeModal.submission._id,
          newTeacherID: retakeModal.newTeacherID,
          note: retakeModal.note,
        }),
      });
      if (res.success) {
        toast.success(res.message);
        setRetakeModal({
          open: false,
          submission: null,
          teachers: [],
          newTeacherID: "",
          note: "",
          submitting: false,
        });
        loadData();
      } else {
        toast.error(res.message || "Không thể đăng ký học lại");
        setRetakeModal((p) => ({ ...p, submitting: false }));
      }
    } catch (_) {
      setRetakeModal((p) => ({ ...p, submitting: false }));
    }
  };

  const handlePayRetake = async (retake) => {
    if (Number(retake.finalFee || 0) === 0) {
      const res = await apiRequest(`/api/v1/exams/retakes/${retake._id}/pay`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      if (res.success) {
        toast.success(res.message);
        loadData();
      } else {
        toast.error(res.message);
      }
      return;
    }
    setPayRetakeTarget(retake);
  };

  const courses = data?.courses || data?.enrolledCourses || [];
  const exams = data?.exams || [];
  const submissions = data?.submissions || [];
  const retakes = data?.retakes || [];

  return (
    <Layout title="Thi cuối khóa & Chính sách Học lại">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
        </div>
      ) : activeExam ? (
        <div className="panel-card">
          <div className="d-flex flex-wrap justify-content-between align-items-center pb-3 mb-3 border-bottom">
            <div>
              <h4 className="fw-bold mb-1">{activeExam.title}</h4>
              <small className="text-muted">
                Điểm đạt tối thiểu: {activeExam.passingScore}/100
              </small>
            </div>
            <div className="d-flex align-items-center gap-3">
              <span className="badge bg-danger fs-6">
                Thời gian còn:{" "}
                {String(Math.floor(timeLeftSec / 60)).padStart(2, "0")}:
                {String(timeLeftSec % 60).padStart(2, "0")}
              </span>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setActiveExam(null)}
              >
                Thoát
              </button>
            </div>
          </div>

          <div className="d-flex flex-column gap-4">
            {(activeExam.questions || []).map((q, idx) => (
              <div key={idx} className="p-3 rounded border bg-light">
                <div className="fw-semibold mb-2">
                  Câu {idx + 1} ({q.points} điểm): {q.questionText}
                </div>
                {q.type === "mcq" ? (
                  <div className="d-flex flex-column gap-2">
                    {(q.options || []).map((opt, optIdx) => (
                      <label
                        key={optIdx}
                        className="form-check p-2 px-4 bg-white rounded border"
                        style={{ cursor: "pointer" }}
                      >
                        <input
                          type="radio"
                          name={`q-${idx}`}
                          className="form-check-input"
                          checked={answers[idx]?.selectedOption === optIdx}
                          onChange={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [idx]: { ...prev[idx], selectedOption: optIdx },
                            }))
                          }
                        />
                        <span className="ms-2">{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <textarea
                    className="form-control"
                    rows={3}
                    placeholder="Nhập câu trả lời tự luận của bạn..."
                    value={answers[idx]?.essayAnswer || ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [idx]: { ...prev[idx], essayAnswer: e.target.value },
                      }))
                    }
                  />
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 d-flex justify-content-end">
            <button
              type="button"
              disabled={submittingExam}
              className="btn btn-primary btn-lg px-5"
              onClick={handleSubmitExam}
            >
              {submittingExam ? "Đang chấm điểm..." : "Nộp bài thi"}
            </button>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-4">
          <div className="panel-card">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h5 className="fw-bold mb-0">Danh sách bài thi cuối khóa</h5>
                <small className="text-muted">
                  Chấm điểm tự động — Sinh viên không đạt được học lại 15 ngày giảm 50% học phí
                </small>
              </div>
              {(role === "teacher" || role === "admin") && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setCreateModal(true)}
                >
                  <i className="ri-add-line me-1" />
                  Tạo bài thi cuối khóa
                </button>
              )}
            </div>

            {exams.length === 0 ? (
              <p className="text-muted mb-0">
                {role === "student"
                  ? "Hiện chưa có bài thi nào trong các khóa học bạn đã đăng ký."
                  : "Chưa có bài thi cuối khóa nào được tạo."}
              </p>
            ) : (
              <div className="row g-3">
                {exams.map((ex) => (
                  <div className="col-12 col-md-6 col-lg-4" key={ex._id}>
                    <div className="p-3 rounded-3 border h-100 d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                          <h6 className="fw-bold mb-0">{ex.title}</h6>
                          <Tag color="blue">{ex.durationMinutes} phút</Tag>
                        </div>
                        <div className="small text-muted mb-2">
                          Khóa học: {ex.courseID?.title || "—"}
                        </div>
                        <div className="small text-secondary mb-3">
                          {(ex.questions || []).length} câu hỏi • Điểm đạt tối thiểu:{" "}
                          <strong>{ex.passingScore}/100</strong>
                        </div>
                      </div>
                      {role === "student" && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm w-100"
                          onClick={() => handleStartExam(ex)}
                        >
                          Làm bài thi ngay
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="panel-card">
            <h5 className="fw-bold mb-3">Kết quả thi cuối khóa ({submissions.length})</h5>
            {submissions.length === 0 ? (
              <p className="text-muted mb-0">Chưa có bài thi nào được nộp.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Bài thi / Khóa học</th>
                      {role !== "student" && <th>Sinh viên</th>}
                      <th>Điểm số</th>
                      <th>Kết quả</th>
                      <th>Ngày nộp</th>
                      {role === "student" && <th className="text-end">Chính sách học lại</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {submissions.map((sub) => (
                      <tr key={sub._id}>
                        <td>
                          <div className="fw-semibold">{sub.examID?.title || "Bài thi"}</div>
                          <small className="text-muted">{sub.courseID?.title}</small>
                        </td>
                        {role !== "student" && (
                          <td>
                            <div>{sub.studentID?.name}</div>
                            <small className="text-muted">{sub.studentID?.email}</small>
                          </td>
                        )}
                        <td className="fw-bold">{sub.score}/100</td>
                        <td>
                          {sub.passed ? (
                            <Tag color="green">Đạt</Tag>
                          ) : (
                            <Tag color="red">Không đạt</Tag>
                          )}
                        </td>
                        <td>{dayjs(sub.submittedAt).format("DD/MM/YYYY HH:mm")}</td>
                        {role === "student" && (
                          <td className="text-end">
                            {sub.passed ? (
                              <span className="text-success small">Đã hoàn thành</span>
                            ) : sub.retakeUsed ? (
                              <Tag color="purple">Đã đăng ký học lại</Tag>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-sm btn-warning fw-semibold"
                                onClick={() => openRetakeModal(sub)}
                              >
                                Đăng ký học lại (-50%)
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="panel-card">
            <h5 className="fw-bold mb-3">
              Danh sách Học lại 15 ngày – Giảm 50% học phí ({retakes.length})
            </h5>
            {retakes.length === 0 ? (
              <p className="text-muted mb-0">Chưa có hồ sơ đăng ký học lại nào.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Khóa học gốc</th>
                      {role !== "student" && <th>Sinh viên</th>}
                      <th>Gia sư cũ → Mới</th>
                      <th>Thời hạn 15 ngày</th>
                      <th>Học phí (Giảm 50%)</th>
                      <th>Thanh toán</th>
                    </tr>
                  </thead>
                  <tbody>
                    {retakes.map((rt) => (
                      <tr key={rt._id}>
                        <td className="fw-semibold">{rt.originalCourseID?.title}</td>
                        {role !== "student" && <td>{rt.studentID?.name}</td>}
                        <td>
                          {rt.originalTeacherID?.name} →{" "}
                          <strong className="text-primary">{rt.newTeacherID?.name}</strong>
                        </td>
                        <td>
                          {dayjs(rt.retakeStartDate).format("DD/MM")} -{" "}
                          {dayjs(rt.retakeEndDate).format("DD/MM/YYYY")} (
                          {rt.retakeDurationDays} ngày)
                        </td>
                        <td>
                          <div className="text-decoration-line-through text-muted small">
                            {Number(rt.originalFee || 0).toLocaleString("vi-VN")} VNĐ
                          </div>
                          <strong className="text-success">
                            {Number(rt.finalFee || 0).toLocaleString("vi-VN")} VNĐ
                          </strong>
                        </td>
                        <td>
                          {rt.paymentStatus === "paid" || rt.paymentStatus === "waived" ? (
                            <Tag color="green">Đã thanh toán</Tag>
                          ) : role === "student" ? (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => handlePayRetake(rt)}
                            >
                              Thanh toán {Number(rt.finalFee || 0).toLocaleString("vi-VN")} VNĐ
                            </button>
                          ) : (
                            <Tag color="gold">Chờ thanh toán</Tag>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        title="Tạo bài thi cuối khóa"
        open={createModal}
        onCancel={() => setCreateModal(false)}
        onOk={handleCreateExam}
        okText="Xuất bản bài thi"
        cancelText="Hủy"
        width={760}
      >
        <div className="row g-2 mb-3">
          <div className="col-md-6">
            <label className="form-label small fw-semibold">Khóa học *</label>
            <select
              className="form-select"
              value={examForm.courseID}
              onChange={(e) => setExamForm((p) => ({ ...p, courseID: e.target.value }))}
            >
              <option value="">-- Chọn khóa học --</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold">Tiêu đề bài thi *</label>
            <input
              type="text"
              className="form-control"
              placeholder="Ví dụ: Kiểm tra cuối khóa ReactJS"
              value={examForm.title}
              onChange={(e) => setExamForm((p) => ({ ...p, title: e.target.value }))}
            />
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold">Thời gian làm bài (phút)</label>
            <input
              type="number"
              className="form-control"
              value={examForm.durationMinutes}
              onChange={(e) =>
                setExamForm((p) => ({ ...p, durationMinutes: Number(e.target.value) }))
              }
            />
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold">Điểm đạt tối thiểu (/100)</label>
            <input
              type="number"
              className="form-control"
              value={examForm.passingScore}
              onChange={(e) =>
                setExamForm((p) => ({ ...p, passingScore: Number(e.target.value) }))
              }
            />
          </div>
        </div>

        <div className="d-flex justify-content-between align-items-center mb-2">
          <strong className="small">Danh sách câu hỏi ({examForm.questions.length})</strong>
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() => handleAddQuestion("mcq")}
            >
              + Trắc nghiệm
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => handleAddQuestion("essay")}
            >
              + Tự luận
            </button>
          </div>
        </div>

        <div className="d-flex flex-column gap-3" style={{ maxHeight: "360px", overflowY: "auto" }}>
          {examForm.questions.map((q, qIdx) => (
            <div key={qIdx} className="p-3 border rounded bg-light">
              <div className="d-flex justify-content-between mb-2">
                <span className="fw-semibold small">
                  Câu {qIdx + 1} ({q.type === "mcq" ? "Trắc nghiệm" : "Tự luận"})
                </span>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  style={{ width: "90px" }}
                  value={q.points}
                  onChange={(e) => {
                    const next = [...examForm.questions];
                    next[qIdx].points = Number(e.target.value || 10);
                    setExamForm((p) => ({ ...p, questions: next }));
                  }}
                />
              </div>
              <input
                type="text"
                className="form-control form-control-sm mb-2"
                placeholder="Nhập nội dung câu hỏi..."
                value={q.questionText}
                onChange={(e) => {
                  const next = [...examForm.questions];
                  next[qIdx].questionText = e.target.value;
                  setExamForm((p) => ({ ...p, questions: next }));
                }}
              />
              {q.type === "mcq" ? (
                <div className="row g-1">
                  {q.options.map((opt, oIdx) => (
                    <div className="col-6 d-flex align-items-center gap-1" key={oIdx}>
                      <input
                        type="radio"
                        name={`correct-${qIdx}`}
                        checked={q.correctOptionIndex === oIdx}
                        onChange={() => {
                          const next = [...examForm.questions];
                          next[qIdx].correctOptionIndex = oIdx;
                          setExamForm((p) => ({ ...p, questions: next }));
                        }}
                      />
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder={`Đáp án ${oIdx + 1}`}
                        value={opt}
                        onChange={(e) => {
                          const next = [...examForm.questions];
                          next[qIdx].options[oIdx] = e.target.value;
                          setExamForm((p) => ({ ...p, questions: next }));
                        }}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Từ khóa chấm tự động (cách nhau dấu phẩy)..."
                  value={q.essayKeywords}
                  onChange={(e) => {
                    const next = [...examForm.questions];
                    next[qIdx].essayKeywords = e.target.value;
                    setExamForm((p) => ({ ...p, questions: next }));
                  }}
                />
              )}
            </div>
          ))}
        </div>
      </Modal>

      <Modal
        title="Đăng ký Học lại 15 ngày – Giảm 50% học phí"
        open={retakeModal.open}
        onCancel={() =>
          setRetakeModal({
            open: false,
            submission: null,
            teachers: [],
            newTeacherID: "",
            note: "",
            submitting: false,
          })
        }
        onOk={handleRegisterRetake}
        okText="Xác nhận đăng ký học lại"
        cancelText="Hủy"
        confirmLoading={retakeModal.submitting}
      >
        {retakeModal.submission && (
          <div className="d-flex flex-column gap-3">
            <div className="p-3 rounded bg-light border small">
              <div>
                <strong>Khóa học:</strong> {retakeModal.submission.courseID?.title}
              </div>
              <div>
                <strong>Học phí gốc:</strong>{" "}
                {Number(retakeModal.submission.courseID?.fee || 0).toLocaleString("vi-VN")}{" "}
                VNĐ
              </div>
              <div className="text-success fw-bold">
                Học phí học lại (giảm 50%):{" "}
                {Math.round(
                  Number(retakeModal.submission.courseID?.fee || 0) * 0.5
                ).toLocaleString("vi-VN")}{" "}
                VNĐ • Thời gian: 15 ngày
              </div>
            </div>

            <div>
              <label className="form-label fw-semibold small">
                Chọn Gia sư hướng dẫn học lại (có thể chọn gia sư khác)
              </label>
              <select
                className="form-select"
                value={retakeModal.newTeacherID}
                onChange={(e) =>
                  setRetakeModal((p) => ({ ...p, newTeacherID: e.target.value }))
                }
              >
                {retakeModal.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.speciality || "Gia sư"})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label fw-semibold small">Ghi chú mục tiêu học lại</label>
              <textarea
                className="form-control"
                rows={2}
                value={retakeModal.note}
                onChange={(e) => setRetakeModal((p) => ({ ...p, note: e.target.value }))}
              />
            </div>
          </div>
        )}
      </Modal>

      <DualPaymentModal
        open={Boolean(payRetakeTarget)}
        onClose={() => setPayRetakeTarget(null)}
        targetType="retake"
        targetId={payRetakeTarget?._id}
        title={`Học lại 15 ngày (-50%): ${payRetakeTarget?.originalCourseID?.title || ""}`}
        amountVnd={Number(payRetakeTarget?.finalFee || 0)}
        onSuccess={() => {
          setPayRetakeTarget(null);
          loadData();
        }}
      />
    </Layout>
  );
}

export default ExamRetakePage;
