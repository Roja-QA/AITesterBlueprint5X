import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

const PLOT_H = 150;
const AXIS_H = 22;
const LEFT = 28; // y-axis labels
const TOP = 16; // room for the value label on the tallest column

/** Clean integer ticks: 0 and up to 4 steps of 1, 2, 5, 10, 20, 50… */
function niceTicks(max) {
  const steps = [1, 2, 5];
  let step = 1;
  for (let mag = 1; ; mag *= 10) {
    const s = steps.map((b) => b * mag).find((c) => Math.ceil(max / c) <= 4);
    if (s) { step = s; break; }
  }
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  return { top, ticks };
}

/** Column with a 4px rounded top and a square base. */
function columnPath(x, y, w, h) {
  const r = Math.min(4, h, w / 2);
  if (h <= 0) return '';
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function useWidth(ref) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/**
 * Single-series column chart. Hover a column, or focus the chart and use the
 * arrow keys, to read each value; the tallest column carries a direct label.
 * data: [{ key, label (axis), title (tooltip heading), value }]
 */
export default function ColumnChart({ data, unit, ariaLabel }) {
  const wrapRef = useRef(null);
  const width = useWidth(wrapRef);
  const [active, setActive] = useState(null);
  const descId = useId();

  useEffect(() => setActive(null), [data]);

  const max = Math.max(0, ...data.map((d) => d.value));
  const { top, ticks } = niceTicks(max);
  const plotW = Math.max(width - LEFT, 0);
  const band = data.length ? plotW / data.length : 0;
  const barW = Math.min(24, Math.max(band - 2, 2) * 0.62);
  const scale = (v) => (v / top) * (PLOT_H - TOP);
  const labelEvery = Math.max(1, Math.ceil(46 / Math.max(band, 1)));
  let maxIndex = -1;
  data.forEach((d, i) => { if (d.value === max && max > 0) maxIndex = i; });

  const unitFor = (v) => `${v} ${v === 1 ? unit.one : unit.many}`;
  const onPointer = (e) => {
    const rect = wrapRef.current.getBoundingClientRect();
    const i = Math.floor((e.clientX - rect.left - LEFT) / band);
    setActive(i >= 0 && i < data.length ? i : null);
  };
  const onKey = (e) => {
    if (!data.length) return;
    const cur = active ?? data.length - 1;
    const next = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: 0, End: data.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(Math.min(Math.max(next, 0), data.length - 1));
  };

  const a = active !== null ? data[active] : null;
  const tipX = a ? LEFT + band * active + band / 2 : 0;

  return (
    <div
      ref={wrapRef}
      // Fixed height, and the SVG is positioned absolutely, so the chart never
      // props its container open: it always follows the container's width.
      className="relative w-full min-w-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      style={{ height: PLOT_H + AXIS_H }}
      tabIndex={0}
      role="group"
      aria-label={`${ariaLabel}. Use the left and right arrow keys to read each value.`}
      aria-describedby={descId}
      onPointerMove={onPointer}
      onPointerLeave={() => setActive(null)}
      onKeyDown={onKey}
      onFocus={() => setActive((v) => v ?? data.length - 1)}
      onBlur={() => setActive(null)}
    >
      {width > 0 && (
        <svg width={width} height={PLOT_H + AXIS_H} aria-hidden="true" className="absolute inset-0 block overflow-visible">
          {ticks.map((t) => {
            const y = PLOT_H - scale(t);
            return (
              <g key={t}>
                <line x1={LEFT} x2={width} y1={y} y2={y} strokeWidth="1" className="stroke-slate-200 dark:stroke-slate-800" />
                <text x={LEFT - 6} y={y} dy="0.32em" textAnchor="end" className="fill-slate-500 text-[10px] tabular-nums dark:fill-slate-400">{t}</text>
              </g>
            );
          })}
          {data.map((d, i) => {
            const h = scale(d.value);
            const x = LEFT + band * i + (band - barW) / 2;
            return (
              <g key={d.key}>
                <path
                  d={columnPath(x, PLOT_H - h, barW, h)}
                  className={i === active ? 'fill-brand-700 dark:fill-brand-300' : 'fill-brand-500 dark:fill-brand-400'}
                />
                {i === maxIndex && (
                  <text x={x + barW / 2} y={PLOT_H - h - 5} textAnchor="middle" className="fill-slate-700 text-[10px] font-semibold dark:fill-slate-200">{d.value}</text>
                )}
                {(data.length - 1 - i) % labelEvery === 0 && (
                  <text x={LEFT + band * i + band / 2} y={PLOT_H + 15} textAnchor="middle" className="fill-slate-500 text-[10px] dark:fill-slate-400">{d.label}</text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {a && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs whitespace-nowrap shadow-lg dark:border-slate-700 dark:bg-slate-800"
          style={{ left: Math.min(Math.max(tipX, 60), Math.max(width - 60, 60)), top: PLOT_H - scale(a.value) - 6 }}
        >
          <span className="block text-sm font-semibold text-slate-900 dark:text-white">{unitFor(a.value)}</span>
          <span className="text-slate-500 dark:text-slate-400">{a.title}</span>
        </div>
      )}
      <p id={descId} className="sr-only" aria-live="polite">{a ? `${a.title}: ${unitFor(a.value)}` : ''}</p>
    </div>
  );
}
