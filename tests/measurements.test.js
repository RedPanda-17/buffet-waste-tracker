import test from "node:test";
import assert from "node:assert/strict";
import { toOunces, isValidQuantity } from "../js/utils/measurements.js";

test("normalizes weights", () => { assert.equal(toOunces(1.5, "lb"), 24); assert.equal(toOunces(3, "oz"), 3); });
test("rejects count-to-weight conversions and invalid amounts", () => { assert.throws(() => toOunces(4, "count")); assert.throws(() => toOunces(-1, "lb")); });
test("accepts decimal weights and whole counts only", () => { assert.equal(isValidQuantity(.25, "lb"), true); assert.equal(isValidQuantity(3, "count"), true); assert.equal(isValidQuantity(1.5, "count"), false); assert.equal(isValidQuantity(0, "oz"), false); });
