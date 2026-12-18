import argparse
import copy
import json
import os
import re
from pathlib import Path
from typing import Any, Optional

import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "src" / "data"
PUBLIC_IMAGES_DIR = BASE_DIR / "public" / "images"

MODEL_NAME = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
TIME_RE = re.compile(r"^(\d{1,2}):(\d{2})$")

DEFAULT_HOURS = [
    {"id": "mon-fri", "day": "Monday - Friday", "open": "08:00", "close": "18:00", "closed": False},
    {"id": "sat", "day": "Saturday", "open": "09:00", "close": "14:00", "closed": False},
    {"id": "sun", "day": "Sunday", "open": "", "close": "", "closed": True},
]


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "member"


def _load_seed_data() -> dict[str, Any]:
    """Read MercyMed's existing JSON files read-only to seed initial CMS state."""
    hours = copy.deepcopy(DEFAULT_HOURS)
    site_note = ""
    site_path = DATA_DIR / "site.json"
    if site_path.exists():
        try:
            site_raw = json.loads(site_path.read_text(encoding="utf-8"))
            en_hours = (site_raw.get("hours") or {}).get("en", "")
            if isinstance(en_hours, str) and en_hours.strip():
                site_note = en_hours.strip()
        except (OSError, json.JSONDecodeError):
            pass

    team: list[dict[str, Any]] = []
    team_path = DATA_DIR / "team.json"
    if team_path.exists():
        try:
            team_raw = json.loads(team_path.read_text(encoding="utf-8"))
            for p in team_raw.get("people", []):
                if not isinstance(p, dict) or p.get("hidden"):
                    continue
                name = str(p.get("name") or "").strip()
                if not name:
                    continue
                role_obj = p.get("role") if isinstance(p.get("role"), dict) else {}
                bio_obj = p.get("bio") if isinstance(p.get("bio"), dict) else {}
                langs = [str(x).strip().lower() for x in (p.get("languages") or []) if str(x).strip()]
                team.append(
                    {
                        "slug": str(p.get("slug") or _slugify(name)),
                        "name": name,
                        "role": str(role_obj.get("en") or role_obj.get("ru") or "").strip(),
                        "bio": str(bio_obj.get("en") or bio_obj.get("ru") or "").strip(),
                        "languages": langs,
                        "photo": str(p.get("photo") or "").strip(),
                        "bookable": bool(p.get("bookable", True)),
                    }
                )
        except (OSError, json.JSONDecodeError):
            pass

    return {"hours": hours, "team": team, "siteNote": site_note}


def parse_and_validate_time(raw_value: str) -> tuple[bool, str, int]:
    """Validate HH:MM 24-hour time; blocks fake times like 27:00 or 12:75."""
    val = str(raw_value or "").strip()
    match = TIME_RE.match(val)
    if not match:
        return False, f"Invalid time '{val}'. Use 24-hour HH:MM (00:00 to 23:59).", -1
    hh = int(match.group(1))
    mm = int(match.group(2))
    if hh < 0 or hh > 23 or mm < 0 or mm > 59:
        return False, f"Blocked fake/invalid time '{val}'. Hours must be 00-23 and minutes 00-59.", -1
    normalized = f"{hh:02d}:{mm:02d}"
    return True, normalized, hh * 60 + mm


def validate_hours_list(hours_raw: Any) -> tuple[list[dict[str, Any]], list[str]]:
    if not isinstance(hours_raw, list):
        return [], ["Opening hours must be a list."]
    cleaned: list[dict[str, Any]] = []
    errors: list[str] = []

    for idx, row in enumerate(hours_raw, start=1):
        if not isinstance(row, dict):
            errors.append(f"Row {idx}: invalid row format.")
            continue
        day = str(row.get("day") or "").strip()
        if not day:
            errors.append(f"Row {idx}: day or label cannot be empty.")
            continue
        closed = bool(row.get("closed", False))
        row_id = str(row.get("id") or _slugify(day))
        if closed:
            cleaned.append({"id": row_id, "day": day, "open": "", "close": "", "closed": True})
            continue

        ok_open, open_res, open_mins = parse_and_validate_time(str(row.get("open") or ""))
        if not ok_open:
            errors.append(f"{day}: {open_res}")
            continue

        ok_close, close_res, close_mins = parse_and_validate_time(str(row.get("close") or ""))
        if not ok_close:
            errors.append(f"{day}: {close_res}")
            continue

        if close_mins <= open_mins:
            errors.append(f"{day}: closing time ({close_res}) must be after opening time ({open_res}).")
            continue

        cleaned.append(
            {
                "id": row_id,
                "day": day,
                "open": open_res,
                "close": close_res,
                "closed": False,
            }
        )
    return cleaned, errors


def validate_team_list(team_raw: Any) -> tuple[list[dict[str, Any]], list[str]]:
    if not isinstance(team_raw, list):
        return [], ["Team must be a list."]
    cleaned: list[dict[str, Any]] = []
    errors: list[str] = []
    seen_slugs: set[str] = set()

    for idx, member in enumerate(team_raw, start=1):
        if not isinstance(member, dict):
            errors.append(f"Team card {idx}: invalid format.")
            continue
        name = str(member.get("name") or "").strip()
        if not name:
            errors.append(f"Team card {idx}: name cannot be empty.")
            continue
        role = str(member.get("role") or "").strip()
        if not role:
            errors.append(f"{name}: role/specialty cannot be empty.")
            continue
        base_slug = _slugify(str(member.get("slug") or name))
        slug = base_slug
        n = 2
        while slug in seen_slugs:
            slug = f"{base_slug}-{n}"
            n += 1
        seen_slugs.add(slug)

        raw_langs = member.get("languages", [])
        if isinstance(raw_langs, str):
            langs = [x.strip().lower() for x in raw_langs.split(",") if x.strip()]
        elif isinstance(raw_langs, list):
            langs = [str(x).strip().lower() for x in raw_langs if str(x).strip()]
        else:
            langs = []

        cleaned.append(
            {
                "slug": slug,
                "name": name,
                "role": role,
                "bio": str(member.get("bio") or "").strip(),
                "languages": langs,
                "photo": str(member.get("photo") or "").strip(),
                "bookable": bool(member.get("bookable", True)),
            }
        )
    return cleaned, errors


def _offline_propose(prompt: str, current_hours: list[dict[str, Any]], current_team: list[dict[str, Any]]) -> dict[str, Any]:
    """Deterministic local interpreter used when --offline is enabled."""
    text = prompt.strip()
    lower = text.lower()
    hours = copy.deepcopy(current_hours)
    team = copy.deepcopy(current_team)
    changes: list[str] = []

    # 1. Catch any fake time tokens immediately, even before structural matching.
    time_tokens = re.findall(r"\b\d{1,2}:\d{2}\b", text)
    for tok in time_tokens:
        ok, msg, _ = parse_and_validate_time(tok)
        if not ok:
            return {"ok": False, "error": msg}

    # 2. Opening Hours commands
    # Check remove hours row
    rem_hours = re.search(r"\b(?:remove|delete)\s+(?:hours\s+(?:for\s+)?)?([a-zA-Z\s\-]+?)(?:\s+hours|\s+row)?$", lower)
    if rem_hours and any(k in lower for k in ("hour", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "holiday", "row")):
        target = rem_hours.group(1).strip()
        before_len = len(hours)
        hours = [h for h in hours if target not in h["day"].lower()]
        if len(hours) < before_len:
            changes.append(f"Removed opening hours row matching '{target}'.")

    # Check close day
    close_match = re.search(r"\b(?:close|mark)\s+([a-zA-Z\s\-]+?)(?:\s+as\s+closed|\s+closed)?$", lower)
    if close_match and ("closed" in lower or re.match(r"^close\s+[a-zA-Z\s\-]+$", lower)):
        day_query = re.sub(r"\b(as\s+closed|closed|hours)\b", "", close_match.group(1)).strip()
        for h in hours:
            if day_query and (day_query in h["day"].lower() or h["day"].lower() in day_query):
                h["closed"] = True
                h["open"] = ""
                h["close"] = ""
                changes.append(f"Marked {h['day']} as Closed.")

    # Check set/change/add hours with two times (e.g. "Set Saturday to 09:00 - 15:00" or "Add Holiday 10:00 - 14:00")
    if len(time_tokens) >= 2:
        t1, t2 = time_tokens[0], time_tokens[1]
        matched_row = False
        day_keywords = ["monday - friday", "mon - fri", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "holiday", "weekend", "weekdays"]
        target_day = ""
        for kw in day_keywords:
            if kw in lower:
                target_day = kw
                break
        if target_day:
            for h in hours:
                h_low = h["day"].lower()
                if target_day in h_low or (target_day == "weekdays" and "mon" in h_low) or (target_day == "mon - fri" and "monday" in h_low):
                    h["open"] = t1
                    h["close"] = t2
                    h["closed"] = False
                    matched_row = True
                    changes.append(f"Updated {h['day']} to {t1} - {t2}.")
                    break
            if not matched_row and any(w in lower for w in ("add", "new", "create", "holiday", "sunday", "saturday")):
                label = target_day.title()
                hours.append({"id": _slugify(label), "day": label, "open": t1, "close": t2, "closed": False})
                changes.append(f"Added {label}: {t1} - {t2}.")
        elif "add" in lower:
            before_times = re.split(r"\b\d{1,2}:\d{2}\b", text)[0]
            label = re.sub(r"^(?:add|create|new)\s+(?:hours\s+(?:for\s+)?)?", "", before_times, flags=re.I).strip(" :-,") or "Special Hours"
            hours.append({"id": _slugify(label), "day": label, "open": t1, "close": t2, "closed": False})
            changes.append(f"Added {label}: {t1} - {t2}.")

    # 3. Team Card commands
    # Add team member: e.g. "Add Dr. Amina Bekova, Cardiology" or "Add Dr. Amina Bekova - Pediatrics"
    add_team = re.match(r"^(?:please\s+)?add\s+(?:team\s+(?:member|card)\s+)?(.+)$", text, flags=re.I)
    if add_team and not changes and "hour" not in lower:
        payload = add_team.group(1).strip()
        parts = [p.strip() for p in re.split(r"[,|\-]+|\bas\b", payload, maxsplit=1) if p.strip()]
        name = parts[0]
        role = parts[1] if len(parts) > 1 else "Medical Specialist"
        team.append(
            {
                "slug": _slugify(name),
                "name": name,
                "role": role,
                "bio": f"Specialist in {role.lower()} at MercyMed.",
                "languages": ["en", "ru"],
                "photo": "",
                "bookable": True,
            }
        )
        changes.append(f"Added team card for {name} ({role}).")

    # Remove team member: e.g. "Remove Dr. Irina Pak"
    rem_team = re.match(r"^(?:please\s+)?(?:remove|delete)\s+(?:team\s+(?:member|card)\s+)?(.+)$", text, flags=re.I)
    if rem_team and not changes:
        target = rem_team.group(1).strip().lower()
        before_len = len(team)
        team = [m for m in team if target not in m["name"].lower() and target != m["slug"].lower()]
        if len(team) < before_len:
            changes.append(f"Removed team card matching '{rem_team.group(1).strip()}'.")

    # Update team role: e.g. "Update Dr. Jonathan Williams role to Senior Pediatrician"
    role_upd = re.search(r"(?:update|change|set)\s+(.+?)\s+role\s+to\s+(.+)$", text, flags=re.I)
    if role_upd:
        who = role_upd.group(1).strip().lower()
        new_role = role_upd.group(2).strip()
        for m in team:
            if who in m["name"].lower():
                m["role"] = new_role
                changes.append(f"Updated {m['name']} role to '{new_role}'.")

    # Toggle bookable: e.g. "Make Mahabat Alieva bookable" / "Set Dr. Nancy Yau not bookable"
    book_upd = re.search(r"(?:make|set)\s+(.+?)\s+(not\s+bookable|unbookable|bookable)\b", text, flags=re.I)
    if book_upd:
        who = book_upd.group(1).strip().lower()
        flag = "not" not in book_upd.group(2).lower() and "unbookable" not in book_upd.group(2).lower()
        for m in team:
            if who in m["name"].lower():
                m["bookable"] = flag
                changes.append(f"Set {m['name']} bookable = {flag}.")

    if not changes:
        return {
            "ok": False,
            "error": (
                "Offline mode could not match that instruction. Try: "
                "'Set Saturday to 09:00 - 15:00', 'Close Sunday', "
                "'Add Holiday 10:00 - 14:00', 'Add Dr. Amina Bekova, Cardiology', "
                "or 'Remove Dr. Irina Pak'."
            ),
        }

    clean_hours, h_errs = validate_hours_list(hours)
    if h_errs:
        return {"ok": False, "error": " ".join(h_errs)}
    clean_team, t_errs = validate_team_list(team)
    if t_errs:
        return {"ok": False, "error": " ".join(t_errs)}

    return {
        "ok": True,
        "summary": " ".join(changes),
        "proposed": {"hours": clean_hours, "team": clean_team},
        "mode": "offline",
    }


AI_SYSTEM_INSTRUCTIONS = """You are the MercyMed Staff CMS assistant.
You ONLY edit two sections:
1) "hours": list of objects {"id": str, "day": str, "open": "HH:MM", "close": "HH:MM", "closed": bool}.
   Times MUST be valid 24-hour times from 00:00 to 23:59, and close must be after open.
   If the user asks for an impossible time like 27:00 or 25:00, return {"error": "Blocked invalid time ..."} instead of inventing a fake time.
2) "team": list of objects {"slug": str, "name": str, "role": str, "bio": str, "languages": [str], "photo": str, "bookable": bool}.
   Preserve all unedited items as-is.

Respond with ONLY valid JSON (no markdown fences) in this exact shape:
{
  "summary": "Short plain-English summary of proposed changes",
  "hours": [...],
  "team": [...]
}
Or if the request cannot be fulfilled safely:
{
  "error": "Clear explanation"
}
"""


async def _antigravity_propose(prompt: str, current_hours: list[dict[str, Any]], current_team: list[dict[str, Any]]) -> dict[str, Any]:
    """Use Google Antigravity SDK (default model='gemini-3.5-flash-lite') to propose edits."""
    try:
        from google.antigravity import Agent, LocalAgentConfig
    except ImportError as exc:
        return {
            "ok": False,
            "error": f"google-antigravity SDK is not installed ({exc}). Install requirements.txt or run with --offline.",
        }

    # Pre-check obvious fake times in user prompt too
    for tok in re.findall(r"\b\d{1,2}:\d{2}\b", prompt):
        ok, msg, _ = parse_and_validate_time(tok)
        if not ok:
            return {"ok": False, "error": msg}

    user_message = json.dumps(
        {
            "instruction": prompt,
            "current_state": {"hours": current_hours, "team": current_team},
        },
        ensure_ascii=False,
    )

    config = LocalAgentConfig(
        system_instructions=AI_SYSTEM_INSTRUCTIONS,
        model=MODEL_NAME,
    )

    try:
        async with Agent(config) as agent:
            response = await agent.chat(user_message)
            if hasattr(response, "text"):
                raw_text = await response.text()
            else:
                chunks = []
                async for token in response:
                    chunks.append(str(token))
                raw_text = "".join(chunks)
    except Exception as exc:
        return {
            "ok": False,
            "error": f"Antigravity SDK error (ensure GEMINI_API_KEY is set or start with --offline): {exc}",
        }

    cleaned_json = raw_text.strip()
    if cleaned_json.startswith("```"):
        cleaned_json = re.sub(r"^```(?:json)?\s*", "", cleaned_json)
        cleaned_json = re.sub(r"\s*```$", "", cleaned_json)

    try:
        parsed = json.loads(cleaned_json)
    except json.JSONDecodeError:
        return {"ok": False, "error": "AI returned an unreadable response. Please rephrase your request."}

    if isinstance(parsed, dict) and parsed.get("error"):
        return {"ok": False, "error": str(parsed["error"])}

    clean_hours, h_errs = validate_hours_list(parsed.get("hours", current_hours))
    if h_errs:
        return {"ok": False, "error": " ".join(h_errs)}

    clean_team, t_errs = validate_team_list(parsed.get("team", current_team))
    if t_errs:
        return {"ok": False, "error": " ".join(t_errs)}

    return {
        "ok": True,
        "summary": str(parsed.get("summary") or "AI proposed edits ready for preview."),
        "proposed": {"hours": clean_hours, "team": clean_team},
        "mode": "antigravity",
    }


OFFLINE_MODE = os.environ.get("CMS_OFFLINE", "").lower() in ("1", "true", "yes")
CMS_STATE = _load_seed_data()

app = FastAPI(title="MercyMed Staff CMS")


class SavePayload(BaseModel):
    hours: list[dict[str, Any]]
    team: list[dict[str, Any]]


class AIProposePayload(BaseModel):
    prompt: str = Field(min_length=1, max_length=1000)
    hours: Optional[list[dict[str, Any]]] = None
    team: Optional[list[dict[str, Any]]] = None


@app.get("/")
async def index_page():
    return FileResponse(BASE_DIR / "cms.html", media_type="text/html")


@app.get("/cms.html")
async def cms_html_page():
    return FileResponse(BASE_DIR / "cms.html", media_type="text/html")


@app.get("/cms.css")
async def cms_css_file():
    return FileResponse(BASE_DIR / "cms.css", media_type="text/css")


@app.get("/images/{file_path:path}")
async def serve_public_image(file_path: str):
    """Read-only serving of MercyMed's existing public/images assets for preview."""
    candidate = (PUBLIC_IMAGES_DIR / file_path).resolve()
    try:
        candidate.relative_to(PUBLIC_IMAGES_DIR.resolve())
    except ValueError:
        raise HTTPException(status_code=403, detail="Forbidden")
    if not candidate.is_file():
        raise HTTPException(status_code=404, detail="Image not found")
    return FileResponse(candidate)


@app.get("/api/health")
async def health():
    return {"ok": True, "offline": OFFLINE_MODE, "model": MODEL_NAME}


@app.get("/api/content")
async def get_content():
    return {
        "hours": CMS_STATE["hours"],
        "team": CMS_STATE["team"],
        "siteNote": CMS_STATE.get("siteNote", ""),
        "offline": OFFLINE_MODE,
        "model": MODEL_NAME,
    }


@app.post("/api/save")
async def save_content(payload: SavePayload):
    clean_hours, h_errs = validate_hours_list(payload.hours)
    if h_errs:
        return JSONResponse(status_code=400, content={"ok": False, "error": " ".join(h_errs)})

    clean_team, t_errs = validate_team_list(payload.team)
    if t_errs:
        return JSONResponse(status_code=400, content={"ok": False, "error": " ".join(t_errs)})

    CMS_STATE["hours"] = clean_hours
    CMS_STATE["team"] = clean_team
    return {"ok": True, "data": {"hours": clean_hours, "team": clean_team}}


@app.post("/api/reset")
async def reset_content():
    global CMS_STATE
    CMS_STATE = _load_seed_data()
    return {"ok": True, "data": CMS_STATE}


@app.post("/api/ai/propose")
async def ai_propose(payload: AIProposePayload):
    base_hours = payload.hours if payload.hours is not None else CMS_STATE["hours"]
    base_team = payload.team if payload.team is not None else CMS_STATE["team"]

    if OFFLINE_MODE:
        result = _offline_propose(payload.prompt, base_hours, base_team)
    else:
        result = await _antigravity_propose(payload.prompt, base_hours, base_team)

    status = 200 if result.get("ok") else 400
    return JSONResponse(status_code=status, content=result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="MercyMed Staff CMS Server")
    parser.add_argument(
        "--offline",
        "--ofline",
        dest="offline",
        action="store_true",
        help="Run AI proposals offline without external API calls",
    )
    args, _ = parser.parse_known_args()
    if args.offline:
        OFFLINE_MODE = True
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
