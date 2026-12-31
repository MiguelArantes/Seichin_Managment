const $=(selector,root=document)=>root.querySelector(selector);

export function bindFinanceFilters(root){
const applyDebtFilters=()=>{const kind=$("#debt-kind-filter",root)?.value||"all",state=$("#debt-state-filter",root)?.value||"all";root.querySelectorAll(".debt-row").forEach(row=>{const statusMatch=state==="all"||(state==="open"?["open","partial"].includes(row.dataset.status):row.dataset.status===state);row.classList.toggle("hidden",(kind!=="all"&&row.dataset.kind!==kind)||!statusMatch);});};
 $("#debt-kind-filter",root)?.addEventListener("change",applyDebtFilters);$("#debt-state-filter",root)?.addEventListener("change",applyDebtFilters);applyDebtFilters();
 const applyPaymentFilters=()=>{const month=$("#payment-month-filter",root)?.value||"all",invoice=$("#payment-invoice-filter",root)?.value||"all";root.querySelectorAll(".received-payment-row").forEach(row=>row.classList.toggle("hidden",(month!=="all"&&row.dataset.month!==month)||(invoice!=="all"&&row.dataset.invoice!==invoice)));};$("#payment-month-filter",root)?.addEventListener("change",applyPaymentFilters);$("#payment-invoice-filter",root)?.addEventListener("change",applyPaymentFilters);applyPaymentFilters();
}
