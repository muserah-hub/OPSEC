import { useState } from 'react'

const API = '/api/scanner'

function VerdictDisplay({ result }) {
  const v         = result.verdict   // 'clean' | 'suspicious' | 'malicious'
  const vt        = result.virustotal || {}
  const us        = result.urlscan   || {}
  const vtError   = vt.error
  const usError   = us.error

  const emojiMap = { clean: '✅', suspicious: '⚠️', malicious: '🚨', error: '❓' }
  const verdictLabel = vtError && usError ? 'error' : v

  return (
    <div className="verdict-card">
      <div className={`verdict-badge ${verdictLabel}`}>
        {emojiMap[verdictLabel] || '❓'} {verdictLabel}
      </div>

      <div className="verdict-details">
        {/* VirusTotal section */}
        <div className="verdict-source">
          <div className="verdict-source-name">VirusTotal</div>
          {vtError ? (
            <div className="verdict-source-data" style={{ color: 'var(--danger)' }}>{vtError}</div>
          ) : vt.stats ? (
            <div className="verdict-source-data">
              <span style={{ color: 'var(--danger)'  }}>🔴 {vt.stats.malicious ?? 0} malicious</span>
              {'  '}
              <span style={{ color: 'var(--warn)' }}>🟡 {vt.stats.suspicious ?? 0} suspicious</span>
              {'  '}
              <span style={{ color: 'var(--ok)' }}>🟢 {vt.stats.undetected ?? 0} clean</span>
              {vt.permalink && (
                <>
                  {'  ·  '}
                  <a className="verdict-link" href={vt.permalink} target="_blank" rel="noreferrer">
                    View full report →
                  </a>
                </>
              )}
            </div>
          ) : (
            <div className="verdict-source-data muted">No data</div>
          )}
        </div>

        {/* urlscan.io section */}
        <div className="verdict-source">
          <div className="verdict-source-name">urlscan.io</div>
          {usError ? (
            <div className="verdict-source-data" style={{ color: 'var(--danger)' }}>{usError}</div>
          ) : (
            <div className="verdict-source-data">
              <span>Score: {us.score ?? '—'}</span>
              {'  ·  '}
              <span style={{ color: us.malicious ? 'var(--danger)' : 'var(--ok)' }}>
                {us.malicious ? '⚠ Flagged malicious' : '✓ Not flagged'}
              </span>
              {us.tags && us.tags.length > 0 && (
                <span className="muted">  ·  tags: {us.tags.join(', ')}</span>
              )}
              {us.report_url && (
                <>
                  {'  ·  '}
                  <a className="verdict-link" href={us.report_url} target="_blank" rel="noreferrer">
                    View report →
                  </a>
                </>
              )}
            </div>
          )}
        </div>

        <div className="muted mono" style={{ fontSize: 11, marginTop: 6 }}>
          Scanned: {result.url}
        </div>
      </div>
    </div>
  )
}

export default function ScannerTab() {
  const [url,     setUrl]     = useState('')
  const [loading, setLoading] = useState(false)
  const [result,  setResult]  = useState(null)
  const [error,   setError]   = useState(null)

  async function handleScan(e) {
    e.preventDefault()
    setError(null)
    setResult(null)
    setLoading(true)
    try {
      const r = await fetch(`${API}/scan`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ url: url.trim() }),
      })
      const d = await r.json()
      if (!r.ok) { setError(d.error || 'Scan failed'); return }
      setResult(d)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <div className="section-title">🔍 Link Scanner</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
            Submit any URL to VirusTotal + urlscan.io for a combined verdict.
          </div>
        </div>
      </div>

      <div className="form-card">
        {error && <div className="alert alert-err">{error}</div>}
        <form onSubmit={handleScan}>
          <div className="form-row">
            <div className="form-group" style={{ flex: 3 }}>
              <label>URL to scan</label>
              <input
                value={url}
                onChange={e => setUrl(e.target.value)}
                placeholder="https://suspicious-site.example.com/payload.exe"
                required
              />
            </div>
            <div className="form-group" style={{ flex: 'none', justifyContent: 'flex-end' }}>
              <label style={{ visibility: 'hidden' }}>.</label>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading
                  ? <><span className="loader" /> Scanning…</>
                  : '⬡ Scan URL'
                }
              </button>
            </div>
          </div>
        </form>

        {loading && (
          <div className="alert alert-warn" style={{ marginTop: 12 }}>
            ⏳ Waiting for VirusTotal analysis + urlscan.io result — this can take up to 30 seconds…
          </div>
        )}
      </div>

      {result && <VerdictDisplay result={result} />}

      {!result && !loading && (
        <div className="empty-state">
          <div className="empty-state-icon">🔗</div>
          <div>Enter a URL above and hit Scan to get a verdict.</div>
        </div>
      )}
    </div>
  )
}
