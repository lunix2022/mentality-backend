/**
 * 响应时间监控中间件
 * 记录接口响应时间，并在响应头中返回
 */

const logger = require('../utils/logger');
const { performanceMonitor } = require('../utils/monitor');

/**
 * 响应时间中间件
 */
function responseTimeMiddleware(req, res, next) {
  const startTime = Date.now();

  // 监听响应完成事件
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    
    // 记录到性能监控
    performanceMonitor.recordRequest(req, res, duration);
    
    // 慢请求警告（超过1秒）
    if (duration > 1000) {
      logger.warn(`慢请求: ${req.method} ${req.originalUrl} ${duration}ms`, {
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        duration,
        userAgent: req.get('user-agent'),
        ip: req.ip
      });
    }
  });

  // 在响应头中添加响应时间
  const originalSend = res.send;
  res.send = function(data) {
    const duration = Date.now() - startTime;
    res.setHeader('X-Response-Time', `${duration}ms`);
    return originalSend.call(this, data);
  };

  next();
}

module.exports = responseTimeMiddleware;
