import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { Alert, Field } from "../components/ui.jsx";
import { ThemeToggle } from "../theme.jsx";

export default function Landing() {
  const { code: urlCode } = useParams();
  const nav = useNavigate();
  const [cfg, setCfg] = useState({ title: "Adaptive Technical Interview", allow_open_sessions: true });
  const [courses, setCourses] = useState([]);
  const [tab, setTab] = useState(urlCode ? "guest" : "signin");
  const [f, setF] = useState({ name: "", email: "", password: "", invite_code: urlCode || "", course_id: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const signedIn = localStorage.getItem("student_token");

  useEffect(() => {
    api.config().then(setCfg).catch(() => {});
    api.courses().then((c) => { setCourses(c); if (c.length) setF((x) => ({ ...x, course_id: x.course_id || String(c[0].id) })); }).catch(() => {});
  }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      if (tab === "guest") {
        const r = await api.start({ name: f.name, email: f.email, invite_code: f.invite_code.trim() || null, course_id: f.course_id ? Number(f.course_id) : null });
        localStorage.setItem("st_" + r.session_id, r.access_token);
        nav("/interview/" + r.session_id);
      } else {
        const r = tab === "register" ? await api.student.register({ name: f.name, email: f.email, password: f.password })
                                      : await api.student.login({ email: f.email, password: f.password });
        localStorage.setItem("student_token", r.token);
        localStorage.setItem("student_name", r.student.name);
        nav("/student");
      }
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  }

  return (
    <div className="landing">
      <div className="landing-top"><ThemeToggle /></div>
      <div className="hero">
        <h1>{cfg.title}</h1>
        <p>Pick a course, take an exam that adapts to your answers, and book live sessions with a mentor.</p>
        <ul className="points">
          <li>Courses: {courses.length ? courses.map((c) => `${c.icon} ${c.name}`).join(" · ") : "loading…"}</li>
          <li>Partial credit: tests passed, approach and efficiency all count, and every result comes with a confidence range.</li>
          <li>Book a live meeting with a mentor whenever you want help.</li>
        </ul>
        {signedIn && <p><Link className="button primary" to="/student">Continue to my dashboard →</Link></p>}
      </div>
      <form className="card form" onSubmit={submit}>
        <div className="tabs">
          {[["signin", "Sign in"], ["register", "Create account"], ["guest", "Guest / invite"]].map(([k, l]) => (
            <button type="button" key={k} className={tab === k ? "on" : ""} onClick={() => { setTab(k); setErr(""); }}>{l}</button>
          ))}
        </div>
        {tab !== "signin" && <Field label="Full name"><input value={f.name} onChange={set("name")} placeholder="Your name" /></Field>}
        <Field label="Email"><input type="email" value={f.email} onChange={set("email")} placeholder="you@example.com" /></Field>
        {tab !== "guest" && <Field label="Password" hint={tab === "register" ? "At least 8 characters" : ""}><input type="password" value={f.password} onChange={set("password")} /></Field>}
        {tab === "guest" && (
          <>
            <Field label={"Invite code" + (cfg.allow_open_sessions ? " (optional)" : "")}><input value={f.invite_code} onChange={set("invite_code")} placeholder="e.g. 3F9A12BC" /></Field>
            {!f.invite_code.trim() && (
              <Field label="Course">
                <select value={f.course_id} onChange={set("course_id")}>{courses.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select>
              </Field>
            )}
          </>
        )}
        <Alert>{err}</Alert>
        <button className="primary" disabled={busy}>{busy ? "Please wait…" : tab === "signin" ? "Sign in" : tab === "register" ? "Create my account" : "Begin interview"}</button>
        {tab === "guest" && <small className="muted">Guests can take an exam but can't book mentors or keep a results history. Create an account for that.</small>}
        <small className="muted">Interviewer? <Link to="/admin">Open the admin console</Link></small>
      </form>
    </div>
  );
}
