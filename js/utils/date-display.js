// Display only. Keep ISO calendar dates for queries, inputs and CSV exports.
export function formatDate(value){
 if(typeof value!=="string")return "—";
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
 if(!match)return "—";
 const d=new Date(value+"T12:00:00Z");
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)return "—";
 return match[2]+"/"+match[3]+"/"+match[1];
}
