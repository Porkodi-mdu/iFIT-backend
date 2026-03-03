import express from "express";
import cors from "cors";
import deviceRoutes from "./routes/deviceInfo_route.js";
import testRoutes from "./routes/testRoutes.js";
import excelRoutes from "./routes/excelRoutes.js"; // Add this
import fileRoutes from "./routes/fileRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";

const app = express();
// const PORT = 3001;
const PORT = process.env.PORT || 3001; // Use Render-assigned port
// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
console.log('📝 Registering routes...');
app.use("/api", deviceRoutes);
app.use("/api", testRoutes);
app.use("/api", excelRoutes); // Add this
app.use("/api", fileRoutes);
app.use("/api", reportRoutes);
console.log('✅ Routes registered');

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Error handling
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.stack);
  res.status(500).json({
    success: false,
    message: err.message
  });
});

const server = app.listen(PORT, () => {
  // console.log(`Server running on http://localhost:${PORT}`);
  // console.log(`API available at http://localhost:${PORT}/api`);
  console.log(`Server running on port ${PORT}`);
  console.log(`API available at /api`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down server...');
  server.close(() => process.exit(0));
});