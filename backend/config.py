"""
config.py — Loads all environment variables from .env
All secrets are read here; never hardcoded elsewhere.
"""
import os
from dotenv import load_dotenv

load_dotenv()

# ── Discord ──────────────────────────────────────────────────────────────────
DISCORD_WEBHOOK_URL: str = os.getenv("DISCORD_WEBHOOK_URL", "")

# ── VirusTotal ───────────────────────────────────────────────────────────────
VIRUSTOTAL_API_KEY: str = os.getenv("VIRUSTOTAL_API_KEY", "")

# ── urlscan.io ───────────────────────────────────────────────────────────────
URLSCAN_API_KEY: str = os.getenv("URLSCAN_API_KEY", "")

# ── Vault password (bcrypt hash stored in .env) ──────────────────────────────
VAULT_PASSWORD_HASH: str = os.getenv("VAULT_PASSWORD_HASH", "")

# ── Flask ─────────────────────────────────────────────────────────────────────
SECRET_KEY: str = os.getenv("SECRET_KEY", "change-me-in-production")
DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///database.db")
