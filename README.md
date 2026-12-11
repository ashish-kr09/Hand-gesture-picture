# FoldSnap 📸🖐️

**Gesture-controlled selfies.** Open your palm to arm, fold your fingers to count down, close a fist to snap.
All hand detection runs **in the browser** (MediaPipe HandLandmarker) — video is never uploaded or stored.
Only still photos you tap “Save” on reach the server.

```
Open palm (hold 1s) → ARMED → fold fingers = countdown 5→0 → ✊ fist = CAPTURE
✌️ peace = cycle filter · 👍 thumbs-up = save · palm→fist within 2s = retake
```

## Folder structure

```
Hand-gesture-picture/
├── frontend/                      # React + Vite + TypeScript + Tailwind + Framer Motion
│   ├── index.html  package.json  vite.config.ts  tailwind.config.js  postcss.config.js
│   ├── Dockerfile  nginx.conf  .env.example
│   └── src/
│       ├── main.tsx  App.tsx  index.css  types.ts
│       ├── hooks/
│       │   ├── useCamera.ts            # getUserMedia, permission errors, cleanup
│       │   ├── useHandTracking.ts      # MediaPipe HandLandmarker, rAF ~30fps, smoothing
│       │   ├── useGestureStateMachine.ts # IDLE→ARMED→COUNTDOWN→CAPTURE→PREVIEW
│       │   └── useSelfieCapture.ts     # mirrored canvas.toBlob(JPEG), flash
│       ├── lib/
│       │   ├── fingerLogic.ts  # tip-vs-PIP logic, thumb special-case, normalise(), Smoother
│       │   ├── api.ts          # typed backend client + guest localStorage gallery
│       │   ├── filters.ts      # CSS filters, frames, stickers, canvas bakeFilter()
│       │   ├── sound.ts        # WebAudio ticks / shutter / success
│       │   └── tfjsModel.ts    # loads backend TF.js/portable model, dense forward pass
│       ├── workers/handWorker.ts       # Web-Worker tracking shim (see NOTE in useHandTracking)
│       └── components/
│           ├── Landing.tsx             # glowing hand hero + privacy notice + Start Camera
│           ├── CameraScreen.tsx        # mirrored feed, neon 21-landmark skeleton, arm ring, countdown
│           ├── PreviewScreen.tsx       # filters/frames/stickers, Download/Share/Save/Retake
│           ├── Gallery.tsx             # masonry grid, favourite/delete/enhance, date filter (API)
│           ├── TrainGesture.tsx        # guided 100× recorder, live accuracy, confusion matrix
│           ├── Settings.tsx            # hold time, sensitivity, sound, theme, language, auth, wipe
│           └── GestureGuide.tsx        # animated cheat-sheet overlay
└── backend/                       # Python 3.11 + FastAPI + SQLAlchemy + Postgres/SQLite
    ├── requirements.txt  .env.example  Dockerfile  docker-compose.yml
    ├── train_model.py               # offline training CLI
    ├── alembic.ini  migrations/     # env.py + versions/0001_initial.py
    ├── app/
    │   ├── main.py                  # app factory, CORS, rate-limit, logging, error handlers
    │   ├── config.py  database.py  models.py  schemas.py  security.py  deps.py
    │   ├── storage.py               # local /uploads ⇄ S3 abstraction
    │   ├── image_processing.py      # Pillow thumbnails + OpenCV enhance
    │   ├── ml.py                    # normalise → MLP/RandomForest → accuracy+CM → export
    │   └── routers/ auth.py  selfies.py  gestures.py  analytics.py  settings_router.py
    └── tests/ conftest.py  test_auth.py  test_selfies.py  test_training.py
├── docker-compose.yml             # api + postgres + web (full stack)
└── README.md
```

## Quick start

### Option A — Docker (full stack)

```bash
cp backend/.env.example backend/.env   # edit SECRET_KEY!
docker compose up --build
# Frontend http://localhost:5173 · API http://localhost:8000/docs · Postgres :5432
```

### Option B — dev servers (SQLite, no Postgres needed)

**Backend**
```bash
cd backend
python -m venv .venv && .venv\Scripts\activate     # Windows; mac/linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                                # defaults to SQLite foldsnap.db
uvicorn app.main:app --reload --port 8000           # tables auto-create; OpenAPI at /docs
# migrations instead of auto-create:  alembic upgrade head
```

**Frontend** (new terminal)
```bash
cd frontend
npm install
cp .env.example .env.local                          # VITE_API_URL=http://localhost:8000
npm run dev                                         # http://localhost:5173
```

> Camera requires a secure context: `localhost` counts, plain-HTTP LAN IPs may block `getUserMedia`.
> The app works in guest mode with **zero backend** (local gallery + accessibility buttons) if the API is down.

### Tests
```bash
cd backend && python -m pytest tests -v     # auth, uploads/enhance/share, training/analytics/settings
cd frontend && npm run build                # typecheck + production build
```

## How the gesture flow works

| Phase | Trigger |
|---|---|
| **IDLE → ARMED** | Open palm held `holdMs` (default 1000ms, Settings) — ring around hand fills |
| **ARMED → COUNTDOWN** | Number on screen = extended fingers (tip-vs-PIP distance to wrist; thumb handled separately) |
| **COUNTDOWN** | Each folded finger drops the number with a spring animation + tick sound |
| **→ CAPTURE** | Fist (0 fingers): flash + shutter sound + particle burst |
| **→ PREVIEW** | Filter (Neon/Retro/Anime/Glitch/B&W), frames, stickers; Download (JPEG), Share (Web Share API → expiring backend link), Save to Gallery |
| Shortcuts | ✌️ peace cycles filter · 👍 saves · palm→fist <2s retakes |

Detection: `requestAnimationFrame` throttled to 30fps inference (UI stays 60fps), landmarks smoothed with a
4-frame moving average, gestures must hold ~100ms to count (no flicker). A Web-Worker variant is stubbed in
`src/workers/handWorker.ts` for low-end devices.

**Accessibility:** every gesture has a button (Arm / Fold −1 / Capture) and keyboard shortcut —
`O` arm · `↓` fold · `C` capture · `F` filter · `S` save · `R` retake · `G` guide · `Esc` exit.

## Train Your Gesture (custom model)

1. Sign in (Settings → Register), open **Train Your Gesture**, allow camera.
2. For each label (`open_palm, fist, peace, thumbs_up, finger_count_1..5`) perform it 100× while
   “Start recording” snapshots normalised 21×3 landmarks at ~5/s (vary pose slightly between reps).
3. **Train model** → `POST /gestures/samples` + `POST /gestures/train` trains an MLP
   (RandomForest fallback), returns accuracy + confusion matrix, exports TF.js (+ ONNX when TensorFlow
   is installed — see `requirements.txt`) versioned per-user under `backend/models/<user>/v<n>/`.
4. The frontend loads the exported model via TensorFlow.js (`src/lib/tfjsModel.ts`); rule-based
   gestures keep working regardless. Offline alternative: `python train_model.py --user-id <uuid>`.

## API summary

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register` · `POST /auth/login` (JWT access+refresh) · `POST /auth/refresh` · `GET /auth/me` |
| Selfies | `POST /selfies` (multipart, type/size validated, thumbnail) · `GET /selfies?page=&favourite=&date=` · `GET/PATCH/DELETE /selfies/{id}` (+`/favourite`) · `POST /selfies/{id}/enhance` · `POST /selfies/{id}/share` → public `GET /selfies/shared/{token}` |
| Gestures | `POST /gestures/samples` (63-float landmarks) · `POST /gestures/train` · `GET /gestures/model/latest` · `GET /gestures/model/{id}/file/{name}` · `GET /gestures/stats` |
| Analytics | `POST /events` · `GET /analytics/summary` |
| Settings | `GET/PUT /settings` |
| Privacy | `DELETE /users/me/data` (all selfies/samples/models/events/account) · `GET /health` |

Settings: bcrypt passwords, `STORAGE_BACKEND=local|s3` (+ AWS env vars), per-route rate limiting
(slowapi: auth 10/min, uploads 30/min, samples 60/min, train 10/min), structured logging, global error
handlers, Pydantic schemas, DI DB sessions. Images served from `/uploads` locally or S3 URLs when configured.

## Troubleshooting

- **No hand tracked?** Bright light, hand fully in frame, lower Sensitivity in Settings. The skeleton overlay shows exactly what the model sees.
- **Backend errors in gallery?** Check `VITE_API_URL`, run backend on :8000, or use guest mode (Local gallery).
- **Training accuracy low?** More varied samples per label (distance/angle), “Next” unlocks at 100/label.
- **Postgres:** set `DATABASE_URL=postgresql+psycopg2://…` (see `backend/.env.example`) or use the compose `db` service; run `alembic upgrade head`.
