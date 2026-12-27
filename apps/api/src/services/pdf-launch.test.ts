// How the shared Chromium is started, without starting one.
import { afterAll, expect, test, vi } from "vitest";

const launch = vi.hoisted(() =>
  vi.fn(
    async (_options: {
      chromiumSandbox: boolean;
      env: Record<string, string>;
      args?: string[];
    }) => {
      const page = {
        setContent: async () => {},
        waitForLoadState: async () => {},
        waitForTimeout: async () => {},
        pdf: async () => new Uint8Array(),
      };
      const context = { route: async () => {}, newPage: async () => page, close: async () => {} };
      return { on: () => {}, newContext: async () => context };
    },
  ),
);
vi.mock("playwright", () => ({ chromium: { launch } }));

/** The options of a fresh module's first launch. */
async function launched() {
  vi.resetModules();
  launch.mockClear();
  const { htmlToPdf } = await import("./pdf.ts");
  await htmlToPdf("<p>x</p>");
  return launch.mock.calls[0]?.[0];
}

afterAll(() => vi.unstubAllEnvs());

test("Chromium runs sandboxed and is not given the API's secrets", async () => {
  for (const name of ["SUPABASE_SERVICE_ROLE_KEY", "ANTHROPIC_API_KEY", "DATABASE_URL"])
    vi.stubEnv(name, "secret");
  const options = await launched();
  expect(options?.chromiumSandbox).toBe(true);
  expect(Object.values(options?.env ?? {})).not.toContain("secret");
  expect(Object.keys(options?.env ?? {}).map((k) => k.toUpperCase())).toContain("PATH");
});

test("letters keep their true widths, so Linux does not split words in the PDF", async () => {
  expect((await launched())?.args).toContain("--font-render-hinting=none");
});

test("a host without user namespaces can turn the sandbox off", async () => {
  vi.stubEnv("PDF_SANDBOX", "off");
  expect((await launched())?.chromiumSandbox).toBe(false);
});
