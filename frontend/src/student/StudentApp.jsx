import { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { ThemeToggle } from "../theme.jsx";
import Dashboard from "./Dashboard.jsx";
import Meetings from "./Meetings.jsx";
import Mentors from "./Mentors.jsx";
import MentorRoom from "../pages/MentorRoom.jsx";
import Results from "./Results.jsx";

export default function StudentApp() {
  const nav = useNavigate();
  const [me, setMe] = useState(null);
  const logout = () => { localStorage.removeItem("student_token"); localStorage.removeItem("student_name"); nav("/"); };
  useEffect(() => {
    if (!localStorage.getItem("student_token")) { nav("/"); return undefined; }
    api.student.me().then(setMe).catch(() => {});
    window.addEventListener("student-expired", logout);
    return () => window.removeEventListener("student-expired", logout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!me) return <div className="center muted">Loading…</div>;
  const links = [["", "Dashboard"], ["mentors", "Book a mentor"], ["meetings", "My meetings"], ["results", "My results"]];
  return (
    <>
      <header className="topnav">
        <span className="brandmark">Interview Studio</span>
        {links.map(([to, l]) => <NavLink key={to} to={"/student/" + to} end={to === ""} className={({ isActive }) => "nav" + (isActive ? " active" : "")}>{l}</NavLink>)}
        <span className="spacer" />
        <span className="muted">{me.name}</span>
        <ThemeToggle />
        <button className="ghost" onClick={logout}>Sign out</button>
      </header>
      <main className="page">
        <Routes>
          <Route index element={<Dashboard me={me} />} />
          <Route path="mentors" element={<Mentors />} />
          <Route path="meetings" element={<Meetings />} />
          <Route path="room/:id" element={<MentorRoom mode="student" />} />
          <Route path="results" element={<Results />} />
          <Route path="*" element={<Navigate to="/student" replace />} />
        </Routes>
      </main>
    </>
  );
}
