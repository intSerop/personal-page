import argparse
import copy
import json
import logging
import os
import re
import sys
from pathlib import Path
from typing import Any, Optional

import requests
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "src" / "data"
I18N_DIR = BASE_DIR / "src" / "i18n"
PUBLIC_IMAGES_DIR = BASE_DIR / "public" / "images"
LOCAL_STATE_FILE = BASE_DIR / "cms_data.json"

SUPABASE_TABLE = "cms_state"
SUPABASE_ROW_ID = "mercymed"
_SUPABASE_COLUMN = "data"

MODEL_NAME = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
TIME_RE = re.compile(r"^(\d{1,2}):(\d{2})$")

DEFAULT_HOURS = [
    {"id": "mon-fri", "day": "Monday - Friday", "open": "08:00", "close": "18:00", "closed": False},
    {"id": "sat", "day": "Saturday", "open": "09:00", "close": "14:00", "closed": False},
    {"id": "sun", "day": "Sunday", "open": "", "close": "", "closed": True},
]

DEFAULT_SERVICES = [
    {"slug": "pediatrics", "name": "Pediatrics", "group": "Consultations", "price": "", "desc": "Babies, children and teenagers, from check-ups to illness.", "featured": True},
    {"slug": "family-medicine", "name": "Family medicine", "group": "Consultations", "price": "", "desc": "Adults of every age, and the whole family in one place.", "featured": True},
    {"slug": "gynecology", "name": "Gynecology", "group": "Consultations", "price": "", "desc": "Women's health, check-ups and pregnancy care.", "featured": True},
]

DEFAULT_FAQ = [
    {"id": "faq-1", "q": "Do your doctors speak English?", "a": "Yes. We consult in Kyrgyz, Russian and English, and some doctors also in Chinese, German and French."},
    {"id": "faq-2", "q": "Can I choose a specific doctor?", "a": "Yes, choose a doctor in the booking form. Or leave \"Any available doctor\" and reception will find the right one by age and need."},
    {"id": "faq-3", "q": "Can I book an ultrasound or lab test directly?", "a": "We see you for a consultation first, then the doctor arranges the tests you really need."},
]

DEFAULT_CONTACTS = {
    "address": "Tunguch microdistrict, near Ayu Grand, Bishkek",
    "phone": "+996 770 231 813",
    "whatsapp": "996770231813",
    "email": "",
    "instagram": "mercymed.kg",
    "map2gisUrl": "https://2gis.kg/bishkek/firm/70000001080819179/center/74.681352,42.859336/zoom/16",
    "googleMapsUrl": "https://www.google.com/maps/search/?api=1&query=MercyMed+Bishkek+Tunguch",
}


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "member"


def _load_seed_data() -> dict[str, Any]:
    """Read MercyMed's existing JSON files read-only to seed initial CMS state."""
    hours = copy.deepcopy(DEFAULT_HOURS)
    contacts = copy.deepcopy(DEFAULT_CONTACTS)
    site_note = ""
    site_path = DATA_DIR / "site.json"
    if site_path.exists():
        try:
            site_raw = json.loads(site_path.read_text(encoding="utf-8"))
            en_hours = (site_raw.get("hours") or {}).get("en", "")
            if isinstance(en_hours, str) and en_hours.strip():
                site_note = en_hours.strip()
            addr_en = (site_raw.get("address") or {}).get("en", "")
            contacts = {
                "address": str(addr_en or contacts["address"]).strip(),
                "phone": str(site_raw.get("phoneDisplay") if site_raw.get("phoneDisplay") is not None else contacts["phone"]).strip(),
                "whatsapp": str(site_raw.get("whatsappNumber") if site_raw.get("whatsappNumber") is not None else contacts["whatsapp"]).strip(),
                "email": str(site_raw.get("email") or "").strip(),
                "instagram": str(site_raw.get("instagramHandle") or "").lstrip("@").strip(),
                "map2gisUrl": str(site_raw.get("map2gisUrl") or "").strip(),
                "googleMapsUrl": str(site_raw.get("googleMapsUrl") or "").strip(),
            }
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

    services: list[dict[str, Any]] = []
    services_path = DATA_DIR / "services.json"
    if services_path.exists():
        try:
            sv_raw = json.loads(services_path.read_text(encoding="utf-8"))
            group_map: dict[str, str] = {}
            for g in sv_raw.get("groups", []):
                if isinstance(g, dict) and g.get("id"):
                    g_name = g.get("name") if isinstance(g.get("name"), dict) else {}
                    group_map[str(g["id"])] = str(g_name.get("en") or g_name.get("ru") or g["id"]).strip()
            for item in sv_raw.get("services", []):
                if not isinstance(item, dict) or item.get("hidden"):
                    continue
                name_obj = item.get("name") if isinstance(item.get("name"), dict) else {}
                desc_obj = item.get("desc") if isinstance(item.get("desc"), dict) else {}
                price_obj = item.get("price") if isinstance(item.get("price"), dict) else {}
                name = str(name_obj.get("en") or name_obj.get("ru") or "").strip()
                if not name:
                    continue
                raw_group = str(item.get("group") or "Consultations").strip()
                group_label = group_map.get(raw_group, raw_group or "Consultations")
                services.append(
                    {
                        "slug": str(item.get("slug") or _slugify(name)),
                        "name": name,
                        "group": group_label,
                        "price": str(price_obj.get("en") or price_obj.get("ru") or "").strip(),
                        "desc": str(desc_obj.get("en") or desc_obj.get("ru") or "").strip(),
                        "featured": bool(int(item.get("featured") or 0) > 0),
                    }
                )
        except (OSError, ValueError, json.JSONDecodeError):
            pass
    if not services:
        services = copy.deepcopy(DEFAULT_SERVICES)

    faq: list[dict[str, Any]] = []
    en_path = I18N_DIR / "en.json"
    if en_path.exists():
        try:
            en_raw = json.loads(en_path.read_text(encoding="utf-8"))
            for idx, item in enumerate(en_raw.get("faq", []), start=1):
                if not isinstance(item, dict):
                    continue
                q = str(item.get("q") or "").strip()
                a = str(item.get("a") or "").strip()
                if q and a:
                    faq.append({"id": f"faq-{idx}", "q": q, "a": a})
        except (OSError, json.JSONDecodeError):
            pass
    if not faq:
        faq = copy.deepcopy(DEFAULT_FAQ)

    return {"hours": hours, "team": team, "services": services, "faq": faq, "contacts": contacts, "siteNote": site_note}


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


def parse_and_validate_price(raw_value: str) -> tuple[bool, str]:
    """Validate optional price label; blocks negative prices and markup."""
    val = str(raw_value or "").strip()
    if not val:
        return True, ""
    if len(val) > 60:
        return False, f"Price '{val[:20]}...' is too long (max 60 characters)."
    if "<" in val or ">" in val:
        return False, "Price cannot contain '<' or '>' characters."
    if val.startswith("-") or re.search(r"(?:^|[\s$€£₽])-\s*\d", val):
        return False, f"Blocked negative/invalid price '{val}'. Price cannot be negative."
    return True, val


def validate_services_list(services_raw: Any) -> tuple[list[dict[str, Any]], list[str]]:
    if not isinstance(services_raw, list):
        return [], ["Services must be a list."]
    cleaned: list[dict[str, Any]] = []
    errors: list[str] = []
    seen_slugs: set[str] = set()

    for idx, item in enumerate(services_raw, start=1):
        if not isinstance(item, dict):
            errors.append(f"Service {idx}: invalid format.")
            continue
        name = str(item.get("name") or "").strip()
        if not name:
            errors.append(f"Service {idx}: name cannot be empty.")
            continue
        group = str(item.get("group") or "").strip()
        if not group:
            errors.append(f"{name}: category/group cannot be empty.")
            continue
        ok_price, price_res = parse_and_validate_price(str(item.get("price") or ""))
        if not ok_price:
            errors.append(f"{name}: {price_res}")
            continue

        base_slug = _slugify(str(item.get("slug") or name))
        slug = base_slug
        n = 2
        while slug in seen_slugs:
            slug = f"{base_slug}-{n}"
            n += 1
        seen_slugs.add(slug)

        cleaned.append(
            {
                "slug": slug,
                "name": name,
                "group": group,
                "price": price_res,
                "desc": str(item.get("desc") or "").strip(),
                "featured": bool(item.get("featured", False)),
            }
        )
    return cleaned, errors


def validate_faq_list(faq_raw: Any) -> tuple[list[dict[str, Any]], list[str]]:
    if not isinstance(faq_raw, list):
        return [], ["FAQ items must be a list."]
    cleaned: list[dict[str, Any]] = []
    errors: list[str] = []
    seen_ids: set[str] = set()

    for idx, item in enumerate(faq_raw, start=1):
        if not isinstance(item, dict):
            errors.append(f"FAQ {idx}: invalid format.")
            continue
        q = str(item.get("q") or "").strip()
        a = str(item.get("a") or "").strip()
        if not q:
            errors.append(f"FAQ {idx}: question cannot be empty.")
            continue
        if not a:
            errors.append(f"FAQ {idx}: answer cannot be empty.")
            continue
        if len(q) > 250 or len(a) > 1500:
            errors.append(f"FAQ {idx}: question or answer exceeds allowed length.")
            continue
        if "<" in q or ">" in q or "<" in a or ">" in a:
            errors.append(f"FAQ {idx}: HTML tags ('<' or '>') are not allowed.")
            continue

        base_id = _slugify(str(item.get("id") or f"faq-{idx}"))
        fid = base_id
        n = 2
        while fid in seen_ids:
            fid = f"{base_id}-{n}"
            n += 1
        seen_ids.add(fid)
        cleaned.append({"id": fid, "q": q, "a": a})
    return cleaned, errors


EMAIL_RE = re.compile(r"^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$")
URL_RE = re.compile(r"^https?://[^\s<>]+$", re.I)


def validate_contacts_obj(contacts_raw: Any) -> tuple[dict[str, str], list[str]]:
    if not isinstance(contacts_raw, dict):
        return {}, ["Contacts must be an object."]
    errors: list[str] = []

    address = str(contacts_raw.get("address") or "").strip()
    phone = str(contacts_raw.get("phone") or "").strip()
    whatsapp_raw = str(contacts_raw.get("whatsapp") or "").strip()
    email = str(contacts_raw.get("email") or "").strip()
    instagram = str(contacts_raw.get("instagram") or "").lstrip("@").strip()
    map2gis = str(contacts_raw.get("map2gisUrl") or "").strip()
    google_maps = str(contacts_raw.get("googleMapsUrl") or "").strip()

    for label, val in (
        ("Address", address),
        ("Phone", phone),
        ("WhatsApp", whatsapp_raw),
        ("Email", email),
        ("Instagram", instagram),
        ("2GIS URL", map2gis),
        ("Google Maps URL", google_maps),
    ):
        if "<" in val or ">" in val:
            errors.append(f"{label}: HTML tags ('<' or '>') are not allowed.")

    if not address:
        errors.append("Address cannot be empty.")
    elif len(address) > 200:
        errors.append("Address is too long (max 200 characters).")

    if phone:
        if re.search(r"[a-zA-Z]", phone) or len(re.sub(r"\D", "", phone)) < 6:
            errors.append(f"Invalid phone '{phone}'. Include at least 6 digits and no letters.")

    whatsapp_digits = re.sub(r"\D", "", whatsapp_raw)
    if whatsapp_raw:
        if re.search(r"[a-zA-Z]", whatsapp_raw) or not (7 <= len(whatsapp_digits) <= 15):
            errors.append(f"Invalid WhatsApp number '{whatsapp_raw}'. Use 7 to 15 digits.")

    if email and not EMAIL_RE.match(email):
        errors.append(f"Invalid email address '{email}'.")

    if instagram and (len(instagram) > 60 or re.search(r"\s", instagram)):
        errors.append(f"Invalid Instagram handle '{instagram}'.")

    if map2gis and not URL_RE.match(map2gis):
        errors.append("2GIS map URL must start with http:// or https://.")

    if google_maps and not URL_RE.match(google_maps):
        errors.append("Google Maps URL must start with http:// or https://.")

    cleaned = {
        "address": address,
        "phone": phone,
        "whatsapp": whatsapp_digits if whatsapp_raw else "",
        "email": email,
        "instagram": instagram,
        "map2gisUrl": map2gis,
        "googleMapsUrl": google_maps,
    }
    return cleaned, errors


def _validate_all(
    hours_raw: Any,
    team_raw: Any,
    services_raw: Any,
    faq_raw: Any,
    contacts_raw: Any,
) -> tuple[dict[str, Any] | None, list[str]]:
    clean_hours, h_errs = validate_hours_list(hours_raw)
    if h_errs:
        return None, h_errs
    clean_team, t_errs = validate_team_list(team_raw)
    if t_errs:
        return None, t_errs
    clean_services, s_errs = validate_services_list(services_raw)
    if s_errs:
        return None, s_errs
    clean_faq, f_errs = validate_faq_list(faq_raw)
    if f_errs:
        return None, f_errs
    clean_contacts, c_errs = validate_contacts_obj(contacts_raw)
    if c_errs:
        return None, c_errs
    return {
        "hours": clean_hours,
        "team": clean_team,
        "services": clean_services,
        "faq": clean_faq,
        "contacts": clean_contacts,
    }, []


def _offline_propose(
    prompt: str,
    current_hours: list[dict[str, Any]],
    current_team: list[dict[str, Any]],
    current_services: list[dict[str, Any]],
    current_faq: list[dict[str, Any]],
    current_contacts: dict[str, Any],
) -> dict[str, Any]:
    """Deterministic local interpreter used when --offline is enabled."""
    text = prompt.strip()
    lower = text.lower()
    hours = copy.deepcopy(current_hours)
    team = copy.deepcopy(current_team)
    services = copy.deepcopy(current_services)
    faq = copy.deepcopy(current_faq)
    contacts = copy.deepcopy(current_contacts)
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

    # 3. Services & Prices commands
    # Update service price: e.g. "Set Pediatrics price to 1500 KGS" or "Change Gynecology price to -500"
    price_upd = re.search(r"(?:set|change|update)\s+(.+?)\s+price\s+to\s+(.+)$", text, flags=re.I)
    if price_upd:
        svc_query = price_upd.group(1).strip().lower()
        new_price = price_upd.group(2).strip()
        ok_price, price_msg = parse_and_validate_price(new_price)
        if not ok_price:
            return {"ok": False, "error": price_msg}
        for s in services:
            if svc_query in s["name"].lower() or svc_query == s["slug"].lower():
                s["price"] = price_msg
                changes.append(f"Updated {s['name']} price to '{price_msg or 'Price on request'}'.")
                break

    # Add service: e.g. "Add service Dermatology, Consultations, 1800 KGS"
    add_svc = re.match(r"^(?:please\s+)?add\s+service\s+(.+)$", text, flags=re.I)
    if add_svc and not changes:
        parts = [p.strip() for p in add_svc.group(1).split(",") if p.strip()]
        svc_name = parts[0] if parts else "New Service"
        svc_group = parts[1] if len(parts) > 1 else "Consultations"
        svc_price = parts[2] if len(parts) > 2 else ""
        ok_price, price_msg = parse_and_validate_price(svc_price)
        if not ok_price:
            return {"ok": False, "error": price_msg}
        services.append(
            {
                "slug": _slugify(svc_name),
                "name": svc_name,
                "group": svc_group,
                "price": price_msg,
                "desc": f"{svc_name} consultation and care at MercyMed.",
                "featured": False,
            }
        )
        changes.append(f"Added service '{svc_name}' ({svc_group}).")

    # Remove service: e.g. "Remove Pulmonology service" or "Delete service Ultrasound"
    rem_svc = re.match(r"^(?:please\s+)?(?:remove|delete)\s+(?:service\s+)?(.+?)(?:\s+service|\s+from\s+services)?$", text, flags=re.I)
    if rem_svc and not changes and ("service" in lower or any(rem_svc.group(1).strip().lower() in s["name"].lower() for s in services)):
        target = rem_svc.group(1).strip().lower()
        before_len = len(services)
        services = [s for s in services if target not in s["name"].lower() and target != s["slug"].lower()]
        if len(services) < before_len:
            changes.append(f"Removed service matching '{rem_svc.group(1).strip()}'.")

    # Feature/unfeature service: e.g. "Feature Ultrasound" / "Unfeature Pediatrics"
    feat_svc = re.match(r"^(feature|unfeature)\s+(?:service\s+)?(.+)$", text, flags=re.I)
    if feat_svc and not changes:
        flag = feat_svc.group(1).lower() == "feature"
        target = feat_svc.group(2).strip().lower()
        for s in services:
            if target in s["name"].lower() or target == s["slug"].lower():
                s["featured"] = flag
                changes.append(f"Set {s['name']} featured = {flag}.")
                break

    # 4. FAQ commands
    # Add FAQ: e.g. "Add FAQ: Do you offer walk-in blood tests? | Answer: Yes, after a doctor consultation."
    add_faq = re.match(r"^(?:please\s+)?add\s+faq[:\s]+(.+)$", text, flags=re.I)
    if add_faq and not changes:
        payload = add_faq.group(1).strip()
        if "|" in payload:
            parts = [p.strip() for p in payload.split("|", 1)]
            q_txt = re.sub(r"^(?:question|q)\s*:\s*", "", parts[0], flags=re.I).strip()
            a_txt = re.sub(r"^(?:answer|a)\s*:\s*", "", parts[1], flags=re.I).strip()
        elif "?" in payload:
            q_part, a_part = payload.split("?", 1)
            q_txt = q_part.strip() + "?"
            a_txt = re.sub(r"^[\s:\-\u2014]+", "", a_part).strip() or "Please contact reception on WhatsApp for details."
        else:
            q_txt = payload.rstrip("?") + "?"
            a_txt = "Please contact MercyMed reception on WhatsApp for full details."
        faq.append({"id": f"faq-{len(faq) + 1}", "q": q_txt, "a": a_txt})
        changes.append(f"Added FAQ: '{q_txt}'.")

    # Remove FAQ: e.g. "Remove FAQ 2" or "Delete FAQ about travel"
    rem_faq_num = re.match(r"^(?:please\s+)?(?:remove|delete)\s+faq\s+#?(\d+)$", lower)
    if rem_faq_num and not changes:
        idx = int(rem_faq_num.group(1)) - 1
        if 0 <= idx < len(faq):
            removed = faq.pop(idx)
            changes.append(f"Removed FAQ #{idx + 1}: '{removed['q']}'.")

    rem_faq_kw = re.match(r"^(?:please\s+)?(?:remove|delete)\s+faq\s+(?:about\s+)?(.+)$", text, flags=re.I)
    if rem_faq_kw and not changes:
        kw = rem_faq_kw.group(1).strip().lower()
        before_len = len(faq)
        faq = [f for f in faq if kw not in f["q"].lower() and kw not in f["a"].lower()]
        if len(faq) < before_len:
            changes.append(f"Removed FAQ matching '{rem_faq_kw.group(1).strip()}'.")

    # 5. Clinic Contacts & Address commands
    contact_cmd = re.search(
        r"(?:set|change|update)\s+(address|phone|whatsapp|email|instagram|2gis(?:\s+url|\s+link)?|google\s+maps(?:\s+url|\s+link)?)\s+to\s+(.+)$",
        text,
        flags=re.I,
    )
    if contact_cmd and not changes:
        field_key = contact_cmd.group(1).lower()
        val = contact_cmd.group(2).strip()
        if field_key == "address":
            contacts["address"] = val
            changes.append(f"Updated clinic address to '{val}'.")
        elif field_key == "phone":
            contacts["phone"] = val
            changes.append(f"Updated reception phone to '{val}'.")
        elif field_key == "whatsapp":
            contacts["whatsapp"] = val
            changes.append(f"Updated WhatsApp number to '{val}'.")
        elif field_key == "email":
            contacts["email"] = val
            changes.append(f"Updated clinic email to '{val}'.")
        elif field_key == "instagram":
            contacts["instagram"] = val.lstrip("@")
            changes.append(f"Updated Instagram handle to '@{contacts['instagram']}'.")
        elif field_key.startswith("2gis"):
            contacts["map2gisUrl"] = val
            changes.append("Updated 2GIS map link.")
        elif field_key.startswith("google"):
            contacts["googleMapsUrl"] = val
            changes.append("Updated Google Maps link.")

    # 6. Team Card commands
    # Add team member: e.g. "Add Dr. Amina Bekova, Cardiology" or "Add Dr. Amina Bekova - Pediatrics"
    add_team = re.match(r"^(?:please\s+)?add\s+(?:team\s+(?:member|card)\s+)?(.+)$", text, flags=re.I)
    if add_team and not changes and "hour" not in lower and "service" not in lower and "faq" not in lower:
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
                "'Set Saturday to 09:00 - 15:00', 'Set Pediatrics price to 1500 KGS', "
                "'Set email to care@mercymed.kg', "
                "'Add FAQ: Do you offer walk-in tests? | Yes, after consultation.', "
                "'Add Dr. Amina Bekova, Cardiology', or 'Remove Dr. Irina Pak'."
            ),
        }

    validated, errs = _validate_all(hours, team, services, faq, contacts)
    if errs or validated is None:
        return {"ok": False, "error": " ".join(errs)}

    return {
        "ok": True,
        "summary": " ".join(changes),
        "proposed": validated,
        "mode": "offline",
    }


AI_SYSTEM_INSTRUCTIONS = """You are the MercyMed Staff CMS assistant.
You ONLY edit five sections:
1) "hours": list of objects {"id": str, "day": str, "open": "HH:MM", "close": "HH:MM", "closed": bool}.
   Times MUST be valid 24-hour times from 00:00 to 23:59, and close must be after open.
   If the user asks for an impossible time like 27:00 or 25:00, do NOT invent a fake time; reject it.
2) "team": list of objects {"slug": str, "name": str, "role": str, "bio": str, "languages": [str], "photo": str, "bookable": bool}.
3) "services": list of objects {"slug": str, "name": str, "group": str, "price": str, "desc": str, "featured": bool}.
   Prices must never be negative (reject negative prices like -500).
4) "faq": list of objects {"id": str, "q": str, "a": str}.
   Questions and answers must be non-empty and contain no HTML tags ('<' or '>').
5) "contacts": object {"address": str, "phone": str, "whatsapp": str, "email": str, "instagram": str, "map2gisUrl": str, "googleMapsUrl": str}.
   Address must be non-empty; email must be valid if set; map URLs must start with http:// or https://.

Preserve all unedited items as-is.
Use the `propose_cms_edit` tool to validate and stage your proposed edits for staff preview.
If `propose_cms_edit` returns an error or the request is invalid, respond with JSON {"error": "..."}.
Otherwise respond with ONLY valid JSON (no markdown fences):
{
  "summary": "Short plain-English summary of proposed changes",
  "hours": [...],
  "team": [...],
  "services": [...],
  "faq": [...],
  "contacts": {...}
}
"""


async def _antigravity_propose(
    prompt: str,
    current_hours: list[dict[str, Any]],
    current_team: list[dict[str, Any]],
    current_services: list[dict[str, Any]],
    current_faq: list[dict[str, Any]],
    current_contacts: dict[str, Any],
) -> dict[str, Any]:
    """Use Google Antigravity SDK with a safe staging/validation Python tool to propose edits."""
    try:
        from google.antigravity import Agent, CapabilitiesConfig, LocalAgentConfig, types
        from google.antigravity.hooks import policy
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

    staged_proposal: dict[str, Any] = {}
    last_tool_error: list[str] = []

    def propose_cms_edit(
        summary: str,
        hours: list[dict[str, Any]] | None = None,
        team: list[dict[str, Any]] | None = None,
        services: list[dict[str, Any]] | None = None,
        faq: list[dict[str, Any]] | None = None,
        contacts: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Validate and stage proposed CMS edits in memory for staff preview (never writes to disk)."""
        validated, errs = _validate_all(
            hours if hours is not None else current_hours,
            team if team is not None else current_team,
            services if services is not None else current_services,
            faq if faq is not None else current_faq,
            contacts if contacts is not None else current_contacts,
        )
        if errs or validated is None:
            err_msg = " ".join(errs)
            last_tool_error[:] = [err_msg]
            return {"ok": False, "error": err_msg}
        staged_proposal["summary"] = str(summary or "AI proposed edits ready for preview.").strip()
        staged_proposal["proposed"] = validated
        return {"ok": True, "staged": True, "summary": staged_proposal["summary"]}

    user_message = json.dumps(
        {
            "instruction": prompt,
            "current_state": {
                "hours": current_hours,
                "team": current_team,
                "services": current_services,
                "faq": current_faq,
                "contacts": current_contacts,
            },
        },
        ensure_ascii=False,
    )

    config = LocalAgentConfig(
        system_instructions=AI_SYSTEM_INSTRUCTIONS,
        model=MODEL_NAME,
        capabilities=CapabilitiesConfig(
            enable_subagents=False,
            enabled_tools=[],
            agent_behavior=types.AgentBehavior.MINIMAL,
        ),
        tools=[propose_cms_edit],
        policies=[policy.allow("propose_cms_edit")],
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

    if "proposed" in staged_proposal:
        return {
            "ok": True,
            "summary": staged_proposal["summary"],
            "proposed": staged_proposal["proposed"],
            "mode": "antigravity",
            "tool": "propose_cms_edit",
        }

    if last_tool_error:
        return {"ok": False, "error": last_tool_error[0]}

    cleaned_json = raw_text.strip()
    if not cleaned_json:
        return {
            "ok": False,
            "error": (
                "AI provider returned an empty response (often caused by temporary HTTP 503 high demand). "
                "Please retry, set GEMINI_MODEL=gemini-4-hydrogen, or run with --offline."
            ),
        }

    if cleaned_json.startswith("```"):
        cleaned_json = re.sub(r"^```(?:json)?\s*", "", cleaned_json)
        cleaned_json = re.sub(r"\s*```$", "", cleaned_json)

    try:
        parsed = json.loads(cleaned_json)
    except json.JSONDecodeError:
        return {"ok": False, "error": "AI returned an unreadable response. Please rephrase your request."}

    if isinstance(parsed, dict) and parsed.get("error"):
        return {"ok": False, "error": str(parsed["error"])}

    validated, errs = _validate_all(
        parsed.get("hours", current_hours),
        parsed.get("team", current_team),
        parsed.get("services", current_services),
        parsed.get("faq", current_faq),
        parsed.get("contacts", current_contacts),
    )
    if errs or validated is None:
        return {"ok": False, "error": " ".join(errs)}

    return {
        "ok": True,
        "summary": str(parsed.get("summary") or "AI proposed edits ready for preview."),
        "proposed": validated,
        "mode": "antigravity",
    }


def _is_offline() -> bool:
    return OFFLINE_MODE


def _supabase_config() -> tuple[str, str] | None:
    """Return (SUPABASE_URL, SUPABASE_KEY) when online and configured; otherwise None."""
    if _is_offline():
        return None
    url = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    key = os.environ.get("SUPABASE_KEY", "").strip()
    if not url or not key:
        return None
    return url, key


def _supabase_headers(key: str, prefer: str | None = None) -> dict[str, str]:
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }
    if prefer:
        headers["Prefer"] = prefer
    return headers


def _merge_with_seed(raw: Any, seed: dict[str, Any]) -> dict[str, Any] | None:
    """Merge a stored JSON dict with seed defaults and validate all 5 CMS sections."""
    if not isinstance(raw, dict):
        return None
    validated, errs = _validate_all(
        raw.get("hours", seed["hours"]),
        raw.get("team", seed["team"]),
        raw.get("services", seed["services"]),
        raw.get("faq", seed["faq"]),
        raw.get("contacts", seed["contacts"]),
    )
    if errs or validated is None:
        return None
    validated["siteNote"] = str(raw.get("siteNote") if raw.get("siteNote") is not None else seed.get("siteNote", ""))
    return validated


def _extract_supabase_row(row: Any) -> tuple[dict[str, Any] | None, str]:
    if not isinstance(row, dict):
        return None, "data"
    for col in ("data", "state", "content", "payload"):
        val = row.get(col)
        if isinstance(val, str):
            try:
                val = json.loads(val)
            except json.JSONDecodeError:
                val = None
        if isinstance(val, dict):
            return val, col
    if "hours" in row and "team" in row:
        return row, "data"
    return None, "data"


def _load_from_local_file(seed: dict[str, Any]) -> dict[str, Any] | None:
    if not LOCAL_STATE_FILE.exists():
        return None
    try:
        raw = json.loads(LOCAL_STATE_FILE.read_text(encoding="utf-8"))
        return _merge_with_seed(raw, seed)
    except (OSError, json.JSONDecodeError) as exc:
        logging.warning("Failed to read %s: %s", LOCAL_STATE_FILE.name, exc)
        return None


def _save_to_local_file(state: dict[str, Any]) -> bool:
    try:
        LOCAL_STATE_FILE.write_text(json.dumps(state, indent=2, ensure_ascii=False), encoding="utf-8")
        return True
    except OSError as exc:
        logging.warning("Failed to write %s: %s", LOCAL_STATE_FILE.name, exc)
        return False


def _load_from_supabase(seed: dict[str, Any]) -> tuple[dict[str, Any] | None, str]:
    """Load state row id='mercymed' from Supabase table cms_state via PostgREST."""
    global _SUPABASE_COLUMN
    cfg = _supabase_config()
    if not cfg:
        return None, "disabled"
    url, key = cfg
    endpoint = f"{url}/rest/v1/{SUPABASE_TABLE}?id=eq.{SUPABASE_ROW_ID}&select=*"
    try:
        resp = requests.get(endpoint, headers=_supabase_headers(key), timeout=8)
        if resp.status_code >= 400:
            logging.warning("Supabase GET %s failed (%s): %s", SUPABASE_TABLE, resp.status_code, resp.text[:300])
            return None, "error"
        rows = resp.json()
        if not isinstance(rows, list) or not rows:
            return None, "empty"
        payload, col = _extract_supabase_row(rows[0])
        _SUPABASE_COLUMN = col
        merged = _merge_with_seed(payload, seed)
        if merged is None:
            logging.warning("Supabase row '%s' failed CMS validation; using fallback.", SUPABASE_ROW_ID)
            return None, "error"
        return merged, "ok"
    except Exception as exc:
        logging.warning("Supabase load failed (%s); falling back to local cms_data.json.", exc)
        return None, "error"


def _save_to_supabase(state: dict[str, Any]) -> bool:
    """Upsert state row id='mercymed' into Supabase table cms_state via PostgREST."""
    global _SUPABASE_COLUMN
    cfg = _supabase_config()
    if not cfg:
        return False
    url, key = cfg
    endpoint = f"{url}/rest/v1/{SUPABASE_TABLE}?on_conflict=id"
    headers = _supabase_headers(key, prefer="resolution=merge-duplicates,return=representation")
    cols_to_try = [_SUPABASE_COLUMN] + [c for c in ("data", "state", "content") if c != _SUPABASE_COLUMN]

    for col in cols_to_try:
        body = {"id": SUPABASE_ROW_ID, col: state}
        try:
            resp = requests.post(endpoint, headers=headers, json=body, timeout=8)
            if resp.status_code in (200, 201, 204):
                _SUPABASE_COLUMN = col
                return True
            # Retry alternate column name only if PostgREST reports missing column
            if resp.status_code == 400 and ("column" in resp.text.lower() or "pgrst204" in resp.text.lower()):
                continue
            logging.warning("Supabase upsert %s failed (%s): %s", SUPABASE_TABLE, resp.status_code, resp.text[:300])
            return False
        except Exception as exc:
            logging.warning("Supabase save failed (%s); falling back to local cms_data.json.", exc)
            return False
    return False


def _load_persisted_state() -> tuple[dict[str, Any], str]:
    """Load CMS state from Supabase cms_state (id='mercymed') or local cms_data.json fallback."""
    seed = _load_seed_data()
    if _supabase_config() is not None:
        sb_state, status = _load_from_supabase(seed)
        if status == "ok" and sb_state is not None:
            return sb_state, "supabase"
        if status == "empty":
            initial = _load_from_local_file(seed) or seed
            if _save_to_supabase(initial):
                return initial, "supabase"
        local_fallback = _load_from_local_file(seed)
        if local_fallback is not None:
            return local_fallback, "local"
        return seed, "local"

    local_state = _load_from_local_file(seed)
    if local_state is not None:
        return local_state, "local"
    return seed, "local"


def _save_persisted_state(state: dict[str, Any]) -> str:
    """Save CMS state to Supabase if configured and online, otherwise (or on failure) to cms_data.json."""
    if _supabase_config() is not None:
        if _save_to_supabase(state):
            return "supabase"
    _save_to_local_file(state)
    return "local"


OFFLINE_MODE = (
    os.environ.get("CMS_OFFLINE", "").lower() in ("1", "true", "yes")
    or "--offline" in sys.argv
    or "--ofline" in sys.argv
)
CMS_STATE, STORAGE_BACKEND = _load_persisted_state()

app = FastAPI(title="MercyMed Staff CMS")


class SavePayload(BaseModel):
    hours: list[dict[str, Any]]
    team: list[dict[str, Any]]
    services: Optional[list[dict[str, Any]]] = None
    faq: Optional[list[dict[str, Any]]] = None
    contacts: Optional[dict[str, Any]] = None


class AIProposePayload(BaseModel):
    prompt: str = Field(min_length=1, max_length=1000)
    hours: Optional[list[dict[str, Any]]] = None
    team: Optional[list[dict[str, Any]]] = None
    services: Optional[list[dict[str, Any]]] = None
    faq: Optional[list[dict[str, Any]]] = None
    contacts: Optional[dict[str, Any]] = None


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
    return {
        "ok": True,
        "offline": OFFLINE_MODE,
        "model": MODEL_NAME,
        "storage": STORAGE_BACKEND,
    }


@app.get("/api/content")
async def get_content():
    return {
        "hours": CMS_STATE["hours"],
        "team": CMS_STATE["team"],
        "services": CMS_STATE["services"],
        "faq": CMS_STATE["faq"],
        "contacts": CMS_STATE["contacts"],
        "siteNote": CMS_STATE.get("siteNote", ""),
        "offline": OFFLINE_MODE,
        "model": MODEL_NAME,
        "storage": STORAGE_BACKEND,
    }


@app.post("/api/save")
async def save_content(payload: SavePayload):
    global STORAGE_BACKEND
    services_input = payload.services if payload.services is not None else CMS_STATE["services"]
    faq_input = payload.faq if payload.faq is not None else CMS_STATE["faq"]
    contacts_input = payload.contacts if payload.contacts is not None else CMS_STATE["contacts"]
    validated, errs = _validate_all(payload.hours, payload.team, services_input, faq_input, contacts_input)
    if errs or validated is None:
        return JSONResponse(status_code=400, content={"ok": False, "error": " ".join(errs)})

    CMS_STATE["hours"] = validated["hours"]
    CMS_STATE["team"] = validated["team"]
    CMS_STATE["services"] = validated["services"]
    CMS_STATE["faq"] = validated["faq"]
    CMS_STATE["contacts"] = validated["contacts"]
    STORAGE_BACKEND = _save_persisted_state(CMS_STATE)
    return {"ok": True, "data": validated, "storage": STORAGE_BACKEND}


@app.post("/api/reset")
async def reset_content():
    global CMS_STATE, STORAGE_BACKEND
    CMS_STATE = _load_seed_data()
    STORAGE_BACKEND = _save_persisted_state(CMS_STATE)
    return {"ok": True, "data": CMS_STATE, "storage": STORAGE_BACKEND}


@app.post("/api/ai/propose")
async def ai_propose(payload: AIProposePayload):
    base_hours = payload.hours if payload.hours is not None else CMS_STATE["hours"]
    base_team = payload.team if payload.team is not None else CMS_STATE["team"]
    base_services = payload.services if payload.services is not None else CMS_STATE["services"]
    base_faq = payload.faq if payload.faq is not None else CMS_STATE["faq"]
    base_contacts = payload.contacts if payload.contacts is not None else CMS_STATE["contacts"]

    if OFFLINE_MODE:
        result = _offline_propose(payload.prompt, base_hours, base_team, base_services, base_faq, base_contacts)
    else:
        result = await _antigravity_propose(payload.prompt, base_hours, base_team, base_services, base_faq, base_contacts)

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
    CMS_STATE, STORAGE_BACKEND = _load_persisted_state()
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
