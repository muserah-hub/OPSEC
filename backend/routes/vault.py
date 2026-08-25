"""
routes/vault.py — Persona Vault Module.

  POST /api/vault/login               verify vault password → set session flag
  GET  /api/vault/status              check if vault is unlocked in this session
  POST /api/vault/logout              clear vault session
  GET  /api/vault/personas            list all personas (requires vault session)
  POST /api/vault/personas            create persona
  PUT  /api/vault/personas/<id>       update persona
  DELETE /api/vault/personas/<id>     delete persona
"""
import bcrypt
from flask import Blueprint, request, jsonify, session
from extensions import db
from models import Persona
import config

vault_bp = Blueprint("vault", __name__)

VAULT_SESSION_KEY = "vault_unlocked"


def _vault_unlocked() -> bool:
    return session.get(VAULT_SESSION_KEY) is True


def _require_vault(fn):
    """Decorator: returns 401 if vault not unlocked in this session."""
    from functools import wraps
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not _vault_unlocked():
            return jsonify({"error": "Vault is locked"}), 401
        return fn(*args, **kwargs)
    return wrapper


# ── Auth ──────────────────────────────────────────────────────────────────────

@vault_bp.route("/api/vault/login", methods=["POST"])
def vault_login():
    body     = request.get_json(silent=True) or {}
    password = (body.get("password") or "")

    stored_hash = config.VAULT_PASSWORD_HASH
    if not stored_hash:
        return jsonify({"error": "VAULT_PASSWORD_HASH not set in .env"}), 503

    try:
        match = bcrypt.checkpw(password.encode(), stored_hash.encode())
    except Exception:
        match = False

    if match:
        session[VAULT_SESSION_KEY] = True
        return jsonify({"ok": True})
    return jsonify({"error": "Incorrect password"}), 403


@vault_bp.route("/api/vault/status", methods=["GET"])
def vault_status():
    return jsonify({"unlocked": _vault_unlocked()})


@vault_bp.route("/api/vault/logout", methods=["POST"])
def vault_logout():
    session.pop(VAULT_SESSION_KEY, None)
    return jsonify({"ok": True})


# ── CRUD ──────────────────────────────────────────────────────────────────────

@vault_bp.route("/api/vault/personas", methods=["GET"])
@_require_vault
def list_personas():
    personas = Persona.query.order_by(Persona.case_label).all()
    return jsonify([p.to_dict() for p in personas])


@vault_bp.route("/api/vault/personas", methods=["POST"])
@_require_vault
def create_persona():
    body = request.get_json(silent=True) or {}
    case_label = (body.get("case_label") or "").strip()
    if not case_label:
        return jsonify({"error": "case_label is required"}), 400

    p = Persona(
        case_label     = case_label,
        name           = body.get("name", ""),
        email          = body.get("email", ""),
        phone          = body.get("phone", ""),
        discord_handle = body.get("discord_handle", ""),
        notes          = body.get("notes", ""),
    )
    db.session.add(p)
    db.session.commit()
    return jsonify(p.to_dict()), 201


@vault_bp.route("/api/vault/personas/<int:persona_id>", methods=["PUT"])
@_require_vault
def update_persona(persona_id):
    p = db.session.get(Persona, persona_id)
    if not p:
        return jsonify({"error": "Persona not found"}), 404
    body = request.get_json(silent=True) or {}
    for field in ("case_label", "name", "email", "phone", "discord_handle", "notes"):
        if field in body:
            setattr(p, field, body[field])
    db.session.commit()
    return jsonify(p.to_dict())


@vault_bp.route("/api/vault/personas/<int:persona_id>", methods=["DELETE"])
@_require_vault
def delete_persona(persona_id):
    p = db.session.get(Persona, persona_id)
    if not p:
        return jsonify({"error": "Persona not found"}), 404
    db.session.delete(p)
    db.session.commit()
    return jsonify({"ok": True})
