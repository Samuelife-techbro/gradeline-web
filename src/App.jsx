import { useEffect, useMemo, useState } from "react";
import { fetchStanding } from "./api.js";
import Ruler from "./Ruler.jsx";

const STORAGE_KEY = "gradeline";
const row = (code = "", units = "", score = "") => ({ id: crypto.randomUUID(), code, units, score });
const emptyForm = () => ({
  courses: [row(), row(), row()],
  prevCgpa: "", prevUnits: "", goal: "4.50", unitsLeft: "",
});
const exampleForm = () => ({
  courses: [row("BIO 301", "3", "74"), row("CHM 305", "2", "63"), row("STA 311", "3", "58"), row("GST 301", "2", "71")],
  prevCgpa: "4.20", prevUnits: "82", goal: "4.50", unitsLeft: "60",
});

function loadForm() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved?.courses)) return { ...emptyForm(), ...saved };
  } catch { /* storage is blocked or unreadable: start fresh */ }
  return emptyForm();
}

// Half-filled rows are left out until both numbers are in.
const filled = (...values) => values.every((v) => v.trim() !== "");
function toPayload(form) {
  const courses = form.courses.filter((c) => filled(c.units, c.score));
  return {
    ids: courses.map((c) => c.id),
    body: {
      courses: courses.map((c) => ({ code: c.code, units: Number(c.units), score: Number(c.score) })),
      previous: filled(form.prevCgpa, form.prevUnits)
        ? { cgpa: Number(form.prevCgpa), units: Number(form.prevUnits) } : null,
      target: filled(form.goal, form.unitsLeft)
        ? { cgpa: Number(form.goal), unitsLeft: Number(form.unitsLeft) } : null,
    },
  };
}

function useStanding(form) {
  const [state, setState] = useState({ result: null, ids: [], error: null });
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { ids, body } = useMemo(() => toPayload(form), [form]);
  const key = JSON.stringify({ ids, body });

  useEffect(() => {
    if (!body.courses.length && !body.previous) {
      setState({ result: null, ids: [], error: null });
      return;
    }
    const controller = new AbortController();
    let slowTimer;
    const timer = setTimeout(async () => {
      slowTimer = setTimeout(() => setSlow(true), 2500);
      try {
        const result = await fetchStanding(body, controller.signal);
        setState({ result, ids, error: null });
      } catch (err) {
        if (err.name !== "AbortError") setState({ result: null, ids: [], error: err.message });
      } finally {
        clearTimeout(slowTimer);
        if (!controller.signal.aborted) setSlow(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      clearTimeout(slowTimer);
      setSlow(false);
      controller.abort();
    };
  }, [key, attempt]);

  return { ...state, slow, retry: () => setAttempt((n) => n + 1) };
}

function targetMessage(t) {
  const goal = t.cgpa.toFixed(2);
  if (t.status === "secured") return `Any result over your next ${t.unitsLeft} units keeps you at ${goal} or above.`;
  if (t.status === "out-of-reach") {
    return `${goal} is out of reach in ${t.unitsLeft} units. Straight As would take you to ${t.highestPossible.toFixed(2)}.`;
  }
  return `Average ${t.requiredAverage.toFixed(2)} over your next ${t.unitsLeft} units to finish on ${goal}.`;
}

function Field({ label, hint, ...input }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input inputMode="decimal" type="number" {...input} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

export default function App() {
  const [form, setForm] = useState(loadForm);
  const { result, ids, error, slow, retry } = useStanding(form);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(form)); } catch { /* not saved, still usable */ }
  }, [form]);

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const setCourse = (id, name) => (e) =>
    setForm((f) => ({ ...f, courses: f.courses.map((c) => (c.id === id ? { ...c, [name]: e.target.value } : c)) }));
  const removeCourse = (id) => setForm((f) => ({ ...f, courses: f.courses.filter((c) => c.id !== id) }));

  const overall = result?.overall;
  const target = result?.target;

  return (
    <main>
      <header>
        <h1>Gradeline</h1>
        <p>See where your CGPA stands on the 5-point scale, and what it takes to move it.</p>
      </header>

      <section className="standing" aria-live="polite">
        <div className="verdict">
          <strong className="cgpa">{overall?.cgpa == null ? "–.––" : overall.cgpa.toFixed(2)}</strong>
          <div>
            <h2>{overall?.classOfDegree ?? "Add a course to begin"}</h2>
            <p>
              {error ? <span className="error">{error} <button className="link" onClick={retry}>Try again</button></span>
                : slow ? "The server is waking up. The first result can take about a minute."
                : target ? targetMessage(target)
                : overall ? "Add a target and the units you have left to see the average you need."
                : "Enter the units and score for each course. Your result updates as you type."}
            </p>
          </div>
        </div>
        <Ruler cgpa={overall?.cgpa} target={target?.cgpa} />
      </section>

      <div className="columns">
        <section>
          <h2>This semester</h2>
          <table>
            <thead>
              <tr><th>Course</th><th>Units</th><th>Score</th><th>Grade</th><th><span className="sr">Remove</span></th></tr>
            </thead>
            <tbody>
              {form.courses.map((c, i) => {
                const graded = result?.courses[ids.indexOf(c.id)];
                const name = c.code || `course ${i + 1}`;
                return (
                  <tr key={c.id}>
                    <td><input value={c.code} onChange={setCourse(c.id, "code")} placeholder="e.g. BIO 301" maxLength={20} aria-label={`Code for ${name}`} /></td>
                    <td><input type="number" inputMode="numeric" min="1" max="30" value={c.units} onChange={setCourse(c.id, "units")} aria-label={`Units for ${name}`} /></td>
                    <td><input type="number" inputMode="decimal" min="0" max="100" value={c.score} onChange={setCourse(c.id, "score")} aria-label={`Score for ${name}`} /></td>
                    <td className={`grade ${graded?.grade === "F" ? "grade-f" : ""}`}>{graded?.grade ?? ""}</td>
                    <td><button className="remove" onClick={() => removeCourse(c.id)} aria-label={`Remove ${name}`}>×</button></td>
                  </tr>
                );
              })}
            </tbody>
            {result?.semester.gpa != null && (
              <tfoot>
                <tr><td>Semester GPA</td><td>{result.semester.units}</td><td></td><td colSpan={2}>{result.semester.gpa.toFixed(2)}</td></tr>
              </tfoot>
            )}
          </table>
          <div className="actions">
            <button className="primary" onClick={() => setForm((f) => ({ ...f, courses: [...f.courses, row()] }))} disabled={form.courses.length >= 60}>Add course</button>
            <button onClick={() => setForm(exampleForm())}>Fill in an example</button>
            <button onClick={() => setForm(emptyForm())}>Clear</button>
          </div>
        </section>

        <section className="side">
          <h2>Before this semester</h2>
          <div className="pair">
            <Field label="CGPA" min="0" max="5" step="0.01" value={form.prevCgpa} onChange={set("prevCgpa")} />
            <Field label="Units counted" min="1" max="400" value={form.prevUnits} onChange={set("prevUnits")} />
          </div>
          <p className="note">Leave these empty if this is your first semester.</p>
          <h2>Your target</h2>
          <div className="pair">
            <Field label="Final CGPA" min="0" max="5" step="0.01" value={form.goal} onChange={set("goal")} />
            <Field label="Units left" min="1" max="400" value={form.unitsLeft} onChange={set("unitsLeft")} />
          </div>
          <p className="note">Count the units you still have to take after this semester.</p>
        </section>
      </div>
      <footer>
        A is 70 and above, B 60, C 50, D 45, E 40. Your school's handbook has the final say on grades and classes.
      </footer>
    </main>
  );
}
