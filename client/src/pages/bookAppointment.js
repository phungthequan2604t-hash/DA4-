import React, { useEffect, useState } from "react";
import { Pagination, Tag } from "antd";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import Layout from "../components/Layout";
import TeacherCard from "../components/teacherCard";
import { apiRequest } from "../utils/api";

function BookAppointment() {
  const [teachersList, setTeachersList] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0 });
  const [tags, setTags] = useState([]);
  const [studentTags, setStudentTags] = useState([]);
  const [filterOptions, setFilterOptions] = useState({ degrees: [], subjects: [] });

  const [selectedTag, setSelectedTag] = useState("");
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [degree, setDegree] = useState("");
  const [teachingMode, setTeachingMode] = useState("");
  const [maxFee, setMaxFee] = useState("");
  const [sortBy, setSortBy] = useState("match");
  const [isLoading, setIsLoading] = useState(true);

  const navigate = useNavigate();

  const getTeachersList = async (page = 1, overrides = {}) => {
    setIsLoading(true);
    try {
      const nextTag = overrides.tag !== undefined ? overrides.tag : selectedTag;
      const nextSearch = overrides.search !== undefined ? overrides.search : search;
      const nextSubject = overrides.subject !== undefined ? overrides.subject : subject;
      const nextDegree = overrides.degree !== undefined ? overrides.degree : degree;
      const nextMode = overrides.teachingMode !== undefined ? overrides.teachingMode : teachingMode;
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
      if (nextMaxFee) params.set("maxFee", nextMaxFee);

      const res = await apiRequest(`/api/v1/user/book-appointment?${params.toString()}`);
      if (res.success) {
        setTeachersList(res.data || []);
        setPagination(res.pagination || { page, limit: 8, total: (res.data || []).length });
        setStudentTags(res.studentTags || []);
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

  useEffect(() => {
    async function init() {
      const tagRes = await apiRequest("/api/v1/user/tags");
      if (tagRes.success && Array.isArray(tagRes.data)) {
        setTags(tagRes.data);
      }
      await getTeachersList(1);
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    getTeachersList(1);
  };

  const handleTagClick = (tagName) => {
    const nextTag = selectedTag === tagName ? "" : tagName;
    setSelectedTag(nextTag);
    getTeachersList(1, { tag: nextTag });
  };

  const handleReset = () => {
    setSelectedTag("");
    setSearch("");
    setSubject("");
    setDegree("");
    setTeachingMode("");
    setMaxFee("");
    setSortBy("match");
    getTeachersList(1, {
      tag: "",
      search: "",
      subject: "",
      degree: "",
      teachingMode: "",
      maxFee: "",
      sort: "match",
    });
  };

  return (
    <Layout title="Tìm Gia sư & Đặt lịch học">
      <div className="panel-card mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h5 className="fw-bold mb-0">Tìm kiếm & Lọc gia sư phù hợp</h5>
            <small className="text-muted">
              Sắp xếp theo điểm đối chiếu Tag nhu cầu học tập, đánh giá và học phí
            </small>
          </div>
          <Link to="/survey" className="btn btn-sm btn-outline-primary">
            <i className="ri-compass-3-line me-1" />
            Khảo sát nhu cầu học tập
          </Link>
        </div>

        {studentTags.length > 0 && (
          <div className="p-2 px-3 rounded bg-primary-subtle border border-primary-subtle mb-3 d-flex flex-wrap align-items-center gap-2">
            <span className="small fw-semibold text-primary-emphasis">
              Tag nhu cầu của bạn:
            </span>
            {studentTags.map((t) => (
              <Tag color="blue" key={t}>
                #{t}
              </Tag>
            ))}
          </div>
        )}

        <form onSubmit={handleSearchSubmit} className="row g-2 align-items-end mb-3">
          <div className="col-12 col-md-4">
            <label className="form-label small text-muted mb-1">Từ khóa tìm kiếm</label>
            <input
              type="text"
              className="form-control"
              placeholder="Tên gia sư, môn học, chuyên môn, trình độ..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Môn học</label>
            <select
              className="form-select"
              value={subject}
              onChange={(e) => {
                const v = e.target.value;
                setSubject(v);
                getTeachersList(1, { subject: v });
              }}
            >
              <option value="">Tất cả môn</option>
              {filterOptions.subjects.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Trình độ</label>
            <select
              className="form-select"
              value={degree}
              onChange={(e) => {
                const v = e.target.value;
                setDegree(v);
                getTeachersList(1, { degree: v });
              }}
            >
              <option value="">Tất cả trình độ</option>
              {filterOptions.degrees.map((deg) => (
                <option key={deg} value={deg}>
                  {deg}
                </option>
              ))}
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Hình thức học</label>
            <select
              className="form-select"
              value={teachingMode}
              onChange={(e) => {
                const v = e.target.value;
                setTeachingMode(v);
                getTeachersList(1, { teachingMode: v });
              }}
            >
              <option value="">Tất cả</option>
              <option value="online">Trực tuyến (Online)</option>
              <option value="offline">Trực tiếp (Offline)</option>
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Học phí tối đa</label>
            <select
              className="form-select"
              value={maxFee}
              onChange={(e) => {
                const v = e.target.value;
                setMaxFee(v);
                getTeachersList(1, { maxFee: v });
              }}
            >
              <option value="">Không giới hạn</option>
              <option value="150000">≤ 150.000đ</option>
              <option value="250000">≤ 250.000đ</option>
              <option value="400000">≤ 400.000đ</option>
              <option value="600000">≤ 600.000đ</option>
            </select>
          </div>

          <div className="col-6 col-md-3">
            <label className="form-label small text-muted mb-1">Sắp xếp theo</label>
            <select
              className="form-select"
              value={sortBy}
              onChange={(e) => {
                const v = e.target.value;
                setSortBy(v);
                getTeachersList(1, { sort: v });
              }}
            >
              <option value="match">Phù hợp nhất với bạn</option>
              <option value="rating">Đánh giá cao nhất</option>
              <option value="fee_asc">Học phí thấp đến cao</option>
              <option value="fee_desc">Học phí cao đến thấp</option>
            </select>
          </div>

          <div className="col-6 col-md-auto d-flex gap-2">
            <button type="submit" className="btn btn-primary">
              <i className="ri-search-line me-1" />
              Tìm kiếm
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={handleReset}
            >
              Đặt lại
            </button>
          </div>
        </form>

        {tags.length > 0 && (
          <div>
            <div className="small fw-semibold text-muted mb-2">Lọc nhanh theo Tag:</div>
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className={`btn btn-sm ${
                  selectedTag === "" ? "btn-dark" : "btn-outline-secondary"
                }`}
                onClick={() => handleTagClick("")}
              >
                Tất cả
              </button>
              {tags.map((tag) => (
                <button
                  key={tag._id}
                  type="button"
                  className={`btn btn-sm ${
                    selectedTag === tag.name ? "btn-primary" : "btn-outline-primary"
                  }`}
                  onClick={() => handleTagClick(tag.name)}
                >
                  {tag.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="text-muted mt-2">Đang tìm kiếm gia sư phù hợp...</p>
        </div>
      ) : teachersList.length === 0 ? (
        <div className="panel-card text-center py-5">
          <i className="ri-user-search-line fs-1 text-muted d-block mb-2" />
          <p className="h5 mb-2">Không tìm thấy gia sư phù hợp với tiêu chí hiện tại.</p>
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={handleReset}>
            Xóa bộ lọc để xem tất cả gia sư
          </button>
        </div>
      ) : (
        <>
          <div className="row g-3">
            {teachersList.map((teacher) => (
              <div className="col-12 col-sm-6 col-lg-4 col-xl-3" key={teacher.id}>
                <TeacherCard teacher={teacher} />
              </div>
            ))}
          </div>

          <div className="d-flex justify-content-center mt-4">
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
    </Layout>
  );
}

export default BookAppointment;
