import os
import secrets
import sqlite3
from functools import wraps

from flask import (Flask, render_template, request, redirect,
                   jsonify, session, url_for, abort, send_from_directory)

app = Flask(__name__)
# Set SECRET_KEY, ADMIN_USERNAME and ADMIN_PASSWORD as environment variables.
app.secret_key = os.environ.get("SECRET_KEY") or secrets.token_hex(32)
app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax")

ADMIN_USERNAME = os.environ.get("ADMIN_USERNAME", "muthu")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD","Muthu@2006")  # no default on purpose

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "portfolio.db")


# ---------- database ----------
def query(sql, args=(), one=False, commit=False):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        cur = conn.execute(sql, args)
        if commit:
            conn.commit()
            return cur.lastrowid
        rows = cur.fetchall()
        return (rows[0] if rows else None) if one else rows
    finally:
        conn.close()


def init_db():
    for sql in (
        """CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
            email TEXT NOT NULL, subject TEXT, message TEXT NOT NULL,
            submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)""",
        """CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL,
            category TEXT NOT NULL, "desc" TEXT NOT NULL, tech TEXT NOT NULL,
            github TEXT, demo TEXT)""",
        """CREATE TABLE IF NOT EXISTS skills (
            id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
            level TEXT NOT NULL)""",
    ):
        query(sql, commit=True)


init_db()


# ---------- helpers ----------
def is_logged_in():
    return session.get("logged_in", False)


def login_required(page=True):
    def deco(fn):
        @wraps(fn)
        def wrapper(*a, **kw):
            if not is_logged_in():
                if page:
                    return redirect(url_for("login"))
                return jsonify(status="error", message="Please log in again."), 401
            return fn(*a, **kw)
        return wrapper
    return deco


def clean_url(value):
    value = (value or "").strip()
    return value if value.startswith(("http://", "https://")) else ""


def clean_tech(value):
    return ", ".join(t.strip() for t in (value or "").split(",") if t.strip())


def project_form():
    f = request.form
    data = {
        "title": f.get("title", "").strip()[:150],
        "category": f.get("category", "").strip()[:80],
        "desc": f.get("desc", "").strip()[:2000],
        "tech": clean_tech(f.get("tech", ""))[:300],
        "github": clean_url(f.get("github")),
        "demo": clean_url(f.get("demo")),
    }
    ok = all(data[k] for k in ("title", "category", "desc", "tech"))
    return data, ok


@app.context_processor
def inject_csrf():
    session.setdefault("csrf", secrets.token_hex(16))
    return {"csrf_token": session["csrf"]}


@app.before_request
def csrf_protect():
    if (request.method == "POST" and request.path.startswith("/api/")
            and request.path != "/api/contact"):
        sent = request.headers.get("X-CSRF-Token", "")
        if not sent or sent != session.get("csrf"):
            abort(403)


# ---------- public ----------
@app.route("/")
def index():
    projects = []
    for p in query('SELECT id, title, category, "desc", tech, github, demo '
                   "FROM projects ORDER BY id DESC"):
        projects.append({
            "id": p["id"], "title": p["title"], "category": p["category"],
            "desc": p["desc"], "github": p["github"] or "", "demo": p["demo"] or "",
            "tech": [t.strip() for t in (p["tech"] or "").split(",") if t.strip()],
        })
    skills = query("SELECT id, name, level FROM skills ORDER BY id DESC")
    return render_template("index.html", projects=projects, skills=skills)

@app.route("/resume")
def resume():
    folder = os.path.join(BASE_DIR, "static", "resume")
    name = "Muthukumar_Data_Analytics_Resume.pdf"
    if not os.path.isfile(os.path.join(folder, name)):
        return "Resume PDF not found. Put it in static/resume/", 404
    return send_from_directory(folder, name,
                               as_attachment=request.args.get("download") == "1")
@app.route("/resume/view")
def resume_view():
    return render_template("resume_view.html")

@app.route("/api/contact", methods=["POST"])
def contact():
    d = request.get_json(silent=True) or {}
    name = str(d.get("name", "")).strip()[:100]
    email = str(d.get("email", "")).strip()[:150]
    subject = str(d.get("subject", "")).strip()[:150] or "No Subject"
    message = str(d.get("message", "")).strip()[:3000]
    if not name or "@" not in email or not message:
        return jsonify(status="error",
                       message="Please enter a name, a valid email and a message."), 400
    query("INSERT INTO messages (name, email, subject, message) VALUES (?,?,?,?)",
          (name, email, subject, message), commit=True)
    return jsonify(status="success", message="Message sent. I will reply soon!")


# ---------- auth ----------
@app.route("/login", methods=["GET", "POST"])
def login():
    error = None
    if request.method == "POST":
        u = request.form.get("username", "").strip()
        p = request.form.get("password", "")
        if (ADMIN_PASSWORD
                and secrets.compare_digest(u, ADMIN_USERNAME)
                and secrets.compare_digest(p, ADMIN_PASSWORD)):
            session.clear()
            session["logged_in"] = True
            return redirect(url_for("admin"))
        error = ("Admin password is not configured on the server."
                 if not ADMIN_PASSWORD else "Invalid username or password.")
    return render_template("login.html", error=error)


@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("login"))


# ---------- admin pages ----------
@app.route("/admin")
@login_required()
def admin():
    return render_template(
        "admin.html",
        skills=query("SELECT id, name, level FROM skills ORDER BY id DESC"),
        projects=query('SELECT id, title, category, "desc", tech, github, demo '
                       "FROM projects ORDER BY id DESC"),
        messages_list=query("SELECT id, name, email, subject, message, submitted_at "
                            "FROM messages ORDER BY id DESC"),
    )


@app.route("/edit-project/<int:project_id>")
@login_required()
def edit_project(project_id):
    project = query('SELECT id, title, category, "desc", tech, github, demo '
                    "FROM projects WHERE id = ?", (project_id,), one=True)
    if not project:
        return redirect(url_for("admin"))
    return render_template("edit_project.html", project=project)


# ---------- admin API (JSON) ----------
@app.route("/api/add-skill", methods=["POST"])
@login_required(page=False)
def add_skill():
    name = request.form.get("name", "").strip()[:60]
    level = request.form.get("level", "").strip().replace("%", "")
    if not name or not level.isdigit() or not 1 <= int(level) <= 100:
        return jsonify(status="error", message="Enter a name and a level from 1 to 100."), 400
    query("INSERT INTO skills (name, level) VALUES (?, ?)", (name, level), commit=True)
    return jsonify(status="success", message="Skill added.")


@app.route("/api/delete-skill/<int:skill_id>", methods=["POST"])
@login_required(page=False)
def delete_skill(skill_id):
    query("DELETE FROM skills WHERE id = ?", (skill_id,), commit=True)
    return jsonify(status="success", message="Skill deleted.")


@app.route("/api/add-project", methods=["POST"])
@login_required(page=False)
def add_project():
    d, ok = project_form()
    if not ok:
        return jsonify(status="error",
                       message="Fill title, category, description and technologies."), 400
    query('INSERT INTO projects (title, category, "desc", tech, github, demo) '
          "VALUES (?,?,?,?,?,?)",
          (d["title"], d["category"], d["desc"], d["tech"], d["github"], d["demo"]),
          commit=True)
    return jsonify(status="success", message="Project added.")


@app.route("/api/update-project/<int:project_id>", methods=["POST"])
@login_required(page=False)
def update_project(project_id):
    d, ok = project_form()
    if not ok:
        return jsonify(status="error", message="Fill all required fields."), 400
    query('UPDATE projects SET title=?, category=?, "desc"=?, tech=?, github=?, demo=? '
          "WHERE id=?",
          (d["title"], d["category"], d["desc"], d["tech"], d["github"], d["demo"],
           project_id), commit=True)
    return jsonify(status="success", message="Project updated.")


@app.route("/api/delete-project/<int:project_id>", methods=["POST"])
@login_required(page=False)
def delete_project(project_id):
    query("DELETE FROM projects WHERE id = ?", (project_id,), commit=True)
    return jsonify(status="success", message="Project deleted.")


@app.route("/api/delete-message/<int:message_id>", methods=["POST"])
@login_required(page=False)
def delete_message(message_id):
    query("DELETE FROM messages WHERE id = ?", (message_id,), commit=True)
    return jsonify(status="success", message="Message deleted.")


if __name__ == "__main__":
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1")