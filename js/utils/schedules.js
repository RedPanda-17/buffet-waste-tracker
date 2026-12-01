export const weekdays = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
export const modeLabels = {split:"Lunch and dinner",all_day:"All-day buffet",closed:"Closed"};
export function normalizeSchedule(mode, lunch, midday, dinner) {
  const time = v => {
    if (!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(v || "")) throw new Error("Enter valid checkpoint times.");
    return v.slice(0,5);
  };
  if (mode === "closed") return {buffet_mode:mode,lunch_at:null,midday_at:null,dinner_at:null};
  if (mode !== "split" && mode !== "all_day") throw new Error("Select a buffet mode.");
  const l=time(lunch), d=time(dinner), m=mode==="all_day"?time(midday):null;
  if (!(l<d && (m===null || (l<m && m<d)))) throw new Error("Checkpoint times must be in lunch, midday, dinner order.");
  return {buffet_mode:mode,lunch_at:l,midday_at:m,dinner_at:d};
}
