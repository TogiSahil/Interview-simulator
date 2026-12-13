import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";
import { SkillBars, SkillRadar } from "../components/SkillPanel.jsx";
import { Alert, fmtDate, fmtDuration, useLoad } from "../components/ui.jsx";

export default function Report() {
  const { id } = useParams();
  const { data: r, error } = useLoad(() => api.report(id), [id]);
  if (error) return <div className="center"><Alert>{error}</Alert></div>;
  if (!r) return <div className="center muted">Loading report…</div>;

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `report-${r.session_id.slice(0, 8)}.json` });
    a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="page report">
      <div className="row between noprint">
        <Link to={localStorage.getItem("student_token") ? "/student" : "/"}>← {localStorage.getItem("student_token") ? "My dashboard" : "Home"}</Link>
        <span><button onClick={() => window.print()}>Print</button> <button className="primary" onClick={download}>Download JSON</button></span>
      </div>
      <h1>Interview report</h1>
      <p className="muted">{r.candidate_name}{r.result?.course_name ? " · " + r.result.course_name : ""} · {fmtDate(r.started_at)} – {fmtDate(r.ended_at)}</p>
      {r.result && (
        <div className="scorebox">
          <div className="card"><b>{r.result.score}%</b>Score</div>
          <div className="card"><b>{r.result.grade}</b>Grade</div>
          <div className="card"><b>{r.result.ability_score}%</b>Ability estimate</div>
          <div className="card"><b>{r.result.marks_obtained}/{r.result.marks_total}</b>Marks</div>
          <div className="card"><b>{r.result.avg_tests_passed}%</b>Tests passed</div>
          <div className="card"><b>{fmtDuration(r.result.duration_s)}</b>Time taken</div>
        </div>
      )}
      <div className="grid two">
        <div className="card"><h3>Skills</h3><SkillBars skills={r.skills} /></div>
        <div className="card"><h3>Overview</h3><SkillRadar skills={r.skills} height={260} /></div>
      </div>
      <div className="card">
        <h3>Summary</h3>
        <ul>{r.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
        <small className="muted">Score = marks earned, with harder questions counting more. Ability estimate and the skill bars come from the adaptive model; ranges show 95% credible intervals, and they stay wider when fewer questions were asked.</small>
      </div>
      <div className="card">
        <h3>Answers</h3>
        <table>
          <thead><tr><th>Question</th><th>Subject</th><th>Result</th><th>Credit</th><th>Notes</th></tr></thead>
          <tbody>
            {r.submissions.map((s, i) => (
              <tr key={i}><td>{s.question}</td><td>{s.subject}</td><td><span className={"tag " + s.verdict}>{s.verdict}</span></td>
                <td>{Math.round(s.graded_response * 100)}%</td><td>{s.faults.join(", ") || "—"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <h3>Verification</h3>
        <p className="muted">Every answer and score update is chained with SHA-256 and the final hash is signed, so a third party can replay and verify this report.</p>
        <dl className="kv">
          <dt>Engine</dt><dd>{r.ledger.engine}</dd>
          <dt>Question bank hash</dt><dd><code>{r.ledger.bank_hash}</code></dd>
          <dt>Final chain hash</dt><dd><code>{r.ledger.head_hash}</code></dd>
          <dt>Ed25519 signature</dt><dd><code>{r.ledger.signature}</code></dd>
          <dt>Public key</dt><dd><code>{r.ledger.public_key}</code></dd>
        </dl>
      </div>
    </div>
  );
}
