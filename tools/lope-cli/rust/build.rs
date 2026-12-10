// Links the QuickJS host built by `tools/lope-cli/build-qjs.sh lib` (crates.io is unreachable here, so no cc/rquickjs).
fn main() {
    let lib = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../scratch/lope-cli/build-lib");
    println!("cargo:rustc-link-search=native={}", lib.canonicalize().expect("run build-qjs.sh lib first").display());
    println!("cargo:rustc-link-lib=static=lopeqjs");
    println!("cargo:rustc-link-lib=dylib=z");
    println!("cargo:rerun-if-changed={}", lib.join("liblopeqjs.a").display());
}
