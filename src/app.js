const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const TestGas = require('./models/testgas');
const TestDHT = require('./models/testdht');
const TestLog = require('./models/testlog');
const TestAnemo = require('./models/testanemo');
const TestECS = require('./models/testecs');

const app = express();

// Middleware
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    service: 'Portenta H7 Backend',
  });
});

// API Routes - Get latest data
app.get('/api/gas', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const data = await TestGas.getLatest(limit);
    res.json({
      success: true,
      count: data.length,
      data: data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

app.get('/api/dht', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const data = await TestDHT.getLatest(limit);
    res.json({
      success: true,
      count: data.length,
      data: data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

app.get('/api/anemo', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const data = await TestAnemo.getLatest(limit);
    res.json({
      success: true,
      count: data.length,
      data: data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

app.get('/api/ecs', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const data = await TestECS.getLatest(limit);
    res.json({
      success: true,
      count: data.length,
      data: data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

app.get('/api/logs', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const data = await TestLog.getLatest(limit);
    res.json({
      success: true,
      count: data.length,
      data: data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
  });
});

// Error Handler
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.stack);
  res.status(500).json({
    success: false,
    error: err.message,
  });
});

module.exports = app;