const express = require('express');
const router = express.Router();
const testController = require('../controllers/testController');
const { authenticateUser } = require('../middlewares/auth');

/**
 * 测试路由
 * 基础路径: /api/test
 */

/**
 * @route   POST /api/test/submit
 * @desc    提交测试答案
 * @access  Private
 */
router.post(
  '/submit',
  authenticateUser,
  testController.submitTest
);

/**
 * @route   GET /api/test/record/:recordId
 * @desc    获取测试记录详情
 * @access  Private
 */
router.get(
  '/record/:recordId',
  authenticateUser,
  testController.getTestRecord
);

/**
 * @route   GET /api/test/report/:reportId
 * @desc    获取测试报告
 * @access  Private
 */
router.get(
  '/report/:reportId',
  authenticateUser,
  testController.getTestReport
);

module.exports = router;
