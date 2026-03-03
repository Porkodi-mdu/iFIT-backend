import { exec, spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';


export class TestExecutionService {
  constructor() {
    this.runningProcesses = new Map();
  }
  // Write environment variables based on selected platform
  async writeEnvFile(projectPath, platform, deviceInfo, selectedPackage, testFiles) {
    try {

      const envFilePath = path.join(projectPath, 'ifitTest.env');

      // Read existing .env file if exists
      let existingEnv = {};

      try {
        const envContent = await fs.readFile(envFilePath, 'utf-8');

        const envLines = envContent.split('\n');

        envLines.forEach(line => {
          const [key, value] = line.split('=');

          if (key && value) {
            existingEnv[key.trim()] = value.trim();
          }
        });

      } catch (error) {
        console.log('No existing .env file, creating new one');
      }

      // Prepare testFiles string
      let testFilesValue = '';

      if (testFiles && Array.isArray(testFiles)) {
        testFilesValue = testFiles.join(',');
      }

      console.log("Selected App Package : ", selectedPackage)

      // Base config
      let envConfig = {
        APP_BUNDLE_ID: selectedPackage || 'com.ifit.atlasapp',
        TEST_FILES: testFilesValue
      };

      if (platform === 'android') {

        envConfig = {
          ...envConfig,

          ANDROID_DEVICE_NAME:
            deviceInfo?.deviceId ||
            existingEnv.ANDROID_DEVICE_NAME ||
            '',

          ANDROID_VERSION:
            deviceInfo?.version ||
            existingEnv.ANDROID_VERSION ||
            '',

          IOS_UDID: '',
          IOS_VERSION: '',
          IOS_WDA_BUNDLE_ID: '',
          IOS_XCODE_ORG_ID: ''
        };

      }

      else if (platform === 'ios') {

        console.log("Device details before writing", deviceInfo)


        envConfig = {
          ...envConfig,

          IOS_UDID:
            deviceInfo?.deviceId ||
            existingEnv.IOS_UDID ||
            '',

          IOS_VERSION:
            deviceInfo?.version ||
            existingEnv.IOS_VERSION ||
            '',

          IOS_WDA_BUNDLE_ID:
            deviceInfo?.bundleId,

          IOS_XCODE_ORG_ID:
            deviceInfo?.selectedCertificate,

          ANDROID_UDID: '',
          ANDROID_VERSION: '',
          ANDROID_DEVICE_NAME: ''
        };

      }

      // Convert to env format
      const envContent = Object.entries(envConfig)
        .map(([key, value]) => `${key}=${value}`)
        .join('\n');

      await fs.writeFile(envFilePath, envContent);

      console.log(`✅ .env updated at ${envFilePath}`);

      return {
        success: true,
        path: envFilePath,
        config: envConfig
      };

    } catch (error) {

      console.error('Error writing env:', error);

      return {
        success: false,
        message: error.message
      };

    }
  }

  // Run all tests (simple version)
  async runNpmTestSimple(projectPath, options = {}) {
    try {
      // Check if directory exists
      try {
        await fs.access(projectPath);
      } catch {
        return {
          success: false,
          message: 'Project directory does not exist'
        };
      }

      // Check for package.json
      const packageJsonPath = path.join(projectPath, 'package.json');
      try {
        await fs.access(packageJsonPath);
      } catch {
        return {
          success: false,
          message: 'No package.json found in the selected directory'
        };
      }

      // Prepare environment variables
      const env = {
        ...process.env,
        PLATFORM: options.platform || '',
        TEST_PACKAGE: options.package || ''
      };

      // Generate unique process ID
      const processId = uuidv4();

      // Run npm test
      return new Promise((resolve) => {
        const testProcess = exec('npm run test', { cwd: projectPath, env }, (error, stdout, stderr) => {
          if (error) {
            resolve({
              success: false,
              message: error.message,
              output: stdout,
              error: stderr
            });
          } else {
            resolve({
              success: true,
              output: stdout,
              error: stderr
            });
          }
        });

        this.runningProcesses.set(processId, {
          process: testProcess,
          startTime: new Date(),
          projectPath,
          options
        });

        const result = {
          success: true,
          processId,
          message: `Test process started for ${options.platform}`,
          output: `Test execution started for ${options.platform}...\nRunning all tests\n`
        };

        testProcess.on('exit', () => {
          this.runningProcesses.delete(processId);
        });

        resolve(result);
      });
    } catch (error) {
      return {
        success: false,
        message: error.message
      };
    }
  }

  // // Stop all tests
  // async stopAllTests() {
  //   let stoppedCount = 0;
  //   const errors = [];

  //   for (const [processId, processInfo] of this.runningProcesses.entries()) {
  //     try {
  //       if (processInfo.process && processInfo.process.kill) {
  //         processInfo.process.kill('SIGTERM');

  //         setTimeout(() => {
  //           try {
  //             if (processInfo.process && processInfo.process.kill) {
  //               processInfo.process.kill('SIGKILL');
  //             }
  //           } catch (e) {
  //             console.error(`Error force killing process ${processId}:`, e);
  //           }
  //         }, 3000);

  //         this.runningProcesses.delete(processId);
  //         stoppedCount++;
  //       }
  //     } catch (error) {
  //       errors.push(`Error stopping process ${processId}: ${error.message}`);
  //     }
  //   }

  //   return {
  //     success: true,
  //     stoppedCount,
  //     message: `Stopped ${stoppedCount} test processes`,
  //     errors: errors.length > 0 ? errors : undefined
  //   };
  // }

  // Stop all tests
  async stopAllTests() {
    let stoppedCount = 0;
    const errors = [];

    for (const [processId, processInfo] of this.runningProcesses.entries()) {
      try {
        const proc = processInfo.process;

        if (proc && proc.kill) {

          console.log(`Stopping process ${processId} gracefully...`);

          // 1 Try graceful shutdown (same as Ctrl+C)
          proc.kill('SIGINT');

          // 2 If still alive after 5 seconds → SIGTERM
          setTimeout(() => {
            try {
              if (!proc.killed) {
                console.log(`Sending SIGTERM to process ${processId}`);
                proc.kill('SIGTERM');
              }
            } catch (e) {
              console.error(`Error sending SIGTERM to ${processId}:`, e);
            }
          }, 5000);

          // 3 Final force kill
          setTimeout(() => {
            try {
              if (!proc.killed) {
                console.log(`Force killing process ${processId}`);
                proc.kill('SIGKILL');
              }
            } catch (e) {
              console.error(`Error force killing process ${processId}:`, e);
            }
          }, 8000);

          this.runningProcesses.delete(processId);
          stoppedCount++;
        }

      } catch (error) {
        errors.push(`Error stopping process ${processId}: ${error.message}`);
      }
    }

    return {
      success: true,
      stoppedCount,
      message: `Stopped ${stoppedCount} test processes`,
      errors: errors.length > 0 ? errors : undefined
    };
  }



  // Stop specific test
  async stopTest(processId) {
    try {
      const processInfo = this.runningProcesses.get(processId);

      if (!processInfo) {
        return {
          success: false,
          message: `No running test found with process ID: ${processId}`
        };
      }

      if (processInfo.process && processInfo.process.kill) {
        processInfo.process.kill('SIGTERM');

        setTimeout(() => {
          try {
            if (this.runningProcesses.has(processId) &&
              processInfo.process &&
              processInfo.process.kill) {
              processInfo.process.kill('SIGKILL');
              this.runningProcesses.delete(processId);
            }
          } catch (e) {
            console.error(`Error force killing process ${processId}:`, e);
          }
        }, 3000);

        this.runningProcesses.delete(processId);

        return {
          success: true,
          message: `Test process ${processId} stopped successfully`
        };
      } else {
        return {
          success: false,
          message: `Cannot stop process ${processId}: no kill method available`
        };
      }
    } catch (error) {
      return {
        success: false,
        message: `Error stopping test: ${error.message}`
      };
    }
  }

  // Get test status
  getTestStatus(processId) {
    const processInfo = this.runningProcesses.get(processId);

    if (!processInfo) {
      return {
        success: true,
        isRunning: false,
        message: 'No test running with this process ID'
      };
    }

    return {
      success: true,
      isRunning: true,
      processId,
      startTime: processInfo.startTime,
      projectPath: processInfo.projectPath,
      runningTime: Date.now() - processInfo.startTime.getTime()
    };
  }
}