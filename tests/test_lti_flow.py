"""Regresión: un lanzamiento LTI firmado debe terminar en la página de la herramienta."""
import os
import time
import urllib.parse

os.environ.setdefault("ADMIN_USERNAME", "admin")
os.environ.setdefault("ADMIN_PASSWORD", "admin123")
os.environ.setdefault("PUBLIC_BASE_URL", "http://testserver")
os.environ.setdefault("TOOL_DB_PATH", "/tmp/opencode/lti_test.db")

from fastapi.testclient import TestClient
from app.main import app
from app.lti.validation import compute_signature
from app import db, settings_store

db.init_db()

client = TestClient(app)


def _launch(roles="Student"):
    settings_store.set_value("lti_consumer_key", "key123")
    settings_store.set_value("lti_secret", "secret123")
    params = {
        "lti_message_type": "basic-lti-launch-request",
        "lti_version": "LTI-1p0",
        "oauth_consumer_key": "key123",
        "oauth_version": "1.0",
        "oauth_nonce": str(time.time_ns()),
        "oauth_timestamp": str(int(time.time())),
        "oauth_signature_method": "HMAC-SHA1",
        "resource_link_id": "link-1",
        "tool_consumer_instance_guid": "guid-1",
        "user_id": "user-1",
        "roles": roles,
        "lis_person_name_full": "Alumno Prueba",
    }
    params["oauth_signature"] = compute_signature(
        params, "POST", "http://testserver/lti/launch", "secret123"
    )
    return params


def test_signed_launch_reaches_tool_page():
    r = client.post("/lti/launch", data=_launch(), follow_redirects=True)
    assert r.status_code == 200
    assert "Corrector de Tareas HC" in r.text


def test_tampered_signature_is_rejected():
    p = _launch()
    p["oauth_signature"] = "tampered"
    r = client.post("/lti/launch", data=p, follow_redirects=False)
    assert r.status_code == 401
