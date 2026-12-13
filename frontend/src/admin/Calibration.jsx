import { useState } from "react";
import { api } from "../api.js";
import { Alert, useLoad } from "../components/ui.jsx";

export default function Calibration() {
  const { data, error, reload } = useLoad(() => api.admin.get("/calibration"), []);
  const [msg, setMsg] = useState("");

  async function apply(row) {
    setMsg("");
    try {
      const all = await api.admin.get("/questions");
      const q = all.find((x) => x.id === row.question_id);
      const { id, version, updated_at, test_cases, ...rest } = q;
      await api.admin.put("/questions/" + id, { ...rest, test_cases, difficulty: row.suggested_difficulty });
      setMsg(`Updated "${row.title}" to difficulty ${row.suggested_difficulty}`); reload();
    } catch (e) { setMsg(e.message); }
  }
  return (
    <div className="page">
      <h1>Calibration</h1>
      <p className="muted">
        Compares how candidates actually perform with the model's prediction. A positive mean residual means the question was easier than its
        difficulty value says; negative means harder. Rows are flagged when the gap is statistically clear (|z| &gt; 2).
      </p>
      <Alert>{error}</Alert><Alert kind="ok">{msg}</Alert>
      <table>
        <thead><tr><th>Question</th><th>Difficulty b</th><th>Answers</th><th>Mean residual</th><th>z</th><th>Suggested b</th><th /></tr></thead>
        <tbody>
          {(data || []).map((r) => (
            <tr key={r.question_id} className={r.flag ? "flag" : ""}>
              <td>{r.title}</td><td>{r.difficulty}</td><td>{r.n}</td><td>{r.mean_residual}</td><td>{r.z}</td>
              <td>{r.suggested_difficulty ?? "needs more data"}</td>
              <td>{r.flag && r.suggested_difficulty !== null && <button className="primary" onClick={() => apply(r)}>Apply</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
