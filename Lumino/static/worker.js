/* Lumino 2.1, pinned to a known interpreter revision. No user Python eval. */
const CDN = "https://cdn.jsdelivr.net/pyodide/v0.28.3/full/";
const files = ["lumino.py","module_loader.py","native_filemgr.py","modules/lumlan.lmno","modules/math.lmno","modules/random.lmno","modules/time.lmno","modules/filemgr.lmno"];
let py,started=false,remaining=100000,notice=false;
const send=(kind,data={})=>postMessage({kind,...data});
function stream(channel){
  const decoder=new TextDecoder();
  return {write(bytes){
    if(remaining>0){
      const size=Math.min(remaining,bytes.length);
      remaining-=size;
      const text=decoder.decode(bytes.subarray(0,size),{stream:true});
      if(text)send("output",{text,channel});
    }
    if(!remaining&&!notice){notice=true;send("output",{text:"\n[Output limit reached]\n",channel:"stderr"});}
    return bytes.length;
  }};
}
async function boot(){
  importScripts(CDN+"pyodide.js");
  py=await loadPyodide({indexURL:CDN});
  py.FS.mkdirTree("/lumino/modules");
  py.FS.mkdirTree("/workspace");
  await Promise.all(files.map(async name=>{
    const response=await fetch(new URL("../runtime/"+name,self.location.href));
    if(!response.ok)throw Error("Unable to load "+name+" (HTTP "+response.status+")");
    py.FS.writeFile("/lumino/"+name,new Uint8Array(await response.arrayBuffer()));
  }));
  py.runPython("import sys, os, builtins, json\nsys.path.insert(0, '/lumino')\nos.chdir('/workspace')\nimport lumino\n");
  py.setStdout(stream("stdout"));
  py.setStderr(stream("stderr"));
  send("ready");
}
self.onmessage=async({data})=>{
  if(started||data.kind!=="run")return;
  started=true;
  try{
    if(typeof data.source!=="string"||data.source.length>100000||typeof data.stdin!=="string"||data.stdin.length>100000)throw Error("Program or input too large");
    py.globals.set("_web_source",data.source);
    py.globals.set("_web_stdin",data.stdin);
    py.globals.set("_web_check",Boolean(data.check));
    const code=py.runPython(
      "import traceback\n"+
      "from pathlib import Path\n"+
      "from lumino import Runtime, Parser, ProgramExit, report_error\n"+
      "_lines = iter(_web_stdin.splitlines())\n"+
      "def _input(prompt=''):\n"+
      "    if prompt: print(prompt, end='', flush=True)\n"+
      "    try: return next(_lines)\n"+
      "    except StopIteration: raise EOFError('No more console input; enter one value per line before running') from None\n"+
      "builtins.input = _input\n"+
      "rt = Runtime('/workspace')\n"+
      "status = 0\n"+
      "try:\n"+
      "    tree = Parser(_web_source).seq()\n"+
      "    if _web_check: print('Syntax OK')\n"+
      "    else: rt.run(tree)\n"+
      "except ProgramExit as e:\n"+
      "    status = e.code\n"+
      "except Exception as e:\n"+
      "    report_error(e, rt, 'main.lmno')\n"+
      "    status = 1\n"+
      "status\n"
    );
    send("done",{code:Number(code)});
  }catch(e){send("error",{message:String(e.message||e)});}
};
boot().catch(e=>send("error",{message:String(e.message||e)}));
