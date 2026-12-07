import {summarizeCost} from "./cost-analysis.js";
import {summarizeWaste} from "./dashboard.js";
import {summarizeFactors} from "./factors.js";
export function buildPerformanceReport(logs,rates,costAvailable=true){
 const cost=summarizeCost(logs,rates),waste=summarizeWaste(logs),factors=summarizeFactors(logs);
 const complete=costAvailable&&cost.logs>0&&!cost.missing;
 return {logs:cost.logs,complete,cents:cost.cents,missing:cost.missing,average:complete?cost.cents/cost.logs:null,shortages:waste.shortages,traffic:waste.traffic,periods:cost.periods,products:cost.products.slice(0,5),factors};
}
