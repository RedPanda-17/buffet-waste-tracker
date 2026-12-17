import {t,language} from "../i18n/locale.js?v=36";
import {periodLabels,recordingFactors} from "../utils/recording.js";
import {formatDate} from "../utils/date-display.js";
const b=(en,es)=>language==="es"?es:en;
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
function section(title){const s=el("section",undefined,"paper-section");s.append(el("h2",title));return s;}
function choices(title,values){const p=el("p",undefined,"paper-choices");p.append(el("strong",title+" "));for(const v of values)p.append(el("span","□ "+v));return p;}
export function renderPaperLog(root,catalog,{location,date,period}={}){
 root.replaceChildren();
 root.append(el("h1",b("Buffet waste recording sheet","Hoja de registro de desperdicio del buffet")),el("p",b("One sheet per buffet period.","Una hoja por periodo de buffet."),"paper-subtitle"));
 const meta=el("div",undefined,"paper-meta");for(const [label,value] of [[t("Location"),location||"_______________________"],[t("Business date"),date?formatDate(date):"____________"],[b("Employee initials","Iniciales del empleado"),"________"]]){const p=el("p");p.append(el("strong",label+": "),el("span",value));meta.append(p);}root.append(meta);
 root.append(choices(t("Buffet period"),Object.values(periodLabels).map(t)));
 root.append(el("p",b("Weigh without containers. Record the amount of waste for each applicable product. Leave items with no waste blank.","Pese sin recipientes. Registre la cantidad de desperdicio de cada producto que corresponda. Deje en blanco los productos sin desperdicio."),"paper-instruction"));
 const product=section(t("Waste items")),table=el("table"),head=table.createTHead().insertRow();
 for(const h of [t("Category"),t("Product"),b("Unit","Unidad"),b("Quantity","Cantidad")]){const th=el("th",h);th.scope="col";head.append(th);}
 const body=table.createTBody();
 for(const p of catalog.products){const row=body.insertRow();for(const v of [t(p.category),t(p.name),p.unit==="count"?t(p.count_label||"count"):p.unit,""])row.insertCell().textContent=v;}
 product.append(table);root.append(product);
 const obs=section(t("Buffet observations"));
 obs.append(el("p",b("If you did not work during this buffet period or are unsure of the answers, have a manager or buffet coordinator complete this section.","Si no trabajó durante este periodo de buffet o no está seguro de las respuestas, pida a un gerente o coordinador del buffet que complete esta sección."),"paper-instruction"));
 obs.append(choices(t("Guest traffic"),["Slower than expected","As expected","Busier than expected"].map(t)),choices(t("Any product shortages?"),["Yes","No"].map(t)));
 obs.append(el("strong",t("What contributed to waste?")+" "+t("Select all that apply.")));
 const factors=el("div",undefined,"paper-factors");for(const f of recordingFactors(catalog.reasons))factors.append(el("span","□ "+t(f.name)));factors.append(el("span","□ "+b("None","Ninguno")));obs.append(factors);
 obs.append(el("strong",t("What impacted buffet operations?")),el("div",undefined,"paper-line"),el("div",undefined,"paper-line"));
 obs.append(el("p",b("When entering this log digitally, use the original date and buffet period. If no waste occurred, notify your manager.","Al ingresar este registro en el sistema digital, use la fecha y el periodo de buffet originales. Si no hubo desperdicio, avise a su gerente."),"paper-instruction"));
 root.append(obs);
}
