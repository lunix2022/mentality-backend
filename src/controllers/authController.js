const authService = require('../services/authService');
const systemLogService = require('../services/systemLogService');

/**
 * 认证控制器
 * 处理认证相关的HTTP请求
 */

/**
 * 用户注册（账号密码）
 * POST /api/auth/register
 */
async function register(req, res) {
  try {
    const registerData = req.body;

    const result = await authService.register(registerData);

    // 记录注册日志
    systemLogService.createLog({
      logType: 'audit',
      level: 'info',
      module: 'auth',
      action: 'register',
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userId: result.userInfo?.id,
      username: registerData.username,
      message: `用户 ${registerData.username} 注册成功`,
      statusCode: 200
    });

    res.json({
      code: 200,
      message: '注册成功',
      data: result,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('注册接口错误:', error);

    // 根据错误信息返回不同的状态码
    if (error.message.includes('已存在') || error.message.includes('已被注册')) {
      return res.status(400).json({
        code: 400,
        message: error.message,
        timestamp: Date.now()
      });
    }

    if (error.message.includes('不能为空') || error.message.includes('密码长度')) {
      return res.status(400).json({
        code: 400,
        message: error.message,
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '注册失败，请稍后重试',
      timestamp: Date.now()
    });
  }
}

/**
 * 用户登录（账号密码）
 * POST /api/auth/login
 */
async function login(req, res) {
  try {
    const { username, password } = req.body;

    const result = await authService.login(username, password);

    // 记录登录成功日志
    systemLogService.createLog({
      logType: 'audit',
      level: 'info',
      module: 'auth',
      action: 'login',
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      userId: result.userInfo?.id,
      username: username,
      message: `用户 ${username} 登录成功`,
      statusCode: 200
    });

    res.json({
      code: 200,
      message: '登录成功',
      data: result,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('登录接口错误:', error);

    // 记录登录失败日志
    systemLogService.createLog({
      logType: 'security',
      level: 'warn',
      module: 'auth',
      action: 'login_failed',
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      username: req.body.username,
      message: `用户 ${req.body.username} 登录失败: ${error.message}`,
      errorMessage: error.message,
      statusCode: 400
    });

    // 根据错误信息返回不同的状态码
    if (error.message.includes('用户名和密码不能为空')) {
      return res.status(400).json({
        code: 400,
        message: error.message,
        timestamp: Date.now()
      });
    }

    if (error.message.includes('禁用')) {
      return res.status(403).json({
        code: 403,
        message: error.message,
        timestamp: Date.now()
      });
    }

    // 用户名或密码错误使用400，而不是401
    // 401应该只用于token过期的场景
    res.status(400).json({
      code: 400,
      message: error.message || '用户名或密码错误',
      timestamp: Date.now()
    });
  }
}

/**
 * 微信小程序登录
 * POST /api/auth/wechat-login
 */
async function wechatLogin(req, res) {
  try {
    const { code, userInfo } = req.body;

    // 调用服务层处理登录逻辑
    const result = await authService.wechatLogin(code, userInfo);

    // 记录微信登录成功日志
    systemLogService.createLog({
      logType: 'audit',
      level: 'info',
      module: 'auth',
      action: 'wechat_login',
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      userId: result.userInfo?.id,
      username: result.userInfo?.nickname || result.userInfo?.username,
      message: `微信用户 ${result.userInfo?.nickname || result.userInfo?.id} 登录成功`,
      statusCode: 200
    });

    res.json({
      code: 200,
      message: '登录成功',
      data: result,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('登录接口错误:', error);

    // 记录微信登录失败日志
    systemLogService.createLog({
      logType: 'security',
      level: 'warn',
      module: 'auth',
      action: 'wechat_login_failed',
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      message: `微信登录失败: ${error.message}`,
      errorMessage: error.message,
      statusCode: 500
    });

    // 根据错误类型返回不同的状态码和消息
    if (error.message.includes('微信登录凭证')) {
      return res.status(400).json({
        code: 400,
        message: error.message,
        timestamp: Date.now()
      });
    }

    if (error.message.includes('禁用')) {
      return res.status(403).json({
        code: 403,
        message: error.message,
        timestamp: Date.now()
      });
    }

    if (error.message.includes('微信')) {
      return res.status(500).json({
        code: 500,
        message: error.message,
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '登录失败，请稍后重试',
      timestamp: Date.now()
    });
  }
}

/**
 * 刷新Token
 * POST /api/auth/refresh
 */
async function refresh(req, res) {
  try {
    const userId = req.userId || req.user.userId;

    const result = await authService.refreshToken(userId);

    res.json({
      code: 200,
      message: '刷新成功',
      data: result,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('刷新Token错误:', error);

    res.status(401).json({
      code: 401,
      message: error.message || 'Token刷新失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取当前登录用户信息
 * GET /api/auth/me
 */
async function getCurrentUser(req, res) {
  try {
    const token = req.token;

    const userInfo = await authService.verifyTokenAndGetUser(token);

    res.json({
      code: 200,
      message: 'success',
      data: userInfo,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取用户信息错误:', error);

    res.status(401).json({
      code: 401,
      message: error.message || '获取用户信息失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 用户登出
 * POST /api/auth/logout
 */
async function logout(req, res) {
  try {
    const userId = req.userId;

    await authService.logout(userId);

    // 记录登出日志
    systemLogService.createLog({
      logType: 'audit',
      level: 'info',
      module: 'auth',
      action: 'logout',
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      userId: userId,
      message: `用户 ${userId} 退出登录`,
      statusCode: 200
    });

    res.json({
      code: 200,
      message: '退出成功',
      data: null,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('登出错误:', error);

    res.status(500).json({
      code: 500,
      message: '退出失败',
      timestamp: Date.now()
    });
  }
}

module.exports = {
  register,
  login,
  wechatLogin,
  refresh,
  getCurrentUser,
  logout
};
