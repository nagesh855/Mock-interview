# 🎤 AI Mock Interview Practice

> **PRACTICE ANYWHERE, LEARN ANYTIME AND FACE ANY INTERVIEW WITH STRONG CONFIDENCE**

An **offline-first** web application where students practice mock interviews for competitive exams
(UPSC, APPSC, RBI, SSB, SSC CGL, SI, Constable, DSC and more) in a **game-like** way — Easy → Medium → Hard —
and earn certificates. Core practice works offline; optional Gemini feedback requires an API key and internet access.

*(తెలుగు: ఇది ఇంటర్నెట్ లేకుండా కూడా పని చేసే Mock Interview ప్రాక్టీస్ యాప్. పూర్తి ప్లాన్ కోసం `docs/PLAN_TELUGU.md` చదవండి.)*

---

## ✨ Features

**Everyone:** Home · About · FAQs · Testimonials/Feedback · Contact · Login · Registration · 🟢 Online / 🟠 Offline indicator

**🎓 Student**
- Profile with photo, phone, email; subscribe to interview categories
- Game-style levels per category: 🟢 Easy → 🟡 Medium → 🔴 Hard (next level unlocks after passing)
- 🏆 Certificate (PDF) after completing each level, XP, streaks, badges
- Interview types: 🤖 AI Interview Bot · 🎙️ Voice Assistant · 💬 Chat Assistant · 📹 Peer-to-peer Video Call (friend to friend)
- Multiplayer module: video mock interview + games (chess, puzzles, quizzes) added by admin
- Detailed report: score, pace, filler words, missed points, "say it better"

**🛠️ Admin**
- Dashboard & live stats · Manage user roles and account access
- Manage server-side categories and questions · View interview session scores
- Create and edit games (chess, puzzles, quizzes) per category
- Manage FAQs · Approve testimonials · Review contact messages

---

## 🧱 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React + Vite, React Router, Axios, PWA (service worker), IndexedDB |
| Backend | Python, FastAPI, SQLAlchemy |
| Database | SQLite (local, offline) |
| AI service | Offline question engine and deterministic scoring; optional Gemini interview chat and answer feedback |
| Video call | WebRTC (peer-to-peer) + FastAPI WebSocket signaling |
| Images | Cloudinary (online, optional) with local-folder fallback (offline) |
| Auth | JWT, roles: `student`, `admin` |

Architecture:
```
React PWA (Vite)  ⇄  REST /api/v1 + WebSocket  ⇄  FastAPI  ⇄  SQLite
      │                                              │
 IndexedDB (offline queue → /sync/push)       AI engine + Gemini mentor (questions, scoring, chat)
      └──────── WebRTC video (peer-to-peer) ────────┘
```

---

## 📁 Folder Structure

```
mock-interview/
├─ README.md · CONTRIBUTING.md · THIRD_PARTY.md · .gitignore
├─ docs/        PLAN_TELUGU.md · GITHUB_GUIDE_TELUGU.md · API_CONTRACT.md · DATABASE.md
├─ prompts/     one AI-assistant prompt per team member
├─ frontend/    React + Vite app
├─ backend/     FastAPI app  (app/ai = AI service)
└─ scripts/     helper scripts
```

----

## 🚀 Getting Started

**Prerequisites:** Git, Python 3.11+, Node.js (LTS), VS Code.

```bash
git clone https://github.com/<username>/mock-interview.git
cd mock-interview
```

### Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows  |  Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env            # Mac/Linux: cp .env.example .env
uvicorn app.main:app --reload
```
API docs: http://localhost:8000/docs · Health: http://localhost:8000/api/v1/health

### Frontend
```bash
cd frontend
npm install
copy .env.example .env            # Mac/Linux: cp .env.example .env
npm run dev
```
App: http://localhost:5173

To enable the AI Interview Mentor, put your Google Gemini API key in
`BACKEND/.env` as `GEMINI_API_KEY="your-key"` and restart the backend.
`GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`. Students sign in, open their
dashboard, then select **AI Assistant**. The authenticated chat endpoint is
`POST /api/v1/ai/chat`; interview-answer feedback is available at
`POST /api/v1/ai/feedback`. Conversation history is kept in the user's browser.
Messages and interview answers are sent to Google only when an AI request is
submitted. Offline practice still works without a key.

### Offline demo in class
Run the backend on one laptop connected to the class Wi-Fi/hotspot (no internet needed), start the frontend with
`npm run dev -- --host`, and open `http://<laptop-ip>:5173` on other devices. Peer-to-peer video works on the same network.

---

## 🔀 Team Workflow (summary)

1. `git checkout main && git pull origin main`
2. `git checkout -b feature/<name>-<task>`
3. Code → `git add .` → `git commit -m "feat: ..."` → `git push -u origin feature/<name>-<task>`
4. Open Pull Request → teammate reviews → merge
5. Never push to `main`, never commit `.env` / `.db` / AI models

Full beginner guide (Telugu): [`docs/GITHUB_GUIDE_TELUGU.md`](docs/GITHUB_GUIDE_TELUGU.md) · Rules: [`CONTRIBUTING.md`](CONTRIBUTING.md)

---

## 🗓️ Roadmap (6 weeks)

| Week | Goal |
|---|---|
| 1 | Setup, GitHub, skeleton, auth foundation |
| 2 | Auth + categories + profile + question bank |
| 3 | Chat interview v1 + public pages + content APIs |
| 4 | Levels, certificates, admin modules |
| 5 | Voice, multiplayer video, games, PWA offline |
| 6 | Testing, polish, release v1.0, demo video |

---

## 🔒 Privacy & Offline Principles
- Practice scoring is deterministic and explainable (weights documented in `docs/scoring.md`)
- Practice data stays in local storage; Gemini receives a question and answer only when feedback is explicitly requested
- Cloudinary is optional and only used when online
- "Delete my data" option planned for settings

## 📚 Docs
- [Full plan (Telugu)](docs/PLAN_TELUGU.md) · [GitHub guide (Telugu)](docs/GITHUB_GUIDE_TELUGU.md)
- [API Contract](docs/API_CONTRACT.md) · [Database](docs/DATABASE.md) · [Prompts](prompts/README.md)

## 📄 License
MIT (confirm with your institution). See `THIRD_PARTY.md` for third-party licenses.
