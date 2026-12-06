#define main lumino_desktop_main
#include "lumino.cpp"
#undef main
// One invocation per fresh worker; no desktop CLI or process exit exposed.
extern "C" int lumino_web_run(int check_only) {
    setenv("LUMINO_HOME", "/lumino", 1);
    setenv("HOME", "/home/web_user", 1);
    char executable[] = "/lumino/lumino";
    char run[] = "run";
    char check[] = "check";
    char source[] = "/workspace/main.lmno";
    char* args[] = {executable, check_only ? check : run, source, nullptr};
    const int status = lumino_desktop_main(3, args);
    std::cout.flush();
    std::cerr.flush();
    std::fflush(nullptr);
    return status;
}
