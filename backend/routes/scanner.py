"""
routes/scanner.py — Link Scanner Module.

  POST /api/scanner/scan    { url }  → combined VT + urlscan verdict
"""
import time
import requests
from flask import Blueprint, request, jsonify
from services import virustotal
import config

scanner_bp = Blueprint("scanner", __name__)

URLSCAN_SUBMIT  = "https://urlscan.io/api/v1/scan/"
URLSCAN_RESULT  = "https://urlscan.io/api/v1/result/{uuid}/"


def _urlscan(url: str) -> dict:
    """Submit URL to urlscan.io and poll for result (free tier)."""
    if not config.URLSCAN_API_KEY:
        return {"error": "urlscan.io API key not configured"}

    headers = {
        "API-Key":      config.URLSCAN_API_KEY,
        "Content-Type": "application/json",
    }
    try:
        sub = requests.post(
            URLSCAN_SUBMIT,
            json={"url": url, "visibility": "private"},
            headers=headers,
            timeout=10,
        )
        if sub.status_code == 400:
            # Already scanned recently — extract uuid from message
            data = sub.json()
            msg  = data.get("message", "")
            if "already" in msg.lower():
                # Try fetching latest result by URL search
                search = requests.get(
                    f"https://urlscan.io/api/v1/search/?q=page.url:\"{url}\"&size=1",
                    headers=headers,
                    timeout=10,
                )
                results = search.json().get("results", [])
                if results:
                    uuid = results[0]["_id"]
                else:
                    return {"error": msg}
            else:
                return {"error": msg}
        else:
            sub.raise_for_status()
            uuid = sub.json().get("uuid")
            if not uuid:
                return {"error": "No UUID returned from urlscan.io"}
    except Exception as exc:
        return {"error": f"urlscan submission failed: {exc}"}

    # Poll for result — up to ~30 s
    for attempt in range(6):
        time.sleep(5)
        try:
            res = requests.get(
                URLSCAN_RESULT.format(uuid=uuid),
                headers=headers,
                timeout=10,
            )
            if res.status_code == 404:
                continue  # not ready yet
            res.raise_for_status()
            data     = res.json()
            verdicts = data.get("verdicts", {}).get("overall", {})
            return {
                "score":       verdicts.get("score", 0),
                "malicious":   verdicts.get("malicious", False),
                "tags":        verdicts.get("tags", []),
                "screenshot":  data.get("screenshot"),
                "report_url":  f"https://urlscan.io/result/{uuid}/",
                "error":       None,
            }
        except Exception as exc:
            return {"error": f"urlscan result fetch failed: {exc}"}

    return {"error": "urlscan.io result timed out — check manually"}


@scanner_bp.route("/api/scanner/scan", methods=["POST"])
def scan():
    body = request.get_json(silent=True) or {}
    url  = (body.get("url") or "").strip()

    if not url:
        return jsonify({"error": "url is required"}), 400
    if not url.startswith(("http://", "https://")):
        return jsonify({"error": "url must start with http:// or https://"}), 400

    vt_result      = virustotal.scan_url(url)
    urlscan_result = _urlscan(url)

    # Derive aggregate verdict
    agg = "clean"
    if vt_result.get("verdict") == "malicious" or urlscan_result.get("malicious"):
        agg = "malicious"
    elif vt_result.get("verdict") == "suspicious" or (urlscan_result.get("score", 0) > 30):
        agg = "suspicious"

    return jsonify({
        "url":        url,
        "verdict":    agg,
        "virustotal": vt_result,
        "urlscan":    urlscan_result,
    })
