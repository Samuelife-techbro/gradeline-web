const BANDS = [
  { name: "Third", from: 1.5, to: 2.4 },
  { name: "2:2", from: 2.4, to: 3.5 },
  { name: "2:1", from: 3.5, to: 4.5 },
  { name: "First", from: 4.5, to: 5 },
];
const pct = (n) => `${(n / 5) * 100}%`;

export default function Ruler({ cgpa, target }) {
  const label = [
    cgpa == null ? "No CGPA yet" : `CGPA ${cgpa.toFixed(2)} out of 5`,
    target != null && `target ${target.toFixed(2)}`,
  ].filter(Boolean).join(", ");

  return (
    <div className="ruler" role="img" aria-label={label}>
      {BANDS.map((b) => (
        <span
          key={b.name}
          className={`band ${cgpa != null && cgpa >= b.from && (cgpa < b.to || b.to === 5) ? "band-on" : ""}`}
          style={{ left: pct(b.from), width: pct(b.to - b.from) }}
        >
          {b.name}
        </span>
      ))}
      <div className="ticks">
        {Array.from({ length: 51 }, (_, i) => (
          <i key={i} className={i % 10 === 0 ? "tick-long" : i % 5 === 0 ? "tick-mid" : ""} style={{ left: pct(i / 10) }} />
        ))}
      </div>
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <span key={n} className="tick-number" style={{ left: pct(n) }}>{n}</span>
      ))}
      {target != null && <span className="mark mark-target" style={{ left: pct(target) }} />}
      {cgpa != null && <span className="mark mark-now" style={{ left: pct(cgpa) }} />}
    </div>
  );
}
