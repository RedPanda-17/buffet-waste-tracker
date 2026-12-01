import test from "node:test";
import assert from "node:assert/strict";
import { resolveAccess, canOpenPage } from "../js/utils/access.js";

const member = { location_id: "location-a", active: true, role: "recorder" };
test("study administrator has access to all page types", () => {
  const access = resolveAccess(true, []);
  assert.equal(canOpenPage(access, "admin"), true);
  assert.equal(canOpenPage(access, "dashboard"), true);
});
test("location recorder cannot access admin", () => {
  const access = resolveAccess(false, [member]);
  assert.equal(canOpenPage(access, "record"), true);
  assert.equal(canOpenPage(access, "admin"), false);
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
