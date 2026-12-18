// Turns the plain-text formulas used in question text into LaTeX islands for KaTeX.
// Text stays text; only fractions (a/b) and roots (√x) become typeset math, with their
// operands converted (sub/superscripts, ×, −, nested fractions and roots).
// Everything else keeps the light x_{sub} / x^{sup} markup rendered by Rich.

const SUPMAP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+', 'ⁿ': 'n' }
const FN = new Set(['sin', 'cos', 'tan', 'sec', 'ln', 'log', 'exp', 'max', 'min', 'sinh', 'cosh', 'tanh'])
const STOP2 = new Set(['in', 'ft', 'of', 'to', 'is', 'at', 'by', 'or', 'on', 'as', 'if', 'be', 'mi', 'hr', 'lb', 'yd', 'kn', 'mm', 'cm', 'no', 'an', 'up', 'we', 'it', 'so', 'do', 'kg', 'km', 'ml', 'mg', 'gr', 'oz', 'de', 'vs'])
const UNIT1 = new Set(['m', 's', 'N', 'L', 'g', 'h', 'K'])
const OPS = '+−-×·*=<>≤≥±→≈'
const MULOPS = '×·*'

const LETTER = /[A-Za-zα-ωΑ-Ωϕϑ]/
const MARK = /[\u0300-\u036f]/

export function tokenize(s) {
  const t = []
  let i = 0
  while (i < s.length) {
    const c = s[i]
    let m
    if ((m = /^[_^]\{([^}]*)\}/.exec(s.slice(i)))) {
      t.push({ k: c === '_' ? 'SUB' : 'SUP', v: m[1] }); i += m[0].length; continue
    }
    if (SUPMAP[c] !== undefined && t.length && t[t.length - 1].k !== 'SP') {
      let v = ''
      while (i < s.length && SUPMAP[s[i]] !== undefined) v += SUPMAP[s[i++]]
      t.push({ k: 'SUP', v }); continue
    }
    if ((m = /^\d+(?:,\d{3})*(?:\.\d+)?|^\.\d+/.exec(s.slice(i)))) { t.push({ k: 'NUM', v: m[0] }); i += m[0].length; continue }
    if (LETTER.test(c)) {
      let v = c; i++
      while (i < s.length && (LETTER.test(s[i]) || MARK.test(s[i]) || (s[i] === "'" && !LETTER.test(s[i + 1] || '')))) v += s[i++]
      t.push({ k: 'W', v }); continue
    }
    if (/\s/.test(c)) { let v = ''; while (i < s.length && /\s/.test(s[i])) v += s[i++]; t.push({ k: 'SP', v }); continue }
    if (c === '√') { t.push({ k: 'RT', v: c }); i++; continue }
    if (c === '/') { t.push({ k: 'SL', v: c }); i++; continue }
    if (c === '(' || c === '[') { t.push({ k: 'LP', v: c }); i++; continue }
    if (c === ')' || c === ']') { t.push({ k: 'RP', v: c }); i++; continue }
    if (OPS.includes(c)) { t.push({ k: 'OP', v: c }); i++; continue }
    t.push({ k: 'P', v: c }); i++
  }
  // attach sub/superscripts to the token before them
  const out = []
  for (const x of t) {
    const prev = out[out.length - 1]
    if ((x.k === 'SUB' || x.k === 'SUP') && prev && prev.k !== 'SP') {
      prev.sub = x.k === 'SUB' ? x.v : prev.sub
      if (x.k === 'SUP') prev.sup = (prev.sup || '') + x.v
      prev.raw = (prev.raw ?? prev.v) + (x.k === 'SUB' ? `_{${x.v}}` : `^{${x.v}}`)
      continue
    }
    out.push(x)
  }
  // classify words
  for (let j = 0; j < out.length; j++) {
    const x = out[j]
    if (x.k !== 'W') continue
    const w = x.v.normalize('NFD').replace(MARK, '')
    if (FN.has(w)) x.k = 'FN'
    else if (w.length === 1) x.k = 'ID'
    else if (x.sub || x.sup) x.k = 'ID'
    else if (w.length === 2 && (STOP2.has(w) || w === 'kN')) x.k = 'PR'
    else if (w.length === 2) x.k = 'ID'
    else if (w === w.toUpperCase()) x.k = 'ID'
    else x.k = 'PR'
  }
  return out
}

const raw = x => x.raw ?? x.v
const isAtom = x => x && (x.k === 'NUM' || x.k === 'ID' || x.k === 'TEX')

function matchBack(t, j) { // t[j] is RP -> index of its LP
  let d = 0
  for (let i = j; i >= 0; i--) { if (t[i].k === 'RP') d++; else if (t[i].k === 'LP' && --d === 0) return i }
  return -1
}
function matchFwd(t, j) { // t[j] is LP -> index of its RP
  let d = 0
  for (let i = j; i < t.length; i++) { if (t[i].k === 'LP') d++; else if (t[i].k === 'RP' && --d === 0) return i }
  return -1
}

// one operand unit ending at index j (going left); returns start index or -1
function unitBack(t, j) {
  const x = t[j]
  if (!x) return -1
  if (isAtom(x)) {
    let s = j
    if (t[s - 1]?.k === 'RT') s--
    return s
  }
  if (x.k === 'RP') {
    const s = matchBack(t, j)
    if (s < 0) return -1
    if (t[s - 1]?.k === 'FN' || t[s - 1]?.k === 'RT') return s - 1
    return s
  }
  return -1
}
// one operand unit starting at index j (going right); returns end index or -1
function unitFwd(t, j) {
  const x = t[j]
  if (!x) return -1
  if (isAtom(x)) return j
  if (x.k === 'RT') return unitFwd(t, j + 1)
  if (x.k === 'FN' && t[j + 1]?.k === 'LP') return matchFwd(t, j + 1)
  if (x.k === 'LP') return matchFwd(t, j)
  return -1
}

// operands of the slash at index j: [a, b] token range, or null when it is not a math fraction
function fracSpan(t, j) {
  const spaced = t[j - 1]?.k === 'SP' && t[j + 1]?.k === 'SP'
  let a, b
  if (!spaced) {
    let i = j - 1, s
    a = -1
    while ((s = unitBack(t, i)) >= 0) { a = s; i = s - 1 }
    i = j + 1; b = -1
    let e
    while ((e = unitFwd(t, i)) >= 0) { b = e; i = e + 1 }
    if (a < 0 || b < 0) return null
    // "12 m/s": a unit after a number, not a fraction
    if (a === j - 1 && t[a].k === 'ID' && UNIT1.has(t[a].v) && t[a - 1]?.k === 'SP' && t[a - 2]?.k === 'NUM') return null
    if (t[a].k === 'NUM' && t[j + 1].k === 'ID' && b === j + 1 && UNIT1.has(t[b].v) && t[b + 1]?.k !== 'LP' && !/[A-Za-z]/.test(t[b + 1]?.v || '') && t[a - 1]?.k === 'P') return null
  } else {
    // spaced " / ": take the whole product chain on each side
    let i = j - 2, s
    a = -1
    for (;;) {
      if ((s = unitBack(t, i)) < 0) break
      a = s; i = s - 1
      if (t[i] && (isAtom(t[i]) || t[i].k === 'RP')) continue
      let k = i
      while (t[k]?.k === 'SP') k--
      if (t[k]?.k === 'OP' && MULOPS.includes(t[k].v)) { k--; while (t[k]?.k === 'SP') k--; i = k; continue }
      break
    }
    i = j + 2; b = -1
    let e
    for (;;) {
      if ((e = unitFwd(t, i)) < 0) break
      b = e; i = e + 1
      if (t[i] && (isAtom(t[i]) || t[i].k === 'LP' || t[i].k === 'RT' || t[i].k === 'FN')) continue
      let k = i
      while (t[k]?.k === 'SP') k++
      if (t[k]?.k === 'OP' && MULOPS.includes(t[k].v)) { k++; while (t[k]?.k === 'SP') k++; i = k; continue }
      break
    }
    if (a < 0 || b < 0) return null
  }
  return [a, b]
}

function rootSpan(t, j) {
  const e = unitFwd(t, j + 1)
  return e < 0 ? null : [j, e]
}

const esc = s => s.replace(/[\\{}&%$#]/g, c => '\\' + c)
function idTex(v) {
  const w = esc(v)
  return v.length >= 3 && v === v.toUpperCase() ? `\\mathrm{${w}}` : w
}
function scripts(x) {
  let s = ''
  if (x.sub) s += `_{\\mathrm{${esc(x.sub)}}}`
  if (x.sup) s += `^{${esc(x.sup)}}`
  return s
}
const OPTEX = { '×': '\\times ', '·': '\\cdot ', '*': '\\cdot ', '−': '-', '±': '\\pm ', '≤': '\\le ', '≥': '\\ge ', '≈': '\\approx ', '→': '\\to ' }

const stripParens = (t) => {
  if (t.length >= 2 && t[0].k === 'LP' && t[0].v === '(' && matchFwd(t, 0) === t.length - 1 && !t[t.length - 1].sup) return t.slice(1, -1)
  return t
}

export function texify(tokens) {
  let t = tokens.slice()
  // fractions and roots, innermost-first via left-to-right reduction
  for (let guard = 0; guard < 50; guard++) {
    let j = t.findIndex(x => x.k === 'SL')
    let jr = t.findIndex(x => x.k === 'RT')
    if (j < 0 && jr < 0) break
    if (jr >= 0 && (j < 0 || jr < j || (fracSpan(t, j) && fracSpan(t, j)[0] > jr))) {
      const sp = rootSpan(t, jr)
      if (!sp) { t[jr] = { k: 'P', v: '√' }; continue }
      const inner = stripParens(t.slice(jr + 1, sp[1] + 1))
      const last = t[sp[1]]
      const tex = `\\sqrt{${texify(inner)}}` + (last.k === 'RP' && last.sup ? `^{${esc(last.sup)}}` : '')
      t.splice(jr, sp[1] - jr + 1, { k: 'TEX', v: tex })
      continue
    }
    const sp = fracSpan(t, j)
    if (!sp) { t[j] = { k: 'P', v: '/' }; continue }
    const num = texify(stripParens(trimSp(t.slice(sp[0], j))))
    const den = texify(stripParens(trimSp(t.slice(j + 1, sp[1] + 1))))
    t.splice(sp[0], sp[1] - sp[0] + 1, { k: 'TEX', v: `\\dfrac{${num}}{${den}}` })
  }
  return t.map((x, i) => {
    switch (x.k) {
      case 'TEX': return x.v
      case 'NUM': return x.v.replace(/,/g, '{,}') + scripts(x)
      case 'ID': return idTex(x.v) + scripts(x)
      case 'FN': return `\\${['ln', 'log', 'exp', 'max', 'min', 'sin', 'cos', 'tan', 'sec', 'sinh', 'cosh', 'tanh'].includes(x.v) ? x.v : 'operatorname{' + x.v + '}'}` + scripts(x)
      case 'OP': return OPTEX[x.v] ?? x.v
      case 'LP': return x.v === '[' ? '[' : '('
      case 'RP': return (x.v === ']' ? ']' : ')') + scripts(x)
      case 'SP': return t[i - 1]?.k === 'PR' || t[i + 1]?.k === 'PR' ? '\\ ' : ' '
      case 'PR': return `\\text{${esc(x.v)}}`
      default: return esc(x.v) + scripts(x)
    }
  }).join('')
}
const trimSp = t => { let a = 0, b = t.length; while (t[a]?.k === 'SP') a++; while (b > a && t[b - 1].k === 'SP') b--; return t.slice(a, b) }

// Split a line into [{text}] and [{tex}] pieces.
export function splitMath(s) {
  if (!/[/√]/.test(s)) return [{ text: s }]
  const t = tokenize(s)
  const spans = []
  for (let j = 0; j < t.length; j++) {
    let sp = null
    if (t[j].k === 'SL') sp = fracSpan(t, j)
    else if (t[j].k === 'RT') sp = rootSpan(t, j)
    if (!sp) continue
    const last = spans[spans.length - 1]
    if (last && sp[0] <= last[1] + 1) { last[0] = Math.min(last[0], sp[0]); last[1] = Math.max(last[1], sp[1]) }
    else spans.push([...sp])
  }
  if (!spans.length) return [{ text: s }]
  // grow spans to cover unbalanced parentheses so the TeX stays well formed
  for (const sp of spans) {
    let d = 0
    for (let i = sp[0]; i <= sp[1]; i++) { if (t[i].k === 'LP') d++; else if (t[i].k === 'RP') d-- }
    while (d > 0 && sp[1] < t.length - 1) { sp[1]++; if (t[sp[1]].k === 'RP') d--; else if (t[sp[1]].k === 'LP') d++ }
    while (d < 0 && sp[0] > 0) { sp[0]--; if (t[sp[0]].k === 'LP') d++; else if (t[sp[0]].k === 'RP') d-- }
  }
  const out = []
  let i = 0
  for (const [a, b] of spans) {
    if (a > i) out.push({ text: t.slice(i, a).map(raw).join('') })
    out.push({ tex: texify(t.slice(a, b + 1)), src: t.slice(a, b + 1).map(raw).join('') })
    i = b + 1
  }
  if (i < t.length) out.push({ text: t.slice(i).map(raw).join('') })
  return out
}
