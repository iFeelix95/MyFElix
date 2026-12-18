import { useEffect, useMemo, useRef, useState } from 'react'
import { QUESTIONS, questionById } from './data/questions/index.js'
import { TOPICS, topicById, EXAM } from './data/topics.js'
import { instantiate } from './engine.js'
import { load, save, resetAll, accuracyBy, missedIds } from './store.js'
import Rich from './components/Rich.jsx'
import Figure from './components/Figure.jsx'

const LETTERS = ['A', 'B', 'C', 'D']
const SEC_PER_Q = Math.round((EXAM.minutes * 60) / EXAM.questions) // ≈ 175 s, the real exam pace
const pct = (ok, n) => (n ? Math.round((ok / n) * 100) : null)
const clock = s => {
  s = Math.max(0, Math.round(s))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0')
}
const shuffle = a => {
  a = [...a]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const subsOf = topic => [...new Set(QUESTIONS.filter(q => q.topic === topic).map(q => q.sub))]
const tone = p => (p === null ? 'none' : p >= 70 ? 'good' : p >= 50 ? 'mid' : 'low')

// ---------- session building ----------
function buildSession({ mode, topics, subs, count, source, fresh, attempts }) {
  let pool = QUESTIONS.filter(q => topics.includes(q.topic) && (!subs?.length || subs.includes(q.sub)))
  if (source === 'missed') {
    const miss = new Set(missedIds(attempts))
    pool = pool.filter(q => miss.has(q.id))
  } else if (source === 'new') {
    const seen = new Set(attempts.map(a => a.id))
    pool = pool.filter(q => !seen.has(q.id))
  } else if (source === 'weak') {
    const acc = accuracyBy(attempts, 'sub')
    const score = q => {
      const a = acc[q.sub]
      return (a ? a.ok / a.n : 0.5) + Math.random() * 0.25
    }
    pool = [...pool].sort((a, b) => score(a) - score(b))
  }
  if (source !== 'weak') pool = shuffle(pool)
  const picked = pool.slice(0, count)
  if (!picked.length) return null
  const items = (mode === 'exam' ? shuffle(picked) : picked).map(q => ({
    qid: q.id,
    seed: fresh ? (Math.random() * 2 ** 31) | 0 : 1,
  }))
  return {
    id: Date.now().toString(36),
    mode,
    items,
    answers: {},
    checked: {},
    flags: {},
    times: {},
    idx: 0,
    started: Date.now(),
    elapsed: 0,
    limit: mode === 'exam' ? items.length * SEC_PER_Q : null,
    done: false,
  }
}

// ---------- small pieces ----------
function Bar({ value, tone: t }) {
  return (
    <div className="bar" aria-hidden="true">
      <span className={t} style={{ width: `${value ?? 0}%` }} />
    </div>
  )
}

function Header({ view, go, active }) {
  const nav = [
    ['home', 'Dashboard'],
    ['setup', 'Practice'],
    ['stats', 'Progress'],
  ]
  return (
    <header className="top">
      <div className="wrap toprow">
        <button className="brand" onClick={() => go('home')} aria-label="MyFElix home">
          <span className="mark">FE</span>
          <span>My<b>FE</b>lix</span>
        </button>
        <nav>
          {nav.map(([k, label]) => (
            <button key={k} className={view === k ? 'on' : ''} onClick={() => go(k)}>{label}</button>
          ))}
          {active && !active.done && view !== 'session' && (
            <button className="resume" onClick={() => go('session')}>
              Resume {active.mode === 'exam' ? 'exam' : 'set'}
            </button>
          )}
        </nav>
      </div>
    </header>
  )
}

// ---------- dashboard ----------
function Home({ data, start, go }) {
  const byTopic = accuracyBy(data.attempts, 'topic')
  const total = data.attempts.length
  const ok = data.attempts.filter(a => a.ok).length
  const missed = missedIds(data.attempts).length
  const avgSec = total ? data.attempts.reduce((s, a) => s + (a.sec || 0), 0) / total : 0
  const pilot = TOPICS.filter(t => t.pilot).map(t => t.id)
  const seen = new Set(data.attempts.map(a => a.id)).size

  return (
    <main className="wrap home">
      <section className="hero">
        <div className="intro">
          <span className="eyebrow"><i />All 14 FE Civil knowledge areas</span>
          <h1>FE Civil practice, <span className="g">one question at a time.</span></h1>
          <p className="lead">
            {QUESTIONS.length} original exam-style problems with fresh numbers on every attempt, worked solutions and
            Reference Handbook pointers. Practice untimed, or sit a timed block at the real exam pace of about{' '}
            {Math.round(SEC_PER_Q / 6) / 10} minutes per question.
          </p>
          <div className="kpis">
            <div><b>{total ? pct(ok, total) + '%' : '–'}</b><span>accuracy</span></div>
            <div><b>{seen}/{QUESTIONS.length}</b><span>questions seen</span></div>
            <div><b>{total ? clock(avgSec) : '–'}</b><span>avg. time (target {clock(SEC_PER_Q)})</span></div>
          </div>
          <div className="starts">
            <button className="btn pri" onClick={() => start({ mode: 'practice', topics: pilot, count: 10, source: total ? 'weak' : 'all' })}>
              {total ? 'Drill my weak spots' : 'Start 10 practice questions'}
            </button>
            <button className="btn" onClick={() => start({ mode: 'exam', topics: pilot, count: 30, source: 'all' })}>
              Timed block · 30 Q
            </button>
            <button className="btn" disabled={!missed} onClick={() => start({ mode: 'practice', topics: pilot, count: 20, source: 'missed' })}>
              Redo mistakes{missed ? ` (${missed})` : ''}
            </button>
          </div>
          <div className="facts">
            <h3>Exam day, in numbers</h3>
            <ul>
              <li><b>{EXAM.questions}</b> questions</li>
              <li><b>5 h 20 min</b> of exam time</li>
              <li><b>1</b> resource: the searchable FE Reference Handbook</li>
              <li><b>0</b> penalty for guessing, so never leave a blank</li>
            </ul>
          </div>
        </div>

        <div className="areas" aria-label="FE Civil knowledge areas">
          <div className="areas-h">
            <span>Knowledge area</span>
            <span>Exam share</span>
            <span>You</span>
          </div>
          {TOPICS.map((t, i) => {
            const a = byTopic[t.id]
            const p = a ? pct(a.ok, a.n) : null
            const n = QUESTIONS.filter(q => q.topic === t.id).length
            return (
              <button
                key={t.id}
                className={`area ${t.pilot ? '' : 'soon'}`}
                style={{ '--i': i }}
                disabled={!t.pilot}
                onClick={() => go('setup', { topics: [t.id] })}
              >
                <span className="an">
                  {t.name}
                  <small>{t.pilot ? `${n} questions` : 'coming soon'}</small>
                </span>
                <span className="share">
                  <Bar value={(t.max / 15) * 100} tone="share" />
                  <small>{t.min}–{t.max}</small>
                </span>
                <span className={`you ${tone(p)}`}>{p === null ? '–' : p + '%'}</span>
              </button>
            )
          })}
        </div>
      </section>

      {data.sessions.length > 0 && (
        <section className="recent">
          <h2>Recent sets</h2>
          <div className="rows">
            {data.sessions.slice(-5).reverse().map(s => (
              <div key={s.id} className="row">
                <span>{new Date(s.ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                <span>{s.mode === 'exam' ? 'Timed block' : 'Practice'} · {s.n} Q</span>
                <span className={tone(pct(s.ok, s.n))}><b>{pct(s.ok, s.n)}%</b></span>
                <span className="mut">{clock(s.secs)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  )
}

// ---------- practice setup ----------
function Setup({ data, start, preset }) {
  const pilot = TOPICS.filter(t => t.pilot)
  const [topics, setTopics] = useState(preset?.topics || pilot.map(t => t.id))
  const [subs, setSubs] = useState([])
  const [count, setCount] = useState(10)
  const [mode, setMode] = useState('practice')
  const [source, setSource] = useState('all')
  const [fresh, setFresh] = useState(true)
  const acc = accuracyBy(data.attempts, 'sub')

  const toggle = (list, set, v) => set(list.includes(v) ? list.filter(x => x !== v) : [...list, v])
  const avail = QUESTIONS.filter(q => topics.includes(q.topic) && (!subs.length || subs.includes(q.sub)))
  const missSet = new Set(missedIds(data.attempts))
  const seenSet = new Set(data.attempts.map(a => a.id))
  const poolSize =
    source === 'missed' ? avail.filter(q => missSet.has(q.id)).length :
    source === 'new' ? avail.filter(q => !seenSet.has(q.id)).length : avail.length

  return (
    <main className="wrap setup">
      <h1>Build a set</h1>
      <div className="grid2">
        <section className="panel">
          <h3>Mode</h3>
          <div className="seg">
            <button className={mode === 'practice' ? 'on' : ''} onClick={() => setMode('practice')}>
              <b>Practice</b><small>Check each answer, see the worked solution right away</small>
            </button>
            <button className={mode === 'exam' ? 'on' : ''} onClick={() => setMode('exam')}>
              <b>Timed exam</b><small>{clock(SEC_PER_Q)} per question, flag and review, score at the end</small>
            </button>
          </div>

          <h3>Questions</h3>
          <div className="chips">
            {[['all', 'All'], ['new', 'Unseen'], ['weak', 'Weakest first'], ['missed', 'My mistakes']].map(([k, l]) => (
              <button key={k} className={source === k ? 'on' : ''} onClick={() => setSource(k)}>{l}</button>
            ))}
          </div>

          <h3>How many</h3>
          <div className="chips">
            {[5, 10, 20, 30, 50].map(n => (
              <button key={n} className={count === n ? 'on' : ''} onClick={() => setCount(n)}>{n}</button>
            ))}
          </div>

          <label className="check">
            <input id="fresh" type="checkbox" checked={fresh} onChange={e => setFresh(e.target.checked)} />
            <span>Fresh numbers each time <small>so you learn the method, not the answer</small></span>
          </label>

          <button
            className="btn pri big"
            disabled={!poolSize}
            onClick={() => start({ mode, topics, subs, count, source, fresh })}
          >
            Start {Math.min(count, poolSize)} question{Math.min(count, poolSize) === 1 ? '' : 's'}
            {mode === 'exam' ? ` · ${clock(Math.min(count, poolSize) * SEC_PER_Q)}` : ''}
          </button>
          {!poolSize && <p className="mut">No questions match this filter yet.</p>}
        </section>

        <section className="panel">
          <h3>Topics</h3>
          {pilot.map(t => (
            <div key={t.id} className="tblock">
              <label className="check strong">
                <input
                  id={`t-${t.id}`}
                  type="checkbox"
                  checked={topics.includes(t.id)}
                  onChange={() => toggle(topics, setTopics, t.id)}
                />
                <span>{t.name}</span>
              </label>
              {topics.includes(t.id) && (
                <div className="chips sm">
                  {subsOf(t.id).map(s => {
                    const a = acc[s]
                    const p = a ? pct(a.ok, a.n) : null
                    return (
                      <button key={s} className={subs.includes(s) ? 'on' : ''} onClick={() => toggle(subs, setSubs, s)}>
                        {s}
                        {p !== null && <i className={tone(p)}>{p}%</i>}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          ))}
          <p className="mut small">Pick subtopics to narrow the set; none selected means all of them.</p>
        </section>
      </div>
    </main>
  )
}

// ---------- session (practice + exam) ----------
function Session({ s, update, finish, quit }) {
  const insts = useMemo(() => s.items.map(it => instantiate(questionById[it.qid], it.seed)), [s.items])
  const [now, setNow] = useState(Date.now())
  const [confirm, setConfirm] = useState(false)
  const qStart = useRef(Date.now())
  const i = s.idx
  const inst = insts[i]
  const q = questionById[s.items[i].qid]
  const isExam = s.mode === 'exam'
  const chosen = s.answers[i]
  const checked = !isExam && s.checked[i]
  const elapsed = s.elapsed + (now - s.started) / 1000
  const remaining = isExam ? s.limit - elapsed : null

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (isExam && remaining <= 0) finish()
  }, [isExam, remaining, finish])
  useEffect(() => {
    qStart.current = Date.now()
  }, [i])

  const spent = () => (s.times[i] || 0) + (Date.now() - qStart.current) / 1000
  const goTo = j => {
    if (j < 0 || j >= insts.length) return
    update({ ...s, idx: j, times: { ...s.times, [i]: spent() } })
  }
  const pick = c => {
    if (checked) return
    update({ ...s, answers: { ...s.answers, [i]: c } })
  }
  const check = () => {
    if (chosen === undefined) return
    update({ ...s, checked: { ...s.checked, [i]: true }, times: { ...s.times, [i]: spent() } }, { record: i })
    qStart.current = Date.now()
  }
  const next = () => (i === insts.length - 1 ? finish() : goTo(i + 1))
  const flag = () => update({ ...s, flags: { ...s.flags, [i]: !s.flags[i] } })

  useEffect(() => {
    const onKey = e => {
      if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      const n = '1234'.indexOf(k) > -1 ? '1234'.indexOf(k) : 'abcd'.indexOf(k)
      if (n > -1 && k.length === 1) return pick(n)
      if (k === 'enter') {
        e.preventDefault()
        if (isExam) return next()
        return checked ? next() : check()
      }
      if (k === 'f' && isExam) return flag()
      if (k === 'arrowright') return goTo(i + 1)
      if (k === 'arrowleft') return goTo(i - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const answered = Object.keys(s.answers).length
  const correctSoFar = Object.keys(s.checked).filter(k => insts[k].choices[s.answers[k]]?.correct).length

  return (
    <main className="wrap session">
      <div className="sbar">
        <div className="sinfo">
          <b>{isExam ? 'Timed exam' : 'Practice'}</b>
          <span>Question {i + 1} of {insts.length}</span>
          {!isExam && Object.keys(s.checked).length > 0 && (
            <span className="mut">{correctSoFar}/{Object.keys(s.checked).length} correct</span>
          )}
        </div>
        <div className="sright">
          <span className={`clock ${isExam && remaining < 300 ? 'warn' : ''}`} aria-label="Timer">
            {isExam ? clock(remaining) : clock(elapsed)}
          </span>
          {isExam ? (
            <button className="btn" onClick={() => setConfirm(true)}>Finish</button>
          ) : (
            <button className="btn ghost" onClick={finish}>End set</button>
          )}
        </div>
      </div>
      <div className="prog"><span style={{ width: `${((isExam ? answered : Object.keys(s.checked).length) / insts.length) * 100}%` }} /></div>

      <div className={`qgrid ${isExam ? 'exam' : ''}`}>
        <article className={`qcard ${inst.fig ? 'wide' : ''}`}>
          <div className="qmeta">
            <span>{topicById[q.topic].name} · {q.sub}</span>
            <span className="diff" title="Difficulty">{'●'.repeat(q.diff)}{'○'.repeat(3 - q.diff)}</span>
            {isExam && (
              <button className={`flag ${s.flags[i] ? 'on' : ''}`} onClick={flag} aria-pressed={!!s.flags[i]}>
                {s.flags[i] ? 'Flagged' : 'Flag'}
              </button>
            )}
          </div>
          <p className="qnum">Question {i + 1}:</p>
          <div className={`qbody ${inst.fig ? 'wide' : ''}`}>
          <div>
            <p className="stem"><Rich text={inst.stem} /></p>
            <Figure fig={inst.fig} />
          </div>
          <div className="choices" role="radiogroup">
            {inst.choices.map((c, k) => {
              let cls = 'choice'
              if (chosen === k) cls += ' sel'
              if (checked) cls += c.correct ? ' right' : chosen === k ? ' wrong' : ' dim'
              return (
                <button key={k} className={cls} role="radio" aria-checked={chosen === k} onClick={() => pick(k)}>
                  <span className="let">{LETTERS[k]}</span>
                  <span className="cv"><Rich text={c.text} /></span>
                </button>
              )
            })}
          </div>
          </div>

          {checked && (
            <div className={`feedback ${inst.choices[chosen].correct ? 'ok' : 'no'}`}>
              <h3>{inst.choices[chosen].correct ? 'Correct.' : `Not quite. The answer is ${LETTERS[inst.answerIndex]}.`}</h3>
              <ol className="steps">
                {inst.solution.map((st, k) => <li key={k}><Rich text={st} display /></li>)}
              </ol>
              <p className="ref">Handbook: <Rich text={q.ref} /></p>
            </div>
          )}

          <div className="actions">
            <button className="btn ghost" disabled={i === 0} onClick={() => goTo(i - 1)}>Back</button>
            {isExam ? (
              <button className="btn pri" onClick={next}>{i === insts.length - 1 ? 'Review & finish' : 'Next'}</button>
            ) : checked ? (
              <button className="btn pri" onClick={next}>{i === insts.length - 1 ? 'See results' : 'Next question'}</button>
            ) : (
              <button className="btn pri" disabled={chosen === undefined} onClick={check}>Check answer</button>
            )}
          </div>
          <p className="keys">Keys: 1–4 to choose · Enter to {isExam ? 'go on' : 'check / continue'} · ← → to move{isExam ? ' · F to flag' : ''}</p>
        </article>

        {isExam && (
          <aside className="navgrid" aria-label="Question navigator">
            <h3>Questions</h3>
            <div className="cells">
              {insts.map((_, k) => (
                <button
                  key={k}
                  className={`cell ${k === i ? 'cur' : ''} ${s.answers[k] !== undefined ? 'ans' : ''} ${s.flags[k] ? 'flg' : ''}`}
                  onClick={() => goTo(k)}
                  aria-label={`Question ${k + 1}`}
                >{k + 1}</button>
              ))}
            </div>
            <p className="legend"><i className="ans" /> answered <i className="flg" /> flagged</p>
            <p className="mut small">{answered}/{insts.length} answered · {Object.values(s.flags).filter(Boolean).length} flagged</p>
          </aside>
        )}
      </div>

      {confirm && (
        <div className="modal" role="dialog" aria-modal="true">
          <div className="mbox">
            <h3>Finish the exam?</h3>
            <p>{insts.length - answered} unanswered, {Object.values(s.flags).filter(Boolean).length} flagged. Unanswered questions count as wrong (just like the real exam, so never leave one blank).</p>
            <div className="actions">
              <button className="btn ghost" onClick={() => setConfirm(false)}>Keep working</button>
              <button className="btn pri" onClick={() => { setConfirm(false); finish() }}>Submit</button>
            </div>
          </div>
        </div>
      )}
      <button className="quit" onClick={quit}>Discard this set</button>
    </main>
  )
}

// ---------- results ----------
function Results({ s, again, go }) {
  const insts = useMemo(() => s.items.map(it => instantiate(questionById[it.qid], it.seed)), [s.items])
  const [open, setOpen] = useState(null)
  const [filter, setFilter] = useState('all')
  const rows = insts.map((inst, k) => {
    const q = questionById[s.items[k].qid]
    const a = s.answers[k]
    const ok = a !== undefined && inst.choices[a]?.correct
    return { inst, q, a, ok, k, counted: s.mode === 'exam' || s.checked[k] }
  }).filter(r => r.counted)
  const n = rows.length
  const ok = rows.filter(r => r.ok).length
  const p = pct(ok, n)
  const byTopic = {}
  for (const r of rows) {
    byTopic[r.q.sub] ??= { n: 0, ok: 0, topic: r.q.topic }
    byTopic[r.q.sub].n++
    byTopic[r.q.sub].ok += r.ok ? 1 : 0
  }
  const secs = Object.values(s.times).reduce((x, y) => x + y, 0)
  const shown = rows.filter(r => filter === 'all' || (filter === 'wrong' ? !r.ok : s.flags[r.k]))

  return (
    <main className="wrap results">
      <section className="score">
        <div className={`big ${tone(p)}`}>{n ? p + '%' : '–'}</div>
        <div>
          <h1>{!n ? 'No answers recorded' : p >= 70 ? 'Strong set.' : p >= 50 ? 'Getting there.' : 'Good diagnostic. Now fix the gaps.'}</h1>
          <p className="lead">
            {ok} of {n} correct · {clock(secs)} total · {n ? clock(secs / n) : '–'} per question (exam pace is {clock(SEC_PER_Q)})
          </p>
          <div className="starts">
            <button className="btn pri" onClick={again}>Same topics, new set</button>
            <button className="btn" onClick={() => go('home')}>Dashboard</button>
          </div>
        </div>
      </section>

      <section>
        <h2>By subtopic</h2>
        <div className="subs">
          {Object.entries(byTopic).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).map(([sub, v]) => (
            <div key={sub} className="subrow">
              <span>{sub}<small>{topicById[v.topic].name}</small></span>
              <Bar value={pct(v.ok, v.n)} tone={tone(pct(v.ok, v.n))} />
              <b>{v.ok}/{v.n}</b>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="h2row">
          <h2>Review</h2>
          <div className="chips sm">
            {[['all', 'All'], ['wrong', 'Wrong'], ...(s.mode === 'exam' ? [['flag', 'Flagged']] : [])].map(([k, l]) => (
              <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>
            ))}
          </div>
        </div>
        <div className="review">
          {shown.map(r => (
            <div key={r.k} className={`rv ${r.ok ? 'ok' : 'no'}`}>
              <button className="rvh" onClick={() => setOpen(open === r.k ? null : r.k)} aria-expanded={open === r.k}>
                <span className="mark2">{r.ok ? '✓' : '✗'}</span>
                <span className="rvt">
                  <b>Q{r.k + 1} · {r.q.sub}</b>
                  <small>
                    You: {r.a === undefined ? 'no answer' : LETTERS[r.a]} · Correct: {LETTERS[r.inst.answerIndex]} ({r.inst.choices[r.inst.answerIndex].text})
                  </small>
                </span>
                <span className="chev">{open === r.k ? '−' : '+'}</span>
              </button>
              {open === r.k && (
                <div className="rvb">
                  <p className="stem"><Rich text={r.inst.stem} /></p>
                  <Figure fig={r.inst.fig} />
                  <ol className="steps">{r.inst.solution.map((st, k) => <li key={k}><Rich text={st} display /></li>)}</ol>
                  <p className="ref">Handbook: <Rich text={r.q.ref} /></p>
                </div>
              )}
            </div>
          ))}
          {!shown.length && <p className="mut">Nothing here.</p>}
        </div>
      </section>
    </main>
  )
}

// ---------- progress ----------
function Stats({ data, setData, start }) {
  const [sure, setSure] = useState(false)
  const bySub = accuracyBy(data.attempts, 'sub')
  const missed = missedIds(data.attempts)
  const pilot = TOPICS.filter(t => t.pilot)
  const days = {}
  for (const a of data.attempts) {
    const d = new Date(a.ts)
    const k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    days[k] = (days[k] || 0) + 1
  }
  const last14 = Array.from({ length: 14 }, (_, k) => {
    const d = new Date()
    d.setDate(d.getDate() - (13 - k))
    return { d, n: days[`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`] || 0 }
  })
  const maxDay = Math.max(1, ...last14.map(x => x.n))

  return (
    <main className="wrap stats">
      <h1>Progress</h1>
      <section className="panel">
        <h3>Questions per day, last 14 days</h3>
        <div className="days">
          {last14.map(({ d, n }, k) => (
            <div key={k} className="day" title={`${n} questions`}>
              <span style={{ height: `${(n / maxDay) * 100}%` }} className={n ? '' : 'zero'} />
              <small>{d.toLocaleDateString(undefined, { weekday: 'narrow' })}</small>
            </div>
          ))}
        </div>
      </section>

      <div className="grid3">
        {pilot.map(t => (
          <section key={t.id} className="panel">
            <h3>{t.name}</h3>
            {subsOf(t.id).map(sub => {
              const a = bySub[sub]
              const p = a ? pct(a.ok, a.n) : null
              return (
                <button key={sub} className="subrow btnrow" onClick={() => start({ mode: 'practice', topics: [t.id], subs: [sub], count: 10, source: 'all' })}>
                  <span>{sub}<small>{a ? `${a.n} attempts · ${clock(a.secs / a.n)} avg` : 'not started'}</small></span>
                  <Bar value={p} tone={tone(p)} />
                  <b className={tone(p)}>{p === null ? '–' : p + '%'}</b>
                </button>
              )
            })}
          </section>
        ))}
      </div>

      <section className="panel">
        <div className="h2row">
          <h3>Error log · {missed.length} open</h3>
          <button className="btn" disabled={!missed.length} onClick={() => start({ mode: 'practice', topics: pilot.map(t => t.id), count: 50, source: 'missed' })}>
            Redo all
          </button>
        </div>
        <div className="elog">
          {missed.map(id => {
            const q = questionById[id]
            return q ? (
              <div key={id} className="erow">
                <b>{q.id}</b>
                <span>{q.sub}</span>
                <small className="mut">{q.ref}</small>
              </div>
            ) : null
          })}
          {!missed.length && <p className="mut">No open mistakes. A question leaves this list once you answer it correctly.</p>}
        </div>
      </section>

      <div className="danger">
        {sure ? (
          <>
            <span>Delete all progress on this device?</span>
            <button className="btn ghost" onClick={() => setSure(false)}>Cancel</button>
            <button className="btn bad" onClick={() => { setData(resetAll()); setSure(false) }}>Delete</button>
          </>
        ) : (
          <button className="btn ghost" onClick={() => setSure(true)}>Reset progress</button>
        )}
      </div>
    </main>
  )
}

// ---------- app shell ----------
export default function App() {
  const [data, setDataRaw] = useState(load)
  const [view, setView] = useState(() => (load().active && !load().active.done ? 'session' : 'home'))
  const [preset, setPreset] = useState(null)
  const [lastCfg, setLastCfg] = useState(null)
  const [result, setResult] = useState(null)

  const setData = d => {
    setDataRaw(d)
    save(d)
  }
  const go = (v, p = null) => {
    setPreset(p)
    setView(v)
    window.scrollTo(0, 0)
  }

  const start = cfg => {
    const s = buildSession({ fresh: true, ...cfg, attempts: data.attempts })
    if (!s) return
    setLastCfg(cfg)
    setData({ ...data, active: s })
    go('session')
  }

  const record = (d, s, k) => {
    const inst = instantiate(questionById[s.items[k].qid], s.items[k].seed)
    const q = questionById[s.items[k].qid]
    return {
      id: q.id, topic: q.topic, sub: q.sub,
      ok: !!inst.choices[s.answers[k]]?.correct,
      sec: Math.round(s.times[k] || 0), ts: Date.now(), mode: s.mode,
    }
  }

  const update = (s, opts = {}) => {
    const attempts = opts.record !== undefined ? [...data.attempts, record(data, s, opts.record)] : data.attempts
    setData({ ...data, attempts, active: s })
  }

  const finish = () => {
    const s = data.active
    if (!s || s.done) return
    const elapsed = s.elapsed + (Date.now() - s.started) / 1000
    const done = { ...s, done: true, elapsed }
    let attempts = data.attempts
    let n = 0, ok = 0
    if (s.mode === 'exam') {
      const extra = s.items.map((_, k) => record(data, s, k))
      attempts = [...attempts, ...extra]
      n = extra.length
      ok = extra.filter(a => a.ok).length
    } else {
      const ks = Object.keys(s.checked)
      n = ks.length
      ok = ks.filter(k => instantiate(questionById[s.items[k].qid], s.items[k].seed).choices[s.answers[k]]?.correct).length
    }
    const sessions = n ? [...data.sessions, { id: s.id, mode: s.mode, ts: Date.now(), n, ok, secs: Math.round(elapsed) }].slice(-200) : data.sessions
    setData({ ...data, attempts, sessions, active: null })
    setResult(done)
    go('results')
  }

  const quit = () => {
    setData({ ...data, active: null })
    go('home')
  }

  // Pause the clock while the tab is hidden or the page closes, so a resumed set keeps fair time.
  const activeRef = useRef(data.active)
  activeRef.current = data.active
  useEffect(() => {
    const pause = () => {
      const s = activeRef.current
      if (!s || s.done) return
      const d = load()
      if (!d.active) return
      d.active = { ...d.active, elapsed: s.elapsed + (Date.now() - s.started) / 1000, started: Date.now() }
      save(d)
    }
    const resume = () => {
      if (document.visibilityState !== 'visible') return pause()
      const d = load()
      if (d.active) d.active = { ...d.active, started: Date.now() }
      setDataRaw(d)
    }
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('pagehide', pause)
    return () => {
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('pagehide', pause)
    }
  }, [])

  // Resuming after a reload: restart the running clock from now.
  useEffect(() => {
    if (data.active && !data.active.done && view === 'session') {
      setDataRaw(d => ({ ...d, active: { ...d.active, started: Date.now() } }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <Header view={view} go={go} active={data.active} />
      {view === 'home' && <Home data={data} start={start} go={go} />}
      {view === 'setup' && <Setup key={JSON.stringify(preset)} data={data} start={start} preset={preset} />}
      {view === 'session' && data.active && <Session s={data.active} update={update} finish={finish} quit={quit} />}
      {view === 'session' && !data.active && <Home data={data} start={start} go={go} />}
      {view === 'results' && result && <Results s={result} again={() => start(lastCfg || { mode: result.mode, topics: TOPICS.filter(t => t.pilot).map(t => t.id), count: result.items.length })} go={go} />}
      {view === 'stats' && <Stats data={data} setData={setData} start={start} />}
      <footer className="wrap foot">
        MyFElix · original practice problems written for FE Civil prep, not NCEES material. Always solve with the official FE Reference Handbook open, as on exam day.
      </footer>
    </>
  )
}
