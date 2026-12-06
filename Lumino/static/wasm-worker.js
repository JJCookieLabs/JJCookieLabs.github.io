/* Lumino dev3 browser build. Fresh instance per run; no native DLL loading. */
'use strict';
const send = (kind, data = {}) => postMessage({kind, ...data});
const params = new URL(self.location.href).searchParams;
const build = params.get('build');
const jsHash = params.get('js'), wasmHash = params.get('wasm');
const MAX = 100000;
let instance, started = false, input = new Uint8Array(), inputAt = 0, remaining = MAX, noticed = false;
function channel(name) {
  const decoder = new TextDecoder(), bytes = [];
  function flush(final = false) {
    const text = decoder.decode(Uint8Array.from(bytes), {stream: !final});
    bytes.length = 0;
    if (text) send('output', {text, channel:name});
  }
  return {write(c) {
    if (c === null) { flush(); return; }
    if (remaining > 0) {
      bytes.push(c); remaining--;
      if (c === 10 || bytes.length >= 2048) flush();
    } else if (!noticed) {
      noticed = true; flush(); send('output', {text:'\n[Output limit reached]\n',channel:'stderr'});
    }
  }, finish() { flush(true); }};
}
const out = channel('stdout'), err = channel('stderr');
async function boot() {
  if (!/^build-\d+$/.test(build || '')) throw Error('Invalid or unavailable browser build');
  if (![jsHash, wasmHash].every(h => /^[0-9a-f]{64}$/.test(h || ''))) throw Error('Invalid browser build hashes');
  const root = params.get('raw') === '1'
    ? new URL('https://raw.githubusercontent.com/JJCookieLabs/JJCookieLabs.github.io/main/Lumino/wasm/' + build + '/')
    : new URL('../wasm/' + build + '/', self.location.href);
  async function verified(name, hash) {
    const r = await fetch(new URL(name, root));
    if (!r.ok) throw Error('Unable to load '+name+' (HTTP '+r.status+')');
    const bytes = await r.arrayBuffer();
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2,'0')).join('');
    if (digest !== hash) throw Error('Browser build checksum mismatch: '+name);
    return bytes;
  }
  const [js, wasmBinary] = await Promise.all([verified('lumino.js', jsHash), verified('lumino.wasm', wasmHash)]);
  const url = URL.createObjectURL(new Blob([js], {type:'text/javascript'}));
  try { importScripts(url); } finally { URL.revokeObjectURL(url); }
  instance = await createLumino({noInitialRun:true, wasmBinary,
    stdin: () => inputAt < input.length ? input[inputAt++] : null,
    stdout: out.write, stderr: err.write});
  instance.FS.mkdirTree('/workspace'); instance.FS.chdir('/workspace');
  send('ready');
}
self.onmessage = ({data}) => {
  if (!instance || started || data.kind !== 'run') return;
  started = true;
  try {
    if (typeof data.source !== 'string' || typeof data.stdin !== 'string' || data.source.length > MAX || data.stdin.length > MAX) throw Error('Program or input too large');
    const lines = data.stdin.replace(/\r\n?/g, '\n');
    input = new TextEncoder().encode(lines && !lines.endsWith('\n') ? lines+'\n' : lines);
    instance.FS.writeFile('/workspace/main.lmno', data.source);
    const code = instance._lumino_web_run(data.check ? 1 : 0);
    out.finish(); err.finish();
    if (!data.check && code === 0 && instance.FS.analyzePath('/workspace/index.html').exists) {
      if (instance.FS.stat('/workspace/index.html').size <= 1024*1024) {
        send('preview', {html: instance.FS.readFile('/workspace/index.html', {encoding:'utf8'})});
      } else send('output',{text:'\n[HTML preview exceeds 1 MiB]\n',channel:'stderr'});
    }
    send('done', {code});
  } catch(e) { out.finish(); err.finish(); send('error',{message:String(e.message||e)}); }
};
boot().catch(e=>send('error',{message:String(e.message||e)}));
