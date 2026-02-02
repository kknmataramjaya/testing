require('dotenv').config();
const app = require('./src/app');
const mqttService = require('./src/services/mqttService');

const PORT = process.env.PORT || 3000;

// Start Express Server
const server = app.listen(PORT, () => {
  console.log('='.repeat(70));
  console.log('   Portenta H7 Environmental Monitoring Backend');
  console.log('='.repeat(70));
  console.log(`  HTTP Server    : http://localhost:${PORT}`);
  console.log(`  Database       : ${process.env.DB_HOST}:${process.env.DB_PORT}`);
  console.log(`  MQTT Broker    : ${process.env.MQTT_BROKER}`);
  console.log('='.repeat(70));
  console.log('');
});

// Connect to MQTT Broker
mqttService.connect();

// Graceful Shutdown
process.on('SIGINT', async () => {
  console.log('\n[SHUTDOWN] Shutting down gracefully...');
  
  mqttService.disconnect();
  
  server.close(() => {
    console.log('[SHUTDOWN] HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', async () => {
  console.log('\n[SHUTDOWN] SIGTERM received');
  mqttService.disconnect();
  server.close(() => {
    process.exit(0);
  });
});
