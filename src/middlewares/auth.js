const jwtUtil = require('../utils/jwt');
const { User, Admin } = require('../models');

/**
 * 认证中间件
 * 用于验证JWT Token并提取用户/管理员信息
 */

/**
 * 通用Token验证中间件
 * 验证Token并将解码后的信息附加到req.user
 */
const authenticate = async (req, res, next) => {
  try {
    // 从请求头中提取Token
    const token = jwtUtil.extractTokenFromHeader(req);
    
    if (!token) {
      return res.status(401).json({
        code: 401,
        message: '未提供认证Token',
        timestamp: Date.now()
      });
    }

    // 验证Token
    let decoded;
    try {
      decoded = jwtUtil.verifyToken(token);
    } catch (error) {
      return res.status(401).json({
        code: 401,
        message: error.message || 'Token验证失败',
        timestamp: Date.now()
      });
    }

    // 将解码信息附加到请求对象
    req.user = decoded;
    req.token = token;
    
    next();
  } catch (error) {
    console.error('认证中间件错误:', error);
    return res.status(500).json({
      code: 500,
      message: '服务器内部错误',
      timestamp: Date.now()
    });
  }
};

/**
 * 用户认证中间件
 * 验证用户Token并从数据库加载完整用户信息
 */
const authenticateUser = async (req, res, next) => {
  try {
    // 先执行通用认证
    const token = jwtUtil.extractTokenFromHeader(req);
    
    if (!token) {
      return res.status(401).json({
        code: 401,
        message: '未提供认证Token',
        timestamp: Date.now()
      });
    }

    // 验证Token
    let decoded;
    try {
      decoded = jwtUtil.verifyToken(token);
    } catch (error) {
      return res.status(401).json({
        code: 401,
        message: error.message || 'Token验证失败',
        timestamp: Date.now()
      });
    }

    // 检查Token类型
    if (decoded.type !== 'user') {
      return res.status(403).json({
        code: 403,
        message: '无效的Token类型',
        timestamp: Date.now()
      });
    }

    // 从数据库加载用户信息
    const user = await User.findOne({
      where: {
        id: decoded.userId,
        is_deleted: 0
      }
    });

    if (!user) {
      return res.status(401).json({
        code: 401,
        message: '用户不存在或已被删除',
        timestamp: Date.now()
      });
    }

    // 检查用户状态
    if (user.status === 0) {
      return res.status(403).json({
        code: 403,
        message: '用户账号已被禁用',
        timestamp: Date.now()
      });
    }

    // 将用户信息附加到请求对象
    req.user = user;
    req.userId = user.id;
    req.token = token;
    
    next();
  } catch (error) {
    console.error('用户认证中间件错误:', error);
    return res.status(500).json({
      code: 500,
      message: '服务器内部错误',
      timestamp: Date.now()
    });
  }
};

/**
 * 管理员认证中间件
 * 验证管理员Token并从数据库加载完整管理员信息
 */
const authenticateAdmin = async (req, res, next) => {
  try {
    // 从请求头中提取Token
    const token = jwtUtil.extractTokenFromHeader(req);
    
    if (!token) {
      return res.status(401).json({
        code: 401,
        message: '未提供认证Token',
        timestamp: Date.now()
      });
    }

    // 验证Token
    let decoded;
    try {
      decoded = jwtUtil.verifyToken(token);
    } catch (error) {
      return res.status(401).json({
        code: 401,
        message: error.message || 'Token验证失败',
        timestamp: Date.now()
      });
    }

    // 检查Token类型
    if (decoded.type !== 'admin') {
      return res.status(403).json({
        code: 403,
        message: '需要管理员权限',
        timestamp: Date.now()
      });
    }

    // 从数据库加载管理员信息
    const admin = await Admin.findOne({
      where: {
        id: decoded.adminId,
        is_deleted: 0
      }
    });

    if (!admin) {
      return res.status(401).json({
        code: 401,
        message: '管理员不存在或已被删除',
        timestamp: Date.now()
      });
    }

    // 检查管理员状态
    if (admin.status === 0) {
      return res.status(403).json({
        code: 403,
        message: '管理员账号已被禁用',
        timestamp: Date.now()
      });
    }

    // 检查账号是否被锁定
    if (admin.isLocked()) {
      return res.status(403).json({
        code: 403,
        message: '账号已被锁定，请稍后再试',
        timestamp: Date.now()
      });
    }

    // 将管理员信息附加到请求对象
    req.admin = admin;
    req.adminId = admin.id;
    req.token = token;
    
    next();
  } catch (error) {
    console.error('管理员认证中间件错误:', error);
    return res.status(500).json({
      code: 500,
      message: '服务器内部错误',
      timestamp: Date.now()
    });
  }
};

/**
 * 权限检查中间件工厂函数
 * @param {string|Array<string>} requiredPermissions - 需要的权限
 * @returns {Function} 中间件函数
 */
const requirePermission = (requiredPermissions) => {
  return (req, res, next) => {
    const admin = req.admin;
    
    if (!admin) {
      return res.status(401).json({
        code: 401,
        message: '未认证',
        timestamp: Date.now()
      });
    }

    // 超级管理员拥有所有权限
    if (admin.role === 'super_admin') {
      return next();
    }

    // 将单个权限转换为数组
    const permissions = Array.isArray(requiredPermissions) 
      ? requiredPermissions 
      : [requiredPermissions];

    // 检查是否拥有所需权限
    const hasPermission = permissions.every(permission => 
      admin.hasPermission(permission)
    );

    if (!hasPermission) {
      return res.status(403).json({
        code: 403,
        message: '权限不足',
        data: {
          required: permissions,
          current: admin.permissions || []
        },
        timestamp: Date.now()
      });
    }

    next();
  };
};

/**
 * 角色检查中间件工厂函数
 * @param {string|Array<string>} allowedRoles - 允许的角色
 * @returns {Function} 中间件函数
 */
const requireRole = (allowedRoles) => {
  return (req, res, next) => {
    const admin = req.admin;
    
    if (!admin) {
      return res.status(401).json({
        code: 401,
        message: '未认证',
        timestamp: Date.now()
      });
    }

    // 将单个角色转换为数组
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

    if (!roles.includes(admin.role)) {
      return res.status(403).json({
        code: 403,
        message: '角色权限不足',
        data: {
          required: roles,
          current: admin.role
        },
        timestamp: Date.now()
      });
    }

    next();
  };
};

/**
 * 可选认证中间件
 * Token存在则验证，不存在也允许通过
 */
const optionalAuth = async (req, res, next) => {
  try {
    const token = jwtUtil.extractTokenFromHeader(req);
    
    console.log('[optionalAuth] 请求路径:', req.method, req.path);
    console.log('[optionalAuth] Token存在:', !!token);
    
    if (!token) {
      // 没有Token，继续执行
      console.log('[optionalAuth] 没有Token，允许访问');
      return next();
    }

    // 有Token，尝试验证
    try {
      const decoded = jwtUtil.verifyToken(token);
      req.user = decoded;
      req.token = token;
      console.log('[optionalAuth] Token验证成功，用户ID:', decoded.id);
    } catch (error) {
      // Token无效，但不阻止请求
      console.warn('[optionalAuth] Token无效:', error.message);
    }
    
    next();
  } catch (error) {
    console.error('[optionalAuth] 中间件错误:', error);
    next();
  }
};

module.exports = {
  authenticate,
  authenticateUser,
  authenticateAdmin,
  requirePermission,
  requireRole,
  optionalAuth
};
