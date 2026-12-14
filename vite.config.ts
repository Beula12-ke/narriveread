import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

// TanStack Start (React) + Nitro. Production builds target Vercel;
// the Nitro step is skipped while developing locally.
export default defineConfig(({ command, mode }) => {
  // Make .env / .env.local values (including server-only secrets) visible to server code while developing.
  for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), ""))) {
    if (process.env[key] === undefined) process.env[key] = value;
  }

  return {
    plugins: [
      // src/server.ts wraps the SSR handler so errors show a friendly page.
      tanstackStart({ server: { entry: "server" } }),
      ...(command === "build" ? [nitro({ preset: "vercel" })] : []),
      viteReact(),
      tailwindcss(),
    ],
    server: { port: 3000 },
    resolve: {
      tsconfigPaths: true,
      dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-start"],
    },
  };
});
