import {t,language} from "../i18n/locale.js?v=36";
import {periodLabels,recordingFactors} from "../utils/recording.js";
import {formatDate} from "../utils/date-display.js";
const b=(en,es)=>language==="es"?es:en;
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
function section(title){const s=el("section",undefined,"paper-section");s.append(el("h2",title));return s;}
function choices(title,values){const p=el("p",undefined,"paper-choices");p.append(el("strong",title+" "));for(const v of values)p.append(el("span","□ "+v));return p;}
export function renderPaperLog(root,catalog,{location,date,period}={}){
 root.replaceChildren();
 root.append(el("h1",b("Buffet waste recording sheet","Hoja de registro de desperdicio del buffet")),el("p",b("One sheet per buffet period • transfer measured quantities and observations to the digital log.","Una hoja por periodo • transfiera cantidades medidas y observaciones al registro digital."),"paper-subtitle"));
 const meta=el("div",undefined,"paper-meta");for(const [label,value] of [[t("Location"),location||"_______________________"],[t("Business date"),date?formatDate(date):"____________"],[b("Employee initials (paper only)","Iniciales (solo papel)"),"________"]]){const p=el("p");p.append(el("strong",label+": "),el("span",value));meta.append(p);}root.append(meta);
 root.append(choices(t("Buffet period"),Object.values(periodLabels).map(t)));
 root.append(el("p",b("Weigh without containers. Write 0 only when measured/confirmed no waste. Leave unmeasured quantities blank; do not estimate later.","Pese sin recipientes. Escriba 0 solo si confirmó que no hubo desperdicio. Deje en blanco cantidades no medidas; no las estime después."),"paper-instruction"));
 const product=section(t("Waste items")),table=el("table"),head=table.createTHead().insertRow();
 for(const h of [t("Category"),t("Product"),b("Unit","Unidad"),b("Quantity","Cantidad")]){const th=el("th",h);th.scope="col";head.append(th);}
 const body=table.createTBody();
 for(const p of catalog.products){const row=body.insertRow();for(const v of [t(p.category),t(p.name),p.unit==="count"?t(p.count_label||"count"):p.unit,""])row.insertCell().textContent=v;}
 product.append(table);root.append(product);
 const obs=section(t("Buffet observations"));
 obs.append(choices(t("Guest traffic"),["Slower than expected","As expected","Busier than expected"].map(t)),choices(t("Any product shortages?"),["Yes","No"].map(t)));
 obs.append(el("strong",t("What contributed to waste?")+" "+t("Select all that apply.")));
 const factors=el("div",undefined,"paper-factors");for(const f of recordingFactors(catalog.reasons))factors.append(el("span","□ "+t(f.name)));factors.append(el("span","□ "+b("None","Ninguno")));obs.append(factors);
 obs.append(el("strong",t("What impacted buffet operations?")),el("div",undefined,"paper-line"),el("div",undefined,"paper-line"));
 obs.append(el("p",b("If submitting later, select the original date and period and note that it was recorded on paper. Do not include names or initials in digital notes. For a confirmed all-zero period, contact your administrator.","Si registra después, seleccione fecha y periodo originales e indique que se registró en papel. No incluya nombres ni iniciales en notas digitales. Si todo fue cero, contacte al administrador."),"paper-instruction"));
 root.append(obs);
}
