// Pure enrollment-state rule. Events are evaluated in effective-date order.
export function activeOnDate(events,studentId,date){
 const ordered=events.filter(e=>e.studentId===studentId).sort((a,b)=>(a.effectiveDate||a.eventDate||"").localeCompare(b.effectiveDate||b.eventDate||""));
 let active=false;
 for(const event of ordered){const effective=event.effectiveDate||event.eventDate||"";if(effective>date)break;active=event.eventType!=="cancellation";}
 return active;
}
