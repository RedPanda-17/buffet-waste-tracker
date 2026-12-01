import {datePresets,dateRangeForPreset} from "../utils/date-presets.js";

export function mountDatePresets({container,from,to,getToday,onApply,defaultPreset="last_30_days"}){
 const buttonGroup=container.querySelector("#date-preset-buttons");
 const dropdownWrap=container.querySelector("#date-preset-dropdown-wrap");
 const dropdown=container.querySelector("#date-preset-dropdown");
 const layout=container.querySelector("#date-preset-layout");
 const buttons=new Map();
 let active=defaultPreset;
 function sync(){
  dropdown.value=active;
  for(const [key,button] of buttons)button.setAttribute("aria-pressed",String(key===active));
 }
 function setPreset(key,apply=false){
  const range=dateRangeForPreset(key,getToday());
  active=range?key:"custom";
  if(range){from.value=range.from;to.value=range.to;}
  sync();
  if(apply){if(range)onApply();else from.focus();}
 }
 for(const [key,label] of datePresets){
  const button=document.createElement("button");button.type="button";button.className="button date-preset";button.textContent=label;
  button.addEventListener("click",()=>setPreset(key,true));buttonGroup.append(button);buttons.set(key,button);
  dropdown.add(new Option(label,key));
 }
 dropdown.addEventListener("change",()=>setPreset(dropdown.value,true));
 for(const input of [from,to])input.addEventListener("input",()=>{active="custom";sync();});
 function setLayout(mode){
  const value=mode==="dropdown"?"dropdown":"buttons";
  layout.value=value;buttonGroup.hidden=value!=="buttons";dropdownWrap.hidden=value!=="dropdown";
  try{localStorage.setItem("buffet-waste-date-layout",value);}catch{}
 }
 layout.addEventListener("change",()=>setLayout(layout.value));
 let savedLayout;try{savedLayout=localStorage.getItem("buffet-waste-date-layout");}catch{}
 setLayout(savedLayout);setPreset(defaultPreset);
 return {recalculate(){if(active!=="custom")setPreset(active);},get active(){return active;}};
}
