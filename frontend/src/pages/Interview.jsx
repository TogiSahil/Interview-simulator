import Editor from "@monaco-editor/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import LiveChatPanel from "../components/LiveChatPanel.jsx";
import { SkillBars, SkillRadar } from "../components/SkillPanel.jsx";
import TestMatrix from "../components/TestMatrix.jsx";
import { Alert, Md, parseUtc } from "../components/ui.jsx";
import VideoCallPanel from "../components/VideoCallPanel.jsx";
import { useLiveRoom } from "../hooks/useLiveRoom.js";
import { defineMonacoThemes, ThemeToggle, useTheme } from "../theme.jsx";

const FAULTS = {
  off_by_one_or_edge_case: "Your approach looks right, but edge cases (empty input, single item, boundaries) failed.",
  wrong_approach: "The approach may not suit this problem. Reconsider the data structure or technique.",
  correct_but_inefficient: "Correct answers, but the solution is slower than expected. Look for a faster method.",
  time_limit: "A test ran out of time. Check for repeated work or an infinite loop.",
  incomplete: "The code did not run. Check the syntax.",
  blank: "Nothing was submitted for this question.",
};
const fresh = () => ({ start: Date.now(), last: Date.now(), maxPause: 0, edits: 0, paste: 0, pasteEvents: 0, blur: 0, runs: 0 });
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function Interview() {
  const { id } = useParams();
  const nav = useNavigate();
  const [state, setState] = useState(null);
  const [code, setCode] = useState("");
  const [out, setOut] = useState(null);       // latest run output
  const [review, setReview] = useState(null); // result of the last submission
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [now, setNow] = useState(Date.now());
  const [rightTab, setRightTab] = useState("skills"); // "live" | "skills"
  const [seenMsgs, setSeenMsgs] = useState(0);
  const theme = useTheme();
  const tel = useRef(fresh());
  const startedAt = useRef(Date.now());
  const editorRef = useRef(null);
  const cursorRef = useRef({ lineNumber: 1, column: 1 });
  const codeRef = useRef("");
  const qIdRef = useRef(null);
  const tabInitRef = useRef(false);

  const authParams = useMemo(() => ({
    token: localStorage.getItem("st_" + id) || "",
    student_token: localStorage.getItem("student_token") || "",
  }), [id]);

  const room = useLiveRoom({
    kind: "session",
    id,
    role: "candidate",
    authParams,
    enabled: Boolean(state),
  });

  const load = useCallback(async () => {
    try {
      const s = await api.state(id);
      if (s.status === "completed") return nav("/report/" + id, { replace: true });
      setState(s);
      const initialCode = s.question.starter_code;
      setCode(initialCode);
      codeRef.current = initialCode;
      qIdRef.current = s.question.id;
      setOut(null);
      tel.current = fresh();
      startedAt.current = parseUtc(s.started_at).getTime();
      if (!tabInitRef.current) {
        tabInitRef.current = true;
        if (s.is_live_proctored || !s.show_skills) setRightTab("live");
      }
    } catch (e) { setErr(e.status === 404 ? "This interview session was not found on this device." : e.message); }
  }, [id, nav]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  // Push initial / current code snapshot once WebSocket connects
  useEffect(() => {
    if (room.connected && qIdRef.current) {
      room.sendCode({
        question_id: qIdRef.current,
        code: codeRef.current,
        cursor_line: cursorRef.current.lineNumber,
        cursor_col: cursorRef.current.column,
      }, true);
    }
  }, [room.connected, room.sendCode]);

  // Track unread chat messages when viewing the Skills tab
  useEffect(() => {
    if (rightTab === "live") {
      setSeenMsgs(room.messages.length);
    }
  }, [rightTab, room.messages.length]);

  const unread = rightTab === "live" ? 0 : Math.max(0, room.messages.length - seenMsgs);
  const interviewers = room.otherPeers.filter((p) => p.role === "interviewer");

  function onMount(editor) {
    editorRef.current = editor;
    editor.onDidChangeModelContent(() => {
      const n = Date.now(), t = tel.current;
      t.maxPause = Math.max(t.maxPause, n - t.last); t.last = n; t.edits += 1;
    });
    editor.onDidChangeCursorPosition((e) => {
      cursorRef.current = e.position;
      if (qIdRef.current) {
        room.sendCode({
          question_id: qIdRef.current,
          code: codeRef.current,
          cursor_line: e.position.lineNumber,
          cursor_col: e.position.column,
        });
      }
    });
    editor.onDidPaste((e) => {
      tel.current.paste += editor.getModel().getValueInRange(e.range).length; tel.current.pasteEvents += 1;
    });
    editor.onDidBlurEditorText(() => { tel.current.blur += 1; });
  }

  function handleCodeChange(val) {
    const nextCode = val ?? "";
    setCode(nextCode);
    codeRef.current = nextCode;
    const pos = editorRef.current?.getPosition() || cursorRef.current;
    if (qIdRef.current) {
      room.sendCode({
        question_id: qIdRef.current,
        code: nextCode,
        cursor_line: pos.lineNumber,
        cursor_col: pos.column,
      });
    }
  }

  async function run() {
    setBusy("run"); setErr(""); tel.current.runs += 1;
    try { setOut(await api.run(id, { question_id: state.question.id, code })); } catch (e) { setErr(e.message); } finally { setBusy(""); }
  }

  async function submit() {
    if (!window.confirm("Submit this answer? You can't change it afterwards.")) return;
    setBusy("submit"); setErr("");
    const t = tel.current;
    try {
      const r = await api.submit(id, {
        question_id: state.question.id, code,
        telemetry: { duration_s: (Date.now() - t.start) / 1000, pause_ms_max: t.maxPause, edit_count: t.edits, paste_chars: t.paste,
                     paste_events: t.pasteEvents, focus_losses: t.blur, runs_before_submit: t.runs },
      });
      setReview(r);
    } catch (e) { setErr(e.message); } finally { setBusy(""); }
  }

  function next() {
    if (review.finished) return nav("/report/" + id);
    const nextQ = review.next_question;
    setState((s) => ({ ...s, question: nextQ, beliefs: review.beliefs ?? s.beliefs, answered: s.answered + 1, rationale: review.rationale }));
    setCode(nextQ.starter_code);
    codeRef.current = nextQ.starter_code;
    qIdRef.current = nextQ.id;
    cursorRef.current = { lineNumber: 1, column: 1 };
    room.sendCode({ question_id: nextQ.id, code: nextQ.starter_code, cursor_line: 1, cursor_col: 1 }, true);
    setOut(null); setReview(null); tel.current = fresh();
  }

  if (err && !state) return <div className="center"><Alert>{err}</Alert></div>;
  if (!state) return <div className="center muted">Loading your interview…</div>;
  const q = state.question;
  const elapsed = Math.max(0, Math.floor((now - startedAt.current) / 1000));
  const failed = review?.result.tests.filter((t) => !t.passed).length ?? 0;

  return (
    <div className="interview">
      <header className="bar">
        <strong>{state.title}{state.course ? " · " + state.course : ""}</strong>
        {state.is_live_proctored && <span className="tag active">Live interview</span>}
        <span className="muted">Question {state.answered + 1} of up to {state.n_max}</span>
        <span className="progress"><i style={{ width: `${(state.answered / state.n_max) * 100}%` }} /></span>
        {interviewers.length > 0 && (
          <button
            type="button"
            className="presence-pill online"
            onClick={() => setRightTab("live")}
            title="Interviewer is watching live — click to open call & chat"
          >
            <span className="dot live" /> {interviewers[0].name} watching
            {room.remoteInCall.length > 0 && !room.inCall ? " · In call" : ""}
          </button>
        )}
        <span className="timer">⏱ {mmss(elapsed)}</span>
        <ThemeToggle />
      </header>

      <aside className="pane left">
        <span className="tag">{q.subject}</span>
        <h2>{q.title}</h2>
        <Md text={q.prompt} />
        {q.examples?.length > 0 && (
          <>
            <h4>Examples</h4>
            {q.examples.map((e, i) => (
              <pre key={i} className="example">{`${q.function_name}(${e.args.map((a) => JSON.stringify(a)).join(", ")}) → ${JSON.stringify(e.expected)}`}</pre>
            ))}
          </>
        )}
        {q.schema && (
          <details className="schema" open>
            <summary>Database schema and sample data</summary>
            <pre className="example">{q.schema}</pre>
          </details>
        )}
        <small className="muted">{q.n_tests} tests, including hidden ones.</small>
      </aside>

      <main className="pane center-pane">
        <div className="editor">
          <Editor height="100%" defaultLanguage="python" theme={theme === "dark" ? "sim-dark" : "sim-light"} beforeMount={defineMonacoThemes}
                  value={code} onChange={handleCodeChange} onMount={onMount}
                  options={{ minimap: { enabled: false }, fontSize: 14, automaticLayout: true, scrollBeyondLastLine: false, tabSize: 4 }} />
        </div>
        <div className="actions">
          <button onClick={run} disabled={!!busy || !!review}>{busy === "run" ? "Running…" : "▶ Run tests"}</button>
          <button className="primary" onClick={submit} disabled={!!busy || !!review}>{busy === "submit" ? "Submitting…" : "Submit answer"}</button>
          <small className="muted" style={{ marginLeft: "auto" }}>
            {room.connected ? (interviewers.length > 0 ? "Live sync active" : "Connected") : "Connecting…"}
          </small>
          <Alert>{err}</Alert>
        </div>
        <div className="terminal">
          {!out && <span className="muted">Run your tests to see the results here.</span>}
          {out && (
            <>
              <div><strong>{out.passed}/{out.total} tests passed</strong></div>
              {out.fatal && <pre className="detail">{out.fatal}</pre>}
              <TestMatrix tests={out.tests} />
              {out.stdout && <pre className="stdout">{out.stdout}</pre>}
            </>
          )}
        </div>
      </main>

      <aside className="pane right live-side">
        <div className="tabs right-tabs">
          <button type="button" className={rightTab === "live" ? "on" : ""} onClick={() => setRightTab("live")}>
            Live call &amp; chat
            {room.inCall && <span className="dot live" style={{ marginLeft: 6 }} />}
            {unread > 0 && <span className="badge-count">{unread}</span>}
          </button>
          <button type="button" className={rightTab === "skills" ? "on" : ""} onClick={() => setRightTab("skills")}>
            Skill profile
          </button>
        </div>

        {/* Keep VideoCallPanel mounted when inCall so switching tabs never drops the call */}
        <div style={{ display: rightTab === "live" ? "flex" : "none" }} className="live-side-body">
          <VideoCallPanel room={room} selfLabel={state.candidate_name || "You"} compact />
          <div className="chat-section">
            <div className="row between" style={{ marginBottom: 6 }}>
              <strong style={{ fontSize: ".9em" }}>Interview chat</strong>
              <small className="muted">{interviewers.length > 0 ? `${interviewers[0].name} online` : "Interviewer offline"}</small>
            </div>
            <LiveChatPanel
              messages={room.messages}
              onSend={room.sendChat}
              selfRole="candidate"
              disabled={!room.connected}
              placeholder="Message your interviewer…"
            />
          </div>
        </div>

        {rightTab === "skills" && (
          <div className="skills-side-body">
            {room.inCall && (
              <div className="alert ok" style={{ marginTop: 0, padding: "6px 10px", fontSize: ".85em" }}>
                Call is active in the background. <button type="button" className="ghost small-btn" onClick={() => setRightTab("live")}>Return to call</button>
              </div>
            )}
            {state.show_skills ? (
              <>
                <h3>Your skill profile</h3>
                <SkillBars skills={state.beliefs} />
                <SkillRadar skills={state.beliefs} />
                <small className="muted">Updated after every answer. Wider ranges mean less evidence so far.</small>
              </>
            ) : <p className="muted">Your results will be shown when the interview finishes.</p>}
            {state.rationale && <div className="why"><strong>Why this question?</strong><p>{state.rationale}</p></div>}
          </div>
        )}
      </aside>

      {review && (
        <div className="modal-back">
          <div className="modal">
            <h3>{review.result.verdict === "pass" ? "All tests passed 🎉" : review.result.verdict === "partial" ? "Partly correct" : "Not quite"}</h3>
            <p>{review.result.tests.length - failed} of {review.result.tests.length} tests passed.</p>
            {review.result.faults.map((f) => <p key={f} className="hint">💡 {FAULTS[f] || f}</p>)}
            {review.result.fatal && <pre className="detail">{review.result.fatal}</pre>}
            <TestMatrix tests={review.result.tests} />
            {review.rationale && !review.finished && <p className="muted">{review.rationale}</p>}
            {review.finished && <p><strong>Interview complete</strong> ({review.finish_reason}).</p>}
            <button className="primary" onClick={next}>{review.finished ? "View my report" : "Next question →"}</button>
          </div>
        </div>
      )}
    </div>
  );
}
