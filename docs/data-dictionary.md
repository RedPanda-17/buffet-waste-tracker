# Draft data dictionary

This is a proposed schema, not an implemented database.

| Entity | Fields / intent |
| --- | --- |
| Location | Stable identifier, display name, timezone, active status |
| Membership | Authenticated user, location, authorized role |
| Product category | Identifier, name, active status |
| Product | Identifier, category, display name, default measurement unit and count label, active status |
| Weekly schedule | Location, weekday, expected period, local checkpoint time |
| Schedule exception | Location, business date, replacement periods/times |
| Waste reason | Identifier, neutral reason label, active status |
| Waste log | Location, business date, period, schedule snapshot, submitted timestamp, submitter, traffic observation, shortage observation, period notes, zero-waste indicator |
| Waste entry | Log identifier, product identity and unit snapshot, positive quantity, optional standardized reason |
| Correction history | Log/entry reference, original and corrected values, reason, editor and timestamp |

Measurements: lb and oz are weight units and can normalize to ounces. Counts require a defined portion (e.g. pieces or slices) and cannot be summed across dissimilar products or converted to weight without a validated conversion. Distinguish no waste, missing measurement and missing submission. Do not classify good/bad waste in the entry form. Product list, access model and reason options require confirmation before real data collection.
