import {canOpenPage,landingPage,hasManagerAccess} from "../utils/access.js?v=18";
const routes = [["dashboard","Dashboard"],["record","Record waste"],["history","History"],["admin","Administration"]];
const cleanups = new WeakMap();
function element(tag,cls,text){
  const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;
}
function navLinks(allowed,currentPage,cls){
  const nav=element("nav",cls);nav.setAttribute("aria-label","Main navigation");
  for(const [id,label] of allowed){
    const link=element("a",null,label);link.href="./"+id+".html";
    if(id===currentPage)link.setAttribute("aria-current","page");nav.append(link);
  }
  return nav;
}
function accountControls(role,onSignOut,cls){
  const account=element("div","account-controls "+cls);
  const label=element("span","preview-label",role);
  const button=element("button","button","Sign out");button.type="button";
  button.addEventListener("click",()=>onSignOut?.());account.append(label,button);return account;
}
export function renderNavigation(container,currentPage,context=null,onSignOut=null){
  if(!container)return;
  cleanups.get(container)?.();cleanups.delete(container);
  const inner=element("div","nav-inner compact-nav");
  const brand=element("a","brand","Buffet Waste Tracker");
  brand.href=context?.access.allowed?"./"+landingPage(context.access)+".html":"./index.html";
  inner.append(brand);
  if(!context?.access.allowed){container.replaceChildren(inner);return;}
  const allowed=routes.filter(([id])=>canOpenPage(context.access,id));
  const role=context.access.isAdmin?"Study administrator":hasManagerAccess(context.access)?"Location manager":"Recorder";
  if(allowed.length===1){
    inner.classList.add("recorder-nav");
    inner.append(accountControls(role,onSignOut,"recorder-account"));
    container.replaceChildren(inner);return;
  }
  inner.append(navLinks(allowed,currentPage,"nav-links desktop-nav"));
  inner.append(accountControls(role,onSignOut,"desktop-account"));
  const toggle=element("button","button nav-menu-toggle");
  toggle.type="button";toggle.setAttribute("aria-label","Open navigation");toggle.setAttribute("aria-haspopup","dialog");toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-controls","mobile-navigation");
  const icon=element("span","nav-menu-icon");icon.setAttribute("aria-hidden","true");for(let i=0;i<3;i++)icon.append(element("span"));toggle.append(icon);
  inner.prepend(toggle);
  const drawer=element("dialog","nav-drawer");drawer.id="mobile-navigation";drawer.setAttribute("aria-labelledby","mobile-navigation-title");
  const heading=element("div","nav-drawer-heading");const title=element("strong",null,"Buffet Waste Tracker");title.id="mobile-navigation-title";
  const close=element("button","button nav-close","×");close.type="button";close.setAttribute("aria-label","Close navigation");close.autofocus=true;heading.append(title,close);
  const body=element("div","nav-drawer-body");
  body.append(navLinks(allowed,currentPage,"drawer-links"),accountControls(role,()=>{drawer.close();onSignOut?.();},"drawer-account"));
  drawer.append(heading,body);
  const media=window.matchMedia("(max-width:1100px)");
  const closeDrawer=()=>{if(drawer.open)drawer.close();};
  const onResize=()=>{if(!media.matches)closeDrawer();};
  toggle.addEventListener("click",()=>{if(!drawer.open){drawer.showModal();toggle.setAttribute("aria-expanded","true");}});
  close.addEventListener("click",closeDrawer);
  drawer.addEventListener("close",()=>toggle.setAttribute("aria-expanded","false"));
  drawer.addEventListener("click",event=>{if(event.target===drawer){const r=drawer.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeDrawer();}});
  media.addEventListener("change",onResize);
  cleanups.set(container,()=>{media.removeEventListener("change",onResize);closeDrawer();});
  container.replaceChildren(inner,drawer);
}
