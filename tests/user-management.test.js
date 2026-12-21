import test from "node:test";
import assert from "node:assert/strict";
import {assignmentsValue,nameValue,emailValue,passwordValue,temporaryPassword,targetValue} from "../supabase/functions/manage-users/validation.js";
import {parseAccountLink} from "../js/utils/account-link.js";
import {getVerifiedContext} from "../js/core/auth.js";
import {translate} from "../js/i18n/locale.js";
const a="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",b="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
test("assignments accept exactly one allowed role per restaurant",()=>{
 assert.deepEqual(assignmentsValue([{location_id:a,role:"manager"},{location_id:b,role:"recorder"}],true),[{location_id:a,role:"manager"},{location_id:b,role:"recorder"}]);
 for(const invalid of [[],[{location_id:a,role:"admin"}],[{location_id:a,role:"manager"},{location_id:a.toUpperCase(),role:"recorder"}],[{location_id:"bad",role:"recorder"}]])assert.throws(()=>assignmentsValue(invalid,true));
});
test("validate identity and revision, never accept admin role in payload",()=>{
 assert.equal(nameValue(" User "),"User");assert.equal(emailValue(" User@example.com "),"user@example.com");
 assert.throws(()=>emailValue("x"));assert.throws(()=>nameValue("  "));
 assert.equal(targetValue({user_id:a,revision:2}),a);assert.throws(()=>targetValue({user_id:a,revision:-1}));
});
test("server temporary password is unique and cannot qualify as the permanent password",()=>{
 const x=temporaryPassword(),y=temporaryPassword();assert.notEqual(x,y);assert.ok(x.startsWith("BWT-"));assert.throws(()=>passwordValue(x));
 assert.throws(()=>passwordValue("short"));assert.throws(()=>passwordValue("é".repeat(40)));assert.equal(passwordValue("A secure new password"),"A secure new password");
});
test("account links accept only supported Auth callbacks",()=>{
 assert.deepEqual(parseAccountLink(new URL("https://example.com/account.html#access_token=a&refresh_token=b&type=invite")),{kind:"session",access_token:"a",refresh_token:"b"});
 assert.equal(parseAccountLink(new URL("https://example.com/account.html#access_token=a&refresh_token=b&type=signup")).kind,"error");
 assert.equal(parseAccountLink(new URL("https://example.com/account.html?token_hash=abc&type=recovery")).kind,"otp");
 assert.equal(parseAccountLink(new URL("https://example.com/account.html#error=access_denied")).kind,"error");
 assert.equal(parseAccountLink(new URL("https://example.com/account.html")).kind,"none");
});
test("pending and blocked accounts never load restaurant access",async()=>{
 for(const gate of ["invited","temporary","inactive","signin_required"]){
  const client={auth:{getSession:async()=>({data:{session:{}}}),getUser:async()=>({data:{user:{id:a}}})},rpc:async()=>({data:gate}),from:()=>{throw Error("must not load memberships");}};
  const context=await getVerifiedContext(client);assert.equal(context.gate,gate);assert.equal(context.access.allowed,false);
 }
});
test("failed or unknown account gate fails closed",async()=>{
 const client={auth:{getSession:async()=>({data:{session:{}}}),getUser:async()=>({data:{user:{id:a}}})},rpc:async()=>({data:"unexpected"})};
 await assert.rejects(getVerifiedContext(client),/Unable to verify account status/);
});
test("account management labels are localized",()=>{assert.equal(translate("User Management","es"),"Administración de usuarios");assert.notEqual(translate("Password change required","es"),"Password change required");});
