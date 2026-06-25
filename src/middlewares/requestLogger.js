/**
 * HTTP请求日志中间件
 * 记录所有HTTP请求的详细信息
 */

const logger = require('../utils/logger');

/**
 * 请求日志中间件
 */
function requestLogger(req, res, next) {
  const startTime = Date.now();
  
  // 记录请求开始
  logger.debug(`请求开始: ${req.method} ${req.originalUrl}`, {
    method: req.method,
    url: req.originalUrl,
    query: req.query,
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('user-agent')
  });
  
  // 拦截响应结束事件
  const originalSend = res.send;
  res.send = function(data) {
    res.send = originalSend;
    
    const duration = Date.now() - startTime;
    
    // 记录响应
    logger.http(req, res, duration);
    
    return res.send(data);
  };
  
  next();
}

module.exports = requestLogger;
