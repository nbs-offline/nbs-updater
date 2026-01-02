import { open, read, close } from "./fs";
import { base } from "./init";
import { Offsets } from "./offsets";

export function getPackageName() {
  const buf = Memory.alloc(4096);
  const fd = open(Memory.allocUtf8String("/proc/self/cmdline"), 0, 0);
  const n = read(fd, buf, 4096);
  close(fd);
  if (n <= 0) return "";
  const arr = new Uint8Array(buf.readByteArray(n) as ArrayBuffer);
  return String.fromCharCode(...arr).replace(/\0+$/, "");
}

export function createStringObject(text: string) {
  const malloc = new NativeFunction(
    Process.getModuleByName("libc.so").getExportByName("malloc"),
    "pointer",
    ["uint"],
  );
  const stringCtor = new NativeFunction(
    base.add(Offsets.StringConstructor),
    "void",
    ["pointer", "pointer"],
  );

  let ptr = malloc(128);
  stringCtor(ptr, Memory.allocUtf8String(text));
  return ptr;
}

export function backtrace(ctx: CpuContext | undefined): void {
  const frames: any[] = Thread.backtrace(ctx, Backtracer.FUZZY);
  let lastAddr = "";
  let printed = 0;
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const addrStr =
      typeof f === "string" || typeof f === "number" ? String(f) : f.toString();
    if (addrStr === lastAddr) continue;
    lastAddr = addrStr;
    const address = ptr(addrStr);
    const m = Process.findModuleByAddress(address);
    if (m) {
      const off = address.sub(m.base).toString();
      console.log(
        `${printed.toString().padStart(2, " ")}  ${m.name} + ${off}  (${address})`,
      );
    } else {
      console.log(
        `${printed.toString().padStart(2, " ")}  <unknown>  (${address})`,
      );
    }
    printed++;
  }
}

export function decodeString(src: NativePointer): string | null {
  let len = src.add(4).readInt();
  if (len >= 8) {
    return src.add(8).readPointer().readUtf8String(len);
  }
  return src.add(8).readUtf8String(len);
}
