// Pure date, age and currency helpers shared by the domain and UI layers.
export const money=n=>new Intl.NumberFormat("pt-PT",{style:"currency",currency:"EUR"}).format(Number(n)||0);
export const datePT=d=>d?new Date(d+"T00:00:00").toLocaleDateString("pt-PT"):"—";

export function ageOn(date,birthDate){
 if(!birthDate)return null;
 const birth=new Date(birthDate+"T00:00:00"),reference=new Date(date+"T00:00:00");
 let age=reference.getFullYear()-birth.getFullYear();
 if(reference.getMonth()<birth.getMonth()||(reference.getMonth()===birth.getMonth()&&reference.getDate()<birth.getDate()))age--;
 return age;
}

export function ageGroup(age){
 if(age===null||age===undefined)return "";
 if(age<=5)return "3–5";
 if(age<=8)return "6–8";
 if(age<=12)return "9–12";
 if(age<=17)return "13–17";
 return "18+";
}
