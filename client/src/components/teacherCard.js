import React from "react";
import { Tag } from "antd";
import { useNavigate } from "react-router-dom";
import { hinhThucDayTiengViet } from "../utils/vi";

const TeacherCard = ({ teacher }) => {
  const navigate = useNavigate();
  const {
    id,
    name,
    avatar,
    speciality,
    degree,
    experience,
    hourlyRate,
    ratingAverage,
    ratingCount,
    teachingMode,
    tags = [],
    subjects = [],
    matchScore,
  } = teacher;

  const displayTags = tags.length > 0 ? tags : subjects;

  function handleViewAndBook() {
    navigate(`/teacher/book-appointment/${id}`);
  }

  return (
    <div className="tutor-card">
      <div>
        <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
          <div className="d-flex align-items-center gap-3">
            <img
              src={avatar || "/assets/teacherDP.png"}
              alt={name}
              style={{
                width: "58px",
                height: "58px",
                borderRadius: "50%",
                objectFit: "cover",
                border: "2px solid #dbeafe",
              }}
            />
            <div>
              <h6 className="fw-bold mb-0 text-dark">{name}</h6>
              <div className="small text-muted">
                {speciality || "Gia sư tư vấn học tập"}
              </div>
              {degree && (
                <span className="badge bg-light text-dark border mt-1">
                  {degree}
                </span>
              )}
            </div>
          </div>

          {typeof matchScore === "number" && (
            <span className="match-pill flex-shrink-0">
              <i className="ri-sparkling-line" />
              {matchScore}%
            </span>
          )}
        </div>

        <div className="d-flex flex-column gap-1 small text-secondary mb-3">
          <div>
            <i className="ri-star-fill text-warning me-1" />
            <strong className="text-dark">
              {ratingAverage ? Number(ratingAverage).toFixed(1) : "Chưa có"}
            </strong>{" "}
            <span>({ratingCount || 0} đánh giá)</span>
          </div>
          <div>
            <i className="ri-briefcase-4-line text-primary me-1" />
            Kinh nghiệm: {experience || "Đang cập nhật"}
          </div>
          <div>
            <i className="ri-computer-line text-primary me-1" />
            {hinhThucDayTiengViet(teachingMode)}
          </div>
          <div>
            <i className="ri-money-dollar-circle-line text-success me-1" />
            Học phí:{" "}
            <strong className="text-dark">
              {hourlyRate > 0
                ? `${Number(hourlyRate).toLocaleString("vi-VN")} đ/tiết`
                : "Thỏa thuận"}
            </strong>
          </div>
        </div>

        {displayTags.length > 0 && (
          <div className="d-flex flex-wrap gap-1 mb-3">
            {displayTags.slice(0, 4).map((tag) => (
              <Tag color="blue" key={tag}>
                {tag}
              </Tag>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        className="btn btn-primary w-100 fw-semibold"
        onClick={handleViewAndBook}
      >
        Xem hồ sơ & Đặt lịch
      </button>
    </div>
  );
};

export default TeacherCard;
