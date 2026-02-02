const pool = require('../config/database');

class TestLog {
  static async create(logMessage) {
    const query = `
      INSERT INTO testlog (log)
      VALUES ($1)
      RETURNING *;
    `;

    try {
      const result = await pool.query(query, [logMessage]);
      return result.rows[0];
    } catch (error) {
      console.error('[MODEL-TESTLOG] Error inserting log:', error.message);
      throw error;
    }
  }

  static async getLatest(limit = 50) {
    const query = `
      SELECT * FROM testlog 
      ORDER BY created_at DESC 
      LIMIT $1;
    `;
    
    try {
      const result = await pool.query(query, [limit]);
      return result.rows;
    } catch (error) {
      console.error('[MODEL-TESTLOG] Error fetching logs:', error.message);
      throw error;
    }
  }
}

module.exports = TestLog;
