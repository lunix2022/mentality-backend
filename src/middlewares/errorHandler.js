/**
 * 全局错误处理中间件
 * 捕获并统一处理应用中的所有错误
 */

const logger = require('../utils/logger');

/**
 * 错误类型定义
 */
class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * 业务逻辑错误
 */
class BusinessError extends AppError {
  constructor(message, code = 'BUSINESS_ERROR') {
    super(message, 400, code);
  }
}

/**
 * 验证错误
 */
class ValidationError extends AppError {
  constructor(message, code = 'VALIDATION_ERROR') {
    super(message, 400, code);
  }
}

/**
 * 认证错误
 */
class AuthenticationError extends AppError {
  constructor(message = '未授权访问', code = 'UNAUTHORIZED') {
    super(message, 401, code);
  }
}

/**
 * 权限错误
 */
class ForbiddenError extends AppError {
  constructor(message = '没有访问权限', code = 'FORBIDDEN') {
    super(message, 403, code);
  }
}

/**
 * 资源不存在错误
 */
class NotFoundError extends AppError {
  constructor(message = '资源不存在', code = 'NOT_FOUND') {
    super(message, 404, code);
  }
}

/**
 * 数据库错误处理
 */
function handleDatabaseError(error) {
  // Sequelize错误处理
  if (error.name === 'SequelizeValidationError') {
    const messages = error.errors.map(e => e.message).join(', ');
    return new ValidationError(`数据验证失败: ${messages}`, 'DB_VALIDATION_ERROR');
  }
  
  if (error.name === 'SequelizeUniqueConstraintError') {
    const field = error.errors[0]?.path || 'field';
    return new ValidationError(`${field} 已存在`, 'DUPLICATE_ENTRY');
  }
  
  if (error.name === 'SequelizeForeignKeyConstraintError') {
    return new BusinessError('关联数据不存在或已被删除', 'FOREIGN_KEY_ERROR');
  }
  
  if (error.name === 'SequelizeDatabaseError') {
    return new AppError('数据库操作失败', 500, 'DB_ERROR');
  }
  
  return error;
}

/**
 * JWT错误处理
 */
function handleJWTError(error) {
  if (error.name === 'JsonWebTokenError') {
    return new AuthenticationError('无效的Token', 'INVALID_TOKEN');
  }
  
  if (error.name === 'TokenExpiredError') {
    return new AuthenticationError('Token已过期', 'TOKEN_EXPIRED');
  }
  
  return error;
}

/**
 * 全局错误处理中间件
 */
function errorHandler(err, req, res, next) {
  let error = err;
  
  // 处理数据库错误
  if (error.name && error.name.startsWith('Sequelize')) {
    error = handleDatabaseError(error);
  }
  
  // 处理JWT错误
  if (error.name && (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError')) {
    error = handleJWTError(error);
  }
  
  // 默认错误状态码和消息
  const statusCode = error.statusCode || 500;
  const code = error.code || 'INTERNAL_ERROR';
  const message = error.message || '服务器内部错误';
  
  // 记录错误日志
  const errorLog = {
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.originalUrl,
    ip: req.ip || req.connection.remoteAddress,
    userId: req.user?.id || null,
    statusCode,
    code,
    message,
    stack: error.stack
  };
  
  // 根据错误级别记录不同的日志
  if (statusCode >= 500) {
    logger.error('服务器错误', errorLog);
  } else if (statusCode >= 400) {
    logger.warn('客户端错误', errorLog);
  }
  
  // 开发环境返回详细错误信息
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  // 构建响应
  const response = {
    code: statusCode,
    error: code,
    message,
    timestamp: Date.now()
  };
  
  // 开发环境添加堆栈信息
  if (isDevelopment && error.stack) {
    response.stack = error.stack;
    response.details = error;
  }
  
  res.status(statusCode).json(response);
}

/**
 * 404错误处理
 */
function notFoundHandler(req, res, next) {
  const error = new NotFoundError(`接口不存在: ${req.method} ${req.originalUrl}`);
  next(error);
}

/**
 * 异步错误包装器
 * 用于包装异步路由处理函数，自动捕获Promise错误
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = {
  AppError,
  BusinessError,
  ValidationError,
  AuthenticationError,
  ForbiddenError,
  NotFoundError,
  errorHandler,
  notFoundHandler,
  asyncHandler
};
