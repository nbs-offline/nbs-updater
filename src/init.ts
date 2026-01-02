import { Inet } from "./inet";
import { Offsets, setupOffsets } from "./offsets";
import { Updater } from "./updater";
import { version } from "version";
import { backtrace, createStringObject, getPackageName } from "./utility";
import { State } from "./state";
import { decodeString } from "./utility";

let inet: Inet;
let updater: Updater;
export const base = Process.getModuleByName("libg.so").base;
let loadingText: NativePointer;
let loadingProgress: NativePointer;
export let state = State.CheckingForUpdates;

setupOffsets();

const setText = new NativeFunction(
  base.add(Offsets.SetTextAndScaleIfNecessary),
  "void",
  ["pointer", "pointer", "int", "int"],
);

const gotoAndStopFrameIndex = new NativeFunction(
  base.add(Offsets.GotoAndStopFrameIndex),
  "void",
  ["pointer", "int"],
);

const getString = new NativeFunction(
  base.add(Offsets.StringTableGetString),
  "pointer",
  ["pointer"],
);

let checkForUpdates = true;
let downloadUpdate = true;

function killConnection() {
  Interceptor.replace(
    base.add(Offsets.ServerConnectionUpdate),
    new NativeCallback(function () {}, "void", []),
  );
}

function restoreConnection() {
  Interceptor.revert(base.add(Offsets.ServerConnectionUpdate));
}

export function setState(newState: State) {
  state = newState;
}

function setupLoading() {
  Interceptor.replace(
    base.add(Offsets.UpdateLoadingProgress),
    new NativeCallback(
      function (self: NativePointer, progress: number) {
        loadingText = self.add(Offsets.LoadingText).readPointer();
        loadingProgress = self.add(Offsets.LoadingProgress).readPointer();
        updater.update();

        if (state == State.CheckingForUpdates) {
          if (checkForUpdates) {
            checkForUpdates = false;
            updater.checkForUpdates();
          }

          setText(
            loadingText,
            createStringObject("Checking for updates"),
            1,
            1,
          );
          gotoAndStopFrameIndex(loadingProgress, 0);
        } else if (state == State.DownloadingUpdate) {
          if (downloadUpdate) {
            downloadUpdate = false;
            updater.downloadUpdate();
          }

          setText(loadingText, createStringObject(`Downloading script`), 1, 1);
          if (updater.progress == 100) updater.progress = 99;
          gotoAndStopFrameIndex(loadingProgress, updater.progress);
        } else {
          Interceptor.revert(base.add(Offsets.UpdateLoadingProgress));
          updater.loadScript();
          restoreConnection();
        }
      },
      "void",
      ["pointer", "float"],
    ),
  );
}

inet = new Inet();
updater = new Updater(inet);

killConnection();
setupLoading();
