const express = require('express');
const router = express.Router();
const uploadController = require('../controllers/uploadController');
const { authenticateUser } = require('../middlewares/auth');
const upload = require('../middlewares/upload');

/**
 * 上传路由
 * 所有路由都需要登录认证
 */

/**
 * 上传头像（文件）
 * POST /api/upload/avatar
 * 需要认证
 * Content-Type: multipart/form-data
 * 字段名: avatar
 */
router.post('/avatar', 
  authenticateUser, 
  upload.single('avatar'), 
  uploadController.uploadAvatar
);

/**
 * 上传头像（base64）
 * POST /api/upload/avatar-base64
 * 需要认证
 * Content-Type: application/json
 * Body: { avatarData: "data:image/jpeg;base64,..." }
 */
router.post('/avatar-base64',
  authenticateUser,
  uploadController.uploadAvatarBase64
);

module.exports = router;
