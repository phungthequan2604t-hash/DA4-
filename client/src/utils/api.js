export const API_BASE_URL = process.env.REACT_APP_BACKEND_URL || "";

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem("token");
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({
    success: false,
    message: "Phản hồi không hợp lệ từ máy chủ",
  }));

  if (Array.isArray(data)) {
    return response.ok
      ? data
      : {
          success: false,
          status: response.status,
          message: "Yêu cầu thất bại",
          data,
        };
  }

  if (!response.ok && data.success === undefined) {
    return {
      success: false,
      status: response.status,
      message: data.message || "Yêu cầu thất bại",
      ...data,
    };
  }

  return { status: response.status, ...data };
}

export function resolveAssetUrl(url) {
  if (!url) return "";
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  return `${API_BASE_URL}${url.startsWith("/") ? url : `/${url}`}`;
}

export function getRoleFromToken() {
  try {
    const token = localStorage.getItem("token");
    if (!token) return null;
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload?.myRole || null;
  } catch (error) {
    return null;
  }
}
