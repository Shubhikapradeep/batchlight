// Synthetic fixtures must stay out of the live page. Belt and braces with
// the lint rule in eslint.config.mjs.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe("fixture boundary", () => {
  it("only the preview route and tests import synthetic fixtures", () => {
    const offenders = walk(SRC)
      .filter((p) => /\.(ts|tsx)$/.test(p) && !/\.test\.tsx?$/.test(p))
      .map((p) => relative(SRC, p))
      .filter((p) => !p.startsWith("fixtures/") && !p.startsWith("app/preview/"))
      .filter((p) => /from\s+["'][^"']*fixtures\//.test(readFileSync(join(SRC, p), "utf8")));
    expect(offenders).toEqual([]);
  });
});
