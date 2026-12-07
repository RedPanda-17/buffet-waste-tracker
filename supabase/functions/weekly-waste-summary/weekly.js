const dollars=c=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(c/100);
export function validEmail(s){return typeof s==="string"&&s.length<=254&&/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(s);}
export function validLocation(s){return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);}
export function constantEqual(a,b){if(typeof b!=="string"||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
export function localDate(timezone,now=new Date()){const parts=new Intl.DateTimeFormat("en-US",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);const pick=t=>parts.find(p=>p.type===t)?.value;return pick("year")+"-"+pick("month")+"-"+pick("day");}
export function weeklyText(name,range,r){
 const known=r.shortages.yes+r.shortages.no;
 const lines=["Weekly waste summary",name,range.from+" to "+range.to,"","Submitted periods: "+r.logs,"Recorded waste cost: "+(r.complete?dollars(r.cents):r.logs?"Unavailable — incomplete pricing":"No submissions"),"Average waste per period: "+(r.average===null?"—":dollars(r.average)),"Shortage rate: "+(known?(100*r.shortages.yes/known).toFixed(1)+"% ("+known+" responses)":"—"),"","Buffet periods",...["lunch","midday","dinner"].map(p=>{const x=r.periods.find(x=>x.name===p);return p+": "+(x?.logs||0)+" submissions | "+(r.complete&&x?.logs?dollars(x.cents):"—");}),"","Traffic","Slower: "+r.traffic.slower,"Expected: "+r.traffic.as_expected,"Busier: "+r.traffic.busier];
 if(r.traffic.unknown)lines.push("Not recorded: "+r.traffic.unknown);
 if(r.complete)lines.push("","Top products",...r.products.map(p=>p.name+": "+dollars(p.cents)));
 lines.push("","Reported contributing factors",...r.factors.factors.map(f=>f.name+": "+f.value+" periods"),"Assessed: "+r.factors.assessed,"Not assessed: "+(r.factors.unknown+r.factors.legacy),"","Recorded waste only; missed submissions may understate totals. Factors can overlap and do not establish attributed waste cost.","Operator-entered sales and food usage are temporary dashboard inputs and are not included in this automated email.","https://redpanda-17.github.io/buffet-waste-tracker/dashboard.html");
 return lines.join("\n");
}
