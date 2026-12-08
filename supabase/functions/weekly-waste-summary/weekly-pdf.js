// Small deterministic PDF writer: ASCII streams, core Helvetica, no remote PDF service.
// Accented Latin text is transliterated for core-font compatibility.
const clean=s=>String(s??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[\u2013\u2014]/g,"-").replace(/[^\x20-\x7e]/g,"?");
const literal=s=>"("+clean(s).replace(/[\\()]/g,"\\$&")+")";
const fit=(s,n)=>{s=clean(s);return s.length>n?s.slice(0,n-3)+"...":s;};
const green="0.094 0.294 0.212",ink="0.12 0.20 0.16",muted="0.32 0.40 0.35",pale="0.92 0.96 0.93",ruleColor="0.82 0.88 0.84";
function canvas(){
 const ops=[],rect=(x,y,w,h,c)=>ops.push(c+" rg "+x+" "+(792-y-h)+" "+w+" "+h+" re f");
 const text=(x,y,s,size=10,bold=false,c=ink)=>ops.push("BT "+c+" rg /"+(bold?"F2":"F1")+" "+size+" Tf 1 0 0 1 "+x+" "+(792-y)+" Tm "+literal(s)+" Tj ET");
 const rule=y=>rect(36,y,540,.6,ruleColor),heading=(y,s)=>text(36,y,s,13,true,green);
 const bar=(x,y,w,v,max)=>{rect(x,y,w,6,pale);if(v>0&&max>0)rect(x,y,Math.round(w*Math.min(1,v/max)*100)/100,6,"0.20 0.46 0.32");};
 const header=(m,page,title)=>{rect(0,0,612,92,green);text(36,22,"BUFFET WASTE TRACKER  /  "+page+(m.test?"  /  TEST":""),9,true,"0.83 0.93 0.85");text(36,48,title,23,true,"1 1 1");text(36,68,fit(m.name,65),12,true,"1 1 1");text(36,83,m.range.from+" to "+m.range.to,10,false,"0.89 0.95 0.90");};
 const footer=page=>{rule(744);text(36,758,"BUFFET WASTE TRACKER  |  Recorded waste only",8,false,muted);text(530,758,page+" / 2",8,true,muted);};
 const table=(y,headers,rows,cols,widths)=>{rect(36,y,540,19,pale);headers.forEach((s,i)=>text(cols[i],y+13,fit(s,widths[i]),9,true,green));let pos=y+19;for(const row of rows){row.forEach((s,i)=>text(cols[i],pos+13,fit(s,widths[i]),9));rect(36,pos+18,540,.5,ruleColor);pos+=19;}return pos;};
 return {ops,rect,text,rule,heading,bar,header,footer,table};
}
export function weeklyPdf(m){
 const a=canvas();a.header(m,"01","Team performance");
 m.kpis.forEach(([l,v,d],i)=>{const x=36+i*137;a.rect(x,105,129,70,pale);a.text(x+7,121,fit(l,23),9,false,muted);a.text(x+7,142,fit(v,19),v.length>13?10:17,true,green);a.text(x+7,160,fit(d,25),8,false,muted);});
 a.heading(197,"Previous week comparison");
 if(m.prior){m.prior.forEach(([l,v,d],i)=>{const x=36+i*181;a.text(x,215,l,9,false,muted);a.text(x,234,v,15,true,green);a.text(x,248,d,9,false,muted);});}else a.text(36,220,"No complete prior-week cost comparison available.",10,false,muted);
 a.rule(258);a.heading(276,"Buffet period comparison");
 const max=Math.max(1,...m.periods.map(p=>p.value));a.text(36,294,"Period",9,true,muted);a.text(145,294,"Average waste / period",9,true,muted);a.text(385,294,"Total",9,true,muted);a.text(475,294,"Share / logs",9,true,muted);
 m.periods.forEach((p,i)=>{const y=312+i*26;a.text(36,y,p.name,10,true);a.text(145,y,p.avg,10,true);a.bar(221,y-7,143,p.value,max);a.text(385,y,p.total);a.text(475,y,p.share+" / "+p.logs,9);a.rule(y+8);});
 if(!m.periods.length)a.text(36,312,"No recorded periods.",10,false,muted);
 a.heading(398,"Top products by waste cost");a.text(36,414,"Product",9,true,muted);a.text(348,414,"Waste",9,true,muted);a.text(449,414,"Share of total",9,true,muted);
 m.products.forEach((p,i)=>{const y=432+i*22;a.text(36,y,fit(p.name,40),10);a.text(348,y,p.total,10,true);a.text(449,y,p.share,9);a.bar(495,y-6,80,parseFloat(p.share)||0,100);a.rule(y+7);});
 if(m.topShare)a.text(36,541,"Top three: "+m.topShare+" of recorded waste cost.",9,true,green);else a.text(36,436,"No priced product ranking available.",10,false,muted);
 a.rule(550);a.heading(568,"Daily waste and shortage trend");a.text(36,582,"Average waste per recorded period",9,false,muted);
 const mt=Math.max(1,...m.trend.map(g=>g.value));m.trend.slice(0,7).forEach((g,i)=>{const x=36+i*78;a.rect(x,592,72,85,pale);a.text(x+5,606,g.date,9,true);a.text(x+5,624,fit(g.avg,12),g.avg.length>10?8:10,true,green);a.bar(x+5,629,62,g.value,mt);a.text(x+5,649,g.short+" shortage",8);a.text(x+5,664,g.logs+" logs",8,false,muted);});
 a.text(36,701,"Prior week and daily comparisons are based on recorded periods only.",9,false,muted);a.text(36,716,"Missing submissions or prices may understate results; N/A indicates unavailable data.",9,false,muted);a.footer(1);
 const b=canvas();b.header(m,"02","Management discussion");b.heading(116,"Traffic and shortages");b.table(128,["Traffic","Periods","Avg. waste","Shortage rate"],m.traffic.length?m.traffic:[["No responses","-","-","-"]],[42,285,356,454],[40,12,15,22]);
 b.heading(252,"Reported contributing factors");b.table(264,["Factor","Periods","% assessed","Avg. waste"],m.factors.length?m.factors:[["No assessments","-","-","-"]],[42,285,356,454],[40,12,15,20]);
 b.text(36,449,"Factors can overlap. Average waste is associated with reported periods, not attributed cost.",8,false,muted);
 b.heading(476,"Discuss with your team");let py=493;for(const prompt of m.prompts){let s="";const lines=[];for(const w of clean(prompt).split(/ +/)){if(s.length+w.length+1>88){if(s)lines.push(s);s=w;}else s+=(s?" ":"")+w;}if(s)lines.push(s);for(const [i,v] of lines.slice(0,2).entries()){b.text(i?46:36,py,(i?"":"- ")+fit(v,88),9);py+=13;}}
 b.heading(578,"Action plan");b.table(589,["Action / goal","Owner","Review date"],[["","",""],["","",""],["","",""]],[42,351,470],[50,20,20]);b.text(36,690,"Financial ratios are omitted: buffet counts, sales and food usage are not stored.",9,false,muted);b.text(36,706,"Review recorded waste alongside shortages to protect guest experience.",9,false,muted);b.footer(2);
 const streams=[a,b].map(c=>c.ops.join("\n")+"\n"),objs=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [5 0 R 7 0 R] /Count 2 >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"];
 for(let i=0;i<2;i++){objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+(6+i*2)+" 0 R >>");objs.push("<< /Length "+streams[i].length+" >>\nstream\n"+streams[i]+"endstream");}
 let out="%PDF-1.4\n",offsets=[0];objs.forEach((obj,i)=>{offsets.push(out.length);out+=(i+1)+" 0 obj\n"+obj+"\nendobj\n";});const xref=out.length;out+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";return out;
}
export function pdfBase64(m){const s=weeklyPdf(m),alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let out="";for(let i=0;i<s.length;i+=3){const n=(s.charCodeAt(i)<<16)|((s.charCodeAt(i+1)||0)<<8)|(s.charCodeAt(i+2)||0);out+=alphabet[(n>>18)&63]+alphabet[(n>>12)&63]+(i+1<s.length?alphabet[(n>>6)&63]:"=")+(i+2<s.length?alphabet[n&63]:"=");}return out;}
