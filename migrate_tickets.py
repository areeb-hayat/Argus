import json
import math
import random
import re
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path

import pandas as pd


# =========================
# CONFIG
# =========================
BASE_DIR = Path(__file__).parent

INPUT_XLSX = BASE_DIR / "C:/Users/Acer/Downloads/erp_service_request.xlsx"
OUTPUT_JSON = BASE_DIR / "argus_ticket_insert_payload.json"
OUTPUT_SUMMARY = BASE_DIR / "argus_ticket_migration_summary.json"
OUTPUT_LOG_CSV = BASE_DIR / "argus_ticket_migration_detailed_log.csv"

# Exact mapping from ARGUS_ISSUE_MAPPING
ISSUE_TYPE_MAP = {
    "New Developement": 1,
    "Form Error": 2,
    "Connectivity Issue": 3,
    "Inventory Management": 4,
    "Order Management": 5,
    "Application Setup": 6,
    "Website/Networking/Internet": 7,
    "General Inquiry": 8,
    "Maintaince Request": 9,
    "User Creation": 10,
}

# Deterministic tie-breaking
random.seed(42)


# =========================
# HELPERS
# =========================
def normalize_text(value):
    if pd.isna(value):
        return ""
    return str(value).strip()


def normalize_key(value):
    s = normalize_text(value).upper()
    s = re.sub(r"[^A-Z0-9]+", "", s)
    return s


def parse_date(value):
    if pd.isna(value) or value == "":
        return None

    if isinstance(value, pd.Timestamp):
        return value.to_pydatetime()

    if isinstance(value, datetime):
        return value

    if isinstance(value, (int, float)):
        try:
            if math.isnan(value):
                return None
        except Exception:
            pass
        try:
            return pd.to_datetime(value, unit="D", origin="1899-12-30").to_pydatetime()
        except Exception:
            pass

    text = str(value).strip()
    if not text:
        return None

    dt = pd.to_datetime(text, errors="coerce", dayfirst=False)
    if pd.isna(dt):
        dt = pd.to_datetime(text, errors="coerce", dayfirst=True)

    if pd.isna(dt):
        return None

    return dt.to_pydatetime()


def iso_dt(value):
    if value is None:
        return None
    return value.strftime("%Y-%m-%dT%H:%M:%S")


def add_working_days(start_dt, days):
    if start_dt is None:
        return None

    d = start_dt
    added = 0
    while added < days:
        d += timedelta(days=1)
        if d.weekday() < 5:
            added += 1
    return d


def first_non_blank(*values):
    for v in values:
        if v is None:
            continue
        if pd.isna(v):
            continue
        s = str(v).strip()
        if s != "":
            return s
    return None


def normalize_priority(row):
    raw = first_non_blank(
        row.get("PARIORITY_LEVEL"),
        row.get("USER_TASK_PARIORITY"),
        row.get("PRIORITY"),
        ""
    )
    s = normalize_text(raw).upper()

    if s in {"CRITICAL", "URGENT"}:
        return "CRITICAL"
    if s == "HIGH":
        return "HIGH"
    if s in {"MEDIUM", "MODERATE"}:
        return "MEDIUM"
    if s == "LOW":
        return "LOW"

    if "CRIT" in s or "URGENT" in s:
        return "CRITICAL"
    if "HIGH" in s:
        return "HIGH"
    if "MED" in s or "MOD" in s:
        return "MEDIUM"
    if "LOW" in s:
        return "LOW"

    return "MEDIUM"


def normalize_issue_type(value):
    s = normalize_text(value)

    aliases = {
        "NEW DEVELOPEMENT": "New Developement",
        "NEW DEVELOPMENT": "New Developement",
        "FORM ERROR": "Form Error",
        "CONNECTIVITY ISSUE": "Connectivity Issue",
        "INVENTORY MANAGEMENT": "Inventory Management",
        "ORDER MANAGEMENT": "Order Management",
        "APPLICATION SETUP": "Application Setup",
        "WEBSITE/NETWORKING/INTERNET": "Website/Networking/Internet",
        "GENERAL INQUIRY": "General Inquiry",
        "MAINTAINCE REQUEST": "Maintaince Request",
        "MAINTENANCE REQUEST": "Maintaince Request",
        "USER CREATION": "User Creation",
    }

    return aliases.get(s.upper(), s)


def map_status(task_status, completion_date, created_on):
    """
    Rules:
    1) If completion date is not blank => RESOLVED
    2) Else if creation date is in 2026 => PENDING
    3) Else use source status mapping
    """
    if parse_date(completion_date) is not None:
        return "RESOLVED", "completion_date_not_blank"

    created_dt = parse_date(created_on)
    if created_dt and created_dt.year == 2026:
        return "PENDING", "created_in_2026_and_no_completion_date"

    s = normalize_text(task_status).upper()

    pending_exact = {
        "PENDING",
        "SENT TO ERP",
        "ADD ATTACHMENTS",
        "ADD ATTACHMENT",
    }

    resolved_exact = {
        "COMPLETED",
        "COMPLETE",
        "RESOLVED",
        "CLOSED",
        "DONE",
        "SOLVED",
    }

    if s in pending_exact:
        return "PENDING", "mapped_from_task_status_exact"

    if s in resolved_exact:
        return "RESOLVED", "mapped_from_task_status_exact"

    if any(x in s for x in ["PENDING", "SENT TO ERP", "ADD ATTACHMENT"]):
        return "PENDING", "mapped_from_task_status_fuzzy"

    if any(x in s for x in ["COMPLETE", "RESOLV", "CLOSE", "DONE", "SOLV"]):
        return "RESOLVED", "mapped_from_task_status_fuzzy"

    return "PENDING", "default_pending_fallback"


ASSIGNEE_ALIASES = {
    "UZAIR": "UZAIR.ERP",
    "UZAIRERP": "UZAIR.ERP",
    "UZAIRFARUKH": "UZAIR.ERP",

    "MARSAD": "MARSAD.ERP",
    "MARSADERP": "MARSAD.ERP",
    "KHAWAJAMARSADMEHMOOD": "MARSAD.ERP",
    "MARSADMEHMOOD": "MARSAD.ERP",

    "KHALOOD": "KHALOOD",
    "HAFIZAKHALLOD": "KHALOOD",
    "KHALLOD": "KHALOOD",

    "AREEB": "AREEB.ERP",
    "AREEBERP": "AREEB.ERP",
    "AREEBHAYAT": "AREEB.ERP",

    "SAQLAIN": "SAQLAIN.ERP",
    "SAQLAINERP": "SAQLAIN.ERP",
    "MUHAMMADSAQLAIN": "SAQLAIN.ERP",

    "TOUHEED": "TOUHEED.ERP",
    "TOUHEEDERP": "TOUHEED.ERP",
    "TOUHEEDAHMAD": "TOUHEED.ERP",

    "MUHAMMADQASIM": "Muhammad Qasim",
    "QASIM": "Muhammad Qasim",

    "WAQASIT": "WAQAS.IT",
    "WAQAS": "WAQAS.IT",
    "MUHAMMADWAQAS": "WAQAS.IT",
}

IGNORE_ASSIGNEE_KEYS = {
    "TAHA",
    "TAHAREHMAN",
    "AHMAD",
    "AHMADERP",
    "MUHAMMADAHMAD",
}

FUNCTIONAL_BUCKET_IT = ["Muhammad Qasim", "WAQAS.IT"]
FUNCTIONAL_BUCKET_OTHER = ["SAQLAIN.ERP", "TOUHEED.ERP"]


def resolve_direct_assignee(raw_assignee):
    """
    Returns:
      username if mapped
      '__IGNORE__' if Taha/Ahmad rule applies
      None if not mapped
    """
    raw = normalize_text(raw_assignee)
    if raw == "":
        return None

    key = normalize_key(raw)

    if key in IGNORE_ASSIGNEE_KEYS:
        return "__IGNORE__"

    if key in ASSIGNEE_ALIASES:
        return ASSIGNEE_ALIASES[key]

    tokens = re.findall(r"[A-Z]+", raw.upper())
    for token in tokens:
        k = normalize_key(token)
        if k in IGNORE_ASSIGNEE_KEYS:
            return "__IGNORE__"
        if k in ASSIGNEE_ALIASES:
            return ASSIGNEE_ALIASES[k]

    return None


def pick_bucket_assignee(candidate_users, open_counts):
    min_count = min(open_counts[u] for u in candidate_users)
    lowest = [u for u in candidate_users if open_counts[u] == min_count]
    random.shuffle(lowest)
    chosen = lowest[0]
    open_counts[chosen] += 1
    return chosen


def derive_title(row, issue_type_name):
    app = normalize_text(row.get("APPLICATION_NAME"))
    desc = normalize_text(row.get("DESCRIPTION"))

    if issue_type_name and app:
        return f"{issue_type_name} - {app}"[:255]
    if issue_type_name:
        return issue_type_name[:255]
    if app:
        return app[:255]
    return (desc[:255] if desc else "Migrated Ticket")


def derive_resolution(row, final_status):
    if final_status != "RESOLVED":
        return None

    return first_non_blank(
        row.get("DEVELOPER_REMARKS"),
        row.get("FUNCTIONAL_REMARKS"),
        row.get("TASK_STATUS"),
    )


def compute_sla_deadline(row):
    requested = parse_date(row.get("REQUESTED_COMPLETION_DATE"))
    if requested:
        return requested

    created = parse_date(row.get("CREATED_ON"))
    if created:
        return add_working_days(created, 3)

    return None


# =========================
# LOAD EXCEL
# =========================
df = pd.read_excel(INPUT_XLSX, sheet_name=0)
df.columns = [str(c).strip() for c in df.columns]

required_cols = [
    "REQUEST_ID",
    "TYPE",
    "PARIORITY_LEVEL",
    "DESCRIPTION",
    "TASK_STATUS",
    "CREATED_BY",
    "CREATED_ON",
    "UPDATED_BY",
    "UPDATED_ON",
    "DEVELOPER",
    "DEVELOPER_REMARKS",
    "COMPLETION_DATE",
    "APPLICATION_NAME",
    "REQUESTED_COMPLETION_DATE",
    "DEPARTMENT",
    "TICKET_NO",
    "FUNCTIONAL_REMARKS",
]

missing = [c for c in required_cols if c not in df.columns]
if missing:
    raise ValueError(f"Missing expected columns: {missing}")


# =========================
# STATE
# =========================
open_assignment_counts = Counter({
    "Muhammad Qasim": 0,
    "WAQAS.IT": 0,
    "SAQLAIN.ERP": 0,
    "TOUHEED.ERP": 0,
})

payload = []
detail_logs = []

summary = {
    "source_rows": int(len(df)),
    "included_rows": 0,
    "excluded_rows": 0,
    "excluded_by_reason": Counter(),
    "status_counts": Counter(),
    "assignment_counts": Counter(),
    "assignment_method_counts": Counter(),
    "issue_type_counts": Counter(),
}


# =========================
# PROCESS
# =========================
for idx, row in df.iterrows():
    src = row.to_dict()

    request_id = src.get("REQUEST_ID")
    ticket_no = normalize_text(src.get("TICKET_NO"))
    issue_type_name = normalize_issue_type(src.get("TYPE"))
    application_name = normalize_text(src.get("APPLICATION_NAME"))

    created_on = parse_date(src.get("CREATED_ON"))
    updated_on = parse_date(src.get("UPDATED_ON")) or created_on
    completion_date = parse_date(src.get("COMPLETION_DATE"))
    developer_raw = src.get("DEVELOPER")

    final_status, status_reason = map_status(
        src.get("TASK_STATUS"),
        src.get("COMPLETION_DATE"),
        src.get("CREATED_ON")
    )

    created_year = created_on.year if created_on else None

    direct_assignee = resolve_direct_assignee(developer_raw)
    assignee = None
    assignment_method = None
    exclusion_reason = None

    # Rule 1: ignore tickets of Taha and Ahmad completely
    if direct_assignee == "__IGNORE__":
        exclusion_reason = "ignored_assignee_taha_or_ahmad"

    # Rule 2: if directly matched, assign to matching employee
    elif direct_assignee:
        assignee = direct_assignee
        assignment_method = "direct_employee_match"

    # Rule 3: if no assignee and created in 2026, bucket using PL/SQL logic
    else:
        if created_year == 2026:
            bucket_is_it = (
                issue_type_name == "Website/Networking/Internet"
                or application_name.upper() == "IT SUPPORT"
                or application_name.upper() == "IT SUPPORT & NETWORK"
            )
            candidate_pool = FUNCTIONAL_BUCKET_IT if bucket_is_it else FUNCTIONAL_BUCKET_OTHER
            assignee = pick_bucket_assignee(candidate_pool, open_assignment_counts)
            assignment_method = "bucketed_2026_unassigned"
        else:
            exclusion_reason = "no_assignable_employee_and_not_bucket_eligible"

    # Rule 4: do not include any unassigned ticket in JSON
    if assignee is None:
        summary["excluded_rows"] += 1
        summary["excluded_by_reason"][exclusion_reason or "unassigned_excluded"] += 1

        detail_logs.append({
            "row_number": idx + 2,
            "request_id": request_id,
            "ticket_no": ticket_no,
            "developer_raw": normalize_text(developer_raw),
            "created_on": iso_dt(created_on),
            "completion_date": iso_dt(completion_date),
            "issue_type_name": issue_type_name,
            "application_name": application_name,
            "final_status": final_status,
            "status_reason": status_reason,
            "included_in_json": "N",
            "exclusion_reason": exclusion_reason or "unassigned_excluded",
            "final_assignee": None,
            "assignment_method": None,
        })
        continue

    # Rule 5: issue_type_id must not be null
    issue_type_id = ISSUE_TYPE_MAP.get(issue_type_name)
    if issue_type_id is None:
        summary["excluded_rows"] += 1
        summary["excluded_by_reason"][f"unknown_issue_type:{issue_type_name}"] += 1

        detail_logs.append({
            "row_number": idx + 2,
            "request_id": request_id,
            "ticket_no": ticket_no,
            "developer_raw": normalize_text(developer_raw),
            "created_on": iso_dt(created_on),
            "completion_date": iso_dt(completion_date),
            "issue_type_name": issue_type_name,
            "application_name": application_name,
            "final_status": final_status,
            "status_reason": status_reason,
            "included_in_json": "N",
            "exclusion_reason": f"unknown_issue_type:{issue_type_name}",
            "final_assignee": assignee,
            "assignment_method": assignment_method,
        })
        continue

    # Track open load for direct assignments too, similar to PL/SQL logic
    if final_status in {"PENDING", "IN_PROGRESS", "BLOCKED"} and assignment_method == "direct_employee_match":
        if assignee in open_assignment_counts:
            open_assignment_counts[assignee] += 1

    priority = normalize_priority(src)
    sla_deadline = compute_sla_deadline(src)
    if sla_deadline is None:
        summary["excluded_rows"] += 1
        summary["excluded_by_reason"]["missing_sla_deadline"] += 1

        detail_logs.append({
            "row_number": idx + 2,
            "request_id": request_id,
            "ticket_no": ticket_no,
            "developer_raw": normalize_text(developer_raw),
            "created_on": iso_dt(created_on),
            "completion_date": iso_dt(completion_date),
            "issue_type_name": issue_type_name,
            "application_name": application_name,
            "final_status": final_status,
            "status_reason": status_reason,
            "included_in_json": "N",
            "exclusion_reason": "missing_sla_deadline",
            "final_assignee": assignee,
            "assignment_method": assignment_method,
        })
        continue

    description = normalize_text(src.get("DESCRIPTION"))
    resolution_description = derive_resolution(src, final_status)

    created_by = normalize_text(src.get("CREATED_BY"))[:100] if normalize_text(src.get("CREATED_BY")) else "MIGRATION"
    updated_by = normalize_text(src.get("UPDATED_BY"))[:100] if normalize_text(src.get("UPDATED_BY")) else None
    department = normalize_text(src.get("DEPARTMENT"))[:100] if normalize_text(src.get("DEPARTMENT")) else None
    application_name_value = application_name[:100] if application_name else None

    payload_row = {
        "ticket_no": ticket_no if ticket_no else f"MIG-{request_id}",
        "issue_type_id": issue_type_id,
        "issue_type_name": issue_type_name,
        "title": derive_title(src, issue_type_name),
        "description": description[:2000] if description else "",
        "priority": priority,
        "priority_reason": None,
        "status": final_status,
        "pre_block_status": None,
        "current_assignee": assignee,
        "created_by": created_by,
        "sla_deadline": iso_dt(sla_deadline),
        "sla_breached": "N",
        "delay_justification": None,
        "revised_completion_date": None,
        "blocked_by": None,
        "blocked_reason": None,
        "resolution_description": resolution_description[:2000] if resolution_description else None,
        "department": department,
        "application_name": application_name_value,
        "created_on": iso_dt(created_on),
        "updated_on": iso_dt(updated_on),
        "updated_by": updated_by,
        "delay_approved": "N",

        # Trace fields
        "source_request_id": request_id,
        "source_developer": normalize_text(developer_raw),
        "source_task_status": normalize_text(src.get("TASK_STATUS")),
        "source_completion_date": iso_dt(completion_date),
        "assignment_method": assignment_method,
        "status_reason": status_reason,
    }

    payload.append(payload_row)

    summary["included_rows"] += 1
    summary["status_counts"][final_status] += 1
    summary["assignment_counts"][assignee] += 1
    summary["assignment_method_counts"][assignment_method] += 1
    summary["issue_type_counts"][issue_type_name] += 1

    detail_logs.append({
        "row_number": idx + 2,
        "request_id": request_id,
        "ticket_no": payload_row["ticket_no"],
        "developer_raw": normalize_text(developer_raw),
        "created_on": iso_dt(created_on),
        "completion_date": iso_dt(completion_date),
        "issue_type_name": issue_type_name,
        "application_name": application_name,
        "final_status": final_status,
        "status_reason": status_reason,
        "included_in_json": "Y",
        "exclusion_reason": None,
        "final_assignee": assignee,
        "assignment_method": assignment_method,
        "issue_type_id": issue_type_id,
    })


# =========================
# FINALIZE SUMMARY
# =========================
summary["status_counts"] = dict(summary["status_counts"])
summary["assignment_counts"] = dict(summary["assignment_counts"])
summary["assignment_method_counts"] = dict(summary["assignment_method_counts"])
summary["issue_type_counts"] = dict(summary["issue_type_counts"])
summary["excluded_by_reason"] = dict(summary["excluded_by_reason"])


# =========================
# WRITE FILES
# =========================
with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
    json.dump(payload, f, ensure_ascii=False, indent=2)

with open(OUTPUT_SUMMARY, "w", encoding="utf-8") as f:
    json.dump(summary, f, ensure_ascii=False, indent=2)

pd.DataFrame(detail_logs).to_csv(OUTPUT_LOG_CSV, index=False, encoding="utf-8-sig")


# =========================
# CONSOLE OUTPUT
# =========================
print("Done.")
print(f"Input file: {INPUT_XLSX}")
print(f"JSON rows written: {len(payload)}")
print(f"JSON file: {OUTPUT_JSON}")
print(f"Summary file: {OUTPUT_SUMMARY}")
print(f"Log file: {OUTPUT_LOG_CSV}")

print("\nAssignment counts:")
for k, v in sorted(summary["assignment_counts"].items(), key=lambda x: (-x[1], x[0])):
    print(f"  {k}: {v}")

print("\nStatus counts:")
for k, v in sorted(summary["status_counts"].items(), key=lambda x: (-x[1], x[0])):
    print(f"  {k}: {v}")

print("\nExcluded counts:")
for k, v in sorted(summary["excluded_by_reason"].items(), key=lambda x: (-x[1], x[0])):
    print(f"  {k}: {v}")