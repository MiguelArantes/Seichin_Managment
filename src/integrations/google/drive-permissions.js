import {api} from "./api.js";
export async function googleUser(){
 const data=await api("https://www.googleapis.com/oauth2/v3/userinfo");
 if(!data.email)throw new Error("A Google não devolveu o email da conta.");
 return {email:data.email,name:data.name||""};
}
export async function getFolderOwnerEmail(folderId){
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"?fields=owners(emailAddress)&supportsAllDrives=true");
 return data.owners?.[0]?.emailAddress||"";
}
export async function getFileAccess(fileId){
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(fileId)+"?fields=id,name,mimeType,parents,capabilities(canEdit),owners(emailAddress)&supportsAllDrives=true");
 if(data.mimeType!=="application/vnd.google-apps.spreadsheet")throw new Error("Seleciona a folha Google Sheets do Seichin Dojo.");
 return {id:data.id,name:data.name,parents:data.parents||[],folderId:data.parents?.[0]||"",canEdit:Boolean(data.capabilities?.canEdit),ownerEmail:data.owners?.[0]?.emailAddress||""};
}
export async function getFolderAccess(folderId){
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"?fields=id,name,capabilities(canEdit),owners(emailAddress)&supportsAllDrives=true");
 return {canEdit:Boolean(data.capabilities?.canEdit),ownerEmail:data.owners?.[0]?.emailAddress||""};
}
export async function listFolderPermissions(folderId){
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"/permissions?fields=permissions(id,emailAddress,role,type,displayName)&supportsAllDrives=true");
 return data.permissions||[];
}
export async function grantFolderAccess(folderId,email,role){
 if(!["reader","writer"].includes(role))throw new Error("Permissão inválida.");
 const data=await listFolderPermissions(folderId);
 const existing=(data||[]).find(p=>p.type==="user"&&String(p.emailAddress||"").toLowerCase()===email.toLowerCase());
 if(existing){
  if(existing.role!==role)await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"/permissions/"+encodeURIComponent(existing.id)+"?supportsAllDrives=true",{method:"PATCH",body:JSON.stringify({role})});
  return {...existing,role};
 }
 return api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"/permissions?sendNotificationEmail=true&fields=id,emailAddress,role,type",{method:"POST",body:JSON.stringify({type:"user",role,emailAddress:email})});
}
export async function revokeFolderAccess(folderId,permissionId){
 return api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"/permissions/"+encodeURIComponent(permissionId)+"?supportsAllDrives=true",{method:"DELETE"});
}
export async function alignSpreadsheetAccess(spreadsheetId,email,role){
 if(!["reader","writer"].includes(role))throw new Error("Permissão inválida.");
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions?fields=permissions(id,emailAddress,role,type,permissionDetails)&supportsAllDrives=true");
 const matches=(data.permissions||[]).filter(p=>p.type==="user"&&String(p.emailAddress||"").toLowerCase()===email.toLowerCase());
 const direct=matches.find(p=>!(p.permissionDetails||[]).some(d=>d.inherited));
 if(direct){
  if(direct.role!==role)await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions/"+encodeURIComponent(direct.id)+"?supportsAllDrives=true",{method:"PATCH",body:JSON.stringify({role})});
  return;
 }
 // Folder access is inherited by the spreadsheet; do not create a duplicate permission.
 if(matches.length)return;
 await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions?sendNotificationEmail=true&fields=id,emailAddress,role,type",{method:"POST",body:JSON.stringify({type:"user",role,emailAddress:email})});
}
export async function removeSpreadsheetDirectAccess(spreadsheetId,email){
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions?fields=permissions(id,emailAddress,type,permissionDetails)&supportsAllDrives=true");
 const direct=(data.permissions||[]).filter(p=>p.type==="user"&&String(p.emailAddress||"").toLowerCase()===email.toLowerCase()&&!(p.permissionDetails||[]).some(d=>d.inherited));
 for(const permission of direct)await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions/"+encodeURIComponent(permission.id)+"?supportsAllDrives=true",{method:"DELETE"});
}
