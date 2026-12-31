import {escapeHtml as esc,today} from "./utils.js";
import {datePT} from "../domain/formatters.js";
import * as db from "../data/repository.js";

export function printDojoRoster(title,subtitle,rows,headers){
 const printWindow=window.open("","_blank");
 if(!printWindow){alert("O navegador bloqueou a janela de impressão. Permite janelas de pop-up para esta aplicação e tenta novamente.");return;}
 const logoUrl=new URL("./assets/seichin-logo.webp",window.location.href).href;
 const head=headers.map(h=>"<th>"+esc(h)+"</th>").join("");
 const body=rows.map((values,index)=>"<tr><td class='number'>"+(index+1)+"</td>"+values.map(value=>"<td>"+esc(value??"—")+"</td>").join("")+"</tr>").join("");
 const html="<!doctype html><html lang='pt-PT'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>"+esc(title)+" · Seichin Dojo</title><style>@page{size:A4;margin:17mm 16mm 19mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#24211d;margin:0;font-size:10.5pt;background:#fff}.masthead{display:flex;align-items:center;gap:17px;padding:0 0 15px;border-bottom:3px solid #b49351}.logo{width:76px;height:76px;object-fit:contain;flex:0 0 76px}.brand{font-size:10pt;letter-spacing:3.2px;font-weight:800;color:#28231c;margin:0 0 5px}.document-label{font-size:8pt;letter-spacing:1.8px;text-transform:uppercase;color:#9a7a3d;font-weight:700}.event-title{font-family:Georgia,'Times New Roman',serif;font-size:24pt;line-height:1.12;font-weight:700;margin:5px 0 3px;color:#211e19}.subtitle{font-size:9pt;color:#6d665c;letter-spacing:.5px}.event-meta{display:flex;flex-wrap:wrap;gap:7px 18px;margin:17px 0 0;padding:12px 14px;background:#f7f4ed;border-left:3px solid #b49351;font-size:9pt;color:#514a40}.event-meta strong{color:#28231c;font-weight:700}.summary{display:flex;align-items:center;justify-content:space-between;margin:19px 0 9px}.summary-label{font-size:8pt;text-transform:uppercase;letter-spacing:1.4px;color:#81796c;font-weight:700}.summary-count{font-size:10pt;color:#3b352c}.summary-count strong{font-size:16pt;color:#9a793b;margin-right:4px}table{width:100%;border-collapse:collapse;table-layout:auto}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}th{background:#29251f;color:#f8f5ee;padding:10px 11px;text-align:left;font-size:8pt;letter-spacing:1.1px;text-transform:uppercase;font-weight:700}td{padding:9px 11px;border-bottom:1px solid #e8e3d9;font-size:9.5pt;vertical-align:middle}tbody tr:nth-child(even){background:#faf9f6}.number{width:9%;text-align:center;color:#8b754c}th.number{text-align:center}.closing{margin-top:24px;padding-top:10px;border-top:1px solid #d8cfbd;color:#8b8377;font-size:8pt;display:flex;justify-content:space-between;gap:12px}@page{@bottom-right{content:'SEICHIN DOJO  ·  ' counter(page);font-family:Arial,Helvetica,sans-serif;font-size:8pt;color:#8b8377}}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.event-meta,th,tbody tr:nth-child(even){-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><header class='masthead'><img class='logo' src='"+esc(logoUrl)+"' alt='Símbolo Seichin Dojo'><div><p class='brand'>SEICHIN DOJO</p><div class='document-label'>Documento de gestão</div><h1 class='event-title'>"+esc(title)+"</h1><div class='subtitle'>"+esc(subtitle)+"</div></div></header><section class='event-meta'><span><strong>Data de emissão:</strong> "+datePT(today())+"</span><span><strong>Tipo:</strong> Lista de gestão</span></section><div class='summary'><span class='summary-label'>Registos apresentados</span><span class='summary-count'><strong>"+rows.length+"</strong> registos</span></div><table><thead><tr><th class='number'>N.º</th>"+head+"</tr></thead><tbody>"+body+"</tbody></table><footer class='closing'><span>Seichin Dojo · Documento de apoio à organização</span><span>Emitido em "+datePT(today())+"</span></footer><script>window.onload=function(){setTimeout(function(){window.focus();window.print();},350);};<\\/script></body></html>";
 printWindow.document.open();printWindow.document.write(html);printWindow.document.close();
}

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
 const rows=participants.map((p,i)=>`<tr><td class="number">${i+1}</td><td class="participant-name">${esc(p.name)}</td><td class="age">${p.age===null?"—":p.age}</td>${showWeight?`<td class="weight">${p.weightKg?esc(p.weightKg)+" kg":"—"}</td>`:""}<td>${esc(p.belt)}</td></tr>`).join("");
 const logoUrl=new URL("./assets/seichin-logo.webp",window.location.href).href;
 const eventName=esc(event.name||"Competição");
 const html=`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${eventName} · Seichin Dojo</title><style>
 @page{size:A4;margin:17mm 16mm 19mm}
 *{box-sizing:border-box}
 body{font-family:Arial,Helvetica,sans-serif;color:#24211d;margin:0;font-size:10.5pt;background:#fff}
 .masthead{display:flex;align-items:center;gap:17px;padding:0 0 15px;border-bottom:3px solid #b49351}
 .logo{width:76px;height:76px;object-fit:contain;flex:0 0 76px}
 .brand{font-size:10pt;letter-spacing:3.2px;font-weight:800;color:#28231c;margin:0 0 5px}
 .document-label{font-size:8pt;letter-spacing:1.8px;text-transform:uppercase;color:#9a7a3d;font-weight:700}
 .event-title{font-family:Georgia,"Times New Roman",serif;font-size:24pt;line-height:1.12;font-weight:700;margin:5px 0 3px;color:#211e19}
 .subtitle{font-size:9pt;color:#6d665c;letter-spacing:.5px}
 .event-meta{display:flex;flex-wrap:wrap;gap:7px 18px;margin:17px 0 0;padding:12px 14px;background:#f7f4ed;border-left:3px solid #b49351;font-size:9pt;color:#514a40}
 .event-meta strong{color:#28231c;font-weight:700}
 .summary{display:flex;align-items:center;justify-content:space-between;margin:19px 0 9px}
 .summary-label{font-size:8pt;text-transform:uppercase;letter-spacing:1.4px;color:#81796c;font-weight:700}
 .summary-count{font-size:10pt;color:#3b352c}
 .summary-count strong{font-size:16pt;color:#9a793b;margin-right:4px}
 table{width:100%;border-collapse:collapse;table-layout:fixed}
 thead{display:table-header-group}
 tr{break-inside:avoid;page-break-inside:avoid}
 th{background:#29251f;color:#f8f5ee;padding:10px 11px;text-align:left;font-size:8pt;letter-spacing:1.1px;text-transform:uppercase;font-weight:700}
 td{padding:9px 11px;border-bottom:1px solid #e8e3d9;font-size:9.5pt;vertical-align:middle}
 tbody tr:nth-child(even){background:#faf9f6}
 .number{width:9%;text-align:center;color:#8b754c}
 .age{width:15%;text-align:center;font-variant-numeric:tabular-nums}
 th.number,th.age{text-align:center}
 .participant-name{font-weight:600}
 th:last-child,td:last-child{width:25%}
 .closing{margin-top:24px;padding-top:10px;border-top:1px solid #d8cfbd;color:#8b8377;font-size:8pt;display:flex;justify-content:space-between;gap:12px}
 @page{@bottom-right{content:"SEICHIN DOJO  ·  " counter(page);font-family:Arial,Helvetica,sans-serif;font-size:8pt;color:#8b8377}}
 @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.event-meta,th,tbody tr:nth-child(even){-webkit-print-color-adjust:exact;print-color-adjust:exact}}
 </style></head><body>
 <header class="masthead"><img class="logo" src="${esc(logoUrl)}" alt="Símbolo Seichin Dojo"><div><p class="brand">SEICHIN DOJO</p><div class="document-label">Lista oficial de participantes</div><h1 class="event-title">${eventName}</h1><div class="subtitle">Relação de atletas inscritos</div></div></header>
 <section class="event-meta"><span><strong>Data:</strong> ${datePT(event.date)}</span>${event.type?`<span><strong>Tipo:</strong> ${esc(event.type)}</span>`:""}${event.location?`<span><strong>Local:</strong> ${esc(event.location)}</span>`:""}${event.modality?`<span><strong>Modalidade:</strong> ${esc(event.modality)}</span>`:""}</section>
 <div class="summary"><span class="summary-label">Inscrições confirmadas</span><span class="summary-count"><strong>${participants.length}</strong> participantes</span></div>
 <table><thead><tr><th class="number">N.º</th><th>Nome do participante</th><th class="age">Idade</th>${showWeight?"<th class=\"weight\">Peso</th>":""}<th>Graduação</th></tr></thead><tbody>${rows}</tbody></table>
 <footer class="closing"><span>Seichin Dojo · Documento de apoio à organização</span><span>Emitido em ${datePT(today())}</span></footer>
 <script>window.onload=()=>setTimeout(()=>{window.focus();window.print();},350);<\/script></body></html>`;
 printWindow.document.open();printWindow.document.write(html);printWindow.document.close();
}
