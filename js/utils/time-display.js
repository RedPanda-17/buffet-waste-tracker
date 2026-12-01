// Display only: database and scheduling calculations continue to use 24-hour values.
export function formatCheckpoint(time){
 if(typeof time!=="string")return "—";
 const match=/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/.exec(time);
 if(!match)return "—";
 const hour=Number(match[1]);
 return `${hour%12||12}:${match[2]} ${hour<12?"AM":"PM"}`;
}
