import React, { useEffect, useState } from "react";
import { Modal, Pagination, Tag } from "antd";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import Layout from "../components/Layout";
import TeacherCard from "../components/teacherCard";
import { apiRequest } from "../utils/api";
import { giongNoiTiengViet, hinhThucDayTiengViet } from "../utils/vi";

function BookAppointment() {
  const [teachersList, setTeachersList] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0 });
  const [tags, setTags] = useState([]);
  const [studentTags, setStudentTags] = useState([]);
  const [favoriteTeachers, setFavoriteTeachers] = useState([]);
  const [searchHistory, setSearchHistory] = useState([]);
  const [filterOptions, setFilterOptions] = useState({ degrees: [], subjects: [] });

  const [selectedTag, setSelectedTag] = useState("");
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [degree, setDegree] = useState("");
  const [teachingMode, setTeachingMode] = useState("");
  const [voiceRegion, setVoiceRegion] = useState("");
  const [maxFee, setMaxFee] = useState("");
  const [strictSchedule, setStrictSchedule] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState("match");
  const [isLoading, setIsLoading] = useState(true);

  const [compareIds, setCompareIds] = useState([]);
  const [compareModal, setCompareModal] = useState({ open: false, items: [] });

  const navigate = useNavigate();

  const getTeachersList = async (page = 1, overrides = {}) => {
    setIsLoading(true);
    try {
      const nextTag = overrides.tag !== undefined ? overrides.tag : selectedTag;
      const nextSearch = overrides.search !== undefined ? overrides.search : search;
      const nextSubject = overrides.subject !== undefined ? overrides.subject : subject;
      const nextDegree = overrides.degree !== undefined ? overrides.degree : degree;
      const nextMode = overrides.teachingMode !== undefined ? overrides.teachingMode : teachingMode;
      const nextVoice = overrides.voiceRegion !== undefined ? overrides.voiceRegion : voiceRegion;
      const nextMaxFee = overrides.maxFee !== undefined ? overrides.maxFee : maxFee;
      const nextSort = overrides.sort !== undefined ? overrides.sort : sortBy;

      const params = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
        sort: nextSort,
      });
      if (nextTag) params.set("tag", nextTag);
      if (nextSearch.trim()) params.set("search", nextSearch.trim());
      if (nextSubject) params.set("subject", nextSubject);
      if (nextDegree) params.set("degree", nextDegree);
      if (nextMode) params.set("teachingMode", nextMode);
      if (nextVoice) params.set("voiceRegion", nextVoice);
      if (nextMaxFee) params.set("maxFee", nextMaxFee);
      if (strictSchedule) params.set("strictSchedule", "true");

      const res = await apiRequest(`/api/v1/user/book-appointment?${params.toString()}`);
      if (res.success) {
        setTeachersList(res.data || []);
        setPagination(res.pagination || { page, limit: 8, total: (res.data || []).length });
        setStudentTags(res.studentTags || []);
        if (res.favoriteTeachers) setFavoriteTeachers(res.favoriteTeachers);
        if (res.filterOptions) setFilterOptions(res.filterOptions);
      } else {
        toast.error(res.message || "Không thể tải danh sách gia sư");
        if (res.status === 401 || res.status === 403) navigate("/home");
      }
    } catch (error) {
      toast.error("Lỗi khi tìm kiếm gia sư");
    } finally {
      setIsLoading(false);
    }
  };

  const loadMeta = async () => {
    const [tagRes, histRes] = await Promise.all([
      apiRequest("/api/v1/user/tags"),
      apiRequest("/api/v1/user/student/search-history"),
    ]);
    if (tagRes.success && Array.isArray(tagRes.data)) setTags(tagRes.data);
    if (histRes.success && Array.isArray(histRes.data)) setSearchHistory(histRes.data);
  };

  useEffect(() => {
    loadMeta();
    getTeachersList(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    getTeachersList(1);
    loadMeta();
  };

  const handleToggleFavorite = async (teacherId) => {
    const res = await apiRequest(`/api/v1/user/student/favorites/${teacherId}`, {
      method: "POST",
    });
    if (res.success) {
      setFavoriteTeachers(res.data || []);
      toast.success(res.message);
    }
  };

  const handleToggleCompare = (teacherId) => {
    setCompareIds((prev) => {
      if (prev.includes(teacherId)) return prev.filter((x) => x !== teacherId);
      if (prev.length >= 3) {
        toast.error("Chỉ so sánh tối đa 3 gia sư cùng lúc");
        return prev;
      }
      return [...prev, teacherId];
    });
  };

  const handleOpenCompare = async () => {
    if (compareIds.length < 2) {
      toast.error("Chọn ít nhất 2 gia sư để so sánh");
      return;
    }
    const res = await apiRequest(`/api/v1/user/student/compare?ids=${compareIds.join(",")}`);
    if (res.success) {
      setCompareModal({ open: true, items: res.data || [] });
    }
  };

  const displayedTeachers = onlyFavorites
    ? teachersList.filter((t) => favoriteTeachers.includes(String(t.id)))
    : teachersList;

  return (
    <Layout title="Tìm kiếm & Gợi ý Gia sư theo Tag">
      <div className="d-flex flex-column gap-4">
        <div className="panel-card">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div>
              <h5 className="fw-bold mb-0">Bộ lọc thông minh & Đối chiếu Tag</h5>
              <small className="text-muted">
                Chỉ hiển thị các gia sư đã được Quản trị viên kiểm duyệt hồ sơ.
              </small>
            </div>
            <div className="d-flex gap-2">
              {compareIds.length >= 2 && (
                <button type="button" className="btn btn-sm btn-success" onClick={handleOpenCompare}>
                  So sánh ({compareIds.length}) gia sư
                </button>
              )}
              <Link to="/survey" className="btn btn-sm btn-outline-primary">
                Khảo sát nhu cầu ({studentTags.length} Tag)
              </Link>
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="row g-2 mb-3">
            <div className="col-md-4">
              <input
                type="text"
                className="form-control"
                placeholder="Tìm tên gia sư, chuyên môn, môn học..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="col-6 col-md-2">
              <select
                className="form-select"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              >
                <option value="">Tất cả môn học</option>
                {(filterOptions.subjects || []).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-6 col-md-2">
              <select
                className="form-select"
                value={teachingMode}
                onChange={(e) => setTeachingMode(e.target.value)}
              >
                <option value="">Tất cả hình thức</option>
                <option value="online">Online</option>
                <option value="offline">Offline</option>
                <option value="both">Cả hai</option>
              </select>
            </div>
            <div className="col-6 col-md-2">
              <select
                className="form-select"
                value={voiceRegion}
                onChange={(e) => setVoiceRegion(e.target.value)}
              >
                <option value="">Tất cả giọng nói</option>
                <option value="bac">Giọng Bắc</option>
                <option value="trung">Giọng Trung</option>
                <option value="nam">Giọng Nam</option>
                <option value="khac">Giọng khác</option>
              </select>
            </div>
            <div className="col-6 col-md-2">
              <select
                className="form-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="match">Độ phù hợp cao nhất</option>
                <option value="rating">Đánh giá cao nhất</option>
                <option value="fee_asc">Học phí thấp đến cao</option>
              </select>
            </div>
            <div className="col-12 d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2">
              <div className="d-flex flex-wrap gap-3 small">
                <label className="form-check mb-0">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={strictSchedule}
                    onChange={(e) => setStrictSchedule(e.target.checked)}
                  />
                  <span className="ms-1">Chỉ gia sư có lịch rảnh</span>
                </label>
                <label className="form-check mb-0">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={onlyFavorites}
                    onChange={(e) => setOnlyFavorites(e.target.checked)}
                  />
                  <span className="ms-1">Chỉ gia sư yêu thích ({favoriteTeachers.length})</span>
                </label>
              </div>
              <div className="d-flex gap-2">
                <button type="submit" className="btn btn-primary btn-sm px-4">
                  Áp dụng lọc
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => {
                    setSelectedTag("");
                    setSearch("");
                    setSubject("");
                    setDegree("");
                    setTeachingMode("");
                    setVoiceRegion("");
                    setMaxFee("");
                    setOnlyFavorites(false);
                    getTeachersList(1, {
                      tag: "",
                      search: "",
                      subject: "",
                      degree: "",
                      teachingMode: "",
                      voiceRegion: "",
                      maxFee: "",
                    });
                  }}
                >
                  Đặt lại
                </button>
              </div>
            </div>
          </form>

          {tags.length > 0 && (
            <div className="d-flex flex-wrap gap-1 mb-2">
              {tags.map((t) => (
                <Tag
                  key={t._id}
                  color={selectedTag === t.name ? "blue" : "default"}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    const next = selectedTag === t.name ? "" : t.name;
                    setSelectedTag(next);
                    getTeachersList(1, { tag: next });
                  }}
                >
                  #{t.name}
                </Tag>
              ))}
            </div>
          )}

          {searchHistory.length > 0 && (
            <div className="small text-muted d-flex flex-wrap gap-2 align-items-center mt-2">
              <span>Tìm kiếm gần đây:</span>
              {searchHistory.slice(0, 5).map((h, i) => (
                <button
                  key={i}
                  type="button"
                  className="btn btn-sm btn-light border py-0"
                  onClick={() => {
                    const kw = h.keyword || "";
                    setSearch(kw);
                    getTeachersList(1, { search: kw });
                  }}
                >
                  {h.keyword || h.subject || h.tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : displayedTeachers.length === 0 ? (
          <div className="panel-card text-center py-5">
            <p className="h5 mb-2">Không tìm thấy gia sư phù hợp.</p>
            <p className="text-muted small mb-0">
              Hãy thử bỏ bớt bộ lọc hoặc cập nhật lại khảo sát nhu cầu học tập.
            </p>
          </div>
        ) : (
          <>
            <div className="row g-3">
              {displayedTeachers.map((teacher) => (
                <div className="col-12 col-md-6 col-xl-4" key={teacher.id}>
                  <TeacherCard
                    teacher={teacher}
                    isFavorite={favoriteTeachers.includes(String(teacher.id))}
                    onToggleFavorite={handleToggleFavorite}
                    isComparing={compareIds.includes(teacher.id)}
                    onToggleCompare={handleToggleCompare}
                  />
                </div>
              ))}
            </div>
            <div className="d-flex justify-content-end mt-3">
              <Pagination
                current={pagination.page}
                pageSize={pagination.limit}
                total={pagination.total}
                onChange={(page) => getTeachersList(page)}
                showSizeChanger={false}
              />
            </div>
          </>
        )}
      </div>

      <Modal
        title="So sánh các Gia sư đã chọn"
        open={compareModal.open}
        onCancel={() => setCompareModal({ open: false, items: [] })}
        footer={null}
        width={860}
      >
        <div className="table-responsive">
          <table className="table table-bordered small">
            <thead className="table-light">
              <tr>
                <th>Tiêu chí</th>
                {compareModal.items.map((t) => (
                  <th key={t.id}>{t.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Chuyên môn</td>
                {compareModal.items.map((t) => (
                  <td key={t.id}>{t.speciality}</td>
                ))}
              </tr>
              <tr>
                <td>Trình độ</td>
                {compareModal.items.map((t) => (
                  <td key={t.id}>{t.degree}</td>
                ))}
              </tr>
              <tr>
                <td>Độ phù hợp Tag</td>
                {compareModal.items.map((t) => (
                  <td key={t.id}>{t.matchScore}%</td>
                ))}
              </tr>
              <tr>
                <td>Đánh giá</td>
                {compareModal.items.map((t) => (
                  <td key={t.id}>⭐ {t.ratingAverage} ({t.ratingCount})</td>
                ))}
              </tr>
              <tr>
                <td>Giọng nói</td>
                {compareModal.items.map((t) => (
                  <td key={t.id}>{giongNoiTiengViet(t.voiceRegion)}</td>
                ))}
              </tr>
              <tr>
                <td>Hình thức dạy</td>
                {compareModal.items.map((t) => (
                  <td key={t.id}>{hinhThucDayTiengViet(t.teachingMode)}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Modal>
    </Layout>
  );
}

export default BookAppointment;
