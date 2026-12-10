// QuickJS host for the lope CLI: module loader routed through globalThis.__lope, gunzip via zlib,
// the adapter JS and the CLI notebook embedded at build time (embed.h, from xxd -i).
// Built by clang (native), cosmocc (one APE binary) and linked from Rust (lope_main).
#include <stdlib.h>
#include <string.h>
#include "quickjs.h"
#include "quickjs-libc.h"
#ifdef __COSMOPOLITAN__
#include "third_party/zlib/zlib.h"
#else
#include <zlib.h>
#endif
#include "embed.h"

static JSValue lope_call(JSContext *ctx, const char *fn, int argc, JSValueConst *argv) {
  JSValue g = JS_GetGlobalObject(ctx), lope = JS_GetPropertyStr(ctx, g, "__lope");
  JSValue f = JS_GetPropertyStr(ctx, lope, fn), r = JS_UNDEFINED;
  if (JS_IsFunction(ctx, f)) r = JS_Call(ctx, f, lope, argc, argv);
  JS_FreeValue(ctx, f); JS_FreeValue(ctx, lope); JS_FreeValue(ctx, g);
  return r;
}

static char *lope_normalize(JSContext *ctx, const char *base, const char *name, void *opaque) {
  JSValue args[2] = { JS_NewString(ctx, name),
                      strncmp(base, "lope:", 5) == 0 ? JS_NewString(ctx, base + 5) : JS_UNDEFINED };
  JSValue key = lope_call(ctx, "resolve", 2, args);
  JS_FreeValue(ctx, args[0]); JS_FreeValue(ctx, args[1]);
  char *out;
  if (JS_IsString(key)) {
    const char *k = JS_ToCString(ctx, key);
    out = js_malloc(ctx, strlen(k) + 6);
    strcpy(out, "lope:"); strcat(out, k);
    JS_FreeCString(ctx, k);
  } else {
    out = js_strdup(ctx, name);
  }
  JS_FreeValue(ctx, key);
  return out;
}

static JSModuleDef *lope_loader(JSContext *ctx, const char *name, void *opaque, JSValueConst attrs) {
  if (strncmp(name, "lope:", 5) != 0) return js_module_loader(ctx, name, opaque, attrs);
  JSValue arg = JS_NewString(ctx, name + 5);
  JSValue src = lope_call(ctx, "source", 1, &arg);
  JS_FreeValue(ctx, arg);
  if (JS_IsException(src)) return NULL;
  size_t len;
  const char *s = JS_ToCStringLen(ctx, &len, src);
  JS_FreeValue(ctx, src);
  if (!s) return NULL;
  JSValue fn = JS_Eval(ctx, s, len, name, JS_EVAL_TYPE_MODULE | JS_EVAL_FLAG_COMPILE_ONLY);
  JS_FreeCString(ctx, s);
  if (JS_IsException(fn)) return NULL;
  JSModuleDef *m = JS_VALUE_GET_PTR(fn);
  JS_FreeValue(ctx, fn);
  return m;
}

static JSValue lope_gunzip(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
  size_t off, len, bpe, ablen;
  JSValue ab = JS_GetTypedArrayBuffer(ctx, argv[0], &off, &len, &bpe);
  if (JS_IsException(ab)) return ab;
  uint8_t *in = JS_GetArrayBuffer(ctx, &ablen, ab);
  z_stream zs = {0};
  if (inflateInit2(&zs, 16 + MAX_WBITS) != Z_OK) { JS_FreeValue(ctx, ab); return JS_ThrowInternalError(ctx, "inflateInit2"); }
  size_t cap = len * 4 + 1024, n = 0;
  uint8_t *out = malloc(cap);
  zs.next_in = in + off; zs.avail_in = len;
  int rc;
  do {
    if (n == cap) { cap *= 2; out = realloc(out, cap); }
    zs.next_out = out + n; zs.avail_out = cap - n;
    rc = inflate(&zs, Z_NO_FLUSH);
    n = cap - zs.avail_out;
  } while (rc == Z_OK);
  inflateEnd(&zs);
  JS_FreeValue(ctx, ab);
  if (rc != Z_STREAM_END) { free(out); return JS_ThrowTypeError(ctx, "gunzip: zlib error %d", rc); }
  JSValue buf = JS_NewArrayBufferCopy(ctx, out, n);
  free(out);
  JSValue targs[3] = { buf, JS_NewInt32(ctx, 0), JS_UNDEFINED };  /* reads all three whatever argc says */
  JSValue u8 = JS_NewTypedArray(ctx, 3, targs, JS_TYPED_ARRAY_UINT8);
  JS_FreeValue(ctx, buf);
  return u8;
}

static JSValue lope_utf8_decode(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
  size_t off, len, bpe, ablen;
  JSValue ab = JS_GetTypedArrayBuffer(ctx, argv[0], &off, &len, &bpe);
  if (JS_IsException(ab)) return ab;
  uint8_t *p = JS_GetArrayBuffer(ctx, &ablen, ab);
  JSValue s = JS_NewStringLen(ctx, (const char *)p + off, len);
  JS_FreeValue(ctx, ab);
  return s;
}

static JSValue lope_base64_decode(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
  static int8_t map[256];
  static int ready = 0;
  if (!ready) {
    const char *A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    memset(map, -1, sizeof map);
    for (int i = 0; i < 64; i++) map[(uint8_t)A[i]] = i;
    ready = 1;
  }
  size_t len;
  const char *s = JS_ToCStringLen(ctx, &len, argv[0]);
  if (!s) return JS_EXCEPTION;
  uint8_t *out = malloc(len * 3 / 4 + 3);
  size_t n = 0;
  uint32_t acc = 0;
  int bits = 0;
  for (size_t i = 0; i < len; i++) {
    int v = map[(uint8_t)s[i]];
    if (v < 0) continue;
    acc = (acc << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out[n++] = (acc >> bits) & 255; }
  }
  JS_FreeCString(ctx, s);
  JSValue buf = JS_NewArrayBufferCopy(ctx, out, n);
  free(out);
  JSValue targs[3] = { buf, JS_NewInt32(ctx, 0), JS_UNDEFINED };
  JSValue u8 = JS_NewTypedArray(ctx, 3, targs, JS_TYPED_ARRAY_UINT8);
  JS_FreeValue(ctx, buf);
  return u8;
}

int lope_main(int argc, char **argv) {
  JSRuntime *rt = JS_NewRuntime();
  js_std_set_worker_new_context_func(NULL);
  js_std_init_handlers(rt);
  JSContext *ctx = JS_NewContext(rt);
  JS_SetMaxStackSize(rt, 8 * 1024 * 1024);
  JS_SetModuleLoaderFunc2(rt, lope_normalize, lope_loader, js_module_check_attributes, NULL);
  js_std_add_helpers(ctx, argc, argv);
  js_init_module_std(ctx, "std");
  js_init_module_os(ctx, "os");
  JSValue g = JS_GetGlobalObject(ctx);
  JS_SetPropertyStr(ctx, g, "__lopeUtf8Decode", JS_NewCFunction(ctx, lope_utf8_decode, "__lopeUtf8Decode", 1));
  JS_SetPropertyStr(ctx, g, "__lopeBase64Decode", JS_NewCFunction(ctx, lope_base64_decode, "__lopeBase64Decode", 1));
  JS_SetPropertyStr(ctx, g, "__lopeGunzip", JS_NewCFunction(ctx, lope_gunzip, "__lopeGunzip", 1));
  JS_SetPropertyStr(ctx, g, "__lopeNotebookHtml", JS_NewStringLen(ctx, (const char *)lope_cli_html, lope_cli_html_len - 1));
  JS_FreeValue(ctx, g);
  JSValue fn = JS_Eval(ctx, (const char *)adapter_js, adapter_js_len - 1, "lope-cli-adapter.js", JS_EVAL_TYPE_MODULE | JS_EVAL_FLAG_COMPILE_ONLY);
  JSValue val = JS_IsException(fn) ? fn : js_std_await(ctx, JS_EvalFunction(ctx, fn));
  int ret = 0;
  if (JS_IsException(val)) { js_std_dump_error(ctx); ret = 1; }
  JS_FreeValue(ctx, val);
  if (!ret) js_std_loop(ctx);
  return ret;
}

#ifndef LOPE_NO_MAIN
int main(int argc, char **argv) { return lope_main(argc, argv); }
#endif
