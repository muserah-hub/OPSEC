"""
services/dns_check.py — Cloudflare trace fetcher (used by frontend directly via JS;
this module is a server-side helper stub kept for parity with the folder spec).
"""
import requests

TRACE_URL = "https://1.1.1.1/cdn-cgi/trace"


def fetch_trace() -> dict:
    """Return parsed key=value pairs from Cloudflare's trace endpoint."""
    try:
        r = requests.get(TRACE_URL, timeout=5)
        result = {}
        for line in r.text.strip().splitlines():
            if "=" in line:
                k, _, v = line.partition("=")
                result[k.strip()] = v.strip()
        return result
    except Exception as exc:
        return {"error": str(exc)}
