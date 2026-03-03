import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

const router = express.Router();

// Get home directory
router.get('/home-directory', (req, res) => {
  res.json({
    success: true,
    path: os.homedir()
  });
});

// Validate if a path exists and has package.json
router.post('/validate-project', async (req, res) => {
  try {
    const { projectPath } = req.body;
    
    if (!projectPath) {
      return res.status(400).json({
        success: false,
        message: 'Project path is required'
      });
    }

    // Check if directory exists
    try {
      await fs.access(projectPath);
    } catch {
      return res.json({
        success: false,
        message: 'Directory does not exist'
      });
    }

    // Check for package.json
    const packageJsonPath = path.join(projectPath, 'package.json');
    let hasPackageJson = false;
    let packageInfo = null;

    try {
      await fs.access(packageJsonPath);
      hasPackageJson = true;
      
      // Read package.json
      const packageJsonContent = await fs.readFile(packageJsonPath, 'utf-8');
      packageInfo = JSON.parse(packageJsonContent);
    } catch {
      // package.json doesn't exist or can't be read
    }

    res.json({
      success: true,
      path: projectPath,
      name: path.basename(projectPath),
      hasPackageJson,
      hasTestScript: packageInfo?.scripts?.test ? true : false,
      packageInfo: packageInfo ? {
        name: packageInfo.name,
        version: packageInfo.version,
        scripts: packageInfo.scripts ? Object.keys(packageInfo.scripts) : []
      } : null
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

export default router;