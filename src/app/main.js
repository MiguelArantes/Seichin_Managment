import {renderShell} from "./shell.js";
import {generateMissingDebts} from "../domain/dojo.js";
renderShell(document.querySelector("#app"));

if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",async()=>{try{const registration=await navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"});await registration.update();}catch(error){console.error("Service worker update failed",error);}});
