import React from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { getRoleFromToken } from "../utils/api";

export const FACEBOOK_FANPAGE_URL =
  process.env.REACT_APP_FACEBOOK_FANPAGE_URL || "https://www.facebook.com";

export function getBrandHomeTarget(user) {
  const token = localStorage.getItem("token");
  if (!token) return "/";
  const role = user?.role || getRoleFromToken();
  if (role === "admin") return "/admin/dashboard";
  if (role === "teacher") {
    const status = user?.approvalStatus;
    if (status && status !== "approved") return "/teacher/onboarding";
    return "/teacher/dashboard";
  }
  return "/home";
}

function TutorLogo({ light = false, size = "md" }) {
  const { user } = useSelector((state) => state.user);
  const to = getBrandHomeTarget(user);
  const iconSize = size === "lg" ? 44 : 36;

  return (
    <Link
      to={to}
      className="d-inline-flex align-items-center gap-2 text-decoration-none"
      style={{ color: light ? "#ffffff" : "#0b1f3f" }}
    >
      <span
        className="d-inline-flex align-items-center justify-content-center rounded-3 shadow-sm"
        style={{
          width: iconSize,
          height: iconSize,
          background: light
            ? "rgba(255,255,255,0.18)"
            : "linear-gradient(135deg, #0b1f3f 0%, #2563eb 100%)",
          color: "#ffffff",
          fontSize: size === "lg" ? "22px" : "18px",
        }}
      >
        <i className="ri-graduation-cap-fill" />
      </span>
      <span className="d-flex flex-column lh-1">
        <span
          style={{
            fontWeight: 800,
            fontSize: size === "lg" ? "21px" : "17px",
            letterSpacing: "-0.02em",
          }}
        >
          TutorBooking
        </span>
        <span
          style={{
            fontSize: "11px",
            opacity: 0.78,
            marginTop: "3px",
          }}
        >
          Nền tảng Gia sư & Tư vấn 1:1
        </span>
      </span>
    </Link>
  );
}

export default TutorLogo;
