const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticateUser } = require('../middlewares/auth');
const { validate, validationRules } = require('../middlewares/validate');

/**
 * 用户路由
 * 基础路径: /api/user
 */

/**
 * @route   GET /api/user/profile
 * @desc    获取用户信息
 * @access  Private
 */
router.get(
  '/profile',
  authenticateUser,
  userController.getProfile
);

/**
 * @route   PUT /api/user/profile
 * @desc    更新用户信息
 * @access  Private
 */
router.put(
  '/profile',
  authenticateUser,
  validate(validationRules.updateUserProfile),
  userController.updateProfile
);

/**
 * @route   GET /api/user/stats
 * @desc    获取用户统计信息
 * @access  Private
 */
router.get(
  '/stats',
  authenticateUser,
  userController.getStats
);

/**
 * @route   PUT /api/user/privacy
 * @desc    更新隐私协议
 * @access  Private
 */
router.put(
  '/privacy',
  authenticateUser,
  userController.updatePrivacy
);

/**
 * @route   GET /api/user/test-records
 * @desc    获取用户测试记录列表
 * @access  Private
 */
router.get(
  '/test-records',
  authenticateUser,
  userController.getTestRecords
);

/**
 * @route   DELETE /api/user/test-records/:recordId
 * @desc    删除测试记录
 * @access  Private
 */
router.delete(
  '/test-records/:recordId',
  authenticateUser,
  userController.deleteTestRecord
);

module.exports = router;
