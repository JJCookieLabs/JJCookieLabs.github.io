"use strict";
const $=id=>document.getElementById(id);
const code=$("code"), highlight=$("highlight"), numbers=$("numbers"), output=$("output"), stdin=$("stdin");
const legacyExamples={
 hello:'addm //lumlan//\nlumlan.init()\n\nlumlan.cprint("Hello World!\\n")\n',
 loop:'addm //lumlan//\nlumlan.init()\n\nfor (i:(int)=1,i<=10,i++):{\n    lumlan.cprint("Number: \\f{i}\\n")\n}\n',
 function:'addm //lumlan//\nlumlan.init()\n\nlumlan.defin(name:(string)="square",[x:(int)],return:(int)):{\n    return x*x\n}\nvar result:(int)=function("square",[12])\nlumlan.cprint("Result: \\f{result}\\n")\n',
 math:'addm //lumlan//\naddm //math//\n\n^ No math.init() required for selective loading. ^\nvar value:(float)=from #math# use {function("sqrt",[144])}\nvar pi:(float)=from #math# use {pi}\nlumlan.init()\nlumlan.cprint("sqrt: \\f{value}\\npi: \\f{pi}\\n")\n',
 input:'addm //lumlan//\nlumlan.init()\n\nvar name:(string)\nlumlan.cprint("Your name: ")\nlumlan.cscan(name)\nlumlan.cprint("Hello, \\f{name}!\\n")\n',
 files:'addm //lumlan//\naddm //filemgr//\nlumlan.init()\nfilemgr.init()\n\nfilemgr.write("hello.txt","Hello from a virtual file!\\n")\nvar text:(string)=filemgr.read("hello.txt")\nlumlan.cprint(text)\n',
 class:'addm //lumlan//\nlumlan.init()\n\nlumlan.class(name:(string)="Counter"):{\n    var value:(int)=0\n    lumlan.defin("increment",[],VOID):{\n        self.value++\n    }\n}\nvar c:(Counter)=Counter()\nc.increment()\nc.increment()\nlumlan.cprint("Count: \\f{c.value}\\n")\n'
};
const nativeExamples={
 ...legacyExamples,
 conversions:"addm //lumlan//\nlumlan.init()\n\nvar raw:(string)='{\"name\":\"Lumino\",\"active\":true,\"numbers\":[10,20,30]}'\nvar data:(dct)=raw.dict()\nvar values:(lst)=\"[1,2,3]\".list()\n\nlumlan.cprint(data[\"name\"],\"\\n\")\nlumlan.cprint(data[\"active\"],\"\\n\")\nlumlan.cprint(values[1],\"\\n\")\nlumlan.cprint(\"42\".int()+8)\n",
 function:legacyExamples.function.replace('[x:(int)]','(x:(int))').replace('[12]','(12,)'),
 math:legacyExamples.math.replace('[144]','(144,)'),
 class:legacyExamples.class.replace('[],VOID','(),VOID'),
 bigint:'addm //lumlan//\nlumlan.init()\n\nvar large:(int)=2**256\nlumlan.cprint("\\f{large}\\n")\n',
 os:'addm //OS//\naddm //lumlan//\nlumlan.init()\n\nlumlan.cprint("Platform: \\f{OS.platform()}\\n")\nlumlan.cprint("Workspace: \\f{OS.getcwd()}\\n")\n',
 website:'addm //lumWebsite// as //lw//\nlw.init()\n\nlw.title("My Lumino website")\nlw.navbar():{\n    lw.text("Lumino",24)\n}\nlw.text("Hello World!",32,style:(dct)={"color":"#2563eb","bold":TRUE})\nlw.markdown("## Powered by Lumino\\n- Static HTML\\n- No JavaScript required")\nlw.export("index.html")\n'
};
const currentExamples={...nativeExamples,rescon:'addm //lumlan//\naddm //rescon//\nlumlan.init()\nrescon.init()\nlumlan.cprint(rescon.report(),"\\n")\n'};
let examples=currentExamples;
const DRAFT="jjc_lumino_draft_v1",THEME="jjc_lumino_theme_v1",ENGINE="jjc_lumino_engine_v2",MAX=100000;
function get(key){try{return localStorage.getItem(key);}catch{return null;}}
function set(key,value){try{localStorage.setItem(key,value);return true;}catch{return false;}}
function status(text,kind=""){$("status").textContent=text;$("status").className=kind;}
function escapeHTML(s){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
const tokens=/\^[\s\S]*?(?:\^|$)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[A-Za-z_]\w*\/\/|#[A-Za-z_]\w*#|\b(?:addm|as|from|use|var|const|tmp|global|int|float|string|str|char|byte|bytes|bool|lst|dct|tuple|set|complex|any|void|VOID|TRUE|FALSE|NULL|if|else|switch|case|default|while|for|in|break|continue|pass|return|try|except|finally|raise|assert|enum|lambda|function|class|defin|AND|OR|NOT|BAND|BOR|XOR|BNOT|LSHIFT|RSHIFT)\b|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|==|!=|<=|>=|\/%|\+\+|--|\*\*|[+\-*\/%<>=!]/g;
function color(s){
 let html="",last=0;
 for(const m of s.matchAll(tokens)){
   html+=escapeHTML(s.slice(last,m.index));
   const t=m[0], k=t[0]==="^"?"comment":t[0]==='"'||t[0]==="'"?"str":t.startsWith("//")||t[0]==="#"?"mod":/^\d/.test(t)?"num":/^[A-Za-z_]/.test(t)?"kw":"op";
   html+='<span class="'+k+'">'+escapeHTML(t)+'</span>';last=m.index+t.length;
 }
 return html+escapeHTML(s.slice(last))+"\n";
}
function syncScroll(){highlight.scrollTop=code.scrollTop;highlight.scrollLeft=code.scrollLeft;numbers.scrollTop=code.scrollTop;}
function cursor(){
 const start=code.value.slice(0,code.selectionStart),lines=start.split("\n");
 $("position").textContent="Ln "+lines.length+", Col "+(lines.at(-1).length+1);
}
function refresh(save=true){
 const s=code.value;
 highlight.innerHTML=color(s);
 const n=s.split("\n").length;
 numbers.textContent=Array.from({length:n},(_,i)=>i+1).join("\n");
 $("count").textContent=n+(n===1?" line":" lines");
 if(save)$("dirty").textContent=set(DRAFT,s)?"Saved locally":"Not saved";
 cursor();syncScroll();
}
function replaceSource(s){code.value=s.slice(0,MAX);refresh();code.focus();}
code.value=get(DRAFT)??examples.hello;
code.maxLength=MAX;stdin.maxLength=MAX;
refresh(false);
code.addEventListener("input",()=>refresh());
code.addEventListener("scroll",syncScroll);
for(const event of ["click","keyup","select"])code.addEventListener(event,cursor);
code.addEventListener("keydown",e=>{
 if(e.key==="Tab"&&!e.shiftKey){e.preventDefault();code.setRangeText("    ",code.selectionStart,code.selectionEnd,"end");refresh();}
});
$("examples").onchange=()=>{
 const key=$("examples").value;
 if(examples[key]&&(!code.value.trim()||[...Object.values(legacyExamples),...Object.values(nativeExamples),...Object.values(currentExamples)].includes(code.value)||confirm("Replace the current draft with this example?"))) {
   replaceSource(examples[key]);if(key==="input")stdin.value="Lumino";
 }
 $("examples").value="";
};
$("open").onclick=()=>$("upload").click();
$("upload").onchange=async()=>{
 const file=$("upload").files[0];$("upload").value="";
 if(!file)return;
 if(file.size>MAX){status("File exceeds 100 KB","bad");return;}
 if(code.value.trim()&&!confirm("Replace the current draft with this file?"))return;
 try{replaceSource(await file.text());}catch(e){status(String(e),"bad");}
};
$("download").onclick=()=>{
 const url=URL.createObjectURL(new Blob([code.value],{type:"text/plain;charset=utf-8"}));
 const a=document.createElement("a");a.href=url;a.download="main.lmno";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
if(get(THEME)==="light")document.documentElement.dataset.theme="light";
$("theme").onclick=()=>{const t=document.documentElement.dataset.theme==="light"?"dark":"light";document.documentElement.dataset.theme=t;set(THEME,t);};
$("clear").onclick=()=>{output.textContent="";};
let worker=null,timer=null,runId=0,browserBuild=null,currentEngine="current",generatedHTML="";
const engine=$("engine"),rawRoot="https://raw.githubusercontent.com/JJCookieLabs/JJCookieLabs.github.io/main/Lumino/wasm/";
function selectEngine(value,remember=false){
 if(value==="native"&&!browserBuild)value="legacy";
 currentEngine=value;engine.value=value;
 examples=value==="current"?currentExamples:value==="native"?nativeExamples:legacyExamples;
 const conversions=Array.isArray(browserBuild?.features)&&browserBuild.features.includes("string-conversions");
 for(const option of $("examples").querySelectorAll("[data-native]")){
   option.hidden=value!=="current"&&(value!=="native"||(option.hasAttribute("data-conversions")&&!conversions));
   option.disabled=option.hidden;
 }
 for(const option of $("examples").querySelectorAll("[data-current]")){option.hidden=value!=="current";option.disabled=option.hidden;}
 $("run").disabled=value==="current";$("check").disabled=value==="current";
 $("engine-title").textContent=value==="current"?"LUMINO 2.4.51 · NATIVE LVM / EDITOR":value==="native"?"LUMINO "+browserBuild.engine+" · C++ WEBASSEMBLY":"LUMINO 2.1 · LEGACY PLAYGROUND";
 $("engine-note").textContent=value==="current"?"2.4.51 editor only. Save .lmno and run lumino main.lmno locally. Select an older runtime for browser execution.":value==="native"?"Browser build: tuples, arbitrary-size integers, virtual OS/files and static lumWebsite. "+(conversions?"String conversions available. ":"")+"No desktop DLLs or network server.":"Legacy Python engine. "+(browserBuild?"Choose 2.3 for the C++ browser build.":"The 2.3 browser build is not yet available.");
 if(remember)set(ENGINE,value);
}
engine.onchange=()=>{if(!worker){selectEngine(engine.value,true);clearPreview();}};
async function readManifest(url,raw){
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),6000);
 try{
   const r=await fetch(url,{cache:"no-cache",signal:controller.signal});
   if(!r.ok)return null;
   const m=await r.json();
   if(!["2.3-dev3","2.4.51"].includes(m.engine)||!/^build-\d+$/.test(m.build)||!/^[a-f0-9]{40}$/.test(m.source)||![m.jsSha256,m.wasmSha256].every(x=>/^[a-f0-9]{64}$/.test(x||"")))return null;
   return {...m,raw};
 }catch{return null;}finally{clearTimeout(timeout);}
}
async function discoverBuild(){
 // Pages can lag behind a bot commit. Compare both manifests rather than always selecting the older deployed build.
 const [pages,raw]=await Promise.all([readManifest("Lumino/wasm/manifest.json",false),readManifest(rawRoot+"manifest.json",true)]);
 browserBuild=pages&&raw?(BigInt(raw.build.slice(6))>BigInt(pages.build.slice(6))?raw:pages):(pages||raw);
 engine.querySelector('[value="native"]').disabled=!browserBuild;
 if(browserBuild)engine.querySelector('[value="native"]').textContent=browserBuild.engine+" · C++ / WASM";
 if(!worker)selectEngine(get(ENGINE)==="current"?"current":browserBuild&&get(ENGINE)!=="legacy"?"native":"legacy");
}
function clearPreview(){
 generatedHTML="";$("preview-panel").hidden=true;$("preview-frame").removeAttribute("srcdoc");
}
function showPreview(html){
 if(typeof html!=="string"||html.length>1024*1024)return;
 generatedHTML=html;
 // The frame has an opaque origin, no scripts/forms and no interaction; CSP blocks external resources.
 const csp='default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; media-src data:; font-src data:; base-uri \'none\'; form-action \'none\'';
 $("preview-frame").srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="'+csp+'">'+html;
 $("preview-panel").hidden=false;
}
$("save-html").onclick=()=>{
 if(!generatedHTML)return;
 const url=URL.createObjectURL(new Blob([generatedHTML],{type:"text/html;charset=utf-8"}));
 const a=document.createElement("a");a.href=url;a.download="index.html";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
selectEngine("legacy");
discoverBuild();
function append(s){output.append(document.createTextNode(s));output.scrollTop=output.scrollHeight;}
function finish(text,kind=""){
 clearTimeout(timer);timer=null;if(worker)worker.terminate();worker=null;runId++;
 $("run").disabled=false;$("check").disabled=false;$("stop").disabled=true;engine.disabled=false;
 status(text,kind);
}
function start(check=false){
 if(worker)return;
 if(currentEngine==="current"){status("2.4.51 requires the local native runtime","bad");return;}
 if(code.value.length>MAX||stdin.value.length>MAX){status("Program or input too large","bad");return;}
 const source=code.value,input=stdin.value;
 output.textContent="";clearPreview();const isNative=currentEngine==="native";status(isNative?"Loading C++ WebAssembly engine…":"Loading Python 3.13 engine…");append(isNative?"[Loading Lumino "+browserBuild.engine+"…]\n":"[Loading Lumino 2.1…]\n");
 $("run").disabled=true;$("check").disabled=true;$("stop").disabled=false;engine.disabled=true;
 const id=++runId;
 try{
   const params=isNative?new URLSearchParams({build:browserBuild.build,js:browserBuild.jsSha256,wasm:browserBuild.wasmSha256,raw:browserBuild.raw?"1":"0"}):null;
   worker=new Worker(isNative?"Lumino/static/wasm-worker.js?"+params.toString():"Lumino/static/worker.js");
 }catch(e){append(String(e));finish("Worker unavailable","bad");return;}
 timer=setTimeout(()=>{if(id===runId){append("\n[Engine download timed out. Try again.]\n");finish("Load timed out","bad");}},90000);
 worker.onerror=e=>{if(id===runId){append("\n"+(e.message||"Worker failed")+"\n");finish("Worker error","bad");}};
 worker.onmessage=({data})=>{
   if(id!==runId)return;
   if(data.kind==="ready"){
     clearTimeout(timer);output.textContent="";status(check?"Checking syntax…":"Running…");
     timer=setTimeout(()=>{if(id===runId){append("\n[Stopped: 10 second execution limit]\n");finish("Time limit reached","bad");}},10000);
     worker.postMessage({kind:"run",source,stdin:input,check});
   }else if(data.kind==="output"){append(data.text);}
   else if(data.kind==="preview"){showPreview(data.html);}
   else if(data.kind==="done"){append("\n[Exit code "+data.code+"]\n");finish(data.code===0?(check?"Syntax OK":"Finished"):"Execution error",data.code===0?"good":"bad");}
   else if(data.kind==="error"){append("\n"+data.message+"\n");finish("Engine error","bad");}
 };
}
$("run").onclick=()=>start();
$("check").onclick=()=>start(true);
$("stop").onclick=()=>{if(worker){append("\n[Stopped]\n");finish("Stopped");}};
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();start();}});
