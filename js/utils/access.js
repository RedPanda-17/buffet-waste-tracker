// UI access decisions; actual data access is enforced by Supabase RLS.
export function resolveAccess(admin, memberships) {
  if (!Array.isArray(memberships)) throw new Error("Invalid membership response");
  const active = memberships.filter(m => m.active === true && (m.role === "manager" || m.role === "recorder") && typeof m.location_id === "string" && m.location_id.length > 0);
  return { isAdmin: admin === true, memberships: active, allowed: admin === true || active.length > 0 };
}

export function canOpenPage(access,page) {
  return Boolean(access?.allowed && (page !== "admin" || access.isAdmin === true));
}
