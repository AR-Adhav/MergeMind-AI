
import os
import re
import json
import math
import ssl
import secrets
import logging
import smtplib

from functools import wraps
from email.message import EmailMessage
from datetime import date, datetime, timedelta, timezone

import psycopg
from psycopg.rows import dict_row

from flask import Flask, request, jsonify, session
from flask_cors import CORS
from dotenv import load_dotenv

from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)

from google import genai
from google.genai import errors as genai_errors
from google.genai import types as genai_types


# ==================================================
# CONFIGURATION
# ==================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

load_dotenv(os.path.join(BASE_DIR, ".env"))

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is missing from environment variables.")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

FRONTEND_URL = os.getenv(
    "FRONTEND_URL",
    "http://localhost:5173"
).rstrip("/")

IS_PRODUCTION = (
    os.getenv("SESSION_COOKIE_SECURE", "False").lower() == "true"
)

app = Flask(__name__)

app.config.update(
    SECRET_KEY=os.getenv("FLASK_SECRET_KEY"),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE=os.getenv(
        "SESSION_COOKIE_SAMESITE", "Lax"
    ),
    SESSION_COOKIE_SECURE=IS_PRODUCTION,
    SESSION_COOKIE_NAME="codebridge_session",
    PERMANENT_SESSION_LIFETIME=timedelta(days=7)
)

if not app.config["SECRET_KEY"]:
    raise RuntimeError(
        "FLASK_SECRET_KEY is missing from environment variables."
    )


# ==================================================
# CORS
# ==================================================

allowed_origins = list(dict.fromkeys(
    origin for origin in [
        FRONTEND_URL,
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ]
    if origin
))

CORS(
    app,
    resources={
        r"/api/*": {
            "origins": allowed_origins,
            "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            "allow_headers": ["Content-Type", "Authorization"],
        }
    },
    supports_credentials=True,
)

app.logger.setLevel(logging.INFO)


# ==================================================
# GEMINI
# ==================================================

GEMINI_TIMEOUT_MS = int(os.getenv("GEMINI_TIMEOUT_MS", "15000"))
ROADMAP_TIMEOUT_MS = int(os.getenv("GEMINI_ROADMAP_TIMEOUT_MS", "45000"))

_fallback_env = os.getenv(
    "GEMINI_FALLBACK_MODELS",
    "gemini-3.5-flash-lite,gemini-3.5-flash,gemini-3.1-flash-lite"
)
GEMINI_MODEL_CANDIDATES = list(dict.fromkeys(
    m.strip()
    for m in [GEMINI_MODEL, *_fallback_env.split(",")]
    if m and m.strip()
))

client = (
    genai.Client(
        api_key=GEMINI_API_KEY,
        http_options=genai_types.HttpOptions(timeout=GEMINI_TIMEOUT_MS),
    )
    if GEMINI_API_KEY else None
)

MAX_ATTEMPTS = 2
ROADMAP_ATTEMPTS = 3
ROADMAP_MAX_OUTPUT_TOKENS = 8192
MAX_ROADMAP_WEEKS = 12


class AIServiceError(Exception):
    def __init__(self, message, status_code=502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _extract_json_object(raw_text):
    text = (raw_text or "").strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    if not text:
        raise ValueError("Gemini returned an empty response.")
    parsed = json.loads(text)
    if not isinstance(parsed, dict):
        raise ValueError("Gemini returned a non-object JSON payload.")
    return parsed


def _is_retryable_ai_error(err):
    if isinstance(err, (TimeoutError, ValueError, json.JSONDecodeError)):
        return True
    err_name = type(err).__name__.lower()
    if "timeout" in err_name:
        return True
    if isinstance(err, genai_errors.APIError):
        code = getattr(err, "code", None)
        status = str(getattr(err, "status", "") or "").upper()
        if code in (404, 408, 429, 500, 502, 503, 504):
            return True
        if status in ("UNAVAILABLE", "DEADLINE_EXCEEDED", "RESOURCE_EXHAUSTED", "INTERNAL", "NOT_FOUND"):
            return True
    return False


def _map_ai_error(err):
    if isinstance(err, AIServiceError):
        return err.message, err.status_code

    err_name = type(err).__name__.lower()
    if isinstance(err, TimeoutError) or "timeout" in err_name:
        return "AI service timed out while generating a response. Please try again.", 504

    if isinstance(err, genai_errors.APIError):
        code = getattr(err, "code", None)
        status = str(getattr(err, "status", "") or "").upper()
        if code == 504 or status == "DEADLINE_EXCEEDED":
            return "AI service timed out while generating a response. Please try again.", 504
        if code == 429 or status == "RESOURCE_EXHAUSTED":
            return "AI service quota or rate limit was reached. Please wait a moment and try again.", 429
        if code == 503 or status == "UNAVAILABLE":
            return "AI service is temporarily experiencing high demand. Please try again shortly.", 503
        if code in (401, 403) or status in ("UNAUTHENTICATED", "PERMISSION_DENIED"):
            return "AI service authentication failed. Please check the server Gemini API key configuration.", 502
        if code == 404 or status == "NOT_FOUND":
            return "Configured Gemini model is unavailable. Please check GEMINI_MODEL configuration.", 502

    if isinstance(err, (json.JSONDecodeError, ValueError)):
        return "AI returned an invalid or incomplete response. Please try again.", 502

    return "AI service request failed. Please try again later.", 502


def generate_gemini_json(prompt, *, temperature=None, max_output_tokens=None, timeout_ms=GEMINI_TIMEOUT_MS):
    if not client:
        raise AIServiceError(
            "Gemini API is not configured. Please check GEMINI_API_KEY.",
            status_code=503,
        )

    config_kwargs = {
        "response_mime_type": "application/json",
        "http_options": genai_types.HttpOptions(timeout=timeout_ms),
    }
    if temperature is not None:
        config_kwargs["temperature"] = temperature
    if max_output_tokens is not None:
        config_kwargs["max_output_tokens"] = max_output_tokens

    last_error = None
    for idx, model_name in enumerate(GEMINI_MODEL_CANDIDATES):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=genai_types.GenerateContentConfig(**config_kwargs),
            )
            result = _extract_json_object(getattr(response, "text", None))
            return result, model_name
        except Exception as err:
            last_error = err
            app.logger.warning(
                "Gemini request failed on model %s (%s: %s)",
                model_name,
                type(err).__name__,
                getattr(err, "code", None) or str(err)[:160],
            )
            if idx < len(GEMINI_MODEL_CANDIDATES) - 1 and _is_retryable_ai_error(err):
                continue
            break

    msg, status_code = _map_ai_error(last_error)
    raise AIServiceError(msg, status_code=status_code)


# ==================================================
# EMAIL VERIFICATION SETTINGS
# ==================================================

OTP_EXPIRY_MINUTES = 5
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_SECONDS = 60

EMAIL_REGEX = re.compile(
    r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
)


# ==================================================
# DATABASE - NEON POSTGRESQL
# ==================================================

class DatabaseConnection:

    def __init__(self):

        self.connection = psycopg.connect(
            DATABASE_URL,
            row_factory=dict_row,
            connect_timeout=15
        )

    def execute(self, query, parameters=()):

        query = query.replace("?", "%s")

        return self.connection.execute(
            query,
            parameters
        )

    def commit(self):
        self.connection.commit()

    def rollback(self):
        self.connection.rollback()

    def close(self):
        self.connection.close()


def get_db():
    return DatabaseConnection()


def init_db():

    connection = get_db()

    try:

        # USERS TABLE

        connection.execute("""
            CREATE TABLE IF NOT EXISTS users (

                id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,

                name TEXT NOT NULL,

                email TEXT NOT NULL UNIQUE,

                password_hash TEXT NOT NULL,

                role TEXT NOT NULL CHECK (
                    role IN ('job_seeker', 'recruiter', 'admin')
                ),

                recruiter_status TEXT DEFAULT 'not_applicable',

                email_verified BOOLEAN NOT NULL DEFAULT TRUE,

                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # Add the column safely to existing Neon databases.
        # Existing accounts remain verified.

        connection.execute("""
            ALTER TABLE users
            ADD COLUMN IF NOT EXISTS email_verified
            BOOLEAN NOT NULL DEFAULT TRUE
        """)

        # EMAIL OTP TABLE

        connection.execute("""
            CREATE TABLE IF NOT EXISTS email_verifications (

                user_id BIGINT PRIMARY KEY,

                otp_hash TEXT NOT NULL,

                expires_at TIMESTAMPTZ NOT NULL,

                attempts INTEGER NOT NULL DEFAULT 0,

                last_sent_at TIMESTAMPTZ NOT NULL,

                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

                FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            )
        """)

        # JOBS TABLE

        connection.execute("""
            CREATE TABLE IF NOT EXISTS jobs (

                id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,

                recruiter_id BIGINT,

                title TEXT NOT NULL,

                company TEXT NOT NULL,

                type TEXT NOT NULL,

                level TEXT NOT NULL,

                location TEXT,

                salary TEXT,

                description TEXT,

                skills TEXT,

                status TEXT DEFAULT 'pending',

                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

                FOREIGN KEY (recruiter_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            )
        """)

        # ROADMAP TASKS TABLE

        connection.execute("""
            CREATE TABLE IF NOT EXISTS roadmap_tasks (

                id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,

                user_id BIGINT NOT NULL,

                task_id TEXT NOT NULL,

                task_text TEXT NOT NULL,

                week_number INTEGER NOT NULL,

                completed INTEGER NOT NULL DEFAULT 0,

                status TEXT NOT NULL DEFAULT 'pending',

                completed_at TEXT,

                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

                UNIQUE(user_id, task_id),

                FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            )
        """)

        connection.execute("""
            ALTER TABLE roadmap_tasks
            ADD COLUMN IF NOT EXISTS status
            TEXT NOT NULL DEFAULT 'pending'
        """)

        connection.execute("""
            UPDATE roadmap_tasks
            SET status = 'completed'
            WHERE completed = 1
              AND status != 'completed'
        """)

        # PROFILE VISITS TABLE

        connection.execute("""
            CREATE TABLE IF NOT EXISTS profile_visits (

                id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,

                user_id BIGINT NOT NULL,

                visit_date TEXT NOT NULL,

                UNIQUE(user_id, visit_date),

                FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            )
        """)

        connection.commit()

        app.logger.info(
            "Neon PostgreSQL database initialized successfully."
        )

    except Exception:

        connection.rollback()

        app.logger.exception(
            "Database initialization failed."
        )

        raise

    finally:

        connection.close()


# ==================================================
# EMAIL SENDING FUNCTION
# ==================================================

def send_email(to_email, subject, body):

    smtp_host = os.getenv(
        "SMTP_HOST",
        "smtp.gmail.com"
    )

    smtp_port = int(
        os.getenv("SMTP_PORT", 587)
    )

    smtp_user = os.getenv("SMTP_USER", "")

    smtp_pass = os.getenv("SMTP_PASS", "")

    if not smtp_user or not smtp_pass:

        raise RuntimeError(
            "SMTP credentials are not configured."
        )

    message = EmailMessage()

    message["Subject"] = subject

    message["From"] = smtp_user

    message["To"] = to_email

    message.set_content(body)

    with smtplib.SMTP(
        smtp_host,
        smtp_port,
        timeout=30
    ) as server:

        server.ehlo()

        server.starttls(
            context=ssl.create_default_context()
        )

        server.ehlo()

        server.login(
            smtp_user,
            smtp_pass
        )

        server.send_message(message)


# ==================================================
# GENERATE AND STORE OTP
# ==================================================

def create_email_otp(connection, user_id):

    otp = f"{secrets.randbelow(1000000):06d}"

    otp_hash = generate_password_hash(otp)

    now = datetime.now(timezone.utc)

    expires_at = now + timedelta(
        minutes=OTP_EXPIRY_MINUTES
    )

    connection.execute("""
        INSERT INTO email_verifications (
            user_id,
            otp_hash,
            expires_at,
            attempts,
            last_sent_at
        )
        VALUES (?, ?, ?, 0, ?)

        ON CONFLICT (user_id)
        DO UPDATE SET
            otp_hash = EXCLUDED.otp_hash,
            expires_at = EXCLUDED.expires_at,
            attempts = 0,
            last_sent_at = EXCLUDED.last_sent_at
    """, (
        user_id,
        otp_hash,
        expires_at,
        now
    ))

    return otp


def send_verification_otp(user, otp):

    subject = "Verify your MergeMind AI email"

    body = f"""
Hello {user['name']},

Welcome to MergeMind AI!

Your email verification code is:

{otp}

This code will expire in {OTP_EXPIRY_MINUTES} minutes.

Do not share this code with anyone.

If you did not create this account, you can ignore this email.

Regards,
MergeMind AI Team
"""

    send_email(
        user["email"],
        subject,
        body
    )


# ==================================================
# CREATE OWNER ADMIN ACCOUNT
# ==================================================

def create_owner_admin():

    owner_email = os.getenv(
        "OWNER_EMAIL",
        ""
    ).strip().lower()

    owner_password = os.getenv(
        "OWNER_PASSWORD",
        ""
    )

    if not owner_email or not owner_password:

        app.logger.warning(
            "Owner admin credentials are not configured."
        )

        return

    connection = get_db()

    try:

        existing_admin = connection.execute(
            "SELECT id FROM users WHERE email = ?",
            (owner_email,)
        ).fetchone()

        if existing_admin:

            app.logger.info(
                "Owner admin account already exists."
            )

            return

        password_hash = generate_password_hash(
            owner_password
        )

        connection.execute("""
            INSERT INTO users (
                name,
                email,
                password_hash,
                role,
                recruiter_status,
                email_verified
            )
            VALUES (
                ?,
                ?,
                ?,
                'admin',
                'not_applicable',
                TRUE
            )
            ON CONFLICT (email) DO NOTHING
        """, (
            "CodeBridge Owner",
            owner_email,
            password_hash
        ))

        connection.commit()

        app.logger.info(
            "Owner admin account checked/created."
        )

    except psycopg.Error:

        connection.rollback()

        app.logger.exception(
            "Could not create owner admin."
        )

        raise

    finally:

        connection.close()


# ==================================================
# AUTHENTICATION DECORATORS
# ==================================================

def login_required(view_function):

    @wraps(view_function)
    def wrapper(*args, **kwargs):

        if not session.get("user_id"):

            return jsonify({
                "error": "Please log in first."
            }), 401

        return view_function(*args, **kwargs)

    return wrapper


def role_required(*allowed_roles):

    def decorator(view_function):

        @wraps(view_function)
        def wrapper(*args, **kwargs):

            if not session.get("user_id"):

                return jsonify({
                    "error": "Please log in first."
                }), 401

            if session.get("role") not in allowed_roles:

                return jsonify({
                    "error": "You are not authorized to access this resource."
                }), 403

            return view_function(*args, **kwargs)

        return wrapper

    return decorator


def get_public_user(user):

    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "recruiter_status": user["recruiter_status"],
        "email_verified": user["email_verified"]
    }


# ==================================================
# SAMPLE JOBS
# ==================================================

SAMPLE_JOBS = [

    {
        "id": 1,
        "title": "Python Developer Intern",
        "organization": "Demo Opportunity",
        "company": "Demo Tech Corp",
        "type": "Internship",
        "level": "Beginner",
        "location": "Remote",
        "salary": "Stipend Provided",
        "description": "Build backend automation scripts and REST APIs using Python and Flask.",
        "skills": [
            "Python",
            "Git",
            "Problem solving"
        ],
        "source": "Demo data — verify before applying"
    },

    {
        "id": 2,
        "title": "Frontend Apprentice",
        "organization": "Demo Opportunity",
        "company": "WebStart Labs",
        "type": "Apprenticeship",
        "level": "Beginner",
        "location": "Remote",
        "salary": "Paid Training",
        "description": "Learn modern component-driven development with React and Vite.",
        "skills": [
            "HTML",
            "CSS",
            "JavaScript",
            "React"
        ],
        "source": "Demo data — verify before applying"
    }

]


# ==================================================
# GENERAL API & JOBS ENDPOINTS
# ==================================================

@app.get("/api/health")
def health():

    return jsonify({
        "status": "ok",
        "service": "MergeMind AI API"
    })


@app.get("/api/jobs")
def get_public_jobs():

    connection = get_db()

    try:

        approved_db_jobs = connection.execute("""
            SELECT *
            FROM jobs
            WHERE status = 'approved'
            ORDER BY id DESC
        """).fetchall()

        formatted_db_jobs = []

        for row in approved_db_jobs:

            job = dict(row)

            if isinstance(job["skills"], str):

                job["skills"] = [
                    skill.strip()
                    for skill in job["skills"].split(",")
                    if skill.strip()
                ]

            formatted_db_jobs.append(job)

        return jsonify({
            "jobs": SAMPLE_JOBS + formatted_db_jobs
        })

    finally:

        connection.close()


@app.post("/api/jobs/create")
@role_required("recruiter")
def create_job_opportunity():

    user_id = session["user_id"]

    connection = get_db()

    try:

        user = connection.execute(
            "SELECT recruiter_status FROM users WHERE id = ?",
            (user_id,)
        ).fetchone()

        if not user or user["recruiter_status"] != "approved":

            return jsonify({
                "error": "Your recruiter account is pending verification by the owner."
            }), 403

        data = request.get_json(silent=True) or {}

        title = str(data.get("title", "")).strip()
        company = str(data.get("company", "")).strip()

        job_type = str(
            data.get("type", "Internship")
        ).strip()

        level = str(
            data.get("level", "Beginner")
        ).strip()

        location = str(
            data.get("location", "Remote")
        ).strip()

        salary = str(
            data.get("salary", "Stipend Provided")
        ).strip()

        description = str(
            data.get("description", "")
        ).strip()

        skills = data.get("skills", [])

        skills_str = (
            ", ".join(skills)
            if isinstance(skills, list)
            else str(skills)
        )

        if not title or not company:

            return jsonify({
                "error": "Title and company are required."
            }), 400

        connection.execute("""
            INSERT INTO jobs (
                recruiter_id,
                title,
                company,
                type,
                level,
                location,
                salary,
                description,
                skills,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
        """, (
            user_id,
            title,
            company,
            job_type,
            level,
            location,
            salary,
            description,
            skills_str
        ))

        connection.commit()

        return jsonify({
            "message": "Job posted successfully! Pending owner verification."
        }), 201

    finally:

        connection.close()


@app.get("/api/jobs/recruiter")
@role_required("recruiter")
def get_recruiter_jobs():

    connection = get_db()

    try:

        jobs = connection.execute("""
            SELECT *
            FROM jobs
            WHERE recruiter_id = ?
            ORDER BY id DESC
        """, (session["user_id"],)).fetchall()

        return jsonify({
            "jobs": [dict(job) for job in jobs]
        })

    finally:

        connection.close()


@app.get("/api/admin/recruiters/pending")
@role_required("admin")
def get_pending_recruiters():

    connection = get_db()

    try:

        users = connection.execute("""
            SELECT
                id,
                name,
                email,
                recruiter_status,
                created_at
            FROM users
            WHERE role = 'recruiter'
              AND recruiter_status = 'pending'
        """).fetchall()

        return jsonify({
            "pending_recruiters": [
                dict(user) for user in users
            ]
        })

    finally:

        connection.close()


@app.post("/api/admin/recruiters/<int:user_id>/verify")
@role_required("admin")
def verify_recruiter(user_id):

    data = request.get_json(silent=True) or {}

    status = data.get("status")

    if status not in ("approved", "rejected"):

        return jsonify({
            "error": "Invalid status."
        }), 400

    connection = get_db()

    try:

        cursor = connection.execute("""
            UPDATE users
            SET recruiter_status = ?
            WHERE id = ?
              AND role = 'recruiter'
        """, (status, user_id))

        connection.commit()

        if cursor.rowcount == 0:

            return jsonify({
                "error": "Recruiter not found."
            }), 404

        return jsonify({
            "message": f"Recruiter {status} successfully."
        })

    finally:

        connection.close()


# ==================================================
# RECRUITER VERIFICATION EMAIL
# ==================================================

@app.post("/api/recruiter/request-verification")
@login_required
def request_recruiter_verification():

    user_id = session.get("user_id")

    connection = get_db()

    try:

        user = connection.execute("""
            SELECT
                name,
                email,
                recruiter_status
            FROM users
            WHERE id = ?
        """, (user_id,)).fetchone()

        if not user:

            return jsonify({
                "error": "User not found."
            }), 404

        owner_email = os.getenv("OWNER_EMAIL")

        if not owner_email:

            return jsonify({
                "error": "Owner email is not configured."
            }), 500

        msg = EmailMessage()

        msg["Subject"] = (
            f"Recruiter Verification Request - {user['name']}"
        )

        smtp_user = os.getenv("SMTP_USER") or owner_email
        msg["From"] = smtp_user
        msg["To"] = owner_email

        msg.set_content(f"""
Hello MergeMind AI Owner,

A new recruiter has requested account verification:

Name: {user['name']}
Email: {user['email']}
User ID: #{user_id}
Current Status: {user['recruiter_status']}

Please log into your Admin Owner Panel to review this account.

Best regards,
MergeMind AI System
""")

        smtp_pass = os.getenv("SMTP_PASS", "")

        if not smtp_pass:

            return jsonify({
                "error": "Email server credentials are not configured."
            }), 500

        with smtplib.SMTP(
            os.getenv("SMTP_HOST", "smtp.gmail.com"),
            int(os.getenv("SMTP_PORT", 587)),
            timeout=30
        ) as server:

            server.ehlo()

            server.starttls(
                context=ssl.create_default_context()
            )

            server.ehlo()

            server.login(smtp_user, smtp_pass)

            server.send_message(msg)

        return jsonify({
            "message": "Verification request sent successfully to the platform owner!"
        }), 200

    except Exception:

        app.logger.exception(
            "Failed to send recruiter verification email."
        )

        return jsonify({
            "error": "Unable to send verification email. Please try again later."
        }), 500

    finally:

        connection.close()


# ==================================================
# REGISTER
# ==================================================

@app.post("/api/auth/register")
def register():

    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()

    email = str(
        data.get("email", "")
    ).strip().lower()

    password = str(data.get("password", ""))

    role = str(
        data.get("role", "job_seeker")
    ).strip().lower()

    if role not in ("job_seeker", "recruiter"):

        return jsonify({
            "error": "Invalid role."
        }), 400

    if not name or len(name) > 100:

        return jsonify({
            "error": "Please enter a valid name."
        }), 400

    if len(email) > 254 or not EMAIL_REGEX.fullmatch(email):

        return jsonify({
            "error": "Please enter a valid email address."
        }), 400

    if len(password) < 8:

        return jsonify({
            "error": "Password must contain at least 8 characters."
        }), 400

    connection = get_db()

    try:

        existing = connection.execute(
            "SELECT id FROM users WHERE email = ?",
            (email,)
        ).fetchone()

        if existing:

            return jsonify({
                "error": "Email already registered. If your account is not verified, request a new OTP."
            }), 409

        password_hash = generate_password_hash(password)

        recruiter_status = (
            "pending"
            if role == "recruiter"
            else "not_applicable"
        )

        user = connection.execute("""
            INSERT INTO users (
                name,
                email,
                password_hash,
                role,
                recruiter_status,
                email_verified
            )
            VALUES (?, ?, ?, ?, ?, FALSE)
            RETURNING id, name, email, role, recruiter_status
        """, (
            name,
            email,
            password_hash,
            role,
            recruiter_status
        )).fetchone()

        otp = create_email_otp(
            connection,
            user["id"]
        )

        connection.commit()

        try:

            send_verification_otp(
                user,
                otp
            )

        except Exception:

            app.logger.exception(
                "OTP email could not be sent."
            )

            return jsonify({
                "message": "Your account was created, but the verification email could not be sent. Please use Resend OTP.",
                "email": email,
                "verification_required": True
            }), 201

        return jsonify({
            "message": "Registration successful. A verification OTP has been sent to your email.",
            "email": email,
            "verification_required": True
        }), 201

    except psycopg.errors.UniqueViolation:

        connection.rollback()

        return jsonify({
            "error": "Email already registered."
        }), 409

    except Exception:

        connection.rollback()

        app.logger.exception(
            "Registration failed."
        )

        return jsonify({
            "error": "Registration failed. Please try again."
        }), 500

    finally:

        connection.close()


# ==================================================
# VERIFY EMAIL OTP
# ==================================================

@app.post("/api/auth/verify-email")
def verify_email():

    data = request.get_json(silent=True) or {}

    email = str(
        data.get("email", "")
    ).strip().lower()

    otp = str(
        data.get("otp", "")
    ).strip()

    if not EMAIL_REGEX.fullmatch(email):

        return jsonify({
            "error": "Please provide a valid email."
        }), 400

    if not re.fullmatch(r"\d{6}", otp):

        return jsonify({
            "error": "Please enter a valid 6-digit OTP."
        }), 400

    connection = get_db()

    try:

        user = connection.execute("""
            SELECT id, email_verified
            FROM users
            WHERE email = ?
        """, (email,)).fetchone()

        if not user:

            return jsonify({
                "error": "Invalid email or OTP."
            }), 400

        if user["email_verified"]:

            return jsonify({
                "message": "Email is already verified. You can log in."
            }), 200

        verification = connection.execute("""
            SELECT *
            FROM email_verifications
            WHERE user_id = ?
        """, (user["id"],)).fetchone()

        if not verification:

            return jsonify({
                "error": "OTP not found. Please request a new OTP."
            }), 400

        if verification["attempts"] >= OTP_MAX_ATTEMPTS:

            return jsonify({
                "error": "Too many incorrect attempts. Please request a new OTP."
            }), 429

        now = datetime.now(timezone.utc)

        if verification["expires_at"] <= now:

            connection.execute("""
                DELETE FROM email_verifications
                WHERE user_id = ?
            """, (user["id"],))

            connection.commit()

            return jsonify({
                "error": "OTP expired. Please request a new OTP."
            }), 400

        if not check_password_hash(
            verification["otp_hash"],
            otp
        ):

            connection.execute("""
                UPDATE email_verifications
                SET attempts = attempts + 1
                WHERE user_id = ?
            """, (user["id"],))

            connection.commit()

            return jsonify({
                "error": "Incorrect OTP."
            }), 400

        connection.execute("""
            UPDATE users
            SET email_verified = TRUE
            WHERE id = ?
        """, (user["id"],))

        connection.execute("""
            DELETE FROM email_verifications
            WHERE user_id = ?
        """, (user["id"],))

        connection.commit()

        return jsonify({
            "message": "Email verified successfully! You can now log in.",
            "verified": True
        }), 200

    except Exception:

        connection.rollback()

        app.logger.exception(
            "Email verification failed."
        )

        return jsonify({
            "error": "Email verification failed. Please try again."
        }), 500

    finally:

        connection.close()


# ==================================================
# RESEND OTP
# ==================================================

@app.post("/api/auth/resend-otp")
def resend_otp():

    data = request.get_json(silent=True) or {}

    email = str(
        data.get("email", "")
    ).strip().lower()

    if not EMAIL_REGEX.fullmatch(email):

        return jsonify({
            "error": "Please provide a valid email."
        }), 400

    connection = get_db()

    try:

        user = connection.execute("""
            SELECT
                id,
                name,
                email,
                email_verified
            FROM users
            WHERE email = ?
        """, (email,)).fetchone()

        if not user:

            return jsonify({
                "error": "Account not found. Please register first."
            }), 404

        if user["email_verified"]:

            return jsonify({
                "message": "This email is already verified. You can log in."
            }), 200

        verification = connection.execute("""
            SELECT last_sent_at
            FROM email_verifications
            WHERE user_id = ?
        """, (user["id"],)).fetchone()

        if verification:

            now = datetime.now(timezone.utc)

            elapsed = (
                now - verification["last_sent_at"]
            ).total_seconds()

            remaining = OTP_RESEND_SECONDS - elapsed

            if remaining > 0:

                retry_after = int(remaining) + 1

                return jsonify({
                    "error": f"Please wait {retry_after} seconds before requesting another OTP.",
                    "retry_after": retry_after
                }), 429

        otp = create_email_otp(
            connection,
            user["id"]
        )

        connection.commit()

        try:

            send_verification_otp(
                user,
                otp
            )

        except Exception:

            app.logger.exception(
                "Resend OTP email failed."
            )

            return jsonify({
                "error": "Unable to send OTP right now. Please try again later."
            }), 500

        return jsonify({
            "message": "A new verification OTP has been sent to your email."
        }), 200

    except Exception:

        connection.rollback()

        app.logger.exception(
            "Resend OTP failed."
        )

        return jsonify({
            "error": "Unable to resend OTP. Please try again."
        }), 500

    finally:

        connection.close()


# ==================================================
# LOGIN
# ==================================================

@app.post("/api/auth/login")
def login():

    data = request.get_json(silent=True) or {}

    email = str(
        data.get("email", "")
    ).strip().lower()

    password = str(
        data.get("password", "")
    )

    if not email or not password:

        return jsonify({
            "error": "Email and password are required."
        }), 400

    connection = get_db()

    try:

        user = connection.execute(
            "SELECT * FROM users WHERE email = ?",
            (email,)
        ).fetchone()

    finally:

        connection.close()

    if not user or not check_password_hash(
        user["password_hash"],
        password
    ):

        return jsonify({
            "error": "Invalid email or password."
        }), 401

    if not user["email_verified"]:

        return jsonify({
            "error": "Please verify your email before logging in.",
            "verification_required": True,
            "email": user["email"]
        }), 403

    session.clear()

    session.permanent = True

    session["user_id"] = user["id"]
    session["name"] = user["name"]
    session["email"] = user["email"]
    session["role"] = user["role"]

    return jsonify({
        "message": "Login successful.",
        "user": get_public_user(user)
    })


# ==================================================
# CURRENT USER
# ==================================================

@app.get("/api/auth/me")
@login_required
def current_user():

    connection = get_db()

    try:

        user = connection.execute(
            "SELECT * FROM users WHERE id = ?",
            (session["user_id"],)
        ).fetchone()

    finally:

        connection.close()

    if not user:

        session.clear()

        return jsonify({
            "error": "User not found."
        }), 404

    if not user["email_verified"]:

        session.clear()

        return jsonify({
            "error": "Please verify your email."
        }), 403

    return jsonify({
        "user": get_public_user(user)
    })


# ==================================================
# LOGOUT
# ==================================================

@app.post("/api/auth/logout")
@login_required
def logout():

    session.clear()

    return jsonify({
        "message": "Logged out."
    })


# ==================================================
# DELETE ACCOUNT
# ==================================================

@app.delete("/api/auth/account")
@login_required
def delete_account():

    if session.get("role") == "admin":

        return jsonify({
            "error": "Admin account cannot be deleted."
        }), 403

    connection = get_db()

    try:

        connection.execute(
            "DELETE FROM users WHERE id = ?",
            (session["user_id"],)
        )

        connection.commit()

        session.clear()

        return jsonify({
            "message": "Account deleted."
        })

    finally:

        connection.close()


# ==================================================
# PROFILE VISIT & ACTIVITY
# ==================================================

@app.post("/api/profile/visit")
@login_required
def record_profile_visit():

    user_id = session["user_id"]

    today = datetime.now(timezone.utc).date().isoformat()

    connection = get_db()

    try:

        connection.execute("""
            INSERT INTO profile_visits (
                user_id,
                visit_date
            )
            VALUES (?, ?)
            ON CONFLICT (user_id, visit_date)
            DO NOTHING
        """, (
            user_id,
            today
        ))

        connection.commit()

        return jsonify({
            "message": "Visit recorded."
        }), 200

    finally:

        connection.close()


@app.get("/api/profile/activity")
@login_required
def get_profile_activity():

    user_id = session["user_id"]

    today = datetime.now(timezone.utc).date()

    start_date = today - timedelta(days=6)

    connection = get_db()

    try:

        visit_rows = connection.execute("""
            SELECT visit_date
            FROM profile_visits
            WHERE user_id = ?
              AND visit_date BETWEEN ? AND ?
        """, (
            user_id,
            start_date.isoformat(),
            today.isoformat()
        )).fetchall()

        visit_dates = {
            row["visit_date"]
            for row in visit_rows
        }

        task_rows = connection.execute("""
            SELECT
                CAST(completed_at AS DATE) AS completion_date,
                COUNT(*) AS task_count
            FROM roadmap_tasks
            WHERE user_id = ?
              AND completed = 1
              AND completed_at IS NOT NULL
              AND CAST(completed_at AS DATE) BETWEEN CAST(? AS DATE) AND CAST(? AS DATE)
            GROUP BY CAST(completed_at AS DATE)
        """, (
            user_id,
            start_date.isoformat(),
            today.isoformat()
        )).fetchall()

        tasks_by_date = {}

        for row in task_rows:

            completion_date = row["completion_date"]

            if hasattr(completion_date, "isoformat"):
                completion_date = completion_date.isoformat()

            tasks_by_date[completion_date] = row["task_count"]

        activity = []

        for offset in range(7):

            curr = start_date + timedelta(days=offset)

            date_string = curr.isoformat()

            activity.append({

                "date": date_string,

                "day": curr.strftime("%a"),

                "visits": (
                    1 if date_string in visit_dates else 0
                ),

                "tasks": int(
                    tasks_by_date.get(date_string, 0)
                )

            })

        active_days = sum(
            1
            for item in activity
            if item["visits"] > 0 or item["tasks"] > 0
        )

        total_tasks = sum(
            item["tasks"]
            for item in activity
        )

        return jsonify({

            "total_tasks_completed": total_tasks,

            "active_days": active_days,

            "consistency": round(
                (active_days / 7) * 100
            ),

            "activity": activity

        }), 200

    finally:

        connection.close()


# ==================================================
# ANALYSIS API
# ==================================================


@app.post("/api/analyze")
def analyze():
    data = request.get_json(silent=True) or {}

    # Get data sent by the React frontend
    skills = data.get("skills", "")
    role = data.get("target_role", "Software Developer Intern")
    description = data.get("job_description", "")

    # Check whether Gemini is configured
    if not client:
        return jsonify({
            "error": "Gemini API is not configured. Please check GEMINI_API_KEY."
        }), 503

    # Convert skills into readable text
    if isinstance(skills, list):
        skills_text = ", ".join(str(skill) for skill in skills)
    else:
        skills_text = str(skills)

    prompt = f"""
You are an expert AI career advisor and technical recruiter.

Analyze the candidate's skills and target job role.

TARGET ROLE:
{role}

CURRENT SKILLS:
{skills_text}

JOB DESCRIPTION:
{description if description else "No job description provided."}

Your task:
1. Identify 5-8 important missing or weak skills.
2. Identify 4-6 important hiring signals recruiters expect.
3. Suggest 3 practical portfolio projects relevant to the target role.

Return ONLY valid JSON in exactly this structure:

{{
    "skill_gaps": [
        "Skill 1",
        "Skill 2"
    ],
    "hiring_signals": [
        "Hiring signal 1",
        "Hiring signal 2"
    ],
    "portfolio_ideas": [
        {{
            "title": "Project title",
            "description": "Detailed project description"
        }}
    ]
}}

Make the recommendations specific, realistic, and useful for an internship or entry-level job.
Do not include Markdown or code fences.
"""

    try:
        # Generate analysis using Gemini (with automatic fallback on transient errors)
        result, used_model = generate_gemini_json(
            prompt,
            timeout_ms=GEMINI_TIMEOUT_MS,
        )

        skill_gaps = result.get("skill_gaps", [])
        hiring_signals = result.get("hiring_signals", [])
        portfolio_ideas = result.get("portfolio_ideas", [])

        # Validate response structure
        if not isinstance(skill_gaps, list):
            skill_gaps = []

        if not isinstance(hiring_signals, list):
            hiring_signals = []

        if not isinstance(portfolio_ideas, list):
            portfolio_ideas = []

        portfolio_ideas = [
            {
                "title": str(item.get("title", "Untitled Project")),
                "description": str(item.get("description", ""))
            }
            for item in portfolio_ideas
            if isinstance(item, dict)
        ]

        return jsonify({
            "mode": "gemini",
            "model": used_model,
            "target_role": role,
            "skill_gaps": skill_gaps,
            "hiring_signals": hiring_signals,
            "portfolio_ideas": portfolio_ideas
        }), 200

    except AIServiceError as err:
        return jsonify({"error": err.message}), err.status_code

    except Exception as err:
        logging.exception("AI Analyzer failed")
        msg, status_code = _map_ai_error(err)
        return jsonify({"error": msg}), status_code

# ==================================================
# ROADMAP API
# ==================================================


@app.post("/api/roadmap")
@login_required
def generate_roadmap():

    data = request.get_json(silent=True) or {}

    # Get user information
    skills = data.get("skills", "")
    role = data.get("target_role", "Software Developer")
    experience = data.get("experience", "Beginner")
    job_description = data.get("job_description", "")

    # Validate duration
    try:
        weeks_count = int(data.get("duration_weeks", 4))
        hours_per_day = float(data.get("hours_per_day", 2))
    except (TypeError, ValueError):
        return jsonify({
            "error": "Please provide valid duration and daily study hours."
        }), 400

    if weeks_count < 1 or weeks_count > MAX_ROADMAP_WEEKS:
        return jsonify({
            "error": f"Duration must be between 1 and {MAX_ROADMAP_WEEKS} weeks."
        }), 400

    if not math.isfinite(hours_per_day) or hours_per_day <= 0 or hours_per_day > 24:
        return jsonify({
            "error": "Daily study hours must be between 0 and 24."
        }), 400

    # Check Gemini configuration
    if not client:
        return jsonify({
            "error": "Gemini API is not configured. Check GEMINI_API_KEY."
        }), 503

    # Format skills
    if isinstance(skills, list):
        skills_text = ", ".join(str(skill) for skill in skills)
    else:
        skills_text = str(skills)

    prompt = f"""
You are an expert technical career mentor and learning roadmap designer.

Create a highly personalized learning roadmap for this candidate.

CANDIDATE INFORMATION:

Target Job Role: {role}

Current Skills: {skills_text}

Experience Level: {experience}

Available Study Time: {hours_per_day} hours per day

Roadmap Duration: {weeks_count} weeks

Job Description:
{job_description if job_description else "No job description provided."}

YOUR TASK:

Create a practical, industry-oriented learning roadmap.

Requirements:

1. Generate EXACTLY {weeks_count} weeks.
2. Arrange topics from fundamentals to advanced concepts.
3. Consider the candidate's existing skills.
4. Focus on skills required for the target job role.
5. Divide learning according to the available daily study time.
6. Include practical coding exercises and implementation tasks.
7. Include one meaningful mini-project for every week.
8. Make the final weeks focus on interview preparation,
   deployment, documentation, and practical application where relevant.
9. Avoid generic or repetitive tasks.
10. Recommend genuine learning resources with valid HTTP or HTTPS URLs.
11. Prefer official documentation and reputable learning platforms.

RETURN ONLY VALID JSON using this exact structure:

{{
    "mode": "gemini",
    "title": "Personalized Learning Roadmap",
    "duration_weeks": {weeks_count},
    "weeks": [
        {{
            "week": 1,
            "title": "Week title",
            "goal": "What the candidate should achieve",
            "topics": [
                "Topic 1",
                "Topic 2"
            ],
            "tasks": [
                "Complete practical exercise 1",
                "Build a small application"
            ],
            "mini_project": "A practical weekly project",
            "outcome": "Expected skills and results",
            "resources": [
                {{
                    "name": "Official Documentation",
                    "url": "https://developer.mozilla.org/"
                }}
            ]
        }}
    ]
}}

IMPORTANT:
- Return exactly {weeks_count} week objects.
- Every week must contain all the specified fields.
- Tasks must be strings, not objects.
- Resources must contain name and URL.
- Return JSON only. Do not use Markdown code fences.
"""

    try:

        # Generate roadmap using Gemini (with automatic fallback on transient errors)
        result, _used_model = generate_gemini_json(
            prompt,
            temperature=0.7,
            max_output_tokens=ROADMAP_MAX_OUTPUT_TOKENS,
            timeout_ms=ROADMAP_TIMEOUT_MS,
        )

        weeks = result.get("weeks", [])

        if not isinstance(weeks, list) or len(weeks) != weeks_count:
            raise ValueError("Gemini returned an incomplete roadmap.")

        # Validate and normalize weekly structure
        cleaned_weeks = []

        for index, week in enumerate(weeks):

            if not isinstance(week, dict):
                raise ValueError("Invalid weekly roadmap structure.")

            tasks = week.get("tasks", [])
            topics = week.get("topics", [])
            resources = week.get("resources", [])

            if not isinstance(tasks, list):
                tasks = []

            if not isinstance(topics, list):
                topics = []

            if not isinstance(resources, list):
                resources = []

            cleaned_resources = []

            for resource in resources:
                if not isinstance(resource, dict):
                    continue

                name = str(resource.get("name", "")).strip()
                url = str(resource.get("url", "")).strip()

                if name and url.startswith(("http://", "https://")):
                    cleaned_resources.append({
                        "name": name,
                        "url": url
                    })

            cleaned_weeks.append({
                "week": index + 1,
                "title": str(
                    week.get("title", f"Week {index + 1}")
                ),
                "goal": str(week.get("goal", "")),
                "topics": [
                    str(topic).strip()
                    for topic in topics
                    if str(topic).strip()
                ],
                "tasks": [
                    str(task).strip()
                    for task in tasks
                    if isinstance(task, str) and task.strip()
                ],
                "mini_project": str(week.get("mini_project", "")),
                "outcome": str(week.get("outcome", "")),
                "resources": cleaned_resources
            })

        # Ensure every week has practical tasks
        if any(not week["tasks"] for week in cleaned_weeks):
            raise ValueError("Some roadmap weeks have no tasks.")

        return jsonify({
            "mode": "gemini",
            "title": result.get(
                "title",
                f"Learning Roadmap for {role}"
            ),
            "target_role": role,
            "duration_weeks": weeks_count,
            "hours_per_day": hours_per_day,
            "experience": experience,
            "weeks": cleaned_weeks
        }), 200

    except AIServiceError as err:
        return jsonify({"error": err.message}), err.status_code

    except Exception as err:

        logging.exception("AI roadmap generation failed")
        msg, status_code = _map_ai_error(err)
        return jsonify({"error": msg}), status_code


VALID_TASK_STATUSES = ("pending", "in_progress", "completed")


def normalize_task_status(status_value, completed_value=None):
    if status_value is not None:
        normalized = str(status_value).strip().lower()
        if normalized not in VALID_TASK_STATUSES:
            return None, None
        return normalized, normalized == "completed"

    if isinstance(completed_value, bool):
        return ("completed" if completed_value else "pending"), completed_value

    return None, None


def parse_utc_date(timestamp_value):
    if not timestamp_value:
        return None
    if isinstance(timestamp_value, datetime):
        dt = timestamp_value
    elif isinstance(timestamp_value, date):
        return timestamp_value
    else:
        raw = str(timestamp_value).strip()
        if raw.endswith("Z"):
            raw = raw[:-1] + "+00:00"
        try:
            dt = datetime.fromisoformat(raw)
        except ValueError:
            try:
                return date.fromisoformat(raw[:10])
            except ValueError:
                return None

    if dt.tzinfo is not None:
        dt = dt.astimezone(timezone.utc)
    return dt.date()


@app.get("/api/roadmap/progress")
@login_required
def get_roadmap_progress():
    db = DatabaseConnection()

    try:
        user_id = session["user_id"]

        rows = db.execute(
            """
            SELECT task_id, task_text, week_number, completed, status, completed_at, created_at
            FROM roadmap_tasks
            WHERE user_id = ?
            ORDER BY week_number ASC, id ASC
            """,
            (user_id,)
        ).fetchall()

        tasks = []
        for row in rows:
            is_completed = bool(row["completed"])
            raw_status = row.get("status")
            status = (
                raw_status
                if raw_status in VALID_TASK_STATUSES
                else ("completed" if is_completed else "pending")
            )
            if is_completed:
                status = "completed"
            tasks.append({
                "task_id": row["task_id"],
                "task_text": row["task_text"],
                "week_number": row["week_number"],
                "completed": is_completed,
                "status": status,
                "completed_at": row.get("completed_at"),
                "created_at": (
                    row["created_at"].isoformat()
                    if hasattr(row.get("created_at"), "isoformat")
                    else row.get("created_at")
                ),
            })

        return jsonify({
            "tasks": tasks
        }), 200

    except Exception:
        logging.exception("Could not load roadmap progress")
        return jsonify({
            "error": "Could not load roadmap progress."
        }), 500

    finally:
        db.close()


@app.post("/api/roadmap/progress")
@login_required
def save_roadmap_progress():
    data = request.get_json(silent=True) or {}

    task_id = data.get("task_id")
    task_text = data.get("task_text")
    week_number = data.get("week_number")
    status, completed = normalize_task_status(
        data.get("status"),
        data.get("completed")
    )

    if not task_id or not task_text or week_number is None:
        return jsonify({
            "error": "Task ID, task text, and week number are required."
        }), 400

    if status is None:
        return jsonify({
            "error": "Completed boolean or valid status (pending, in_progress, completed) is required."
        }), 400

    try:
        week_number = int(week_number)
    except (TypeError, ValueError):
        return jsonify({
            "error": "Invalid week number."
        }), 400

    if week_number < 1 or len(str(task_id)) > 255:
        return jsonify({
            "error": "Invalid task information."
        }), 400

    db = DatabaseConnection()

    try:
        user_id = session["user_id"]

        db.execute(
            """
            INSERT INTO roadmap_tasks
                (user_id, task_id, task_text, week_number,
                 completed, status, completed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (user_id, task_id)
            DO UPDATE SET
                task_text = EXCLUDED.task_text,
                week_number = EXCLUDED.week_number,
                completed = EXCLUDED.completed,
                status = EXCLUDED.status,
                completed_at = EXCLUDED.completed_at
            """,
            (
                user_id,
                str(task_id),
                str(task_text),
                week_number,
                int(completed),
                status,
                datetime.now(timezone.utc).isoformat()
                if completed else None
            )
        )

        db.commit()

        return jsonify({
            "success": True,
            "task_id": str(task_id),
            "completed": completed,
            "status": status
        }), 200

    except Exception:
        db.rollback()
        logging.exception("Could not save roadmap task progress")

        return jsonify({
            "error": "Could not save task progress."
        }), 500

    finally:
        db.close()


@app.post("/api/roadmap/progress/sync")
@login_required
def sync_roadmap_progress():
    data = request.get_json(silent=True) or {}
    tasks = data.get("tasks", [])

    if not isinstance(tasks, list):
        return jsonify({
            "error": "Tasks must be a list."
        }), 400

    db = DatabaseConnection()

    try:
        user_id = session["user_id"]

        for task in tasks:
            if not isinstance(task, dict):
                continue

            task_id = task.get("task_id")
            task_text = task.get("task_text")
            week_number = task.get("week_number")
            status, completed = normalize_task_status(
                task.get("status"),
                task.get("completed", False)
            )

            if not task_id or not task_text or week_number is None:
                continue

            if status is None:
                continue

            try:
                week_number = int(week_number)
            except (TypeError, ValueError):
                continue

            if week_number < 1 or len(str(task_id)) > 255:
                continue

            db.execute(
                """
                INSERT INTO roadmap_tasks
                    (user_id, task_id, task_text, week_number,
                     completed, status, completed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (user_id, task_id)
                DO UPDATE SET
                    task_text = EXCLUDED.task_text,
                    week_number = EXCLUDED.week_number,
                    completed = EXCLUDED.completed,
                    status = EXCLUDED.status,
                    completed_at = EXCLUDED.completed_at
                """,
                (
                    user_id,
                    str(task_id),
                    str(task_text),
                    week_number,
                    int(completed),
                    status,
                    datetime.now(timezone.utc).isoformat()
                    if completed else None
                )
            )

        db.commit()

        return jsonify({
            "success": True,
            "message": "Roadmap progress synchronized."
        }), 200

    except Exception:
        db.rollback()
        logging.exception("Could not synchronize roadmap progress")

        return jsonify({
            "error": "Could not synchronize roadmap progress."
        }), 500

    finally:
        db.close()


@app.post("/api/tasks")
@login_required
def create_task():
    data = request.get_json(silent=True) or {}
    task_text = str(data.get("task_text", "")).strip()

    if not task_text or len(task_text) > 500:
        return jsonify({
            "error": "Please enter a valid task description (1-500 characters)."
        }), 400

    try:
        week_number = int(data.get("week_number", 1))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid week number."}), 400

    if week_number < 1:
        return jsonify({"error": "Week number must be at least 1."}), 400

    status, completed = normalize_task_status(
        data.get("status", "pending"),
        None
    )
    if status is None:
        return jsonify({
            "error": "Status must be pending, in_progress, or completed."
        }), 400

    task_id = f"custom-{secrets.token_hex(6)}"
    completed_at = (
        datetime.now(timezone.utc).isoformat() if completed else None
    )

    db = DatabaseConnection()
    try:
        user_id = session["user_id"]
        row = db.execute(
            """
            INSERT INTO roadmap_tasks
                (user_id, task_id, task_text, week_number, completed, status, completed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            RETURNING task_id, task_text, week_number, completed, status, completed_at, created_at
            """,
            (
                user_id,
                task_id,
                task_text,
                week_number,
                int(completed),
                status,
                completed_at,
            )
        ).fetchone()
        db.commit()

        return jsonify({
            "task": {
                "task_id": row["task_id"],
                "task_text": row["task_text"],
                "week_number": row["week_number"],
                "completed": bool(row["completed"]),
                "status": row["status"],
                "completed_at": row["completed_at"],
                "created_at": (
                    row["created_at"].isoformat()
                    if hasattr(row.get("created_at"), "isoformat")
                    else row.get("created_at")
                ),
            }
        }), 201
    except Exception:
        db.rollback()
        logging.exception("Could not create task")
        return jsonify({"error": "Could not create task."}), 500
    finally:
        db.close()


@app.patch("/api/tasks/<string:task_id>")
@login_required
def update_task(task_id):
    data = request.get_json(silent=True) or {}
    raw_status = data.get("status")
    raw_completed = data.get("completed")
    raw_text = data.get("task_text")

    if raw_status is None and raw_completed is None and raw_text is None:
        return jsonify({"error": "Nothing to update."}), 400

    status = None
    completed = None
    if raw_status is not None or raw_completed is not None:
        status, completed = normalize_task_status(raw_status, raw_completed)
        if status is None:
            return jsonify({
                "error": "Status must be pending, in_progress, or completed."
            }), 400

    task_text = None
    if raw_text is not None:
        task_text = str(raw_text).strip()
        if not task_text or len(task_text) > 500:
            return jsonify({
                "error": "Task description must be 1-500 characters."
            }), 400

    db = DatabaseConnection()
    try:
        user_id = session["user_id"]
        existing = db.execute(
            """
            SELECT task_id, task_text, week_number, completed, status, completed_at, created_at
            FROM roadmap_tasks
            WHERE user_id = ? AND task_id = ?
            """,
            (user_id, task_id)
        ).fetchone()

        if not existing:
            return jsonify({"error": "Task not found."}), 404

        new_text = task_text if task_text is not None else existing["task_text"]
        if status is not None:
            new_status = status
            new_completed = int(completed)
            if completed:
                new_completed_at = (
                    existing.get("completed_at")
                    or datetime.now(timezone.utc).isoformat()
                )
            else:
                new_completed_at = None
        else:
            new_completed = int(bool(existing["completed"]))
            new_status = (
                existing["status"]
                if existing.get("status") in VALID_TASK_STATUSES
                else ("completed" if new_completed else "pending")
            )
            new_completed_at = existing.get("completed_at")

        row = db.execute(
            """
            UPDATE roadmap_tasks
            SET task_text = ?,
                completed = ?,
                status = ?,
                completed_at = ?
            WHERE user_id = ? AND task_id = ?
            RETURNING task_id, task_text, week_number, completed, status, completed_at, created_at
            """,
            (
                new_text,
                new_completed,
                new_status,
                new_completed_at,
                user_id,
                task_id,
            )
        ).fetchone()
        db.commit()

        return jsonify({
            "task": {
                "task_id": row["task_id"],
                "task_text": row["task_text"],
                "week_number": row["week_number"],
                "completed": bool(row["completed"]),
                "status": row["status"],
                "completed_at": row["completed_at"],
                "created_at": (
                    row["created_at"].isoformat()
                    if hasattr(row.get("created_at"), "isoformat")
                    else row.get("created_at")
                ),
            }
        }), 200
    except Exception:
        db.rollback()
        logging.exception("Could not update task")
        return jsonify({"error": "Could not update task."}), 500
    finally:
        db.close()


@app.delete("/api/tasks/<string:task_id>")
@login_required
def delete_task(task_id):
    db = DatabaseConnection()
    try:
        user_id = session["user_id"]
        cursor = db.execute(
            """
            DELETE FROM roadmap_tasks
            WHERE user_id = ? AND task_id = ?
            """,
            (user_id, task_id)
        )
        db.commit()

        if cursor.rowcount == 0:
            return jsonify({"error": "Task not found."}), 404

        return jsonify({
            "success": True,
            "task_id": task_id
        }), 200
    except Exception:
        db.rollback()
        logging.exception("Could not delete task")
        return jsonify({"error": "Could not delete task."}), 500
    finally:
        db.close()


@app.get("/api/analytics/progress")
@login_required
def get_progress_analytics():
    db = DatabaseConnection()
    try:
        user_id = session["user_id"]
        rows = db.execute(
            """
            SELECT task_id, task_text, week_number, completed, status, completed_at, created_at
            FROM roadmap_tasks
            WHERE user_id = ?
            ORDER BY week_number ASC, id ASC
            """,
            (user_id,)
        ).fetchall()

        tasks = []
        completed_count = 0
        in_progress_count = 0
        pending_count = 0
        completion_dates = []

        for row in rows:
            is_completed = bool(row["completed"])
            raw_status = row.get("status")
            if is_completed or raw_status == "completed":
                status = "completed"
                is_completed = True
                completed_count += 1
                parsed_date = parse_utc_date(row.get("completed_at"))
                if parsed_date is not None:
                    completion_dates.append(parsed_date)
            elif raw_status == "in_progress":
                status = "in_progress"
                in_progress_count += 1
            else:
                status = "pending"
                pending_count += 1

            tasks.append({
                "task_id": row["task_id"],
                "task_text": row["task_text"],
                "week_number": row["week_number"],
                "completed": is_completed,
                "status": status,
                "completed_at": row.get("completed_at"),
                "created_at": (
                    row["created_at"].isoformat()
                    if hasattr(row.get("created_at"), "isoformat")
                    else row.get("created_at")
                ),
            })

        total_tasks = len(tasks)
        completion_percentage = (
            min(100.0, max(0.0, round((completed_count / total_tasks) * 100, 1)))
            if total_tasks > 0 else 0.0
        )

        def status_pct(count):
            if total_tasks <= 0:
                return 0.0
            return min(100.0, max(0.0, round((count / total_tasks) * 100, 1)))

        today = datetime.now(timezone.utc).date()

        # Daily series: last 14 days from actual completed_at timestamps
        daily_counts = {}
        for d in completion_dates:
            daily_counts[d] = daily_counts.get(d, 0) + 1

        daily_start = today - timedelta(days=13)
        daily_series = []
        running_daily = sum(1 for d in completion_dates if d < daily_start)
        for offset in range(14):
            curr = daily_start + timedelta(days=offset)
            count = daily_counts.get(curr, 0)
            running_daily += count
            daily_series.append({
                "key": curr.isoformat(),
                "label": curr.strftime("%b %d").replace(" 0", " "),
                "short_label": curr.strftime("%d"),
                "completed": count,
                "cumulative": running_daily,
            })

        # Weekly series: last 8 ISO weeks (Monday-Sunday) from actual completed_at timestamps
        current_week_start = today - timedelta(days=today.weekday())
        weekly_counts = {}
        for d in completion_dates:
            wk_start = d - timedelta(days=d.weekday())
            weekly_counts[wk_start] = weekly_counts.get(wk_start, 0) + 1

        first_week_start = current_week_start - timedelta(weeks=7)
        weekly_series = []
        running_weekly = sum(1 for d in completion_dates if d < first_week_start)
        for w in range(8):
            wk_start = first_week_start + timedelta(weeks=w)
            wk_end = wk_start + timedelta(days=6)
            count = weekly_counts.get(wk_start, 0)
            running_weekly += count
            weekly_series.append({
                "key": wk_start.isoformat(),
                "label": f"{wk_start.strftime('%b %d').replace(' 0', ' ')}–{wk_end.strftime('%b %d').replace(' 0', ' ')}",
                "short_label": wk_start.strftime("%b %d").replace(" 0", " "),
                "completed": count,
                "cumulative": running_weekly,
            })

        # Monthly series: last 6 calendar months from actual completed_at timestamps
        monthly_counts = {}
        for d in completion_dates:
            ym = (d.year, d.month)
            monthly_counts[ym] = monthly_counts.get(ym, 0) + 1

        month_keys = []
        y, m = today.year, today.month
        for _ in range(6):
            month_keys.append((y, m))
            m -= 1
            if m == 0:
                m = 12
                y -= 1
        month_keys.reverse()

        first_month = date(month_keys[0][0], month_keys[0][1], 1)
        monthly_series = []
        running_monthly = sum(1 for d in completion_dates if d < first_month)
        for yr, mo in month_keys:
            dt_label = date(yr, mo, 1)
            count = monthly_counts.get((yr, mo), 0)
            running_monthly += count
            monthly_series.append({
                "key": f"{yr:04d}-{mo:02d}",
                "label": dt_label.strftime("%b %Y"),
                "short_label": dt_label.strftime("%b"),
                "completed": count,
                "cumulative": running_monthly,
            })

        return jsonify({
            "summary": {
                "total_tasks": total_tasks,
                "completed_tasks": completed_count,
                "in_progress_tasks": in_progress_count,
                "pending_tasks": pending_count,
                "completion_percentage": completion_percentage,
                "status_breakdown": [
                    {
                        "status": "completed",
                        "label": "Completed",
                        "count": completed_count,
                        "percentage": status_pct(completed_count),
                    },
                    {
                        "status": "in_progress",
                        "label": "In Progress",
                        "count": in_progress_count,
                        "percentage": status_pct(in_progress_count),
                    },
                    {
                        "status": "pending",
                        "label": "Pending",
                        "count": pending_count,
                        "percentage": status_pct(pending_count),
                    },
                ],
            },
            "completion_over_time": {
                "daily": daily_series,
                "weekly": weekly_series,
                "monthly": monthly_series,
            },
            "tasks": tasks,
        }), 200
    except Exception:
        logging.exception("Could not compute progress analytics")
        return jsonify({
            "error": "Could not load progress analytics."
        }), 500
    finally:
        db.close()


# ==================================================
# INITIALIZE DATABASE
# ==================================================

init_db()

create_owner_admin()


# ==================================================
# RUN APPLICATION LOCALLY
# ==================================================

if __name__ == "__main__":

    app.run(
        debug=False,
        host="127.0.0.1",
        port=5000
    )
