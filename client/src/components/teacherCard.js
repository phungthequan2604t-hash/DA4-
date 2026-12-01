import React, { useRef, useState } from "react";
import { Tag } from "antd";
import { useNavigate } from "react-router-dom";
import { resolveAssetUrl } from "../utils/api";
import { giongNoiTiengViet, hinhThucDayTiengViet } from "../utils/vi";

const TeacherCard = ({
  teacher,
  isFavorite = false,
  onToggleFavorite,
  isComparing = false,
  onToggleCompare,
}) => {
  const navigate = useNavigate();
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);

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
    voiceIntroUrl,
    voiceRegion,
    facebookUrl,
    facebookPublic,
    tags = [],
    subjects = [],
    matchScore,
  } = teacher;

  const displayTags = tags.length > 0 ? tags : subjects;
  const vndFee = Number(hourlyRate || 0) >= 10000 ? Number(hourlyRate) : Number(hourlyRate || 0) * 1000;

  function handleViewAndBook() {
    navigate(`/teacher/book-appointment/${id}`);
  }

  const toggleAudio = (e) => {
    e.stopPropagation();
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setPlaying(true);
    }
  };

  return (
    <div className="tutor-card d-flex flex-column justify-content-between">
      <div>
        <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
          <div className="d-flex align-items-center gap-3">
            <img
              src={resolveAssetUrl(avatar) || "/assets/teacherDP.png"}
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
              <div className="small text-muted">{speciality || "Gia sư tư vấn học tập"}</div>
              {degree && <span className="badge bg-light text-dark border mt-1">{degree}</span>}
            </div>
          </div>

          <div className="d-flex align-items-center gap-1 flex-shrink-0">
            {onToggleFavorite && (
              <button
                type="button"
                className={`btn btn-sm ${isFavorite ? "btn-danger" : "btn-outline-secondary"}`}
                onClick={() => onToggleFavorite(id)}
                title={isFavorite ? "Bỏ yêu thích" : "Lưu gia sư yêu thích"}
              >
                <i className={isFavorite ? "ri-heart-fill" : "ri-heart-line"} />
              </button>
            )}
            {typeof matchScore === "number" && (
              <span className="match-pill">
                <i className="ri-sparkling-line" />
                {matchScore}%
              </span>
            )}
          </div>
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
              {vndFee > 0 ? `${vndFee.toLocaleString("vi-VN")} VNĐ/tiết` : "Thỏa thuận"}
            </strong>
          </div>
          {(voiceIntroUrl || voiceRegion) && (
            <div className="d-flex align-items-center gap-2 mt-1">
              {voiceRegion && <Tag color="purple">{giongNoiTiengViet(voiceRegion)}</Tag>}
              {voiceIntroUrl && (
                <>
                  <audio
                    ref={audioRef}
                    src={resolveAssetUrl(voiceIntroUrl)}
                    onEnded={() => setPlaying(false)}
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary py-0 px-2"
                    onClick={toggleAudio}
                  >
                    <i className={playing ? "ri-pause-circle-line me-1" : "ri-play-circle-line me-1"} />
                    {playing ? "Tạm dừng" : "Nghe thử giọng"}
                  </button>
                </>
              )}
            </div>
          )}
          {facebookPublic !== false && facebookUrl && (
            <div>
              <a
                href={facebookUrl}
                target="_blank"
                rel="noreferrer"
                className="small text-decoration-none text-primary"
              >
                <i className="ri-facebook-circle-fill me-1" /> Facebook gia sư
              </a>
            </div>
          )}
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

      <div className="d-flex gap-2 align-items-center pt-2 border-top">
        <button type="button" className="btn btn-primary btn-sm flex-grow-1" onClick={handleViewAndBook}>
          Xem hồ sơ & Đặt lịch
        </button>
        {onToggleCompare && (
          <label className="small text-muted d-flex align-items-center gap-1 mb-0" style={{ cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={isComparing}
              onChange={() => onToggleCompare(id)}
            />
            So sánh
          </label>
        )}
      </div>
    </div>
  );
};

export default TeacherCard;
