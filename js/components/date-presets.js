import {dateRangeForPreset} from "../utils/date-presets.js";

export function mountDatePresets({container,from,to,getToday,onApply,defaultPreset="last_30_days"}){
 const buttons=[...container.querySelectorAll("button[data-preset]")];
 let active=defaultPreset;
 function sync(){
  for(const button of buttons)button.setAttribute("aria-pressed",String(button.dataset.preset===active));
 }
 function setPreset(key,apply=false){
  const range=dateRangeForPreset(key,getToday());
  active=range?key:"custom";
  if(range){from.value=range.from;to.value=range.to;}
  sync();
  if(apply){if(range)onApply();else from.focus();}
 }
 for(const button of buttons)button.addEventListener("click",()=>setPreset(button.dataset.preset,true));
 for(const input of [from,to])input.addEventListener("input",()=>{active="custom";sync();});
 setPreset(defaultPreset);
 return {recalculate(){if(active!=="custom")setPreset(active);},get active(){return active;}};
}
