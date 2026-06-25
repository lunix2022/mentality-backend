const multer = require('multer');
const path = require('path');
const fs = require('fs');

/**
 * 文件上传中间件配置
 * 使用multer处理multipart/form-data
 */

// 确保上传目录存在
const uploadDir = path.join(__dirname, '../../uploads/avatars');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
  console.log('[文件上传] 创建上传目录:', uploadDir);
}

// 配置存储
const storage = multer.diskStorage({
  // 设置上传目录
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  
  // 设置文件名（使用时间戳+随机数避免重复）
  filename: function (req, file, cb) {
    const userId = req.userId || 'anonymous';
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    const ext = path.extname(file.originalname);
    const filename = `avatar_${userId}_${timestamp}_${random}${ext}`;
    cb(null, filename);
  }
});

// 创建multer实例
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 2 * 1024 * 1024, // 限制2MB
    files: 1 // 一次只能上传一个文件
  },
  fileFilter: function (req, file, cb) {
    // 验证文件类型
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (extname && mimetype) {
      return cb(null, true);
    } else {
      cb(new Error('只支持图片格式（jpg、png、gif、webp）'));
    }
  }
});

module.exports = upload;
