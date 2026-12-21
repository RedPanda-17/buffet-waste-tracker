// Read only supported Auth callbacks; never pass arbitrary redirect parameters.
export function parseAccountLink(url){
 const query=url.searchParams,hash=new URLSearchParams(url.hash.slice(1));
 if(query.has("error")||hash.has("error")||query.has("error_code")||hash.has("error_code"))return {kind:"error"};
 const type=hash.get("type")||query.get("type");
 if(hash.has("access_token")||hash.has("refresh_token")){
  return ["invite","recovery"].includes(type)&&hash.get("access_token")&&hash.get("refresh_token")
   ?{kind:"session",access_token:hash.get("access_token"),refresh_token:hash.get("refresh_token")}
   :{kind:"error"};
 }
 if(query.has("token_hash"))return ["invite","recovery"].includes(type)&&query.get("token_hash")?{kind:"otp",token_hash:query.get("token_hash"),type}:{kind:"error"};
 if(query.has("code"))return query.get("code")?{kind:"code",code:query.get("code")}:{kind:"error"};
 return {kind:"none"};
}
