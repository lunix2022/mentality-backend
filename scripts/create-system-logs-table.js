/**
 * 创建 system_logs 表的脚本
 * 运行: node scripts/create-system-logs-table.js
 */

const sequelize = require('../src/config/database');

async function createSystemLogsTable() {
  try {
    console.log('正在连接数据库...');
    await sequelize.authenticate();
    console.log('数据库连接成功');

    // 创建 system_logs 表
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS system_logs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        log_type VARCHAR(20) NOT NULL COMMENT '日志类型: error, warn, info, debug, audit, security',
        level VARCHAR(10) NOT NULL DEFAULT 'info' COMMENT '日志级别',
        module VARCHAR(50) COMMENT '模块名称',
        action VARCHAR(100) COMMENT '操作动作',
        method VARCHAR(10) COMMENT 'HTTP方法',
        url VARCHAR(500) COMMENT '请求URL',
        ip VARCHAR(50) COMMENT '客户端IP',
        user_agent TEXT COMMENT '用户代理',
        user_id BIGINT COMMENT '用户ID',
        admin_id BIGINT COMMENT '管理员ID',
        username VARCHAR(100) COMMENT '用户名',
        message TEXT NOT NULL COMMENT '日志消息',
        details JSON COMMENT '详细信息',
        error_code VARCHAR(50) COMMENT '错误代码',
        error_message TEXT COMMENT '错误消息',
        stack_trace TEXT COMMENT '错误堆栈',
        status_code INT COMMENT 'HTTP状态码',
        response_time INT COMMENT '响应时间(ms)',
        tags JSON COMMENT '标签',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
        INDEX idx_log_type (log_type),
        INDEX idx_level (level),
        INDEX idx_module (module),
        INDEX idx_user_id (user_id),
        INDEX idx_admin_id (admin_id),
        INDEX idx_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统日志表';
    `;

    await sequelize.query(createTableSQL);
    console.log('system_logs 表创建成功（或已存在）');

    // 验证表是否存在
    const [tables] = await sequelize.query("SHOW TABLES LIKE 'system_logs'");
    if (tables.length > 0) {
      console.log('验证成功: system_logs 表已存在');
      
      // 显示表结构
      const [columns] = await sequelize.query("DESCRIBE system_logs");
      console.log('\n表结构:');
      columns.forEach(col => {
        console.log(`  ${col.Field}: ${col.Type} ${col.Null === 'NO' ? 'NOT NULL' : ''}`);
      });
    }

    process.exit(0);
  } catch (error) {
    console.error('创建表失败:', error.message);
    process.exit(1);
  }
}

createSystemLogsTable();
