const pool = require('../config/database');

class TestECS {
  static async create(data) {
    const query = `
      INSERT INTO testecs (
        timestamp,
        co2,
        ch4,
        h2osht31,
        sht31humi,
        sht31temp,
        bmp388pressure,
        bmp388temp,
        bmp388approxaltitude,
        selatan,
        timur,
        utara,
        barat,
        bawah,
        atas
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *;
    `;

    const gas = data.gas || {};
    const anemometer = data.anemometer || {};
    
    const values = [
      data.timestamp || new Date(),
      gas.co2,
      gas.ch4,
      gas.H2OSHT31,
      gas.sht31Humi,
      gas.sht31Temp,
      gas.bmp388Pressure,
      gas.bmp388Temp,
      gas.bmp388ApprxAltitude,
      anemometer.selatan,
      anemometer.timur,
      anemometer.utara,
      anemometer.barat,
      anemometer.bawah,
      anemometer.atas,
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('[MODEL-TESTECS] Error inserting data:', error.message);
      throw error;
    }
  }

  // ========== BATCH INSERT ==========
  static async createBatch(dataArray) {
    if (!dataArray || dataArray.length === 0) {
      return [];
    }

    const batchSize = 500;
    const batches = [];
    
    for (let i = 0; i < dataArray.length; i += batchSize) {
      batches.push(dataArray.slice(i, i + batchSize));
    }

    const allResults = [];

    for (const batch of batches) {
      const valuesClauses = [];
      const values = [];
      let paramCounter = 1;

      batch.forEach((data) => {
        const gas = data.gas || {};
        const anemometer = data.anemometer || {};
        
        const rowValues = [
          data.timestamp || new Date(),
          gas.co2,
          gas.ch4,
          gas.H2OSHT31,
          gas.sht31Humi,
          gas.sht31Temp,
          gas.bmp388Pressure,
          gas.bmp388Temp,
          gas.bmp388ApprxAltitude,
          anemometer.selatan,
          anemometer.timur,
          anemometer.utara,
          anemometer.barat,
          anemometer.bawah,
          anemometer.atas,
        ];

        const placeholders = rowValues.map(() => `$${paramCounter++}`).join(', ');
        valuesClauses.push(`(${placeholders})`);
        values.push(...rowValues);
      });

      const query = `
        INSERT INTO testecs (
          timestamp,
          co2,
          ch4,
          h2osht31,
          sht31humi,
          sht31temp,
          bmp388pressure,
          bmp388temp,
          bmp388approxaltitude,
          selatan,
          timur,
          utara,
          barat,
          bawah,
          atas
        ) VALUES ${valuesClauses.join(', ')}
        RETURNING *;
      `;

      try {
        const result = await pool.query(query, values);
        allResults.push(...result.rows);
      } catch (error) {
        console.error('[MODEL-TESTECS] Error batch inserting data:', error.message);
        throw error;
      }
    }

    return allResults;
  }

  static async getLatest(limit = 10) {
    const query = `
      SELECT * FROM testecs 
      ORDER BY created_at DESC 
      LIMIT $1;
    `;
    
    try {
      const result = await pool.query(query, [limit]);
      return result.rows;
    } catch (error) {
      console.error('[MODEL-TESTECS] Error fetching data:', error.message);
      throw error;
    }
  }
}

module.exports = TestECS;