"""
models.py — SQLAlchemy ORM models for Defense Ops.
Tables: Link, Hit, MonitoredEmail, Persona
"""
from datetime import datetime, timezone
from extensions import db


class Link(db.Model):
    """A canary tracked link."""
    __tablename__ = "links"

    id            = db.Column(db.Integer, primary_key=True)
    label         = db.Column(db.String(120), nullable=False)
    destination   = db.Column(db.Text, nullable=False)
    created_at    = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    hits          = db.relationship("Hit", backref="link", lazy=True, cascade="all, delete-orphan")

    def to_dict(self, include_hits=False):
        d = {
            "id":          self.id,
            "label":       self.label,
            "destination": self.destination,
            "created_at":  self.created_at.isoformat(),
            "hit_count":   len(self.hits),
        }
        if include_hits:
            d["hits"] = [h.to_dict() for h in self.hits]
        return d


class Hit(db.Model):
    """A single visit logged against a canary link."""
    __tablename__ = "hits"

    id          = db.Column(db.Integer, primary_key=True)
    link_id     = db.Column(db.Integer, db.ForeignKey("links.id"), nullable=False)
    ip          = db.Column(db.String(64))
    user_agent  = db.Column(db.Text)
    timestamp   = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    city        = db.Column(db.String(120))
    region      = db.Column(db.String(120))
    country     = db.Column(db.String(120))
    isp         = db.Column(db.String(200))

    def to_dict(self):
        return {
            "id":         self.id,
            "ip":         self.ip,
            "user_agent": self.user_agent,
            "timestamp":  self.timestamp.isoformat(),
            "city":       self.city,
            "region":     self.region,
            "country":    self.country,
            "isp":        self.isp,
        }


class MonitoredEmail(db.Model):
    """An email address under breach surveillance."""
    __tablename__ = "monitored_emails"

    id             = db.Column(db.Integer, primary_key=True)
    email          = db.Column(db.String(254), unique=True, nullable=False)
    added_at       = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    last_checked   = db.Column(db.DateTime, nullable=True)
    flagged        = db.Column(db.Boolean, default=False)
    breach_count   = db.Column(db.Integer, default=0)
    breach_sources = db.Column(db.Text, nullable=True)   # JSON string of source list

    def to_dict(self):
        return {
            "id":             self.id,
            "email":          self.email,
            "added_at":       self.added_at.isoformat(),
            "last_checked":   self.last_checked.isoformat() if self.last_checked else None,
            "flagged":        self.flagged,
            "breach_count":   self.breach_count,
            "breach_sources": self.breach_sources,
        }


class Persona(db.Model):
    """A persona / alias record in the vault."""
    __tablename__ = "personas"

    id             = db.Column(db.Integer, primary_key=True)
    case_label     = db.Column(db.String(120), nullable=False)
    name           = db.Column(db.String(120))
    email          = db.Column(db.String(254))
    phone          = db.Column(db.String(40))
    discord_handle = db.Column(db.String(80))
    notes          = db.Column(db.Text)
    created_at     = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at     = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc),
                               onupdate=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            "id":             self.id,
            "case_label":     self.case_label,
            "name":           self.name,
            "email":          self.email,
            "phone":          self.phone,
            "discord_handle": self.discord_handle,
            "notes":          self.notes,
            "created_at":     self.created_at.isoformat(),
            "updated_at":     self.updated_at.isoformat(),
        }
