import {localDate} from "../utils.js";
import {createSpreadsheetBackup} from "../../integrations/google/drive.js";

export async function maybeCreateScheduledBackup(db,meta){
 const settings=await db.get("meta","backup-settings");
 const dueDay=Math.min(28,Math.max(1,Number(settings?.day)||8));
 const now=localDate();
 if(now.day<dueDay||!meta?.spreadsheetId||!meta?.folderId)return null;
 if(meta.accessRole==="reader")return null;
 const stamp=`${now.year}-${String(now.month).padStart(2,"0")}-${String(now.day).padStart(2,"0")}`;
 return createSpreadsheetBackup(meta.spreadsheetId,meta.folderId,stamp);
}
