import { DeviceService } from "./DeviceService.js";
import { runCommand } from "../utils/commandRunner.js";
import os from "os";


export class DeviceAndroidService extends DeviceService {
  async getDeviceInfo() {

    try {

      // Get connected devices
      const devicesOutput = await runCommand("adb devices");

      const lines = devicesOutput.split("\n").slice(1);

      const deviceLine = lines.find(line => line.trim() !== "");

      if (!deviceLine) {
        return {
          success: false,
          message: "No device connected."
        };
      }

      const deviceId = deviceLine.split("\t")[0];


      // Android version
      const versionRaw = await runCommand(
        `adb -s ${deviceId} shell getprop ro.build.version.release`
      );

      const version = versionRaw.trim();


      // Detect packages
      const isWindows = os.platform() === "win32";

      const packageCmd = isWindows
        ? `adb -s ${deviceId} shell pm list packages | findstr ifit`
        : `adb -s ${deviceId} shell pm list packages | grep ifit`;

      const packagesOutput = await runCommand(packageCmd);


      const packages = packagesOutput
        .split("\n")
        .map(p => p.replace("package:", "").trim())
        .filter(Boolean);


      //App not installed check
      if (packages.length === 0) {
        throw new Error("App not installed on device.");
      }


      return {
        success: true,
        message: "Mobile details fetched.",
        platform: "android",
        deviceId,
        version,
        packages
      };

    }

    catch (error) {

      return {
        success: false,
        message: error.message || "Unable to detect Android device."
      };

    }

  }
}
