import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Smoke test: the site is a private tool and must stay out of search results.
const read = (file: string) => readFileSync(resolve(import.meta.dirname, "../..", file), "utf-8");

describe("noindex", () => {
  it("index.html has a robots noindex meta tag", () => {
    expect(read("index.html")).toMatch(/<meta name="robots" content="noindex[^"]*"/);
  });

  it(".htaccess sends an X-Robots-Tag noindex header", () => {
    expect(read("public/.htaccess")).toMatch(/Header set X-Robots-Tag "noindex/);
  });

  it("robots.txt does not block crawling (that would hide the noindex)", () => {
    expect(read("public/robots.txt")).not.toMatch(/^Disallow:\s*\/\s*$/m);
  });
});
