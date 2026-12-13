"""Runs candidate code against a question's tests in an isolated process.
SANDBOX_MODE=subprocess is for development only (resource limits, no real isolation).
SANDBOX_MODE=docker runs each submission in a short-lived container with no network."""
import json
import os
import subprocess
import sys
import tempfile
import uuid
from typing import Any, Dict, List

from .config import SANDBOX_IMAGE, SANDBOX_MODE
from .evidence import TIERS

HARNESS = r'''
import json, sys, time, io, copy, contextlib, signal, sqlite3
payload = json.load(open(sys.argv[1]))
def norm(x): return json.loads(json.dumps(x))
def key(v): return json.dumps(v, sort_keys=True)
def same(got, exp, mode):
    try: g, e = norm(got), norm(exp)
    except Exception: return False
    if mode == "sorted" and isinstance(g, list) and isinstance(e, list):
        g = sorted(g, key=key); e = sorted(e, key=key)
    return g == e
class TO(Exception): pass
def _alarm(*a): raise TO()
HAS = hasattr(signal, "SIGALRM")
if HAS: signal.signal(signal.SIGALRM, _alarm)
out = {"fatal": None, "tests": [], "stdout": ""}
buf = io.StringIO()
ns = {"__name__": "candidate"}
fn = None
with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
    try:
        exec(compile(payload["code"], "<candidate>", "exec"), ns)
        fn = ns.get(payload["function"])
        if not callable(fn): out["fatal"] = "Function '%s' is not defined." % payload["function"]; fn = None
    except BaseException as e:
        out["fatal"] = "%s: %s" % (type(e).__name__, e)
    if fn is not None:
        for i, t in enumerate(payload["tests"]):
            rec = {"index": i, "passed": False, "runtime_ms": 0.0, "error": None, "got": None}
            t0 = time.perf_counter()
            try:
                if HAS: signal.setitimer(signal.ITIMER_REAL, payload["per_test_s"])
                args = copy.deepcopy(t["args"])
                sql = t.get("setup_sql") or payload.get("setup_sql")
                if sql:
                    conn = sqlite3.connect(":memory:")
                    conn.executescript(sql)
                    args = [conn] + args
                got = fn(*args)
                if HAS: signal.setitimer(signal.ITIMER_REAL, 0)
                rec["passed"] = same(got, t["expected"], payload["compare"])
                try: rec["got"] = repr(got)[:200]
                except Exception: rec["got"] = "<unrepresentable>"
            except TO: rec["error"] = "Time limit exceeded"
            except BaseException as e: rec["error"] = "%s: %s" % (type(e).__name__, e)
            finally:
                if HAS: signal.setitimer(signal.ITIMER_REAL, 0)
            rec["runtime_ms"] = round((time.perf_counter() - t0) * 1000, 2)
            out["tests"].append(rec)
out["stdout"] = buf.getvalue()[-4000:]
sys.__stdout__.write("\n@@RESULT@@" + json.dumps(out) + "\n")
'''


def _limits(mem_mb: int, cpu_s: int):
    def apply():
        import resource
        mem = mem_mb * 1024 * 1024
        resource.setrlimit(resource.RLIMIT_AS, (mem, mem))
        resource.setrlimit(resource.RLIMIT_CPU, (cpu_s, cpu_s))
        resource.setrlimit(resource.RLIMIT_FSIZE, (1 << 20, 1 << 20))
    return apply


def run_tests(code: str, question: Dict[str, Any], tier: str) -> Dict[str, Any]:
    spec = TIERS.get(tier)
    tests: List[Dict[str, Any]] = question["test_cases"]
    if spec is None:
        return {"refused": True, "fatal": "Submission refused by the sandbox risk policy.", "tests": [], "stdout": "",
                "timed_out": False, "tier": tier}
    timeout = float(spec["timeout_s"])
    payload = {"code": code, "function": question["function_name"], "compare": question.get("compare", "exact"),
               "setup_sql": question.get("setup_sql") or "",
               "tests": [{"args": t["args"], "expected": t["expected"], "setup_sql": t.get("setup_sql")} for t in tests],
               "per_test_s": max(1.0, timeout / 2)}
    timed_out, stdout, err = False, "", ""
    with tempfile.TemporaryDirectory() as tmp:
        with open(os.path.join(tmp, "harness.py"), "w") as f:
            f.write(HARNESS)
        with open(os.path.join(tmp, "payload.json"), "w") as f:
            json.dump(payload, f)
        if SANDBOX_MODE == "docker":
            name = "sbx-" + uuid.uuid4().hex[:10]
            cmd = ["docker", "run", "--rm", "--name", name, "--network", "none", "--memory", f"{spec['mem_mb']}m",
                   "--cpus", "0.5", "--pids-limit", "64", "--read-only", "--tmpfs", "/tmp", "-v", f"{tmp}:/work:ro",
                   SANDBOX_IMAGE, "python", "-I", "/work/harness.py", "/work/payload.json"]
            kwargs: Dict[str, Any] = {}
        else:
            cmd = [sys.executable, "-I", "harness.py", "payload.json"]
            kwargs = {"cwd": tmp, "env": {"PATH": os.environ.get("PATH", ""), "PYTHONIOENCODING": "utf-8"}}
            if os.name == "posix":
                kwargs["preexec_fn"] = _limits(spec["mem_mb"] * 4, int(timeout) + 1)  # AS limit is generous: interpreter + libs
        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout + 2, **kwargs)
            stdout, err = proc.stdout, proc.stderr
        except subprocess.TimeoutExpired:
            timed_out = True
            if SANDBOX_MODE == "docker":
                subprocess.run(["docker", "kill", name], capture_output=True)
        except Exception as e:  # docker missing, etc.
            return {"refused": False, "fatal": f"Sandbox error: {e}", "tests": [], "stdout": "", "timed_out": False, "tier": tier}
    result: Dict[str, Any] = {"fatal": None, "tests": [], "stdout": ""}
    marker = stdout.rfind("@@RESULT@@")
    if marker >= 0:
        try:
            result = json.loads(stdout[marker + 10:].strip().splitlines()[0])
        except Exception:
            result["fatal"] = "Could not read the sandbox result."
    elif timed_out:
        result["fatal"] = "Time limit exceeded."
    else:
        result["fatal"] = ("The program exited without producing a result. " + err.strip()[-300:]).strip()
    got = {r["index"]: r for r in result.get("tests", [])}
    final = []
    for i in range(len(tests)):
        final.append(got.get(i) or {"index": i, "passed": False, "runtime_ms": 0.0, "got": None,
                                    "error": "Time limit exceeded" if timed_out else (result.get("fatal") or "Not run")})
    return {"refused": False, "fatal": result.get("fatal"), "tests": final, "stdout": result.get("stdout", ""),
            "timed_out": timed_out, "tier": tier}


def candidate_view(results: Dict[str, Any], tests: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Sanitised per-test view: hidden tests never reveal inputs or expected values."""
    view = []
    for t, r in zip(tests, results["tests"]):
        item = {"index": r["index"], "passed": r["passed"], "edge": bool(t.get("edge")), "hidden": bool(t.get("hidden")),
                "runtime_ms": r.get("runtime_ms", 0), "error": r.get("error")}
        if not t.get("hidden") and not r["passed"]:
            item.update(args=json.dumps(t["args"])[:200], expected=json.dumps(t["expected"])[:200], got=r.get("got"))
        view.append(item)
    return view
