"use strict";
const $=id=>document.getElementById(id);
const code=$("code"), highlight=$("highlight"), numbers=$("numbers"), output=$("output"), stdin=$("stdin");
const examples={
 hello:'addm //lumlan//\nlumlan.init()\n\nlumlan.cprint("Hello World!\\n")\n',
 loop:'addm //lumlan//\nlumlan.init()\n\nfor (i:(int)=1,i<=10,i++):{\n    lumlan.cprint("Number: \\f{i}\\n")\n}\n',
 function:'addm //lumlan//\nlumlan.init()\n\nlumlan.defin(name:(string)="square",[x:(int)],return:(int)):{\n    return x*x\n}\nvar result:(int)=function("square",[12])\nlumlan.cprint("Result: \\f{result}\\n")\n',
 math:'addm //lumlan//\naddm //math//\n\n^ No math.init() required for selective loading. ^\nvar value:(float)=from #math# use {function("sqrt",[144])}\nvar pi:(float)=from #math# use {pi}\nlumlan.init()\nlumlan.cprint("sqrt: \\f{value}\\npi: \\f{pi}\\n")\n',
 input:'addm //lumlan//\nlumlan.init()\n\nvar name:(string)\nlumlan.cprint("Your name: ")\nlumlan.cscan(name)\nlumlan.cprint("Hello, \\f{name}!\\n")\n',
 files:'addm //lumlan//\naddm //filemgr//\nlumlan.init()\nfilemgr.init()\n\nfilemgr.write("hello.txt","Hello from a virtual file!\\n")\nvar text:(string)=filemgr.read("hello.txt")\nlumlan.cprint(text)\n',
 class:'addm //lumlan//\nlumlan.init()\n\nlumlan.class(name:(string)="Counter"):{\n    var value:(int)=0\n    lumlan.defin("increment",[],VOID):{\n        self.value++\n    }\n}\nvar c:(Counter)=Counter()\nc.increment()\nc.increment()\nlumlan.cprint("Count: \\f{c.value}\\n")\n'
};
const DRAFT="jjc_lumino_draft_v1",THEME="jjc_lumino_theme_v1",MAX=100000;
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
 if(examples[key]&&(!code.value.trim()||Object.values(examples).includes(code.value)||confirm("Replace the current draft with this example?"))) {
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
let worker=null,timer=null,runId=0;
function append(s){output.append(document.createTextNode(s));output.scrollTop=output.scrollHeight;}
function finish(text,kind=""){
 clearTimeout(timer);timer=null;if(worker)worker.terminate();worker=null;runId++;
 $("run").disabled=false;$("check").disabled=false;$("stop").disabled=true;
 status(text,kind);
}
function start(check=false){
 if(worker)return;
 if(code.value.length>MAX||stdin.value.length>MAX){status("Program or input too large","bad");return;}
 const source=code.value,input=stdin.value;
 output.textContent="";status("Loading Python 3.13 engine…");append("[Loading Lumino 2.1…]\n");
 $("run").disabled=true;$("check").disabled=true;$("stop").disabled=false;
 const id=++runId;
 try{worker=new Worker("Lumino/static/worker.js");}catch(e){append(String(e));finish("Worker unavailable","bad");return;}
 timer=setTimeout(()=>{if(id===runId){append("\n[Engine download timed out. Try again.]\n");finish("Load timed out","bad");}},90000);
 worker.onerror=e=>{if(id===runId){append("\n"+(e.message||"Worker failed")+"\n");finish("Worker error","bad");}};
 worker.onmessage=({data})=>{
   if(id!==runId)return;
   if(data.kind==="ready"){
     clearTimeout(timer);output.textContent="";status(check?"Checking syntax…":"Running…");
     timer=setTimeout(()=>{if(id===runId){append("\n[Stopped: 10 second execution limit]\n");finish("Time limit reached","bad");}},10000);
     worker.postMessage({kind:"run",source,stdin:input,check});
   }else if(data.kind==="output"){append(data.text);}
   else if(data.kind==="done"){append("\n[Exit code "+data.code+"]\n");finish(data.code===0?(check?"Syntax OK":"Finished"):"Execution error",data.code===0?"good":"bad");}
   else if(data.kind==="error"){append("\n"+data.message+"\n");finish("Engine error","bad");}
 };
}
$("run").onclick=()=>start();
$("check").onclick=()=>start(true);
$("stop").onclick=()=>{if(worker){append("\n[Stopped]\n");finish("Stopped");}};
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();start();}});
