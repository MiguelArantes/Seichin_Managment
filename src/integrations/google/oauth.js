// Public OAuth client identifier for the Seichin Dojo web application.
export const GOOGLE_CLIENT_ID="808978476237-m9q8isea8vi0qbsa0lovd4njnlbstvou.apps.googleusercontent.com";
// Google Picker requires a browser API key and the numeric Cloud project number.
export const GOOGLE_API_KEY="AIzaSyD0hfYDIEV10PlOi4tl_vm6bTqyirg3W44";
export const GOOGLE_APP_ID="808978476237";
// drive.file limits Drive access to files created or explicitly opened by this app.
const SCOPES="openid email https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.metadata.readonly https://www.googleapis.com/auth/spreadsheets";
let tokenClient,accessToken="";

export function googleConfigured(){return Boolean(GOOGLE_CLIENT_ID&&!GOOGLE_CLIENT_ID.startsWith("CONFIGURE_"));}
export function pickerConfigured(){return googleConfigured()&&GOOGLE_API_KEY&&!GOOGLE_API_KEY.startsWith("CONFIGURE_")&&GOOGLE_APP_ID&&!GOOGLE_APP_ID.startsWith("CONFIGURE_");}
export function initGoogle(onToken){
 if(!googleConfigured())throw new Error("A ligação Google ainda não está preparada.");
 if(!window.google?.accounts?.oauth2)throw new Error("Não foi possível iniciar a ligação Google.");
 tokenClient=window.google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:SCOPES,callback:response=>{
  if(response.error)throw new Error(response.error);
  accessToken=response.access_token;
  onToken?.(accessToken);
 }});
}
export function signInGoogle(prompt="consent"){
 return new Promise((resolve,reject)=>{
  if(!googleConfigured())return reject(new Error("A ligação Google ainda não está configurada."));
  if(!tokenClient)initGoogle();
  tokenClient.callback=response=>{
   if(response.error)return reject(new Error(response.error));
   accessToken=response.access_token;
   resolve(accessToken);
  };
  tokenClient.requestAccessToken({prompt});
 });
}
export function token(){return accessToken;}
