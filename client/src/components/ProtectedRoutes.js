import React, { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { setUser } from "../redux/userSlice";
import { apiRequest } from "../utils/api";

function getHomePathByRole(role, user) {
  if (role === "admin") return "/admin/dashboard";
  if (role === "parent") return "/parent/requests";
  if (role === "teacher") {
    if (user?.approvalStatus && user.approvalStatus !== "approved") {
      return "/teacher/onboarding";
    }
    return "/teacher/dashboard";
  }
  return "/home";
}

function ProtectedRoute({
  children,
  allowedRoles,
  requireApprovedTeacher = false,
  redirectTo = "/login",
}) {
  const { user } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const token = localStorage.getItem("token");
  const [checking, setChecking] = useState(!user && Boolean(token));

  useEffect(() => {
    let active = true;
    async function getUser() {
      setChecking(true);
      try {
        const data = await apiRequest("/api/v1/user/get-user-info-by-id", {
          method: "POST",
        });
        if (!active) return;
        if (data.success && data.data) {
          dispatch(setUser(data.data));
        } else {
          localStorage.removeItem("token");
          dispatch(setUser(null));
          navigate(redirectTo, { replace: true });
        }
      } catch (error) {
        if (!active) return;
        localStorage.removeItem("token");
        dispatch(setUser(null));
        navigate(redirectTo, { replace: true });
      } finally {
        if (active) setChecking(false);
      }
    }

    if (token && !user) {
      getUser();
    } else {
      setChecking(false);
    }

    return () => {
      active = false;
    };
  }, [token, user, dispatch, navigate, redirectTo]);

  if (!token) {
    return <Navigate to={redirectTo} replace />;
  }

  if (checking || !user) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Đang tải...</span>
        </div>
      </div>
    );
  }

  if (Array.isArray(allowedRoles) && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathByRole(user.role, user)} replace />;
  }

  if (
    requireApprovedTeacher &&
    user.role === "teacher" &&
    user.approvalStatus !== "approved"
  ) {
    return <Navigate to="/teacher/onboarding" replace />;
  }

  return children;
}

export { ProtectedRoute, getHomePathByRole };
