// Calendar helpers for date-based dashboard summaries.
export function birthdaysThisWeek(rows,now=new Date()){
 const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 const daysUntilSunday=(7-today.getDay())%7;
 const endOfWeek=new Date(today);
 endOfWeek.setDate(endOfWeek.getDate()+daysUntilSunday);
 return rows.filter(item=>item?.next instanceof Date&&!Number.isNaN(item.next.getTime())&&item.next>=today&&item.next<=endOfWeek);
}
