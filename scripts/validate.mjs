// Sanity checks for every question: run many random parameter sets and make sure
// each instance renders, has 4 unique choices and exactly one correct answer.
import { readFileSync, readdirSync } from 'node:fs'
import katex from 'katex'
import { instantiate } from '../src/engine.js'
import { splitMath } from '../src/math.js'

const dir = new URL('../src/data/questions/', import.meta.url)
const files = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort()
const only = process.argv[2]
let errors = 0, total = 0
const ids = new Set()
for (const f of files) {
  const qs = JSON.parse(readFileSync(new URL(`../src/data/questions/${f}.json`, import.meta.url)))
  for (const q of qs) {
    if (only && !q.id.startsWith(only)) continue
    total++
    if (ids.has(q.id)) { console.error('duplicate id', q.id); errors++ }
    ids.add(q.id)
    for (const k of ['topic', 'sub', 'diff', 'stem', 'ref']) if (q[k] === undefined) { console.error(q.id, 'missing', k); errors++ }
    const runs = q.params ? 400 : 5
    let fb = 0
    for (let s = 0; s < runs; s++) {
      try {
        const inst = instantiate(q, s * 7919 + 1)
        const text = [inst.stem, ...inst.solution, ...inst.choices.map(c => c.text)].join(' ')
        if (/NaN|undefined|Infinity|\[\[/.test(text)) throw new Error('bad text: ' + text.slice(0, 200))
        if (s < 20) for (const line of [inst.stem, ...inst.solution, ...inst.choices.map(c => c.text), q.ref]) {
          for (const p of splitMath(line || '')) if (p.tex) {
            try { katex.renderToString(p.tex, { throwOnError: true, strict: 'ignore' }) } catch (e) { throw new Error(`formula "${p.src}" does not render: ${e.message.slice(0, 80)}`) }
          }
        }
        if (inst.choices.length !== 4) throw new Error('choices ' + inst.choices.length)
        if (inst.choices.filter(c => c.correct).length !== 1) throw new Error('correct count')
        if (new Set(inst.choices.map(c => c.text)).size !== 4) throw new Error('dup choices')
        if (inst.fallbacks) fb++
      } catch (e) {
        console.error(q.id, 'seed', s, e.message); errors++; break
      }
    }
    if (fb / runs > 0.3) console.warn(`${q.id}: generic distractors used in ${Math.round(fb / runs * 100)}% of variants`)
  }
}
console.log(`${total} questions checked, ${errors} problems`)
process.exit(errors ? 1 : 0)
