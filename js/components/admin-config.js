import {formatDate} from "../utils/date-display.js";
import {formatCheckpoint} from "../utils/time-display.js";
import { weekdays, modeLabels } from "../utils/schedules.js";
const field=(name,label,type="text",extra={})=>({name,label,type,...extra});
const active=field("active","Active","checkbox",{default:true});
const order=field("sort_order","Display order","number",{default:0,min:0,max:9999});
const name=field("name","Name","text",{max:150});
const location=field("location_id","Location","select",{source:"locations",key:true});
const mode=field("buffet_mode","Buffet mode","select",{options:Object.entries(modeLabels).map(([value,label])=>({value,label})),default:"split"});
const checkpoints=[field("lunch_at","Lunch checkpoint","time"),field("midday_at","Midday checkpoint","time"),field("dinner_at","Dinner checkpoint","time")];
const locationName=(data,id)=>data.locations.find(x=>x.id===id)?.name||"Unknown location";
const categoryName=(data,id)=>data.product_categories.find(x=>x.id===id)?.name||"Unknown category";
const status=r=>r.active?"Active":"Inactive";
const scheduleText=r=>[r.lunch_at,r.midday_at,r.dinner_at].filter(Boolean).map(formatCheckpoint).join(" / ")||"—";
export const sections={
 locations:{title:"Locations",description:"Create participating locations and their local time zones. Deactivate a location when it leaves the study.",fields:[name,field("timezone","Time zone (IANA)","text",{default:"America/Chicago",max:100}),active],headers:["Location","Time zone","Status"],cells:r=>[r.name,r.timezone,status(r)]},
 product_categories:{title:"Categories",description:"Organize the product catalog. Inactive categories and their products should not appear in new waste logs.",fields:[name,order,active],headers:["Category","Order","Status"],cells:r=>[r.name,r.sort_order,status(r)]},
 products:{title:"Products",description:"Define each product and its standard measurement. Historical records retain the original product and unit.",fields:[field("category_id","Category","select",{source:"product_categories"}),name,field("unit","Measurement unit","select",{options:[{value:"lb",label:"Pounds (lb)"},{value:"oz",label:"Ounces (oz)"},{value:"count",label:"Count"}],default:"lb"}),field("count_label","Count label (e.g. pieces, slices)","text",{max:80}),order,active],headers:["Product","Category","Unit","Order","Status"],cells:(r,d)=>[r.name,categoryName(d,r.category_id),r.unit==="count"?"Count: "+r.count_label:r.unit,r.sort_order,status(r)]},
 waste_reasons:{title:"Waste reasons",description:"Use neutral, observable reason codes. These do not classify waste as good or bad.",fields:[name,order,active],headers:["Reason","Order","Status"],cells:r=>[r.name,r.sort_order,status(r)]},
 weekly_schedules:{title:"Weekly schedules",description:"Set a schedule for each of the seven weekdays. Lunch/dinner requires two times; all-day requires three. An unconfigured day is not a closure.",locationFilter:true,fields:[location,field("iso_weekday","Weekday","select",{options:weekdays.map((label,i)=>({value:String(i+1),label})),key:true,number:true}),mode,...checkpoints],headers:["Location","Day","Mode","Checkpoints (local)"],cells:(r,d)=>[locationName(d,r.location_id),weekdays[r.iso_weekday-1],modeLabels[r.buffet_mode],scheduleText(r)]},
 schedule_exceptions:{title:"Schedule exceptions",description:"Override a particular date for holidays, closures or extended service. Deactivate an exception to use the regular weekly schedule.",locationFilter:true,fields:[location,field("business_date","Business date","date",{key:true}),mode,...checkpoints,field("note","Reason for exception","text",{max:500}),active],headers:["Location","Date","Mode","Checkpoints","Note","Status"],cells:(r,d)=>[locationName(d,r.location_id),formatDate(r.business_date),modeLabels[r.buffet_mode],scheduleText(r),r.note,status(r)]},
 location_memberships:{title:"User access",description:"Create the user's verified account in Supabase Authentication first, then copy their User UID here. Assign a manager or recorder role per location. Deactivate to revoke that assignment. Study administrators are provisioned separately.",locationFilter:true,fields:[location,field("user_id","Existing user UID","text",{key:true,max:36}),field("role","Role","select",{options:[{value:"recorder",label:"Recorder"},{value:"manager",label:"Manager"}],default:"recorder"}),active],headers:["Location","User UID","Role","Status"],cells:(r,d)=>[locationName(d,r.location_id),r.user_id,r.role,status(r)]}
};
export function fieldOptions(field,data,original) {
  if(!field.source) return field.options||[];
  return data[field.source].filter(x=>x.active||x.id===original?.[field.name]).sort((a,b)=>a.name.localeCompare(b.name)).map(x=>({value:x.id,label:x.name+(x.active?"":" (inactive)")}));
}
