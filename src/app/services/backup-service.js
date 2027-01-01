import {localDate,today} from "../utils.js";
import {createSpreadsheetBackup} from "../../integrations/google/drive.js";

export async function maybeCreateScheduledBackup(db,meta){
 const settings=await db.get("meta","backup-settings");
 const dueDay=Math.min(28,Math.max(1,Number(settings?.day)||8));
 const now=localDate();
 if(now.day<dueDay||!meta?.spreadsheetId||!meta?.folderId)return null;
 if(meta.accessRole==="reader")return null;
 const stamp=today();
 return createSpreadsheetBackup(meta.spreadsheetId,meta.folderId,stamp);
}
