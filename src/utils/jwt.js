const jwt = require('jsonwebtoken');
const config = require('../config/jwt');

/**
 * JWT工具函数
 * 用于生成和验证JWT Token
 */

/**
 * 生成JWT Token
 * @param {Object} payload - Token载荷数据
 * @param {number} expiresIn - 过期时间（秒）
 * @returns {string} JWT Token
 */
function generateToken(payload, expiresIn = null) {
  const options = {
    issuer: config.issuer,
    audience: config.audience,
    algorithm: config.algorithm
  };

  // 设置过期时间
  if (expiresIn) {
    options.expiresIn = expiresIn;
  } else {
    options.expiresIn = config.expiresIn;
  }

  try {
    const token = jwt.sign(payload, config.secret, options);
    return token;
  } catch (error) {
    console.error('生成Token失败:', error);
    throw new Error('Token生成失败');
  }
}

/**
 * 验证JWT Token
 * @param {string} token - JWT Token
 * @returns {Object} 解码后的payload
 * @throws {Error} Token无效或过期
 */
function verifyToken(token) {
  const options = {
    issuer: config.issuer,
    audience: config.audience,
    algorithms: [config.algorithm]
  };

  try {
    const decoded = jwt.verify(token, config.secret, options);
    return decoded;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Token已过期');
    } else if (error.name === 'JsonWebTokenError') {
      throw new Error('Token无效');
    } else if (error.name === 'NotBeforeError') {
      throw new Error('Token尚未生效');
    } else {
      throw new Error('Token验证失败');
    }
  }
}

/**
 * 解码Token（不验证签名）
 * @param {string} token - JWT Token
 * @returns {Object} 解码后的payload
 */
function decodeToken(token) {
  try {
    const decoded = jwt.decode(token, { complete: true });
    return decoded;
  } catch (error) {
    console.error('解码Token失败:', error);
    return null;
  }
}

/**
 * 生成用户Token
 * @param {Object} user - 用户对象
 * @returns {string} JWT Token
 */
function generateUserToken(user) {
  const payload = {
    id: user.id,  // 使用 id 而不是 userId，与后端 req.user.id 一致
    userId: user.id,  // 保留 userId 以兼容旧代码
    openidHash: user.openid_hash,
    type: 'user'
  };
  return generateToken(payload);
}

/**
 * 生成管理员Token
 * @param {Object} admin - 管理员对象
 * @returns {string} JWT Token
 */
function generateAdminToken(admin) {
  const payload = {
    adminId: admin.id,
    username: admin.username,
    role: admin.role,
    permissions: admin.permissions,
    type: 'admin'
  };
  return generateToken(payload);
}

/**
 * 生成刷新Token
 * @param {Object} payload - Token载荷
 * @returns {string} 刷新Token
 */
function generateRefreshToken(payload) {
  return generateToken(payload, config.refreshExpiresIn);
}

/**
 * 从请求头中提取Token
 * @param {Object} req - Express请求对象
 * @returns {string|null} Token或null
 */
function extractTokenFromHeader(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  
  if (!authHeader) {
    return null;
  }

  // 支持 "Bearer token" 和 "token" 两种格式
  const parts = authHeader.split(' ');
  
  if (parts.length === 2 && parts[0] === 'Bearer') {
    return parts[1];
  } else if (parts.length === 1) {
    return parts[0];
  }
  
  return null;
}

/**
 * 检查Token是否即将过期
 * @param {Object} decoded - 解码后的Token
 * @param {number} threshold - 阈值（秒），默认1小时
 * @returns {boolean} 是否即将过期
 */
function isTokenExpiringSoon(decoded, threshold = 3600) {
  if (!decoded.exp) {
    return false;
  }
  
  const now = Math.floor(Date.now() / 1000);
  const timeUntilExpiry = decoded.exp - now;
  
  return timeUntilExpiry <= threshold && timeUntilExpiry > 0;
}

module.exports = {
  generateToken,
  verifyToken,
  decodeToken,
  generateUserToken,
  generateAdminToken,
  generateRefreshToken,
  extractTokenFromHeader,
  isTokenExpiringSoon
};
