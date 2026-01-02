export type InetResult = {
  status: number;
  body: string | null;
  hasFinished: boolean;
  progress: number;
};

export class Inet {
  handle: NativePointer;
  dlsym: NativeFunction<NativePointer, [NativePointer, NativePointer]>;
  getFn: NativeFunction<NativePointer, [NativePointer]>;

  constructor() {
    const libdl = Process.getModuleByName("libdl.so");
    const dlopen = new NativeFunction(
      libdl.getExportByName("dlopen"),
      "pointer",
      ["pointer", "int"],
    );

    this.dlsym = new NativeFunction(libdl.getExportByName("dlsym"), "pointer", [
      "pointer",
      "pointer",
    ]);

    this.handle = dlopen(Memory.allocUtf8String("libinet.so"), 2);

    this.getFn = new NativeFunction(
      this.dlsym(this.handle, Memory.allocUtf8String("get")),
      "pointer",
      ["pointer"],
    );
  }

  start(path: string) {
    const resPtr = this.getFn(Memory.allocUtf8String("/" + path));
    return new InetRequest(resPtr);
  }

  async get(path: string): Promise<InetResult> {
    return this.start(path).wait();
  }
}

export class InetRequest {
  res: NativePointer;

  constructor(res: NativePointer) {
    this.res = res;
  }

  poll(): InetResult {
    const base = this.res;

    const status = base.readS32();
    const progress = base.add(4).readS32();
    const hasFinished = base.add(8).readS32() !== 0;
    const bodyPtr = base.add(16).readPointer();

    return {
      status,
      body: bodyPtr.isNull() ? null : bodyPtr.readUtf8String(),
      hasFinished,
      progress,
    };
  }

  onProgress(cb: (p: number) => void, interval = 50) {
    const id = setInterval(() => {
      const r = this.poll();
      cb(r.progress);
      if (r.hasFinished) clearInterval(id);
    }, interval);
  }

  wait(interval = 25): Promise<InetResult> {
    return new Promise((resolve) => {
      const id = setInterval(() => {
        const r = this.poll();
        if (r.hasFinished) {
          clearInterval(id);
          resolve(r);
        }
      }, interval);
    });
  }
}
