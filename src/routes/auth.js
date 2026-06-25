const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticateUser } = require('../middlewares/auth');
const { validate, validationRules } = require('../middlewares/validate');

/**
 * 认证路由
 * 基础路径: /api/auth
 */

/**
 * @route   POST /api/auth/register
 * @desc    用户注册（账号密码）
 * @access  Public
 */
router.post(
  '/register',
  authController.register
);

/**
 * @route   POST /api/auth/login
 * @desc    用户登录（账号密码）
 * @access  Public
 */
router.post(
  '/login',
  authController.login
);

/**
 * @route   POST /api/auth/wechat-login
 * @desc    微信小程序登录
 * @access  Public
 */
router.post(
  '/wechat-login',
  validate(validationRules.wechatLogin),
  authController.wechatLogin
);

/**
 * @route   POST /api/auth/refresh
 * @desc    刷新Token
 * @access  Private
 */
router.post(
  '/refresh',
  authenticateUser,
  authController.refresh
);

/**
 * @route   GET /api/auth/me
 * @desc    获取当前登录用户信息
 * @access  Private
 */
router.get(
  '/me',
  authenticateUser,
  authController.getCurrentUser
);

/**
 * @route   POST /api/auth/logout
 * @desc    用户登出
 * @access  Private
 */
router.post(
  '/logout',
  authenticateUser,
  authController.logout
);

module.exports = router;
