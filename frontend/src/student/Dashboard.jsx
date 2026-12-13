import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { Alert, fmtDate, useLoad } from "../components/ui.jsx";
import JoinButton from "./JoinButton.jsx";

export default function Dashboard({ me }) {
  const nav = useNavigate();
  const courses = useLoad(() => api.student.courses(), []);
  const bookings = useLoad(() => api.student.bookings(), []);
  const scheduled = useLoad(() => api.student.liveInterviews(), []);
  const results = useLoad(() => api.student.results(), []);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(0);

  async function start(c) {
    setBusy(c.id); setErr("");
    try {
      const r = await api.student.startExam(c.id);
      localStorage.setItem("st_" + r.session_id, r.access_token);
      nav("/interview/" + r.session_id);
    } catch (e) { setErr(e.message); } finally { setBusy(0); }
  }
  async function joinScheduled(si) {
    setErr("");
    try {
      const r = await api.student.joinLiveInterview(si.id);
      localStorage.setItem("st_" + r.session_id, r.access_token);
      nav("/interview/" + r.session_id);
    } catch (e) { setErr(e.message); }
  }
  const upcoming = (bookings.data || []).filter((b) => b.status === "booked" && new Date(b.end_at) > new Date()).reverse().slice(0, 3);
  const upcomingLive = (scheduled.data || []).filter((si) => si.status === "live" || (si.status === "scheduled" && new Date(si.end_at) > new Date())).slice(0, 3);

  return (
    <>
      <h1>Welcome, {me.name.split(" ")[0]}</h1>
      <h3>Choose a course</h3>
      <Alert>{err || courses.error}</Alert>
      <div className="grid cards">
        {(courses.data || []).map((c) => (
          <div key={c.id} className="card course-card">
            <span className="icon">{c.icon}</span>
            <h3>{c.name}</h3>
            <p className="muted grow">{c.description}</p>
            <div>{c.subjects.map((s) => <span key={s} className="tag" style={{ marginRight: 4 }}>{s}</span>)}</div>
            <small className="muted">{c.n_questions} questions in the bank{c.attempts ? ` · ${c.attempts} attempt${c.attempts > 1 ? "s" : ""} · best ${c.best_score}%` : ""}</small>
            <button className="primary" disabled={busy === c.id} onClick={() => start(c)}>
              {c.active_session_id ? "Resume exam" : c.attempts ? "Retake exam" : "Start exam"}
            </button>
          </div>
        ))}
      </div>
      <div className="grid two">
        <div className="card">
          <div className="row between"><h3>Upcoming live sessions</h3><Link to="/student/mentors">Book one →</Link></div>
          {upcomingLive.length === 0 && upcoming.length === 0 && <p className="muted">Nothing scheduled. Book a mentor chat or live coding interview.</p>}
          {upcomingLive.map((si) => (
            <div key={"si-" + si.id} className="row between" style={{ margin: "8px 0" }}>
              <span>
                <span className="tag active" style={{ marginRight: 6 }}>Live interview</span>
                <strong>{si.course}</strong>
                <br /><small className="muted">{fmtDate(si.scheduled_at)} · with {si.interviewer_name}</small>
              </span>
              {si.can_join_now || si.status === "live" ? (
                <button className="primary" onClick={() => joinScheduled(si)}>Join live interview</button>
              ) : (
                <Link className="button" to="/student/meetings">Details</Link>
              )}
            </div>
          ))}
          {upcoming.map((b) => (
            <div key={b.id} className="row between" style={{ margin: "8px 0" }}>
              <span>
                {b.session_type === "live_interview" && <span className="tag active" style={{ marginRight: 6 }}>Live interview</span>}
                <strong>{b.mentor_name}</strong><br /><small className="muted">{fmtDate(b.start_at)}{b.topic ? " · " + b.topic : ""}</small>
              </span>
              <JoinButton b={b} onError={setErr} />
            </div>
          ))}
        </div>
        <div className="card">
          <div className="row between"><h3>Recent results</h3><Link to="/student/results">All results →</Link></div>
          {(results.data || []).length === 0 && <p className="muted">No exams taken yet. Pick a course above to start.</p>}
          {(results.data || []).slice(0, 3).map((r) => (
            <div key={r.id} className="row between" style={{ margin: "8px 0" }}>
              <span><strong>{r.course_name}</strong><br /><small className="muted">{fmtDate(r.completed_at)}</small></span>
              <span><span className={"tag " + r.grade}>{r.grade}</span> <strong>{r.score}%</strong> · <Link to={"/report/" + r.session_id}>Report</Link></span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
