# Lumino Playground

The root index.html runs Lumino 2.1 in a classic Web Worker using Pyodide 0.28.3 (CPython 3.13 / WebAssembly). The runtime is copied from JJCookieLabs/LuminoLanguage commit a401d06d4386e021db30ec1d05dd528e37842864. No backend or account is required.

The worker starts a fresh virtual filesystem on every run; filemgr cannot access the user's local disk. Only the source opened explicitly by the user is read by the UI. Console input is supplied before execution, one line per cscan. Run/Check are capped at 10 seconds after initialization; output is capped at 100 KB. The initial download has a 90-second limit. Stop terminates the worker immediately. These are best-effort resource limits, not a hardened isolation boundary for arbitrary Python code; the UI exposes only Lumino source, not a Python console. Browser-specific math, timing and memory limitations may apply. The engine is downloaded from jsDelivr; code and stdin are not sent to a compute server. Code drafts and theme are stored in localStorage.

Old homepage archived as education.html. Existing projects are unchanged. To test locally, use a static HTTP server (not file://): python -m http.server 8000, then open http://localhost:8000. First run requires an internet connection to the CDN.

Manual smoke checks: Hello World, functions, selective math, classes, stdin, virtual files, syntax error, infinite loop/Stop, download and open, reload saved draft, mobile viewport.
