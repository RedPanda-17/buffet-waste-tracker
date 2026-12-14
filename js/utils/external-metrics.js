export function calculateExternalMetrics(summary,values){
 const result={perBuffet:null,buffetRate:null,totalRate:null,foodRate:null,foodCostRate:null,error:""};
 if(!summary||!summary.logs||summary.missing||!Number.isFinite(summary.cents)||summary.cents<0)return result;
 const parse=(raw,max,integer=false)=>{
  if(raw===undefined||raw===null||raw==="")return null;
  if(!/^\d+(?:\.\d{1,2})?$/.test(String(raw)))return NaN;
  const n=Number(raw);return Number.isFinite(n)&&n>0&&n<=max&&(!integer||Number.isInteger(n))?n:NaN;
 };
 const b=parse(values.b,999999999,true),s=parse(values.s,999999999999),t=parse(values.t,999999999999),f=parse(values.f,999999999999);
 if([b,s,t,f].some(Number.isNaN)){result.error="Enter positive totals; buffet purchases must be whole numbers.";return result;}
 if(Number.isFinite(s)&&Number.isFinite(t)&&s>t){result.error="Buffet sales cannot exceed total restaurant sales.";return result;}
 const dollars=summary.cents/100;
 if(Number.isFinite(b))result.perBuffet=dollars/b;
 if(Number.isFinite(s))result.buffetRate=dollars/s*100;
 if(Number.isFinite(t))result.totalRate=dollars/t*100;
 if(Number.isFinite(f))result.foodRate=dollars/f*100;
 if(Number.isFinite(f)&&Number.isFinite(t))result.foodCostRate=f/t*100;
 return result;
}
