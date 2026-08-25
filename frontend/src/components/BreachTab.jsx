import { useState, useEffect, useCallback } from 'react'

const API = '/api/breach'

function EmailRow({ entry, onDelete, onChecked }) {
  const [checking, setChecking] = useState(false)
  const [error,    setError]    = useState(null)

  let flagClass = 'unknown'
  let flagLabel = 'Not checked'
  if (entry.last_checked) {
    flagClass = entry.flagged ? 'flagged' : 'clean'
    flagLabel = entry.flagged ? `⚠ ${entry.breach_count} breach(es)` : '✓ Clean'
  }

  async function handleCheck() {
    setError(null)
    setChecking(true)
    try {
      const r = await fetch(`${API}/emails/${entry.id}/check`, { method: 'POST' })
      const d = await r.json()
      if (!r.ok) { setError(d.error || 'Check failed'); return }
      onChecked(d)
    } catch (err) {
      setError(err.message)
    } finally {
      setChecking(false)
    }
  }

  async function handleDelete() {
    if (!confirm(`Remove ${entry.email} from watchlist?`)) return
    await fetch(`${API}/emails/${entry.id}`, { method: 'DELETE' })
    onDelete(entry.id)
  }

  // Parse breach sources if available
  let sources = []
  if (entry.breach_sources) {
    try { sources = JSON.parse(entry.breach_sources) } catch {}
  }

  return (
    <div>
      <div className={`email-row ${entry.flagged ? 'flagged' : ''}`}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="email-addr">{entry.email}</div>
          <div className="card-meta">
            Added {new Date(entry.added_at + 'Z').toLocaleDateString()}
            {entry.last_checked && (
              <> · Last checked {new Date(entry.last_checked + 'Z').toLocaleString()}</>
            )}
          </div>
          {error && <div className="alert alert-err" style={{ marginTop: 6 }}>{error}</div>}
          {sources.length > 0 && (
            <div className="card-meta mono" style={{ marginTop: 4, color: 'var(--danger)' }}>
              Sources: {sources.map(s => (typeof s === 'string' ? s : s.name)).join(', ')}
            </div>
          )}
        </div>
        <span className={`flag-badge ${flagClass}`}>{flagLabel}</span>
        <button
          className="btn btn-ghost btn-sm"
          onClick={handleCheck}
          disabled={checking}
          title="Run breach check"
        >
          {checking ? <span className="loader" /> : '⟳ Check Now'}
        </button>
        <button className="btn btn-danger btn-sm" onClick={handleDelete} title="Remove">✕</button>
      </div>
    </div>
  )
}

function AddEmailForm({ onAdded }) {
  const [email,   setEmail]   = useState('')
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)
  const [open,    setOpen]    = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const r = await fetch(`${API}/emails`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email: email.trim() }),
      })
      const d = await r.json()
      if (!r.ok) { setError(d.error || 'Failed to add email'); return }
      onAdded(d)
      setEmail('')
      setOpen(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (!open)
    return (
      <button className="btn btn-primary" onClick={() => setOpen(true)} style={{ marginBottom: 14 }}>
        + Add Email
      </button>
    )

  return (
    <div className="form-card">
      <div className="section-title" style={{ marginBottom: 12 }}>Add Email to Watchlist</div>
      {error && <div className="alert alert-err">{error}</div>}
      <form onSubmit={handleSubmit}>
        <div className="form-row">
          <div className="form-group">
            <label>Email address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="target@example.com"
              required
            />
          </div>
        </div>
        <div className="flex-row mt-10">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? <><span className="loader" /> Adding…</> : 'Add to Watchlist'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => { setOpen(false); setError(null) }}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}

export default function BreachTab() {
  const [emails,  setEmails]  = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  const fetchEmails = useCallback(async () => {
    try {
      const r = await fetch(`${API}/emails`)
      const d = await r.json()
      setEmails(Array.isArray(d) ? d : [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchEmails() }, [fetchEmails])

  function handleAdded(entry) { setEmails(prev => [entry, ...prev]) }
  function handleDelete(id)   { setEmails(prev => prev.filter(e => e.id !== id)) }
  function handleChecked(updated) {
    setEmails(prev => prev.map(e => e.id === updated.id ? updated : e))
  }

  const flaggedCount = emails.filter(e => e.flagged).length

  return (
    <div>
      <div className="section-header">
        <div>
          <div className="section-title">🚨 Breach Watch</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
            Monitor emails against known breach databases via LeakCheck.io.
            {flaggedCount > 0 && (
              <span style={{ color: 'var(--danger)', marginLeft: 8 }}>
                {flaggedCount} flagged
              </span>
            )}
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={fetchEmails} title="Refresh">⟳</button>
      </div>

      <AddEmailForm onAdded={handleAdded} />

      {error && <div className="alert alert-err">{error}</div>}

      {loading ? (
        <div className="flex-row" style={{ padding: 20 }}>
          <span className="loader" /> <span className="muted">Loading…</span>
        </div>
      ) : emails.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📧</div>
          <div>No emails monitored yet. Add one above.</div>
        </div>
      ) : (
        emails.map(entry => (
          <EmailRow
            key={entry.id}
            entry={entry}
            onDelete={handleDelete}
            onChecked={handleChecked}
          />
        ))
      )}
    </div>
  )
}
