"""
services/virustotal.py — VirusTotal v3 URL scan wrapper (free tier).
"""
import base64
import time
import requests
import config

VT_BASE = "https://www.virustotal.com/api/v3"


def _headers() -> dict:
    return {"x-apikey": config.VIRUSTOTAL_API_KEY}


def _url_id(url: str) -> str:
    """VirusTotal URL identifier = base64url(url) without padding."""
    return base64.urlsafe_b64encode(url.encode()).decode().rstrip("=")


def scan_url(url: str) -> dict:
    """
    Submit URL to VT and poll for the analysis result (up to ~15 s).
    Returns a dict with keys: verdict, stats, permalink, error.
    """
    if not config.VIRUSTOTAL_API_KEY:
        return {"error": "VirusTotal API key not configured"}

    # 1 — Submit
    try:
        sub = requests.post(
            f"{VT_BASE}/urls",
            headers=_headers(),
            data={"url": url},
            timeout=10,
        )
        sub.raise_for_status()
        analysis_id = sub.json()["data"]["id"]
    except Exception as exc:
        return {"error": f"VT submission failed: {exc}"}

    # 2 — Poll analysis (max 5 attempts × 3 s)
    for _ in range(5):
        time.sleep(3)
        try:
            res = requests.get(
                f"{VT_BASE}/analyses/{analysis_id}",
                headers=_headers(),
                timeout=10,
            )
            res.raise_for_status()
            data   = res.json()["data"]
            status = data["attributes"]["status"]
            if status == "completed":
                stats = data["attributes"]["stats"]
                mal   = stats.get("malicious", 0)
                sus   = stats.get("suspicious", 0)
                if mal > 0:
                    verdict = "malicious"
                elif sus > 0:
                    verdict = "suspicious"
                else:
                    verdict = "clean"
                uid = _url_id(url)
                return {
                    "verdict":   verdict,
                    "stats":     stats,
                    "permalink": f"https://www.virustotal.com/gui/url/{uid}",
                    "error":     None,
                }
        except Exception as exc:
            return {"error": f"VT poll failed: {exc}"}

    return {"error": "VT analysis timed out — try again in a moment"}
