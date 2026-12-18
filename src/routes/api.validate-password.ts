import { createFileRoute } from "@tanstack/react-router";
import { isStrongEnough } from "@/lib/password-rules";

export const Route = createFileRoute("/api/validate-password")({
  component: () => null,
});

export async function POST({ request }: { request: Request }) {
  const { password } = await request.json().catch(() => ({ password: "" }));
  if (typeof password !== "string" || !isStrongEnough(password)) {
    return new Response(JSON.stringify({ ok: false }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}