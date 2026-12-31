export const nav=[["dashboard","Resumo"],["attendance","Presenças"],["students","Alunos"],["enrollments","Inscrições"],["events","Estágios e competições"],["graduations","Graduações"],["schedules","Horários"],["birthdays","Aniversários"],["finance","Financeiro"],["management","Definições"]];
export function navIcon(id){
 const paths={
 dashboard:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/><path d="M9 21v-6h6v6"/>',
 students:'<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
 birthdays:'<path d="M4 14h16v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 14c1.2-2 2.5-2 4 0 1.2-2 2.8-2 4 0 1.2-2 2.8-2 4 0 1.2-2 2.8-2 4 0"/><path d="M12 10V5"/><path d="M12 5c-2-1.2-.8-3.2 0-4 1.5 1.2 2 2.6 0 4Z"/><path d="M7 18v1m5-1v1m5-1v1"/>',
 enrollments:'<rect x="5" y="5" width="14" height="17" rx="2"/><path d="M9 5V3h6v2M9 11h6M9 15h6M9 19h3"/>',
 attendance:'<path d="m5 12 4 4L19 6"/><circle cx="12" cy="12" r="10"/>',
 finance:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
 events:'<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a2 2 0 0 0 0 4h3m8-4h3a2 2 0 0 1 0 4h-3M12 13v5m-4 3h8m-6-3h4"/>',
 graduations:'<path d="m2 10 10-5 10 5-10 5zM6 12v5c3.5 3 8.5 3 12 0v-5M22 10v6"/>',
 schedules:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 9h18M8 13h3M8 17h7"/>',
 management:'<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2z"/>'
 };
 return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[id]+'</svg>';
}
