"""Reads alert PDFs that you downloaded into backend/data/ into records. Local use only."""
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
        with pdfplumber.open(path) as pdf:
            rows = rows_from_tables([(n, p.extract_tables()) for n, p in enumerate(pdf.pages, 1)])
        checked = set(reviewed.get(digest, []))
        for page, serial, c in rows:
            source = dict(authority="CDSCO", document_title=doc["title"], url=doc.get("url"), page=page,
                          record_key=f"sn:{serial}", alert_period=doc["period"],
                          published_on=doc.get("published_on"), sha256=digest)
            records.append(Record(len(records) + 1, serial, c[1], c[2], c[4], c[5], c[6], page, source, serial in checked))
    return records, manifest
