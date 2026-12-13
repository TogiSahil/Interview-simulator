import { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { Alert, Field } from "../components/ui.jsx";
import { ThemeToggle } from "../theme.jsx";
import Bookings from "./Bookings.jsx";
import Calibration from "./Calibration.jsx";
import Courses from "./Courses.jsx";
import Dashboard from "./Dashboard.jsx";
import Invites from "./Invites.jsx";
import LiveInterviews from "./LiveInterviews.jsx";
import Mentors from "./Mentors.jsx";
import MentorRoom from "../pages/MentorRoom.jsx";
import Questions from "./Questions.jsx";
import Reports from "./Reports.jsx";
import SessionDetail from "./SessionDetail.jsx";
import Sessions from "./Sessions.jsx";
import Settings from "./Settings.jsx";
import Students from "./Students.jsx";
import Subjects from "./Subjects.jsx";

function Login({ onDone }) {
  const [f, setF] = useState({ username: "admin", password: "" });
  const [err, setErr] = useState("");
  async function go(e) {
    e.preventDefault();
    try { const r = await api.admin.login(f); localStorage.setItem("admin_token", r.token); onDone(); } catch (x) { setErr(x.message); }
  }
  return (
    <div className="landing" style={{ gridTemplateColumns: "minmax(0, 420px)", justifyContent: "center" }}>
      <div className="landing-top"><ThemeToggle /></div>
      <form className="card form" onSubmit={go}>
        <h2>Admin sign in</h2>
        <Field label="Username"><input value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
        <Field label="Password"><input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoFocus /></Field>
        <Alert>{err}</Alert>
        <button className="primary">Sign in</button>
      </form>
    </div>
  );
}

export default function AdminApp() {
  const [authed, setAuthed] = useState(!!localStorage.getItem("admin_token"));
  const nav = useNavigate();
  useEffect(() => {
    const h = () => { localStorage.removeItem("admin_token"); setAuthed(false); };
    window.addEventListener("admin-expired", h);
    return () => window.removeEventListener("admin-expired", h);
  }, []);
  if (!authed) return <Login onDone={() => setAuthed(true)} />;
  const links = [["", "Dashboard"], ["live-interviews", "Live interviews"], ["sessions", "Sessions"], ["bookings", "Bookings"],
    ["reports", "Reports"], ["results-students", "Students"], ["courses", "Courses"],
    ["subjects", "Subjects"], ["questions", "Questions"], ["mentors", "Mentors"], ["invites", "Invites"],
    ["calibration", "Calibration"], ["settings", "Settings"]];
  return (
    <div className="admin">
      <nav className="side">
        <h3>Admin</h3>
        {links.map(([to, label]) => <NavLink key={to} to={"/admin/" + to} end={to === ""} className={({ isActive }) => (isActive ? "active" : "")}>{label}</NavLink>)}
        <div className="bottom">
          <ThemeToggle />
          <button className="ghost" onClick={() => { localStorage.removeItem("admin_token"); setAuthed(false); nav("/admin"); }}>Sign out</button>
        </div>
      </nav>
      <section className="content">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="live-interviews" element={<LiveInterviews />} />
          <Route path="reports" element={<Reports />} />
          <Route path="results-students" element={<Students />} />
          <Route path="sessions" element={<Sessions />} />
          <Route path="sessions/:id" element={<SessionDetail />} />
          <Route path="courses" element={<Courses />} />
          <Route path="subjects" element={<Subjects />} />
          <Route path="questions" element={<Questions />} />
          <Route path="mentors" element={<Mentors />} />
          <Route path="bookings" element={<Bookings />} />
          <Route path="bookings/:id/room" element={<MentorRoom mode="admin" />} />
          <Route path="invites" element={<Invites />} />
          <Route path="calibration" element={<Calibration />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </section>
    </div>
  );
}
