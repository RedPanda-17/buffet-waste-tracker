import test from "node:test";
import assert from "node:assert/strict";
import {assignmentsValue,nameValue,emailValue,passwordValue,temporaryPassword,targetValue} from "../supabase/functions/manage-users/validation.js";
import {usernameEmail,usernameFromEmail,normalizeUsername,isPilotEmail,loginEmail,displayLogin,USERNAME_HELP} from "../supabase/functions/manage-users/account-identity.js";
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

test("username identifiers resolve consistently for account creation and password sign-in",()=>{
 const alias="orangecity.manager@bwt-pilot.invalid";
 assert.equal(normalizeUsername(" OrangeCity.Manager "),"orangecity.manager");
 assert.equal(usernameEmail("OrangeCity.Manager"),alias);
 assert.equal(loginEmail("ORANGECITY.MANAGER"),alias);
 assert.equal(usernameFromEmail(alias),"orangecity.manager");
 assert.equal(displayLogin(alias),"orangecity.manager");
 assert.equal(usernameFromEmail(alias.toUpperCase()),"orangecity.manager");
 assert.ok(isPilotEmail(alias));
 assert.equal(usernameEmail("a_B-1"),"a_b-1@bwt-pilot.invalid");
});
test("legacy email logins remain unchanged and are not mistaken for pilot usernames",()=>{
 const original=" Legacy.User@example.com ";
 assert.equal(loginEmail(original),original.trim());
 assert.equal(displayLogin(original.trim()),original.trim());
 assert.equal(usernameFromEmail(original.trim()),null);
 assert.equal(isPilotEmail("test@bwt-pilot.invalid.example.com"),false);
});
test("invalid or ambiguous usernames are refused before authentication",()=>{
 for(const invalid of [null,42,"","ab","a".repeat(49),"abc@domain.com","abc def",".abc","abc.","abc..def","abc/def","ñora","abc+def"]){
  assert.throws(()=>normalizeUsername(invalid),/invalid_username/);
  assert.throws(()=>usernameEmail(invalid),/invalid_username/);
 }
 assert.equal(normalizeUsername("a".repeat(48)),"a".repeat(48));
 assert.throws(()=>loginEmail("abc def"),/invalid_username/);
 assert.equal(usernameFromEmail("abc..def@bwt-pilot.invalid"),null);
});
test("username workflow labels and validation are localized",()=>{
 for(const label of ["Username","Username or email","Sign-in name",USERNAME_HELP,"That username is already in use. Choose another."])assert.notEqual(translate(label,"es"),label);
});
