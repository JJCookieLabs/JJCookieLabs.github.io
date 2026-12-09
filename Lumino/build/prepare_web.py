"""Prepare a browser-only derivative of a pinned Lumino dev3 checkout."""
from pathlib import Path
import sys

root = Path(sys.argv[1])

def edit(name, old, new):
    p = root / name
    s = p.read_text(encoding='utf-8')
    if s.count(old) != 1:
        raise SystemExit(f'Unexpected source: {name}: {old[:80]}')
    p.write_text(s.replace(old, new), encoding='utf-8')

# Keep the real parser, interpreter and static website implementation. Remove
# dependencies on desktop sockets, HTTP client, OpenSSL and dynamic loading.
edit('native_values.hpp', '#include <boost/asio.hpp>\n', '')
edit('native_values.hpp', '#ifndef _WIN32\n#include <curl/curl.h>\n#endif\n', '')
p = root / 'website.hpp'
s = p.read_text(encoding='utf-8')
marker = 'namespace lw {\nnamespace asio=boost::asio;'
if s.count(marker) != 1:
    raise SystemExit('Unexpected website server source')
p.write_text(s.split(marker)[0] + '''namespace lw {
inline void serve(Page&,string,int,fs::path,function<void(V)>){throw Error("httpserver requires desktop Lumino; use lw.export(\\"index.html\\") in the Playground");}
}
''', encoding='utf-8')
edit('website_plugin.cpp', '#include "website_api.hpp"', '')
edit('website_plugin.cpp', 'return lwapi::handle(stringval(arg(a,"url")));', 'throw Error("setNewAPI requires desktop Lumino");')
(root / 'native_loader.hpp').write_text('''#pragma once
#include "website_plugin.cpp"
inline shared_ptr<NativeModule> open_native(const string& name,const fs::path&,const NativeHost& host){
    if(name!="lumWebsite")throw Error("Native DLL/SO modules require desktop Lumino");
    return shared_ptr<NativeModule>(lumino_native_open(&host),lumino_native_close);
}
''', encoding='utf-8')
edit('lumino.cpp', 'if(v->module_path().empty()){auto p=native_package_path(n);if(fs::is_regular_file(p)){v->module_path()=p.u8string();v->native_path()=true;}}', 'if(v->module_path().empty()&&n=="lumWebsite"){v->module_path()="browser";v->native_path()=true;}')
edit('lumino.cpp', 'this_thread::sleep_for(chrono::duration<double>(x));', 'throw Error("time.sleep/wait requires desktop Lumino");')
edit('os_module.hpp', 'const string platform="Linux",sep="/",pathsep=":";', 'const string platform="Browser",sep="/",pathsep=":";')
edit('os_module.hpp', 'return integer(std::system(cmd.c_str()));', 'throw Error("OS.system requires desktop Lumino");return val();')

# Browser process metrics cannot read the host's /proc filesystem.
p = root / 'rescon.hpp'
s = p.read_text(encoding='utf-8')
import re
for name, signature, body in [
    ('memory', r'inline uint64_t memory\(\)', 'throw Error("rescon: host memory unavailable in browser");'),
    ('peak', r'inline uint64_t peak\(\)', 'throw Error("rescon: host peak memory unavailable in browser");'),
    ('physical', r'inline uint64_t physical\(bool available\)', 'throw Error("rescon: host RAM unavailable in browser");'),
    ('cpu_seconds', r'inline double cpu_seconds\(\)', 'return double(std::clock())/CLOCKS_PER_SEC;'),
]:
    s, count = re.subn(signature + r'\{\n#ifdef _WIN32\n.*?\n#endif\n\}', lambda m: m.group(0).split('{\n')[0]+'{'+body+'}', s, flags=re.S)
    if count != 1: raise SystemExit('Unexpected rescon source: '+name)
p.write_text(s, encoding='utf-8')
