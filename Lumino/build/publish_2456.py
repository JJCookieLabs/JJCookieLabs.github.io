"""Promote verified Lumino 2.4.56 browser assets while retaining 2.4.53."""
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[2]
manifest = json.loads((root / "Lumino/wasm/manifest.json").read_text())
assert manifest["engine"] == "2.4.56"
assert manifest["source"] == "82672f4e4688ee041e604c45c2f466185a5ed8bf"
assert re.fullmatch(r"build-\d+", manifest["build"])
for name in ("jsSha256", "wasmSha256"):
    assert re.fullmatch(r"[a-f0-9]{64}", manifest[name])
encoded = json.dumps(manifest, separators=(",", ":"))

p = root / "Lumino/static/playground.js"
s = p.read_text(encoding="utf-8")
def change(old, new):
    global s
    if s.count(old) != 1:
        raise RuntimeError("Unexpected playground source: " + old[:80])
    s = s.replace(old, new, 1)
if "v2453:" not in s:
    match = re.search(r'const builds=\{native:(\{[^\n]*?\}),v2451:', s)
    assert match and json.loads(match.group(1))["engine"] == "2.4.53"
    change(match.group(0), "const builds={native:" + encoded + ",v2453:" + match.group(1) + ",v2451:")
    change('["native","v2451","dev3","legacy"]', '["native","v2453","v2451","dev3","legacy"]')
    change('examples=value==="native"?modernExamples:', 'examples=(value==="native"||value==="v2453")?modernExamples:')
    change('option.hidden=value!=="native"&&value!=="v2451";', 'option.hidden=value!=="native"&&value!=="v2453"&&value!=="v2451";')
    change('option.hidden=value!=="native";', 'option.hidden=value!=="native"&&value!=="v2453";')
else:
    s, count = re.subn(r'(const builds=\{native:)\{[^\n]*?\}(,v2453:)', lambda m: m.group(1)+encoded+m.group(2), s, count=1)
    assert count == 1
p.write_text(s, encoding="utf-8")

p = root / "index.html"
s = p.read_text(encoding="utf-8")
if 'value="v2453"' not in s:
    old = '<option value="native" selected>2.4.53 · C++ / WASM</option>'
    assert s.count(old) == 1
    s = s.replace(old, '<option value="native" selected>2.4.56 · C++ / WASM</option><option value="v2453">2.4.53 · C++ / WASM</option>')
    s = s.replace("2453-versions", "2456-versions")
    s = s.replace("native-2.4.53-lvm", "native-2.4.56-lvm")
    s = s.replace("Discover Lumino 2.4.53.", "Discover Lumino 2.4.56.")
    s = s.replace("Discover Lumino 2.4.53: native LVM bytecode, typed collections, explicit control targets and smanip.encode().", "Discover Lumino 2.4.56: optimized native LVM bytecode, compact LVS collections, LCE and string encoding.")
    s = s.replace("Loading Lumino 2.4.53 WebAssembly", "Loading Lumino 2.4.56 WebAssembly")
    s = s.replace("Lumino 2.4.53, 2.4.51 and 2.3-dev3 use", "Lumino 2.4.56, 2.4.53, 2.4.51 and 2.3-dev3 use")
p.write_text(s, encoding="utf-8")

p = root / "Lumino/README.md"
s = p.read_text(encoding="utf-8")
if not s.startswith("# Lumino Playground — 2.4.56"):
    s = s.replace("# Lumino Playground — 2.4.53", "# Lumino Playground — 2.4.56", 1)
    s = s.replace("supports 2.4.53, 2.4.51", "supports 2.4.56, 2.4.53, 2.4.51")
    s = s.replace("0b442e5924757b10bdd1e7078562b19ac751bb6d", manifest["source"])
    s += "\n2.4.56 is the default validated browser engine. The original 2.4.53 browser build is preserved in the selector. The additional smoke tests exercise compact collections, fixed tuples, LCE, specialized calls and LVM integer/overflow semantics. Browser restrictions remain unchanged.\n"
p.write_text(s, encoding="utf-8")
