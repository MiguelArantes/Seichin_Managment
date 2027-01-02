import {escapeHtml as esc,today} from "./utils.js";
import {datePT} from "../domain/formatters.js";

export function printDojoRoster(title,subtitle,rows,headers){
 const printWindow=window.open("","_blank");
 if(!printWindow){alert("O navegador bloqueou a janela de impressão. Permite janelas de pop-up para esta aplicação e tenta novamente.");return;}
 const logoUrl=new URL("./assets/seichin-logo.webp",window.location.href).href;
 const head=headers.map(h=>"<th>"+esc(h)+"</th>").join("");
 const columnWidth=header=>{
  const value=String(header).toLocaleLowerCase("pt-PT");
  if(value.includes("nome"))return 27;
  if(value.includes("modalidade"))return 23;
  if(value.includes("graduação")||value.includes("graduacao"))return 23;
  if(value.includes("última")||value.includes("ultima"))return 24;
  if(value.includes("tempo"))return 19;
  if(value.includes("inscrição")||value.includes("inscricao"))return 18;
  if(value.includes("idade"))return 9;
  return 20;
 };
 const widths=headers.map(columnWidth);
 const widthTotal=widths.reduce((sum,width)=>sum+width,0);
 const colgroup='<col style="width:7%">'+widths.map(width=>'<col style="width:'+((width/widthTotal)*93).toFixed(2)+'%">').join("");
 const body=rows.map((values,index)=>"<tr><td class='number'>"+(index+1)+"</td>"+values.map(value=>"<td>"+esc(value??"—")+"</td>").join("")+"</tr>").join("");
 const html=`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Seichin Dojo</title><style>
 @page{size:A4 portrait;margin:12mm 12mm 15mm}
 *{box-sizing:border-box}
 html,body{width:100%;max-width:100%;margin:0;padding:0;overflow:visible}
 body{font-family:Arial,Helvetica,sans-serif;color:#24211d;font-size:10pt;background:#fff}
 .masthead{display:grid;grid-template-columns:64px minmax(0,1fr);align-items:center;column-gap:12px;width:100%;min-width:0;padding:0 0 10px;border-bottom:3px solid #b49351;break-inside:avoid;page-break-inside:avoid}
 .logo{display:block;width:48px;height:48px;max-width:48px;max-height:48px;min-width:48px;min-height:48px;object-fit:contain;object-position:center;align-self:center;justify-self:center;overflow:hidden;border:1px solid #b49351;border-radius:50%}
 .brand{font-size:10pt;letter-spacing:3px;font-weight:800;color:#28231c;margin:0 0 5px}
 .brand-copy{min-width:0;flex:1}
 .document-label{font-size:8pt;letter-spacing:1.6px;text-transform:uppercase;color:#9a7a3d;font-weight:700}
 .event-title{font-family:Georgia,'Times New Roman',serif;font-size:21pt;line-height:1.08;font-weight:700;margin:4px 0 3px;color:#211e19;overflow-wrap:break-word;word-break:normal;hyphens:none}
 .subtitle{font-size:9pt;color:#6d665c;letter-spacing:.3px;overflow-wrap:anywhere}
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
 .number{width:8%;text-align:center;color:#8b754c}
 th.number{text-align:center}
 .closing{margin-top:16px;padding-top:8px;border-top:1px solid #d8cfbd;color:#8b8377;font-size:7.5pt;display:flex;flex-wrap:wrap;justify-content:space-between;gap:5px 10px;max-width:100%}.closing span:first-child{flex:1 1 58%}.closing span:last-child{flex:0 1 auto;text-align:right}
 @page{@bottom-right{content:'SEICHIN DOJO  ·  ' counter(page);font-family:Arial,Helvetica,sans-serif;font-size:8pt;color:#8b8377}}
 .print-toolbar{position:relative;z-index:10;display:flex;justify-content:flex-end;width:100%;padding:10px 0;margin:0 0 12px;background:#fff}
 .print-button{appearance:none;border:0;border-radius:8px;background:#29251f;color:#fff;width:100%;min-height:52px;padding:12px 18px;font:700 15px Arial,Helvetica,sans-serif;cursor:pointer}
 
 @media screen{html{background:#e9e6df;min-height:100%;width:100%}body{display:block;width:100%;max-width:none;min-height:100vh;margin:0;padding:16px;background:#fff;box-shadow:none;overflow-wrap:break-word}.masthead,.event-meta,.summary,table,.closing{width:100%;max-width:100%;min-width:0}.masthead{column-gap:10px;align-items:center;grid-template-columns:64px minmax(0,1fr)}.logo{width:48px;height:48px;max-width:48px;max-height:48px;min-width:48px;min-height:48px;object-fit:contain;object-position:center;overflow:hidden;border:1px solid #b49351;border-radius:50%}.summary{flex-wrap:wrap}.summary-label{min-width:0;overflow-wrap:anywhere}.event-meta span{min-width:0;overflow-wrap:anywhere}} @media print{.print-toolbar{display:none!important}@page{size:A4 portrait;margin:12mm}html,body{width:auto!important;max-width:none!important;overflow:visible!important}body{margin:0!important;padding:0!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.masthead{display:grid!important;grid-template-columns:64px minmax(0,1fr)!important;align-items:center!important;column-gap:10px!important;overflow:visible!important;break-inside:avoid;page-break-inside:avoid}.logo{display:block!important;width:48px!important;height:48px!important;min-width:48px!important;min-height:48px!important;max-width:48px!important;max-height:48px!important;object-fit:contain!important;object-position:center!important;justify-self:center!important;overflow:hidden!important;border:1px solid #b49351!important;border-radius:50%!important}.event-meta,th,tbody tr:nth-child(even){-webkit-print-color-adjust:exact;print-color-adjust:exact}}
 </style></head><body><div class="print-toolbar"><button class="print-button" type="button" onclick="window.focus();window.print()">Imprimir / Guardar PDF</button></div><header class="masthead"><img class="logo" src="${esc(logoUrl)}" alt="Símbolo Seichin Dojo"><div class="brand-copy"><p class="brand">SEICHIN DOJO</p><div class="document-label">Documento de gestão</div><h1 class="event-title">${esc(title)}</h1><div class="subtitle">${esc(subtitle)}</div></div></header><section class="event-meta"><span><strong>Data de emissão:</strong> ${datePT(today())}</span><span><strong>Tipo:</strong> Lista de gestão</span></section><div class="summary"><span class="summary-label">Registos apresentados</span><span class="summary-count"><strong>${rows.length}</strong> registos</span></div><table><colgroup>${colgroup}</colgroup><thead><tr><th class="number">N.º</th>${head}</tr></thead><tbody>${body}</tbody></table><footer class="closing"><span>Seichin Dojo · Documento de apoio à organização</span><span>Emitido em ${datePT(today())}</span></footer></body></html>`;
 printWindow.document.open();printWindow.document.write(html);printWindow.document.close();
}
