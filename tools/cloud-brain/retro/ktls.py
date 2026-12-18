# ktls.py   is kTLS (CVE-2026-145930 "Dirty Wrap", local root, fixed in 6.12.122) and io_uring open to this process? Runs no exploit.
#   python3 -I ktls.py                         one line each: TCP_NODELAY, TCP_ULP "tls", io_uring_setup (accepted or refused)
#   python3 -I ktls.py --filter OUT.bpf [CMD…] a seccomp filter (libseccomp.so.2) that refuses setsockopt(IPPROTO_TCP, TCP_ULP),
#                                              setsockopt(SOL_TLS, *) and io_uring (io_uring's socket commands reach setsockopt
#                                              past a syscall filter), exported as BPF for `bwrap --seccomp FD`; with CMD, loaded and CMD run
# Retro 2026-12-18: in the retro's box (bwrap.ts, Seccomp 0) all three accepted; under the filter TCP_ULP and io_uring refused, and
# Bun.serve, an https fetch and `claude --version` ran.
import ctypes, errno, os, socket, sys

def probe():
    srv = socket.socket(); srv.bind(("127.0.0.1", 0)); srv.listen(1)
    c = socket.socket(); c.connect(srv.getsockname()); a, _ = srv.accept()
    c.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1); print("TCP_NODELAY: accepted")
    try: c.setsockopt(socket.IPPROTO_TCP, 31, b"tls"); print("TCP_ULP tls: accepted")
    except OSError as e: print("TCP_ULP tls: refused,", e.strerror)
    libc = ctypes.CDLL(None, use_errno=True); p = ctypes.create_string_buffer(120)
    r = libc.syscall(425, 8, p)
    print("io_uring_setup:", "accepted" if r >= 0 else "refused, " + os.strerror(ctypes.get_errno()))

class Cmp(ctypes.Structure): _fields_ = [("arg", ctypes.c_uint), ("op", ctypes.c_int), ("a", ctypes.c_uint64), ("b", ctypes.c_uint64)]

def build(out):
    L = ctypes.CDLL("libseccomp.so.2", use_errno=True)
    L.seccomp_init.restype = ctypes.c_void_p; L.seccomp_init.argtypes = [ctypes.c_uint32]
    L.seccomp_rule_add_array.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.c_int, ctypes.c_uint, ctypes.POINTER(Cmp)]
    L.seccomp_syscall_resolve_name.argtypes = [ctypes.c_char_p]
    L.seccomp_export_bpf.argtypes = [ctypes.c_void_p, ctypes.c_int]; L.seccomp_load.argtypes = [ctypes.c_void_p]
    ctx = L.seccomp_init(0x7fff0000)  # SCMP_ACT_ALLOW
    def rule(err, name, *cmps):  # SCMP_ACT_ERRNO(err), each cmp SCMP_CMP_EQ on an argument
        arr = (Cmp * len(cmps))(*[Cmp(a, 4, v, 0) for a, v in cmps]) if cmps else None
        assert L.seccomp_rule_add_array(ctx, 0x00050000 | err, L.seccomp_syscall_resolve_name(name.encode()), len(cmps), arr) == 0, name
    rule(errno.EPERM, "setsockopt", (1, 6), (2, 31))  # IPPROTO_TCP, TCP_ULP
    rule(errno.EPERM, "setsockopt", (1, 282))         # SOL_TLS
    for n in ("io_uring_setup", "io_uring_enter", "io_uring_register"): rule(errno.ENOSYS, n)
    fd = os.open(out, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    assert L.seccomp_export_bpf(ctx, fd) == 0; os.close(fd)
    return L, ctx

if len(sys.argv) > 2 and sys.argv[1] == "--filter":
    L, ctx = build(sys.argv[2])
    if len(sys.argv) > 3:
        assert L.seccomp_load(ctx) == 0
        os.execvp(sys.argv[3], sys.argv[3:])
else:
    probe()
