import { useState, useEffect, useCallback } from 'react'

const API = '/api/vault'

// ── Lock screen ───────────────────────────────────────────────────────────────
function LockScreen({ onUnlocked }) {
  const [password, setPassword] = useState('')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const r = await fetch(`${API}/login`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ password }),
      })
      const d = await r.json()
      if (!r.ok) { setError(d.error || 'Incorrect password'); setPassword(''); return }
      onUnlocked()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="lock-screen">
      <div className="lock-icon">🔒</div>
      <div className="lock-title">Persona Vault — Locked</div>
      <p className="muted" style={{ fontSize: 12, textAlign: 'center' }}>
        Enter vault password to access persona records.
      </p>
      <form className="lock-form" onSubmit={handleSubmit}>
        {error && <div className="alert alert-err">{error}</div>}
        <input
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder="vault password"
          autoFocus
          required
        />
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? <><span className="loader" /> Unlocking…</> : '🔓 Unlock Vault'}
        </button>
      </form>
    </div>
  )
}

// ── Persona form modal ────────────────────────────────────────────────────────
function PersonaModal({ initial, onSave, onClose }) {
  const isNew = !initial
  const [form, setForm] = useState({
    case_label:     initial?.case_label     ?? '',
    name:           initial?.name           ?? '',
    email:          initial?.email          ?? '',
    phone:          initial?.phone          ?? '',
    discord_handle: initial?.discord_handle ?? '',
    notes:          initial?.notes          ?? '',
  })
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)

  function set(key) { return e => setForm(f => ({ ...f, [key]: e.target.value })) }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    if (!form.case_label.trim()) { setError('Case label is required'); return }
    setLoading(true)
    try {
      const url    = isNew ? `${API}/personas` : `${API}/personas/${initial.id}`
      const method = isNew ? 'POST' : 'PUT'
      const r = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(form),
      })
      const d = await r.json()
      if (!r.ok) { setError(d.error || 'Save failed'); return }
      onSave(d, isNew)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title">{isNew ? '+ New Persona' : `Edit: ${initial.case_label}`}</div>
        {error && <div className="alert alert-err">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label>Case Label *</label>
              <input value={form.case_label} onChange={set('case_label')} placeholder="OP-Ghost-2" required />
            </div>
            <div className="form-group">
              <label>Persona Name</label>
              <input value={form.name} onChange={set('name')} placeholder="Alex Mercer" />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Email</label>
              <input value={form.email} onChange={set('email')} placeholder="alex@burner.dev" />
            </div>
            <div className="form-group">
              <label>Phone</label>
              <input value={form.phone} onChange={set('phone')} placeholder="+1 555 000 0000" />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Discord Handle</label>
              <input value={form.discord_handle} onChange={set('discord_handle')} placeholder="ghost#0000" />
            </div>
          </div>
          <div className="form-group">
            <label>Notes</label>
            <textarea value={form.notes} onChange={set('notes')} placeholder="Platform logins, legend notes, OPSEC reminders…" />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <><span className="loader" /> Saving…</> : 'Save Persona'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Persona card ──────────────────────────────────────────────────────────────
function PersonaCard({ persona, onEdit, onDelete }) {
  function Field({ label, value }) {
    if (!value) return null
    return (
      <div className="persona-field">
        <span className="persona-field-key">{label}</span>
        <span className="persona-field-val">{value}</span>
      </div>
    )
  }
  return (
    <div className="persona-card">
      <div className="persona-case">{persona.case_label}</div>
      <div className="persona-name">{persona.name || <span className="muted">(no name)</span>}</div>
      <Field label="Email"   value={persona.email} />
      <Field label="Phone"   value={persona.phone} />
      <Field label="Discord" value={persona.discord_handle} />
      {persona.notes && (
        <div className="persona-notes">{persona.notes}</div>
      )}
      <div className="flex-row" style={{ marginTop: 12, justifyContent: 'flex-end' }}>
        <button className="btn btn-ghost btn-sm" onClick={() => onEdit(persona)}>✎ Edit</button>
        <button className="btn btn-danger btn-sm" onClick={() => onDelete(persona)}>✕ Delete</button>
      </div>
    </div>
  )
}

// ── Main Tab ─────────────────────────────────────────────────────────────────
export default function VaultTab() {
  const [unlocked,  setUnlocked]  = useState(false)
  const [personas,  setPersonas]  = useState([])
  const [loading,   setLoading]   = useState(false)
  const [error,     setError]     = useState(null)
  const [modal,     setModal]     = useState(null)   // null | { persona } | 'new'

  // Check if vault already unlocked in this session
  useEffect(() => {
    fetch(`${API}/status`).then(r => r.json()).then(d => {
      if (d.unlocked) { setUnlocked(true); loadPersonas() }
    }).catch(() => {})
  }, [])

  const loadPersonas = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await fetch(`${API}/personas`)
      if (r.status === 401) { setUnlocked(false); return }
      const d = await r.json()
      setPersonas(Array.isArray(d) ? d : [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  function handleUnlocked() {
    setUnlocked(true)
    loadPersonas()
  }

  async function handleLock() {
    await fetch(`${API}/logout`, { method: 'POST' })
    setUnlocked(false)
    setPersonas([])
  }

  function handleSave(persona, isNew) {
    if (isNew) {
      setPersonas(prev => [...prev, persona].sort((a, b) => a.case_label.localeCompare(b.case_label)))
    } else {
      setPersonas(prev => prev.map(p => p.id === persona.id ? persona : p))
    }
    setModal(null)
  }

  async function handleDelete(persona) {
    if (!confirm(`Delete persona "${persona.case_label}"?`)) return
    await fetch(`${API}/personas/${persona.id}`, { method: 'DELETE' })
    setPersonas(prev => prev.filter(p => p.id !== persona.id))
  }

  if (!unlocked) return <LockScreen onUnlocked={handleUnlocked} />

  return (
    <div>
      {modal && (
        <PersonaModal
          initial={modal === 'new' ? null : modal}
          onSave={handleSave}
          onClose={() => setModal(null)}
        />
      )}

      <div className="section-header">
        <div>
          <div className="section-title">🗃 Persona Vault</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
            Secure local storage for operational personas and aliases.
          </div>
        </div>
        <div className="flex-row">
          <button className="btn btn-ghost btn-sm" onClick={loadPersonas}>⟳</button>
          <button className="btn btn-ghost btn-sm" onClick={handleLock} title="Lock vault">🔒 Lock</button>
        </div>
      </div>

      <button className="btn btn-primary" onClick={() => setModal('new')} style={{ marginBottom: 16 }}>
        + New Persona
      </button>

      {error && <div className="alert alert-err">{error}</div>}

      {loading ? (
        <div className="flex-row" style={{ padding: 20 }}>
          <span className="loader" /> <span className="muted">Loading vault…</span>
        </div>
      ) : personas.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🗂</div>
          <div>No personas stored. Create one above.</div>
        </div>
      ) : (
        <div className="persona-grid">
          {personas.map(p => (
            <PersonaCard
              key={p.id}
              persona={p}
              onEdit={setModal}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  )
}
