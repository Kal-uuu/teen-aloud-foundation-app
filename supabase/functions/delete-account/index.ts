// supabase/functions/delete-account/index.ts
// Permanently deletes the signed-in user's account and their data.
// Required by App Store Review Guideline 5.1.1(v) for apps with sign-up.
//
// Deploy once:  npx supabase functions deploy delete-account
// The caller's JWT is verified by the platform (verify_jwt defaults to on).
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json({ error: 'Not signed in' }, 401);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // Identify the caller from their own token.
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser();
  if (userError || !user) return json({ error: 'Not signed in' }, 401);

  // Delete with admin rights, only rows belonging to that user.
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  const { error: friendsError } = await admin
    .from('friend_streaks')
    .delete()
    .or(`user_a.eq.${user.id},user_b.eq.${user.id}`);
  if (friendsError) return json({ error: friendsError.message }, 500);

  const { error: profileError } = await admin.from('profiles').delete().eq('id', user.id);
  if (profileError) return json({ error: profileError.message }, 500);

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) return json({ error: deleteError.message }, 500);

  return json({ ok: true });
});
