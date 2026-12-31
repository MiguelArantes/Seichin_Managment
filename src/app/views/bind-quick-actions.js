export function bindQuickActions(root,{setCurrent,render,createMonthlyDebts}){
$("#create-schedule-shortcut",root)?.addEventListener("click",()=>{setCurrent("schedules");render(root);});
 bindAttendanceHandlers(root,{db,attendanceStudentOptions,attendanceStudents,attendanceSchedules,getSelectedSchedule:()=>attendanceSelectedSchedule,setSelectedSchedule:value=>{attendanceSelectedSchedule=value;},esc,render});
 $("#generate-debts",root)?.addEventListener("click",async()=>{const n=await createMonthlyDebts();alert(n.length+" dívidas mensais criadas.");render(root);});
$("#new-event",root)?.addEventListener("click",()=>$("#event-dialog",root).showModal());
 $("#new-graduation",root)?.addEventListener("click",()=>$("#graduation-dialog",root).showModal());
}
