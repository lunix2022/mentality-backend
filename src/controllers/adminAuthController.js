const authService = require('../services/authService');
const systemLogService = require('../services/systemLogService');

/**
 * 管理员认证控制器
 * 处理管理员登录等认证请求
 */

/**
 * 管理员登录
 * POST /api/admin/auth/login
 */
async function login(req, res) {
  try {
    const { username, password } = req.body;

    // 验证必需字段
    if (!username || !password) {
      return res.status(400).json({
        code: 400,
        message: '用户名和密码为必需参数',
        timestamp: Date.now()
      });
    }

    // 调用服务层处理登录逻辑
    const result = await authService.adminLogin(username, password);

    // 记录管理员登录成功日志
    systemLogService.createLog({
      logType: 'audit',
      level: 'info',
      module: 'admin_auth',
      action: 'admin_login',
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      adminId: result.adminInfo?.id,
      username: username,
      message: `管理员 ${username} 登录成功`,
      statusCode: 200
    });

    res.json({
      code: 200,
      message: '登录成功',
      data: result,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('管理员登录错误:', error);

    // 记录管理员登录失败日志
    systemLogService.createLog({
      logType: 'security',
      level: 'warn',
      module: 'admin_auth',
      action: 'admin_login_failed',
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      username: req.body.username,
      message: `管理员 ${req.body.username} 登录失败: ${error.message}`,
      errorMessage: error.message,
      statusCode: 400
    });

    // 处理登录失败 - 用户名或密码错误使用400，而不是401
    // 401应该只用于token过期的场景
    if (error.message.includes('不存在') || error.message.includes('错误')) {
      return res.status(400).json({
        code: 400,
        message: error.message,
        timestamp: Date.now()
      });
    }

    // 账号被禁用
    if (error.message.includes('禁用')) {
      return res.status(403).json({
        code: 403,
        message: error.message,
        timestamp: Date.now()
      });
    }

    // 其他服务器错误
    res.status(500).json({
      code: 500,
      message: '登录失败，请稍后重试',
      timestamp: Date.now()
    });
  }
}

module.exports = {
  login
};
