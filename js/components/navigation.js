import {t,language,changeLanguage} from "../i18n/locale.js?v=40";
import {canOpenPage,landingPage,hasManagerAccess} from "../utils/access.js?v=18";
const routes = [["dashboard","Dashboard"],["record","Record waste"],["history","History"],["admin","Administration"]];
const cleanups = new WeakMap();
function element(tag,cls,text){
  const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;
}
function navLinks(allowed,currentPage,cls){
  const nav=element("nav",cls);nav.setAttribute("aria-label",t("Main navigation"));
  for(const [id,label] of allowed){
    const link=element("a",null,t(label));link.href="./"+id+".html";
    if(id===currentPage)link.setAttribute("aria-current","page");nav.append(link);
  }
  return nav;
}
function accountControls(role,onSignOut,cls){
 const details=element("div","profile-menu"),trigger=element("button","profile-trigger");trigger.type="button";trigger.setAttribute("aria-label",t("Account"));trigger.setAttribute("aria-expanded","false");trigger.setAttribute("aria-controls","profile-panel");
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","1.8");svg.setAttribute("stroke-linecap","round");
 const circle=document.createElementNS("http://www.w3.org/2000/svg","circle");circle.setAttribute("cx","12");circle.setAttribute("cy","8");circle.setAttribute("r","3.5");
 const path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d","M5 21v-2a7 7 0 0 1 14 0v2");svg.append(circle,path);
 const avatar=element("span","profile-avatar");avatar.append(svg);trigger.append(avatar);details.append(trigger);
 const menu=element("div","profile-panel");menu.id="profile-panel";menu.hidden=true;
 const dismiss=element("button","profile-dismiss");dismiss.type="button";dismiss.tabIndex=-1;dismiss.setAttribute("aria-hidden","true");dismiss.hidden=true;
 const setOpen=open=>{details.dataset.open=String(open);trigger.setAttribute("aria-expanded",String(open));menu.hidden=!open;dismiss.hidden=!open;};
 const closeMenu=()=>setOpen(false);
 const close=element("button","profile-close","×");close.type="button";close.setAttribute("aria-label",t("Close navigation"));close.addEventListener("click",()=>{closeMenu();trigger.focus();});
 const heading=element("div","profile-heading");heading.append(element("p","profile-role",t(role||"Account")),close);menu.append(heading,element("p","profile-label",t("Language")));
 for(const [code,label] of [["en","English"],["es","Español"]]){
  const button=element("button","profile-option",label);button.type="button";button.lang=code;button.setAttribute("aria-pressed",String(language===code));button.addEventListener("click",()=>{closeMenu();if(code!==language)changeLanguage(code);});menu.append(button);
 }
 if(onSignOut){const account=element("a","profile-option",t("Change password"));account.href="./account.html";menu.append(account);}
 if(onSignOut){const button=element("button","profile-option profile-signout",t("Sign out"));button.type="button";button.addEventListener("click",()=>{closeMenu();onSignOut();});menu.append(button);}
 dismiss.addEventListener("click",closeMenu);
 details.append(dismiss,menu);
 trigger.addEventListener("click",()=>setOpen(menu.hidden));
 details.addEventListener("keydown",event=>{if(event.key==="Escape"&&!menu.hidden){event.preventDefault();closeMenu();trigger.focus();}});
 details.addEventListener("close-profile",closeMenu);
 setOpen(false);return details;
}
export function renderNavigation(container,currentPage,context=null,onSignOut=null){
  if(!container)return;
  cleanups.get(container)?.();cleanups.delete(container);
  const inner=element("div","nav-inner compact-nav profile-nav");
  const brand=element("a","brand",t("Buffet Waste Tracker"));
  brand.href=context?.access.allowed?"./"+landingPage(context.access)+".html":"./index.html";
  inner.append(brand);
  const outside=event=>{const menu=inner.querySelector(".profile-menu");if(menu?.dataset.open==="true"&&!menu.contains(event.target))menu.dispatchEvent(new Event("close-profile"));};
  document.addEventListener("pointerdown",outside,true);
  document.addEventListener("touchstart",outside,{capture:true,passive:true});
  document.addEventListener("click",outside,true);
  const removeOutside=()=>{document.removeEventListener("pointerdown",outside,true);document.removeEventListener("touchstart",outside,true);document.removeEventListener("click",outside,true);};
  cleanups.set(container,removeOutside);
  if(!context?.access.allowed){inner.append(accountControls(null,null,""));container.replaceChildren(inner);return;}
  const allowed=routes.filter(([id])=>canOpenPage(context.access,id));
  const role=context.access.isAdmin?"Study administrator":hasManagerAccess(context.access)?"Location manager":"Recorder";
  inner.append(accountControls(role,onSignOut,""));
  const toggle=element("button","button nav-menu-toggle");
  toggle.type="button";toggle.setAttribute("aria-label",t("Open navigation"));toggle.setAttribute("aria-haspopup","dialog");toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-controls","mobile-navigation");
  const icon=element("span","nav-menu-icon");icon.setAttribute("aria-hidden","true");for(let i=0;i<3;i++)icon.append(element("span"));toggle.append(icon);
  inner.prepend(toggle);
  const drawer=element("dialog","nav-drawer");drawer.id="mobile-navigation";drawer.setAttribute("aria-labelledby","mobile-navigation-title");
  const heading=element("div","nav-drawer-heading");const title=element("strong",null,t("Buffet Waste Tracker"));title.id="mobile-navigation-title";
  const close=element("button","button nav-close","×");close.type="button";close.setAttribute("aria-label",t("Close navigation"));close.autofocus=true;heading.append(title,close);
  const body=element("div","nav-drawer-body");
  body.append(navLinks(allowed,currentPage,"drawer-links"));
  drawer.append(heading,body);
  const closeDrawer=()=>{if(drawer.open)drawer.close();};
  toggle.addEventListener("click",()=>{inner.querySelector(".profile-menu").dispatchEvent(new Event("close-profile"));if(!drawer.open){drawer.showModal();toggle.setAttribute("aria-expanded","true");}});
  close.addEventListener("click",closeDrawer);
  drawer.addEventListener("close",()=>toggle.setAttribute("aria-expanded","false"));
  drawer.addEventListener("click",event=>{if(event.target===drawer){const r=drawer.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeDrawer();}});
  cleanups.set(container,()=>{removeOutside();closeDrawer();});
  container.replaceChildren(inner,drawer);
}
