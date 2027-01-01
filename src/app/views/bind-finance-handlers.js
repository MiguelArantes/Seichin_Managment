import * as db from "../../data/repository.js";
import {today} from "../utils.js";
import {applyPayment} from "../../domain/dojo.js";
import {isValidDebtPeriod,isValidISODate,adjustPaymentAllocation} from "../../domain/financial-rules.js";

const $=(selector,root=document)=>root.querySelector(selector);

export function bindFinanceHandlers(root,{render}){
 root.querySelectorAll("[data-edit-payment]").forEach(button=>button.addEventListener("click",async()=>{
  const payment=await db.get("payments",button.dataset.editPayment),form=$("#payment-edit-form",root);
  if(!payment||!form)return;
  form.dataset.paymentId=payment.id;
  const student=await db.get("students",payment.studentId);
  form.elements.studentName.value=student?.name||"Aluno";
  form.elements.paymentLabel.value=(payment.kind==="monthly"?"Mensalidade":payment.kind==="annual"?"Anuidade":"Outro")+" · "+(payment.period||"Crédito");
  form.elements.date.value=payment.date||today();
  form.elements.method.value=payment.method||"Outro";
  form.elements.amount.value=Number(payment.amount||0).toFixed(2);
  form.elements.invoiceNumber.value=payment.invoiceNumber||"";
  form.elements.note.value=payment.note||"";
  form.elements.invoiceIssued.checked=payment.invoiceIssued===true;
  $("#payment-edit-dialog",root).showModal();
 }));
 $("#payment-edit-form",root)?.addEventListener("submit",async event=>{
  if(event.submitter?.value==="cancel")return;
  event.preventDefault();
  const form=event.currentTarget;
  try{
   const previous=await db.get("payments",form.dataset.paymentId);
   if(!previous)throw new Error("Não foi possível encontrar o pagamento.");
   const amount=Number(form.elements.amount.value);
   if(!Number.isFinite(amount)||amount<=0)throw new Error("Indica um valor válido.");
   const date=form.elements.date.value;
   if(!isValidISODate(date))throw new Error("Indica uma data de pagamento válida.");
   const delta=amount-Number(previous.amount||0);
   const writes=[];
   if(Math.abs(delta)>0.000001&&(previous.kind==="monthly"||previous.kind==="annual")){
    const debt=(await db.all("debts")).find(item=>item.studentId===previous.studentId&&item.kind===previous.kind&&item.period===previous.period&&item.status!=="annulled");
    const key="credit:"+previous.studentId,credit=await db.get("settings",key);
    const adjusted=adjustPaymentAllocation(debt,credit?.credit,delta);
    if(debt&&adjusted.debt)writes.push({table:"debts",value:adjusted.debt});
    if(adjusted.credit>0.000001||credit)writes.push({table:"settings",value:{id:key,studentId:previous.studentId,credit:adjusted.credit}});
   }
   writes.push({table:"payments",value:{...previous,amount,date,method:form.elements.method.value,note:form.elements.note.value.trim(),invoiceIssued:form.elements.invoiceIssued.checked,invoiceNumber:form.elements.invoiceNumber.value.trim()}});
   await db.putMany(writes);
   $("#payment-edit-dialog",root).close();
   await render(root);
  }catch(error){alert(error.message||"Não foi possível guardar as alterações.");}
 });
 root.querySelectorAll("[data-pay-debt]").forEach(button=>button.onclick=async()=>{
  const debt=await db.get("debts",button.dataset.payDebt);if(!debt)return;
  const form=$("#payment-form",root);if(!form)return;
  form.elements.studentId.value=debt.studentId;
  form.elements.kind.value=debt.kind;
  form.elements.period.value=debt.period;
  form.elements.amount.value=Math.max(0,Number(debt.amount)-Number(debt.paid||0)).toFixed(2);
  form.scrollIntoView({behavior:"smooth",block:"start"});
 });
 root.querySelectorAll("[data-annul-debt]").forEach(button=>button.onclick=async()=>{
  const debt=await db.get("debts",button.dataset.annulDebt);
  if(debt&&confirm("Anular este valor a pagar?")){await db.put("debts",{...debt,status:"annulled"});render(root);}
 });
 root.querySelectorAll("[data-delete-debt]").forEach(button=>button.onclick=async()=>{
  if(await db.remove("debts",button.dataset.deleteDebt))render(root);
 });
 $("#finance-operation",root)?.addEventListener("change",event=>{
  const debt=event.target.value==="debt",form=$("#payment-form",root);
  $("#finance-form-title",root).textContent=debt?"Registar valor a pagar":"Registar valor recebido";
  $("#finance-submit",root).textContent=debt?"Guardar valor a pagar":"Guardar valor recebido";
  $("#finance-date-label",root).hidden=debt;
  $("#finance-method-label",root).hidden=debt;
  $("#invoice-issued-field",root).hidden=debt;
  $("#invoice-number-field",root).hidden=debt;
  form.elements.date.required=!debt;
  $("#finance-period-label",root).firstChild.textContent=form.elements.kind.value==="other"?"Descrição":"Período (mensal: AAAA-MM; anual: AAAA)";
 });
 $("#payment-form",root)?.elements.kind.addEventListener("change",event=>{
  $("#finance-period-label",root).firstChild.textContent=event.target.value==="other"?"Descrição":"Período (mensal: AAAA-MM; anual: AAAA)";
 });
 $("#payment-form",root)?.addEventListener("submit",async event=>{
  event.preventDefault();
  try{
   const data=Object.fromEntries(new FormData(event.currentTarget));
   if(data.operation==="debt"){
    if(!isValidDebtPeriod(data.kind,data.period)){
     if(data.kind==="monthly")throw new Error("Indica o mês no formato AAAA-MM.");
     if(data.kind==="annual")throw new Error("Indica o ano no formato AAAA.");
    }
    const period=data.kind==="other"?(data.period||data.note||today()):data.period;
    await db.put("debts",{studentId:data.studentId,kind:data.kind,period,amount:Number(data.amount),paid:0,status:"open",createdAt:today()});
    alert("Valor a pagar registado.");
   }else{
    await applyPayment(data);
    alert("Valor recebido registado.");
   }
   render(root);
  }catch(error){alert(error.message);}
 });
}
