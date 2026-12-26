#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <cstdio>
#include <cstring>

// Host Python in this process so CLion Stop also stops the HTTP server.
// The virtual environment supplies Open CASCADE and its Python bindings.
int main(int argc, char** argv) {
    if (!SetCurrentDirectoryW(FC_ROOT) ||
        !SetEnvironmentVariableW(L"FORGECAD_LAYOUT", FC_LAYOUT)) {
        std::fprintf(stderr, "Cannot initialize ForgeCAD paths (%lu)\n", GetLastError());
        return 1;
    }
    HMODULE runtime = LoadLibraryExW(FC_RUNTIME, nullptr,
        LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR | LOAD_LIBRARY_SEARCH_DEFAULT_DIRS);
    if (!runtime) {
        std::fprintf(stderr, "Cannot load Python runtime (%lu)\n", GetLastError());
        return 1;
    }
    using PyMain = int (__cdecl *)(int, wchar_t**);
    auto run = reinterpret_cast<PyMain>(GetProcAddress(runtime, "Py_Main"));
    if (!run) return 1;
    wchar_t python[]=FC_PYTHON, unbuffered[]=L"-u", script[]=L"app.py";
    wchar_t local[]=L"--ide", headless[]=L"--server";
    wchar_t* args[]={python, unbuffered, script, local, nullptr, nullptr};
    if (argc>1 && std::strcmp(argv[1], "--server")==0) args[4]=headless;
    return run(args[4] ? 5 : 4, args);
}
