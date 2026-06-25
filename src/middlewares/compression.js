/**
 * 响应压缩中间件配置
 * 使用gzip压缩减少传输数据量
 */

const compression = require('compression');

/**
 * 压缩配置
 */
const compressionMiddleware = compression({
  // 压缩级别 (0-9, 6是默认值，9是最高压缩)
  level: 6,
  
  // 压缩阈值，只压缩大于1KB的响应
  threshold: 1024,
  
  // 过滤函数，决定哪些响应需要压缩
  filter: (req, res) => {
    // 如果请求不接受压缩，则不压缩
    if (req.headers['x-no-compression']) {
      return false;
    }

    // 使用compression的默认过滤函数
    return compression.filter(req, res);
  }
});

module.exports = compressionMiddleware;
