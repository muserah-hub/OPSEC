import { useState, useEffect, useCallback } from 'react'

const TRACE_URL = 'https://1.1.1.1/cdn-cgi/trace'
const POLL_MS   = 30_000

function parseTrace(text) {
  const out = {}
  for (const line of text.trim().split('\n')) {
    const [k, ...rest] = line.split('=')
    if (k) out[k.trim()] = rest.join('=').trim()
  }
  return out
}

export default function StatusBar() {
  const [ip,      setIp]      = useState(null)
  const [error,   setError]   = useState(false)
  const [lastSeen, setLastSeen] = useState(null)

  const fetchTrace = useCallback(async () => {
    try {
      const r    = await fetch(TRACE_URL, { cache: 'no-store' })
      const text = await r.text()
      const data = parseTrace(text)
      setIp(data.ip || '—')
      setError(false)
      setLastSeen(new Date())
    } catch {
      setError(true)
    }
  }, [])

  useEffect(() => {
    fetchTrace()
    const id = setInterval(fetchTrace, POLL_MS)
    return () => clearInterval(id)
  }, [fetchTrace])

  const ts = lastSeen
    ? lastSeen.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '—'

  return (
    <div className="status-bar">
      <span className="brand">⬡ Defense Ops</span>
      <span className={`status-dot ${error ? 'err' : 'ok'}`} title={error ? 'Unreachable' : 'Connected'} />
      <span className="mono">Network Status</span>
      <span className="mono" style={{ color: error ? 'var(--danger)' : 'var(--text)' }}>
        {error ? 'unreachable' : (ip ?? '…')}
      </span>
      <span className="status-spacer" />
      <span className="muted mono">updated {ts}</span>
    </div>
  )
}
