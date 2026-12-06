# Mock Interview frontend

## Run locally

Start the backend from the repository root:

```powershell
cd BACKEND
.\.venv\Scripts\activate
uvicorn app.main:app --reload
```

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

The Vite development server proxies `/api` and `/ws` to the backend at
`http://127.0.0.1:8000`. Set `VITE_API_BASE_URL` in `.env` only when the API
is hosted at a different origin. Local interview practice works offline;
registration and sign-in require the backend.

## Checks

```powershell
npm run lint
npm run build
```
