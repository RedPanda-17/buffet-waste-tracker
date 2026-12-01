// Measurement conversion is intentionally independent of the UI and database.
export function toOunces(quantity, unit) {
  if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity < 0) throw new RangeError("Quantity must be a finite non-negative number");
  if (unit === "lb") return quantity * 16;
  if (unit === "oz") return quantity;
  throw new RangeError("Only weight units can be converted to ounces");
}

export function isValidQuantity(quantity, unit) {
  if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0) return false;
  if (unit === "count") return Number.isInteger(quantity);
  return unit === "lb" || unit === "oz";
}
