import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import packageJson from "../../package.json";

// import.meta.url is http://localhost under jsdom, so resolve from the project root instead.
const viteConfig = readFileSync(path.join(process.cwd(), "vite.config.ts"), "utf8");

describe("Vercel deployment configuration", () => {
  it("builds with the Nitro Vercel preset and keeps the SSR error-wrapping server entry", () => {
    expect(viteConfig).toContain('preset: "vercel"');
    expect(viteConfig).toContain('server: { entry: "server" }');
  });

  it("uses a plain vite build", () => {
    expect(packageJson.scripts.build).toBe("vite build");
  });
});
