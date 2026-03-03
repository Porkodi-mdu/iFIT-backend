import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
const router = express.Router();

// Get all report folders from allure-history
router.post('/report-folders', async (req, res) => {
  try {

    console.log("Allure report api called")
    const { projectPath } = req.body;

    if (!projectPath) {
      return res.status(400).json({
        success: false,
        message: 'Project path is required'
      });
    }

    const historyDir = path.join(projectPath, 'allure-history');

    console.log("Project Path:", projectPath);
    console.log("Allure History:", historyDir);

    try {
      await fs.access(historyDir);
    } catch {
      return res.json({
        success: true,
        folders: [],
        message: 'allure-history folder not found'
      });
    }

    const items = await fs.readdir(historyDir, { withFileTypes: true });
    const folders = [];

    for (const item of items) {
      if (item.isDirectory()) {
        const folderPath = path.join(historyDir, item.name);
        const stats = await fs.stat(folderPath);

        // Check if it's a report folder (has index.html)
        let hasIndex = false;
        try {
          await fs.access(path.join(folderPath, 'index.html'));
          hasIndex = true;
        } catch {
          // No index.html
        }

        folders.push({
          name: item.name,
          path: folderPath,
          created: stats.birthtime,
          modified: stats.mtime,
          hasIndex
        });
      }
    }

    // Sort by date (newest first)
    folders.sort((a, b) => b.modified - a.modified);

    res.json({
      success: true,
      folders,
      historyPath: historyDir
    });
  } catch (error) {
    console.error('Error fetching report folders:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Open report using Allure command
router.post('/open-report', async (req, res) => {
  try {
    const { projectPath, folderName } = req.body;

    if (!projectPath || !folderName) {
      return res.status(400).json({
        success: false,
        message: 'Project path and folder name are required'
      });
    }

    const reportPath = path.join(projectPath, 'allure-history', folderName);

    try {
      await fs.access(reportPath);
    } catch {
      return res.status(404).json({
        success: false,
        message: 'Report folder not found'
      });
    }

    // Change to project directory and run allure open command
    const command = `cd "${projectPath}" && npx allure open allure-history/${folderName}`;

    console.log(`Executing: ${command}`);

    // Execute the command - this will open the report in the default browser
    exec(command, (error, stdout, stderr) => {
      if (error) {
        console.error('Error opening report:', error);
      } else {
        console.log('Allure opened successfully:', stdout);
      }
    });

    res.json({
      success: true,
      message: `Opening report: ${folderName} with Allure`
    });
  } catch (error) {
    console.error('Error opening report:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Delete report folder
router.post('/delete-report', async (req, res) => {
  try {
    const { projectPath, folderName } = req.body;

    if (!projectPath || !folderName) {
      return res.status(400).json({
        success: false,
        message: 'Project path and folder name are required'
      });
    }

    const folderPath = path.join(projectPath, 'allure-history', folderName);

    try {
      await fs.access(folderPath);
    } catch {
      return res.status(404).json({
        success: false,
        message: 'Folder not found'
      });
    }

    await fs.rm(folderPath, { recursive: true, force: true });

    res.json({
      success: true,
      message: `Report folder ${folderName} deleted successfully`
    });
  } catch (error) {
    console.error('Error deleting report:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

export default router;