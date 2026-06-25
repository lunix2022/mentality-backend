const crypto = require('crypto');

/**
 * 加密工具函数
 * 提供SHA-256哈希等加密功能
 */

/**
 * 生成SHA-256哈希值
 * @param {string} data - 要哈希的数据
 * @returns {string} 十六进制哈希值
 */
function sha256Hash(data) {
  if (!data) {
    throw new Error('数据不能为空');
  }
  
  return crypto
    .createHash('sha256')
    .update(data)
    .digest('hex');
}

/**
 * 对微信OpenID进行SHA-256哈希处理
 * @param {string} openid - 微信OpenID
 * @returns {string} 哈希后的OpenID
 */
function hashOpenId(openid) {
  if (!openid || typeof openid !== 'string') {
    throw new Error('OpenID必须是非空字符串');
  }
  
  return sha256Hash(openid);
}

/**
 * 对微信UnionID进行SHA-256哈希处理
 * @param {string} unionid - 微信UnionID
 * @returns {string} 哈希后的UnionID
 */
function hashUnionId(unionid) {
  if (!unionid || typeof unionid !== 'string') {
    throw new Error('UnionID必须是非空字符串');
  }
  
  return sha256Hash(unionid);
}

/**
 * 生成MD5哈希值
 * @param {string} data - 要哈希的数据
 * @returns {string} 十六进制哈希值
 */
function md5Hash(data) {
  if (!data) {
    throw new Error('数据不能为空');
  }
  
  return crypto
    .createHash('md5')
    .update(data)
    .digest('hex');
}

/**
 * 生成随机字符串
 * @param {number} length - 字符串长度
 * @returns {string} 随机字符串
 */
function generateRandomString(length = 32) {
  return crypto
    .randomBytes(Math.ceil(length / 2))
    .toString('hex')
    .slice(0, length);
}

/**
 * 生成随机数字字符串
 * @param {number} length - 字符串长度
 * @returns {string} 随机数字字符串
 */
function generateRandomNumber(length = 6) {
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length) - 1;
  return Math.floor(Math.random() * (max - min + 1) + min).toString();
}

/**
 * HMAC-SHA256加密
 * @param {string} data - 要加密的数据
 * @param {string} key - 密钥
 * @returns {string} 十六进制加密结果
 */
function hmacSha256(data, key) {
  if (!data || !key) {
    throw new Error('数据和密钥不能为空');
  }
  
  return crypto
    .createHmac('sha256', key)
    .update(data)
    .digest('hex');
}

/**
 * AES加密
 * @param {string} data - 要加密的数据
 * @param {string} key - 密钥（32字节）
 * @param {string} iv - 初始化向量（16字节）
 * @returns {string} Base64编码的加密结果
 */
function aesEncrypt(data, key, iv) {
  if (!data || !key) {
    throw new Error('数据和密钥不能为空');
  }
  
  // 确保密钥长度为32字节
  const keyBuffer = Buffer.from(key.padEnd(32, '0').slice(0, 32));
  // 确保IV长度为16字节
  const ivBuffer = iv ? Buffer.from(iv.padEnd(16, '0').slice(0, 16)) : crypto.randomBytes(16);
  
  const cipher = crypto.createCipheriv('aes-256-cbc', keyBuffer, ivBuffer);
  let encrypted = cipher.update(data, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  
  return encrypted;
}

/**
 * AES解密
 * @param {string} encryptedData - Base64编码的加密数据
 * @param {string} key - 密钥（32字节）
 * @param {string} iv - 初始化向量（16字节）
 * @returns {string} 解密后的数据
 */
function aesDecrypt(encryptedData, key, iv) {
  if (!encryptedData || !key) {
    throw new Error('加密数据和密钥不能为空');
  }
  
  // 确保密钥长度为32字节
  const keyBuffer = Buffer.from(key.padEnd(32, '0').slice(0, 32));
  // 确保IV长度为16字节
  const ivBuffer = iv ? Buffer.from(iv.padEnd(16, '0').slice(0, 16)) : crypto.randomBytes(16);
  
  const decipher = crypto.createDecipheriv('aes-256-cbc', keyBuffer, ivBuffer);
  let decrypted = decipher.update(encryptedData, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  
  return decrypted;
}

/**
 * 对数据进行签名
 * @param {Object} data - 要签名的数据对象
 * @param {string} secret - 签名密钥
 * @returns {string} 签名结果
 */
function signData(data, secret) {
  if (!data || !secret) {
    throw new Error('数据和密钥不能为空');
  }
  
  // 将对象转换为有序的查询字符串
  const sortedKeys = Object.keys(data).sort();
  const stringToSign = sortedKeys
    .map(key => `${key}=${data[key]}`)
    .join('&');
  
  return hmacSha256(stringToSign, secret);
}

/**
 * 验证数据签名
 * @param {Object} data - 数据对象
 * @param {string} signature - 签名
 * @param {string} secret - 签名密钥
 * @returns {boolean} 签名是否有效
 */
function verifySignature(data, signature, secret) {
  if (!data || !signature || !secret) {
    return false;
  }
  
  const expectedSignature = signData(data, secret);
  return expectedSignature === signature;
}

/**
 * Base64编码
 * @param {string} data - 要编码的数据
 * @returns {string} Base64编码结果
 */
function base64Encode(data) {
  return Buffer.from(data).toString('base64');
}

/**
 * Base64解码
 * @param {string} data - Base64编码的数据
 * @returns {string} 解码结果
 */
function base64Decode(data) {
  return Buffer.from(data, 'base64').toString('utf8');
}

module.exports = {
  sha256Hash,
  hashOpenId,
  hashUnionId,
  md5Hash,
  generateRandomString,
  generateRandomNumber,
  hmacSha256,
  aesEncrypt,
  aesDecrypt,
  signData,
  verifySignature,
  base64Encode,
  base64Decode
};
