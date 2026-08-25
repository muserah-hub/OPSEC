"""
routes/breach.py — Breach Watch Module.

  GET  /api/breach/emails            list monitored emails
  POST /api/breach/emails            add email to watchlist
  DELETE /api/breach/emails/<id>     remove from watchlist
  POST /api/breach/emails/<id>/check run LeakCheck.io lookup for one email
"""
import json
import requests
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from extensions import db
from models import MonitoredEmail

breach_bp = Blueprint("breach", __name__)

LEAKCHECK_URL = "https://leakcheck.io/api/public?check={email}"


def _leakcheck(email: str) -> dict:
    """
    Query LeakCheck.io public (free) endpoint.
    Returns { found: bool, sources: [...], error: str|None }
    """
    try:
        r = requests.get(
            LEAKCHECK_URL.format(email=email),
            timeout=10,
            headers={"User-Agent": "DefenseOps/1.0 personal-opsec-tool"},
        )
        if r.status_code == 429:
            return {"error": "LeakCheck rate-limited — try again later"}
        r.raise_for_status()
        data    = r.json()
        success = data.get("success", False)
        if not success:
            msg = data.get("error", "Unknown error from LeakCheck")
            return {"error": msg}
        found   = data.get("found", 0)
        sources = data.get("sources", [])
        return {
            "found":   found > 0,
            "count":   found,
            "sources": sources,
            "error":   None,
        }
    except requests.exceptions.Timeout:
        return {"error": "LeakCheck.io request timed out"}
    except Exception as exc:
        return {"error": f"LeakCheck.io error: {exc}"}


@breach_bp.route("/api/breach/emails", methods=["GET"])
def list_emails():
    emails = MonitoredEmail.query.order_by(MonitoredEmail.added_at.desc()).all()
    return jsonify([e.to_dict() for e in emails])


@breach_bp.route("/api/breach/emails", methods=["POST"])
def add_email():
    body  = request.get_json(silent=True) or {}
    email = (body.get("email") or "").strip().lower()

    if not email or "@" not in email:
        return jsonify({"error": "A valid email address is required"}), 400

    if MonitoredEmail.query.filter_by(email=email).first():
        return jsonify({"error": "Email already in watchlist"}), 409

    me = MonitoredEmail(email=email)
    db.session.add(me)
    db.session.commit()
    return jsonify(me.to_dict()), 201


@breach_bp.route("/api/breach/emails/<int:email_id>", methods=["DELETE"])
def delete_email(email_id):
    me = db.session.get(MonitoredEmail, email_id)
    if not me:
        return jsonify({"error": "Email not found"}), 404
    db.session.delete(me)
    db.session.commit()
    return jsonify({"ok": True})


@breach_bp.route("/api/breach/emails/<int:email_id>/check", methods=["POST"])
def check_email(email_id):
    me = db.session.get(MonitoredEmail, email_id)
    if not me:
        return jsonify({"error": "Email not found"}), 404

    result = _leakcheck(me.email)

    if result.get("error"):
        return jsonify({"error": result["error"]}), 502

    me.last_checked   = datetime.now(timezone.utc)
    me.flagged        = result["found"]
    me.breach_count   = result.get("count", 0)
    me.breach_sources = json.dumps(result.get("sources", []))
    db.session.commit()

    return jsonify({**me.to_dict(), "raw": result})
