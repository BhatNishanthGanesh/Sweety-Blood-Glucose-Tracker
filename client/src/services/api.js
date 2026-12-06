const configuredApiUrl =
  process.env.REACT_APP_API_URL || "http://localhost:5000/api";
const normalizedApiUrl = configuredApiUrl.replace(/\/+$/, "");
const API_URL = normalizedApiUrl.endsWith("/api")
  ? normalizedApiUrl
  : `${normalizedApiUrl}/api`;

const request = async (path, { method = "GET", body, authenticated = true } = {}) => {
  const headers = {};
  const token = localStorage.getItem("token");

  if (path.startsWith("/readings") || path.startsWith("/reports")) {
    headers["X-Timezone-Offset"] = String(new Date().getTimezoneOffset());
  }
  if (authenticated && token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || "The request could not be completed.");
    error.status = response.status;
    throw error;
  }

  return data;
};

export const api = {
  login: (credentials) =>
    request("/auth/login", { method: "POST", body: credentials, authenticated: false }),
  signup: (details) =>
    request("/auth/signup", { method: "POST", body: details, authenticated: false }),
  getReadings: (page = 1, limit = 20, date) => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (date) {
      params.set("date", date);
    }
    return request(`/readings?${params.toString()}`);
  },
  addReading: (reading) =>
    request("/readings", { method: "POST", body: reading }),
  updateReading: (id, reading) =>
    request(`/readings/${id}`, { method: "PUT", body: reading }),
  deleteReading: (id) =>
    request(`/readings/${id}`, { method: "DELETE" }),
  getDailyReport: (date) =>
    request(`/reports/daily?date=${encodeURIComponent(date)}`),
  getMonthToDateReport: (date) =>
    request(`/reports/month-to-date?date=${encodeURIComponent(date)}`),
  getMonthlyReport: (date) =>
    request(`/reports/monthly?date=${encodeURIComponent(date)}`),
};
