import {escapeHtml as esc,today} from "./utils.js";
import {datePT} from "../domain/formatters.js";
import * as db from "../data/repository.js";

export async function printEventRoster(eventId){
 const [events,regs,students,graduations]=await Promise.all([db.all("events"),db.all("registrations"),db.all("students").then(rows=>rows.filter(s=>s.status!=="deleted")),db.all("graduations")]);
 const event=events.find(e=>e.id===eventId);
 if(!event)throw new Error("Não foi possível encontrar este evento.");
 const eventRegs=regs.filter(r=>r.eventId===eventId);
 if(!eventRegs.length){alert("Este evento ainda não tem alunos inscritos.");return;}
 const eventDate=new Date(event.date+"T00:00:00");
 const ageAtEvent=birthDate=>{
  if(!birthDate)return null;
  const born=new Date(birthDate+"T00:00:00");
  if(Number.isNaN(born.getTime())||born>eventDate)return null;
  let age=eventDate.getFullYear()-born.getFullYear();
  if(eventDate.getMonth()<born.getMonth()||(eventDate.getMonth()===born.getMonth()&&eventDate.getDate()<born.getDate()))age--;
  return age;
 };
 const participants=eventRegs.map(reg=>{
  const student=students.find(st=>st.id===reg.studentId);
  if(!student)return null;
  const eligible=graduations.filter(g=>g.studentId===student.id&&(!event.modality||g.modality===event.modality)&&g.date<=event.date).sort((a,b)=>b.date.localeCompare(a.date));
  return {name:student.name||"",age:ageAtEvent(student.birthDate),belt:eligible[0]?.belt||"Não registado",weightKg:reg.weightKg||""};
 }).filter(Boolean).sort((a,b)=>(a.age??999)-(b.age??999)||a.belt.localeCompare(b.belt,"pt-PT",{numeric:true,sensitivity:"base"})||a.name.localeCompare(b.name,"pt-PT",{sensitivity:"base"}));
 const printWindow=window.open("","_blank");
 if(!printWindow){alert("O navegador bloqueou a janela de impressão. Permite janelas de pop-up para esta aplicação e tenta novamente.");return;}
 const showWeight=event.type==="Competição";
 const rows=participants.map((p,i)=>`<tr><td class="number">${i+1}</td><td class="participant-name">${esc(p.name)}</td><td class="age">${p.age===null?"—":p.age}</td>${showWeight?`<td class="weight">${p.weightKg?esc(p.weightKg)+" kg":"Por pesar"}</td>`:""}<td>${esc(p.belt)}</td></tr>`).join("");
 const logoUrl=new URL("./assets/seichin-logo.webp",window.location.href).href;
 const eventName=esc(event.name||"Competição");
 const html=`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${eventName} · Seichin Dojo</title><style>
 @page{size:A4 portrait;margin:12mm 12mm 15mm}
 *{box-sizing:border-box}
 html,body{width:100%;max-width:100%;margin:0;padding:0;overflow:visible}
 body{font-family:Arial,Helvetica,sans-serif;color:#24211d;font-size:10pt;background:#fff}
 .masthead{display:grid;grid-template-columns:64px minmax(0,1fr);align-items:center;column-gap:12px;width:100%;min-width:0;padding:0 0 10px;border-bottom:3px solid #b49351;break-inside:avoid;page-break-inside:avoid}
 .logo{display:block;width:48px;height:48px;max-width:48px;max-height:48px;min-width:48px;min-height:48px;object-fit:contain;object-position:center;align-self:center;justify-self:center;overflow:hidden;border:1px solid #b49351;border-radius:50%}
 .brand-copy{min-width:0;flex:1}
 .brand{font-size:10pt;letter-spacing:3px;font-weight:800;color:#28231c;margin:0 0 5px}
 .document-label{font-size:8pt;letter-spacing:1.6px;text-transform:uppercase;color:#9a7a3d;font-weight:700}
 .event-title{font-family:Georgia,"Times New Roman",serif;font-size:21pt;line-height:1.08;font-weight:700;margin:4px 0 3px;color:#211e19;overflow-wrap:break-word;word-break:normal;hyphens:none}
 .subtitle{font-size:9pt;color:#6d665c;letter-spacing:.3px}
 .event-meta{display:flex;flex-wrap:wrap;gap:6px 14px;margin:12px 0 0;padding:9px 11px;background:#f7f4ed;border-left:3px solid #b49351;font-size:8.5pt;color:#514a40;max-width:100%;break-inside:avoid;page-break-inside:avoid}
 .event-meta strong{color:#28231c;font-weight:700}
 .summary{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:14px 0 7px;min-width:0;max-width:100%}
 .summary-label{font-size:8pt;text-transform:uppercase;letter-spacing:1.2px;color:#81796c;font-weight:700}
 .summary-count{font-size:10pt;color:#3b352c;white-space:nowrap}
 .summary-count strong{font-size:16pt;color:#9a793b;margin-right:4px}
 table{width:100%;max-width:100%;border-collapse:collapse;table-layout:fixed}
 thead{display:table-header-group}
 tr{break-inside:avoid;page-break-inside:avoid}
 th{background:#29251f;color:#f8f5ee;padding:7px 6px;text-align:left;font-size:7pt;letter-spacing:.35px;text-transform:uppercase;font-weight:700;overflow-wrap:anywhere;word-break:normal}
 td{padding:7px 6px;border-bottom:1px solid #e8e3d9;font-size:8.5pt;vertical-align:middle;overflow-wrap:break-word;word-break:normal;hyphens:none}
 tbody tr:nth-child(even){background:#faf9f6}
 .number{width:9%;text-align:center;color:#8b754c;white-space:nowrap}
 .participant-name{width:32%;font-weight:600}
 .age{width:13%;text-align:center;font-variant-numeric:tabular-nums;white-space:nowrap}
 .weight{width:17%;text-align:center;white-space:nowrap}
 .belt{width:31%}
 th.number,th.age,th.weight{text-align:center}
 .closing{margin-top:16px;padding-top:8px;border-top:1px solid #d8cfbd;color:#8b8377;font-size:7.5pt;display:flex;flex-wrap:wrap;justify-content:space-between;gap:5px 10px;max-width:100%}.closing span:first-child{flex:1 1 58%}.closing span:last-child{flex:0 1 auto;text-align:right}
 @page{@bottom-right{content:"SEICHIN DOJO  ·  " counter(page);font-family:Arial,Helvetica,sans-serif;font-size:8pt;color:#8b8377}}
 .print-toolbar{position:relative;z-index:10;display:flex;justify-content:flex-end;width:100%;padding:10px 0;margin:0 0 12px;background:#fff}
 .print-button{appearance:none;border:0;border-radius:8px;background:#29251f;color:#fff;width:100%;min-height:52px;padding:12px 18px;font:700 15px Arial,Helvetica,sans-serif;cursor:pointer}
 
 @media screen{html{background:#e9e6df;min-height:100%;width:100%}body{display:block;width:100%;max-width:none;min-height:100vh;margin:0;padding:16px;background:#fff;box-shadow:none;overflow-wrap:break-word}.masthead,.event-meta,.summary,table,.closing{width:100%;max-width:100%;min-width:0}.masthead{column-gap:10px;align-items:center;grid-template-columns:64px minmax(0,1fr)}.logo{width:48px;height:48px;max-width:48px;max-height:48px;min-width:48px;min-height:48px;object-fit:contain;object-position:center;overflow:hidden;border:1px solid #b49351;border-radius:50%}.summary{flex-wrap:wrap}.summary-label{min-width:0;overflow-wrap:anywhere}.event-meta span{min-width:0;overflow-wrap:anywhere}} @media print{.print-toolbar{display:none!important}@page{size:A4 portrait;margin:12mm}html,body{width:auto!important;max-width:none!important;overflow:visible!important}body{margin:0!important;padding:0!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.masthead{display:grid!important;grid-template-columns:64px minmax(0,1fr)!important;align-items:center!important;column-gap:10px!important;overflow:visible!important;break-inside:avoid;page-break-inside:avoid}.logo{display:block!important;width:48px!important;height:48px!important;min-width:48px!important;min-height:48px!important;max-width:48px!important;max-height:48px!important;object-fit:contain!important;object-position:center!important;justify-self:center!important;overflow:hidden!important;border:1px solid #b49351!important;border-radius:50%!important}.event-meta,th,tbody tr:nth-child(even){-webkit-print-color-adjust:exact;print-color-adjust:exact}}
 </style></head><body><div class="print-toolbar"><button class="print-button" type="button" onclick="window.focus();window.print()">Imprimir / Guardar PDF</button></div>
 <header class="masthead"><img class="logo" src="${esc(logoUrl)}" alt="Símbolo Seichin Dojo"><div class="brand-copy"><p class="brand">SEICHIN DOJO</p><div class="document-label">Lista oficial de participantes</div><h1 class="event-title">${eventName}</h1><div class="subtitle">Relação de atletas inscritos</div></div></header>
 <section class="event-meta"><span><strong>Data:</strong> ${datePT(event.date)}</span>${event.type?`<span><strong>Tipo:</strong> ${esc(event.type)}</span>`:""}${event.location?`<span><strong>Local:</strong> ${esc(event.location)}</span>`:""}${event.modality?`<span><strong>Modalidade:</strong> ${esc(event.modality)}</span>`:""}</section>
 <div class="summary"><span class="summary-label">Inscrições confirmadas</span><span class="summary-count"><strong>${participants.length}</strong> participantes</span></div>
 <table><colgroup><col style="width:8%"><col style="width:32%"><col style="width:10%">${showWeight?'<col style="width:16%">':''}<col style="width:${showWeight?34:50}%"></colgroup><thead><tr><th class="number">N.º</th><th>Nome do participante</th><th class="age">Idade</th>${showWeight?"<th class='weight'>Peso</th>":""}<th class="belt">Graduação</th></tr></thead><tbody>${rows}</tbody></table>
 <footer class="closing"><span>Seichin Dojo · Documento de apoio à organização</span><span>Emitido em ${datePT(today())}</span></footer>
 </body></html>`;
 printWindow.document.open();printWindow.document.write(html);printWindow.document.close();
}
