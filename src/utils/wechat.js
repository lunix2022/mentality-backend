const axios = require('axios');
const config = require('../config');

/**
 * 微信小程序API工具函数
 */

/**
 * 调用微信登录凭证校验接口
 * @param {string} code - 微信登录凭证
 * @returns {Promise<Object>} 返回包含openid和session_key的对象
 */
async function code2Session(code) {
  if (!code) {
    throw new Error('微信登录凭证不能为空');
  }

  const url = 'https://api.weixin.qq.com/sns/jscode2session';
  
  try {
    const response = await axios.get(url, {
      params: {
        appid: config.wechat.appId,
        secret: config.wechat.appSecret,
        js_code: code,
        grant_type: 'authorization_code'
      },
      timeout: 10000 // 10秒超时
    });

    const data = response.data;

    // 检查微信接口返回的错误
    if (data.errcode) {
      throw new Error(getWechatErrorMessage(data.errcode));
    }

    // 验证返回数据
    if (!data.openid) {
      throw new Error('微信接口返回数据异常：缺少openid');
    }

    return {
      openid: data.openid,
      sessionKey: data.session_key,
      unionid: data.unionid || null
    };
  } catch (error) {
    // 网络错误
    if (error.code === 'ECONNABORTED') {
      throw new Error('微信接口请求超时');
    }
    
    if (error.response) {
      throw new Error(`微信接口请求失败: ${error.response.status}`);
    }
    
    // 其他错误
    throw error;
  }
}

/**
 * 获取微信错误码对应的错误信息
 * @param {number} errcode - 微信错误码
 * @returns {string} 错误信息
 */
function getWechatErrorMessage(errcode) {
  const errorMap = {
    '-1': '系统繁忙，请稍后重试',
    '40029': 'code无效',
    '45011': '访问频率过高，请稍后重试',
    '40163': 'code已被使用',
    '40125': 'AppSecret错误',
    '40013': 'AppID无效'
  };

  return errorMap[errcode] || `微信接口错误: ${errcode}`;
}

/**
 * 获取微信访问令牌（access_token）
 * 用于调用其他微信接口
 * @returns {Promise<string>} access_token
 */
async function getAccessToken() {
  const url = 'https://api.weixin.qq.com/cgi-bin/token';
  
  try {
    const response = await axios.get(url, {
      params: {
        grant_type: 'client_credential',
        appid: config.wechat.appId,
        secret: config.wechat.appSecret
      },
      timeout: 10000
    });

    const data = response.data;

    if (data.errcode) {
      throw new Error(getWechatErrorMessage(data.errcode));
    }

    if (!data.access_token) {
      throw new Error('获取access_token失败');
    }

    return data.access_token;
  } catch (error) {
    if (error.code === 'ECONNABORTED') {
      throw new Error('微信接口请求超时');
    }
    throw error;
  }
}

/**
 * 验证配置是否完整
 * @returns {boolean} 配置是否有效
 */
function validateConfig() {
  if (!config.wechat.appId || !config.wechat.appSecret) {
    return false;
  }
  
  if (config.wechat.appId === 'your_wechat_appid' || 
      config.wechat.appSecret === 'your_wechat_appsecret') {
    return false;
  }
  
  return true;
}

/**
 * 开发环境模拟微信登录
 * 仅用于开发测试，生产环境禁用
 * @param {string} code - 模拟的code
 * @returns {Object} 模拟的微信响应
 */
function mockCode2Session(code) {
  if (config.env === 'production') {
    throw new Error('生产环境禁止使用模拟登录');
  }

  console.warn('⚠️  使用模拟微信登录（仅开发环境）');

  // ⚠️ 开发环境使用固定的openid，模拟同一个用户
  // 如果需要测试多个用户，可以根据code的首字符区分
  const mockOpenid = 'mock_test_user_20241126';  // 固定的测试用户openid
  
  return {
    openid: mockOpenid,
    sessionKey: 'mock_session_key_' + Date.now(),
    unionid: null
  };
}

module.exports = {
  code2Session,
  getAccessToken,
  validateConfig,
  mockCode2Session,
  getWechatErrorMessage
};
