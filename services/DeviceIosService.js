import { DeviceService } from "./DeviceService.js";
import { runCommand } from "../utils/commandRunner.js";

export class DeviceIosService extends DeviceService {

  async getDeviceInfo() {

    try {


      const deviceList = await runCommand("xcrun xctrace list devices");

      const lines = deviceList.split("\n");

      let inDevicesSection = false;
      let deviceLine = null;

      for (let line of lines) {

        line = line.trim();

        // Enter Devices section
        if (line === "== Devices ==") {
          inDevicesSection = true;
          continue;
        }

        // Stop at Simulators
        if (line === "== Simulators ==") {
          break;
        }

        // Only pick iPhone (ignore Mac)
        if (inDevicesSection && line.includes("iPhone")) {
          deviceLine = line;
          break;
        }
      }

      if (!deviceLine) {
        return {
          success: false,
          message: "No device connected."
        }
      }

      const match = deviceLine.match(/(.+?)\s*\(([\d.]+)\)\s*\((.+)\)/);

      const appIdRaw = await this.getappPackage();

      const appId = Array.isArray(appIdRaw)
        ? appIdRaw
        : [appIdRaw];

      console.log("apps installed : ", appId)

      //const CertificateId = await this.getCertificateIds();

      const BundleId = await this.getXCTRunnerBundleId();

      return {
        success: true,
        message: "Mobile details fetched.",
        platform: "iOS",
        mobileName: match[1].trim(),
        version: match[2],
        deviceName: match[3],
        packages: appId,
        bundleId: BundleId
      };

    }
    catch (error) {
      return {
        success: false,
        message: error.message
      }
    }
  }

  async getappPackage() {

    try {

      const output = await runCommand(
        'ideviceinstaller list --all'
      );

      const bundle = output
        .split("\n")
        .find(line => line.startsWith("com.ifit"));

      if (!bundle) {
        throw new Error("App not installed");
      }

      return bundle.split(",")[0].trim();

    } catch (err) {
      throw new Error("Unable to detect App on device.");
    }
  }

  async getCertificateIds() {
    try {

      const command =
        'security find-identity -v -p codesigning | ' +
        'grep -v "CSSMERR_TP_CERT_EXPIRED" | ' +
        'grep -v "CSSMERR_TP_CERT_REVOKED" | ' +
        "sed -E 's/.*\\(([A-Za-z0-9]+)\\).*/\\1/'";

      const output = await runCommand(command);

      const ids = output
        .split("\n")
        .map(line => line.trim())
        .map(line => line.replace(/"/g, ""))
        .filter(line =>
          line.length > 0 &&
          !line.includes("valid identities")
        );

      return ids;

    } catch (error) {

      console.error(error);

      throw new Error("WebDriver Agent not installed in mobile or certificate is invalid.");
    }
  }

  async getXCTRunnerBundleId() {
    try {
      // Command to list all apps
      const command = 'ideviceinstaller list --all';

      // Run the command (assuming runCommand returns a Promise<string>)
      const output = await runCommand(command);

      //throws error if the mobile does not have web driver agent installed.
      if (output.includes("No device found")) {
        throw new Error("WebDriver Agent not installed in mobile or certificate is invalid.");
      }

      // Parse output and find first .xctrunner bundle ID
      const ids = output
        .split("\n")
        .map(line => line.trim())
        .filter(line => line.includes('.xctrunner'))  // any xctrunner
        .map(line => line.split(',')[0].trim());     // take first part before comma

      // Return the first bundle ID or null if none found

      if (ids.length > 0) {
        return ids[0]
      }
      else {
        throw new Error("Unable to retrieve Bundle Id. Check if WebDriver Agent is correctly installed.");
      }

    } catch (error) {
      console.error(error);
      throw new Error("Unable to retrieve Bundle Id. Check if WebDriver Agent is correctly installed.");
    }
  }
}

