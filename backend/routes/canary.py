"""
routes/canary.py — Canary link module endpoints.

  POST /api/canary/links          create a new tracked link
  GET  /api/canary/links          list all links (with hit counts)
  GET  /api/canary/links/<id>     detail + all hits for one link
  DELETE /api/canary/links/<id>   delete a link and its hits
  GET  /l/<link_id>               public redirect route (logs hit, fires webhook)
"""
from flask import Blueprint, request, jsonify, redirect, abort
from extensions import db
from models import Link, Hit
from services import geoip, webhook as wh
from datetime import datetime, timezone

canary_bp = Blueprint("canary", __name__)


# ── Helper ───────────────────────────────────────────────────────────────────

def _real_ip() -> str:
    """Extract visitor IP, respecting X-Forwarded-For when present."""
    xff = request.headers.get("X-Forwarded-For")
    if xff:
        return xff.split(",")[0].strip()
    return request.remote_addr or ""


# ── API endpoints ─────────────────────────────────────────────────────────────

@canary_bp.route("/api/canary/links", methods=["POST"])
def create_link():
    body = request.get_json(silent=True) or {}
    label       = (body.get("label") or "").strip()
    destination = (body.get("destination") or "").strip()

    if not label or not destination:
        return jsonify({"error": "label and destination are required"}), 400
    if not destination.startswith(("http://", "https://")):
        return jsonify({"error": "destination must start with http:// or https://"}), 400

    link = Link(label=label, destination=destination)
    db.session.add(link)
    db.session.commit()
    return jsonify(link.to_dict()), 201


@canary_bp.route("/api/canary/links", methods=["GET"])
def list_links():
    links = Link.query.order_by(Link.created_at.desc()).all()
    return jsonify([l.to_dict() for l in links])


@canary_bp.route("/api/canary/links/<int:link_id>", methods=["GET"])
def get_link(link_id):
    link = db.session.get(Link, link_id)
    if not link:
        return jsonify({"error": "Link not found"}), 404
    return jsonify(link.to_dict(include_hits=True))


@canary_bp.route("/api/canary/links/<int:link_id>", methods=["DELETE"])
def delete_link(link_id):
    link = db.session.get(Link, link_id)
    if not link:
        return jsonify({"error": "Link not found"}), 404
    db.session.delete(link)
    db.session.commit()
    return jsonify({"ok": True})


# ── Public redirect ───────────────────────────────────────────────────────────

@canary_bp.route("/l/<int:link_id>")
def redirect_link(link_id):
    link = db.session.get(Link, link_id)
    if not link:
        abort(404)

    ip         = _real_ip()
    user_agent = request.headers.get("User-Agent", "")
    ts         = datetime.now(timezone.utc)
    geo        = geoip.lookup(ip)

    hit = Hit(
        link_id    = link.id,
        ip         = ip,
        user_agent = user_agent,
        timestamp  = ts,
        city       = geo.get("city"),
        region     = geo.get("region"),
        country    = geo.get("country"),
        isp        = geo.get("isp"),
    )
    db.session.add(hit)
    db.session.commit()

    # Fire webhook asynchronously (best-effort)
    try:
        wh.notify_hit(link.label, ip, geo, user_agent, ts)
    except Exception:
        pass

    return redirect(link.destination, code=302)
