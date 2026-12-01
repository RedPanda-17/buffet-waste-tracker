import { resolveAccess } from "../utils/access.js";

export async function loadAccess(client, userId) {
  const [admin, memberships] = await Promise.all([
    client.from("study_admins").select("user_id").eq("user_id", userId).maybeSingle(),
    client.from("location_memberships").select("location_id,role,active").eq("user_id", userId).eq("active", true)
  ]);
  if (admin.error || memberships.error) throw new Error("Unable to verify study permissions.");
  return resolveAccess(admin.data?.user_id === userId, memberships.data);
}
