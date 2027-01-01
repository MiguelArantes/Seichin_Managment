// Event grouping is based on calendar days, not elapsed hours.
const dayNumber=value=>{
 if(!(value instanceof Date)||Number.isNaN(value.getTime()))return null;
 return Math.floor(Date.UTC(value.getFullYear(),value.getMonth(),value.getDate())/86400000);
};
export function groupEventsByDate(events,now=new Date()){
 const today=dayNumber(now);
 const groups={active:[],future:[],archived:[]};
 for(const event of events){
  const match=String(event?.date||"").match(/^(\\d{4})-(\\d{2})-(\\d{2})$/);
  const date=match?new Date(Number(match[1]),Number(match[2])-1,Number(match[3])):null;
  const eventDay=date&&date.getFullYear()===Number(match?.[1])&&date.getMonth()===Number(match?.[2])-1&&date.getDate()===Number(match?.[3])?dayNumber(date):null;
  const distance=eventDay===null?Infinity:eventDay-today;
  if(distance>=-7&&distance<=7)groups.active.push(event);
  else if(distance>7)groups.future.push(event);
  else groups.archived.push(event);
 }
 const byDate=(a,b)=>String(a.date||"").localeCompare(String(b.date||""));
 groups.active.sort(byDate);groups.future.sort(byDate);groups.archived.sort((a,b)=>byDate(b,a));
 return groups;
}
