import {renderShell} from "./shell.js";
import {generateMissingDebts} from "../domain/dojo.js";
renderShell(document.querySelector("#app"));
generateMissingDebts().catch(error=>console.error("Debt catch-up failed",error));
if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.error));
