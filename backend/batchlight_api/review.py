"""Mark rows as checked by you against the PDF. Usage: python -m batchlight_api.review BATCH"""
import json
import sys

from .main import DATA
from .matching import squash
from .records import load


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    records, _ = load(DATA)
    found = [r for r in records if squash(r.batch) == squash(sys.argv[1])]
    if not found:
        raise SystemExit("No loaded row has that batch number.")
    path = DATA / "reviewed.json"
    done = json.loads(path.read_text()) if path.exists() else {}
    for r in found:
        print(f"\n{r.source['document_title']}, page {r.page}, row {r.serial}")
        for label, value in (("Product", r.product), ("Batch", r.batch), ("Expiry", r.expiry),
                             ("Manufacturer", r.manufacturer), ("Result", r.result)):
            print(f"  {label}: {value}")
        if input("Does every field match the PDF? type yes: ").strip().lower() == "yes":
            rows = done.setdefault(r.source["sha256"], [])
            if r.serial not in rows:
                rows.append(r.serial)
    path.write_text(json.dumps(done, indent=2))


if __name__ == "__main__":
    main()
