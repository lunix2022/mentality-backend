/**
 * 全局配置文件
 * 集中管理所有配置项
 */
module.exports = {
  // ========== 服务器配置 ==========
  server: {
    port: process.env.PORT || 3000,
    env: process.env.NODE_ENV || 'development',
    apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:3000'
  },

  // ========== 数据库配置 ==========
  database: require('./database'),

  // ========== JWT配置 ==========
  jwt: require('./jwt'),

  // ========== 微信小程序配置 ==========
  wechat: {
    appId: process.env.WECHAT_APPID || '',
    secret: process.env.WECHAT_SECRET || '',
    apiUrl: 'https://api.weixin.qq.com',
    // 微信登录接口
    loginUrl: 'https://api.weixin.qq.com/sns/jscode2session',
    // 超时时间
    timeout: 10000
  },

  // ========== AI服务配置 ==========
  ai: {
    serviceUrl: process.env.AI_SERVICE_URL || 'http://localhost:5000',
    timeout: 30000, // AI服务超时时间（毫秒）
    retryTimes: 2,  // 重试次数
    endpoints: {
      analyzeText: '/ai/analyze-text',
      empathy: '/ai/empathy',
      riskAssessment: '/ai/risk-assessment'
    }
  },

  // ========== 日志配置 ==========
  log: {
    level: process.env.LOG_LEVEL || 'debug',
    format: process.env.NODE_ENV === 'production' ? 'json' : 'simple'
  },

  // ========== 业务配置 ==========
  business: {
    // 用户每月测试次数限制
    maxTestsPerMonth: 50,
    // 测试答题超时时间（分钟）
    testTimeout: 60,
    // 报告保留时长（天）
    reportRetentionDays: 365,
    // 分页默认配置
    pagination: {
      defaultPage: 1,
      defaultPageSize: 20,
      maxPageSize: 100
    }
  },

  // ========== 安全配置 ==========
  security: {
    // 密码加密轮次
    bcryptRounds: 10,
    // OpenID哈希算法
    hashAlgorithm: 'sha256',
    // 请求频率限制
    rateLimit: {
      windowMs: 15 * 60 * 1000, // 15分钟
      max: 100 // 最多100个请求
    }
  },

  // ========== 文件上传配置（预留） ==========
  upload: {
    maxFileSize: 10 * 1024 * 1024, // 10MB
    allowedTypes: ['image/jpeg', 'image/png', 'image/jpg']
  }
};
