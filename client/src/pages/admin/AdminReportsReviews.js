import React, { useEffect, useState } from "react";
import { Rate, Tabs, Tag } from "antd";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";

export default function AdminReportsReviews() {
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState([]);
  const [reviews, setReviews] = useState([]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [repRes, revRes] = await Promise.all([
        apiRequest("/api/v1/admin/reports"),
        apiRequest("/api/v1/admin/reviews"),
      ]);
      if (repRes.success) setReports(repRes.data || []);
      if (revRes.success) setReviews(revRes.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleResolveReport = async (id, status) => {
    const adminNote = window.prompt("Ghi chú xử lý báo cáo:") || "";
    const res = await apiRequest(`/api/v1/admin/reports/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status, adminNote }),
    });
    if (res.success) {
      toast.success(res.message);
      loadData();
    } else {
      toast.error(res.message);
    }
  };

  const handleToggleHideReview = async (id) => {
    const res = await apiRequest(`/api/v1/admin/reviews/${id}/toggle-hide`, {
      method: "PATCH",
      body: JSON.stringify({ reason: "Admin kiểm duyệt đánh giá" }),
    });
    if (res.success) {
      toast.success(res.message);
      loadData();
    } else {
      toast.error(res.message);
    }
  };

  return (
    <Layout title="Quản lý Khiếu nại, Báo cáo & Đánh giá">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
        </div>
      ) : (
        <div className="panel-card">
          <Tabs
            items={[
              {
                key: "reports",
                label: `Báo cáo / Khiếu nại (${reports.length})`,
                children: (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle small">
                      <thead className="table-light">
                        <tr>
                          <th>Người báo cáo</th>
                          <th>Đối tượng</th>
                          <th>Lý do & Mô tả</th>
                          <th>Trạng thái</th>
                          <th>Thời gian</th>
                          <th className="text-end">Xử lý</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reports.map((r) => (
                          <tr key={r._id}>
                            <td>{r.reporterName || r.reporterRole}</td>
                            <td>
                              <Tag color="blue">{r.targetType}</Tag> {r.targetName}
                            </td>
                            <td>
                              <strong>{r.reason}</strong>
                              <div className="text-muted">{r.description}</div>
                            </td>
                            <td>
                              <Tag color={r.status === "resolved" ? "green" : "gold"}>{r.status}</Tag>
                            </td>
                            <td>{dayjs(r.createdAt).format("DD/MM/YYYY HH:mm")}</td>
                            <td className="text-end">
                              {r.status === "pending" && (
                                <div className="d-inline-flex gap-1">
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-success"
                                    onClick={() => handleResolveReport(r._id, "resolved")}
                                  >
                                    Giải quyết
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-secondary"
                                    onClick={() => handleResolveReport(r._id, "dismissed")}
                                  >
                                    Bỏ qua
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ),
              },
              {
                key: "reviews",
                label: `Đánh giá Gia sư (${reviews.length})`,
                children: (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle small">
                      <thead className="table-light">
                        <tr>
                          <th>Sinh viên</th>
                          <th>Gia sư</th>
                          <th>Điểm</th>
                          <th>Nội dung</th>
                          <th>Hiển thị</th>
                          <th className="text-end">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reviews.map((rev) => (
                          <tr key={rev._id}>
                            <td>{rev.studentID?.name || "—"}</td>
                            <td>{rev.teacherID?.name || "—"}</td>
                            <td>
                              <Rate disabled value={rev.rating} style={{ fontSize: 13 }} />
                            </td>
                            <td>{rev.comment || "—"}</td>
                            <td>
                              <Tag color={rev.isHidden ? "red" : "green"}>
                                {rev.isHidden ? "Đã ẩn" : "Hiển thị"}
                              </Tag>
                            </td>
                            <td className="text-end">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary"
                                onClick={() => handleToggleHideReview(rev._id)}
                              >
                                {rev.isHidden ? "Hiện lại" : "Ẩn đánh giá"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}
    </Layout>
  );
}
