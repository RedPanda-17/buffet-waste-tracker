import {renderCoachingReport} from "./coaching-report.js?v=3";
export function mountPerformanceReport($,external){
 let data=null;const root=$("print-report"),print=$("report-print");
 function clear(){data=null;print.disabled=true;root.replaceChildren();root.hidden=true;document.body.classList.remove("printing-report");}
 function setScope(scope){data=scope;print.disabled=!scope.logs.length;}
 print.addEventListener("click",()=>{if(!data)return;renderCoachingReport(root,data,external.snapshot());root.hidden=false;document.body.classList.add("printing-report");try{window.print();}finally{document.body.classList.remove("printing-report");root.hidden=true;}});
 clear();return {clear,setScope};
}
