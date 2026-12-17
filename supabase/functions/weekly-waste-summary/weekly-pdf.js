// Small deterministic PDF writer: ASCII streams, core Helvetica, no remote PDF service.
// Accented Latin text is transliterated for core-font compatibility.
const clean=s=>String(s??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[\u2013\u2014]/g,"-").replace(/[^\x20-\x7e]/g,"?");
const literal=s=>"("+clean(s).replace(/[\\()]/g,"\\$&")+")";
const fit=(s,n)=>{s=clean(s);return s.length>n?s.slice(0,n-3)+"...":s;};
const green="0.09 0.24 0.38",ink="0.12 0.20 0.29",muted="0.32 0.40 0.49",pale="0.93 0.95 0.98",ruleColor="0.82 0.87 0.92";
const tone=d=>d?.tone==="down"?"0.09 0.44 0.27":d?.tone==="up"?"0.70 0.14 0.21":muted;
function canvas(){
 const ops=[],rect=(x,y,w,h,c)=>ops.push(c+" rg "+x+" "+(792-y-h)+" "+w+" "+h+" re f");
 const text=(x,y,s,size=10,bold=false,c=ink)=>ops.push("BT "+c+" rg /"+(bold?"F2":"F1")+" "+size+" Tf 1 0 0 1 "+x+" "+(792-y)+" Tm "+literal(s)+" Tj ET");
 const rule=y=>rect(36,y,540,.6,ruleColor),heading=(y,s)=>text(36,y,s,13,true,green);
 const bar=(x,y,w,v,max)=>{rect(x,y,w,6,pale);if(v>0&&max>0)rect(x,y,Math.round(w*Math.min(1,v/max)*100)/100,6,"0.22 0.47 0.65");};
 const header=(m,page,title)=>{rect(0,0,612,92,green);text(36,22,"BUFFET WASTE TRACKER  /  "+page+(m.test?"  /  TEST":""),9,true,"0.83 0.90 0.97");text(36,48,title,23,true,"1 1 1");text(36,68,fit(m.name,65),12,true,"1 1 1");text(36,83,m.range.from+" to "+m.range.to,10,false,"0.89 0.94 0.99");};
 const footer=page=>{rule(744);text(36,758,"BUFFET WASTE TRACKER  |  Recorded waste only",8,false,muted);text(530,758,page+" / 2",8,true,muted);};
 const table=(y,headers,rows,cols,widths)=>{rect(36,y,540,19,pale);headers.forEach((s,i)=>text(cols[i],y+13,fit(s,widths[i]),9,true,green));let pos=y+19;for(const row of rows){row.forEach((s,i)=>text(cols[i],pos+13,fit(typeof s==="object"?s.text:s,widths[i]),9,false,typeof s==="object"?tone(s):ink));rect(36,pos+18,540,.5,ruleColor);pos+=19;}return pos;};
 return {ops,rect,text,rule,heading,bar,header,footer,table};
}
export function weeklyPdf(m){
 const a=canvas();a.header(m,"01","Performance summary");
 m.kpis.forEach(([l,v,d,c],i)=>{const x=36+i*137;a.rect(x,103,129,81,pale);a.text(x+7,119,fit(l,24),9,false,muted);a.text(x+7,139,fit(v,20),v.length>13?10:17,true,green);a.text(x+7,155,fit(d,26),8,false,muted);if(c)a.text(x+7,170,fit(c.text,26),8,true,tone(c));});
 a.text(36,198,"Recorded periods (current / prior): "+m.recorded+" | Equal-length preceding range",9,false,muted);
 a.heading(218,"Buffet period comparison");
 a.table(227,["Period","Total","Avg / period","Prior avg","Change","Logs now/prior"],m.periods.map(p=>[p.name,p.total,p.avg,p.priorAvg,p.delta,p.logs+" / "+p.priorLogs]),[42,121,203,286,367,488],[15,15,15,15,25,18]);
 a.heading(325,"Primary products");
 const productRows=items=>items.map(p=>[p.name,p.total,p.share,p.previous,p.delta]);
 const headers=["Product","Recorded waste","Share","Prior waste","Change"];
 const cols=[42,241,327,390,473],widths=[34,18,12,16,24];
 a.table(334,headers,productRows(m.products.primary),cols,widths);
 a.heading(433,"Other products");
 a.table(442,headers,productRows(m.products.others),cols,widths);
 a.heading(559,"Daily waste and shortage trend");
 a.text(36,574,"Average waste per recorded period",9,false,muted);
 const mt=Math.max(1,...m.trend.map(g=>g.value));m.trend.slice(0,7).forEach((g,i)=>{const x=36+i*78;a.rect(x,585,72,81,pale);a.text(x+5,599,g.date,9,true);a.text(x+5,617,fit(g.avg,12),g.avg.length>10?8:10,true,green);a.bar(x+5,622,62,g.value,mt);a.text(x+5,642,g.short+" shortage",8);a.text(x+5,657,g.logs+" logs",8,false,muted);});
 a.text(36,687,"No targets established. Missing submissions or prices may understate results.",9,false,muted);a.text(36,701,"Lower waste with more shortages or different submission counts does not establish improvement.",9,false,muted);a.text(36,715,"N/A = unavailable. Product zero means no recorded waste in a fully priced range.",9,false,muted);a.footer(1);
 const b=canvas();b.header(m,"02","Operational insights");b.heading(116,"Traffic and shortages");b.table(128,["Traffic","Periods","Avg. waste","Shortage rate"],m.traffic.length?m.traffic:[["No responses","-","-","-"]],[42,285,356,454],[40,12,15,22]);
 b.heading(252,"Reported contributing factors");b.table(264,["Factor","Periods now / prior","Prevalence now / prior","Change"],m.factors,[42,240,346,480],[35,20,25,24]);
 b.text(36,428,"Assessed periods (now / prior): "+m.assessed+" | Not assessed: "+m.unassessed,9,false,muted);
 b.text(36,444,"Factors can overlap and do not establish causal waste cost.",9,false,muted);
 b.heading(478,"Management notes (observations only)");
 [504,534,564,594,624].forEach(y=>b.rule(y));
 b.text(36,686,"Financial ratios are omitted: buffet counts, sales and food usage are not stored.",9,false,muted);b.text(36,701,"Recorded waste only; missed submissions may understate results.",9,false,muted);b.footer(2);
 const streams=[a,b].map(c=>c.ops.join("\n")+"\n"),objs=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [5 0 R 7 0 R] /Count 2 >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"];
 for(let i=0;i<2;i++){objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+(6+i*2)+" 0 R >>");objs.push("<< /Length "+streams[i].length+" >>\nstream\n"+streams[i]+"endstream");}
 let out="%PDF-1.4\n",offsets=[0];objs.forEach((obj,i)=>{offsets.push(out.length);out+=(i+1)+" 0 obj\n"+obj+"\nendobj\n";});const xref=out.length;out+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";return out;
}
export function pdfBase64(m){const s=weeklyPdf(m),alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let out="";for(let i=0;i<s.length;i+=3){const n=(s.charCodeAt(i)<<16)|((s.charCodeAt(i+1)||0)<<8)|(s.charCodeAt(i+2)||0);out+=alphabet[(n>>18)&63]+alphabet[(n>>12)&63]+(i+1<s.length?alphabet[(n>>6)&63]:"=")+(i+2<s.length?alphabet[n&63]:"=");}return out;}
