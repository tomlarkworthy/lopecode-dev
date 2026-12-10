use std::ffi::{c_char, c_int, CString};

extern "C" {
    fn lope_main(argc: c_int, argv: *mut *mut c_char) -> c_int;
}

fn main() {
    let args: Vec<CString> = std::env::args().map(|a| CString::new(a).unwrap()).collect();
    let mut ptrs: Vec<*mut c_char> = args.iter().map(|a| a.as_ptr() as *mut c_char).collect();
    std::process::exit(unsafe { lope_main(ptrs.len() as c_int, ptrs.as_mut_ptr()) });
}
