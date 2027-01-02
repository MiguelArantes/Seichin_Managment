import * as db from "../../data/repository.js";
import {today} from "../utils.js";
import {applyPayment} from "../../domain/dojo.js";
import {isValidDebtPeriod,isValidISODate,adjustPaymentAllocation} from "../../domain/financial-rules.js";

const $=(selector,root=document)=>root.querySelector(selector);

function paymentKindLabel(kind){
 if(kind==="monthly")return "Mensalidade";
 if(kind==="annual")return "Anuidade";
 return "Outro";
}

async function openPaymentEditor(root,paymentId){
 const payment=await db.get("payments",paymentId);
 const form=$("#payment-edit-form",root);
 if(!payment||!form)return;

 const student=await db.get("students",payment.studentId);
 form.dataset.paymentId=payment.id;
 form.elements.studentName.value=student?.name||"Aluno";
 form.elements.paymentLabel.value=paymentKindLabel(payment.kind)+" · "+(payment.period||"Crédito");
 form.elements.date.value=payment.date||today();
 form.elements.method.value=payment.method||"Outro";
 form.elements.amount.value=Number(payment.amount||0).toFixed(2);
 form.elements.invoiceNumber.value=payment.invoiceNumber||"";
 form.elements.note.value=payment.note||"";
 form.elements.invoiceIssued.checked=payment.invoiceIssued===true;
 $("#payment-edit-dialog",root).showModal();
}

function validateEditedPayment(form){
 const amount=Number(form.elements.amount.value);
 if(!Number.isFinite(amount)||amount<=0)throw new Error("Indica um valor válido.");
 const date=form.elements.date.value;
 if(!isValidISODate(date))throw new Error("Indica uma data de pagamento válida.");
 return {amount,date};
}

async function buildPaymentEditWrites(previous,form,amount,date){
 const writes=[];
 const delta=amount-Number(previous.amount||0);
 const isAllocatedDebt=previous.kind==="monthly"||previous.kind==="annual";

 if(Math.abs(delta)>0.000001&&isAllocatedDebt){
  const debts=await db.all("debts");
  const debt=debts.find(item=>
   item.studentId===previous.studentId&&
   item.kind===previous.kind&&
   item.period===previous.period&&
   item.status!=="annulled"
  );
  const creditKey="credit:"+previous.studentId;
  const credit=await db.get("settings",creditKey);
  const adjusted=adjustPaymentAllocation(debt,credit?.credit,delta);

  if(debt&&adjusted.debt)writes.push({table:"debts",value:adjusted.debt});
  if(adjusted.credit>0.000001||credit){
   writes.push({
    table:"settings",
    value:{id:creditKey,studentId:previous.studentId,credit:adjusted.credit}
   });
  }
 }

 writes.push({
  table:"payments",
  value:{
   ...previous,
   amount,
   date,
   method:form.elements.method.value,
   note:form.elements.note.value.trim(),
   invoiceIssued:form.elements.invoiceIssued.checked,
   invoiceNumber:form.elements.invoiceNumber.value.trim()
  }
 });
 return writes;
}

async function saveEditedPayment(root,form){
 const previous=await db.get("payments",form.dataset.paymentId);
 if(!previous)throw new Error("Não foi possível encontrar o pagamento.");
 const {amount,date}=validateEditedPayment(form);
 const writes=await buildPaymentEditWrites(previous,form,amount,date);
 await db.putMany(writes);
 $("#payment-edit-dialog",root).close();
}

function bindPaymentEditing(root,{render}){
 root.querySelectorAll("[data-edit-payment]").forEach(button=>{
  button.addEventListener("click",async()=>{
   try{
    await openPaymentEditor(root,button.dataset.editPayment);
   }catch(error){
    alert(error?.message||"Não foi possível abrir o pagamento.");
   }
  });
 });

 $("#payment-edit-form",root)?.addEventListener("submit",async event=>{
  if(event.submitter?.value==="cancel")return;
  event.preventDefault();
  try{
   await saveEditedPayment(root,event.currentTarget);
   await render(root);
  }catch(error){
   alert(error.message||"Não foi possível guardar as alterações.");
  }
 });
}

function bindDebtActions(root,{render}){
 root.querySelectorAll("[data-pay-debt]").forEach(button=>{
  button.onclick=async()=>{
   const debt=await db.get("debts",button.dataset.payDebt);
   if(!debt)return;
   const form=$("#payment-form",root);
   if(!form)return;
   form.elements.studentId.value=debt.studentId;
   form.elements.kind.value=debt.kind;
   form.elements.period.value=debt.period;
   form.elements.amount.value=Math.max(0,Number(debt.amount)-Number(debt.paid||0)).toFixed(2);
   form.scrollIntoView({behavior:"smooth",block:"start"});
  };
 });

 root.querySelectorAll("[data-annul-debt]").forEach(button=>{
  button.onclick=async()=>{
   const debt=await db.get("debts",button.dataset.annulDebt);
   if(!debt||!confirm("Anular este valor a pagar?"))return;
   await db.put("debts",{...debt,status:"annulled"});
   await render(root);
  };
 });

 root.querySelectorAll("[data-delete-debt]").forEach(button=>{
  button.onclick=async()=>{
   if(await db.remove("debts",button.dataset.deleteDebt))await render(root);
  };
 });
}

function updateFinanceOperation(root,operation){
 const isDebt=operation==="debt";
 const form=$("#payment-form",root);
 $("#finance-form-title",root).textContent=isDebt?"Registar valor a pagar":"Registar valor recebido";
 $("#finance-submit",root).textContent=isDebt?"Guardar valor a pagar":"Guardar valor recebido";
 $("#finance-date-label",root).hidden=isDebt;
 $("#finance-method-label",root).hidden=isDebt;
 $("#invoice-issued-field",root).hidden=isDebt;
 $("#invoice-number-field",root).hidden=isDebt;
 form.elements.date.required=!isDebt;
 updatePeriodLabel(root,form.elements.kind.value);
}

function updatePeriodLabel(root,kind){
 $("#finance-period-label",root).firstChild.textContent=
  kind==="other"?"Descrição":"Período (mensal: AAAA-MM; anual: AAAA)";
}

async function saveDebtFromForm(data){
 if(!isValidDebtPeriod(data.kind,data.period)){
  if(data.kind==="monthly")throw new Error("Indica o mês no formato AAAA-MM.");
  if(data.kind==="annual")throw new Error("Indica o ano no formato AAAA.");
 }
 const period=data.kind==="other"?(data.period||data.note||today()):data.period;
 await db.put("debts",{
  studentId:data.studentId,
  kind:data.kind,
  period,
  amount:Number(data.amount),
  paid:0,
  status:"open",
  createdAt:today()
 });
}

function bindNewPaymentForm(root,{render}){
 const form=$("#payment-form",root);
 $("#finance-operation",root)?.addEventListener("change",event=>{
  updateFinanceOperation(root,event.target.value);
 });
 form?.elements.kind.addEventListener("change",event=>{
  updatePeriodLabel(root,event.target.value);
 });
 form?.addEventListener("submit",async event=>{
  event.preventDefault();
  try{
   const data=Object.fromEntries(new FormData(event.currentTarget));
   if(data.operation==="debt"){
    await saveDebtFromForm(data);
    alert("Valor a pagar registado.");
   }else{
    form.dataset.pendingPaymentId ||= db.uuid();
    await applyPayment({...data,paymentId:form.dataset.pendingPaymentId});
    alert("Valor recebido registado.");
   }
   await render(root);
  }catch(error){
   alert(error.message||"Não foi possível guardar a operação.");
  }
 });
}

export function bindFinanceHandlers(root,{render}){
 bindPaymentEditing(root,{render});
 bindDebtActions(root,{render});
 bindNewPaymentForm(root,{render});
}
