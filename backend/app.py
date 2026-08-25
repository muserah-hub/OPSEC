"""
app.py — Defense Ops Flask entrypoint.
"""
from flask import Flask
from flask_cors import CORS
from extensions import db
import config


def create_app() -> Flask:
    app = Flask(__name__)
    app.config["SECRET_KEY"]            = config.SECRET_KEY
    app.config["SQLALCHEMY_DATABASE_URI"] = config.DATABASE_URL
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    # Allow all origins in local dev (single-user tool)
    CORS(app, resources={r"/api/*": {"origins": "*"}, r"/l/*": {"origins": "*"}})

    db.init_app(app)

    # ── Register blueprints ──────────────────────────────────────────────────
    from routes.canary  import canary_bp
    from routes.scanner import scanner_bp
    from routes.breach  import breach_bp
    from routes.vault   import vault_bp

    app.register_blueprint(canary_bp)
    app.register_blueprint(scanner_bp)
    app.register_blueprint(breach_bp)
    app.register_blueprint(vault_bp)

    with app.app_context():
        db.create_all()

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True, port=5000)
