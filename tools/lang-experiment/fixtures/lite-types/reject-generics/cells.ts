// Generic interfaces and functions (supported) and a bounded type parameter (unsupported).
// 2026-12-04: the interface was Variable<T, I>, which is now a built-in name of one type argument; renamed to Slot.
interface Slot<T, I> { readonly name: string; readonly inputs: I; readonly value: T | undefined }
let x = (): Slot<number, readonly []> => ({ name: "x", inputs: [], value: 1 });
let y = (): Slot<string, readonly [Slot<number, readonly []>]> => ({ name: "y", inputs: [{ name: "x", inputs: [], value: 1 }], value: "1" });
let valueOf = () => <T, I>(v: Slot<T, I>): T | undefined => v.value;
let ok_read = (valueOf, x, y) => (valueOf(x) ?? 0) + (valueOf(y) ?? "").length;
let bad_read = (valueOf, x): string | undefined => valueOf(x);
let uns_constrained = () => <T extends string>(v: T) => v;
