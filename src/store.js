// Local persistence (browser localStorage). Everything stays on this device.
const KEY = 'myfelix.v1'
const empty = () => ({ attempts: [], sessions: [], active: null })

export function load() {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...empty(), ...JSON.parse(raw) } : empty()
  } catch {
    return empty()
  }
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    /* storage unavailable: app still works for this visit */
  }
}

export function resetAll() {
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
  return empty()
}

// Accuracy grouped by a key ("topic" or "sub"), using only each question's latest attempts weighted equally.
export function accuracyBy(attempts, key) {
  const out = {}
  for (const a of attempts) {
    const k = a[key]
    out[k] ??= { n: 0, ok: 0, secs: 0 }
    out[k].n++
    out[k].ok += a.ok ? 1 : 0
    out[k].secs += a.sec || 0
  }
  return out
}

// Questions whose most recent attempt was wrong: the error log.
export function missedIds(attempts) {
  const last = {}
  for (const a of attempts) last[a.id] = a.ok
  return Object.keys(last).filter(id => !last[id])
}
