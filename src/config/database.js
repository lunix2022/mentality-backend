const { Sequelize } = require('sequelize');

/**
 * Sequelize数据库连接配置
 * 严格按照MySQL数据库设计文档配置
 */
const sequelize = new Sequelize(
  process.env.DB_NAME || 'mentality_db',
  process.env.DB_USER || 'root',
  process.env.DB_PASSWORD || 'root',
  {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    dialect: 'mysql',
    
    // ========== 连接池配置 ==========
    pool: {
      max: 10,          // 最大连接数
      min: 0,           // 最小连接数
      acquire: 30000,   // 获取连接最大等待时间(ms)
      idle: 10000       // 连接最大空闲时间(ms)
    },
    
    // ========== 日志配置 ==========
    logging: process.env.NODE_ENV === 'development' ? console.log : false,
    
    // ========== 时区配置 ==========
    timezone: '+08:00', // 东八区（北京时间）
    
    // ========== 字符集配置 ==========
    dialectOptions: {
      charset: 'utf8mb4',
      // 支持更大的数据包
      maxPreparedStatements: 100
    },
    
    // ========== 模型默认配置 ==========
    define: {
      charset: 'utf8mb4',
      collate: 'utf8mb4_unicode_ci',
      timestamps: true,        // 自动创建createdAt和updatedAt字段
      underscored: false,      // 使用驼峰命名，不转换为下划线
      freezeTableName: true,   // 禁止Sequelize自动复数化表名
      paranoid: false          // 不使用Sequelize的软删除，使用自定义的is_deleted字段
    },
    
    // ========== 查询配置 ==========
    benchmark: process.env.NODE_ENV === 'development', // 开发环境显示查询执行时间
    
    // ========== 其他配置 ==========
    retry: {
      max: 3  // 连接失败时的重试次数
    }
  }
);

/**
 * 测试数据库连接
 */
async function testConnection() {
  try {
    await sequelize.authenticate();
    console.log('✅ 数据库连接测试成功');
    return true;
  } catch (error) {
    console.error('❌ 数据库连接测试失败:', error.message);
    return false;
  }
}

module.exports = sequelize;
module.exports.testConnection = testConnection;
