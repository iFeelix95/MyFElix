import { fmt } from '../engine.js'

const W = 600

function Arrow({ x, y1, y2, head = 7 }) {
  return (
    <g className="ld">
      <line x1={x} y1={y1} x2={x} y2={y2 - head} />
      <path d={`M${x - head * 0.65},${y2 - head} L${x + head * 0.65},${y2 - head} L${x},${y2} Z`} />
    </g>
  )
}

function BlockArrow({ x, y1, y2 }) {
  const w = 5, hw = 11, hl = 16
  return (
    <path className="blk" d={`M${x - w},${y1} H${x + w} V${y2 - hl} H${x + hw} L${x},${y2} L${x - hw},${y2 - hl} H${x - w} Z`} />
  )
}

function Support({ s, X, y }) {
  const x = X(s.x)
  if (s.t === 'fixed') {
    const left = s.x === 0
    const dir = left ? -1 : 1
    return (
      <g className="sp">
        <line x1={x} y1={y - 34} x2={x} y2={y + 34} strokeWidth="3" />
        {Array.from({ length: 7 }, (_, i) => (
          <line key={i} x1={x} y1={y - 30 + i * 10} x2={x + dir * 10} y2={y - 22 + i * 10} />
        ))}
      </g>
    )
  }
  const top = y + 5
  return (
    <g className="sp">
      <path d={`M${x},${top} L${x - 13},${top + 22} L${x + 13},${top + 22} Z`} />
      {s.t === 'roller' ? (
        <>
          <circle cx={x - 7} cy={top + 27} r="4" />
          <circle cx={x + 7} cy={top + 27} r="4" />
          <line x1={x - 18} y1={top + 32} x2={x + 18} y2={top + 32} />
        </>
      ) : (
        <line x1={x - 18} y1={top + 22} x2={x + 18} y2={top + 22} />
      )}
      {s.label && <text x={x} y={top + 50} className="lbl c">{s.label}</text>}
    </g>
  )
}

function Beam({ f }) {
  const m = 70
  const X = v => m + (v / f.L) * (W - 2 * m)
  const y = 108
  const hasDist = f.udl?.length || f.tri
  const hasSupports = f.supports?.length
  const dimY = hasSupports ? 186 : 150
  return (
    <svg viewBox={`0 -14 ${W} ${dimY + 36}`} role="img" aria-label="Beam diagram">
      {f.udl?.map((u, i) => {
        const x1 = X(u.x1), x2 = X(u.x2)
        const n = Math.max(3, Math.round((x2 - x1) / 26))
        return (
          <g key={i}>
            <line className="ld" x1={x1} y1={62} x2={x2} y2={62} />
            {Array.from({ length: n + 1 }, (_, k) => <Arrow key={k} x={x1 + ((x2 - x1) * k) / n} y1={62} y2={y - 6} head={6} />)}
            <text x={(x1 + x2) / 2} y={54} className="lbl c">{u.label}</text>
          </g>
        )
      })}
      {f.tri && (() => {
        const x1 = X(f.tri.x1), x2 = X(f.tri.x2)
        const n = Math.max(4, Math.round((x2 - x1) / 30))
        return (
          <g>
            <line className="ld" x1={x1} y1={y - 6} x2={x2} y2={58} />
            {Array.from({ length: n }, (_, k) => {
              const t = (k + 1) / n
              const yy = y - 6 - t * (y - 64)
              return t > 0.15 ? <Arrow key={k} x={x1 + (x2 - x1) * t} y1={yy} y2={y - 6} head={6} /> : null
            })}
            <text x={x2 - 6} y={50} className="lbl e">{f.tri.label}</text>
          </g>
        )
      })()}
      <rect className="bm" x={X(0)} y={y - 6} width={X(f.L) - X(0)} height="12" rx="2" />
      {f.supports?.map((s, i) => <Support key={i} s={s} X={X} y={y} />)}
      {f.loads?.map((l, i) => (
        <g key={i}>
          <BlockArrow x={X(l.x)} y1={hasDist ? 14 : 44} y2={y - 7} />
          <text x={X(l.x) + (X(l.x) > W - 110 ? -16 : 16)} y={hasDist ? 26 : 56} className={`lbl ${X(l.x) > W - 110 ? 'e' : 's'}`}>{l.label}</text>
        </g>
      ))}
      {f.moments?.map((mo, i) => {
        const x = X(mo.x), r = 22
        return (
          <g key={i} className="ld" fill="none">
            <path d={`M${x - r},${y - 4} A${r},${r} 0 1,1 ${x + r * 0.7},${y + r * 0.7}`} fill="none" />
            <path d={`M${x + r * 0.7 + 7},${y + r * 0.7 - 6} L${x + r * 0.7},${y + r * 0.7} L${x + r * 0.7 - 9},${y + r * 0.7 - 1}`} fill="none" />
            <text x={x} y={y - r - 10} className="lbl c">{mo.label}</text>
          </g>
        )
      })}
      {f.marks && (
        <g className="dim">
          {f.marks.map((v, i) => <line key={i} x1={X(v)} y1={dimY - 8} x2={X(v)} y2={dimY + 8} />)}
          <line x1={X(Math.min(...f.marks))} y1={dimY} x2={X(Math.max(...f.marks))} y2={dimY} />
          {f.marks.slice(1).map((v, i) => {
            const a = f.marks[i]
            return <text key={i} x={(X(a) + X(v)) / 2} y={dimY - 6} className="lbl c sm">{fmt(v - a)} {f.unit}</text>
          })}
        </g>
      )}
    </svg>
  )
}

function Soil({ f }) {
  const top = 24, h = 250, x0 = 40, w = 260
  const Y = d => top + (d / f.H) * h
  let d = 0
  return (
    <svg viewBox={`0 0 ${W} ${top + h + 20}`} role="img" aria-label="Soil profile">
      <line className="gs" x1={x0 - 10} y1={top} x2={x0 + w + 10} y2={top} />
      {f.layers.map((L, i) => {
        const y1 = Y(d), y2 = Y(Math.min(d + L.h, f.H))
        d += L.h
        const clay = /clay/i.test(L.name)
        return (
          <g key={i}>
            <rect x={x0} y={y1} width={w} height={y2 - y1} className={clay ? 'clay' : 'sand'} />
            <text x={x0 + w + 24} y={(y1 + y2) / 2 - 2} className="lbl">{L.name}</text>
            {L.props && <text x={x0 + w + 24} y={(y1 + y2) / 2 + 17} className="lbl sm mut">{L.props}</text>}
          </g>
        )
      })}
      {f.wt !== undefined && (
        <g className="wt">
          <line x1={x0} y1={Y(f.wt)} x2={x0 + w} y2={Y(f.wt)} strokeDasharray="6 4" />
          <path d={`M${x0 + w - 40},${Y(f.wt) - 14} l14,0 l-7,12 Z`} />
          <line x1={x0 + w - 38} y1={Y(f.wt) + 4} x2={x0 + w - 28} y2={Y(f.wt) + 4} />
        </g>
      )}
      {f.point !== undefined && (
        <g>
          <g className="dim">
            <line x1={x0 + 18} y1={top} x2={x0 + 18} y2={Y(f.point)} />
            <line x1={x0 + 10} y1={Y(f.point)} x2={x0 + 26} y2={Y(f.point)} />
          </g>
          <text x={x0 + 26} y={(top + Y(f.point)) / 2 + 5} className="lbl sm">z = {fmt(f.point)} {f.unit}</text>
          <circle cx={x0 + w / 2 + 40} cy={Y(f.point)} r="6" className="pt" />
          <text x={x0 + w / 2 + 52} y={Y(f.point) + 5} className="lbl">A</text>
        </g>
      )}
    </svg>
  )
}

function Tee({ f }) {
  const H = f.tf + f.hw
  const s = Math.min(220 / H, 300 / f.bf)
  const cx = 220, top = 30
  const bw = f.bf * s, tf = f.tf * s, tw = f.tw * s, hw = f.hw * s
  return (
    <svg viewBox={`0 0 ${W} ${top + tf + hw + 30}`} role="img" aria-label="T-section">
      <path className="sec" d={`M${cx - bw / 2},${top} h${bw} v${tf} h${-(bw - tw) / 2} v${hw} h${-tw} v${-hw} h${-(bw - tw) / 2} Z`} />
      <g className="dim">
        <line x1={cx - bw / 2} y1={top - 12} x2={cx + bw / 2} y2={top - 12} />
        <line x1={cx + bw / 2 + 16} y1={top} x2={cx + bw / 2 + 16} y2={top + tf} />
        <line x1={cx + tw / 2 + 16} y1={top + tf} x2={cx + tw / 2 + 16} y2={top + tf + hw} />
        <line x1={cx - tw / 2} y1={top + tf + hw + 14} x2={cx + tw / 2} y2={top + tf + hw + 14} />
      </g>
      <text x={cx} y={top - 18} className="lbl c sm">{fmt(f.bf)} {f.unit}</text>
      <text x={cx + bw / 2 + 24} y={top + tf / 2 + 5} className="lbl sm">{fmt(f.tf)} {f.unit}</text>
      <text x={cx + tw / 2 + 24} y={top + tf + hw / 2 + 5} className="lbl sm">{fmt(f.hw)} {f.unit}</text>
      <text x={cx + tw / 2 + 8} y={top + tf + hw + 19} className="lbl sm">{fmt(f.tw)} {f.unit}</text>
    </svg>
  )
}

export default function Figure({ fig }) {
  if (!fig) return null
  const C = { beam: Beam, soil: Soil, tee: Tee }[fig.type]
  return C ? <figure className="fig"><C f={fig} /></figure> : null
}
