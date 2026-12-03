// UI access decisions; actual data access is enforced by Supabase RLS.
export function resolveAccess(admin, memberships) {
  if (!Array.isArray(memberships)) throw new Error("Invalid membership response");
  const active = memberships.filter(m => m.active === true && (m.role === "manager" || m.role === "recorder") && typeof m.location_id === "string" && m.location_id.length > 0);
  return { isAdmin: admin === true, memberships: active, allowed: admin === true || active.length > 0 };
}

export function canOpenPage(access,page) {
  if(!access?.allowed)return false;
  if(page==="record")return true;
  if(page==="admin")return access.isAdmin===true;
  if(page==="dashboard"||page==="history")return hasManagerAccess(access);
  return false;
}

export function hasManagerAccess(access){return Boolean(access?.isAdmin||access?.memberships?.some(m=>m.active&&m.role==="manager"));}
export function canViewLocation(access,id){return Boolean(access?.isAdmin||access?.memberships?.some(m=>m.active&&m.role==="manager"&&m.location_id===id));}
export function landingPage(access){return access?.allowed&&!hasManagerAccess(access)?"record":"dashboard";}
