#!/usr/bin/bash
adb forward tcp:27042 tcp:27042
npm run build -- "--gmv=$1" --device=android
frida -p $(adb shell pidof com.brawlmods.offline.gigi) -H 127.0.0.1:27042 -l script.js
