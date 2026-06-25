/**
 * JWT配置文件
 * 用于用户身份认证和授权
 */
module.exports = {
  // JWT密钥（生产环境必须修改）
  secret: process.env.JWT_SECRET || 'mentality-secret-key-change-in-production',
  
  // Token过期时间
  expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  
  // Token发行者
  issuer: 'mentality-platform',
  
  // Token受众
  audience: 'mentality-users',
  
  // 算法
  algorithm: 'HS256',
  
  // 刷新Token过期时间
  refreshExpiresIn: '30d'
};
