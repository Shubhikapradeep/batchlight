"""Reads alert PDFs that you downloaded into backend/data/ into records. Local use only."""
import calendar
import hashlib
import json
from dataclasses import dataclass
from pathlib import Path

import pdfplumber

EXPECTED_HEADER = ("sno", "product", "batch", "manufacturingdate", "expirydate", "manufacturedby", "nsqresult")


@dataclass(frozen=True)
class Record:
    alert_id: int
    serial: int
    product: str
    batch: str
    expiry: str
    manufacturer: str
    result: str
    page: int
    source: dict
    reviewed: bool = False
    action: str = "nsq"


def _clean(cell):
    return " ".join((cell or "").split())


def _squash(cell):
    return "".join(ch for ch in (cell or "").lower() if ch.isalnum())


def rows_from_tables(pages):
    """pages: [(page_number, [table, ...])]. Returns numbered 8-column rows and checks nothing is skipped."""
    rows, header_seen = [], False
    for page, tables in pages:
        for table in tables:
            for row in table:
                if len(row) != 8:
                    continue
                if all(_squash(c).startswith(h) for c, h in zip(row, EXPECTED_HEADER)):
                    header_seen = True
                    continue
                serial = _clean(row[0]).rstrip(".")
                if serial.isdigit():
                    rows.append((page, int(serial), [_clean(c) for c in row]))
                elif not _clean(row[0]) and rows and any(_clean(c) for c in row):
                    # a row that continues over a page break
                    last = rows[-1][2]
                    rows[-1] = (rows[-1][0], rows[-1][1], [f"{a} {_clean(b)}".strip() for a, b in zip(last, row)])
    if not header_seen:
        raise ValueError("table header not recognised; refusing to guess the columns")
    if [r[1] for r in rows] != list(range(1, len(rows) + 1)):
        raise ValueError("serial numbers are not continuous; some rows may be missing")
    return rows


SPURIOUS_COLUMNS = 10  # serial, name, batch, made, expiry, manufacturer, reason, drawn by, firm reply, remarks


def spurious_rows(pages):
    """The spurious list splits names over extra columns and rows; fold them back into ten columns."""
    rows, groups = [], None
    for page, tables in pages:
        for table in tables:
            if table and _squash(table[0][0]) == "sno":
                starts = [i for i, c in enumerate(table[0]) if _clean(c)]
                if len(starts) != SPURIOUS_COLUMNS or not _squash(table[0][starts[2]]).startswith("batch"):
                    raise ValueError("spurious list header not recognised; refusing to guess the columns")
                groups = list(zip(starts, starts[1:] + [len(table[0])]))
                width, body = len(table[0]), table[1:]
            elif table and groups and len(table[0]) == SPURIOUS_COLUMNS:
                width, body = SPURIOUS_COLUMNS, table
            else:
                continue
            layout = groups if width != SPURIOUS_COLUMNS else [(i, i + 1) for i in range(SPURIOUS_COLUMNS)]
            for row in body:
                cells = [" ".join(filter(None, (_clean(c) for c in row[a:b]))) for a, b in layout]
                serial = cells[0].rstrip(".")
                if serial.isdigit():
                    rows.append((page, int(serial), cells))
                elif not serial and rows and any(cells):
                    p, n, last = rows[-1]
                    rows[-1] = (p, n, [f"{x} {y}".strip() for x, y in zip(last, cells)])
    if not rows or [r[1] for r in rows] != list(range(1, len(rows) + 1)):
        raise ValueError("serial numbers are missing or not continuous")
    if any(not r[2][1] or not r[2][2] for r in rows):
        raise ValueError("a row has no product name or batch number")
    return rows


def web_rows(raw: bytes, kind: str, period: str):
    """One month of the table behind CDSCO's NSQ Alerts page, saved as JSON."""
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        text = raw.decode("cp1252", "replace")
    table = json.loads(text, strict=False)
    rows = table["aaData"]
    if len(rows) != int(table["iTotalRecords"]):
        raise ValueError("saved table is incomplete")
    month = f"{calendar.month_abbr[int(period[5:])]}-{period[:4]}".upper()
    out = []
    for n, r in enumerate(rows, 1):
        if _clean(r.get("dt_reporting_month_year")).upper() != month:
            raise ValueError(f"row {n} is not from {month}")
        name = _clean(r.get("product_name_from_dtl" if kind == "spurious" else "str_product_name"))
        brand = _clean(r.get("str_brand_name"))
        if brand.upper() not in ("", "NA", "N/A", "NIL"):
            name = f"{name} ({brand})".strip()
        action, result = "nsq", _clean(r.get("str_nsq_result"))
        if kind == "spurious":
            remarks = _clean(r.get("str_nsq_remarks"))
            action = "purported_spurious" if "purported" in remarks.lower() else "spurious"
            result = " Remarks: ".join(filter(None, (result, remarks)))
        out.append((n, name, _clean(r.get("str_batch_no")), _clean(r.get("dt_expiry_date")),
                    _clean(r.get("str_manufactured_by")), result, action,
                    _clean(r.get("str_reporting_source"))))
    return out


def pdf_rows(path: Path, kind: str):
    with pdfplumber.open(path) as pdf:
        pages = [(n, p.extract_tables()) for n, p in enumerate(pdf.pages, 1)]
    if kind == "nsq":
        return [(serial, c[1], c[2], c[4], c[5], c[6], "nsq", "", page) for page, serial, c in rows_from_tables(pages)]
    out = []
    for page, serial, c in spurious_rows(pages):
        action = "purported_spurious" if "purported" in c[9].lower() else "spurious"
        out.append((serial, c[1], c[2], c[4], c[5], f"{c[6]}. Remarks: {c[9]}", action, "", page))
    return out


def load(data_dir: Path):
    """data_dir/manifest.json lists the PDFs; data_dir/reviewed.json lists rows a person has checked."""
    manifest_path = data_dir / "manifest.json"
    if not manifest_path.exists():
        return [], []
    manifest = json.loads(manifest_path.read_text())
    reviewed_path = data_dir / "reviewed.json"
    reviewed = json.loads(reviewed_path.read_text()) if reviewed_path.exists() else {}
    records = []
    for doc in manifest:
        path = data_dir / doc["file"]
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        kind = doc.get("kind", "nsq")
        if kind not in ("nsq", "spurious"):
            raise ValueError(f"unknown list kind: {kind}")
        if doc.get("format") == "cdsco_web":
            rows = [(*row, None) for row in web_rows(path.read_bytes(), kind, doc["period"])]
        else:
            rows = pdf_rows(path, kind)
        checked = set(reviewed.get(digest, []))
        for serial, product, batch, expiry, maker, result, action, reporter, page in rows:
            title = f"{doc['title']} ({reporter})" if reporter else doc["title"]
            source = dict(authority="CDSCO", document_title=title, url=doc.get("url"), page=page,
                          record_key=f"{kind}:sn:{serial}", alert_period=doc["period"],
                          published_on=doc.get("published_on"), sha256=digest)
            records.append(Record(len(records) + 1, serial, product, batch, expiry, maker, result, page, source,
                                  serial in checked, action))
    return records, manifest
