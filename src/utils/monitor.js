/**
 * 异常监控工具
 * 监控系统异常、性能指标等
 */

const logger = require('./logger');
const systemLogService = require('../services/systemLogService');

/**
 * 性能监控
 */
class PerformanceMonitor {
  constructor() {
    this.metrics = {
      requestCount: 0,
      errorCount: 0,
      totalResponseTime: 0,
      slowRequests: []
    };
    
    this.slowRequestThreshold = 3000; // 3秒
  }
  
  /**
   * 记录请求
   */
  recordRequest(req, res, duration) {
    this.metrics.requestCount++;
    this.metrics.totalResponseTime += duration;
    
    // 记录慢请求
    if (duration > this.slowRequestThreshold) {
      this.metrics.slowRequests.push({
        method: req.method,
        url: req.originalUrl,
        duration,
        timestamp: new Date()
      });
      
      // 只保留最近100个慢请求
      if (this.metrics.slowRequests.length > 100) {
        this.metrics.slowRequests.shift();
      }
      
      logger.warn(`慢请求检测: ${req.method} ${req.originalUrl} ${duration}ms`);
    }
  }
  
  /**
   * 记录错误
   */
  recordError() {
    this.metrics.errorCount++;
  }
  
  /**
   * 获取平均响应时间
   */
  getAverageResponseTime() {
    if (this.metrics.requestCount === 0) return 0;
    return Math.round(this.metrics.totalResponseTime / this.metrics.requestCount);
  }
  
  /**
   * 获取错误率
   */
  getErrorRate() {
    if (this.metrics.requestCount === 0) return 0;
    return (this.metrics.errorCount / this.metrics.requestCount * 100).toFixed(2);
  }
  
  /**
   * 获取性能指标
   */
  getMetrics() {
    return {
      requestCount: this.metrics.requestCount,
      errorCount: this.metrics.errorCount,
      errorRate: this.getErrorRate() + '%',
      averageResponseTime: this.getAverageResponseTime() + 'ms',
      slowRequestCount: this.metrics.slowRequests.length,
      recentSlowRequests: this.metrics.slowRequests.slice(-10)
    };
  }
  
  /**
   * 重置指标
   */
  reset() {
    this.metrics = {
      requestCount: 0,
      errorCount: 0,
      totalResponseTime: 0,
      slowRequests: []
    };
  }
}

/**
 * 内存监控
 */
class MemoryMonitor {
  constructor() {
    this.threshold = 500 * 1024 * 1024; // 500MB
    this.checkInterval = 60000; // 1分钟检查一次
    this.isMonitoring = false;
  }
  
  /**
   * 开始监控
   */
  start() {
    if (this.isMonitoring) return;
    
    this.isMonitoring = true;
    this.intervalId = setInterval(() => {
      this.check();
    }, this.checkInterval);
    
    logger.info('内存监控已启动');
  }
  
  /**
   * 停止监控
   */
  stop() {
    if (!this.isMonitoring) return;
    
    clearInterval(this.intervalId);
    this.isMonitoring = false;
    
    logger.info('内存监控已停止');
  }
  
  /**
   * 检查内存使用
   */
  check() {
    const usage = process.memoryUsage();
    const heapUsed = usage.heapUsed;
    const heapTotal = usage.heapTotal;
    const external = usage.external;
    const rss = usage.rss;
    
    // 记录内存使用情况
    logger.debug('内存使用情况', {
      heapUsed: `${Math.round(heapUsed / 1024 / 1024)}MB`,
      heapTotal: `${Math.round(heapTotal / 1024 / 1024)}MB`,
      external: `${Math.round(external / 1024 / 1024)}MB`,
      rss: `${Math.round(rss / 1024 / 1024)}MB`
    });
    
    // 内存使用超过阈值告警
    if (heapUsed > this.threshold) {
      logger.warn('内存使用过高', {
        heapUsed: `${Math.round(heapUsed / 1024 / 1024)}MB`,
        threshold: `${Math.round(this.threshold / 1024 / 1024)}MB`
      });
      
      // 记录到系统日志
      systemLogService.createLog({
        logType: 'warn',
        level: 'warn',
        module: 'monitor',
        action: 'memory_high',
        message: '内存使用过高',
        details: {
          heapUsed: Math.round(heapUsed / 1024 / 1024),
          heapTotal: Math.round(heapTotal / 1024 / 1024),
          threshold: Math.round(this.threshold / 1024 / 1024)
        }
      }).catch(err => {
        logger.error('记录内存告警失败', err);
      });
    }
  }
  
  /**
   * 获取当前内存使用情况
   */
  getUsage() {
    const usage = process.memoryUsage();
    return {
      heapUsed: Math.round(usage.heapUsed / 1024 / 1024) + 'MB',
      heapTotal: Math.round(usage.heapTotal / 1024 / 1024) + 'MB',
      external: Math.round(usage.external / 1024 / 1024) + 'MB',
      rss: Math.round(usage.rss / 1024 / 1024) + 'MB'
    };
  }
}

/**
 * 异常监控器
 */
class ExceptionMonitor {
  constructor() {
    this.exceptions = [];
    this.maxExceptions = 100;
  }
  
  /**
   * 监听未捕获的异常
   */
  setupGlobalHandlers() {
    // 捕获未处理的Promise拒绝
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('未处理的Promise拒绝', {
        reason: reason,
        promise: promise
      });
      
      this.recordException('unhandledRejection', reason);
      
      // 记录到系统日志
      systemLogService.logError(reason, null, {
        module: 'monitor',
        action: 'unhandledRejection'
      }).catch(err => {
        logger.error('记录异常失败', err);
      });
    });
    
    // 捕获未捕获的异常
    process.on('uncaughtException', (error) => {
      logger.error('未捕获的异常', {
        error: error.message,
        stack: error.stack
      });
      
      this.recordException('uncaughtException', error);
      
      // 记录到系统日志
      systemLogService.logError(error, null, {
        module: 'monitor',
        action: 'uncaughtException'
      }).catch(err => {
        logger.error('记录异常失败', err);
      });
      
      // 严重错误，退出进程（由进程管理器重启）
      process.exit(1);
    });
    
    logger.info('全局异常监控已启动');
  }
  
  /**
   * 记录异常
   */
  recordException(type, error) {
    this.exceptions.push({
      type,
      message: error.message || String(error),
      stack: error.stack,
      timestamp: new Date()
    });
    
    // 只保留最近的异常
    if (this.exceptions.length > this.maxExceptions) {
      this.exceptions.shift();
    }
  }
  
  /**
   * 获取最近的异常
   */
  getRecentExceptions(count = 10) {
    return this.exceptions.slice(-count);
  }
}

// 创建单例
const performanceMonitor = new PerformanceMonitor();
const memoryMonitor = new MemoryMonitor();
const exceptionMonitor = new ExceptionMonitor();

module.exports = {
  performanceMonitor,
  memoryMonitor,
  exceptionMonitor,
  PerformanceMonitor,
  MemoryMonitor,
  ExceptionMonitor
};
