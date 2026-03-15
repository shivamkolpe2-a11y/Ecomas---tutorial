"""
================================================
 SHIVAM KOLPE PORTFOLIO — PYTHON BACKEND
 app.py  |  FastAPI + Pydantic + SMTP
================================================
 Features:
   • Contact form endpoint (POST /api/contact)
   • Projects API  (GET  /api/projects)
   • Testimonials  (GET  /api/testimonials)
   • Admin messages view (GET /api/messages)
   • Health check  (GET  /api/health)
   • Static file serving (serves HTML/CSS/JS)
   • Input validation via Pydantic
   • Rate limiting via SlowAPI
   • CORS support
   • Email via smtplib (Gmail / SMTP)
   • SQLite persistence (via SQLModel)
================================================
"""

import os
import smtplib
import sqlite3
import time
from datetime import datetime
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path
from typing import List, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field, field_validator
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

load_dotenv()

# ── APP SETUP ────────────────────────────────
limiter = Limiter(key_func=get_remote_address)

app = FastAPI(
    title="Alex Mercer Portfolio API",
    description="Backend for the Alex Mercer creative developer portfolio.",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

# ── DATABASE SETUP (SQLite) ──────────────────
DB_PATH = Path(__file__).parent / "portfolio.db"


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def init_db():
    """Create tables on startup if they don't exist."""
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute("""
        CREATE TABLE IF NOT EXISTS messages (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            name      TEXT    NOT NULL,
            email     TEXT    NOT NULL,
            subject   TEXT    NOT NULL,
            budget    TEXT,
            message   TEXT    NOT NULL,
            timestamp TEXT    NOT NULL,
            read      INTEGER DEFAULT 0
        )
    """)
    conn.commit()
    conn.close()
    print("✅  Database ready →", DB_PATH)


init_db()

# ── PYDANTIC MODELS ───────────────────────────

class ContactRequest(BaseModel):
    name: str    = Field(..., min_length=2,  max_length=100)
    email: EmailStr
    subject: str = Field(..., min_length=2,  max_length=200)
    budget: Optional[str] = Field(None, max_length=60)
    message: str = Field(..., min_length=10, max_length=2000)

    @field_validator("name", "subject", "message", mode="before")
    @classmethod
    def strip_whitespace(cls, v):
        return v.strip() if isinstance(v, str) else v


class ContactResponse(BaseModel):
    success: bool
    message: str
    id: Optional[int] = None


class Project(BaseModel):
    id: int
    title: str
    category: List[str]
    tags: List[str]
    description: str
    year: int
    gradient: str


class Testimonial(BaseModel):
    id: int
    quote: str
    author: str
    role: str
    initials: str


class HealthResponse(BaseModel):
    success: bool
    status: str
    uptime: float
    timestamp: str
    env: str


# ── STATIC DATA ──────────────────────────────

PROJECTS: List[Project] = [
    Project(id=1, title="NexaBank — Digital Banking Platform",
            category=["fullstack","web"], tags=["React","Node.js","PostgreSQL"],
            description="Complete redesign & development of a fintech product used by 100k+ users.",
            year=2024, gradient="p1"),
    Project(id=2, title="Aura — 3D Portfolio Builder",
            category=["design","web"], tags=["Vue.js","Three.js","Figma"],
            description="A creative CMS that lets designers build immersive 3D portfolio sites.",
            year=2024, gradient="p2"),
    Project(id=3, title="Lumé — Luxury E-Commerce",
            category=["fullstack","web"], tags=["Next.js","Stripe","Prisma"],
            description="High-end fashion e-commerce with 3D product previews and AR try-on.",
            year=2023, gradient="p3"),
    Project(id=4, title="Moodly — Mental Wellness App",
            category=["mobile","design"], tags=["React Native","Firebase"],
            description="A mood-tracking app with AI journaling prompts and daily affirmations.",
            year=2023, gradient="p4"),
    Project(id=5, title="Forêt — Eco Brand Identity",
            category=["design"], tags=["Figma","Brand Identity"],
            description="Complete visual identity for a sustainable fashion label.",
            year=2023, gradient="p5"),
    Project(id=6, title="Synapse — Team Collaboration",
            category=["web","fullstack"], tags=["React","GraphQL","AWS"],
            description="Real-time collaborative workspace for remote teams.",
            year=2022, gradient="p6"),
    Project(id=7, title="Velo — Bike Sharing App",
            category=["mobile"], tags=["Flutter","Node.js"],
            description="Smart city bike-sharing app with real-time GPS and gamified rewards.",
            year=2022, gradient="p1"),
    Project(id=8, title="Eclipse — Immersive Brand Site",
            category=["web","design"], tags=["GSAP","WebGL"],
            description="Award-winning agency website with scroll-driven animations.",
            year=2022, gradient="p2"),
]

TESTIMONIALS: List[Testimonial] = [
    Testimonial(id=1,
        quote="Alex delivered beyond our expectations. The attention to detail and design sensibility was truly outstanding.",
        author="Marcus Reed", role="CEO, NexaBank", initials="MR"),
    Testimonial(id=2,
        quote="The best developer I've ever worked with. Fast, creative, and communicates brilliantly throughout the project.",
        author="Sophia Laurent", role="Founder, Lumé", initials="SL"),
    Testimonial(id=3,
        quote="Our website traffic tripled after the redesign. Alex turned our vision into an extraordinary digital experience.",
        author="James Kim", role="Dir. of Product, Aura", initials="JK"),
]

# Server start time for uptime calculation
_START_TIME = time.time()


# ── EMAIL HELPER ─────────────────────────────

def send_email_notification(contact: ContactRequest) -> bool:
    """Send email via Gmail SMTP. Returns True on success."""
    email_user = os.getenv("EMAIL_USER", "")
    email_pass = os.getenv("EMAIL_PASS", "")
    email_to   = os.getenv("EMAIL_TO", email_user)

    if not email_user or not email_pass:
        print("⚠️  Email not configured — skipping notification.")
        return False

    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"[Portfolio] {contact.subject} — from {contact.name}"
    msg["From"]    = email_user
    msg["To"]      = email_to

    html_body = f"""
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px">
      <h2 style="color:#c9a84c;margin-bottom:20px">📬 New Portfolio Contact</h2>
      <table style="width:100%;border-collapse:collapse;background:#0e0e18;border-radius:8px;overflow:hidden">
        <tr style="border-bottom:1px solid #222">
          <td style="padding:12px 16px;color:#7a7a94;font-size:13px;width:90px">Name</td>
          <td style="padding:12px 16px;color:#f0ece4"><strong>{contact.name}</strong></td>
        </tr>
        <tr style="border-bottom:1px solid #222">
          <td style="padding:12px 16px;color:#7a7a94;font-size:13px">Email</td>
          <td style="padding:12px 16px"><a href="mailto:{contact.email}" style="color:#c9a84c">{contact.email}</a></td>
        </tr>
        <tr style="border-bottom:1px solid #222">
          <td style="padding:12px 16px;color:#7a7a94;font-size:13px">Subject</td>
          <td style="padding:12px 16px;color:#f0ece4">{contact.subject}</td>
        </tr>
        <tr style="border-bottom:1px solid #222">
          <td style="padding:12px 16px;color:#7a7a94;font-size:13px">Budget</td>
          <td style="padding:12px 16px;color:#f0ece4">{contact.budget or 'Not specified'}</td>
        </tr>
        <tr>
          <td style="padding:12px 16px;color:#7a7a94;font-size:13px;vertical-align:top">Message</td>
          <td style="padding:12px 16px;color:#f0ece4;white-space:pre-wrap">{contact.message}</td>
        </tr>
      </table>
      <p style="color:#4a4a64;font-size:12px;margin-top:16px">
        Sent from alexmercer.dev portfolio • {datetime.now().strftime("%Y-%m-%d %H:%M UTC")}
      </p>
    </div>
    """

    msg.attach(MIMEText(html_body, "html"))

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
            server.login(email_user, email_pass)
            server.sendmail(email_user, email_to, msg.as_string())
        print(f"✉️  Email sent to {email_to}")
        return True
    except Exception as exc:
        print(f"❌  Email failed: {exc}")
        return False


# ── API ROUTES ────────────────────────────────

@app.get("/api/health", response_model=HealthResponse, tags=["System"])
async def health_check():
    """Server health check."""
    return HealthResponse(
        success=True,
        status="ok",
        uptime=round(time.time() - _START_TIME, 2),
        timestamp=datetime.utcnow().isoformat() + "Z",
        env=os.getenv("ENV", "development"),
    )


@app.get("/api/projects", tags=["Projects"])
async def get_projects(category: Optional[str] = None, year: Optional[int] = None):
    """
    Return all projects.
    - **category**: filter by category slug (web, mobile, design, fullstack)
    - **year**: filter by year (e.g. 2024)
    """
    result = PROJECTS.copy()
    if category and category != "all":
        result = [p for p in result if category in p.category]
    if year:
        result = [p for p in result if p.year == year]
    return {"success": True, "count": len(result), "data": [p.model_dump() for p in result]}


@app.get("/api/projects/{project_id}", tags=["Projects"])
async def get_project(project_id: int):
    """Return a single project by ID."""
    project = next((p for p in PROJECTS if p.id == project_id), None)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"success": True, "data": project.model_dump()}


@app.get("/api/testimonials", tags=["Testimonials"])
async def get_testimonials():
    """Return all testimonials."""
    return {"success": True, "count": len(TESTIMONIALS), "data": [t.model_dump() for t in TESTIMONIALS]}


@app.post("/api/contact", response_model=ContactResponse, status_code=201, tags=["Contact"])
@limiter.limit("5/15minutes")
async def submit_contact(request: Request, contact: ContactRequest, db=Depends(get_db)):
    """
    Handle contact form submission.
    - Validates & sanitizes input
    - Saves to SQLite database
    - Sends email notification (if configured)
    - Rate limited: 5 requests per 15 minutes per IP
    """
    timestamp = datetime.utcnow().isoformat() + "Z"

    # Save to database
    cur = db.cursor()
    cur.execute("""
        INSERT INTO messages (name, email, subject, budget, message, timestamp, read)
        VALUES (?, ?, ?, ?, ?, ?, 0)
    """, (contact.name, contact.email, contact.subject,
          contact.budget or "", contact.message, timestamp))
    db.commit()
    new_id = cur.lastrowid

    print(f"\n📬 New contact from {contact.name} <{contact.email}>")
    print(f"   Subject : {contact.subject}")
    print(f"   Budget  : {contact.budget or 'Not specified'}")
    print(f"   Time    : {timestamp}\n")

    # Fire-and-forget email (non-blocking via background)
    send_email_notification(contact)

    return ContactResponse(
        success=True,
        message="Thank you! I'll get back to you within 24 hours.",
        id=new_id,
    )


@app.get("/api/messages", tags=["Admin"])
async def get_messages(x_admin_key: Optional[str] = Header(None), db=Depends(get_db)):
    """
    Admin endpoint — returns all stored contact messages.
    Requires `x-admin-key` header matching ADMIN_KEY env var.
    """
    admin_key = os.getenv("ADMIN_KEY", "")
    if not admin_key or x_admin_key != admin_key:
        raise HTTPException(status_code=401, detail="Unauthorized")

    cur = db.cursor()
    cur.execute("SELECT * FROM messages ORDER BY id DESC")
    rows = [dict(row) for row in cur.fetchall()]
    return {"success": True, "count": len(rows), "data": rows}


@app.delete("/api/messages/{message_id}", tags=["Admin"])
async def delete_message(message_id: int, x_admin_key: Optional[str] = Header(None), db=Depends(get_db)):
    """Delete a message by ID (admin only)."""
    admin_key = os.getenv("ADMIN_KEY", "")
    if not admin_key or x_admin_key != admin_key:
        raise HTTPException(status_code=401, detail="Unauthorized")

    cur = db.cursor()
    cur.execute("DELETE FROM messages WHERE id = ?", (message_id,))
    db.commit()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Message not found")
    return {"success": True, "message": f"Message {message_id} deleted"}


@app.patch("/api/messages/{message_id}/read", tags=["Admin"])
async def mark_read(message_id: int, x_admin_key: Optional[str] = Header(None), db=Depends(get_db)):
    """Mark a message as read (admin only)."""
    admin_key = os.getenv("ADMIN_KEY", "")
    if not admin_key or x_admin_key != admin_key:
        raise HTTPException(status_code=401, detail="Unauthorized")

    cur = db.cursor()
    cur.execute("UPDATE messages SET read = 1 WHERE id = ?", (message_id,))
    db.commit()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Message not found")
    return {"success": True, "message": f"Message {message_id} marked as read"}


# ── STATIC FILE SERVING ───────────────────────
# Serve the HTML/CSS/JS frontend from the same folder
_BASE_DIR = Path(__file__).parent

# Mount static assets
if (_BASE_DIR / "style.css").exists():
    app.mount("/static", StaticFiles(directory=str(_BASE_DIR)), name="static")

@app.get("/{page}.html", include_in_schema=False)
async def serve_html(page: str):
    f = _BASE_DIR / f"{page}.html"
    if f.exists():
        return FileResponse(str(f))
    raise HTTPException(status_code=404, detail="Page not found")

@app.get("/style.css", include_in_schema=False)
async def serve_css():
    return FileResponse(str(_BASE_DIR / "style.css"), media_type="text/css")

@app.get("/script.js", include_in_schema=False)
async def serve_js():
    return FileResponse(str(_BASE_DIR / "script.js"), media_type="application/javascript")

@app.get("/", include_in_schema=False)
async def serve_index():
    return FileResponse(str(_BASE_DIR / "index.html"))


# ── MAIN ─────────────────────────────────────
if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", 8000))
    print("\n╔══════════════════════════════════════════╗")
    print(f"║  shivam kolpe Portfolio — Python Backend  ║")
    print(f"║  http://localhost:{port}                   ║")
    print("╠══════════════════════════════════════════╣")
    print(f"║  GET  /api/projects                      ║")
    print(f"║  GET  /api/projects/:id                  ║")
    print(f"║  GET  /api/testimonials                  ║")
    print(f"║  POST /api/contact          (rate limited)║")
    print(f"║  GET  /api/messages         (admin only) ║")
    print(f"║  GET  /api/health                        ║")
    print(f"║  GET  /api/docs             (Swagger UI) ║")
    print("╚══════════════════════════════════════════╝\n")

    uvicorn.run("app:app", host="0.0.0.0", port=port, reload=True)