// Exercise the actual compiled WASM, not a mock JavaScript interpreter.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dir = path.resolve(process.argv[2]);
const createLumino = require(path.join(dir, 'lumino.js'));
const wasmBinary = fs.readFileSync(path.join(dir, 'lumino.wasm'));
async function run(source, input = '', check = false) {
  const out = [], err = [], bytes = Buffer.from(input);
  let pos = 0;
  const m = await createLumino({wasmBinary, noInitialRun: true,
    stdin: () => pos < bytes.length ? bytes[pos++] : null,
    stdout: c => { if (c !== null) out.push(c); },
    stderr: c => { if (c !== null) err.push(c); }});
  m.FS.mkdirTree('/workspace'); m.FS.chdir('/workspace');
  m.FS.writeFile('/workspace/main.lmno', source);
  const code = m._lumino_web_run(+check);
  let html = null;
  if (m.FS.analyzePath('/workspace/index.html').exists) html = m.FS.readFile('/workspace/index.html', {encoding:'utf8'});
  return {code, out:Buffer.from(out).toString('utf8'), err:Buffer.from(err).toString('utf8'), html};
}
(async () => {
  const a = await run(`addm //lumlan//
addm //OS//
addm //math//
addm //filemgr//
addm //lumWebsite// as //lw//
lumlan.init()
filemgr.init()
lw.init()
assert(OS.platform()=="Browser")
assert(2**100==1267650600228229401496703205376)
lumlan.defin("square",(x:(int)),int):{return x*x}
assert(function("square",(12,))==144)
assert(from #math# use {function("sqrt",(144,))}==12.0)
var input:(string)
lumlan.cscan(input)
assert(input=="你好")
filemgr.write("data.txt","virtual")
assert(filemgr.read("data.txt")=="virtual")
lw.title("Lumino Web")
lw.navbar():{lw.text("Menu")}
lw.text("Hello World!",32)
lw.export("index.html")
lumlan.cprint("OK")`, '你好\n');
  assert.equal(a.code,0,JSON.stringify(a)); assert.equal(a.out,'OK'); assert.match(a.html,/<nav/); assert.match(a.html,/Hello World!/);
  const b = await run('addm //lumlan//\nlumlan.init()\nlumlan.cprint("a")\nlumlan.cprint("b")'); assert.equal(b.code,0); assert.equal(b.out,'ab');
  const c = await run('addm //OS//\nOS.system("echo blocked")'); assert.notEqual(c.code,0); assert.match(c.err,/requires desktop/);
  const d = await run('addm //lumWebsite//\nlumWebsite.init()\nlumWebsite.httpserver("localhost","8080")'); assert.notEqual(d.code,0); assert.match(d.err,/requires desktop/);
  const e = await run('var broken:(', '', true); assert.notEqual(e.code,0);
  const f = await run('addm //lumlan//\nlumlan.init()', '', true); assert.equal(f.code,0); assert.match(f.out,/Syntax OK/);
  const source = fs.readFileSync(process.argv[3], 'utf8');
  const g = await run(source);
  assert.equal(g.code,0,JSON.stringify(g)); assert.equal(g.out,'Conversions OK\n');
  for (const file of process.argv.slice(4)) {
    const result = await run(fs.readFileSync(file, 'utf8'));
    assert.equal(result.code,0,file+': '+JSON.stringify(result));
    console.log('PASS: '+file);
  }
  console.log('PASS: WASM arithmetic, tuples, input, virtual files, OS, static website, errors, syntax check and string conversions');
})().catch(e=>{console.error(e);process.exitCode=1;});
