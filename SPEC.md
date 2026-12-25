# 4-Way Smart Traffic Control System — Project Spec

## 1. Goal

Build a 4-way junction traffic control application that:

1. Detects waiting vehicles on 4 approaches (`north`, `south`, `east`, `west`) from prerecorded clips or photos using pretrained Ultralytics `yolo26n.pt`.
2. Converts per-lane vehicle counts into Passenger Car Unit (PCU) density scores.
3. Allocates a configurable signal cycle (default `300 s`) across the 4 approaches using deterministic safety rules and clamps.
4. Stores users, junction configs, cycle logs, and manual overrides in PostgreSQL via a FastAPI backend with Alembic migrations.
5. Displays live timings, vehicle counts, annotated snapshots, and manual police overrides on a React + Tailwind + Zustand dashboard (rebuilt in Patch 6+ after `ml/` and `backend/` are verified).

---

## 2. Repository Structure

Keep all paths relative to the repo root (`traffic_control/`). Never hardcode absolute paths.

```text
traffic_control/
├── SPEC.md
├── .env                          # gitignored (real local secrets & DB settings)
├── .env.example                  # committed template without secrets
├── .gitignore                    # single root ignore file (remove backend/.gitignore)
├── .venv/                        # gitignored (single shared Python venv for ml + backend)
├── requirements.txt              # single shared Python dependency list
├── docs/
│   ├── DESIGN.md                 # created in Patch 6 from UI reference screenshots
│   └── design-refs/              # UI reference screenshots (PNG/JPG)
├── ml/
│   ├── __init__.py
│   ├── config/
│   │   ├── timing_config.json    # committed (PCU weights, cycle rules)
│   │   └── zones.json            # committed (normalized 0.0-1.0 polygons per lane)
│   ├── clips/                    # gitignored (.mp4 test clips and photos)
│   ├── weights/                  # gitignored (yolo26n.pt)
│   ├── snapshots/                # gitignored (latest annotated debug JPEGs)
│   ├── tests/
│   │   └── test_timing.py
│   ├── constants.py              # single source of truth for lanes & COCO vehicle classes
│   ├── config_loader.py          # shared JSON config reader/validator for ml/
│   ├── timing.py                 # pure Python PCU + 300s allocation + fallback
│   ├── pick_zone.py              # OpenCV click picker saving normalized coords
│   ├── detector.py               # YOLO startup load + frame/video counting
│   └── pipeline.py               # 4-lane runner emitting the shared JSON contract
├── backend/
│   ├── alembic.ini
│   ├── alembic/                  # Alembic async migrations
│   ├── tests/
│   ├── sample_cycle.json         # static mock payload matching Section 6
│   └── app/
│       ├── __init__.py
│       ├── config.py             # central pydantic-settings loader for root .env
│       ├── database/
│       │   ├── __init__.py
│       │   ├── database.py       # SQLAlchemy async engine (psycopg v3) + SessionLocal + get_db
│       │   └── models.py         # ORM models
│       ├── routers/
│       │   ├── __init__.py
│       │   ├── auth.py
│       │   ├── cycles.py
│       │   ├── overrides.py
│       │   └── zones.py
│       ├── schemas.py            # shared Pydantic request/response schemas
│       ├── auth.py               # pwdlib[argon2] hashing + PyJWT helpers + get_current_user
│       ├── seed.py               # idempotent demo user + default config seeder
│       └── main.py               # FastAPI app + lifespan ML loader
└── frontend/                     # Vite + React + Tailwind + Zustand (untouched until Patch 6)
```

---

## 3. Engineering Principles & DRY Rules

Follow **DRY (Don't Repeat Yourself)** strictly across `ml/`, `backend/`, and `frontend/`:

- **Single source of truth for constants:** Define canonical lane names (`("north", "south", "east", "west")`), COCO vehicle IDs (`[1, 2, 3, 5, 7]`), and vehicle labels once in `ml/constants.py` and import them everywhere—never re-type lane lists or class maps across files.
- **Single config & URL builder:** Load root `.env` once in `backend/app/config.py` (using `Path(__file__).resolve().parents[2] / ".env"`). Expose a `database_url` property on `Settings` (`postgresql+psycopg://...`) and reuse it in both `database.py` and `alembic/env.py`. Never call `os.getenv()` or duplicate URL formatting in other modules.
- **Single JSON config loader:** Parse `timing_config.json` and `zones.json` via `ml/config_loader.py` instead of repeating file-reading boilerplate.
- **Reusable schemas & dependencies:** Share Pydantic schemas (`schemas.py`), DB session dependency (`get_db`), and auth dependencies (`get_current_user`, role checks) across routers.
- **Rule of Two:** Extract any calculation, polygon scaling, error-handling wrapper, or formatting routine used in 2+ places into a small, cohesive helper. Keep abstractions practical—avoid over-engineering trivial one-liners.
- **Contract consistency:** Never invent alternate field names (`density`, `load`, `cars_count`)—every layer must match Section 6 verbatim.

---

## 4. Hard Guardrails for Agent Sessions

- **Strict workspace containment:** Never read, create, modify, or delete any file outside this project root directory.
- **Python environment & packages:** Always use `.venv/bin/python`, `.venv/bin/pip`, and `.venv/bin/pytest`. Install required packages into `.venv` incrementally per patch and keep root `requirements.txt` updated. Never install into system Python.
- **CPU-only PyTorch for `ml/`:** Before installing `ultralytics`, install CPU-only `torch` and `torchvision` (`--index-url https://download.pytorch.org/whl/cpu`) so CUDA libraries are not downloaded.
- **No `sudo`:** Never run `sudo` commands.
- **Legacy files freedom:** The agent may delete or replace legacy files inside `backend/app/` when implementing backend patches, and rebuild `frontend/src/` in Patch 6+ to match the new UI design.
- **Strict patch scope:** Edit only the folders/files requested in the active patch. Leave `frontend/` untouched during `ml/` and `backend/` patches.
- **Startup-only model loading:** Instantiate `YOLO(weights_path)` **once** at startup or inside FastAPI's `lifespan` hook—never inside per-frame or per-request handlers.
- **No leftover mocks:** Remove temporary mock handlers once `backend/` is wired to `ml/`.
- **Git hygiene:** Never commit `.env`, `.venv/`, `node_modules/`, `*.pt`, `*.mp4`, `*.avi`, or generated snapshot JPEGs.
- **No silent test weakening:** When tests fail, fix the implementation—never loosen assertions or mock away the tested logic.

---

## 5. ML & Signal Timing Specification

### Detection (`ml/detector.py`)

- **Model:** Pretrained `yolo26n.pt` (CPU-compatible), loaded from `YOLO_WEIGHTS_PATH`.
- **Target COCO class IDs:** `[1, 2, 3, 5, 7]` (`bicycle`, `car`, `motorcycle`, `bus`, `truck`).
- **Confidence threshold:** `0.35` (configurable).
- **Waiting-zone polygon:** Stored as clockwise normalized coordinates (`0.0–1.0`) in `ml/config/zones.json` and scaled to the current frame's `(width, height)` as `np.int32` via one shared helper.
- **Inclusion test:** Test each vehicle bounding box's **bottom-center** `((x1 + x2) / 2, y2)` with `cv2.pointPolygonTest(lane_polygon, bottom_center, False) >= 0`.
- **Video sampling:** Sample `1-5 FPS` (default `2 FPS`) over a `3-5 s` window (default `5 s`) and average per-class counts across sampled frames.
- **Debug output:** Save one latest annotated JPEG per lane to `ml/snapshots/{lane}.jpg` showing the polygon outline and bounding boxes.

### PCU & Signal Allocation (`ml/timing.py`)

Parameters live in `ml/config/timing_config.json`:

- **PCU weights:** `bicycle: 0.2`, `motorcycle: 0.5`, `car: 1.0`, `bus: 3.0`, `truck: 3.5`
- **Cycle defaults:** `cycle_seconds: 300`, `yellow_s: 4`, `all_red_s: 2`, `min_green_s: 15`, `max_green_s: 120`
- **Allocation algorithm:**
    1. Clearance reserve: `clearance_total = 4 * (yellow_s + all_red_s)` (default `24 s`).
    2. Green pool: `G_total = cycle_seconds - clearance_total` (default `276 s`). Validate that `4 * min_green_s <= G_total <= 4 * max_green_s` (raise `ValueError` if impossible).
    3. If `fallback_mode` is triggered (any lane read error) or total PCU is `0`, divide `G_total` equally across all 4 lanes (reconciling any integer remainder cleanly; `69 s` green each for a 300 s cycle).
    4. Otherwise allocate `G_total` proportionally by `pcu_score`, iteratively clamp lanes below `min_green_s` or above `max_green_s`, lock clamped lanes, and redistribute remaining green proportionally among unlocked lanes.
    5. Round to integer seconds and reconcile any ±1 s rounding remainder on the highest-load unlocked lane (or first lane in priority order if all lanes are locked) so `sum(green_s + yellow_s + all_red_s) == cycle_seconds` strictly holds.
    6. Order `priority_order` from highest `pcu_score` to lowest (tie-break: `north`, `south`, `east`, `west`).

---

## 6. Shared JSON Decision Contract (`ml/` -> `backend/` -> `frontend/`)

All layers must use these exact keys:

```json
{
    "junction_id": "JUNC-01",
    "cycle_id": "2026-12-25T10:00:00Z",
    "cycle_seconds": 300,
    "yellow_s": 4,
    "all_red_s": 2,
    "priority_order": ["east", "north", "south", "west"],
    "lanes": {
        "north": {
            "vehicle_counts": {
                "bicycle": 0,
                "car": 18,
                "motorcycle": 10,
                "bus": 4,
                "truck": 0
            },
            "pcu_score": 35.0,
            "green_s": 93,
            "phase_total_s": 99,
            "clamped": null
        },
        "south": {
            "vehicle_counts": {
                "bicycle": 0,
                "car": 10,
                "motorcycle": 6,
                "bus": 1,
                "truck": 1
            },
            "pcu_score": 19.5,
            "green_s": 52,
            "phase_total_s": 58,
            "clamped": null
        },
        "east": {
            "vehicle_counts": {
                "bicycle": 0,
                "car": 24,
                "motorcycle": 12,
                "bus": 2,
                "truck": 2
            },
            "pcu_score": 43.0,
            "green_s": 115,
            "phase_total_s": 121,
            "clamped": null
        },
        "west": {
            "vehicle_counts": {
                "bicycle": 0,
                "car": 4,
                "motorcycle": 4,
                "bus": 0,
                "truck": 0
            },
            "pcu_score": 6.0,
            "green_s": 16,
            "phase_total_s": 22,
            "clamped": null
        }
    },
    "data_quality": {
        "avg_detection_confidence": 0.81,
        "camera_status": {
            "north": "ok",
            "south": "ok",
            "east": "ok",
            "west": "ok"
        },
        "fallback_mode": false
    }
}
```

- `clamped`: `null`, `"min"`, or `"max"`.
- `camera_status`: `"ok"` or `"error"`.

---

## 7. Database & Auth Specification (PostgreSQL + Alembic)

- **Driver & ORM:** SQLAlchemy 2.x async (`create_async_engine`, `async_sessionmaker` named `SessionLocal`) with `psycopg[binary]` (`postgresql+psycopg://...`) and Alembic migrations.
- **Password hashing & tokens:** `pwdlib[argon2]` for password hashing; `PyJWT` for access tokens.
- **Storage rule:** Store file paths/URLs only—never store raw video or image blobs in Postgres.

**Tables:**

1. **`users`**: `id`, `username` (unique), `password_hash`, `role` (`officer` | `admin`), `created_at`
2. **`junction_configs`**: `id`, `junction_id` (unique), `zones_json` (JSONB normalized polygons), `timing_config_json` (JSONB), `updated_at`
3. **`cycle_logs`**: `id`, `junction_id`, `cycle_id`, `cycle_seconds`, `payload_json` (JSONB Section 6 contract), `fallback_mode` (bool), `created_at`
4. **`override_logs`**: `id`, `junction_id`, `user_id` (FK -> `users.id`), `lane` (`north` | `south` | `east` | `west`), `reason`, `active` (bool), `started_at`, `ended_at` (nullable)

---

## 8. Backend API Endpoints (FastAPI)

- `POST /api/auth/login` — verifies credentials, returns JWT access token.
- `POST /api/cycle/run` — runs 4-lane `ml/pipeline.py` (respecting/annotating active override), persists to `cycle_logs`, broadcasts over WebSocket, returns Section 6 JSON.
- `GET /api/cycle/latest` — returns latest `cycle_logs` entry + current active override state.
- `GET /api/cycle/history?limit=20` — returns recent cycle history.
- `GET /api/snapshots/{lane}` — serves `ml/snapshots/{lane}.jpg`.
- `POST /api/override` — activates manual green hold for a lane (auth required), logs to `override_logs`.
- `DELETE /api/override` — releases active manual override (auth required), sets `ended_at`.
- `PUT /api/zones/{lane}` — validates and updates normalized polygon coordinates in `junction_configs` and `ml/config/zones.json` (auth required).
- `WS /ws/cycles` — optional live push for cycle updates and overrides.

---

## 9. Environment Variables (`.env.example`)

```env
DATABASE_HOSTNAME=localhost
DATABASE_PORT=5432
DATABASE_USERNAME=postgres
DATABASE_PASSWORD=change_me_local_only
DATABASE_NAME=traffic_control

SECRET_KEY=change_me_local_dev_secret
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480

YOLO_WEIGHTS_PATH=ml/weights/yolo26n.pt
CLIPS_DIR=ml/clips
SNAPSHOTS_DIR=ml/snapshots
TIMING_CONFIG_PATH=ml/config/timing_config.json
ZONES_CONFIG_PATH=ml/config/zones.json
```
