# Lumino Playground — 2.4.56

The root index.html supports 2.4.56, 2.4.53, 2.4.51 and 2.3-dev3 C++17 WebAssembly builds and the original 2.1 Pyodide legacy engine. The default is the native browser engine once a verified build exists. If it is unavailable, the legacy engine remains usable. Existing source drafts are preserved; switching engines does not silently rewrite old list arguments to tuples.

## Browser build

The Lumino browser workflow checks out the pinned native source 82672f4e4688ee041e604c45c2f466185a5ed8bf, adapts only desktop-dependent features with Lumino/build/prepare_web.py, compiles through Emscripten, and runs Node-based WASM smoke tests before publishing a versioned build and SHA-256 manifest. The worker checks both generated files against the manifest. If the Pages deployment has not yet picked up the bot commit, the worker can load those files from the same public GitHub repository through raw.githubusercontent.com. The checksums protect against corrupt downloads, not compromise of the trusted repository.

The native web build includes the real parser, tuples, arbitrary-size integers, math, random, virtual filemgr, browser OS and static lumWebsite components. Use lw.export("index.html") to display a static preview and download the result. The preview has no scripts or interactive callbacks, runs in a sandboxed iframe with external resources blocked, and is not a native HTTP server. LPM, native DLL/SO installation, OS.system, time.sleep/wait, httpserver and setNewAPI require the desktop engine in this preview. OS describes a virtual browser environment, not the user's operating system. Files do not persist between runs.

The original 2.1 runtime uses Pyodide 0.28.3 and is preserved under Lumino/runtime. Both engines use a fresh worker and virtual filesystem for each run. Console input is supplied before execution, one line per cscan. Run/Check are capped at 10 seconds after initialization; output is capped at 100 KB. The native WASM memory ceiling is 128 MiB. Stop terminates the worker. These are best-effort resource limits; the site is not a service for running untrusted third-party code. Program text and stdin are not uploaded to a compute server. Code drafts, theme and engine preference are stored locally.

Old homepage archived as education.html. Existing projects are unchanged. Test locally with python -m http.server 8000, then open http://localhost:8000 (not file://). WebAssembly assets need a validated build and HTTPS or localhost for checksum verification.

Manual checks: both engine modes, functions, big integers, OS, virtual files, static website preview and download, syntax errors, Stop, input, and saved draft.

2.4.53 supports the new declaration syntax, typed list/tuple/set, explicit return/break/continue, .default(), single-argument shorthand and smanip.encode(). All five native regression files are tested in the real WASM build before promotion.

2.4.56 is the default validated browser engine. The original 2.4.53 browser build is preserved in the selector. The additional smoke tests exercise compact collections, fixed tuples, LCE, specialized calls and LVM integer/overflow semantics. Browser restrictions remain unchanged.
