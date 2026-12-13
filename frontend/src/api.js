const BASE = import.meta.env.VITE_API_URL || "";

function detail(d) {
  if (!d) return "";
  if (typeof d.detail === "string") return d.detail;
  if (Array.isArray(d.detail)) return d.detail.map((x) => `${(x.loc || []).slice(1).join(".")}: ${x.msg}`).join("; ");
  return "";
}

async function request(path, { method = "GET", body, headers = {}, raw = false } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (raw && res.ok) return res;
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const e = new Error(detail(data) || res.statusText || "Request failed");
    e.status = res.status;
    throw e;
  }
  return data;
}

const adminHeaders = () => ({ Authorization: "Bearer " + (localStorage.getItem("admin_token") || "") });
const studentHeaders = () => ({ Authorization: "Bearer " + (localStorage.getItem("student_token") || "") });
export const sessionHeaders = (id) => ({
  "X-Session-Token": localStorage.getItem("st_" + id) || "",
  ...(localStorage.getItem("student_token") ? studentHeaders() : {}),
});

async function asStudent(p, opts = {}) {
  try { return await request("/api/student" + p, { ...opts, headers: studentHeaders() }); } catch (e) {
    if (e.status === 401) window.dispatchEvent(new Event("student-expired"));
    throw e;
  }
}

export function wsUrl(path, params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") qs.set(k, String(v)); });
  const base = BASE ? BASE.replace(/^http/, "ws") : `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}`;
  const query = qs.toString();
  return `${base}${path}${query ? "?" + query : ""}`;
}

export const api = {
  config: () => request("/api/public/config"),
  courses: () => request("/api/courses"),
  start: (b) => request("/api/sessions", { method: "POST", body: b }),
  state: (id) => request(`/api/sessions/${id}`, { headers: sessionHeaders(id) }),
  run: (id, b) => request(`/api/sessions/${id}/run`, { method: "POST", body: b, headers: sessionHeaders(id) }),
  submit: (id, b) => request(`/api/sessions/${id}/submit`, { method: "POST", body: b, headers: sessionHeaders(id) }),
  report: (id) => request(`/api/sessions/${id}/report`, { headers: sessionHeaders(id) }),
  chat: (id) => request(`/api/sessions/${id}/chat`, { headers: sessionHeaders(id) }),
  sendChat: (id, text) => request(`/api/sessions/${id}/chat`, { method: "POST", body: { text }, headers: sessionHeaders(id) }),
  sendLiveCode: (id, b) => request(`/api/sessions/${id}/live-code`, { method: "POST", body: b, headers: sessionHeaders(id) }),
  liveLobby: (code) => request(`/api/live/${encodeURIComponent(code)}`),
  liveJoin: (code) => request(`/api/live/${encodeURIComponent(code)}/join`, {
    method: "POST",
    body: {},
    headers: localStorage.getItem("student_token") ? studentHeaders() : {},
  }),
  student: {
    register: (b) => request("/api/student/register", { method: "POST", body: b }),
    login: (b) => request("/api/student/login", { method: "POST", body: b }),
    me: () => asStudent("/me"),
    courses: () => asStudent("/courses"),
    startExam: (course_id) => asStudent("/exams", { method: "POST", body: { course_id } }),
    results: () => asStudent("/results"),
    mentors: (course_id = 0) => asStudent(`/mentors?course_id=${course_id}`),
    slots: (id) => asStudent(`/mentors/${id}/slots`),
    book: (b) => asStudent("/bookings", { method: "POST", body: b }),
    bookings: () => asStudent("/bookings"),
    booking: (id) => asStudent(`/bookings/${id}`),
    bookingChat: (id) => asStudent(`/bookings/${id}/chat`),
    sendBookingChat: (id, text) => asStudent(`/bookings/${id}/chat`, { method: "POST", body: { text } }),
    launchBooking: (id) => asStudent(`/bookings/${id}/launch`, { method: "POST", body: {} }),
    cancel: (id) => asStudent(`/bookings/${id}/cancel`, { method: "POST", body: {} }),
    liveInterviews: () => asStudent("/live-interviews"),
    joinLiveInterview: (id) => asStudent(`/live-interviews/${id}/join`, { method: "POST", body: {} }),
  },
  admin: {
    login: (b) => request("/api/admin/login", { method: "POST", body: b }),
    get: (p) => request("/api/admin" + p, { headers: adminHeaders() }),
    post: (p, b) => request("/api/admin" + p, { method: "POST", body: b ?? {}, headers: adminHeaders() }),
    put: (p, b) => request("/api/admin" + p, { method: "PUT", body: b, headers: adminHeaders() }),
    del: (p) => request("/api/admin" + p, { method: "DELETE", headers: adminHeaders() }),
    download: async (p, filename) => {
      const res = await request("/api/admin" + p, { headers: adminHeaders(), raw: true });
      const url = URL.createObjectURL(await res.blob());
      Object.assign(document.createElement("a"), { href: url, download: filename }).click();
      URL.revokeObjectURL(url);
    },
  },
};
