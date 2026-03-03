import fs from 'fs/promises';
import path from 'path';
import { exec, spawn } from 'child_process';
import os from 'os';

export class FileService {
  
  // Get directory contents for browsing
  async browseDirectory(currentPath = os.homedir()) {
    try {
      // Read directory contents
      const items = await fs.readdir(currentPath, { withFileTypes: true });
      
      const contents = await Promise.all(items.map(async (item) => {
        const itemPath = path.join(currentPath, item.name);
        let stats = null;
        try {
          stats = await fs.stat(itemPath);
        } catch (err) {
          // Ignore permission errors
        }
        
        return {
          name: item.name,
          path: itemPath,
          isDirectory: item.isDirectory(),
          isFile: item.isFile(),
          size: stats?.size || null,
          modifiedTime: stats?.mtime || null
        };
      }));

      // Sort: directories first, then files
      contents.sort((a, b) => {
        if (a.isDirectory && !b.isDirectory) return -1;
        if (!a.isDirectory && b.isDirectory) return 1;
        return a.name.localeCompare(b.name);
      });

      // Get parent directory path
      const parentPath = path.dirname(currentPath);

      // Get drives on Windows
      let drives = [];
      if (process.platform === 'win32') {
        drives = await this.getWindowsDrives();
      }

      return {
        success: true,
        currentPath,
        parentPath: parentPath !== currentPath ? parentPath : null,
        contents,
        drives: drives.length > 0 ? drives : ['/']
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to read directory: ${error.message}`
      };
    }
  }

  // Select and validate a directory
  async selectDirectory(directoryPath) {
    try {
      // Verify directory exists
      await fs.access(directoryPath);
      const stats = await fs.stat(directoryPath);
      
      if (!stats.isDirectory()) {
        return {
          success: false,
          message: 'Selected path is not a directory'
        };
      }

      // Check if it's a valid project (has package.json)
      const hasPackageJson = await this.checkPackageJson(directoryPath);
      
      // Read package.json if it exists
      let packageInfo = null;
      if (hasPackageJson) {
        try {
          const packageJsonContent = await fs.readFile(path.join(directoryPath, 'package.json'), 'utf-8');
          packageInfo = JSON.parse(packageJsonContent);
        } catch (err) {
          // Ignore parse errors
        }
      }

      return {
        success: true,
        path: directoryPath,
        name: path.basename(directoryPath),
        isValidProject: hasPackageJson,
        packageInfo: packageInfo ? {
          name: packageInfo.name,
          version: packageInfo.version,
          scripts: packageInfo.scripts ? Object.keys(packageInfo.scripts) : []
        } : null,
        message: hasPackageJson ? 'Valid project directory' : 'Warning: No package.json found'
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to select directory: ${error.message}`
      };
    }
  }

  // Check if directory has package.json
  async checkPackageJson(dirPath) {
    try {
      await fs.access(path.join(dirPath, 'package.json'));
      return true;
    } catch {
      return false;
    }
  }

  // Get Windows drives
  async getWindowsDrives() {
    const drives = [];
    for (let i = 65; i <= 90; i++) {
      const drive = `${String.fromCharCode(i)}:\\`;
      try {
        await fs.access(drive);
        drives.push(drive);
      } catch {
        // Drive doesn't exist or not accessible
      }
    }
    return drives;
  }

  // List contents of a directory (simpler version for quick access)
  async listDirectory(dirPath) {
    try {
      const files = await fs.readdir(dirPath);
      return {
        success: true,
        files
      };
    } catch (error) {
      return {
        success: false,
        message: error.message
      };
    }
  }
}