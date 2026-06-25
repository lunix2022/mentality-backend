/**
 * 系统日志模型
 * 记录系统操作、错误、审计等日志
 * 匹配现有数据库表结构
 */

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const SystemLog = sequelize.define('SystemLog', {
    id: {
      type: DataTypes.BIGINT.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
      comment: '日志ID'
    },
    
    level: {
      type: DataTypes.STRING(20),
      allowNull: false,
      comment: '日志级别: error, warn, info, debug, audit, security'
    },
    
    category: {
      type: DataTypes.STRING(50),
      comment: '分类/模块: auth, user, scale, test, admin等'
    },
    
    message: {
      type: DataTypes.TEXT,
      comment: '日志消息'
    },
    
    details: {
      type: DataTypes.JSON,
      comment: '详细信息（JSON格式）'
    },
    
    user_id: {
      type: DataTypes.BIGINT.UNSIGNED,
      comment: '用户ID'
    },
    
    ip_address: {
      type: DataTypes.STRING(50),
      comment: '客户端IP地址'
    },
    
    user_agent: {
      type: DataTypes.STRING(500),
      comment: '用户代理信息'
    },
    
    request_url: {
      type: DataTypes.STRING(500),
      comment: '请求URL'
    },
    
    request_method: {
      type: DataTypes.STRING(10),
      comment: 'HTTP方法'
    },
    
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      comment: '创建时间'
    }
  }, {
    tableName: 'system_logs',
    timestamps: false,
    comment: '系统日志表'
  });
  
  return SystemLog;
};
