import es from "./es.js?v=40";
const key="buffet-waste-tracker-language";
function initialLanguage(){
 if(typeof window==="undefined")return "en";
 const url=new URL(window.location.href),requested=url.searchParams.get("lang");
 let saved=null;try{saved=localStorage.getItem(key);}catch{}
 const selected=requested==="es"||requested==="en"?requested:saved==="es"?"es":"en";
 if(requested==="es"||requested==="en"){try{localStorage.setItem(key,selected);url.searchParams.delete("lang");window.history.replaceState(null,"",url);}catch{}}
 return selected;
}
export const language=initialLanguage();
export function translate(text,locale="en"){return locale==="es"&&Object.hasOwn(es,text)?es[text]:text;}
export function t(text){return translate(text,language);}
export function changeLanguage(next){
 if(!["en","es"].includes(next)||next===language)return;
 if(document.querySelector("#settings-editor:not([hidden]),#history-editor:not([hidden]),.user-editor:not([hidden]),.user-credential:not([hidden])")&&!window.confirm(t("Changing language reloads the page. Unsaved changes will be lost. Continue?")))return;
 if(!document.dispatchEvent(new CustomEvent("app-language-change",{cancelable:true})))return;
 const url=new URL(window.location.href);url.searchParams.set("lang",next);window.location.assign(url.href);
}
export function localizeStatic(){
 document.documentElement.lang=language;if(language!=="es")return;
 document.title=document.title.split(" | ").map(t).join(" | ");
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 for(let n=walker.nextNode();n;n=walker.nextNode()){
  if(n.parentElement?.closest("script,style"))continue;
  const raw=n.nodeValue,trim=raw.trim();if(trim&&t(trim)!==trim)n.nodeValue=raw.replace(trim,t(trim));
 }
 for(const el of document.querySelectorAll("[placeholder],[aria-label],[title],optgroup[label]"))
  for(const attr of ["placeholder","aria-label","title","label"])if(el.hasAttribute(attr))el.setAttribute(attr,t(el.getAttribute(attr)));
}
export function checklistProgress(filled,total,blank,allowBlank){return language==="es"?allowBlank?filled+" de "+total+" ingresados · "+blank+" en blanco":filled+" de "+total+" productos completados":allowBlank?filled+" of "+total+" entered · "+blank+" blank":filled+" of "+total+" products completed";}
export function blankSummary(count){return language==="es"?count+" producto"+(count===1?"":"s")+" en blanco se guardará"+(count===1?"":"n")+" como 0.":count+" blank item"+(count===1?"":"s")+" will be saved as 0.";}
export function receiptCounts(total,positive){return language==="es"?total+" productos registrados · "+positive+" con desperdicio":total+" products recorded · "+positive+" with waste";}
