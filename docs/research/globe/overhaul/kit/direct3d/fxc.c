// Microsoft's shader compiler (d3dcompiler_47.dll) on HLSL texts, called as the browser's drawing layer (ANGLE) calls it:
// how long each takes, how many instructions come out, what it says.   fxc.exe <the dll> <file.hlsl>...
#include <windows.h>
#include <d3dcommon.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef HRESULT (WINAPI *Compile)(LPCVOID, SIZE_T, LPCSTR, const D3D_SHADER_MACRO *, ID3DInclude *, LPCSTR, LPCSTR, UINT, UINT, ID3DBlob **, ID3DBlob **);
typedef HRESULT (WINAPI *Disasm)(LPCVOID, SIZE_T, UINT, LPCSTR, ID3DBlob **);
static double cpu(void) {
  FILETIME a, b, k, u; GetProcessTimes(GetCurrentProcess(), &a, &b, &k, &u);
  return (((unsigned long long)k.dwHighDateTime << 32 | k.dwLowDateTime) + ((unsigned long long)u.dwHighDateTime << 32 | u.dwLowDateTime)) * 1e-7;
}
int main(int n, char **a) {
  HMODULE m = LoadLibraryA(a[1]);
  if (!m) { printf("no dll %lu\n", GetLastError()); return 1; }
  Compile c = (Compile)(void *)GetProcAddress(m, "D3DCompile");
  Disasm d = (Disasm)(void *)GetProcAddress(m, "D3DDisassemble");
  D3D_SHADER_MACRO macros[] = {{"ANGLE_ENABLE_LOOP_FLATTEN", "1"}, {0, 0}};
  for (int i = 2; i < n; i++) {
    FILE *h = fopen(a[i], "rb"); if (!h) { printf("%s: cannot open\n", a[i]); continue; }
    fseek(h, 0, SEEK_END); long len = ftell(h); fseek(h, 0, SEEK_SET);
    char *s = malloc(len + 1); fread(s, 1, len, h); s[len] = 0; fclose(h);
    ID3DBlob *code = 0, *err = 0;
    double t0 = cpu();
    HRESULT r = c(s, len, a[i], macros, 0, "main", "ps_5_0", 0xC000 /* level 2 */, 0, &code, &err);
    double sec = cpu() - t0;
    int instr = -1;
    ID3DBlob *text = 0;
    if (SUCCEEDED(r) && SUCCEEDED(d(code->lpVtbl->GetBufferPointer(code), code->lpVtbl->GetBufferSize(code), 0, 0, &text))) {
      const char *p = strstr((char *)text->lpVtbl->GetBufferPointer(text), "// Approximately ");
      if (p) instr = atoi(p + 17);
    }
    const char *name = strrchr(a[i], '/'); name = name ? name + 1 : a[i];
    printf("%-34s %s %6.2f s  %6d instructions\n", name, SUCCEEDED(r) ? "ok  " : "FAIL", sec, instr);
    if (err) fprintf(stderr, "%s\n%.4000s\n", name, (char *)err->lpVtbl->GetBufferPointer(err));
    fflush(stdout); free(s);
  }
  return 0;
}
