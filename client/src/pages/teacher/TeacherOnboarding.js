import React, { useEffect, useState } from "react";
import { Steps, Tag } from "antd";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { apiRequest } from "../../utils/api";
import { mauTrangThaiDuyet, trangThaiDuyetTiengViet } from "../../utils/vi";

function TeacherOnboarding() {
  const [teacher, setTeacher] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadProfile = async () => {
    setLoading(true);
    const res = await apiRequest("/api/v1/teacher/profile");
    if (res.success && res.data) {
      setTeacher(res.data);
    } else {
      toast.error(res.message || "Không thể tải trạng thái hồ sơ");
    }
    setLoading(false);
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleSubmitReview = async () => {
    setSubmitting(true);
    try {
      const res = await apiRequest("/api/v1/teacher/submit-review", {
        method: "POST",
      });
      if (res.success) {
        toast.success(res.message);
        await loadProfile();
      } else {
        toast.error(res.message || "Chưa đủ thông tin để gửi xét duyệt");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const status = teacher?.approvalStatus || "pending_profile";
  const currentStep =
    status === "approved"
      ? 4
      : status === "pending_review" || status === "pending"
      ? 3
      : status === "pending_profile" || status === "requires_update" || status === "rejected"
      ? 2
      : 1;

  const checklist = teacher
    ? [
        { label: "Họ tên & Ảnh đại diện", ok: Boolean(teacher.name && teacher.avatar) },
        { label: "Số điện thoại", ok: Boolean(teacher.phone) },
        {
          label: "Môn học, Trình độ & Chuyên môn",
          ok: Boolean(
            (teacher.subjects || []).length > 0 && teacher.degree && teacher.speciality
          ),
        },
        {
          label: "Kinh nghiệm & Giới thiệu bản thân",
          ok: Boolean(teacher.experience && teacher.bio),
        },
        {
          label: "Học phí & Hình thức dạy",
          ok: Boolean(teacher.hourlyRate > 0 && teacher.teachingMode),
        },
        {
          label: "Lịch rảnh theo tuần",
          ok: (teacher.availability || []).length > 0,
        },
        {
          label: "Bằng cấp / Chứng chỉ chuyên môn",
          ok: (teacher.certificates || []).length > 0,
        },
      ]
    : [];

  return (
    <Layout title="Trạng thái Xét duyệt Hồ sơ Gia sư">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : (
        <div className="container-fluid px-0">
          <div className="panel-card mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
              <div>
                <h4 className="fw-bold mb-1">Quy trình kiểm duyệt Gia sư TutorBooking</h4>
                <p className="text-muted small mb-0">
                  Chỉ gia sư đã được Admin phê duyệt mới hiển thị công khai và được nhận lịch dạy.
                </p>
              </div>
              <Tag
                color={mauTrangThaiDuyet(status)}
                style={{ fontSize: "14px", padding: "5px 12px" }}
              >
                {trangThaiDuyetTiengViet(status)}
              </Tag>
            </div>

            <Steps
              current={currentStep}
              responsive
              items={[
                { title: "Đăng ký tài khoản" },
                { title: "Xác thực Email" },
                { title: "Hoàn thiện hồ sơ & Chứng chỉ" },
                { title: "Admin xét duyệt" },
                { title: "Hoạt động giảng dạy" },
              ]}
            />
          </div>

          {status === "rejected" && (
            <div className="alert alert-danger mb-4">
              <strong>Hồ sơ bị từ chối:</strong>{" "}
              {teacher?.rejectionReason || "Vui lòng kiểm tra lại thông tin hồ sơ."}
              <div className="small mt-1">
                Bạn có thể chỉnh sửa lại hồ sơ bên dưới và bấm gửi xét duyệt lại.
              </div>
            </div>
          )}

          {(status === "requires_update" || status === "pending_profile") &&
            teacher?.reviewNote && (
              <div className="alert alert-warning mb-4">
                <strong>Admin yêu cầu bổ sung hồ sơ:</strong> {teacher.reviewNote}
              </div>
            )}

          {status === "suspended" && (
            <div className="alert alert-danger mb-4">
              <strong>Tài khoản Gia sư đang tạm khóa:</strong>{" "}
              {teacher?.reviewNote || "Vui lòng liên hệ Quản trị viên qua Chat hỗ trợ."}
            </div>
          )}

          {status === "pending_review" && (
            <div className="alert alert-info mb-4">
              Hồ sơ của bạn đang chờ Quản trị viên kiểm duyệt. Bạn sẽ nhận được thông báo ngay
              khi có kết quả.
            </div>
          )}

          {status === "approved" && (
            <div className="alert alert-success d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
              <div>
                <strong>Hồ sơ đã được phê duyệt!</strong> Bạn đã có thể nhận lịch đặt dạy từ
                sinh viên và mở khóa học.
              </div>
              <Link to="/teacher/dashboard" className="btn btn-success btn-sm">
                Đi tới Dashboard Gia sư
              </Link>
            </div>
          )}

          <div className="row g-4">
            <div className="col-12 col-lg-7">
              <div className="panel-card h-100">
                <h5 className="fw-bold mb-3">Danh mục hồ sơ bắt buộc trước khi gửi duyệt</h5>
                <div className="list-group list-group-flush mb-4">
                  {checklist.map((item) => (
                    <div
                      key={item.label}
                      className="list-group-item px-0 d-flex justify-content-between align-items-center"
                    >
                      <span>{item.label}</span>
                      {item.ok ? (
                        <span className="badge bg-success-subtle text-success border border-success-subtle">
                          <i className="ri-check-line me-1" />
                          Đã hoàn thành
                        </span>
                      ) : (
                        <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle">
                          Chưa đủ
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                <div className="d-flex flex-wrap gap-2">
                  <Link to="/teacher/profile" className="btn btn-outline-primary">
                    <i className="ri-edit-line me-1" />
                    Cập nhật hồ sơ & Bằng cấp
                  </Link>
                  {status !== "approved" && status !== "suspended" && (
                    <button
                      type="button"
                      disabled={submitting}
                      className="btn btn-primary"
                      onClick={handleSubmitReview}
                    >
                      <i className="ri-send-plane-line me-1" />
                      {submitting ? "Đang gửi duyệt..." : "Gửi hồ sơ chờ Admin xét duyệt"}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-5">
              <div className="panel-card h-100">
                <h5 className="fw-bold mb-3">Lưu ý quyền truy cập</h5>
                <ul className="small text-secondary d-flex flex-column gap-2 ps-3 mb-0">
                  <li>
                    Khi chưa được phê duyệt, bạn vẫn có thể đăng nhập, xem trạng thái xét duyệt
                    và cập nhật hồ sơ cá nhân.
                  </li>
                  <li>
                    Hồ sơ sẽ chưa xuất hiện trên trang tìm kiếm của sinh viên và chưa thể nhận
                    yêu cầu đặt lịch cho đến khi Admin phê duyệt.
                  </li>
                  <li>
                    Hãy tải lên ảnh đại diện rõ nét, bằng cấp/chứng chỉ và đoạn ghi âm giọng nói
                    giới thiệu để tăng uy tín hồ sơ.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

export default TeacherOnboarding;
