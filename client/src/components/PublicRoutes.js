import React from "react";
import { Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { getRoleFromToken } from "../utils/api";
import { getHomePathByRole } from "./ProtectedRoutes";

function PublicRoutes({ children }) {
  const token = localStorage.getItem("token");
  const { user } = useSelector((state) => state.user);

  if (token) {
    const role = user?.role || getRoleFromToken();
    return <Navigate to={getHomePathByRole(role, user)} replace />;
  }

  return children;
}

export { PublicRoutes };