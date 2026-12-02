"""All records here are synthetic."""
from datetime import date

import pytest

from batchlight_api.matching import batch_level, verify
from batchlight_api.records import Record, rows_from_tables, spurious_rows

SOURCE = dict(authority="Synthetic", document_title="Synthetic", url=None, page=1, record_key="sn:1",
              alert_period="2026-10", published_on=None, sha256="0" * 64)
MANIFEST = [dict(kind=k, period="2026-10", retrieved_at="2026-12-01T10:00:00+05:30") for k in ("nsq", "spurious")]
TODAY = date(2026, 12, 3)


def record(reviewed=True):
    return Record(1, 1, "Example Paracetamol Tablets IP 500 mg", "SYN-24A-001", "12/2027",
                  "M/s. Madeup Remedies, Nowhere", "Dissolution", 1, SOURCE, reviewed)


def ask(batch="SYN-24A-001", product="Paracetamol 500", maker=None, records=None, manifest=MANIFEST):
    return verify(dict(product_name=product, batch=batch, manufacturer=maker),
                  [record()] if records is None else records, manifest, TODAY)


def test_batch_levels():
    assert batch_level("syn-24a-001", "SYN-24A-001") == "exact"
    assert batch_level("SYN24A001", "SYN-24A-001") == "normalized"
    assert batch_level("SYN-24A-OO1", "SYN-24A-001") == "candidate"
    assert batch_level("XYZ-99", "SYN-24A-001") is None


def test_reviewed_exact_match_is_confirmed():
    assert ask()["status"] == "confirmed_alert_match"


def test_unreviewed_record_is_never_confirmed():
    r = ask(records=[record(False)])
    assert r["status"] == "possible_alert_match" and "record_not_reviewed" in r["reason_codes"]


def test_similar_batch_is_never_confirmed():
    assert ask(batch="SYN-24A-002")["status"] == "possible_alert_match"


def test_different_product_or_maker_is_inconclusive():
    assert ask(product="Cetirizine")["status"] == "inconclusive"
    assert ask(maker="Other Biotech")["status"] == "inconclusive"


def test_no_match_only_when_current():
    assert ask(batch="ZZZ-1234")["status"] == "no_match_found_in_available_records"
    old = [dict(d, period="2025-06") for d in MANIFEST]
    assert ask(batch="ZZZ-1234", manifest=MANIFEST[:1])["status"] == "data_unavailable"
    assert ask(batch="ZZZ-1234", manifest=old)["status"] == "data_unavailable"
    assert ask(batch="ZZZ-1234", records=[], manifest=[])["status"] == "data_unavailable"


HEADER = ["S.No", "Product/Drug Name", "Batch No.", "Manufact\nuring Date", "Expiry Date", "Manufactured By",
          "NSQ Result", "Lab"]


def test_missing_rows_are_refused():
    row = lambda n: [f"{n}.", "p", "b", "m", "e", "by", "r", "lab"]
    assert len(rows_from_tables([(1, [[HEADER, row(1), row(2)]])])) == 2
    with pytest.raises(ValueError):
        rows_from_tables([(1, [[HEADER, row(1), row(3)]])])
    with pytest.raises(ValueError):
        rows_from_tables([(1, [[row(1)]])])


def test_spurious_rows_fold_split_names():
    head = ["S.No.", "Name of Drugs", "", "Batch No.", "Date of Manufacture", "Date of Expiry", "Manufactured By",
            "Reason", "Drawn By", "Reply", "Remarks"]
    first = ["1.", "", "", "SYN1", "m", "e", "Under Investigation", "why", "who", "reply", "purported"]
    more = ["", "Madeup", "Syrup", "", "", "", "", "", "", "", ""]
    second = ["2.", "Other", "SYN2", "m", "e", "Under Investigation", "why", "who", "reply", "purported"]
    rows = spurious_rows([(1, [[head, first, more]]), (2, [[second]])])
    assert [(r[1], r[2][1], r[2][2]) for r in rows] == [(1, "Madeup Syrup", "SYN1"), (2, "Other", "SYN2")]


def test_unknown_maker_does_not_conflict():
    rec = Record(1, 1, "Example Paracetamol", "SYN-24A-001", "", "Under Investigation", "x", 1, SOURCE, True,
                 "purported_spurious")
    r = ask(maker="Any Company", records=[rec])
    assert r["status"] == "confirmed_alert_match" and r["matches"][0]["action"] == "purported_spurious"
