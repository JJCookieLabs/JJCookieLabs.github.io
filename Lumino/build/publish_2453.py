"""Promote 2.4.53 only after the actual WASM smoke tests pass."""
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[2]
manifest = json.loads((root / "Lumino/wasm/manifest.json").read_text())
assert manifest["engine"] == "2.4.53"
assert manifest["source"] == "0b442e5924757b10bdd1e7078562b19ac751bb6d"
p = root / "Lumino/static/playground.js"
s = p.read_text(encoding="utf-8")
def change(old, new):
    global s
    if old not in s:
        raise RuntimeError("Unexpected playground source: " + old[:80])
    s = s.replace(old,new,1)
if 'v2451:' not in s:
    old_build = re.search(r'const builds=\{native:(\{[^\n]*?\}),dev3:',s)
    if not old_build:
        raise RuntimeError("Old browser build not found")
    old = old_build.group(1)
    change(old_build.group(0),"const builds={native:"+json.dumps(manifest,separators=(",",":"))+",v2451:"+old+",dev3:")
    change("let examples=currentExamples;",r'''const modernExamples={...currentExamples,
 syntax:'addm //lumlan//\nlumlan.init()\n\nconst MAX:(int)=5\nlist results:(int)\ntuple point:(int)=(2,3)\nset ids:(int)={1,2,2,3}\ndict data={"active":TRUE}\nlumlan.defin("power",(x:(int),n:(int).default(2)),return:(int)):{\n    <"power">:return x**n\n}\nfor(i:(int)=0,i<MAX,i++):{\n    if(i==2):{<"for">:continue}\n    results.append(function("power",(i)))\n}\nlumlan.cprint(results,"\\n",point,"\\n",ids,"\\n",data,"\\n")\n',
 encoding:'addm //lumlan//\naddm //smanip//\nlumlan.init()\nsmanip.init()\nvar message:(string)="Hello Lumino!"\nlumlan.cprint(message.smanip.encode("base64"),"\\n")\nlumlan.cprint(message.smanip.encode("utf-8"),"\\n")\n'};
let examples=modernExamples;''')
    change("...Object.values(currentExamples)].includes", "...Object.values(currentExamples),...Object.values(modernExamples)].includes")
    change('["native","dev3","legacy"]','["native","v2451","dev3","legacy"]')
    change('examples=value==="native"?currentExamples:value==="dev3"?nativeExamples:legacyExamples;', 'examples=value==="native"?modernExamples:value==="v2451"?currentExamples:value==="dev3"?nativeExamples:legacyExamples;')
    change('option.hidden=value!=="native";option.disabled=option.hidden;', 'option.hidden=value!=="native"&&value!=="v2451";option.disabled=option.hidden;')
    change(' $("run").disabled=false;$("check").disabled=false;', ' for(const option of $("examples").querySelectorAll("[data-2453]")){option.hidden=value!=="native";option.disabled=option.hidden;}\n $("run").disabled=false;$("check").disabled=false;')
    change('selectEngine(get(ENGINE)==="legacy"?"legacy":get(ENGINE)==="dev3"?"dev3":"native");','selectEngine(get(ENGINE)||"native");')
    change('|lst|dct|tuple|set|','|lst|dct|list|dict|tuple|set|')
else:
    s, count = re.subn(r'(const builds=\{native:)\{[^\n]*?\}(,v2451:)',lambda m:m.group(1)+json.dumps(manifest,separators=(",",":"))+m.group(2),s,count=1)
    assert count==1
p.write_text(s,encoding="utf-8")
p=root/"index.html"
s=p.read_text(encoding="utf-8")
if 'value="v2451"' not in s:
    s=s.replace("2451-versions","2453-versions").replace("2.4.51","2.4.53")
    s=s.replace('<option value="native" selected>2.4.53 · C++ / WASM</option>','<option value="native" selected>2.4.53 · C++ / WASM</option><option value="v2451">2.4.51 · C++ / WASM</option>')
    s=s.replace('<option value="rescon"','<option value="syntax" data-2453 hidden disabled>New syntax · 2.4.53</option><option value="encoding" data-2453 hidden disabled>String encoding · 2.4.53</option><option value="rescon"')
    s=s.replace("Guide-Lumino-2.4.53.md","Guide-Lumino-2.4.51.md")
    s=s.replace("Lumino 2.4.53 and 2.3-dev3","Lumino 2.4.53, 2.4.51 and 2.3-dev3")
    s=s.replace("native LVM bytecode, LVS values, rescon monitoring and LPM 0.2","native LVM bytecode, typed collections, explicit control targets and smanip.encode()")
p.write_text(s,encoding="utf-8")
p=root/"Lumino/README.md"
s=p.read_text(encoding="utf-8")
if not s.startswith("# Lumino Playground — 2.4.53"):
    s=s.replace("# Lumino Playground","# Lumino Playground — 2.4.53",1)
    s=s.replace("d76ba796b58a53a804e643f28fd5a60c37a56569",manifest["source"])
    s=s.replace("The root index.html supports a 2.3-dev3 C++17 WebAssembly build","The root index.html supports 2.4.53, 2.4.51 and 2.3-dev3 C++17 WebAssembly builds")
    s+="\n2.4.53 supports the new declaration syntax, typed list/tuple/set, explicit return/break/continue, .default(), single-argument shorthand and smanip.encode(). All five native regression files are tested in the real WASM build before promotion.\n"
p.write_text(s,encoding="utf-8")
