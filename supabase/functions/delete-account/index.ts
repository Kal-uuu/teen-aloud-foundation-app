// supabase/functions/delete-account/index.ts
//
// Permanently deletes the calling user's account.
//
// Required by Apple App Store Review Guideline 5.1.1(v) and Google Play's
// account deletion policy: users who can create an account in the app must be
// able to delete it from inside the app.
//
// The caller is identified only from their verified JWT — the request body is
// ignored, so a user can never delete someone else's account.
//
// Deleting the auth user cascades through the database:
//   auth.users -> public.profiles (ON DELETE CASCADE)
//              -> public.friend_streaks (user_a / user_b ON DELETE CASCADE)

import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405 });
    }

    const userId = ctx.userClaims?.id;
    if (!userId) {
      return Response.json({ error: "Not signed in" }, { status: 401 });
    }

    const { error } = await ctx.supabaseAdmin.auth.admin.deleteUser(userId);

    if (error) {
      console.error("delete-account failed", { userId, message: error.message });
      return Response.json(
        { error: "Could not delete account. Please try again." },
        { status: 500 },
      );
    }

    return Response.json({ deleted: true });
  }),
};
