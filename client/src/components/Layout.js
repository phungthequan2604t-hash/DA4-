import React, { useEffect, useState } from "react";
import "../layout.css";
import { Badge, Empty, Popover } from "antd";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import { userMenu, teacherMenu, adminMenu } from "../data/data";
import { setUser } from "../redux/userSlice";
import { apiRequest } from "../utils/api";
import { vaiTroTiengViet } from "../utils/vi";
import TutorLogo, { FACEBOOK_FANPAGE_URL } from "./TutorLogo";

function Layout({ children, title }) {
  const { user } = useSelector((state) => state.user);
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);

  const role = user?.role || "student";
  const menuToBeRendered =
    role === "admin" ? adminMenu : role === "teacher" ? teacherMenu : userMenu;

  const themeClass =
    role === "admin"
      ? "sidebar-admin"
      : role === "teacher"
      ? "sidebar-teacher"
      : "sidebar-student";

  const fetchNotifications = async () => {
    if (!user || role === "admin") return;
    try {
      const res = await apiRequest("/api/v1/user/notifications");
      if (res.success && res.data) {
        setNotifications(res.data.items || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch (_) {}
  };

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 30000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, role]);

  const handleMarkRead = async (notif) => {
    if (!notif.isRead) {
      await apiRequest(`/api/v1/user/notifications/${notif._id}/read`, {
        method: "PATCH",
      });
      setNotifications((prev) =>
        prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    setNotifOpen(false);
    if (notif.type === "appointment") {
      navigate(role === "teacher" ? "/teacher/appointments" : "/user-appointments");
    } else if (notif.type === "message") {
      navigate("/chat");
    } else if (notif.type === "approval" && role === "teacher") {
      navigate("/teacher/onboarding");
    }
  };

  const handleMarkAllRead = async () => {
    await apiRequest("/api/v1/user/notifications/read-all", {
      method: "PATCH",
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const handleSwitchRole = async (targetRole) => {
    const res = await apiRequest("/api/v1/user/switch-role", {
      method: "POST",
      body: JSON.stringify({ targetRole }),
    });
    if (res.success && res.data?.token) {
      localStorage.setItem("token", res.data.token);
      dispatch(setUser(null));
      toast.success(res.message);
      if (targetRole === "teacher") {
        navigate(
          res.data.teacherApprovalStatus !== "approved"
            ? "/teacher/onboarding"
            : "/teacher/dashboard",
          { replace: true }
        );
      } else {
        navigate("/home", { replace: true });
      }
    } else {
      toast.error(res.message || "Không thể chuyển vai trò");
    }
  };

  const handleLogout = async () => {
    const loginPath = role === "admin" ? "/admin/login" : "/login";
    try {
      await apiRequest("/api/v1/user/logout", { method: "POST" });
    } catch (_) {}
    localStorage.removeItem("token");
    dispatch(setUser(null));
    navigate(loginPath, { replace: true });
  };

  const notificationContent = (
    <div style={{ width: "330px", maxWidth: "85vw" }}>
      <div className="d-flex justify-content-between align-items-center pb-2 mb-2 border-bottom">
        <span className="fw-bold">Thông báo ({unreadCount} chưa đọc)</span>
        {unreadCount > 0 && (
          <button
            type="button"
            className="btn btn-link btn-sm p-0 text-decoration-none"
            onClick={handleMarkAllRead}
          >
            Đánh dấu đã đọc hết
          </button>
        )}
      </div>
      {notifications.length === 0 ? (
        <Empty
          description="Chưa có thông báo nào"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        />
      ) : (
        <div style={{ maxHeight: "340px", overflowY: "auto" }}>
          {notifications.map((notif) => (
            <div
              key={notif._id}
              onClick={() => handleMarkRead(notif)}
              className={`p-2 rounded mb-2 ${
                notif.isRead ? "bg-white" : "bg-primary-subtle"
              }`}
              style={{ cursor: "pointer", border: "1px solid #e2e8f0" }}
            >
              <div className="d-flex justify-content-between align-items-start gap-2">
                <strong className="small text-dark">{notif.title}</strong>
                {!notif.isRead && (
                  <span
                    className="rounded-circle bg-primary flex-shrink-0 mt-1"
                    style={{ width: 8, height: 8 }}
                  />
                )}
              </div>
              <div className="small text-secondary mt-1">{notif.message}</div>
              <div className="text-muted mt-1" style={{ fontSize: "11px" }}>
                {dayjs(notif.createdAt).format("DD/MM/YYYY HH:mm")}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const hasDualRole = Array.isArray(user?.roles) && user.roles.length > 1 && role !== "admin";
  const otherRole = role === "student" ? "teacher" : "student";

  return (
    <div className="app-shell">
      {mobileOpen && (
        <div
          className="sidebar-backdrop d-lg-none"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`app-sidebar ${themeClass} ${mobileOpen ? "open" : ""}`}>
        <div className="sidebar-brand justify-content-between">
          <TutorLogo light />
          <button
            type="button"
            className="btn btn-sm text-white d-lg-none"
            onClick={() => setMobileOpen(false)}
            aria-label="Đóng menu"
          >
            <i className="ri-close-line fs-5" />
          </button>
        </div>

        <nav className="sidebar-nav" style={{ overflowY: "auto" }}>
          {menuToBeRendered.map((menuItem) => {
            const isActive =
              location.pathname === menuItem.path ||
              (menuItem.path !== "/home" &&
                location.pathname.startsWith(menuItem.path + "/"));
            return (
              <Link
                key={menuItem.path}
                to={menuItem.path}
                onClick={() => setMobileOpen(false)}
                className={`sidebar-link ${isActive ? "active" : ""}`}
              >
                <i className={menuItem.icon} />
                <span>{menuItem.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer d-flex flex-column gap-2">
          <a
            href={FACEBOOK_FANPAGE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="sidebar-link py-2"
            style={{ background: "rgba(255,255,255,0.08)" }}
          >
            <i className="ri-facebook-circle-fill" />
            <span>Fanpage Facebook</span>
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="sidebar-logout-btn"
          >
            <i className="ri-logout-box-r-line" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-header">
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-lg-none"
              onClick={() => setMobileOpen(true)}
              aria-label="Mở menu"
            >
              <i className="ri-menu-line fs-5" />
            </button>
            <div>
              <h1 className="header-title mb-0">
                {title || "Hệ thống đặt lịch gia sư & tư vấn học tập 1:1"}
              </h1>
            </div>
          </div>

          <div className="header-user">
            {hasDualRole && (
              <button
                type="button"
                onClick={() => handleSwitchRole(otherRole)}
                className="btn btn-outline-primary btn-sm d-none d-md-inline-flex align-items-center gap-1"
                title="Chuyển vai trò trên cùng tài khoản"
              >
                <i className="ri-repeat-line" />
                <span>
                  Sang {otherRole === "teacher" ? "Gia sư" : "Sinh viên"}
                </span>
              </button>
            )}

            {role !== "admin" && (
              <Popover
                content={notificationContent}
                trigger="click"
                placement="bottomRight"
                open={notifOpen}
                onOpenChange={(visible) => {
                  setNotifOpen(visible);
                  if (visible) fetchNotifications();
                }}
              >
                <Badge count={unreadCount} size="small" overflowCount={99}>
                  <button
                    type="button"
                    className="notif-trigger"
                    aria-label="Thông báo"
                  >
                    <i className="ri-notification-3-line fs-5" />
                  </button>
                </Badge>
              </Popover>
            )}

            <div className="user-avatar">
              {user?.avatar ? (
                <img src={user.avatar} alt={user?.name} />
              ) : (
                (user?.name || "U").charAt(0).toUpperCase()
              )}
            </div>
            <div className="user-meta">
              <div className="user-name">{user?.name || "Đang tải..."}</div>
              <span className={`role-badge role-${role}`}>
                {vaiTroTiengViet(role)}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-outline-danger btn-sm ms-1 d-none d-sm-inline-flex align-items-center gap-1"
            >
              <i className="ri-logout-box-r-line" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </header>

        <main className="app-body">{children}</main>
      </div>
    </div>
  );
}

export default Layout;
