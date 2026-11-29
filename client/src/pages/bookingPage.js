import React, { useEffect, useState } from "react";
import { Rate, Tag } from "antd";
import dayjs from "dayjs";
import { useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import Layout from "../components/Layout";
import { apiRequest } from "../utils/api";
import { hinhThucDayTiengViet, thongBaoTiengViet } from "../utils/vi";

function toMinutes(hhmm) {
  const [h, m] = String(hhmm || "").split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

const BookingPage = () => {
  const params = useParams();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.user);

  const [teacher, setTeacher] = useState(null);
  const [loadingPage, setLoadingPage] = useState(true);
  const [date, setDate] = useState(dayjs().add(1, "day").format("YYYY-MM-DD"));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:50");
  const [subject, setSubject] = useState("");
  const [teachingMode, setTeachingMode] = useState("online");
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    async function fetchData() {
      setLoadingPage(true);
      try {
        const res = await apiRequest(`/api/v1/user/teachers/${params.teacherID}`);
        if (res.success && res.data) {
          setTeacher(res.data);
          if (res.data.teachingMode && res.data.teachingMode !== "both") {
            setTeachingMode(res.data.teachingMode);
          }
          if (Array.isArray(res.data.subjects) && res.data.subjects.length > 0) {
            setSubject(res.data.subjects[0]);
          }
        } else {
          toast.error(res.message || "Không thể tải hồ sơ gia sư");
        }
      } catch (error) {
        toast.error("Lỗi khi tải thông tin gia sư");
      } finally {
        setLoadingPage(false);
      }
    }
    fetchData();
  }, [params.teacherID]);

  const bookedIntervals = teacher?.bookedIntervals || [];
  const startMin = toMinutes(startTime);
  const endMin = toMinutes(endTime);
  const invalidTimeRange = startMin === null || endMin === null || endMin <= startMin;

  const isConflict =
    !invalidTimeRange &&
    Boolean(date) &&
    bookedIntervals.some((slot) => {
      if (slot.date !== date) return false;
      const sStart = toMinutes(slot.startTime);
      const sEnd = toMinutes(slot.endTime) ?? (sStart !== null ? sStart + 60 : null);
      if (sStart === null || sEnd === null) return false;
      return startMin < sEnd && endMin > sStart;
    });

  const handleSubmitBooking = async (event) => {
    event.preventDefault();
    if (!date || !startTime || !endTime) {
      toast.error("Vui lòng chọn ngày học, giờ bắt đầu và giờ kết thúc.");
      return;
    }
    if (invalidTimeRange) {
      toast.error("Giờ kết thúc phải lớn hơn giờ bắt đầu.");
      return;
    }
    if (isConflict) {
      toast.error("Khung giờ này gia sư đã bận. Vui lòng chọn khung giờ khác.");
      return;
    }

    if (!window.confirm(`Thanh toán ${Number(teacher.hourlyRate||0)*Math.round((endMin-startMin+10)/60)} Cá để đặt lịch?`)) return;
    setIsSubmitting(true);
    try {
      const responseData = await apiRequest("/api/v1/user/teacher/book-appointment", {
        method: "POST",
        body: JSON.stringify({
          studentID: user?.id,
          teacherID: teacher?.id,
          date,
          startTime,
          endTime,
          scheduleDateTime: `${date}T${startTime}`,
          subject: subject.trim(),
          teachingMode,
          note: note.trim(),
        }),
      });

      if (responseData.success) {
        toast.success(thongBaoTiengViet(responseData.message));
        navigate("/user-appointments");
      } else {
        toast.error(thongBaoTiengViet(responseData.message));
      }
    } catch (error) {
      toast.error("Lỗi máy chủ. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Layout title="Hồ sơ Gia sư & Đặt lịch học">
      {loadingPage ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : !teacher ? (
        <div className="panel-card text-center py-5">
          <p className="h5 mb-3">Không tìm thấy thông tin gia sư.</p>
          <Link to="/book-appointment" className="btn btn-primary">
            Quay lại danh sách gia sư
          </Link>
        </div>
      ) : (
        <div className="row g-4">
          <div className="col-12 col-lg-7">
            <div className="panel-card mb-4">
              <div className="d-flex flex-wrap align-items-center gap-3 pb-3 mb-3 border-bottom">
                <img
                  src={teacher.avatar || "/assets/teacherDP.png"}
                  alt={teacher.name}
                  style={{
                    width: 84,
                    height: 84,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "3px solid #dbeafe",
                  }}
                />
                <div className="flex-grow-1">
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <h2 className="h4 fw-bold text-dark mb-0">{teacher.name}</h2>
                    {typeof teacher.matchScore === "number" && (
                      <span className="match-pill">
                        <i className="ri-sparkling-line" />
                        Phù hợp {teacher.matchScore}%
                      </span>
                    )}
                  </div>
                  <div className="text-primary fw-medium mt-1">
                    {teacher.speciality || "Gia sư tư vấn học tập"}
                  </div>
                  <div className="small text-muted mt-1">
                    <i className="ri-star-fill text-warning me-1" />
                    <strong>
                      {teacher.ratingAverage
                        ? Number(teacher.ratingAverage).toFixed(1)
                        : "Chưa có"}
                    </strong>{" "}
                    ({teacher.ratingCount || 0} đánh giá) •{" "}
                    {teacher.hourlyRate > 0
                      ? `${Number(teacher.hourlyRate).toLocaleString("vi-VN")} Cá/tiết`
                      : "Học phí: Thỏa thuận"}
                  </div>
                </div>
              </div>

              {(teacher.matchReasons || []).length > 0 && (
                <div className="p-2 px-3 rounded bg-primary-subtle border border-primary-subtle mb-3 small text-primary-emphasis">
                  <strong>Lý do phù hợp với bạn:</strong>{" "}
                  {teacher.matchReasons.join(" • ")}
                </div>
              )}

              <div className="row g-3 small mb-3">
                <div className="col-sm-6">
                  <strong>Trình độ:</strong> {teacher.degree || "Chưa cập nhật"}
                </div>
                <div className="col-sm-6">
                  <strong>Kinh nghiệm:</strong> {teacher.experience || "Chưa cập nhật"}
                </div>
                <div className="col-sm-6">
                  <strong>Hình thức giảng dạy:</strong>{" "}
                  {hinhThucDayTiengViet(teacher.teachingMode)}
                </div>
                <div className="col-sm-6">
                  <strong>Email liên hệ:</strong> {teacher.email}
                </div>
                <div className="col-12">
                  <strong>Môn học giảng dạy:</strong>{" "}
                  {(teacher.subjects || []).length > 0
                    ? teacher.subjects.join(", ")
                    : "Chưa cập nhật"}
                </div>
                <div className="col-12">
                  <strong>Tag chuyên môn:</strong>{" "}
                  {(teacher.tags || []).length > 0 ? (
                    <span className="d-inline-flex flex-wrap gap-1 ms-1">
                      {teacher.tags.map((t) => (
                        <Tag
                          key={t}
                          color={(teacher.matchedTags || []).includes(t) ? "green" : "blue"}
                        >
                          {t}
                        </Tag>
                      ))}
                    </span>
                  ) : (
                    "Chưa gắn Tag"
                  )}
                </div>
                {teacher.bio && (
                  <div className="col-12">
                    <strong>Giới thiệu:</strong>
                    <p className="text-secondary mb-0 mt-1">{teacher.bio}</p>
                  </div>
                )}
              </div>

              <div className="pt-3 border-top">
                <h6 className="fw-bold mb-2">Lịch dạy & Thời gian rảnh của gia sư</h6>
                {(teacher.availability || []).length === 0 ? (
                  <p className="text-muted small mb-0">
                    Gia sư nhận lịch linh hoạt theo khung giờ bạn chọn.
                  </p>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {teacher.availability.map((slot, idx) => (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => {
                          if(slot.date) setDate(slot.date);
                          setStartTime(slot.startTime);
                          setEndTime(slot.endTime);
                        }}
                        className="btn btn-sm btn-light border text-start"
                        title="Bấm để chọn khung giờ này"
                      >
                        <strong>{slot.dayOfWeek}{slot.date?` (${slot.date.split("-").reverse().join("/")})`:""}:</strong> {slot.startTime} - {slot.endTime} {slot.fromPeriod?` · Tiết ${slot.fromPeriod}–${slot.toPeriod}`:""}
                        {slot.note ? ` (${slot.note})` : ""}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="panel-card">
              <h5 className="fw-bold mb-3">
                Đánh giá từ học viên ({(teacher.reviews || []).length})
              </h5>
              {(teacher.reviews || []).length === 0 ? (
                <p className="text-muted mb-0">Chưa có đánh giá nào từ học viên.</p>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {teacher.reviews.map((rev) => (
                    <div key={rev._id} className="p-3 rounded border bg-light">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <div className="fw-semibold">
                          {rev.studentID?.name || "Học viên"}
                        </div>
                        <small className="text-muted">
                          {dayjs(rev.createdAt).format("DD/MM/YYYY")}
                        </small>
                      </div>
                      <Rate disabled value={rev.rating} style={{ fontSize: 14 }} />
                      {rev.comment && (
                        <p className="small text-secondary mb-0 mt-2">{rev.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="col-12 col-lg-5">
            <div className="panel-card sticky-top" style={{ top: "86px" }}>
              <h5 className="fw-bold mb-1">Gửi yêu cầu đặt lịch học</h5>
              <p className="text-muted small mb-3">
                Chọn môn học, ngày học, giờ bắt đầu – kết thúc và hình thức học với{" "}
                {teacher.name}.
              </p>

              {bookedIntervals.length > 0 && (
                <div className="p-3 rounded bg-warning-subtle border border-warning-subtle mb-3">
                  <div className="small fw-semibold text-warning-emphasis mb-1">
                    Các khung giờ gia sư đã bận ({bookedIntervals.length}):
                  </div>
                  <div className="d-flex flex-wrap gap-1">
                    {bookedIntervals.slice(0, 8).map((slot, i) => (
                      <span key={i} className="badge bg-white text-dark border">
                        {dayjs(slot.date).format("DD/MM")} • {slot.startTime}
                        {slot.endTime ? ` - ${slot.endTime}` : ""}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmitBooking}>
                <div className="mb-3">
                  <label className="form-label fw-semibold">Môn học cần học *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ví dụ: Lập trình Web / Giải tích..."
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    required
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">Ngày học *</label>
                  <input
                    type="date"
                    className="form-control"
                    min={dayjs().format("YYYY-MM-DD")}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>

                <div className="row g-2 mb-3">
                  <div className="col-6">
                    <label className="form-label fw-semibold">Giờ bắt đầu *</label>
                    <input
                      type="time"
                      className="form-control"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label fw-semibold">Giờ kết thúc *</label>
                    <input
                      type="time"
                      className="form-control"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      required
                    />
                  </div>
                  {invalidTimeRange && (
                    <div className="col-12 text-danger small fw-medium">
                      Giờ kết thúc phải lớn hơn giờ bắt đầu.
                    </div>
                  )}
                  {isConflict && (
                    <div className="col-12 text-danger small fw-medium">
                      Khung giờ này trùng với lịch bận của gia sư, vui lòng chọn giờ khác!
                    </div>
                  )}
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">Hình thức học</label>
                  <select
                    className="form-select"
                    value={teachingMode}
                    onChange={(e) => setTeachingMode(e.target.value)}
                  >
                    {(teacher.teachingMode === "both" ||
                      teacher.teachingMode === "online" ||
                      !teacher.teachingMode) && (
                      <option value="online">Trực tuyến (Online)</option>
                    )}
                    {(teacher.teachingMode === "both" ||
                      teacher.teachingMode === "offline" ||
                      !teacher.teachingMode) && (
                      <option value="offline">Trực tiếp (Offline)</option>
                    )}
                  </select>
                </div>

                <div className="mb-4">
                  <label className="form-label fw-semibold">Ghi chú yêu cầu</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    placeholder="Nội dung kiến thức bạn cần ôn tập hoặc mục tiêu buổi học..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-lg w-100 fw-semibold"
                  disabled={isSubmitting || isConflict || invalidTimeRange}
                >
                  {isSubmitting ? "Đang gửi yêu cầu..." : "Đặt lịch ngay"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default BookingPage;
