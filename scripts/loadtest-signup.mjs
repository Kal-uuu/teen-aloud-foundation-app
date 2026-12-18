// scripts/loadtest-signup.mjs
//
// Simulates N people pressing "Create Account" at the same moment, following
// the exact network calls the app makes in services/supabase.ts
// (signUpWithProfile):
//   1. username availability check   (GET  /rest/v1/profiles)
//   2. sign up                        (POST /auth/v1/signup)
//   3. profile upsert with the session (POST /rest/v1/profiles?on_conflict=id)
//
// Some virtual users deliberately pick the same username, like real teens will.
// Test accounts use loadtest+<run>-<n>@example.com and are removed with:
//   node scripts/loadtest-signup.mjs --cleanup-sql   (prints the SQL to run)
//
// Usage: node scripts/loadtest-signup.mjs [users=100] [duplicates=10]
// Reads EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY from .env.

import { readFileSync } from 'node:fs';

if (process.argv.includes('--cleanup-sql')) {
  console.log(
    "delete from auth.users where email like 'loadtest+%@example.com';"
  );
  process.exit(0);
}

const env = Object.fromEntries(
  readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
);
const URL_ = env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!URL_ || !KEY) throw new Error('Missing Supabase URL/key in .env');

const USERS = Number(process.argv[2] ?? 100);
const DUPES = Number(process.argv[3] ?? 10);
const run = Date.now().toString(36).slice(-5);

// First DUPES users share two usernames; the rest are unique.
const plan = Array.from({ length: USERS }, (_, i) => ({
  i,
  email: `loadtest+${run}-${i}@example.com`,
  username: i < DUPES ? `lt${run}_${i % 2 ? 'grace' : 'josh'}` : `lt${run}_${i}`,
}));

async function call(path, init = {}, token) {
  const t0 = performance.now();
  try {
    const res = await fetch(URL_ + path, {
      ...init,
      headers: {
        apikey: KEY,
        Authorization: `Bearer ${token ?? KEY}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { body = text; }
    return { status: res.status, body, ms: performance.now() - t0 };
  } catch (e) {
    return { status: 0, body: String(e), ms: performance.now() - t0 };
  }
}

async function virtualUser(p) {
  const out = { ...p, steps: {} };

  const check = await call('/rest/v1/rpc/is_username_available', {
    method: 'POST',
    body: JSON.stringify({ candidate: p.username }),
  });
  out.steps.check = check.status;
  if (check.status === 200 && check.body === false) {
    out.steps.signup = 'skipped';
    out.signupError = 'app said: username taken (clean message, no sign-up attempted)';
    return out;
  }

  const signup = await call('/auth/v1/signup', {
    method: 'POST',
    body: JSON.stringify({
      email: p.email,
      password: `Lt-${run}-pass!`,
      data: { username: p.username, display_name: 'Load Test' },
    }),
  });
  out.steps.signup = signup.status;
  out.signupMs = signup.ms;
  out.signupError =
    signup.status >= 400
      ? signup.body?.msg || signup.body?.message || signup.body?.error_code || JSON.stringify(signup.body)
      : null;

  const token = signup.body?.access_token;
  const userId = signup.body?.user?.id;
  if (token && userId) {
    out.botToken = token;
    out.botUserId = userId;
    const upsert = await call(
      `/rest/v1/profiles?id=eq.${userId}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ last_quiet_time_date: new Date().toISOString().slice(0, 10) }),
      },
      token
    );
    if (Array.isArray(upsert.body) && upsert.body[0]?.username) {
      out.finalUsername = upsert.body[0].username;
    }
    out.steps.upsert = upsert.status;
    if (upsert.status >= 400) out.upsertError = upsert.body?.message || JSON.stringify(upsert.body);
  }
  return out;
}

const t0 = performance.now();
const results = await Promise.all(plan.map(virtualUser));
const totalMs = performance.now() - t0;

const ok = results.filter((r) => r.steps.signup === 200);
const tally = (xs) =>
  Object.entries(xs.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {}))
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `    ${String(v).padStart(3)} × ${k}`)
    .join('\n');
const lat = ok.map((r) => r.signupMs).sort((a, b) => a - b);
const pct = (q) => (lat.length ? Math.round(lat[Math.min(lat.length - 1, Math.floor(q * lat.length))]) : '-');

console.log(`\nRun ${run}: ${USERS} simultaneous sign-ups (${DUPES} sharing 2 usernames)`);
console.log(`  finished in ${Math.round(totalMs)} ms`);
console.log(`  accounts created: ${ok.length}/${USERS}`);
console.log(`  sign-up latency (successful) p50 ${pct(0.5)} ms, p95 ${pct(0.95)} ms`);
console.log(`  sign-up results:\n${tally(results.map((r) => r.signupError ? `${r.steps.signup} ${r.signupError}` : `${r.steps.signup} ok`))}`);
const ups = results.filter((r) => r.steps.upsert);
if (ups.length) {
  console.log(`  profile save results:\n${tally(ups.map((r) => r.upsertError ? `${r.steps.upsert} ${r.upsertError}` : `${r.steps.upsert} ok`))}`);
}
const dupeRows = results.filter((r) => r.i < DUPES);
console.log(`  users who picked a taken username:\n${tally(dupeRows.map((r) => r.signupError ? `${r.steps.signup} ${r.signupError}` : `${r.steps.signup} ok${r.finalUsername && r.finalUsername !== r.username ? ' (got numbered variant)' : ''}`))}`);
const checkFails = results.filter((r) => r.steps.check !== 200);
if (checkFails.length) {
  console.log(`  username-check failures:\n${tally(checkFails.map((r) => String(r.steps.check)))}`);
}

// --- Burst test: one signed-in user (a "bot") fires 80 writes at once. ---
// With the Data API limiter (60 writes/user/minute) the excess should get 429.
const bot = results.find((r) => r.botToken && r.botUserId);
if (bot) {
  const burst = await Promise.all(
    Array.from({ length: 80 }, () =>
      call(
        `/rest/v1/profiles?id=eq.${bot.botUserId}`,
        {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ last_quiet_time_date: new Date().toISOString().slice(0, 10) }),
        },
        bot.botToken
      )
    )
  );
  console.log(`\nBurst: 1 user sends 80 writes at once`);
  console.log(tally(burst.map((b) => `${b.status} ${b.status >= 400 ? b.body?.message || JSON.stringify(b.body) : 'ok'}`)));
}
