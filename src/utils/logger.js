/**
 * 日志记录系统
 * 支持多级别日志、文件输出、控制台输出
 */

const fs = require('fs');
const path = require('path');

// 日志级别
const LogLevel = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3
};

// 日志级别名称
const LogLevelNames = {
  0: 'ERROR',
  1: 'WARN',
  2: 'INFO',
  3: 'DEBUG'
};

// 日志颜色（用于控制台输出）
const Colors = {
  ERROR: '\x1b[31m',    // 红色
  WARN: '\x1b[33m',     // 黄色
  INFO: '\x1b[36m',     // 青色
  DEBUG: '\x1b[37m',    // 白色
  RESET: '\x1b[0m'
};

class Logger {
  constructor(options = {}) {
    this.level = options.level || LogLevel.INFO;
    this.enableConsole = options.enableConsole !== false;
    this.enableFile = options.enableFile !== false;
    this.logDir = options.logDir || path.join(__dirname, '../../logs');
    this.maxFileSize = options.maxFileSize || 10 * 1024 * 1024; // 10MB
    
    // 确保日志目录存在
    if (this.enableFile && !fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }
  
  /**
   * 格式化日志消息
   */
  formatMessage(level, message, data = null) {
    const timestamp = new Date().toISOString();
    const levelName = LogLevelNames[level];
    
    let logMessage = `[${timestamp}] [${levelName}] ${message}`;
    
    if (data) {
      if (typeof data === 'object') {
        logMessage += '\n' + JSON.stringify(data, null, 2);
      } else {
        logMessage += ' ' + data;
      }
    }
    
    return logMessage;
  }
  
  /**
   * 获取日志文件路径
   */
  getLogFilePath(level) {
    const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    const levelName = LogLevelNames[level].toLowerCase();
    return path.join(this.logDir, `${levelName}-${date}.log`);
  }
  
  /**
   * 写入日志文件
   */
  writeToFile(level, message) {
    if (!this.enableFile) return;
    
    try {
      const filePath = this.getLogFilePath(level);
      
      // 检查文件大小，如果超过限制则创建新文件
      if (fs.existsSync(filePath)) {
        const stats = fs.statSync(filePath);
        if (stats.size > this.maxFileSize) {
          const timestamp = Date.now();
          const newPath = filePath.replace('.log', `-${timestamp}.log`);
          fs.renameSync(filePath, newPath);
        }
      }
      
      fs.appendFileSync(filePath, message + '\n', 'utf8');
    } catch (error) {
      console.error('写入日志文件失败:', error);
    }
  }
  
  /**
   * 输出到控制台
   */
  writeToConsole(level, message) {
    if (!this.enableConsole) return;
    
    const levelName = LogLevelNames[level];
    const color = Colors[levelName];
    const coloredMessage = `${color}${message}${Colors.RESET}`;
    
    if (level === LogLevel.ERROR) {
      console.error(coloredMessage);
    } else if (level === LogLevel.WARN) {
      console.warn(coloredMessage);
    } else {
      console.log(coloredMessage);
    }
  }
  
  /**
   * 记录日志
   */
  log(level, message, data = null) {
    if (level > this.level) return;
    
    const formattedMessage = this.formatMessage(level, message, data);
    
    this.writeToConsole(level, formattedMessage);
    this.writeToFile(level, formattedMessage);
  }
  
  /**
   * 错误日志
   */
  error(message, data = null) {
    this.log(LogLevel.ERROR, message, data);
  }
  
  /**
   * 警告日志
   */
  warn(message, data = null) {
    this.log(LogLevel.WARN, message, data);
  }
  
  /**
   * 信息日志
   */
  info(message, data = null) {
    this.log(LogLevel.INFO, message, data);
  }
  
  /**
   * 调试日志
   */
  debug(message, data = null) {
    this.log(LogLevel.DEBUG, message, data);
  }
  
  /**
   * HTTP请求日志
   */
  http(req, res, duration) {
    const message = `${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`;
    const data = {
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('user-agent'),
      userId: req.user?.id || null
    };
    
    if (res.statusCode >= 500) {
      this.error(message, data);
    } else if (res.statusCode >= 400) {
      this.warn(message, data);
    } else {
      this.info(message, data);
    }
  }
}

// 创建默认logger实例
const logger = new Logger({
  level: process.env.LOG_LEVEL === 'debug' ? LogLevel.DEBUG : LogLevel.INFO,
  enableConsole: true,
  enableFile: process.env.NODE_ENV === 'production'
});

module.exports = logger;
module.exports.Logger = Logger;
module.exports.LogLevel = LogLevel;
