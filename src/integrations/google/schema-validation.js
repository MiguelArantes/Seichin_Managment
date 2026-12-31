export function validateSheetHeaders(name,actual,expected){
 const found=Array.isArray(actual)?actual:[];
 if(found.length===0)return {valid:false,empty:true};
 const valid=found.length===expected.length&&expected.every((header,index)=>found[index]===header);
 if(!valid)throw new Error(`A folha "${name}" não corresponde à estrutura esperada. Não foram alterados dados. Cria uma folha de dados nova ou pede apoio ao administrador.`);
 return {valid:true,empty:false};
}
