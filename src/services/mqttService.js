const mqtt = require('mqtt');
const { mqttConfig, topics } = require('../config/mqtt');
const TestGas = require('../models/testgas');
const TestDHT = require('../models/testdht');
const TestLog = require('../models/testlog');
const TestAnemo = require('../models/testanemo');
const TestECS = require('../models/testecs');
const csv = require('csv-parser');
const { Readable } = require('stream');

class MQTTService {
  constructor() {
    this.client = null;
    this.isConnected = false;
  }

  connect() {
    const brokerUrl = `${mqttConfig.broker}:${mqttConfig.port}`;
    
    console.log(`[MQTT] Connecting to ${brokerUrl}...`);

    this.client = mqtt.connect(mqttConfig.broker, {
      port: mqttConfig.port,
      username: mqttConfig.username,
      password: mqttConfig.password,
      clientId: mqttConfig.clientId,
      clean: mqttConfig.clean,
      reconnectPeriod: mqttConfig.reconnectPeriod,
      connectTimeout: mqttConfig.connectTimeout,
    });

    this.client.on('connect', () => {
      console.log('[MQTT] ✓ Connected to broker');
      this.isConnected = true;
      this.subscribe();
    });

    this.client.on('error', (error) => {
      console.error('[MQTT] ✗ Connection error:', error.message);
      this.isConnected = false;
    });

    this.client.on('reconnect', () => {
      console.log('[MQTT] Attempting to reconnect...');
    });

    this.client.on('offline', () => {
      console.log('[MQTT] Client offline');
      this.isConnected = false;
    });

    this.client.on('message', (topic, message) => {
      this.handleMessage(topic, message);
    });
  }

  subscribe() {
    const topicsToSubscribe = [
      topics.gas, 
      topics.dht, 
      topics.status,
      topics.anemo,
      topics.ecs,
      // Batch topics
      topics.gasBatch,
      topics.dhtBatch,
      topics.anemoBatch,
      topics.ecsBatch
    ];

    topicsToSubscribe.forEach((topic) => {
      this.client.subscribe(topic, { qos: 1 }, (err) => {
        if (err) {
          console.error(`[MQTT] ✗ Failed to subscribe to ${topic}:`, err.message);
        } else {
          console.log(`[MQTT] ✓ Subscribed to topic: ${topic}`);
        }
      });
    });
  }

  async handleMessage(topic, message) {
    try {
      const payload = message.toString();
      
      // Don't log payload for batch data (too large)
      if (topic.includes('/batch')) {
        console.log(`\n[MQTT] Batch message received on ${topic}`);
      } else {
        console.log(`\n[MQTT] Message received on ${topic}`);
        console.log(`[MQTT] Payload: ${payload.substring(0, 200)}${payload.length > 200 ? '...' : ''}`);
      }

      // Parse JSON
      let data;
      try {
        data = JSON.parse(payload);
      } catch (parseError) {
        console.error('[MQTT] ✗ Invalid JSON format:', parseError.message);
        await TestLog.create(`Invalid JSON from ${topic}: ${payload.substring(0, 100)}`);
        return;
      }

      // Route berdasarkan topic
      if (topic === topics.gas) {
        await this.handleGasData(data);
      } else if (topic === topics.dht) {
        await this.handleDHTData(data);
      } else if (topic === topics.status) {
        await this.handleStatusLog(data);
      } else if (topic === topics.anemo) {
        await this.handleAnemoData(data);
      } else if (topic === topics.ecs) {
        await this.handleECSData(data);
      }
      // Batch topics - OPTIMIZED
      else if (topic === topics.gasBatch) {
        await this.handleBatchDataOptimized(data, 'gas');
      } else if (topic === topics.dhtBatch) {
        await this.handleBatchDataOptimized(data, 'dht');
      } else if (topic === topics.anemoBatch) {
        await this.handleBatchDataOptimized(data, 'anemo');
      } else if (topic === topics.ecsBatch) {
        await this.handleBatchDataOptimized(data, 'ecs');
      }

    } catch (error) {
      console.error('[MQTT] ✗ Error handling message:', error.message);
      console.error(error.stack);
    }
  }

  // ========== SINGLE DATA HANDLERS ==========
  async handleGasData(data) {
    try {
      const result = await TestGas.create(data);
      console.log(`[DATABASE] ✓ Gas data saved (ID: ${result.id})`);
      console.log(`  CO2: ${data.co2} ppm, CH4: ${data.ch4} ppm, Temp: ${data.sht31Temp}°C`);
    } catch (error) {
      console.error('[DATABASE] ✗ Failed to save gas data:', error.message);
      await TestLog.create(`Failed to save gas data: ${error.message}`);
    }
  }

  async handleDHTData(data) {
    try {
      const result = await TestDHT.create(data);
      console.log(`[DATABASE] ✓ DHT22 data saved (ID: ${result.id})`);
      console.log(`  Temp: ${data.dht22Temp}°C, Humidity: ${data.dht22Humi}%`);
    } catch (error) {
      console.error('[DATABASE] ✗ Failed to save DHT data:', error.message);
      await TestLog.create(`Failed to save DHT data: ${error.message}`);
    }
  }

  async handleAnemoData(data) {
    try {
      const result = await TestAnemo.create(data);
      console.log(`[DATABASE] ✓ Anemometer data saved (ID: ${result.id})`);
      const anemo = data.anemometer || {};
      console.log(`  N: ${anemo.utara}, S: ${anemo.selatan}, E: ${anemo.timur}, W: ${anemo.barat} m/s`);
    } catch (error) {
      console.error('[DATABASE] ✗ Failed to save anemometer data:', error.message);
      await TestLog.create(`Failed to save anemometer data: ${error.message}`);
    }
  }

  async handleECSData(data) {
    try {
      const result = await TestECS.create(data);
      console.log(`[DATABASE] ✓ ECS combined data saved (ID: ${result.id})`);
      console.log(`  DataID: ${data.dataID}, Timestamp: ${data.timestamp_ms}ms`);
    } catch (error) {
      console.error('[DATABASE] ✗ Failed to save ECS data:', error.message);
      await TestLog.create(`Failed to save ECS data: ${error.message}`);
    }
  }

  async handleStatusLog(data) {
    try {
      const logMessage = data.message || data.status || JSON.stringify(data);
      const result = await TestLog.create(logMessage);
      console.log(`[DATABASE] ✓ Status log saved (ID: ${result.id}): ${logMessage}`);
    } catch (error) {
      console.error('[DATABASE] ✗ Failed to save status log:', error.message);
    }
  }

  // ========== OPTIMIZED BATCH DATA HANDLER (CSV) ==========
  async handleBatchDataOptimized(data, dataType) {
    const startTime = Date.now();
    
    try {
      // Validate batch data structure
      if (data.type !== 'csv_batch') {
        console.error('[BATCH] ✗ Invalid batch data type');
        return;
      }

      const csvData = data.csv_data;
      const recordCount = data.record_count;
      const timestamp = data.timestamp;

      console.log(`[BATCH] Processing ${dataType} batch data`);
      console.log(`[BATCH] Expected records: ${recordCount}`);
      console.log(`[BATCH] Batch timestamp: ${timestamp}`);

      // Parse CSV
      const records = await this.parseCSV(csvData);
      console.log(`[BATCH] Parsed ${records.length} records from CSV`);

      if (records.length === 0) {
        console.log('[BATCH] ✗ No records to process');
        return;
      }

      let result;
      let savedCount = 0;

      // Process based on data type with OPTIMIZED batch insert
      if (dataType === 'gas') {
        // Use batch insert if available, otherwise fallback to Promise.all
        if (TestGas.createBatch) {
          result = await TestGas.createBatch(records);
          savedCount = result.length;
        } else {
          result = await Promise.allSettled(records.map(r => TestGas.create(r)));
          savedCount = result.filter(r => r.status === 'fulfilled').length;
        }
      } 
      else if (dataType === 'dht') {
        // DHT batch insert
        if (TestDHT.createBatch) {
          result = await TestDHT.createBatch(records);
          savedCount = result.length;
        } else {
          result = await Promise.allSettled(records.map(r => TestDHT.create(r)));
          savedCount = result.filter(r => r.status === 'fulfilled').length;
        }
      } 
      else if (dataType === 'anemo') {
        // Format records for anemo
        const anemoRecords = records.map(record => ({
          timestamp: record.timestamp,
          anemometer: {
            selatan: record.selatan,
            timur: record.timur,
            utara: record.utara,
            barat: record.barat,
            bawah: record.bawah,
            atas: record.atas
          }
        }));
        
        if (TestAnemo.createBatch) {
          result = await TestAnemo.createBatch(anemoRecords);
          savedCount = result.length;
        } else {
          result = await Promise.allSettled(anemoRecords.map(r => TestAnemo.create(r)));
          savedCount = result.filter(r => r.status === 'fulfilled').length;
        }
      } 
      else if (dataType === 'ecs') {
        // Format records for ECS
        const ecsRecords = records.map(record => ({
          timestamp: record.timestamp,
          gas: {
            co2: record.co2,
            ch4: record.ch4,
            H2OSHT31: record.H2OSHT31,
            sht31Humi: record.sht31Humi,
            sht31Temp: record.sht31Temp,
            bmp388Pressure: record.bmp388Pressure,
            bmp388Temp: record.bmp388Temp,
            bmp388ApprxAltitude: record.bmp388ApprxAltitude
          },
          anemometer: {
            selatan: record.selatan,
            timur: record.timur,
            utara: record.utara,
            barat: record.barat,
            bawah: record.bawah,
            atas: record.atas
          }
        }));
        
        if (TestECS.createBatch) {
          result = await TestECS.createBatch(ecsRecords);
          savedCount = result.length;
        } else {
          result = await Promise.allSettled(ecsRecords.map(r => TestECS.create(r)));
          savedCount = result.filter(r => r.status === 'fulfilled').length;
        }
      }

      const processingTime = ((Date.now() - startTime) / 1000).toFixed(2);
      const recordsPerSecond = (savedCount / (processingTime || 1)).toFixed(2);

      console.log(`[BATCH] ✓ Batch processing complete for ${dataType}`);
      console.log(`[BATCH]   Saved: ${savedCount}/${recordCount} records`);
      console.log(`[BATCH]   Time: ${processingTime}s (${recordsPerSecond} records/s)`);

      // Log batch processing result
      await TestLog.create(
        `Batch ${dataType}: ${savedCount}/${recordCount} records saved in ${processingTime}s at ${timestamp}`
      );

    } catch (error) {
      const processingTime = ((Date.now() - startTime) / 1000).toFixed(2);
      console.error(`[BATCH] ✗ Error processing batch ${dataType}:`, error.message);
      console.error(error.stack);
      await TestLog.create(
        `Batch ${dataType} FAILED after ${processingTime}s: ${error.message}`
      );
    }
  }

  // ========== CSV PARSER ==========
  parseCSV(csvString) {
    return new Promise((resolve, reject) => {
      const records = [];
      const stream = Readable.from([csvString]);

      stream
        .pipe(csv())
        .on('data', (row) => {
          // Convert string values to appropriate types
          const processedRow = {};
          for (const [key, value] of Object.entries(row)) {
            // Handle null/empty values
            if (value === '' || value === 'null' || value === 'None') {
              processedRow[key] = null;
            }
            // Convert numbers
            else if (!isNaN(value) && value !== '') {
              processedRow[key] = parseFloat(value);
            }
            // Keep as string
            else {
              processedRow[key] = value;
            }
          }
          records.push(processedRow);
        })
        .on('end', () => {
          resolve(records);
        })
        .on('error', (error) => {
          reject(error);
        });
    });
  }

  disconnect() {
    if (this.client) {
      this.client.end();
      console.log('[MQTT] Disconnected');
    }
  }
}

module.exports = new MQTTService();