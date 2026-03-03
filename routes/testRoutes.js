import { TestExecutionService } from '../services/TestExecutionService.js';
import fs from 'fs/promises';
import path from 'path';

const testService = new TestExecutionService();
import express from "express";
import { spawn } from "child_process";
import treeKill from "tree-kill";
import os from "os";

const router = express.Router();

const runningProcesses = new Map();


// Get test files from project
router.post('/test-files', async (req, res) => {
  try {
    const { projectPath } = req.body;

    if (!projectPath) {
      return res.status(400).json({
        success: false,
        message: 'Project path is required'
      });
    }

    const testDir = path.join(projectPath, 'test/specs');

    try {
      const files = await fs.readdir(testDir);
      const testFiles = files
        .filter(file => file.endsWith('.ts') || file.endsWith('.js'))
        .map(file => ({
          name: file,
          path: `./test/specs/${file}`,
          displayPath: file
        }));

      res.json({
        success: true,
        files: testFiles
      });
    } catch (err) {
      // If test/specs doesn't exist, return empty array
      res.json({
        success: true,
        files: []
      });
    }
  } catch (error) {
    console.error('Error fetching test files:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

//   try {

//     const {
//       projectPath,
//       testFiles,
//       platform,
//       package: testPackage,
//       deviceInfo
//     } = req.body;


//     if (!projectPath) {
//       return res.status(400).json({
//         success: false,
//         message: 'Project path is required'
//       });
//     }


//     if (!testFiles || testFiles.length === 0) {
//       return res.status(400).json({
//         success: false,
//         message: 'At least one test file is required'
//       });
//     }


//     console.log(
//       `Running ${testFiles.length} test files in: ${projectPath}`
//     );


//     await testService.writeEnvFile(
//       projectPath,
//       platform,
//       deviceInfo,
//       testPackage,
//       testFiles
//     );


//     const env = {

//       ...process.env,

//       PLATFORM: platform || '',

//       TEST_PACKAGE: testPackage || '',

//       TEST_FILES: testFiles.join(',')

//     };


//     let output = "";

//     let errorOutput = "";

//     let responseSent = false;



//     const childProcess = spawn(
//       "npm",
//       ["run", "test"],
//       {
//         cwd: projectPath,
//         shell: true,
//         env
//       }
//     );



//     childProcess.stdout.on('data', (data) => {

//       const text = data.toString();

//       console.log(text);

//       output += text;

//     });



//     childProcess.stderr.on('data', (data) => {

//       const text = data.toString();

//       console.log(text);

//       errorOutput += text;

//     });



//     childProcess.on('close', (code) => {

//       if (responseSent) return;

//       responseSent = true;



//       if (code === 0) {

//         console.log("Tests completed successfully");

//         return res.json({

//           success: true,

//           message: "Tests completed successfully",

//           output

//         });

//       }



//       console.log("Tests completed with error");

//       return res.json({

//         success: true,

//         message: "Automation completed with some tests failed",

//         output,

//         error: errorOutput

//       });

//     });



//     childProcess.on('error', (err) => {

//       if (responseSent) return;

//       responseSent = true;


//       return res.status(500).json({

//         success: false,

//         message: "Process error",

//         error: err.message

//       });

//     });


//   }
//   catch (error) {

//     console.error(error);

//     return res.status(500).json({

//       success: false,

//       message: error.message

//     });

//   }

// });


// Run all tests

// router.post('/run-multiple-tests', async (req, res) => {

//   const {
//     projectPath,
//     testFiles,
//     platform,
//     package: testPackage,
//     deviceInfo
//   } = req.body;

//   await testService.writeEnvFile(
//     projectPath,
//     platform,
//     deviceInfo,
//     testPackage,
//     testFiles
//   );

//   const env = {
//     ...process.env,
//     PLATFORM: platform || '',
//     TEST_PACKAGE: testPackage || '',
//     TEST_FILES: testFiles.join(',')
//   };


//   const processId = Date.now().toString();

//   const childProcess = spawn(
//     "npm",
//     ["run", "test"],
//     {
//       cwd: projectPath,
//       shell: true,
//       env
//     }
//   );


//   testService.runningProcesses.set(processId, {
//     process: childProcess
//   });


//   // Important
//   res.writeHead(200, {
//     "Content-Type": "text/plain",
//     "Transfer-Encoding": "chunked"
//   });


//   res.write(`Process Started\n`);
//   res.write(`ProcessId: ${processId}\n\n`);


//   childProcess.stdout.on('data', (data) => {

//     const text = data.toString();

//     console.log(text);

//     res.write(text); // send to React

//   });


//   childProcess.stderr.on('data', (data) => {

//     const text = data.toString();

//     console.log(text);

//     res.write(text);

//   });


//   childProcess.on('close', (code) => {

//     testService.runningProcesses.delete(processId);

//     res.write(`\nProcess Finished\n`);

//     res.end();

//   });


// });

router.post("/run-multiple-tests", async (req, res) => {
  try {
    const {
      projectPath,
      testFiles,
      platform,
      package: testPackage,
      deviceInfo
    } = req.body;

    console.log("Test Package : ", testPackage)
    await testService.writeEnvFile(
      projectPath,
      platform,
      deviceInfo,
      testPackage,
      testFiles
    );

    if (!projectPath || !testFiles?.length) {
      return res.status(400).json({
        success: false,
        message: "Project path and test files are required"
      });
    }

    const normalizedPath = path.resolve(projectPath);

    try {
      await fs.access(normalizedPath);
    } catch {
      return res.status(400).json({
        success: false,
        message: "Project path does not exist"
      });
    }

    const processId = Date.now().toString();

    // ✅ Correct cross-platform npm command
    const npmCommand = os.platform() === "win32" ? "npm.cmd" : "npm";

    const childProcess = spawn(
      npmCommand,
      ["run", "test"],
      {
        cwd: normalizedPath,
        shell: true,          // IMPORTANT
        windowsHide: true,    // Prevents new cmd window
        env: { ...process.env }
      }
    );

    runningProcesses.set(processId, { process: childProcess });

    // ✅ Streaming response (live logs)
    res.writeHead(200, {
      "Content-Type": "text/plain",
      "Transfer-Encoding": "chunked"
    });

    res.write(`Process Started\n`);
    res.write(`ProcessId: ${processId}\n\n`);

    childProcess.stdout.on("data", (data) => {
      res.write(data.toString());
    });

    childProcess.stderr.on("data", (data) => {
      res.write(data.toString());
    });

    childProcess.on("close", (code) => {
      runningProcesses.delete(processId);
      res.write(`\nProcess Finished (Exit Code: ${code})\n`);
      res.end();
    });

    childProcess.on("error", (err) => {
      runningProcesses.delete(processId);
      res.write(`\nProcess Error: ${err.message}\n`);
      res.end();
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

router.post('/run-test', async (req, res) => {
  try {
    const { projectPath, platform, package: testPackage, deviceInfo } = req.body;

    if (!projectPath) {
      return res.status(400).json({
        success: false,
        message: 'Project path is required'
      });
    }

    console.log(`Running all tests in: ${projectPath}`);

    // Write .env file with selected configuration
    await testService.writeEnvFile(projectPath, platform, deviceInfo, testPackage);

    const result = await testService.runNpmTestSimple(projectPath, {
      platform,
      package: testPackage,
      deviceInfo
    });

    res.json(result);
  } catch (error) {
    console.error('Test execution error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Stop all tests
// router.post('/stop-all-tests', async (req, res) => {
//   try {
//     console.log('Stopping all tests...');
//     const result = await testService.stopAllTests();
//     res.json(result);
//   } catch (error) {
//     console.error('Stop all tests error:', error);
//     res.status(500).json({
//       success: false,
//       message: error.message
//     });
//   }
// });

router.post("/stop-all-tests", async (req, res) => {
  try {
    console.log("Stopping all test processes...");

    let stoppedCount = 0;
    const errors = [];

    for (const [processId, processInfo] of runningProcesses.entries()) {
      try {
        const proc = processInfo.process;

        if (proc && proc.pid) {
          console.log(`Killing process ${processId} (PID: ${proc.pid})`);

          //Cross-platform kill
          treeKill(proc.pid, "SIGKILL");

          runningProcesses.delete(processId);
          stoppedCount++;
        }

      } catch (err) {
        errors.push(`Error stopping ${processId}: ${err.message}`);
      }
    }

    res.json({
      success: true,
      stoppedCount,
      message: `Stopped ${stoppedCount} running test processes`,
      errors: errors.length ? errors : undefined
    });

  } catch (error) {
    console.error("Stop all tests error:", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Stop specific test
router.post('/stop-test/:processId', async (req, res) => {
  try {
    const { processId } = req.params;
    console.log(`Stopping test with process ID: ${processId}`);
    const result = await testService.stopTest(processId);
    res.json(result);
  } catch (error) {
    console.error('Stop test error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get test status
router.get('/test-status/:processId', async (req, res) => {
  try {
    const { processId } = req.params;
    const result = await testService.getTestStatus(processId);
    res.json(result);
  } catch (error) {
    console.error('Test status error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

export default router;