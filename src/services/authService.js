const { User, Admin } = require('../models');
const wechatUtil = require('../utils/wechat');
const cryptoUtil = require('../utils/crypto');
const jwtUtil = require('../utils/jwt');
const config = require('../config');

/**
 * 认证服务
 * 处理用户登录、注册等认证相关业务逻辑
 */

/**
 * 微信小程序登录
 * @param {string} code - 微信登录凭证
 * @param {Object} userInfo - 用户信息（可选）
 * @returns {Promise<Object>} 返回token和用户信息
 */
async function wechatLogin(code, userInfo = {}) {
  try {
    // 1. 调用微信接口获取openid
    let wechatData;
    
    // 检查是否配置了微信AppID和AppSecret
    const isWechatConfigured = wechatUtil.validateConfig();
    
    if (isWechatConfigured) {
      // 生产环境或已配置微信参数，调用真实接口
      wechatData = await wechatUtil.code2Session(code);
    } else {
      // 开发环境且未配置微信参数，使用模拟登录
      console.warn('⚠️  微信配置未完成，使用模拟登录');
      wechatData = wechatUtil.mockCode2Session(code);
    }

    const { openid, sessionKey, unionid } = wechatData;

    // 2. 对openid进行SHA-256哈希（隐私保护）
    const openidHash = cryptoUtil.hashOpenId(openid);
    const unionidHash = unionid ? cryptoUtil.hashUnionId(unionid) : null;

    // 3. 查询用户是否存在
    let user = await User.findOne({
      where: {
        openid_hash: openidHash,
        is_deleted: 0
      }
    });

    // 4. 如果用户不存在，创建新用户
    if (!user) {
      user = await User.create({
        openid_hash: openidHash,
        unionid_hash: unionidHash,
        nickname: userInfo.nickName || '微信用户',
        avatar_url: userInfo.avatarUrl || '',
        gender: userInfo.gender || 0,
        privacy_agreement: 1, // 登录即表示同意隐私协议
        privacy_agreement_at: new Date()
      });

      console.log(`新用户注册: userId=${user.id}, nickname=${user.nickname}`);
    } else {
      // 5. 如果用户已存在，更新用户信息
      const updateData = {};
      
      if (userInfo.nickName && userInfo.nickName !== user.nickname) {
        updateData.nickname = userInfo.nickName;
      }
      
      if (userInfo.avatarUrl && userInfo.avatarUrl !== user.avatar_url) {
        updateData.avatar_url = userInfo.avatarUrl;
      }
      
      if (userInfo.gender !== undefined && userInfo.gender !== user.gender) {
        updateData.gender = userInfo.gender;
      }

      // 如果有更新，保存到数据库
      if (Object.keys(updateData).length > 0) {
        await user.update(updateData);
      }

      console.log(`用户登录: userId=${user.id}, nickname=${user.nickname}`);
    }

    // 6. 检查用户状态
    if (user.status === 0) {
      throw new Error('用户账号已被禁用');
    }

    // 7. 生成JWT Token
    const token = jwtUtil.generateUserToken(user);

    // 8. 返回用户信息（使用安全对象，不包含敏感信息）
    const safeUserInfo = user.toSafeObject();

    return {
      token,
      userId: user.id,
      userInfo: safeUserInfo
    };
  } catch (error) {
    console.error('微信登录失败:', error);
    
    // 处理特定错误
    if (error.message.includes('微信')) {
      throw error; // 微信接口错误，直接抛出
    }
    
    if (error.message.includes('禁用')) {
      throw error; // 用户被禁用，直接抛出
    }
    
    // 其他错误统一处理
    throw new Error('登录失败，请稍后重试');
  }
}

/**
 * 刷新Token
 * @param {number} userId - 用户ID
 * @returns {Promise<Object>} 新的token
 */
async function refreshToken(userId) {
  try {
    const user = await User.findOne({
      where: {
        id: userId,
        is_deleted: 0,
        status: 1
      }
    });

    if (!user) {
      throw new Error('用户不存在或已被禁用');
    }

    const token = jwtUtil.generateUserToken(user);

    return {
      token,
      userId: user.id
    };
  } catch (error) {
    console.error('刷新Token失败:', error);
    throw error;
  }
}

/**
 * 验证Token并获取用户信息
 * @param {string} token - JWT Token
 * @returns {Promise<Object>} 用户信息
 */
async function verifyTokenAndGetUser(token) {
  try {
    // 验证Token
    const decoded = jwtUtil.verifyToken(token);

    if (decoded.type !== 'user') {
      throw new Error('Token类型错误');
    }

    // 从数据库获取用户信息
    const user = await User.findOne({
      where: {
        id: decoded.userId,
        is_deleted: 0,
        status: 1
      }
    });

    if (!user) {
      throw new Error('用户不存在或已被禁用');
    }

    return user.toSafeObject();
  } catch (error) {
    console.error('Token验证失败:', error);
    throw error;
  }
}

/**
 * 用户登出
 * @param {number} userId - 用户ID
 * @returns {Promise<boolean>} 是否成功
 */
async function logout(userId) {
  // JWT是无状态的，登出主要在客户端删除token
  // 这里可以记录登出日志或做其他业务处理
  console.log(`用户登出: userId=${userId}`);
  return true;
}

/**
 * 管理员登录
 * @param {string} username - 用户名
 * @param {string} password - 密码
 * @returns {Promise<Object>} 返回token和管理员信息
 */
async function adminLogin(username, password) {
  try {
    console.log('[管理员登录] 开始验证:', username);
    
    // 1. 查找管理员
    const admin = await Admin.findOne({
      where: {
        username: username,
        is_deleted: 0
      }
    });

    if (!admin) {
      console.log('[管理员登录] 用户不存在:', username);
      throw new Error('用户名或密码错误');
    }

    console.log('[管理员登录] 找到用户:', {
      id: admin.id,
      username: admin.username,
      role: admin.role,
      status: admin.status,
      password_hash_exists: !!admin.password_hash,
      password_hash_prefix: admin.password_hash?.substring(0, 10)
    });

    // 2. 检查账号状态
    if (admin.status === 0) {
      console.log('[管理员登录] 账号已禁用');
      throw new Error('账号已被禁用');
    }

    // 3. 检查是否被锁定
    if (admin.isLocked()) {
      console.log('[管理员登录] 账号已锁定');
      throw new Error('账号已被锁定，请30分钟后再试');
    }

    // 4. 验证密码
    console.log('[管理员登录] 开始验证密码');
    const isPasswordValid = await admin.validatePassword(password);
    console.log('[管理员登录] 密码验证结果:', isPasswordValid);
    
    if (!isPasswordValid) {
      // 登录失败，增加失败次数
      await admin.incrementLoginAttempts();
      console.log('[管理员登录] 密码错误，失败次数+1');
      throw new Error('用户名或密码错误');
    }

    // 5. 更新登录信息
    await admin.updateLoginInfo('127.0.0.1'); // TODO: 获取真实IP

    // 6. 生成JWT Token
    const token = jwtUtil.generateAdminToken(admin);

    // 7. 返回管理员信息（使用安全对象，不包含敏感信息）
    const safeAdminInfo = admin.toSafeObject();

    return {
      token,
      adminInfo: {
        id: safeAdminInfo.id,
        username: safeAdminInfo.username,
        nickname: safeAdminInfo.real_name || safeAdminInfo.username,
        role: safeAdminInfo.role,
        permissions: safeAdminInfo.permissions || []
      }
    };
  } catch (error) {
    console.error('管理员登录失败:', error);
    throw error;
  }
}

/**
 * 用户注册（账号密码）
 * @param {Object} registerData - 注册数据
 * @returns {Promise<Object>} 返回token和用户信息
 */
async function register(registerData) {
  try {
    const { username, password, phone, nickname } = registerData;

    // 1. 验证必填字段
    if (!username || !password) {
      throw new Error('用户名和密码不能为空');
    }

    if (password.length < 6) {
      throw new Error('密码长度不能少于6位');
    }

    // 2. 检查用户名是否已存在
    const existingUser = await User.findByUsername(username);
    if (existingUser) {
      throw new Error('用户名已存在');
    }

    // 3. 如果提供了手机号，检查是否已被使用
    if (phone) {
      const existingPhone = await User.findByPhone(phone);
      if (existingPhone) {
        throw new Error('手机号已被注册');
      }
    }

    // 4. 创建新用户
    const user = await User.create({
      username,
      phone: phone || null,
      nickname: nickname || username,
      privacy_agreement: 1,
      privacy_agreement_at: new Date()
    });

    // 5. 设置密码
    await user.setPassword(password);
    await user.save();

    console.log(`新用户注册: userId=${user.id}, username=${username}`);

    // 6. 生成JWT Token
    const token = jwtUtil.generateUserToken(user);

    // 7. 返回用户信息
    const safeUserInfo = user.toSafeObject();

    return {
      token,
      userId: user.id,
      userInfo: safeUserInfo
    };
  } catch (error) {
    console.error('用户注册失败:', error);
    throw error;
  }
}

/**
 * 用户登录（账号密码）
 * @param {string} username - 用户名或手机号
 * @param {string} password - 密码
 * @returns {Promise<Object>} 返回token和用户信息
 */
async function login(username, password) {
  try {
    // 1. 验证必填字段
    if (!username || !password) {
      throw new Error('用户名和密码不能为空');
    }

    // 2. 查找用户（支持用户名或手机号登录）
    let user = await User.findByUsername(username);
    if (!user) {
      // 尝试用手机号查找
      user = await User.findByPhone(username);
    }

    if (!user) {
      throw new Error('用户名或密码错误');
    }

    // 3. 检查用户状态
    if (user.status === 0) {
      throw new Error('用户账号已被禁用');
    }

    // 4. 验证密码
    const isPasswordValid = await user.validatePassword(password);
    if (!isPasswordValid) {
      throw new Error('用户名或密码错误');
    }

    console.log(`用户登录: userId=${user.id}, username=${user.username}`);

    // 5. 生成JWT Token
    const token = jwtUtil.generateUserToken(user);

    // 6. 返回用户信息
    const safeUserInfo = user.toSafeObject();

    return {
      token,
      userId: user.id,
      userInfo: safeUserInfo
    };
  } catch (error) {
    console.error('用户登录失败:', error);
    throw error;
  }
}

module.exports = {
  register,
  login,
  wechatLogin,
  refreshToken,
  verifyTokenAndGetUser,
  logout,
  adminLogin
};
