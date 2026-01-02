export const mkdir = new NativeFunction(
  Module.getExportByName(null, "mkdir"),
  "int",
  ["pointer", "int"],
);
export const read = new NativeFunction(
  Process.getModuleByName("libc.so").getExportByName("read"),
  "int",
  ["int", "pointer", "int"],
);
export const open = new NativeFunction(
  Process.getModuleByName("libc.so").getExportByName("open"),
  "int",
  ["pointer", "int", "int"],
);
export const close = new NativeFunction(
  Process.getModuleByName("libc.so").getExportByName("close"),
  "int",
  ["int"],
);
export const unlink = new NativeFunction(
  Process.getModuleByName("libc.so").getExportByName("unlink"),
  "int",
  ["pointer"],
);
