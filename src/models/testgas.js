const pool = require('../config/database');

class TestGas {
  static async create(data) {
    const query = `
      INSERT INTO testgas (
        timestamp,
        co2,
        ch4,
        h2osht31,
        sht31humi,
        sht31temp,
        bmp388pressure,
        bmp388temp,
        bmp388approxaltitude
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *;
    `;

    const values = [
      data.timestamp || new Date(),
      data.co2,
      data.ch4,
      data.H2OSHT31,
      data.sht31Humi,
      data.sht31Temp,
      data.bmp388Pressure,
      data.bmp388Temp,
      data.bmp388ApprxAltitude,
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('[MODEL-TESTGAS] Error inserting data:', error.message);
      throw error;
    }
  }

  // ========== BATCH INSERT - OPTIMIZED ==========
  static async createBatch(dataArray) {
    if (!dataArray || dataArray.length === 0) {
      return [];
    }

    const batchSize = 500; // Insert 500 records per batch
    const batches = [];
    
    // Split into smaller batches to avoid parameter limit
    for (let i = 0; i < dataArray.length; i += batchSize) {
      batches.push(dataArray.slice(i, i + batchSize));
    }

    const allResults = [];

    for (const batch of batches) {
      const valuesClauses = [];
      const values = [];
      let paramCounter = 1;

      batch.forEach((data) => {
        const rowValues = [
          data.timestamp || new Date(),
          data.co2,
          data.ch4,
          data.H2OSHT31,
          data.sht31Humi,
          data.sht31Temp,
          data.bmp388Pressure,
          data.bmp388Temp,
          data.bmp388ApprxAltitude,
        ];

        const placeholders = rowValues.map(() => `$${paramCounter++}`).join(', ');
        valuesClauses.push(`(${placeholders})`);
        values.push(...rowValues);
      });

      const query = `
        INSERT INTO testgas (
          timestamp,
          co2,
          ch4,
          h2osht31,
          sht31humi,
          sht31temp,
          bmp388pressure,
          bmp388temp,
          bmp388approxaltitude
        ) VALUES ${valuesClauses.join(', ')}
        RETURNING *;
      `;

      try {
        const result = await pool.query(query, values);
        allResults.push(...result.rows);
      } catch (error) {
        console.error('[MODEL-TESTGAS] Error batch inserting data:', error.message);
        throw error;
      }
    }

    return allResults;
  }

  static async getLatest(limit = 10) {
    const query = `
      SELECT * FROM testgas 
      ORDER BY created_at DESC 
      LIMIT $1;
    `;
    
    try {
      const result = await pool.query(query, [limit]);
      return result.rows;
    } catch (error) {
      console.error('[MODEL-TESTGAS] Error fetching data:', error.message);
      throw error;
    }
  }

  static async getByDateRange(startDate, endDate, limit = 1000) {
    const query = `
      SELECT * FROM testgas 
      WHERE timestamp BETWEEN $1 AND $2
      ORDER BY timestamp DESC 
      LIMIT $3;
    `;
    
    try {
      const result = await pool.query(query, [startDate, endDate, limit]);
      return result.rows;
    } catch (error) {
      console.error('[MODEL-TESTGAS] Error fetching data by date range:', error.message);
      throw error;
    }
  }
}

module.exports = TestGas;