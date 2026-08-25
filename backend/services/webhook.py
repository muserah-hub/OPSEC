"""
services/webhook.py — Posts a canary-hit notification to the Discord webhook.
"""
import requests
from datetime import datetime
import config


def notify_hit(label: str, ip: str, location: dict, user_agent: str, timestamp: datetime) -> None:
    """Fire-and-forget Discord notification.  Silently fails if webhook not configured."""
    url = config.DISCORD_WEBHOOK_URL
    if not url:
        return

    loc_str = ", ".join(filter(None, [
        location.get("city"),
        location.get("region"),
        location.get("country"),
    ])) or "Unknown"

    payload = {
        "username": "Defense Ops · Canary",
        "embeds": [{
            "title": f"🪤 Canary Hit: **{label}**",
            "color": 0xFF4444,
            "fields": [
                {"name": "IP",         "value": ip or "unknown", "inline": True},
                {"name": "Location",   "value": loc_str,         "inline": True},
                {"name": "ISP",        "value": location.get("isp", "—"), "inline": True},
                {"name": "User-Agent", "value": f"```{(user_agent or '—')[:200]}```", "inline": False},
                {"name": "Timestamp",  "value": timestamp.strftime("%Y-%m-%d %H:%M:%S UTC"), "inline": False},
            ],
            "footer": {"text": "Defense Ops — local canary system"},
        }]
    }

    try:
        requests.post(url, json=payload, timeout=5)
    except Exception:
        pass  # webhook failure must never break the redirect
