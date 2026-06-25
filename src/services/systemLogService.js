/**
 * 系统日志服务
 * 提供日志写入、查询等功能
 * 匹配现有数据库表结构
 */

const { SystemLog } = require('../models');
const { Op } = require('sequelize');

/**
 * 创建系统日志
 */
async function createLog(logData) {
  try {
    // 将详细信息合并到 details JSON 字段
    const details = {
      action: logData.action,
      username: logData.username,
      adminId: logData.adminId,
      errorCode: logData.errorCode,
      errorMessage: logData.errorMessage,
      stackTrace: logData.stackTrace,
      statusCode: logData.statusCode,
      responseTime: logData.responseTime,
      tags: logData.tags,
      ...(logData.details || {})
    };

    const log = await SystemLog.create({
      level: logData.level || logData.logType || 'info',
      category: logData.module || 'system',
      message: logData.message,
      details: details,
      user_id: logData.userId,
      ip_address: logData.ip,
      user_agent: logData.userAgent,
      request_url: logData.url,
      request_method: logData.method
    });
    
    return log;
  } catch (error) {
    // 日志写入失败不应该影响主流程，只打印错误
    console.error('写入系统日志失败:', error.message);
    return null;
  }
}

/**
 * 记录错误日志
 */
async function logError(error, req = null, additionalData = {}) {
  const logData = {
    level: 'error',
    module: additionalData.module || 'system',
    action: additionalData.action || 'error',
    message: error.message || '未知错误',
    errorCode: error.code,
    errorMessage: error.message,
    stackTrace: error.stack,
    statusCode: error.statusCode || 500,
    ...additionalData
  };
  
  if (req) {
    logData.method = req.method;
    logData.url = req.originalUrl;
    logData.ip = req.ip || req.connection?.remoteAddress;
    logData.userAgent = req.get('user-agent');
    logData.userId = req.user?.id;
  }
  
  return await createLog(logData);
}

/**
 * 记录操作日志（审计日志）
 */
async function logAudit(action, userId, module, details, req = null) {
  const logData = {
    level: 'audit',
    module,
    action,
    userId,
    message: `用户 ${userId} 执行了 ${action} 操作`,
    details,
    statusCode: 200
  };
  
  if (req) {
    logData.method = req.method;
    logData.url = req.originalUrl;
    logData.ip = req.ip || req.connection?.remoteAddress;
    logData.userAgent = req.get('user-agent');
  }
  
  return await createLog(logData);
}

/**
 * 记录安全日志
 */
async function logSecurity(event, details, req = null) {
  const logData = {
    level: 'security',
    module: 'security',
    action: event,
    message: `安全事件: ${event}`,
    details,
    statusCode: details?.statusCode || 403
  };
  
  if (req) {
    logData.method = req.method;
    logData.url = req.originalUrl;
    logData.ip = req.ip || req.connection?.remoteAddress;
    logData.userAgent = req.get('user-agent');
    logData.userId = req.user?.id;
  }
  
  return await createLog(logData);
}

/**
 * 查询系统日志
 */
async function queryLogs(options = {}) {
  try {
    const {
      logType,
      level,
      module,
      category,
      userId,
      startDate,
      endDate,
      page = 1,
      pageSize = 50
    } = options;
    
    const where = {};
    
    // 支持 logType 或 level 参数
    if (logType) where.level = logType;
    if (level) where.level = level;
    // 支持 module 或 category 参数
    if (module) where.category = module;
    if (category) where.category = category;
    if (userId) where.user_id = userId;
    
    if (startDate || endDate) {
      where.created_at = {};
      if (startDate) where.created_at[Op.gte] = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setDate(end.getDate() + 1);
        where.created_at[Op.lt] = end;
      }
    }
    
    const offset = (page - 1) * pageSize;
    
    const { count, rows } = await SystemLog.findAndCountAll({
      where,
      order: [['created_at', 'DESC']],
      limit: pageSize,
      offset
    });
    
    return {
      logs: rows,
      pagination: {
        page,
        pageSize,
        total: count,
        totalPages: Math.ceil(count / pageSize)
      }
    };
  } catch (error) {
    console.error('查询日志失败:', error.message);
    return {
      logs: [],
      pagination: {
        page: 1,
        pageSize: 50,
        total: 0,
        totalPages: 0
      }
    };
  }
}

/**
 * 清理过期日志
 */
async function cleanOldLogs(daysToKeep = 30) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
  
  const result = await SystemLog.destroy({
    where: {
      created_at: {
        [Op.lt]: cutoffDate
      }
    }
  });
  
  return result;
}

/**
 * 获取日志统计
 */
async function getLogStatistics(startDate, endDate) {
  try {
    const where = {};
    
    if (startDate || endDate) {
      where.created_at = {};
      if (startDate) where.created_at[Op.gte] = new Date(startDate);
      if (endDate) where.created_at[Op.lte] = new Date(endDate);
    }
    
    // 按级别统计
    const levelStats = await SystemLog.findAll({
      where,
      attributes: [
        'level',
        [SystemLog.sequelize.fn('COUNT', SystemLog.sequelize.col('id')), 'count']
      ],
      group: ['level'],
      raw: true
    }).catch(() => []);
    
    // 按分类统计
    const categoryStats = await SystemLog.findAll({
      where,
      attributes: [
        'category',
        [SystemLog.sequelize.fn('COUNT', SystemLog.sequelize.col('id')), 'count']
      ],
      group: ['category'],
      raw: true,
      limit: 10,
      order: [[SystemLog.sequelize.fn('COUNT', SystemLog.sequelize.col('id')), 'DESC']]
    }).catch(() => []);
    
    return {
      byType: levelStats || [],
      byLevel: levelStats || [],
      byModule: categoryStats || []
    };
  } catch (error) {
    console.error('获取日志统计失败:', error);
    return {
      byType: [],
      byLevel: [],
      byModule: []
    };
  }
}

module.exports = {
  createLog,
  logError,
  logAudit,
  logSecurity,
  queryLogs,
  cleanOldLogs,
  getLogStatistics
};
