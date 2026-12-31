import {localDate} from "../utils.js";

export async function maybeCreateScheduledBackup(db){
 const settings=await db.get("meta","backup-settings");
 const dueDay=Math.min(28,Math.max(1,Number(settings?.day)||8));
 const now=localDate();
 if(now.day<dueDay)return null;
 const id=`${now.year}-${String(now.month).padStart(2,"0")}`;
 if(await db.getAutomaticBackup(id))return null;
 return db.createAutomaticBackup(id);
}
