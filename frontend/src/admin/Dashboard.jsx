import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Alert, useLoad } from "../components/ui.jsx";

export default function Dashboard() {
  const { data: s, error } = useLoad(() => api.admin.get("/stats"), [], 8000);
  const cards = s ? [["Registered students", s.students], ["Exams taken", s.exams_taken], ["Active interviews", s.active_sessions],
    ["Scheduled live interviews", s.scheduled_interviews ?? 0], ["Upcoming mentor sessions", s.upcoming_bookings],
    ["Courses", s.courses], ["Questions live", s.questions], ["Open invites", s.open_invites]] : [];
  return (
    <div className="page">
      <h1>Dashboard</h1>
      <Alert>{error}</Alert>
      <div className="grid cards">{cards.map(([k, v]) => <div key={k} className="card stat"><b>{v}</b><span>{k}</span></div>)}</div>
      <div className="card">
        <h3>Everything here is editable live</h3>
        <ul>
          <li><Link to="/admin/live-interviews">Live interviews</Link>: schedule live coding interviews with real-time typing view, in-app video &amp; audio, and chat.</li>
          <li><Link to="/admin/reports">Reports</Link>: every student's exam score and marks, grade spread, per-course and per-subject averages, CSV export.</li>
          <li><Link to="/admin/courses">Courses</Link>, <Link to="/admin/subjects">Subjects</Link> and <Link to="/admin/questions">Questions</Link>: add new technical courses and change problems without touching code.</li>
          <li><Link to="/admin/mentors">Mentors</Link> and <Link to="/admin/bookings">Bookings</Link>: publish availability and follow the live-meeting bookings.</li>
          <li><Link to="/admin/invites">Invites</Link>: one-time links with a course, role profile and question limit.</li>
          <li><Link to="/admin/settings">Settings</Link>: grading scale, pass mark, marks per question, engine tuning, booking rules.</li>
        </ul>
      </div>
    </div>
  );
}
