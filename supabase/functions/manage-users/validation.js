export const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const EMAIL=/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/;
export function nameValue(value){
 if(typeof value!=="string"||!value.trim()||value.trim().length>120)throw Error("invalid_name");
 return value.trim();
}
export function emailValue(value){
 if(typeof value!=="string"||value.length>254||!EMAIL.test(value.trim()))throw Error("invalid_email");
 return value.trim().toLowerCase();
}
export function assignmentsValue(value,required=false){
 if(!Array.isArray(value)||value.length>100||(required&&!value.length))throw Error("invalid_assignments");
 const seen=new Set();
 return value.map(x=>{
  if(!x||typeof x.location_id!=="string"||!UUID.test(x.location_id)||!["manager","recorder"].includes(x.role)||seen.has(x.location_id.toLowerCase()))throw Error("invalid_assignments");
  const location_id=x.location_id.toLowerCase();seen.add(location_id);return {location_id,role:x.role};
 });
}
export function targetValue(body){
 if(typeof body.user_id!=="string"||!UUID.test(body.user_id)||!Number.isSafeInteger(body.revision)||body.revision<0)throw Error("invalid_target");
 return body.user_id.toLowerCase();
}
export function passwordValue(password){
 if(typeof password!=="string"||password.length<12||new TextEncoder().encode(password).length>72||password.startsWith("BWT-"))throw Error("invalid_password");
 return password;
}
export function temporaryPassword(){
 return "BWT-"+Array.from(crypto.getRandomValues(new Uint8Array(20)),x=>x.toString(16).padStart(2,"0")).join("")+"!a9";
}
export function legacyStatus(u){
 return u.banned_until&&Date.parse(u.banned_until)>Date.now()?"inactive":u.email_confirmed_at?"active":"invited";
}
