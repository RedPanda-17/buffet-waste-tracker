import {t} from "../i18n/locale.js?v=29";
// Accessible single-select analysis tabs. Filter refreshes do not reset the selection.
export function mountDashboardTabs(container){
 const tabs=[...container.querySelectorAll('[role="tab"]')];
 const panels=tabs.map(tab=>document.getElementById(tab.getAttribute("aria-controls")));
 function select(index,focus=false){
  tabs.forEach((tab,i)=>{const selected=i===index;tab.setAttribute("aria-selected",String(selected));tab.tabIndex=selected?0:-1;panels[i].hidden=!selected;});
  if(focus)tabs[index].focus();
 }
 tabs.forEach((tab,i)=>{
  tab.addEventListener("click",()=>select(i));
  tab.addEventListener("keydown",event=>{
   const next=event.key==="ArrowRight"?(i+1)%tabs.length:event.key==="ArrowLeft"?(i+tabs.length-1)%tabs.length:event.key==="Home"?0:event.key==="End"?tabs.length-1:null;
   if(next!==null){event.preventDefault();select(next,true);}
  });
 });
 select(0);
}
export function mountCurrentOperations(toggle,details){
 toggle.addEventListener("click",()=>{
  const open=toggle.getAttribute("aria-expanded")!=="true";
  toggle.setAttribute("aria-expanded",String(open));details.hidden=!open;toggle.textContent=open?t("Hide details"):t("Show details");
 });
}
