import { useState, useEffect, useCallback } from 'react'

const API = '/api/canary'

// ── Helpers ──────────────────────────────────────────────────────────────────
function copyToClipboard(text) {
  navigator.clipboard?.writeText(text).catch(() => {})
}

function buildRedirectUrl(linkId) {
  return `${window.location.origin}/l/${linkId}`
}

function HitsTable({ hits }) {
  if (!hits || hits.length === 0)
    return <p className="muted mono mt-10" style={{ fontSize: 11 }}>No hits recorded yet.</p>

  return (
    <div className="hits-table-wrap">
      <table className="hits-table">
        <thead>
          <tr>
            <th>#</th>
            <th>IP</th>
            <th>Location</th>
            <th>ISP</th>
            <th>Timestamp (UTC)</th>
            <th>User-Agent</th>
          </tr>
        </thead>
        <tbody>
          {hits.map((h, i) => (
            <tr key={h.id}>
              <td>{i + 1}</td>
              <td>{h.ip || '—'}</td>
              <td>
                {[h.city, h.region, h.country].filter(Boolean).join(', ') || '—'}
              </td>
              <td>{h.isp || '—'}</td>
              <td style={{ whiteSpace: 'nowrap' }}>
                {h.timestamp ? new Date(h.timestamp + 'Z').toLocaleString() : '—'}
              </td>
              <td style={{ maxWidth: 280 }}>{h.user_agent || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function LinkCard({ link, onDelete, onRefresh }) {
  const [expanded,  setExpanded]  = useState(false)
  const [hits,      setHits]      = useState(null)
  const [loading,   setLoading]   = useState(false)
  const [copied,    setCopied]    = useState(false)
  const [deleting,  setDeleting]  = useState(false)

  async function loadHits() {
    if (hits !== null) { setExpanded(e => !e); return }
    setLoading(true)
    try {
      const r = await fetch(`${API}/links/${link.id}`)
      const d = await r.json()
      setHits(d.hits || [])
      setExpanded(true)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!confirm(`Delete link "${link.label}"? This also deletes all its hits.`)) return
    setDeleting(true)
    await fetch(`${API}/links/${link.id}`, { method: 'DELETE' })
    onDelete(link.id)
  }

  function handleCopy() {
    copyToClipboard(buildRedirectUrl(link.id))
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const redirectUrl = buildRedirectUrl(link.id)

  return (
    <div className="card">
      <div className="card-header">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="card-label">{link.label}</div>
          <div className="card-meta" style={{ marginTop: 3 }}>
            → {link.destination.length > 60 ? link.destination.slice(0, 60) + '…' : link.destination}
          </div>
        </div>
        <span
          className={`hit-count ${link.hit_count > 0 ? 'has-hits' : ''}`}
          title="Total hits"
        >
          {link.hit_count} {link.hit_count === 1 ? 'hit' : 'hits'}
        </span>
        <div className="card-actions">
          <button
            className="btn btn-ghost btn-sm"
            onClick={handleCopy}
            title="Copy redirect URL"
          >
            {copied ? '✓ Copied' : '⎘ Copy'}
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={loadHits}
            disabled={loading}
            title="Toggle hits"
          >
            {loading ? <span className="loader" /> : expanded ? '▲ Hide' : '▼ Hits'}
          </button>
          <button
            className="btn btn-danger btn-sm"
            onClick={handleDelete}
            disabled={deleting}
            title="Delete link"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="mt-10">
        <span
          className="copy-link"
          onClick={handleCopy}
          title="Click to copy"
        >
          {redirectUrl}
        </span>
        <span className="card-meta" style={{ marginLeft: 8 }}>
          · created {new Date(link.created_at + 'Z').toLocaleDateString()}
        </span>
      </div>

      {expanded && <HitsTable hits={hits} />}
    </div>
  )
}

function NewLinkForm({ onCreated }) {
  const [label,   setLabel]   = useState('')
  const [dest,    setDest]    = useState('')
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)
  const [open,    setOpen]    = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const r = await fetch(`${API}/links`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ label: label.trim(), destination: dest.trim() }),
      })
      const d = await r.json()
      if (!r.ok) { setError(d.error || 'Failed to create link'); return }
      onCreated(d)
      setLabel('')
      setDest('')
      setOpen(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (!open)
    return (
      <button className="btn btn-primary" onClick={() => setOpen(true)} style={{ marginBottom: 16 }}>
        + New Canary Link
      </button>
    )

  return (
    <div className="form-card">
      <div className="section-title" style={{ marginBottom: 12 }}>New Canary Link</div>
      {error && <div className="alert alert-err">{error}</div>}
      <form onSubmit={handleSubmit}>
        <div className="form-row">
          <div className="form-group">
            <label>Label (identifier)</label>
            <input
              value={label}
              onChange={e => setLabel(e.target.value)}
              placeholder="resume-v2"
              required
            />
          </div>
          <div className="form-group">
            <label>Destination URL</label>
            <input
              value={dest}
              onChange={e => setDest(e.target.value)}
              placeholder="https://example.com/resume.pdf"
              required
            />
          </div>
        </div>
        <div className="flex-row mt-10">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? <><span className="loader" /> Creating…</> : 'Create Link'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => { setOpen(false); setError(null) }}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}

// ── Main Tab ─────────────────────────────────────────────────────────────────
export default function CanaryTab() {
  const [links,   setLinks]   = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  const fetchLinks = useCallback(async () => {
    try {
      const r = await fetch(`${API}/links`)
      const d = await r.json()
      setLinks(Array.isArray(d) ? d : [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchLinks() }, [fetchLinks])

  function handleCreated(link) {
    setLinks(prev => [link, ...prev])
  }
  function handleDelete(id) {
    setLinks(prev => prev.filter(l => l.id !== id))
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <div className="section-title">🪤 Canary Links</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
            Tracked redirect URLs. Anyone who clicks gets logged silently.
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={fetchLinks} title="Refresh">⟳</button>
      </div>

      <NewLinkForm onCreated={handleCreated} />

      {error && <div className="alert alert-err">{error}</div>}

      {loading ? (
        <div className="flex-row" style={{ padding: 20 }}>
          <span className="loader" /> <span className="muted">Loading links…</span>
        </div>
      ) : links.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🔗</div>
          <div>No canary links yet. Create one above.</div>
        </div>
      ) : (
        links.map(link => (
          <LinkCard
            key={link.id}
            link={link}
            onDelete={handleDelete}
            onRefresh={fetchLinks}
          />
        ))
      )}
    </div>
  )
}
