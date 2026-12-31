import test from "node:test";
import assert from "node:assert/strict";
import {extractFolderId} from "../src/integrations/google/drive.js";

test("Google Drive folder ID parser accepts supported link forms",()=>{
 assert.equal(extractFolderId("https://drive.google.com/drive/folders/folder_123"),"folder_123");
 assert.equal(extractFolderId("https://drive.google.com/open?id=folder_123"),"folder_123");
 assert.equal(extractFolderId("folder_123"),"folder_123");
 assert.throws(()=>extractFolderId("not a folder link"),/Cola o link de uma pasta válida/);
});
