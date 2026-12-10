// Lets admins create users, set custom passwords and delete users.
// Uses the service-role key, which stays on the server and never reaches the browser.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return json({ error: "Not signed in" }, 401);

  const { data: me } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (me?.role !== "admin") return json({ error: "Admins only" }, 403);

  const b = await req.json();

  if (b.action === "delete") {
    if (b.user_id === user.id) return json({ error: "You cannot delete yourself" }, 400);
    const { error } = await admin.auth.admin.deleteUser(b.user_id);
    return error ? json({ error: error.message }, 400) : json({ ok: true });
  }

  if (b.action === "set") {
    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");
    if (!email || password.length < 8) return json({ error: "Email and an 8+ character password are required" }, 400);

    const { data: ex } = await admin.from("profiles").select("id,role").eq("email", email).maybeSingle();
    let id = ex?.id as string | undefined;
    if (id) {
      const { error } = await admin.auth.admin.updateUserById(id, { password });
      if (error) return json({ error: error.message }, 400);
    } else {
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error) return json({ error: error.message }, 400);
      id = data.user.id;
    }
    const role = b.role === "admin" || b.role === "user" ? b.role : (ex?.role ?? "user");
    const { error } = await admin.from("profiles").upsert({ id, email, role });
    return error ? json({ error: error.message }, 400) : json({ ok: true });
  }

  return json({ error: "Unknown action" }, 400);
});
