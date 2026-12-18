import katex from 'katex'
import { splitMath } from '../math.js'

// Renders question text: fractions and roots are typeset with KaTeX, and the light
// x_{sub} / x^{sup} markup becomes <sub>/<sup>. `display` uses full-size fractions.
const cache = new Map()
function tex(src, display) {
  const key = (display ? 'd|' : 'i|') + src
  let html = cache.get(key)
  if (html === undefined) {
    try {
      html = katex.renderToString(display ? src : src.replace(/\\dfrac/g, '\\frac'), { throwOnError: true, strict: 'ignore', output: 'html' })
    } catch {
      html = null
    }
    cache.set(key, html)
  }
  return html
}

function Plain({ text }) {
  const parts = []
  const re = /([_^])\{([^}]*)\}/g
  let last = 0, m, k = 0
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    parts.push(m[1] === '_' ? <sub key={k++}>{m[2]}</sub> : <sup key={k++}>{m[2]}</sup>)
    last = re.lastIndex
  }
  if (last < text.length) parts.push(text.slice(last))
  return <>{parts}</>
}

export default function Rich({ text, display = false }) {
  if (!text) return null
  return (
    <>
      {splitMath(text).map((p, i) => {
        if (p.text !== undefined) return <Plain key={i} text={p.text} />
        const html = tex(p.tex, display)
        return html
          ? <span key={i} className="mx" dangerouslySetInnerHTML={{ __html: html }} />
          : <Plain key={i} text={p.src} />
      })}
    </>
  )
}
