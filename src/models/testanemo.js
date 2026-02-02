const pool = require('../config/database');

class TestAnemo {
  static async create(data) {
    const query = `
      INSERT INTO testanemo (
        timestamp,
        selatan,
        timur,
        utara,
        barat,
        bawah,
        atas
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `;

    const anemometer = data.anemometer || {};
    
    const values = [
      data.timestamp || new Date(),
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
      console.error('[MODEL-TESTANEMO] Error inserting data:', error.message);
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
        const anemometer = data.anemometer || {};
        
        const rowValues = [
          data.timestamp || new Date(),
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
        INSERT INTO testanemo (
          timestamp,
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
        console.error('[MODEL-TESTANEMO] Error batch inserting data:', error.message);
        throw error;
      }
    }

    return allResults;
  }

  static async getLatest(limit = 10) {
    const query = `
      SELECT * FROM testanemo 
      ORDER BY created_at DESC 
      LIMIT $1;
    `;
    
    try {
      const result = await pool.query(query, [limit]);
      return result.rows;
    } catch (error) {
      console.error('[MODEL-TESTANEMO] Error fetching data:', error.message);
      throw error;
    }
  }
}

module.exports = TestAnemo;