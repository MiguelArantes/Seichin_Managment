import {bindManagementSync} from "./bind-management-sync.js";
import {bindDojoSetup} from "./bind-dojo-setup.js";
import {bindManagementAccess} from "./bind-management-access.js";
import {bindManagementBackups} from "./bind-management-backups.js";

export function bindManagementHandlers(root,api){
 bindManagementSync(root,api);
 bindDojoSetup(root,api);
 bindManagementAccess(root,api);
 bindManagementBackups(root,api);
}
