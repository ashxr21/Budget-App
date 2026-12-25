"""Pocket Budget backend: accounts and sync.

Run:  python app.py      (http://localhost:5000)
Also serves the built React app from ../frontend/dist when it exists.
"""
import json
import os
import re
import secrets
import sqlite3
from functools import wraps
from pathlib import Path

from flask import Flask, g, jsonify, request, send_from_directory
from itsdangerous import BadSignature, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash

HERE = Path(__file__).parent
DIST = HERE.parent / "frontend" / "dist"
DB_PATH = Path(os.environ.get("DB_PATH", HERE / "budget.db"))
TOKEN_DAYS = 30


def load_secret():
    """Use SECRET_KEY if set; otherwise create one once so restarts keep people signed in."""
    if os.environ.get("SECRET_KEY"):
        return os.environ["SECRET_KEY"]
    path = HERE / ".secret_key"
    if not path.exists():
        path.write_text(secrets.token_hex(32))
    return path.read_text().strip()


app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 2 * 1024 * 1024
app.json.sort_keys = False  # the app compares saved data, so keep key order
tokens = URLSafeTimedSerializer(load_secret(), salt="auth")


def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_error):
    if "db" in g:
        g.pop("db").close()


with sqlite3.connect(DB_PATH) as setup:
    setup.execute("""CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
        password_hash TEXT NOT NULL, state TEXT, version INTEGER NOT NULL DEFAULT 0)""")


def fail(message, status=400):
    return jsonify(error=message), status


def body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def text(data, key):
    value = data.get(key)
    return value.strip() if isinstance(value, str) else ""


def signed_in(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        token = request.headers.get("Authorization", "").removeprefix("Bearer ")
        try:
            user_id = tokens.loads(token, max_age=TOKEN_DAYS * 86400)
        except BadSignature:
            return fail("Please sign in again.", 401)
        user = db().execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user:
            return fail("Please sign in again.", 401)
        return view(user, *args, **kwargs)
    return wrapper


def session_for(user_id, name, email):
    return jsonify(token=tokens.dumps(user_id), name=name, email=email)


@app.post("/api/auth/register")
def register():
    data = body()
    name, email = text(data, "name"), text(data, "email").lower()
    password = data.get("password")
    if not name:
        return fail("Enter your name.")
    if not re.fullmatch(r"\S+@\S+\.\S+", email):
        return fail("Enter a valid email address.")
    if not isinstance(password, str) or len(password) < 8:
        return fail("Password must be at least 8 characters.")
    try:
        with db() as connection:
            cursor = connection.execute(
                "INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)",
                (email, name, generate_password_hash(password)))
    except sqlite3.IntegrityError:
        return fail("That email already has an account. Sign in instead.", 409)
    return session_for(cursor.lastrowid, name, email)


@app.post("/api/auth/login")
def login():
    data = body()
    user = db().execute("SELECT * FROM users WHERE email = ?", (text(data, "email").lower(),)).fetchone()
    password = data.get("password")
    if not user or not isinstance(password, str) or not check_password_hash(user["password_hash"], password):
        return fail("Wrong email or password.", 401)
    return session_for(user["id"], user["name"], user["email"])


@app.put("/api/password")
@signed_in
def change_password(user):
    data = body()
    current, new = data.get("current"), data.get("next")
    if not isinstance(current, str) or not check_password_hash(user["password_hash"], current):
        return fail("Your current password is wrong.")
    if not isinstance(new, str) or len(new) < 8:
        return fail("New password must be at least 8 characters.")
    with db() as connection:
        connection.execute("UPDATE users SET password_hash = ? WHERE id = ?",
                            (generate_password_hash(new), user["id"]))
    return jsonify(ok=True)


def saved(user):
    return {"state": json.loads(user["state"]) if user["state"] else None, "version": user["version"]}


@app.get("/api/state")
@signed_in
def get_state(user):
    return jsonify(saved(user))


@app.put("/api/state")
@signed_in
def put_state(user):
    """Saves a device's copy, but only if it was based on the latest version."""
    data = body()
    state, base = data.get("state"), data.get("base_version")
    required = {"user", "settings", "categories", "expenses", "groups", "groupExpenses"}
    if not isinstance(state, dict) or not required <= state.keys() or not isinstance(base, int):
        return fail("Invalid data.")
    with db() as connection:
        changed = connection.execute(
            "UPDATE users SET state = ?, version = version + 1 WHERE id = ? AND version = ?",
            (json.dumps(state), user["id"], base)).rowcount
    if not changed:  # another device saved first
        latest = db().execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return jsonify(saved(latest)), 409
    return jsonify(version=base + 1)


@app.get("/")
@app.get("/<path:path>")
def frontend(path="index.html"):
    if path.startswith("api/"):
        return fail("Not found.", 404)
    if not DIST.exists():
        return "API is running. Build the frontend with: npm run build", 200
    return send_from_directory(DIST, path if (DIST / path).is_file() else "index.html")


if __name__ == "__main__":
    app.run(port=5000, debug=os.environ.get("FLASK_DEBUG") == "1")