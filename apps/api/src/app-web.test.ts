// How the API serves the built web app.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { afterAll, expect, test } from "vitest";

// A stand-in for the build. app.ts reads WEB_DIST when it is imported.
const dist = mkdtempSync(join(tmpdir(), "web-dist-"));
const script = "console.log('cv');\n".repeat(200);
mkdirSync(join(dist, "assets"));
writeFileSync(join(dist, "assets", "index-abc123.js"), script);
writeFileSync(join(dist, "index.html"), "<!doctype html><title>CV Editor</title>");
process.env.WEB_DIST = dist;
const { app } = await import("./app.ts");

afterAll(() => rmSync(dist, { recursive: true, force: true }));

const gzip = { headers: { "Accept-Encoding": "gzip" } };

test("a build file is sent compressed and may be kept for a year", async () => {
  const res = await app.request("/assets/index-abc123.js", gzip);
  expect(res.headers.get("Content-Encoding")).toBe("gzip");
  expect(res.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
  expect(gunzipSync(await res.arrayBuffer()).toString()).toBe(script);
});

test("a client that does not ask for compression gets the file as it is", async () => {
  const res = await app.request("/assets/index-abc123.js");
  expect(res.headers.get("Content-Encoding")).toBeNull();
  expect(await res.text()).toBe(script);
});

// The last one is a file an earlier deploy had: it gets the page, which must not be kept as that file.
test.each(["/", "/index.html", "/cv/123", "/assets/gone-000.js"])(
  "%s is checked again on each visit",
  async (path) => {
    const res = await app.request(path, gzip);
    expect(res.headers.get("Cache-Control")).toBe("no-cache");
    expect(await res.text()).toContain("CV Editor");
  },
);
