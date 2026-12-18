// supabase/functions/health/index.ts
//
// Health check for an external uptime monitor (UptimeRobot, Better Stack,
// etc.). Point the monitor at:
//   https://ixxpvbnlxgwdqrwgnkqo.supabase.co/functions/v1/health
// and alert when the status is not 200 or the response takes > 5 s.
//
// Checks what a user needs to open the app and sign in:
//   db       - Postgres answers a simple query
//   auth     - the Auth service is up
//   content  - there is a devotional to show (empty app = broken app)
//
// Public (no key) on purpose so any monitor can call it; it returns only
// up/down flags and timings, never data.

import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const TIMEOUT_MS = 4000;

function withTimeout<T>(p: PromiseLike<T>, label: string): Promise<T> {
  return Promise.race([
    Promise.resolve(p),
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out`)), TIMEOUT_MS)
    ),
  ]);
}

async function timed(name: string, fn: () => Promise<void>) {
  const t0 = performance.now();
  try {
    await withTimeout(fn(), name);
    return { name, ok: true, ms: Math.round(performance.now() - t0) };
  } catch (e) {
    console.error(`health check failed: ${name}: ${e instanceof Error ? e.message : String(e)}`);
    return { name, ok: false, ms: Math.round(performance.now() - t0) };
  }
}

export default {
  fetch: withSupabase({ auth: "none" }, async (_req, ctx) => {
    // Read as a signed-out app user would (publishable-key client), not as
    // service_role: this project grants table access explicitly and
    // service_role has none - and this is the path real users depend on.
    const db = ctx.supabase;
    const authUrl = `${Deno.env.get("SUPABASE_URL")}/auth/v1/health`;

    const checks = await Promise.all([
      timed("db", async () => {
        // Any successful query proves Postgres + the Data API answer.
        const { error } = await db.from("devotionals").select("id").limit(1);
        if (error) throw new Error(error.message);
      }),
      timed("auth", async () => {
        const res = await fetch(authUrl);
        await res.body?.cancel();
        // 401 (gateway wants a key) still proves Auth is reachable; only
        // server errors/timeouts mean it's down.
        if (res.status >= 500) throw new Error(`auth ${res.status}`);
      }),
      timed("content", async () => {
        const { data, error } = await db
          .from("devotionals")
          .select("id").limit(1);
        if (error) throw new Error(error.message);
        if (!data?.length) throw new Error("no devotionals");
      }),
    ]);

    const ok = checks.every((c) => c.ok);
    return Response.json(
      { status: ok ? "ok" : "degraded", checks, at: new Date().toISOString() },
      { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
    );
  }),
};
