#!/bin/bash
# Build the QuickJS arms. Usage: tools/lope-cli/build-qjs.sh native|cosmo
# Needs tools/scratch/lope-cli/dl-quickjs (bellard.org tarball) and, for cosmo, dl-cosmocc.
set -euo pipefail
cd "$(dirname "$0")/../.."
S=tools/scratch/lope-cli; Q=$S/dl-quickjs/quickjs-2025-09-13; B=$S/build-$1
mkdir -p $B
bun build tools/lope-cli/adapters/qjs.js --format=esm --target=node --external std --external os --outfile=$B/adapter.js >/dev/null
cp $S/lope-cli.html $B/lope_cli.html
# NUL-terminated: JS_Eval reads its input as a C string; the C side passes len - 1
( cd $B && printf '\0' >> adapter.js && printf '\0' >> lope_cli.html && xxd -i adapter.js > embed.h && xxd -i lope_cli.html >> embed.h )
SRCS="$Q/quickjs.c $Q/dtoa.c $Q/libregexp.c $Q/libunicode.c $Q/cutils.c $Q/quickjs-libc.c tools/lope-cli/adapters/qjs-host.c"
DEFS='-D_GNU_SOURCE -DCONFIG_VERSION="2025-09-13" -funsigned-char -fwrapv'
case $1 in
  native) clang -O2 $DEFS -I$Q -I$B $SRCS -lm -lpthread -lz -o $B/lope-qjs ;;
  cosmo)  PATH=$S/dl-cosmocc/bin:$PATH cosmocc -O2 $DEFS -I$Q -I$B $SRCS -o $B/lope-qjs.com ;;
  lib)    for f in $SRCS; do clang -O2 $DEFS -DLOPE_NO_MAIN -I$Q -I$B -c $f -o $B/$(basename $f .c).o; done
          ar rcs $B/liblopeqjs.a $B/*.o && rm -f $B/*.o ;;
esac
ls -la $B | grep -E "lope-qjs|liblope" || true
