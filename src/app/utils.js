// Small, pure helpers shared by application UI modules.
export const escapeHtml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const today=()=>new Date().toISOString().slice(0,10);
export const localDate=()=>{const d=new Date();return {year:d.getFullYear(),month:d.getMonth()+1,day:d.getDate()};};
