# Defense Ops — OPSEC Dashboard

> A local-first Flask + React tool for personal OPSEC / red-team workflows.  
> All data stays in a local SQLite database. No cloud, no third-party auth.

---

## Modules

| Tab | What it does |
|-----|-------------|
| 🪤 **Canary Links** | Generate tracked redirect URLs. Logs IP, geolocation, user-agent per click. Fires a Discord webhook notification. |
| 🔍 **Link Scanner** | Submits any URL to VirusTotal + urlscan.io and returns a combined clean/suspicious/malicious verdict. |
| 🚨 **Breach Watch** | Monitors email addresses against known breach databases via LeakCheck.io. |
| 🗃 **Persona Vault** | Encrypted-at-rest persona/alias records (case label, name, email, phone, Discord, notes). Password-gated per session. |
| **Status Bar** | Always-visible outbound IP via Cloudflare trace — poll every 30 s. |

---

## Prerequisites

- Python 3.10+
- Node.js 18+ / npm

---

## Installation

### 1 — Clone / open the project

```
defense-ops/
├── backend/
└── frontend/
```

### 2 — Backend setup

```powershell
cd backend

# Create and activate virtual environment
python -m venv .venv
.venv\Scripts\Activate.ps1      # Windows PowerShell
# source .venv/bin/activate     # macOS / Linux

# Install dependencies
pip install -r requirements.txt
```

### 3 — Configure API keys

```powershell
# In the backend/ folder:
copy .env.example .env
notepad .env           # fill in your values
```

What you need:

| Variable | Where to get it | Required? |
|----------|----------------|-----------|
| `SECRET_KEY` | `python -c "import secrets; print(secrets.token_hex(32))"` | ✅ Yes |
| `DISCORD_WEBHOOK_URL` | Discord → Server Settings → Integrations → Webhooks | ⬜ Optional |
| `VIRUSTOTAL_API_KEY` | https://www.virustotal.com/gui/my-apikey (free) | ✅ For scanner |
| `URLSCAN_API_KEY` | https://urlscan.io/user/profile/ → API Key (free) | ✅ For scanner |
| `VAULT_PASSWORD_HASH` | See below | ✅ For vault |

**Generate a vault password hash:**

```powershell
python -c "import bcrypt; print(bcrypt.hashpw(b'YourPassword', bcrypt.gensalt()).decode())"
```

Copy the `$2b$...` output into `.env` as `VAULT_PASSWORD_HASH`.

### 4 — Frontend setup

```powershell
cd ../frontend
npm install
```

---

## Running

Open **two terminals**:

**Terminal 1 — Backend**
```powershell
cd backend
.venv\Scripts\Activate.ps1
flask run
# → Running on http://127.0.0.1:5000
```

**Terminal 2 — Frontend**
```powershell
cd frontend
npm run dev
# → Local: http://localhost:5173
```

Open **http://localhost:5173** in your browser.

> The Vite dev server proxies `/api/*` and `/l/*` to Flask on port 5000, so no CORS issues.

---

## Canary Links — How they work

1. Create a link in the Canary tab (label + destination URL).
2. Copy the generated redirect URL: `http://localhost:5000/l/<id>`
3. Send or embed that URL anywhere you want to track clicks.
4. When someone visits it, Defense Ops:
   - Logs their IP, user-agent, and timestamp
   - Resolves rough geolocation via ip-api.com (free, no key)
   - Fires a Discord embed notification (if webhook is set)
   - 302-redirects them to the real destination

---

## Security notes

- This tool is **single-user / local-only**. Do not expose it to the internet.
- The Vault password is never stored — only a bcrypt hash in `.env`.
- All secrets are read from `.env` — never hardcoded.
- `.env` and `database.db` are in `.gitignore`.

---

## File structure

```
backend/
  app.py              Flask entrypoint + app factory
  config.py           .env loader
  extensions.py       Shared SQLAlchemy instance
  models.py           Link, Hit, MonitoredEmail, Persona
  routes/
    canary.py         Canary CRUD + /l/<id> redirect
    scanner.py        VirusTotal + urlscan.io proxy
    breach.py         Breach watch + LeakCheck.io
    vault.py          Persona CRUD + bcrypt auth
  services/
    geoip.py          ip-api.com wrapper
    virustotal.py     VirusTotal v3 wrapper
    webhook.py        Discord webhook sender
    dns_check.py      Cloudflare trace helper
  requirements.txt
  .env.example

frontend/
  src/
    App.jsx           Root layout + tab nav
    main.jsx          React entry point
    components/
      StatusBar.jsx   Network status bar (Cloudflare trace)
      CanaryTab.jsx   Canary links UI
      ScannerTab.jsx  URL scanner UI
      BreachTab.jsx   Breach watch UI
      VaultTab.jsx    Persona vault UI (password-gated)
    styles/
      theme.css       Dark theme
  vite.config.js      Dev proxy config
  package.json
```
