// Question engine: turns a question template (JSON) into a concrete instance.
// Numeric questions carry parameter ranges, so every attempt can get fresh numbers.

const D2R = Math.PI / 180
export const helpers = {
  sqrt: Math.sqrt, abs: Math.abs, min: Math.min, max: Math.max, pow: Math.pow,
  exp: Math.exp, ln: Math.log, log10: Math.log10, pi: Math.PI,
  sind: d => Math.sin(d * D2R), cosd: d => Math.cos(d * D2R), tand: d => Math.tan(d * D2R),
  asind: x => Math.asin(x) / D2R, acosd: x => Math.acos(x) / D2R, atand: x => Math.atan(x) / D2R,
  atan2d: (y, x) => Math.atan2(y, x) / D2R,
  round: (x, n = 0) => Math.round(x * 10 ** n) / 10 ** n,
  ceil: Math.ceil, floor: Math.floor,
}

const cache = new Map()
export function ev(expr, scope) {
  if (typeof expr === 'number') return expr
  const keys = Object.keys(scope)
  const key = keys.join(',') + '|' + expr
  let f = cache.get(key)
  if (!f) {
    f = new Function(...keys, `"use strict";return (${expr});`)
    cache.set(key, f)
  }
  return f(...keys.map(k => scope[k]))
}

export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hash(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
  return h >>> 0
}

export function fmt(v, dec) {
  if (typeof v === 'string') return v
  if (typeof v === 'boolean') return String(v)
  if (dec === undefined) {
    const p = Number(v.toPrecision(4))
    return p.toLocaleString('en-US', { maximumFractionDigits: 4 })
  }
  const s = v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })
  return s === '-0' || /^-0\.0*$/.test(s) ? s.slice(1) : s
}

// "[[expr|dec]]" placeholders
export function fill(text, scope) {
  return text.replace(/\[\[([^\]]+)\]\]/g, (_, body) => {
    const i = body.lastIndexOf('|')
    const hasDec = i > -1 && /^\s*\d+\s*$/.test(body.slice(i + 1))
    const expr = hasDec ? body.slice(0, i) : body
    return fmt(ev(expr, scope), hasDec ? Number(body.slice(i + 1)) : undefined)
  })
}

function sample(params, r) {
  const out = {}
  for (const [k, [min, max, step]] of Object.entries(params || {})) {
    const n = Math.round((max - min) / step)
    out[k] = Number((min + step * Math.floor(r() * (n + 1))).toFixed(6))
  }
  return out
}

function buildScope(q, r) {
  for (let tries = 0; tries < 200; tries++) {
    const scope = { ...helpers, ...sample(q.params, r) }
    for (const [k, e] of Object.entries(q.calc || {})) scope[k] = ev(e, scope)
    if (!q.where || ev(q.where, scope)) return scope
  }
  throw new Error(`No valid parameter set for ${q.id}`)
}

function shuffle(arr, r) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function fillFig(fig, scope) {
  if (Array.isArray(fig)) return fig.map(f => (typeof f === 'string' ? ev(f, scope) : fillFig(f, scope)))
  if (fig && typeof fig === 'object') {
    const o = {}
    for (const [k, v] of Object.entries(fig)) {
      if (k === 'label' || k === 'name' || k === 'props') o[k] = fill(v, scope)
      else if (typeof v === 'string' && k !== 't' && k !== 'type' && k !== 'unit') o[k] = ev(v, scope)
      else o[k] = fillFig(v, scope)
    }
    return o
  }
  return fig
}

const FALLBACK = [1.25, 0.8, 1.5, 0.67, 2, 0.5, 1.1, 0.9]

// seed: number. Same (question, seed) always yields the same instance.
export function instantiate(q, seed) {
  const r = rng(seed ^ hash(q.id))
  const scope = buildScope(q, r)
  const unit = q.unit ? ` ${q.unit}` : ''
  let choices, fallbacks = 0
  if (q.choices) {
    const raw = q.choices.map((c, i) => ({ text: fill(c, scope), correct: i === (q.correct ?? 0) }))
    choices = q.keepOrder ? raw : shuffle(raw, r)
  } else {
    const ans = ev(q.answer, scope)
    const seen = new Set()
    const list = []
    const push = (v, correct) => {
      if (!Number.isFinite(v)) return
      const text = q.unit === '$' ? (v < 0 ? '−$' + fmt(-v, q.dec) : '$' + fmt(v, q.dec)) : fmt(v, q.dec) + unit
      if (seen.has(text)) return
      seen.add(text)
      list.push({ v, text, correct })
    }
    push(ans, true)
    for (const w of q.wrong) if (list.length < 4) push(ev(w, scope), false)
    fallbacks = 4 - list.length
    for (const f of FALLBACK) if (list.length < 4) push(ans * f, false)
    const step = 10 ** -(q.dec ?? 2)
    for (const k of [1, -1, 2, -2, 3, -3, 5, -5]) if (list.length < 4) push(ans + k * Math.max(step, Math.abs(ans) * 0.05), false)
    list.sort((a, b) => a.v - b.v)
    choices = list.map(({ text, correct }) => ({ text, correct }))
  }
  return {
    id: q.id,
    seed,
    stem: fill(q.stem, scope),
    choices,
    answerIndex: choices.findIndex(c => c.correct),
    solution: (q.solution || []).map(s => fill(s, scope)),
    fig: q.fig ? fillFig(q.fig, scope) : null,
    note: q.note ? fill(q.note, scope) : null,
    fallbacks: fallbacks || 0,
  }
}
