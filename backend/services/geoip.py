"""
services/geoip.py — Resolves an IP address to rough location via ip-api.com (free, no key).
"""
import requests

IP_API_URL = "http://ip-api.com/json/{ip}?fields=status,message,city,regionName,country,isp"


def lookup(ip: str) -> dict:
    """Return city/country/isp for the given IP.  Falls back gracefully on error."""
    if not ip or ip in ("127.0.0.1", "::1"):
        return {"city": "Localhost", "region": "", "country": "", "isp": ""}
    try:
        r = requests.get(IP_API_URL.format(ip=ip), timeout=4)
        data = r.json()
        if data.get("status") == "success":
            return {
                "city":    data.get("city", ""),
                "region":  data.get("regionName", ""),
                "country": data.get("country", ""),
                "isp":     data.get("isp", ""),
            }
    except Exception:
        pass
    return {"city": "Unknown", "region": "", "country": "", "isp": ""}
