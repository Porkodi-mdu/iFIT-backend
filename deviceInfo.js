// import express from "express";
// import { exec } from "child_process";
// import os from "os";

// const app = express();
// const PORT = 3001;

// /**
//  * Helper function to run command and return promise
//  */
// const runCommand = (command) => {
//   return new Promise((resolve, reject) => {
//     exec(command, (error, stdout, stderr) => {
//       if (error) {
//         reject(error.message);
//       } else {
//         resolve(stdout.trim());
//       }
//     });
//   });
// };

// app.get("/device-info", async (req, res) => {
//   try {
//     // 1️⃣ Get connected devices
//     const devicesOutput = await runCommand("adb devices");

//     const lines = devicesOutput.split("\n").slice(1); // skip header
//     const connectedDevice = lines.find(line => line.trim() !== "");

//     if (!connectedDevice) {
//       return res.status(404).json({
//         success: false,
//         message: "No device connected"
//       });
//     }

//     const deviceId = connectedDevice.split("\t")[0];
//     console.log("Device Id : ",deviceId)

//     // 2️⃣ Get Android version
//     const version = await runCommand(
//       `adb -s ${deviceId} shell getprop ro.build.version.release`
//     );

//     // 3️⃣ Get packages (Windows uses findstr, Mac/Linux uses grep)
//     const isWindows = os.platform() === "win32";
//     const packageCommand = isWindows
//       ? `adb -s ${deviceId} shell pm list packages | findstr ifit`
//       : `adb -s ${deviceId} shell pm list packages | grep ifit`;

//     const packagesOutput = await runCommand(packageCommand);

//     const packages = packagesOutput
//       .split("\n")
//       .map(p => p.replace("package:", "").trim())
//       .filter(p => p !== "");

//     // Final JSON response
//     res.json({
//       success: true,
//       deviceId,
//       androidVersion: version,
//       packages
//     });

//   } catch (error) {
//     res.status(500).json({
//       success: false,
//       error
//     });
//   }
// });

// app.listen(PORT, () => {
//   console.log(`Server running on http://localhost:${PORT}`);
// });
