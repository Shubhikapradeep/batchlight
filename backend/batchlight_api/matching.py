"""Matching and freshness rules. Fails towards 'not sure', never towards 'all clear'."""
import re
import uuid
from datetime import date, datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))
LIMITS = ("Student project. Checks only the alert files loaded on this computer. "
          "Not affiliated with CDSCO and not medical advice.")
GENERIC = {"tablet", "tablets", "capsule", "capsules", "injection", "syrup", "ip", "bp", "usp", "mg", "ml", "oral",
           "suspension", "solution", "and", "for", "the", "ltd", "pvt", "limited", "private", "pharma",
           "pharmaceutical", "pharmaceuticals", "laboratories", "labs", "healthcare", "m", "s"}
CONFUSABLE = str.maketrans("OILSBZ", "011582")


def squash(batch):
    return re.sub(r"[^A-Z0-9]", "", batch.upper())


def batch_level(query, record):
    q, r = squash(query), squash(record)
    if not q or not r:
        return None
    if query.strip().upper() == record.strip().upper():
        return "exact"
    if q == r:
        return "normalized"
    if len(q) >= 5 and len(q) == len(r) and (q.translate(CONFUSABLE) == r.translate(CONFUSABLE)
                                             or sum(a != b for a, b in zip(q, r)) == 1):
        return "candidate"
    return None


def words(text):
    return {w for w in re.findall(r"[a-z0-9]+", text.lower()) if w not in GENERIC and not w.isdigit() and len(w) > 2}


def compare_text(query, record):
    if not query or not query.strip():
        return "missing_query"
    if not record or record.strip().lower() == "under investigation":
        return "missing_record"
    q, r = words(query), words(record)
    if not q or not r:
        return "unparseable"
    return "agree" if len(q & r) / len(q) >= 0.5 else "conflict"


def month(d):
    return f"{d.year:04d}-{d.month:02d}"


def months_back(day, n):
    index = day.year * 12 + day.month - 1 - n
    return date(index // 12, index % 12 + 1, 1)


def freshness(manifest, today=None):
    now = datetime.now(IST)
    today = today or now.date()
    # Assumption: a month's alert should be available by the 20th of the following month.
    expected = month(months_back(today, 1 if today.day >= 20 else 2))
    periods = sorted({d["period"] for d in manifest})
    latest = {}
    for d in manifest:
        kind = d.get("kind", "nsq")
        latest[kind] = max(latest.get(kind, d["period"]), d["period"])
    # Only as fresh as the older of the two kinds of list.
    newest = min(latest.values()) if latest else None
    checked = max((d["retrieved_at"] for d in manifest), default=None)
    if newest is None:
        state = "check_failed"
    elif newest < expected or set(latest) != {"nsq", "spurious"}:
        state = "overdue"
    else:
        state = "current"
    # State-laboratory lists are separate files and are not loaded, so coverage is never 'complete'.
    return dict(as_of=now.isoformat(timespec="seconds"), state=state, last_successful_check=checked,
                expected_period=expected, newest_period=newest, next_period_due_by=None,
                coverage={p: "unknown" for p in periods})


def verify(request, records, manifest, today=None):
    fresh = freshness(manifest, today)
    matches, discarded = [], 0
    for rec in records:
        level = batch_level(request["batch"], rec.batch)
        if not level:
            continue
        product = compare_text(request["product_name"], rec.product)
        maker = compare_text(request.get("manufacturer"), rec.manufacturer)
        if level == "candidate" and product != "agree":
            discarded += 1
            continue
        if product == "conflict" or maker == "conflict":
            assessment = "conflicting"
        elif level != "candidate" and product == "agree" and rec.reviewed:
            assessment = "confirmed"
        else:
            assessment = "possible"
        matches.append(dict(
            alert_id=rec.alert_id, assessment=assessment,
            comparison=dict(batch=dict(outcome="agree", level=level, query=request["batch"], record=rec.batch),
                            product=dict(outcome=product), manufacturer=dict(outcome=maker)),
            record_review="verified" if rec.reviewed else "unreviewed", action=rec.action, action_text=rec.result,
            batch_as_published=rec.batch, product_as_published=rec.product,
            manufacturer_as_published=rec.manufacturer, source=rec.source))
    kinds = {m["assessment"] for m in matches}
    reasons = []
    if "confirmed" in kinds:
        status = "confirmed_alert_match"
    elif "possible" in kinds:
        status = "possible_alert_match"
        possible = [m for m in matches if m["assessment"] == "possible"]
        if any(m["record_review"] == "unreviewed" for m in possible):
            reasons.append("record_not_reviewed")
        if any(m["comparison"]["batch"]["level"] == "candidate" for m in possible):
            reasons.append("batch_candidate_only")
    elif matches:
        status, reasons = "inconclusive", ["conflicting_evidence"]
    elif fresh["state"] != "current":
        status = "data_unavailable"
    elif discarded:
        status = "inconclusive"
    else:
        status = "no_match_found_in_available_records"
    return dict(request_id=str(uuid.uuid4()), status=status, reason_codes=reasons, statement=LIMITS,
                matches=matches, discarded_candidates=discarded, ambiguities=[], data_freshness=fresh, limits=LIMITS)
