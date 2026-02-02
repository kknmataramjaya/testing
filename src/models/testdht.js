const pool = require('../config/database');

class TestDHT {
  static async create(data) {
    const query = `
      INSERT INTO testdht (
        timestamp,
        dht22temp,
        dht22humi,
        dht22heatindex
      ) VALUES ($1, $2, $3, $4)
      RETURNING *;
    `;

    const values = [
      data.timestamp || new Date(),
      data.dht22Temp,
      data.dht22Humi,
      data.dht22HeatIndex,
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('[MODEL-TESTDHT] Error inserting data:', error.message);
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
        const rowValues = [
          data.timestamp || new Date(),
          data.dht22Temp,
          data.dht22Humi,
          data.dht22HeatIndex,
        ];

        const placeholders = rowValues.map(() => `$${paramCounter++}`).join(', ');
        valuesClauses.push(`(${placeholders})`);
        values.push(...rowValues);
      });

      const query = `
        INSERT INTO testdht (
          timestamp,
          dht22temp,
          dht22humi,
          dht22heatindex
        ) VALUES ${valuesClauses.join(', ')}
        RETURNING *;
      `;

      try {
        const result = await pool.query(query, values);
        allResults.push(...result.rows);
      } catch (error) {
        console.error('[MODEL-TESTDHT] Error batch inserting data:', error.message);
        throw error;
      }
    }

    return allResults;
  }

  static async getLatest(limit = 10) {
    const query = `
      SELECT * FROM testdht 
      ORDER BY created_at DESC 
      LIMIT $1;
    `;
    
    try {
      const result = await pool.query(query, [limit]);
      return result.rows;
    } catch (error) {
      console.error('[MODEL-TESTDHT] Error fetching data:', error.message);
      throw error;
    }
  }
}

module.exports = TestDHT;