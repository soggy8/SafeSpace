import json
import logging
import re
import uuid
from typing import cast

from flask import Flask, flash, g, jsonify, redirect, request, url_for
from flask.typing import RouteCallable
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_login import LoginManager
from flask_wtf.csrf import CSRFProtect
from pydantic import ValidationError
from sqlalchemy import text
from werkzeug.exceptions import HTTPException

from safespace import __version__
from safespace.api import api
from safespace.config import Settings
from safespace.dashboard import dashboard
from safespace.db import build_session_factory
from safespace.errors import DomainError
from safespace.mailer import build_mailer
from safespace.models import Parent

log = logging.getLogger("safespace")
login_manager = LoginManager()
login_manager.login_view = "dashboard.login_form"  # pyright: ignore[reportAttributeAccessIssue]
csrf = CSRFProtect()


def create_app(settings: Settings | None = None) -> Flask:
    if not log.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(message)s"))
        log.addHandler(handler)
    log.setLevel(logging.INFO)
    settings = settings or Settings()
    settings.assert_production_safe()
    app = Flask(__name__, static_folder="static", template_folder="templates")
    app.config["SECRET_KEY"] = settings.secret_key
    app.config["SESSION_COOKIE_SECURE"] = settings.cookie_secure
    app.config["SESSION_COOKIE_HTTPONLY"] = True
    app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
    app.config["RATELIMIT_ENABLED"] = not settings.testing

    sessions = build_session_factory(settings)
    app.extensions["db_session"] = sessions
    app.extensions["settings"] = settings
    app.extensions["mailer"] = build_mailer(settings)

    login_manager.init_app(app)
    csrf.init_app(app)
    # Unpacked extensions get a path-based id, so local runs accept any
    # chrome-extension origin. Production sets COOKIE_SECURE and one origin.
    origins: list[str] | list[re.Pattern[str]] = [settings.extension_origin]
    if not settings.cookie_secure:
        origins = [re.compile(r"chrome-extension://[a-p]+")]
    CORS(app, resources={r"/api/*": {"origins": origins}})
    limiter = Limiter(get_remote_address, app=app, default_limits=[], storage_uri="memory://")
    app.extensions["limiter"] = limiter

    app.register_blueprint(api)
    app.register_blueprint(dashboard)
    csrf.exempt(api)
    csrf.exempt(app.view_functions["dashboard.job_offline"])
    csrf.exempt(app.view_functions["dashboard.job_retention"])
    for endpoint, rule in (
        ("api.pair", "10/minute"),
        ("dashboard.login", "10/minute"),
        ("dashboard.forgot", "5/minute"),
        ("dashboard.signup", "5/minute"),
    ):
        app.view_functions[endpoint] = cast(
            RouteCallable, limiter.limit(rule)(app.view_functions[endpoint])
        )

    @login_manager.user_loader
    def load_parent(user_id: str) -> Parent | None:
        return sessions.get(Parent, int(user_id))

    @app.context_processor
    def inject_support() -> dict[str, str]:
        return {"support_url": settings.support_url}

    @app.before_request
    def start_request() -> None:
        g.request_id = uuid.uuid4().hex[:12]

    @app.after_request
    def finish_request(response):
        response.headers["X-Request-Id"] = getattr(g, "request_id", "")
        if request.path != "/healthz":
            log.info(
                json.dumps(
                    {
                        "request_id": getattr(g, "request_id", ""),
                        "method": request.method,
                        "path": request.path,
                        "status": response.status_code,
                    }
                )
            )
        return response

    @app.teardown_appcontext
    def close_session(_error: BaseException | None) -> None:
        sessions.remove()

    @app.get("/healthz")
    def health():
        sessions().execute(text("SELECT 1"))
        return {"status": "ok", "version": __version__}

    @app.get("/")
    def root():
        return redirect(url_for("dashboard.home"))

    @app.errorhandler(DomainError)
    def domain_error(error: DomainError):
        sessions().rollback()
        if request.path.startswith("/api/") or request.path.startswith("/app/jobs"):
            return jsonify({"error": {"code": error.code, "message": error.message}}), error.status
        flash(error.message)
        return redirect(request.referrer or url_for("dashboard.login_form"))

    @app.errorhandler(ValidationError)
    def invalid(error: ValidationError):
        sessions().rollback()
        message = "Check the form and try again"
        if error.errors():
            message = str(error.errors()[0].get("msg", message))
        if request.path.startswith("/api/"):
            return jsonify({"error": {"code": "invalid", "message": message}}), 422
        flash(message)
        return redirect(request.referrer or url_for("dashboard.home"))

    @app.errorhandler(HTTPException)
    def http_error(error: HTTPException):
        if request.path.startswith("/api/"):
            return jsonify(
                {"error": {"code": "http", "message": error.description or "Request failed"}}
            ), error.code or 500
        return error

    if not settings.testing:

        @app.errorhandler(Exception)
        def unexpected(error: Exception):
            if isinstance(error, HTTPException):
                return http_error(error)
            log.exception("request_id=%s failed", getattr(g, "request_id", ""))
            sessions().rollback()
            if request.path.startswith("/api/"):
                return jsonify(
                    {"error": {"code": "server", "message": "Something went wrong"}}
                ), 500
            flash("Something went wrong. Try again")
            return redirect(url_for("dashboard.home"))

    return app
