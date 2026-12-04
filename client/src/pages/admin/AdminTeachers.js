import { downloadCredential } from "../../utils/credentialFile";
import React, { useEffect, useState } from "react";
import { Modal, Pagination, Tag } from "antd";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest, resolveAssetUrl } from "../../utils/api";
import {
  giongNoiTiengViet,
  hinhThucDayTiengViet,
  mauTrangThaiDuyet,
  mauTrangThaiLichHen,
  trangThaiDuyetTiengViet,
  trangThaiTiengViet,
} from "../../utils/vi";

function AdminTeachers() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0 });
  const [search, setSearch] = useState("");
  const [approvalStatus, setApprovalStatus] = useState("all");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [detailModal, setDetailModal] = useState({ open: false, data: null, loading: false });
  const [rejectModal, setRejectModal] = useState({
    open: false,
    teacherId: null,
    nextStatus: "rejected",
    reason: "",
  });
  const [verifyingCertIdx, setVerifyingCertIdx] = useState(-1);

  const fetchTeachers = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
        search: search.trim(),
        approvalStatus,
        status,
      });
      const res = await apiRequest(`/api/v1/admin/teachers?${params.toString()}`);
      if (res.success) {
        setItems(res.data.items || []);
        setPagination(res.data.pagination || { page: 1, limit: 8, total: 0 });
      } else {
        toast.error(res.message || "Không thể tải danh sách gia sư");
      }
    } catch (error) {
      toast.error("Lỗi khi tải danh sách gia sư");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [approvalStatus, status]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchTeachers(1);
  };

  const openDetail = async (id) => {
    setDetailModal({ open: true, data: null, loading: true });
    const res = await apiRequest(`/api/v1/admin/teachers/${id}`);
    if (res.success) {
      setDetailModal({ open: true, data: res.data, loading: false });
    } else {
      toast.error(res.message || "Không thể tải chi tiết gia sư");
      setDetailModal({ open: false, data: null, loading: false });
    }
  };

  const handleToggleBlock = async (teacher) => {
    const res = await apiRequest(`/api/v1/admin/teachers/${teacher._id}/block`, {
      method: "PATCH",
      body: JSON.stringify({ isBlocked: !teacher.isBlocked }),
    });
    if (res.success) {
      toast.success(res.message);
      fetchTeachers(pagination.page);
    } else {
      toast.error(res.message || "Không thể cập nhật trạng thái khóa");
    }
  };

  const handleApproval = async (teacherId, nextStatus, reasonText = "") => {
    const body = { approvalStatus: nextStatus };
    if (nextStatus === "rejected") body.rejectionReason = reasonText;
    else body.reviewNote = reasonText;

    const res = await apiRequest(`/api/v1/admin/teachers/${teacherId}/approval`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
    if (res.success) {
      toast.success(res.message);
      setRejectModal({ open: false, teacherId: null, nextStatus: "rejected", reason: "" });
      fetchTeachers(pagination.page);
      if (detailModal.open && detailModal.data?.teacher?._id === teacherId) {
        openDetail(teacherId);
      }
    } else {
      toast.error(res.message || "Không thể cập nhật duyệt hồ sơ");
    }
  };

  const handleVerifyCertificate = async (teacherId, certIndex, approve) => {
    const note = approve ? "" : window.prompt("Nhập lý do từ chối văn bằng");
    if (!approve && !note?.trim()) return;
    setVerifyingCertIdx(certIndex);
    try {
      const res = await apiRequest(
        `/api/v1/admin/teachers/${teacherId}/certificates/${certIndex}/verify`,
        {
          method: "POST",
          body: JSON.stringify({ approve, note, recordOnChain: true }),
        }
      );
      if (res.success) {
        toast.success(res.message);
        openDetail(teacherId);
      } else {
        toast.error(res.message || "Không thể xác minh chứng chỉ");
      }
    } finally {
      setVerifyingCertIdx(-1);
    }
  };

  const renderApprovalTag = (value) => {
    const val = value || "approved";
    return <Tag color={mauTrangThaiDuyet(val)}>{trangThaiDuyetTiengViet(val)}</Tag>;
  };

  return (
    <Layout title="Quản lý Gia sư / Giảng viên">
      <div className="panel-card">
        <form onSubmit={handleSearch} className="row g-2 align-items-center mb-3">
          <div className="col-12 col-md-4">
            <input
              type="text"
              className="form-control"
              placeholder="Tìm tên, email, môn học, chuyên môn, Tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-3">
            <select
              className="form-select"
              value={approvalStatus}
              onChange={(e) => setApprovalStatus(e.target.value)}
            >
              <option value="all">Tất cả trạng thái duyệt</option>
              <option value="pending_review">Chờ Admin duyệt</option>
              <option value="requires_update">Yêu cầu bổ sung</option>
              <option value="pending_profile">Chờ hoàn thiện hồ sơ</option>
              <option value="pending_email_verification">Chờ xác thực email</option>
              <option value="approved">Đã phê duyệt</option>
              <option value="rejected">Đã từ chối</option>
              <option value="suspended">Tạm khóa</option>
            </select>
          </div>
          <div className="col-6 col-md-3">
            <select
              className="form-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">Tất cả tài khoản</option>
              <option value="active">Đang hoạt động</option>
              <option value="blocked">Đã khóa</option>
            </select>
          </div>
          <div className="col-12 col-md-2">
            <button type="submit" className="btn btn-primary w-100">
              <i className="ri-search-line me-1" />
              Tìm
            </button>
          </div>
        </form>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Gia sư</th>
                    <th>Chuyên môn & Môn học</th>
                    <th>Trình độ / Hình thức</th>
                    <th>Duyệt hồ sơ</th>
                    <th>Tài khoản</th>
                    <th className="text-end">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        Không có gia sư nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    items.map((tc) => (
                      <tr key={tc._id}>
                        <td>
                          <div className="fw-semibold">{tc.name}</div>
                          <small className="text-muted">{tc.email}</small>
                        </td>
                        <td>
                          <div>{tc.speciality || "Chưa cập nhật"}</div>
                          <div className="mt-1 d-flex flex-wrap gap-1">
                            {(tc.tags || []).slice(0, 3).map((tag) => (
                              <Tag color="blue" key={tag}>
                                {tag}
                              </Tag>
                            ))}
                          </div>
                        </td>
                        <td>
                          <div className="small">{tc.degree || "Chưa cập nhật"}</div>
                          <small className="text-muted">
                            {hinhThucDayTiengViet(tc.teachingMode)}
                          </small>
                        </td>
                        <td>{renderApprovalTag(tc.approvalStatus)}</td>
                        <td>
                          {tc.isBlocked ? (
                            <Tag color="red">Đã khóa</Tag>
                          ) : (
                            <Tag color="green">Hoạt động</Tag>
                          )}
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => openDetail(tc._id)}
                            >
                              Chi tiết
                            </button>
                            {tc.approvalStatus !== "approved" && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-success"
                                onClick={() => handleApproval(tc._id, "approved")}
                              >
                                Duyệt
                              </button>
                            )}
                            {tc.approvalStatus !== "requires_update" && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-warning"
                                onClick={() =>
                                  setRejectModal({
                                    open: true,
                                    teacherId: tc._id,
                                    nextStatus: "requires_update",
                                    reason: "",
                                  })
                                }
                              >
                                Bổ sung
                              </button>
                            )}
                            {tc.approvalStatus !== "rejected" && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() =>
                                  setRejectModal({
                                    open: true,
                                    teacherId: tc._id,
                                    nextStatus: "rejected",
                                    reason: "",
                                  })
                                }
                              >
                                Từ chối
                              </button>
                            )}
                            <button
                              type="button"
                              className={`btn btn-sm ${
                                tc.isBlocked ? "btn-success" : "btn-outline-warning"
                              }`}
                              onClick={() => handleToggleBlock(tc)}
                            >
                              {tc.isBlocked ? "Mở khóa" : "Khóa"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="d-flex justify-content-end mt-3">
              <Pagination
                current={pagination.page}
                pageSize={pagination.limit}
                total={pagination.total}
                onChange={(page) => fetchTeachers(page)}
                showSizeChanger={false}
              />
            </div>
          </>
        )}
      </div>

      <Modal
        title="Chi tiết hồ sơ gia sư"
        open={detailModal.open}
        onCancel={() => setDetailModal({ open: false, data: null, loading: false })}
        footer={null}
        width={760}
      >
        {detailModal.loading ? (
          <div className="text-center py-4">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : (
          detailModal.data && (
            <div>
              <div className="row g-2 mb-3">
                <div className="col-sm-6">
                  <strong>Họ tên:</strong> {detailModal.data.teacher.name}
                </div>
                <div className="col-sm-6">
                  <strong>Email:</strong> {detailModal.data.teacher.email}
                </div>
                <div className="col-sm-6">
                  <strong>Chuyên môn:</strong>{" "}
                  {detailModal.data.teacher.speciality || "Chưa cập nhật"}
                </div>
                <div className="col-sm-6">
                  <strong>Trình độ:</strong>{" "}
                  {detailModal.data.teacher.degree || "Chưa cập nhật"}
                </div>
                <div className="col-sm-6">
                  <strong>Kinh nghiệm:</strong>{" "}
                  {detailModal.data.teacher.experience || "Chưa cập nhật"}
                </div>
                <div className="col-sm-6">
                  <strong>Hình thức giảng dạy:</strong>{" "}
                  {hinhThucDayTiengViet(detailModal.data.teacher.teachingMode)}
                </div>
                <div className="col-12">
                  <strong>Môn học giảng dạy:</strong>{" "}
                  {(detailModal.data.teacher.subjects || []).length > 0
                    ? detailModal.data.teacher.subjects.join(", ")
                    : "Chưa cập nhật"}
                </div>
                <div className="col-12">
                  <strong>Tag:</strong>{" "}
                  {(detailModal.data.teacher.tags || []).length > 0
                    ? detailModal.data.teacher.tags.map((t) => (
                        <Tag color="blue" key={t}>
                          {t}
                        </Tag>
                      ))
                    : "Chưa gắn Tag"}
                </div>
                {detailModal.data.teacher.bio && (
                  <div className="col-12">
                    <strong>Giới thiệu:</strong> {detailModal.data.teacher.bio}
                  </div>
                )}
                {detailModal.data.teacher.voiceIntroUrl && (
                  <div className="col-12 mt-2 p-2 bg-light rounded border">
                    <div className="small fw-semibold mb-1">
                      Đoạn ghi âm giọng nói ({giongNoiTiengViet(detailModal.data.teacher.voiceRegion)}) —{" "}
                      {detailModal.data.teacher.voiceIntroDuration || 0}s
                    </div>
                    <audio
                      controls
                      className="w-100"
                      src={resolveAssetUrl(detailModal.data.teacher.voiceIntroUrl)}
                    />
                  </div>
                )}
                {detailModal.data.teacher.facebookUrl && (
                  <div className="col-12">
                    <strong>Facebook:</strong>{" "}
                    <a
                      href={detailModal.data.teacher.facebookUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {detailModal.data.teacher.facebookUrl}
                    </a>{" "}
                    ({detailModal.data.teacher.facebookPublic !== false ? "Công khai" : "Ẩn"})
                  </div>
                )}
                {detailModal.data.teacher.experienceProof && (
                  <div className="col-12">
                    <strong>Minh chứng kinh nghiệm:</strong> {detailModal.data.teacher.experienceProof}
                  </div>
                )}
              </div>

              <h6 className="fw-bold mt-3">
                Bằng cấp & Chứng chỉ ({(detailModal.data.teacher.certificates || []).length})
              </h6>
              {(detailModal.data.teacher.certificates || []).length === 0 ? (
                <p className="text-muted small">Chưa tải chứng chỉ nào.</p>
              ) : (
                <div className="list-group mb-3 small">
                  {detailModal.data.teacher.certificates.map((cert, idx) => (
                    <div
                      key={idx}
                      className="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2"
                    >
                      <div>
                        <div className="fw-bold">
                          {cert.title} {cert.issuer ? `— ${cert.issuer}` : ""} {cert.year ? `(${cert.year})` : ""}
                        </div>
                        <div className="d-flex flex-wrap gap-2 mt-1">
                          <Tag color={cert.verificationStatus === "verified" ? "green" : cert.verificationStatus === "rejected" ? "red" : "gold"}>
                            {cert.verificationStatus || "unverified"}
                          </Tag>
                          {cert.certCode && <Tag color="blue">{cert.certCode}</Tag>}
                          {cert.fileUrl && (
                            <button className="btn btn-sm btn-outline-secondary" onClick={()=>downloadCredential(`/api/v1/admin/teachers/${detailModal.data.teacher._id}/credentials/${cert._id}/file`).catch(e=>toast.error(e.message))}>Tải file gốc</button>
                          )}
                        </div>
                        <div>{cert.kind === "degree" ? "Bằng cấp" : "Chứng chỉ"} · {cert.major} · {cert.issuedDate} {cert.expiryDate && `· Hết hạn: ${cert.expiryDate}`}</div>
                        {cert.verificationNote && <div>{cert.verificationNote}</div>}
                        {cert.blockchainTxHash && (
                          <div className="text-muted mt-1">
                            On-chain Tx: <code>{cert.blockchainTxHash.slice(0, 18)}...</code>
                          </div>
                        )}
                      </div>
                      <div className="d-flex gap-1">
                        <button
                          type="button"
                          disabled={verifyingCertIdx === cert._id}
                          className="btn btn-sm btn-success"
                          onClick={() => handleVerifyCertificate(detailModal.data.teacher._id, cert._id, true)}
                        >
                          {verifyingCertIdx === cert._id ? "Đang ghi..." : "Xác minh & Ghi Blockchain"}
                        </button>
                        <button
                          type="button"
                          disabled={verifyingCertIdx === cert._id}
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleVerifyCertificate(detailModal.data.teacher._id, cert._id, false)}
                        >
                          Từ chối CC
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <h6 className="fw-bold mt-3">Lịch làm việc / Lịch rảnh</h6>
              {(detailModal.data.teacher.availability || []).length === 0 ? (
                <p className="text-muted small">Gia sư chưa thiết lập lịch rảnh.</p>
              ) : (
                <ul className="list-group mb-3">
                  {detailModal.data.teacher.availability.map((slot, idx) => (
                    <li className="list-group-item py-2" key={idx}>
                      <strong>{slot.dayOfWeek}{slot.date?` (${slot.date.split("-").reverse().join("/")})`:""}:</strong> {slot.startTime} - {slot.endTime} {slot.fromPeriod?` · Tiết ${slot.fromPeriod}–${slot.toPeriod}`:""}
                      {slot.note ? ` (${slot.note})` : ""}
                    </li>
                  ))}
                </ul>
              )}

              <h6 className="fw-bold mt-3">
                Lịch hẹn gần đây ({detailModal.data.appointments.length})
              </h6>
              {detailModal.data.appointments.length === 0 ? (
                <p className="text-muted small mb-0">Chưa có lịch hẹn nào.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm">
                    <thead>
                      <tr>
                        <th>Sinh viên</th>
                        <th>Thời gian</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailModal.data.appointments.map((app) => (
                        <tr key={app._id}>
                          <td>{app.studentID?.name || "Không rõ"}</td>
                          <td>{dayjs(app.scheduleDateTime).format("DD/MM/YYYY HH:mm")}</td>
                          <td>
                            <span className={`badge bg-${mauTrangThaiLichHen(app.status)}`}>
                              {trangThaiTiengViet(app.status)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        )}
      </Modal>

      <Modal
        title={
          rejectModal.nextStatus === "requires_update"
            ? "Yêu cầu Gia sư bổ sung hồ sơ"
            : "Từ chối hồ sơ gia sư"
        }
        open={rejectModal.open}
        onCancel={() =>
          setRejectModal({ open: false, teacherId: null, nextStatus: "rejected", reason: "" })
        }
        onOk={() =>
          handleApproval(rejectModal.teacherId, rejectModal.nextStatus, rejectModal.reason)
        }
        okText="Xác nhận"
        cancelText="Hủy"
        okButtonProps={{ danger: rejectModal.nextStatus === "rejected" }}
      >
        <label className="form-label">Lý do / Yêu cầu bổ sung:</label>
        <textarea
          className="form-control"
          rows={3}
          placeholder="Ví dụ: Vui lòng bổ sung bằng cấp, đoạn ghi âm và môn học giảng dạy..."
          value={rejectModal.reason}
          onChange={(e) => setRejectModal((prev) => ({ ...prev, reason: e.target.value }))}
        />
      </Modal>
    </Layout>
  );
}

export default AdminTeachers;
