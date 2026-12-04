import React, { useEffect, useState } from "react";
import { Modal, Rate, Tag } from "antd";
import dayjs from "dayjs";
import { useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import Layout from "../components/Layout";
import { apiRequest, resolveAssetUrl } from "../utils/api";
import { giongNoiTiengViet, hinhThucDayTiengViet, thongBaoTiengViet } from "../utils/vi";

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

  const [reportModal, setReportModal] = useState(false);
  const [reportForm, setReportForm] = useState({ reason: "", description: "" });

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

  const handleSendReport = async () => {
    if (!reportForm.reason.trim()) {
      toast.error("Vui lòng nhập lý do báo cáo");
      return;
    }
    const res = await apiRequest("/api/v1/user/student/reports", {
      method: "POST",
      body: JSON.stringify({
        targetType: "teacher",
        targetId: teacher.id,
        targetName: teacher.name,
        reason: reportForm.reason.trim(),
        description: reportForm.description.trim(),
      }),
    });
    if (res.success) {
      toast.success(res.message || "Đã gửi báo cáo");
      setReportModal(false);
    } else {
      toast.error(res.message);
    }
  };

  const vndFee =
    Number(teacher?.hourlyRate || 0) >= 10000
      ? Number(teacher.hourlyRate)
      : Number(teacher?.hourlyRate || 0) * 1000;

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
                  src={resolveAssetUrl(teacher.avatar) || "/assets/teacherDP.png"}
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
                  <div className="d-flex flex-wrap gap-2 mt-2">
                    <Link to={`/chat?role=teacher&id=${teacher.id}`} className="btn btn-sm btn-outline-primary">
                      <i className="ri-chat-3-line me-1" /> Nhắn tin trực tiếp
                    </Link>
                    {teacher.facebookPublic !== false && teacher.facebookUrl && (
                      <a
                        href={teacher.facebookUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-sm btn-outline-dark"
                      >
                        <i className="ri-facebook-circle-line me-1" /> Facebook cá nhân
                      </a>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => setReportModal(true)}
                    >
                      Báo cáo
                    </button>
                  </div>
                </div>
              </div>

              <div className="row g-2 small mb-3">
                <div className="col-md-6"><strong>Trình độ:</strong> {teacher.degree || "Chưa cập nhật"}</div>
                <div className="col-md-6"><strong>Kinh nghiệm:</strong> {teacher.experience || "Chưa cập nhật"}</div>
                <div className="col-md-6"><strong>Hình thức:</strong> {hinhThucDayTiengViet(teacher.teachingMode)}</div>
                <div className="col-md-6">
                  <strong>Học phí:</strong>{" "}
                  {vndFee > 0 ? `${vndFee.toLocaleString("vi-VN")} VNĐ/tiết` : "Thỏa thuận"}
                </div>
                <div className="col-12">
                  <strong>Môn giảng dạy:</strong> {(teacher.subjects || []).join(", ") || "Chưa cập nhật"}
                </div>
                <div className="col-12">
                  <strong>Giới thiệu:</strong> {teacher.bio || "Chưa cập nhật"}
                </div>
              </div>

              {teacher.voiceIntroUrl && (
                <div className="p-3 rounded bg-light border mb-3">
                  <div className="d-flex justify-content-between small mb-2">
                    <strong>
                      <i className="ri-volume-up-line me-1 text-primary" />
                      Nghe thử giọng giảng dạy ({giongNoiTiengViet(teacher.voiceRegion)})
                    </strong>
                    <span className="text-muted">{teacher.voiceIntroDuration || 0} giây</span>
                  </div>
                  <audio controls className="w-100" src={resolveAssetUrl(teacher.voiceIntroUrl)} />
                </div>
              )}

              {(teacher.certificates || []).length > 0 && (
                <div className="mb-3">
                  <h6 className="fw-bold mb-2">Bằng cấp & Chứng chỉ</h6>
                  <div className="list-group small">
                    {teacher.certificates.map((cert, idx) => (
                      <div key={idx} className="list-group-item d-flex justify-content-between align-items-center">
                        <div>
                          <strong>{cert.title}</strong> {cert.issuer ? `— ${cert.issuer}` : ""}
                          {cert.certCode && <Tag className="ms-2" color="blue">{cert.certCode}</Tag>}
                          {cert.blockchainTxHash && (
                            <div className="text-muted">Tx: <code>{cert.blockchainTxHash.slice(0, 16)}...</code></div>
                          )}
                        </div>
                        <Tag color={cert.verificationStatus === "verified" ? "green" : "default"}>
                          {cert.verificationStatus === "verified" ? (cert.blockchainTxHash ? "Đã ghi Blockchain" : "Admin đã xác minh") : "Đã tải lên"}
                        </Tag>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <h5 className="fw-bold mb-3 mt-4">
                Đánh giá từ học viên ({(teacher.reviews || []).length})
              </h5>
              {(teacher.reviews || []).length === 0 ? (
                <p className="text-muted mb-0">Chưa có đánh giá nào từ học viên.</p>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {teacher.reviews.map((rev) => (
                    <div key={rev._id} className="p-3 rounded border bg-light">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <div className="fw-semibold">{rev.studentID?.name || "Học viên"}</div>
                        <small className="text-muted">{dayjs(rev.createdAt).format("DD/MM/YYYY")}</small>
                      </div>
                      <Rate disabled value={rev.rating} style={{ fontSize: 14 }} />
                      {rev.criteria && (
                        <div className="d-flex flex-wrap gap-2 mt-1 small text-muted">
                          <span>Giảng dạy: {rev.criteria.teachingQuality}/5</span>
                          <span>Truyền đạt: {rev.criteria.communication}/5</span>
                          <span>Thái độ: {rev.criteria.attitude}/5</span>
                          <span>Hỗ trợ: {rev.criteria.supportLevel}/5</span>
                          <span>Hiệu quả: {rev.criteria.effectiveness}/5</span>
                        </div>
                      )}
                      {rev.comment && <p className="small text-secondary mb-0 mt-2">{rev.comment}</p>}
                      {rev.teacherReply && (
                        <div className="bg-white rounded border p-2 mt-2 small">
                          <strong>Phản hồi của gia sư:</strong> {rev.teacherReply}
                        </div>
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
                Chọn môn học, ngày học, giờ bắt đầu – kết thúc và hình thức học với {teacher.name}.
              </p>

              {(teacher.availability || []).length > 0 && (
                <div className="p-3 rounded bg-primary-subtle border mb-3">
                  <div className="small fw-semibold text-primary-emphasis mb-1">
                    Lịch rảnh của gia sư:
                  </div>
                  <div className="d-flex flex-wrap gap-1">
                    {teacher.availability.slice(0, 8).map((slot, i) => (
                      <span key={i} className="badge bg-white text-dark border">
                        {slot.date ? dayjs(slot.date).format("DD/MM") : slot.dayOfWeek} • {slot.startTime} - {slot.endTime}
                      </span>
                    ))}
                  </div>
                </div>
              )}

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
                      Khung giờ này đã có người đặt.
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
                    <option value="online">Trực tuyến (Online)</option>
                    <option value="offline">Trực tiếp (Offline)</option>
                  </select>
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">Ghi chú cho gia sư</label>
                  <textarea
                    className="form-control"
                    rows={2}
                    placeholder="Nội dung bạn muốn tập trung..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting || invalidTimeRange || isConflict}
                  className="btn btn-primary btn-lg w-100"
                >
                  {isSubmitting ? "Đang gửi..." : "Gửi yêu cầu đặt lịch"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      <Modal
        title="Báo cáo vi phạm"
        open={reportModal}
        onCancel={() => setReportModal(false)}
        onOk={handleSendReport}
        okText="Gửi báo cáo"
        cancelText="Hủy"
      >
        <div className="d-flex flex-column gap-2">
          <input
            className="form-control"
            placeholder="Lý do báo cáo *"
            value={reportForm.reason}
            onChange={(e) => setReportForm((p) => ({ ...p, reason: e.target.value }))}
          />
          <textarea
            className="form-control"
            rows={3}
            placeholder="Mô tả chi tiết..."
            value={reportForm.description}
            onChange={(e) => setReportForm((p) => ({ ...p, description: e.target.value }))}
          />
        </div>
      </Modal>
    </Layout>
  );
};

export default BookingPage;
