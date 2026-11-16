from flask import Blueprint, Response, flash, redirect, render_template, request, session, url_for
from flask_login import current_user, login_required, login_user, logout_user

from safespace.hours import WEEKDAYS, ranges_to_hours
from safespace.models import Parent
from safespace.schemas import Policy
from safespace.services import (
    add_child,
    alert_offline_devices,
    authenticate,
    child_report,
    delete_parent,
    export_parent,
    issue_pairing_code,
    owned_child,
    purge_old_reports,
    register_parent,
    request_password_reset,
    reset_password,
    revoke_device,
    set_pin,
    update_policy_from_form,
    verify_email,
)

dashboard = Blueprint("dashboard", __name__, url_prefix="/app", template_folder="templates")


def _session():
    from flask import current_app

    return current_app.extensions["db_session"]()


def _settings():
    from flask import current_app

    return current_app.extensions["settings"]


def _parent() -> Parent:
    user = current_user._get_current_object()
    if not isinstance(user, Parent):
        from safespace.errors import DomainError

        raise DomainError("unauthorized", "Sign in first", 401)
    return user


def _mailer():
    from flask import current_app

    return current_app.extensions["mailer"]


@dashboard.get("/signup")
def signup_form():
    return render_template("signup.html")


@dashboard.post("/signup")
def signup():
    settings = _settings()
    register_parent(
        _session(),
        _mailer(),
        settings.public_url,
        settings.secret_key,
        request.form.get("email", ""),
        request.form.get("password", ""),
    )
    flash("Check your email to confirm the account")
    return redirect(url_for("dashboard.login_form"))


@dashboard.get("/verify/<token>")
def verify(token: str):
    verify_email(_session(), _settings().secret_key, token)
    flash("Email confirmed. You can sign in")
    return redirect(url_for("dashboard.login_form"))


@dashboard.get("/login")
def login_form():
    return render_template("login.html")


@dashboard.post("/login")
def login():
    parent = authenticate(
        _session(), request.form.get("email", ""), request.form.get("password", "")
    )
    login_user(parent)
    return redirect(url_for("dashboard.home"))


@dashboard.post("/logout")
@login_required
def logout():
    logout_user()
    return redirect(url_for("dashboard.login_form"))


@dashboard.get("/forgot")
def forgot_form():
    return render_template("forgot.html")


@dashboard.post("/forgot")
def forgot():
    settings = _settings()
    request_password_reset(
        _session(),
        _mailer(),
        settings.public_url,
        settings.secret_key,
        request.form.get("email", ""),
    )
    flash("If that email has an account, a reset link is on its way")
    return redirect(url_for("dashboard.login_form"))


@dashboard.get("/reset/<token>")
def reset_form(token: str):
    return render_template("reset.html", token=token)


@dashboard.post("/reset/<token>")
def reset(token: str):
    reset_password(_session(), _settings().secret_key, token, request.form.get("password", ""))
    flash("Password saved")
    return redirect(url_for("dashboard.login_form"))


@dashboard.get("/")
@login_required
def home():
    return render_template("home.html", children=_parent().children)


@dashboard.post("/children")
@login_required
def create_child():
    child = add_child(_session(), _parent(), request.form.get("name", ""), "UTC")
    return redirect(url_for("dashboard.child_page", child_id=child.id))


@dashboard.get("/children/<int:child_id>")
@login_required
def child_page(child_id: int):
    child = owned_child(_session(), _parent(), child_id)
    policy = Policy.model_validate(child.policy.document) if child.policy else None
    selected = (
        {day: ranges_to_hours(getattr(policy.quietHours, day)) for day in WEEKDAYS}
        if policy
        else {}
    )
    pairing = session.pop("pairing", None)
    code = pairing["code"] if pairing and pairing.get("child_id") == child.id else None
    return render_template(
        "child.html",
        child=child,
        policy=policy,
        weekdays=WEEKDAYS,
        hours=range(24),
        selected=selected,
        report=child_report(_session(), child),
        pairing_code=code,
    )


@dashboard.post("/children/<int:child_id>/policy")
@login_required
def save_policy(child_id: int):
    child = owned_child(_session(), _parent(), child_id)
    form = {key: request.form.getlist(key) for key in request.form.keys()}
    update_policy_from_form(_session(), child, form)
    flash("Rules saved")
    return redirect(url_for("dashboard.child_page", child_id=child.id))


@dashboard.post("/children/<int:child_id>/pin")
@login_required
def save_pin(child_id: int):
    child = owned_child(_session(), _parent(), child_id)
    set_pin(_session(), child, request.form.get("pin", ""))
    flash("PIN saved")
    return redirect(url_for("dashboard.child_page", child_id=child.id))


@dashboard.post("/children/<int:child_id>/pairing")
@login_required
def pairing(child_id: int):
    child = owned_child(_session(), _parent(), child_id)
    code = issue_pairing_code(_session(), child)
    if request.headers.get("HX-Request"):
        return render_template("pairing.html", child=child, pairing_code=code)
    session["pairing"] = {"child_id": child.id, "code": code}
    return redirect(url_for("dashboard.child_page", child_id=child.id))


@dashboard.post("/children/<int:child_id>/devices/<int:device_id>/revoke")
@login_required
def revoke(child_id: int, device_id: int):
    child = owned_child(_session(), _parent(), child_id)
    revoke_device(_session(), child, device_id)
    flash("Device revoked")
    return redirect(url_for("dashboard.child_page", child_id=child.id))


@dashboard.get("/account")
@login_required
def account():
    return render_template("account.html")


@dashboard.post("/account/delete")
@login_required
def delete_account():
    delete_parent(_session(), _parent(), request.form.get("email", ""))
    logout_user()
    flash("Account deleted")
    return redirect(url_for("dashboard.login_form"))


@dashboard.get("/export.json")
@login_required
def export_json():
    payload = export_parent(_session(), _parent())
    return Response(
        __import__("json").dumps(payload),
        mimetype="application/json",
        headers={"Content-Disposition": "attachment; filename=safespace.json"},
    )


@dashboard.post("/jobs/offline")
def job_offline():
    _require_job_key()
    count = alert_offline_devices(_session(), _mailer())
    return {"alerted": count}


@dashboard.post("/jobs/retention")
def job_retention():
    _require_job_key()
    purge_old_reports(_session(), _settings().retention_days)
    return {"ok": True}


def _require_job_key() -> None:
    expected = _settings().secret_key
    if request.headers.get("X-Job-Key") != expected:
        from safespace.errors import DomainError

        raise DomainError("unauthorized", "That job key did not match", 401)
