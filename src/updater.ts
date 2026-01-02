import { mkdir, unlink } from "./fs";
import { Inet, InetRequest, InetResult } from "./inet";
import { version } from "version";
import { getPackageName } from "./utility";
import { defaultVersion } from "./config";
import { setState, state } from "./init";
import { State } from "./state";
import { gAssetManager } from "./assetmanagerandroid";

export class Updater {
  inet: Inet;
  currentVersion: string;
  latestVersion: string | undefined;
  path: string | undefined;
  private request: InetRequest | undefined;
  progress = 0;
  private isSecond = false;
  private scriptPath: string;
  private script: string | undefined;

  constructor(inet: Inet) {
    this.inet = inet;

    let pkg = getPackageName();
    let path = `/storage/emulated/0/Android/media/${pkg}`;
    mkdir(Memory.allocUtf8String(path), 777);
    this.path = path;

    this.scriptPath = path + "/script.js";
    this.script = File.readAllText(this.scriptPath);

    this.currentVersion = this.getCurrentVersion();
  }

  loadScript() {
    Script.evaluate("nbs", File.readAllText(this.scriptPath));
  }

  checkForUpdates() {
    this.request = this.inet.start(
      `nbs/v${version.gmv}/android/arm64/version.txt`,
    );
  }

  downloadUpdate() {
    this.request = this.inet.start(
      `nbs/v${version.gmv}/android/arm64/script.js`,
    );
  }

  private isUpdateAvailable(res: InetResult) {
    if (res.status == 200 && res.body) {
      let latestVersion = res.body.trim();
      return latestVersion != this.currentVersion;
    }

    return false;
  }

  getCurrentVersion(): string {
    let version = defaultVersion;
    let versionPath = this.path + "/version.txt";

    try {
      version = File.readAllText(versionPath);
    } catch (e) {
      // file doesn't exist
      File.writeAllText(versionPath, version);
    }

    return version;
  }

  updateVersionTxt() {
    if (!this.latestVersion) throw new Error("Latest version is unknown");
    unlink(Memory.allocUtf8String(this.path + "/version.txt"));
    File.writeAllText(this.path + "/version.txt", this.latestVersion);
  }

  updateScript() {}

  update() {
    if (!this.request) return;

    if (state == State.CheckingForUpdates) {
      const res = this.request.poll();
      if (res.hasFinished) {
        if (!res.body) {
          setState(State.Done);
          return;
        }
        const isUpdateAvailable = this.isUpdateAvailable(res);
        this.latestVersion = res.body.trim();
        if (isUpdateAvailable) {
          this.updateVersionTxt();
          setState(State.DownloadingUpdate);
        } else {
          setState(State.Done);
        }
      }
    } else if (state == State.DownloadingUpdate) {
      const res = this.request.poll();
      this.progress = res.progress;
      if (res.hasFinished) {
        if (this.isSecond) setState(State.Done);
        this.isSecond = true;
        if (res.body && res.status == 200) {
          this.script = res.body;
        }
      }
    }
  }
}
