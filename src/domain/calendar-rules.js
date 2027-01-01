// Calendar helpers for date-based dashboard summaries.
export function birthdaysThisWeek(rows,now=new Date()){
 const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 const daysUntilSaturday=(6-today.getDay()+7)%7;
 const endOfWeek=new Date(today);
 endOfWeek.setDate(endOfWeek.getDate()+daysUntilSaturday);
 return rows.filter(item=>item?.next instanceof Date&&!Number.isNaN(item.next.getTime())&&item.next>=today&&item.next<=endOfWeek);
}
