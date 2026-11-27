import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

// Run against a local demo server and a dedicated Chrome remote-debugging session.
const port = Number(process.argv[2] || 3110);
const debugPort = Number(process.argv[3] || 9317);
const origin = "http://127.0.0.1:" + port;
const output = await mkdtemp(path.join(tmpdir(), "nexora-analytics-qa-"));
const targets = await (await fetch("http://127.0.0.1:" + debugPort + "/json/list")).json();
const target = targets.find(t => t.type === "page" && t.url.startsWith(origin));
assert.ok(target, "Open the local application in the dedicated Chrome session");
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve,reject) => {ws.onopen=resolve;ws.onerror=reject;});
let nextId=0;
const pending=new Map(), errors=[];
ws.onmessage = event => {
  const msg=JSON.parse(event.data);
  if(msg.method==="Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
  if(!msg.id) return;
  const job=pending.get(msg.id);
  pending.delete(msg.id);
  if(msg.error) job.reject(new Error(msg.error.message)); else job.resolve(msg.result);
};
function call(method,params={}) {
  const id=++nextId;
  return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
}
async function evaluate(expression) {
  const result=await call("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});
  if(result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(expression) {
  for(let i=0;i<180;i++){if(await evaluate("Boolean("+expression+")")) return;await sleep(150);}
  throw new Error("Timed out waiting for "+expression);
}
async function capture(name) {
  const {data}=await call("Page.captureScreenshot",{format:"png"});
  await writeFile(path.join(output,name+".png"),Buffer.from(data,"base64"));
}
async function size(width,height){
  await call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
  await sleep(200);
  const widths=await evaluate("({doc:document.documentElement.scrollWidth,viewport:innerWidth})");
  assert.ok(widths.doc<=widths.viewport+1, "Page overflows at "+width+"px: "+widths.doc);
}
async function clickButton(label){
  const selector="Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==="+JSON.stringify(label)+")";
  await until("("+selector+") && !("+selector+").disabled");
  await evaluate(selector+".click()");
}
async function select(label,value){
  await evaluate("(()=>{const el=document.querySelector('select[aria-label="+JSON.stringify(label)+"]');el.value="+JSON.stringify(value)+";el.dispatchEvent(new Event('change',{bubbles:true}));})()");
}
try {
  await call("Runtime.enable");await call("Page.enable");
  await call("Browser.setDownloadBehavior",{behavior:"allow",downloadPath:output});
  await call("Page.navigate",{url:origin+"/#dashboard"});
  await until("document.querySelector('.signin,.nx-metrics')");
  if(await evaluate("!!document.querySelector('.signin')")) await clickButton("Open demo workspace");
  await until("document.querySelector('.nx-metrics')");
  await size(1440,1000);
  await until("document.querySelector('.recharts-line-curve')");
  assert.ok(await evaluate("Number(document.querySelector('.nx-metrics strong').textContent)>=100"));
  await capture("desktop-dashboard");
  await select("Dashboard department","DEP-001");
  await until("document.querySelector('.nx-metrics strong').textContent==='10'");
  await select("Trend metric","KPI");await select("Department comparison metric","Headcount");
  await select("Dashboard department","");
  await size(768,1024);await capture("tablet-dashboard");
  await size(390,844);await capture("mobile-dashboard");
  await clickButton("View reports");await until("document.querySelector('.nx-reporttable')");
  await size(390,844);await capture("mobile-reports");
  await size(1440,1000);await capture("desktop-reports");
  await clickButton("Excel");await clickButton("PDF");
  for(const ext of [".xlsx",".pdf"]){
    let name;
    for(let i=0;i<200;i++){name=(await readdir(output)).find(s=>s.endsWith(ext));if(name)break;await sleep(150);}
    assert.ok(name,ext+" download completed");
    const bytes=await readFile(path.join(output,name));
    assert.ok(bytes.length>3000);
    assert.equal(bytes.subarray(0,ext===".pdf"?4:2).toString(),ext===".pdf"?"%PDF":"PK");
  }
  await call("Emulation.setEmulatedMedia",{media:"print"});
  assert.ok(await evaluate("getComputedStyle(document.querySelector('.nx-printrows')).display==='table-row-group'"));
  await call("Emulation.setEmulatedMedia",{media:"screen"});
  const routes=await evaluate("Array.from(document.querySelectorAll('.rail nav a')).map(a=>({hash:a.hash,title:a.textContent.trim()}))");
  for(const width of [1440,390]){
    await size(width,width===390?844:1000);
    for(const route of routes){
      if(width===390) await evaluate("document.querySelector('.mobileToggle').click()");
      await evaluate("document.querySelector('.rail nav a[href="+JSON.stringify(route.hash)+"]').click()");
      await until("document.querySelector('.topbar strong')?.textContent==="+JSON.stringify(route.title));
      await until("document.querySelector('main h1, main h2')");
    }
  }
  assert.deepEqual(errors,[],"JavaScript exceptions");
  console.log("Dashboard filters, 3 viewport widths, reports, Excel, PDF, print and "+routes.length+" navigation links on desktop/mobile passed. Output: "+output);
} finally {
  ws.close();
}
