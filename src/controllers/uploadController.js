const path = require('path');
const fs = require('fs');
const { User } = require('../models');

/**
 * 上传控制器
 * 处理文件上传相关的HTTP请求
 */

/**
 * 上传头像
 * POST /api/upload/avatar
 */
async function uploadAvatar(req, res) {
  try {
    const userId = req.userId;

    // 检查文件是否上传
    if (!req.file) {
      return res.status(400).json({
        code: 400,
        message: '请选择要上传的图片',
        timestamp: Date.now()
      });
    }

    console.log('[上传头像] 用户ID:', userId);
    console.log('[上传头像] 文件信息:', {
      originalname: req.file.originalname,
      filename: req.file.filename,
      mimetype: req.file.mimetype,
      size: req.file.size
    });

    // 验证文件类型
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(req.file.mimetype)) {
      // 删除已上传的文件
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        code: 400,
        message: '只支持上传图片格式（jpg、png、gif、webp）',
        timestamp: Date.now()
      });
    }

    // 验证文件大小（最大2MB）
    const maxSize = 2 * 1024 * 1024; // 2MB
    if (req.file.size > maxSize) {
      // 删除已上传的文件
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        code: 400,
        message: '图片大小不能超过2MB',
        timestamp: Date.now()
      });
    }

    // 构建头像URL（相对路径）
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;

    // 更新用户头像URL到数据库
    const user = await User.findByPk(userId);
    if (!user) {
      // 删除已上传的文件
      fs.unlinkSync(req.file.path);
      return res.status(404).json({
        code: 404,
        message: '用户不存在',
        timestamp: Date.now()
      });
    }

    // 删除旧头像文件（如果存在且是本地文件）
    if (user.avatar_url && user.avatar_url.startsWith('/uploads/')) {
      const oldAvatarPath = path.join(__dirname, '../../', user.avatar_url);
      if (fs.existsSync(oldAvatarPath)) {
        try {
          fs.unlinkSync(oldAvatarPath);
          console.log('[上传头像] 已删除旧头像:', oldAvatarPath);
        } catch (err) {
          console.error('[上传头像] 删除旧头像失败:', err);
        }
      }
    }

    // 保存新头像URL
    user.avatar_url = avatarUrl;
    await user.save();

    console.log('[上传头像] 头像上传成功:', avatarUrl);

    res.json({
      code: 200,
      message: '上传成功',
      data: {
        avatarUrl: avatarUrl
      },
      timestamp: Date.now()
    });

  } catch (error) {
    console.error('上传头像错误:', error);

    // 如果有文件上传，删除它
    if (req.file && req.file.path) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (err) {
        console.error('[上传头像] 删除文件失败:', err);
      }
    }

    res.status(500).json({
      code: 500,
      message: '上传失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 上传头像（base64）
 * POST /api/upload/avatar-base64
 */
async function uploadAvatarBase64(req, res) {
  try {
    const userId = req.userId;
    const { avatarData } = req.body;

    // 验证base64数据
    if (!avatarData) {
      return res.status(400).json({
        code: 400,
        message: '请提供头像数据',
        timestamp: Date.now()
      });
    }

    // 验证base64格式
    if (!avatarData.startsWith('data:image/')) {
      return res.status(400).json({
        code: 400,
        message: '头像格式不正确',
        timestamp: Date.now()
      });
    }

    // 验证大小（base64编码后约为原文件的1.37倍）
    // 限制为3MB（约2MB原始图片）
    const maxSize = 3 * 1024 * 1024;
    if (avatarData.length > maxSize) {
      return res.status(400).json({
        code: 400,
        message: '头像文件过大，请选择小于2MB的图片',
        timestamp: Date.now()
      });
    }

    // 更新用户头像
    await User.update(
      { avatar_url: avatarData },
      { where: { id: userId } }
    );

    console.log(`[上传头像] 用户${userId}上传base64头像成功，大小: ${(avatarData.length / 1024).toFixed(2)}KB`);

    res.json({
      code: 200,
      message: '上传成功',
      data: {
        avatarUrl: avatarData  // 直接返回base64数据
      },
      timestamp: Date.now()
    });

  } catch (error) {
    console.error('[上传头像] 错误:', error);

    if (error.name === 'SequelizeDatabaseError') {
      return res.status(500).json({
        code: 500,
        message: '数据库错误',
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '上传失败',
      timestamp: Date.now()
    });
  }
}

module.exports = {
  uploadAvatar,
  uploadAvatarBase64
};
