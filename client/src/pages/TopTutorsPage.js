import React, { useEffect, useState } from "react";
import { Tag } from "antd";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import Layout from "../components/Layout";
import { apiRequest, resolveAssetUrl } from "../utils/api";

const TABS = [
  { key: "weekly", label: "Top tuần này" },
  { key: "monthly", label: "Top tháng này" },
  { key: "overall", label: "Tổng hợp" },
  { key: "rating", label: "Đánh giá cao" },
  { key: "hours", label: "Nhiều giờ dạy" },
  { key: "completion", label: "Tỷ lệ hoàn thành" },
];

const TIER_COLORS = {
  Diamond: "cyan",
  Gold: "gold",
  Silver: "default",
  Bronze: "orange",
};

export default function TopTutorsPage() {
  const [tab, setTab] = useState("weekly");
  const [subject, setSubject] = useState("");
  const [loading, setLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [certCode, setCertCode] = useState("");
  const [certResult, setCertResult] = useState(null);
  const [checkingCert, setCheckingCert] = useState(false);

  const loadLeaderboard = async (nextTab = tab, nextSubj = subject) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ tab: nextTab, subject: nextSubj.trim() });
      const res = await apiRequest(`/api/v1/rankings/leaderboard?${params.toString()}`);
      if (res.success && res.data) {
        setLeaderboard(res.data.leaderboard || []);
        setSnapshots(res.data.snapshots || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard(tab, subject);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const handleCheckCert = async (e) => {
    e.preventDefault();
    if (!certCode.trim()) return;
    setCheckingCert(true);
    setCertResult(null);
    try {
      const res = await apiRequest(
        `/api/v1/blockchain/certificates/verify?code=${encodeURIComponent(certCode.trim())}`
      );
      if (res.success) {
        setCertResult(res.data);
      } else {
        toast.error(res.message || "Không tìm thấy chứng chỉ");
      }
    } finally {
      setCheckingCert(false);
    }
  };

  const medalIcon = (rank) => {
    if (rank === 1) return "🥇";
    if (rank === 2) return "🥈";
    if (rank === 3) return "🥉";
    return `#${rank}`;
  };

  const latestSnap = snapshots[0];

  return (
    <Layout title="Bảng xếp hạng Top Gia sư & Xác minh chứng chỉ">
      <div className="d-flex flex-column gap-4">
        <div className="panel-card">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div className="d-flex flex-wrap gap-2">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`btn btn-sm ${tab === t.key ? "btn-primary" : "btn-outline-secondary"}`}
                  onClick={() => setTab(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <form
              className="d-flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                loadLeaderboard(tab, subject);
              }}
            >
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Lọc theo môn học..."
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
              <button type="submit" className="btn btn-sm btn-outline-primary">
                Tìm
              </button>
            </form>
          </div>

          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" />
            </div>
          ) : leaderboard.length === 0 ? (
            <p className="text-muted mb-0">Chưa có gia sư nào phù hợp tiêu chí xếp hạng.</p>
          ) : (
            <>
              <div className="row g-3 mb-4">
                {leaderboard.slice(0, 3).map((item) => (
                  <div className="col-md-4" key={item.teacherID}>
                    <div
                      className="p-3 rounded-4 border h-100 text-center"
                      style={{
                        background:
                          item.rank === 1
                            ? "linear-gradient(180deg,#fefce8,#ffffff)"
                            : "linear-gradient(180deg,#f8fafc,#ffffff)",
                        borderColor: item.rank === 1 ? "#facc15" : "#e2e8f0",
                      }}
                    >
                      <div className="fs-2 mb-1">{medalIcon(item.rank)}</div>
                      {item.avatar ? (
                        <img
                          src={resolveAssetUrl(item.avatar)}
                          alt={item.teacherName}
                          className="rounded-circle object-fit-cover mb-2 border"
                          style={{ width: 72, height: 72 }}
                        />
                      ) : (
                        <div
                          className="rounded-circle bg-primary text-white mx-auto mb-2 d-flex align-items-center justify-content-center fw-bold"
                          style={{ width: 72, height: 72, fontSize: 26 }}
                        >
                          {item.teacherName.charAt(0)}
                        </div>
                      )}
                      <h5 className="fw-bold mb-1">{item.teacherName}</h5>
                      <div className="mb-2">
                        <Tag color={TIER_COLORS[item.tier] || "blue"}>{item.tier}</Tag>
                        <Tag color="blue">{item.score} / 100 điểm</Tag>
                      </div>
                      <div className="small text-muted mb-2">
                        {(item.subjects || []).slice(0, 3).join(", ") || item.speciality}
                      </div>
                      <div className="d-flex justify-content-center gap-3 small">
                        <span>⭐ {item.ratingAverage || 0}</span>
                        <span>📚 {item.completedCourses} khóa</span>
                        <span>⏱ {item.completedHours}h</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="table-responsive">
                <table className="table table-hover align-middle small">
                  <thead className="table-light">
                    <tr>
                      <th>Hạng</th>
                      <th>Gia sư</th>
                      <th>Môn học</th>
                      <th>Đánh giá</th>
                      <th>Khóa hoàn thành</th>
                      <th>Giờ dạy</th>
                      <th>Tỷ lệ HT</th>
                      <th>Cấp bậc</th>
                      <th>Điểm xếp hạng</th>
                      <th className="text-end">Hồ sơ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((t) => (
                      <tr key={t.teacherID}>
                        <td className="fw-bold">{medalIcon(t.rank)}</td>
                        <td className="fw-semibold">{t.teacherName}</td>
                        <td>{(t.subjects || []).join(", ") || t.speciality || "—"}</td>
                        <td>
                          ⭐ {t.ratingAverage} ({t.ratingCount})
                        </td>
                        <td>{t.completedCourses}</td>
                        <td>{t.completedHours} giờ</td>
                        <td>{t.completionRate}%</td>
                        <td>
                          <Tag color={TIER_COLORS[t.tier] || "blue"}>{t.tier}</Tag>
                        </td>
                        <td>
                          <strong className="text-primary">{t.score}</strong>
                        </td>
                        <td className="text-end">
                          <Link
                            to={`/teacher/book-appointment/${t.teacherID}`}
                            className="btn btn-sm btn-outline-primary"
                          >
                            Xem
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {latestSnap && (
          <div className="panel-card">
            <h5 className="fw-bold mb-1">
              Tuyên dương Top Gia sư đã chốt ({latestSnap.weekLabel})
            </h5>
            <p className="small text-muted mb-3">
              Bảng thành tích lịch sử được khóa cố định sau khi Admin chốt kết quả tuần.
            </p>
            <div className="row g-3">
              {(latestSnap.topTutors || []).map((top) => (
                <div className="col-md-4" key={`${latestSnap._id}-${top.rank}`}>
                  <div className="border rounded-3 p-2 h-100 d-flex flex-column justify-content-between">
                    {top.posterUrl && (
                      <img
                        src={resolveAssetUrl(top.posterUrl)}
                        alt={top.teacherName}
                        className="img-fluid rounded mb-2"
                      />
                    )}
                    <div className="d-flex justify-content-between align-items-center px-1">
                      <div className="small">
                        <strong>
                          Top {top.rank}: {top.teacherName}
                        </strong>{" "}
                        · {top.score} điểm
                      </div>
                      {top.posterUrl && (
                        <a
                          href={resolveAssetUrl(top.posterUrl)}
                          download
                          className="btn btn-sm btn-outline-primary"
                        >
                          Tải ảnh
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="panel-card">
          <h5 className="fw-bold mb-2">Tra cứu & Xác minh chứng chỉ Gia sư trên Blockchain</h5>
          <p className="small text-muted mb-3">
            Nhập mã chứng chỉ (ví dụ: <code>DA4-CERT-...</code>) để kiểm tra dấu vân tay SHA-256 và giao dịch on-chain.
          </p>
          <form onSubmit={handleCheckCert} className="d-flex gap-2 mb-3" style={{ maxWidth: 520 }}>
            <input
              type="text"
              className="form-control"
              placeholder="Nhập mã chứng chỉ..."
              value={certCode}
              onChange={(e) => setCertCode(e.target.value)}
            />
            <button type="submit" disabled={checkingCert} className="btn btn-primary">
              {checkingCert ? "Đang kiểm tra..." : "Xác minh"}
            </button>
          </form>

          {certResult && (
            <div className="p-3 rounded border bg-light small">
              <div>
                <strong>Gia sư:</strong> {certResult.teacherName}
              </div>
              <div>
                <strong>Chứng chỉ:</strong> {certResult.certificate?.title} (
                {certResult.certificate?.issuer})
              </div>
              <div>
                <strong>Trạng thái Admin xác minh:</strong>{" "}
                <Tag
                  color={
                    certResult.certificate?.verificationStatus === "verified" ? "green" : "gold"
                  }
                >
                  {certResult.certificate?.verificationStatus}
                </Tag>
              </div>
              <div>
                <strong>SHA-256 Hash:</strong> <code>{certResult.certificate?.documentHash}</code>
              </div>
              {certResult.certificate?.blockchainTxHash && (
                <div>
                  <strong>Blockchain TxHash:</strong>{" "}
                  <code>{certResult.certificate.blockchainTxHash}</code>
                </div>
              )}
              <div>
                <strong>Khớp toàn vẹn dữ liệu:</strong>{" "}
                {certResult.hashMatchesStored ? (
                  <span className="text-success fw-bold">Hợp lệ (toàn vẹn 100%)</span>
                ) : (
                  <span className="text-danger fw-bold">Không khớp!</span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
