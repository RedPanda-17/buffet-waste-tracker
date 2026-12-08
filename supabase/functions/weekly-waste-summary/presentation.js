const money=c=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(c/100);
const pct=(n,d)=>d?(n/d*100).toFixed(1)+"%":"N/A";
const avg=(g,ok)=>ok&&g.logs?money(g.cents/g.logs):"N/A";
const total=(g,ok)=>ok&&g.logs?money(g.cents):"N/A";
const short=g=>pct(g.shortages,g.known);
const labels={lunch:"Lunch",midday:"Midday",dinner:"Dinner",slower:"Slower than expected",as_expected:"As expected",busier:"Busier than expected",missing:"Not recorded"};
const delta=(a,b)=>(a>b?"+":a<b?"-":"")+money(Math.abs(a-b));
export function reportModel(name,range,r,prior,test){
 const ok=r.complete,g=r.all;
 const periods=Object.entries(r.periods).filter(([,v])=>v.logs).map(([id,v])=>({name:labels[id],avg:avg(v,ok),total:total(v,ok),share:ok?pct(v.cents,r.cost.cents):"N/A",logs:v.logs,value:ok?v.cents/v.logs:0,raw:v.cents}));
 const products=ok?r.cost.products.filter(p=>p.cents>0).slice(0,5).map(p=>({name:p.name,total:money(p.cents),share:pct(p.cents,r.cost.cents),value:p.cents})):[],traffic=Object.entries(r.traffic).filter(([,v])=>v.logs).map(([id,v])=>[labels[id],String(v.logs),avg(v,ok),short(v)+(v.known?" ("+v.shortages+"/"+v.known+")":"")]);
 const factors=r.byFactor.slice(0,6).map(v=>[v.name,String(v.logs),pct(v.logs,r.factors.assessed),avg(v,ok)]);
 if(r.none.logs)factors.push(["No factors reported",String(r.none.logs),pct(r.none.logs,r.factors.assessed),avg(r.none,ok)]);
 if(r.unassessed.logs)factors.push(["Not assessed",String(r.unassessed.logs),"N/A",avg(r.unassessed,ok)]);
 const top=[...periods].sort((a,b)=>b.raw-a.raw)[0],prompts=[];
 if(ok&&top?.raw>0)prompts.push("Review "+top.name.toLowerCase()+" production and closing decisions ("+top.share+" of recorded waste).");
 if(products.length)prompts.push("Focus on "+products.slice(0,3).map(p=>p.name).join(", ")+".");
 prompts.push("Reduce leftovers while maintaining buffet availability.");
 return {name,range,test,periods,products,traffic,factors,prompts,
 kpis:[["Recorded waste",ok?money(r.cost.cents):g.logs?"Incomplete pricing":"No submissions",g.logs+" recorded periods"],["Average / period",avg(g,ok),"Recorded periods"],["Shortage rate",short(g),g.shortages+" / "+g.known+" known responses"],["Submitted periods",String(g.logs),"Recorded, not scheduled"]],
 prior:ok&&prior?.logs&&!prior.missing?[["Waste vs prior week",delta(r.cost.cents,prior.cents),"Prior: "+money(prior.cents)],["Average vs prior",delta(r.cost.cents/g.logs,prior.cents/prior.logs),"Prior: "+money(prior.cents/prior.logs)],["Periods recorded",g.logs+" / "+prior.logs,"Current / prior"]]:null,
 trend:r.trend.map(v=>({date:v.from.slice(5).replace("-","/"),avg:avg(v,ok),short:short(v),logs:v.logs,value:ok&&v.logs?v.cents/v.logs:0})),
 topShare:products.length?pct(products.slice(0,3).reduce((n,p)=>n+p.value,0),r.cost.cents):null};
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const heading=s=>'<h2 style="font-size:17px;color:#184b36;margin:23px 0 8px">'+esc(s)+'</h2>';
const row=(name,value,detail)=>'<tr><td style="padding:9px 0;border-bottom:1px solid #dce7df">'+esc(name)+'</td><td align="right" style="padding:9px 0;border-bottom:1px solid #dce7df"><strong>'+esc(value)+'</strong>'+(detail?'<br><small style="color:#53685b">'+esc(detail)+'</small>':'')+'</td></tr>';
const table=s=>'<table width="100%" cellspacing="0" cellpadding="0">'+s+'</table>';
export function weeklyHtml(m){
 const e=esc,kpis='<table role="presentation" width="100%" cellspacing="5" cellpadding="0">'+[0,2].map(i=>'<tr>'+m.kpis.slice(i,i+2).map(([l,v,d])=>'<td width="50%" valign="top" bgcolor="#edf5ef" style="padding:12px;border:1px solid #d2e1d5"><small>'+e(l)+'</small><br><strong style="font-size:23px;color:#184b36">'+e(v)+'</strong><br><small style="color:#53685b">'+e(d)+'</small></td>').join("")+'</tr>').join("")+'</table>';
 const max=Math.max(1,...m.periods.map(p=>p.value));
 const periods=m.periods.map(p=>'<tr><td style="padding:9px 0;border-bottom:1px solid #dce7df">'+e(p.name)+'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:6px"><tr><td width="'+Math.round(p.value/max*100)+'%" height="6" bgcolor="#347b56"></td><td height="6" bgcolor="#e2ece5"></td></tr></table></td><td align="right" style="padding:9px 0 9px 12px;border-bottom:1px solid #dce7df"><strong>'+e(p.avg)+'</strong><br><small>'+e(p.total)+' total | '+p.logs+' logs</small></td></tr>').join("");
 return '<!doctype html><html lang="en"><body style="margin:0;background:#edf2ef;font-family:Arial,sans-serif;color:#20392b"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:16px 8px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#fff;border:1px solid #d5e1d8"><tr><td bgcolor="#184b36" style="padding:23px;color:#fff"><div style="font-size:11px;letter-spacing:1.5px;color:#cfe4d4">BUFFET WASTE TRACKER'+(m.test?' | TEST REPORT':'')+'</div><h1 style="font-size:26px;margin:8px 0">Weekly waste review</h1><div style="font-size:16px">'+e(m.name)+'</div><div style="font-size:13px;margin-top:5px">'+e(m.range.from)+' to '+e(m.range.to)+'</div></td></tr><tr><td style="padding:18px 22px">'+kpis+(m.prior?heading("Previous week comparison")+table(m.prior.map(v=>row(...v)).join("")):"")+heading("Waste by buffet period")+'<p style="font-size:12px;color:#53685b;margin:0">Average waste per recorded period</p>'+table(periods||row("No recorded periods","N/A"))+(m.products.length?heading("Top wasted products")+table(m.products.slice(0,3).map(p=>row(p.name,p.total,p.share+" of total")).join("")):"")+heading("Discuss with your team")+'<ul style="padding-left:20px;line-height:1.6">'+m.prompts.map(p=>'<li>'+e(p)+'</li>').join("")+'</ul><p style="background:#edf5ef;padding:12px;border:1px solid #d2e1d5"><strong>Attached: two-page coaching report (PDF)</strong><br><small>Traffic, contributing factors, daily trend and space for action items.</small></p><p style="text-align:center;margin:24px 0"><a href="https://redpanda-17.github.io/buffet-waste-tracker/dashboard.html" style="display:inline-block;background:#246444;color:#fff;text-decoration:none;padding:12px 22px;font-weight:bold">Open Waste Tracker</a></p><p style="font-size:11px;color:#53685b;line-height:1.5">Recorded waste only; missing submissions may understate results. Temporary sales and food usage inputs are not included.</p></td></tr></table></td></tr></table></body></html>';
}
