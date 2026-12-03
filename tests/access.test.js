import test from "node:test";
import assert from "node:assert/strict";
import { resolveAccess, canOpenPage, landingPage, canViewLocation } from "../js/utils/access.js";

const member = { location_id: "location-a", active: true, role: "recorder" };
test("study administrator has access to all page types", () => {
  const access = resolveAccess(true, []);
  assert.equal(canOpenPage(access, "admin"), true);
  assert.equal(canOpenPage(access, "dashboard"), true);
});
test("location recorder can only access record", () => {
  const access = resolveAccess(false, [member]);
  assert.equal(canOpenPage(access, "record"), true);
  assert.equal(canOpenPage(access, "admin"), false);
  assert.equal(canOpenPage(access, "history"), false);
  assert.equal(canOpenPage(access, "dashboard"), false);
  assert.equal(landingPage(access), "record");
  assert.equal(canViewLocation(access,member.location_id),false);
});
test("manager has location access only", () => {
  const access = resolveAccess(false, [{ ...member, role: "manager" }]);
  assert.equal(canOpenPage(access, "history"), true);
  assert.equal(canOpenPage(access, "admin"), false);
});
test("unassigned or inactive users denied", () => {
  for (const memberships of [[], [{ ...member, active: false }], [{ ...member, role: "admin" }]]) {
    assert.equal(canOpenPage(resolveAccess(false, memberships), "dashboard"), false);
  }
  assert.equal(canOpenPage(null, "admin"), false);
});
test("malformed permissions fail closed", () => { assert.throws(() => resolveAccess(false, null)); });

test("mixed memberships only expose analytics for manager locations",()=>{const access=resolveAccess(false,[member,{...member,location_id:"location-b",role:"manager"}]);assert.equal(landingPage(access),"dashboard");assert.equal(canOpenPage(access,"dashboard"),true);assert.equal(canViewLocation(access,"location-a"),false);assert.equal(canViewLocation(access,"location-b"),true);});
