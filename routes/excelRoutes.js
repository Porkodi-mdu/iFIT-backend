import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import XLSX from 'xlsx';

const router = express.Router();
const TARGET_FILENAME = 'TestInputSheet.xlsx';

// Get Excel files from project test/data folder (filtered for target file only)
router.post('/excel-files', async (req, res) => {
  try {
    const { projectPath } = req.body;
    
    if (!projectPath) {
      return res.status(400).json({
        success: false,
        message: 'Project path is required'
      });
    }

    const dataDir = path.join(projectPath, 'test', 'data');
    
    try {
      const files = await fs.readdir(dataDir);
      const excelFiles = files
        .filter(file => file === TARGET_FILENAME)
        .map(file => ({
          name: file,
          path: path.join(dataDir, file),
          size: 0
        }));

      for (let file of excelFiles) {
        const stats = await fs.stat(file.path);
        file.size = stats.size;
      }
      
      res.json({
        success: true,
        files: excelFiles
      });
    } catch (err) {
      res.json({
        success: true,
        files: []
      });
    }
  } catch (error) {
    console.error('Error fetching Excel files:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get sheets from Excel file
router.post('/excel-sheets', async (req, res) => {
  try {
    const { projectPath, filename } = req.body;
    
    if (!projectPath || !filename) {
      return res.status(400).json({
        success: false,
        message: 'Project path and filename are required'
      });
    }

    if (filename !== TARGET_FILENAME) {
      return res.status(400).json({
        success: false,
        message: `Only ${TARGET_FILENAME} is supported`
      });
    }

    const filePath = path.join(projectPath, 'test', 'data', filename);
    
    try {
      await fs.access(filePath);
    } catch {
      return res.status(404).json({
        success: false,
        message: 'File not found'
      });
    }

    const workbook = XLSX.readFile(filePath);
    const sheets = workbook.SheetNames.map(name => ({
      name,
      rowCount: XLSX.utils.sheet_to_json(workbook.Sheets[name]).length
    }));
    
    res.json({
      success: true,
      sheets
    });
  } catch (error) {
    console.error('Error reading Excel file:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get data from specific sheet
router.post('/sheet-data', async (req, res) => {
  try {
    const { projectPath, filename, sheetName } = req.body;
    
    if (!projectPath || !filename || !sheetName) {
      return res.status(400).json({
        success: false,
        message: 'Project path, filename and sheet name are required'
      });
    }

    if (filename !== TARGET_FILENAME) {
      return res.status(400).json({
        success: false,
        message: `Only ${TARGET_FILENAME} is supported`
      });
    }

    const filePath = path.join(projectPath, 'test', 'data', filename);
    
    try {
      await fs.access(filePath);
    } catch {
      return res.status(404).json({
        success: false,
        message: 'File not found'
      });
    }

    const workbook = XLSX.readFile(filePath);
    
    if (!workbook.Sheets[sheetName]) {
      return res.status(404).json({
        success: false,
        message: 'Sheet not found'
      });
    }

    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet);
    const columns = data.length > 0 ? Object.keys(data[0]) : [];
    
    res.json({
      success: true,
      data,
      columns
    });
  } catch (error) {
    console.error('Error reading sheet data:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// APPEND data to Excel (for adding new rows)
router.post('/append-to-excel', async (req, res) => {
  try {
    const { projectPath, filename, sheetName, data } = req.body;
    
    if (!projectPath || !filename || !sheetName || !data) {
      return res.status(400).json({
        success: false,
        message: 'Project path, filename, sheet name and data are required'
      });
    }

    if (filename !== TARGET_FILENAME) {
      return res.status(400).json({
        success: false,
        message: `Only ${TARGET_FILENAME} is supported`
      });
    }

    const filePath = path.join(projectPath, 'test', 'data', filename);
    const dataDir = path.join(projectPath, 'test', 'data');
    
    await fs.mkdir(dataDir, { recursive: true });
    
    let workbook;
    let existingData = [];

    try {
      await fs.access(filePath);
      workbook = XLSX.readFile(filePath);
      
      if (workbook.Sheets[sheetName]) {
        existingData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
      }
    } catch {
      workbook = XLSX.utils.book_new();
    }

    const dataArray = Array.isArray(data) ? data : [data];
    const combinedData = [...existingData, ...dataArray];
    
    const worksheet = XLSX.utils.json_to_sheet(combinedData);

    if (workbook.SheetNames.includes(sheetName)) {
      const index = workbook.SheetNames.indexOf(sheetName);
      workbook.SheetNames.splice(index, 1);
    }
    
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    XLSX.writeFile(workbook, filePath);
    
    res.json({
      success: true,
      message: `Data appended to ${filename} - ${sheetName}`,
      rowCount: combinedData.length
    });
  } catch (error) {
    console.error('Error appending to Excel:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// REPLACE entire sheet data (for updates)
router.post('/replace-sheet', async (req, res) => {
  try {
    const { projectPath, filename, sheetName, data } = req.body;
    
    if (!projectPath || !filename || !sheetName || !data) {
      return res.status(400).json({
        success: false,
        message: 'Project path, filename, sheet name and data are required'
      });
    }

    if (filename !== TARGET_FILENAME) {
      return res.status(400).json({
        success: false,
        message: `Only ${TARGET_FILENAME} is supported`
      });
    }

    const filePath = path.join(projectPath, 'test', 'data', filename);
    const dataDir = path.join(projectPath, 'test', 'data');
    
    await fs.mkdir(dataDir, { recursive: true });
    
    let workbook;

    try {
      await fs.access(filePath);
      workbook = XLSX.readFile(filePath);
    } catch {
      workbook = XLSX.utils.book_new();
    }

    const dataArray = Array.isArray(data) ? data : [data];
    const worksheet = XLSX.utils.json_to_sheet(dataArray);

    if (workbook.SheetNames.includes(sheetName)) {
      const index = workbook.SheetNames.indexOf(sheetName);
      workbook.SheetNames.splice(index, 1);
    }
    
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    XLSX.writeFile(workbook, filePath);
    
    res.json({
      success: true,
      message: `Sheet ${sheetName} replaced successfully`,
      rowCount: dataArray.length
    });
  } catch (error) {
    console.error('Error replacing sheet:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Delete row
router.post('/delete-row', async (req, res) => {
  try {
    const { projectPath, filename, sheetName, rowIndex } = req.body;
    
    if (!projectPath || !filename || !sheetName || rowIndex === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Project path, filename, sheet name and row index are required'
      });
    }

    if (filename !== TARGET_FILENAME) {
      return res.status(400).json({
        success: false,
        message: `Only ${TARGET_FILENAME} is supported`
      });
    }

    const filePath = path.join(projectPath, 'test', 'data', filename);
    
    const workbook = XLSX.readFile(filePath);
    
    if (!workbook.Sheets[sheetName]) {
      return res.status(404).json({
        success: false,
        message: 'Sheet not found'
      });
    }

    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet);
    
    if (rowIndex >= 0 && rowIndex < data.length) {
      data.splice(rowIndex, 1);
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid row index'
      });
    }

    const newWorksheet = XLSX.utils.json_to_sheet(data);
    
    const index = workbook.SheetNames.indexOf(sheetName);
    workbook.SheetNames.splice(index, 1);
    
    XLSX.utils.book_append_sheet(workbook, newWorksheet, sheetName);
    XLSX.writeFile(workbook, filePath);

    res.json({
      success: true,
      message: 'Row deleted successfully',
      remainingRows: data.length
    });
  } catch (error) {
    console.error('Error deleting row:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

export default router;