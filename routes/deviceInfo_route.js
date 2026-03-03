import express from "express";
import cors from "cors";
import { DeviceAndroidService } from "../services/DeviceAndroidService.js";
import { DeviceIosService } from "../services/DeviceIosService.js";

const router = express.Router();

router.use(cors());

router.get("/device-info", async (req, res) => {
  try {

    console.log("API called");

    const { platform } = req.query;
    console.log("Platform : ", platform)
    let deviceService;

    if (platform === "android") {
      deviceService = new DeviceAndroidService();
    } else if (platform === "ios") {
      deviceService = new DeviceIosService();
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid platform. Use android or ios"
      });
    }

    const data = await deviceService.getDeviceInfo();

    console.log("device data : ", data)
    res.json({
      success: data.success || false,
      message: data.message || "Something went wrong",
      platform: data.platform || "",
      mobileName: data.mobileName || "",
      version: data.version || "",
      deviceName: data.deviceId || "",
      packages: data.packages || [],
      bundleId: data.bundleId || ""
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
      error: error.toString()
    });
  }
});

export default router;