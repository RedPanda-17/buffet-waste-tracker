# KPI definitions and interpretation

Current as of December 15, 2026. The authoritative calculation implementations are in `js/utils/cost-analysis.js`, `js/utils/dashboard.js`, `js/utils/factors.js`, `js/utils/external-metrics.js`, `js/utils/coaching-report.js` and `js/utils/performance-report.js`. Verify changes against unit tests, not screenshots. No systemwide waste target has been validated.

## Recorded waste

Let W be the estimated cost of all recorded discarded buffet items in the applied location/date scope, in USD. For each item, choose the latest effective cost on/before the log's business date matching the historical product ID, measurement unit and count label. Multiply recorded quantity by unit cost, round half-up to integer cents **per item**, then sum. Rates are actual historical 2025 reference costs; current prices may differ. Missing costs do not equal zero: partial known costs are flagged and financial ratios are unavailable if any required rate is missing. A recorded amount is not necessarily the full amount wasted if submissions were missed.

| Measure | Calculation / interpretation |
| --- | --- |
| Recorded waste cost | W; estimated value of recorded discarded buffet products, not a ledger expense or proven savings. |
| Average cost per submitted period | W / number of submitted logs, including any explicit legacy zero-waste logs. Not divided by scheduled or overdue periods. |
| Cost by product/period/date | Sum rounded line costs for each group. Highest cost indicates exposure, not necessarily an avoidable cause or poor execution. |
| Weighed waste | Sum oz + 16 × lb, then divide by 16. Count-only products excluded from measured pounds; do not add unlike units. |
| Count waste | Sum within the same product and historical count label. Neither pieces nor slices are pounds. |
| Submitted periods | Count observed logs, including explicit zero-waste legacy submissions. Blank/missing is not zero. |
| Scheduled/submitted/overdue today | Resolve location-local date/time, normal schedule or active exception. Scheduled = configured checkpoints; submitted = matching logs (including early); overdue = checkpoint reached but not submitted. Missing schedule is flagged, not counted as closure. |
| Shortage rate | Yes shortage observations / known yes + no observations × 100. Unknown excluded. Reported shortage is a guardrail for buffet availability, not an objective food safety measure. |
| Factor prevalence | Number of assessed logs reporting selected factor / number of assessed logs × 100. Multiple factors can overlap; shares need not sum to 100%. Unknown/legacy are excluded; an empty assessed list counts in denominator. |

Factor-level report cost observations can overlap because a period may carry multiple factors. Do not add factor groups to derive total waste or claim causal allocation. Traffic/shortage observations support questions and coaching, not proof of cause.

## Temporary manager financial inputs

Let B = number of full buffet purchases (whole count; not transaction count), S = buffet net sales, T = total restaurant net sales, F = actual food usage (cost in dollars for the relevant period, using the approved external financial report). Inputs and W must describe the same restaurant and calendar/reporting scope; use all buffet periods. No POS or FCA integration is implemented. Inputs are temporary browser form values (not submitted, stored, exported in CSV or sent to weekly emails). The custom print report can include valid locally supplied values.

| KPI | Formula | Meaning |
| --- | --- | --- |
| Waste per buffet | W / B | Estimated recorded waste dollar cost per full buffet sold, normalizing differently sized restaurants. |
| Waste / buffet sales | W / S × 100 | Recorded buffet waste relative to buffet revenue. |
| Waste / total sales | W / T × 100 | Recorded buffet waste relative to all restaurant net sales. Under matching scope/valuation, this can express the estimated contribution in **percentage points** to the food cost rate; it is not proof that the entire amount is avoidable. |
| Waste / actual food usage | W / F × 100 | Estimated share of actual food usage represented by recorded buffet waste. This is not a percentage-point contribution to food cost. |
| Actual food cost | F / T × 100 | Actual food usage as a percent of total net sales (from external numbers), not a modeled waste rate. Actual food usage is not just purchases; use the approved accounting/report definition, commonly beginning inventory + purchases − ending inventory with appropriate adjustments. |

The calculator requires submitted records and complete cost coverage for all five ratios; accepts positive denominators, requires whole B, rejects buffet net sales exceeding total net sales when both supplied, and leaves unavailable metrics blank. Amounts and percentages are displayed rounded, calculations use underlying totals. Actual food cost may mathematically be computable from F and T even if W is incomplete, but current UI deliberately gates all cards on valid waste scope/cost coverage. For missing or inconsistent inputs use unavailable, not zero.

## Comparisons and scope

- Weeks run Monday–Sunday. Quick date presets use selected restaurant timezone (browser timezone for all locations). Custom dashboard date range capped at 366 days.
- Current vs prior comparison uses immediately preceding inclusive equal-duration date range, same location filters and complete cost coverage in both periods. Cost deltas alone do not prove performance improved: demand, actual recording completion, prices, buffet mix and availability can change.
- Overview always covers all periods selected by location/date. Detailed analysis can compare lunch/midday/dinner combinations without changing overview or current operation counts.
- Trend buckets (daily/weekly/monthly) are clipped to the filter range; missing data and unavailable costs are gaps, not invented zeros. Do not compare incomplete buckets as equivalent full periods.
- Custom Print/Save PDF uses current applied scope and optional valid temporary financial inputs. Weekly report uses last completed Monday–Sunday week and previous week, stored waste/cost data only; financial inputs/ratios requiring external denominators are excluded.
- No standardized target or reliable historical completion rate has been established. Current schedules can change, so historical expected submissions require versioned schedule/participation history. Validate benchmarks by restaurant volume and buffet format while monitoring shortages and guest experience.

## Portability test examples

Use **invented test numbers**, never real restaurant records in source. Example: W = $100, B = 500, S = $7,000, T = $10,000 and F = $3,000 yields $0.20 per buffet, 1.43% buffet sales, 1.00% total sales, 3.33% actual usage share and 30.00% actual food cost. Check these against the implementation with valid complete coverage. Also test different count labels, missing effective rate, date boundary, rounding by line vs aggregate, zero/missing reasons, legacy observations and scope mismatch. These are unit test fixtures, not targets.
