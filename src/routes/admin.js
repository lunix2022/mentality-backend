const express = require('express');
const router = express.Router();
const adminAuthController = require('../controllers/adminAuthController');
const adminUserController = require('../controllers/adminUserController');
const adminScaleController = require('../controllers/adminScaleController');
const adminCategoryController = require('../controllers/adminCategoryController');
const adminQuestionController = require('../controllers/adminQuestionController');
const adminStatisticsController = require('../controllers/adminStatisticsController');
const adminSystemController = require('../controllers/adminSystemController');
const { authenticateAdmin } = require('../middlewares/auth');

/**
 * 管理员路由
 * 基础路径: /api/admin
 */

// ========== 认证路由 ==========
/**
 * @route   POST /api/admin/auth/login
 * @desc    管理员登录
 * @access  Public
 */
router.post('/auth/login', adminAuthController.login);

// ========== 用户管理路由 ==========
/**
 * @route   GET /api/admin/users
 * @desc    获取用户列表
 * @access  Private (Admin)
 */
router.get('/users', authenticateAdmin, adminUserController.getUserList);

/**
 * @route   PUT /api/admin/users/:userId/status
 * @desc    更新用户状态
 * @access  Private (Admin)
 */
router.put('/users/:userId/status', authenticateAdmin, adminUserController.updateUserStatus);

// ========== 量表管理路由 ==========
/**
 * @route   GET /api/admin/scales
 * @desc    获取量表列表（管理端）
 * @access  Private (Admin)
 */
router.get('/scales', authenticateAdmin, adminScaleController.getScaleList);

/**
 * @route   POST /api/admin/scales
 * @desc    新增量表
 * @access  Private (Admin)
 */
router.post('/scales', authenticateAdmin, adminScaleController.createScale);

/**
 * @route   GET /api/admin/scales/:scaleId
 * @desc    获取量表详情（管理端）
 * @access  Private (Admin)
 */
router.get('/scales/:scaleId', authenticateAdmin, adminScaleController.getScaleDetail);

/**
 * @route   PUT /api/admin/scales/:scaleId
 * @desc    更新量表
 * @access  Private (Admin)
 */
router.put('/scales/:scaleId', authenticateAdmin, adminScaleController.updateScale);

/**
 * @route   PUT /api/admin/scales/:scaleId/scoring
 * @desc    更新量表评分规则
 * @access  Private (Admin)
 */
router.put('/scales/:scaleId/scoring', authenticateAdmin, adminScaleController.updateScaleScoring);

/**
 * @route   PUT /api/admin/scales/:scaleId/status
 * @desc    更新量表状态
 * @access  Private (Admin)
 */
router.put('/scales/:scaleId/status', authenticateAdmin, adminScaleController.updateScaleStatus);

/**
 * @route   DELETE /api/admin/scales/:scaleId
 * @desc    删除量表
 * @access  Private (Admin)
 */
router.delete('/scales/:scaleId', authenticateAdmin, adminScaleController.deleteScale);

// ========== 分类管理路由 ==========
/**
 * @route   GET /api/admin/categories
 * @desc    获取分类列表
 * @access  Private (Admin)
 */
router.get('/categories', authenticateAdmin, adminCategoryController.getCategoryList);

/**
 * @route   GET /api/admin/categories/:categoryId
 * @desc    获取分类详情
 * @access  Private (Admin)
 */
router.get('/categories/:categoryId', authenticateAdmin, adminCategoryController.getCategoryDetail);

/**
 * @route   POST /api/admin/categories
 * @desc    新增分类
 * @access  Private (Admin)
 */
router.post('/categories', authenticateAdmin, adminCategoryController.createCategory);

/**
 * @route   PUT /api/admin/categories/:categoryId
 * @desc    更新分类
 * @access  Private (Admin)
 */
router.put('/categories/:categoryId', authenticateAdmin, adminCategoryController.updateCategory);

/**
 * @route   DELETE /api/admin/categories/:categoryId
 * @desc    删除分类
 * @access  Private (Admin)
 */
router.delete('/categories/:categoryId', authenticateAdmin, adminCategoryController.deleteCategory);

// ========== 题目管理路由 ==========
/**
 * @route   GET /api/admin/scales/:scaleId/questions
 * @desc    获取量表题目列表
 * @access  Private (Admin)
 */
router.get('/scales/:scaleId/questions', authenticateAdmin, adminQuestionController.getQuestions);

/**
 * @route   POST /api/admin/scales/:scaleId/questions
 * @desc    批量保存题目（创建或更新）
 * @access  Private (Admin)
 */
router.post('/scales/:scaleId/questions', authenticateAdmin, adminQuestionController.importQuestions);

/**
 * @route   POST /api/admin/scales/:scaleId/questions/import
 * @desc    批量导入题目
 * @access  Private (Admin)
 */
router.post('/scales/:scaleId/questions/import', authenticateAdmin, adminQuestionController.importQuestions);

// ========== 数据统计路由 ==========
/**
 * @route   GET /api/admin/statistics/overview
 * @desc    获取统计概览
 * @access  Private (Admin)
 */
router.get('/statistics/overview', authenticateAdmin, adminStatisticsController.getOverview);

/**
 * @route   GET /api/admin/statistics/tests
 * @desc    获取测试数据统计
 * @access  Private (Admin)
 */
router.get('/statistics/tests', authenticateAdmin, adminStatisticsController.getTestStatistics);

/**
 * @route   GET /api/admin/statistics/risk-users
 * @desc    获取风险用户统计
 * @access  Private (Admin)
 */
router.get('/statistics/risk-users', authenticateAdmin, adminStatisticsController.getRiskUsers);

// ========== 系统管理路由 ==========
/**
 * @route   GET /api/admin/system/logs
 * @desc    获取系统日志列表
 * @access  Private (Admin)
 */
router.get('/system/logs', authenticateAdmin, adminSystemController.getSystemLogs);

/**
 * @route   GET /api/admin/system/logs/statistics
 * @desc    获取日志统计
 * @access  Private (Admin)
 */
router.get('/system/logs/statistics', authenticateAdmin, adminSystemController.getLogStatistics);

/**
 * @route   GET /api/admin/system/monitor
 * @desc    获取系统监控数据
 * @access  Private (Admin)
 */
router.get('/system/monitor', authenticateAdmin, adminSystemController.getMonitorData);

/**
 * @route   POST /api/admin/system/logs/clean
 * @desc    清理过期日志
 * @access  Private (Admin)
 */
router.post('/system/logs/clean', authenticateAdmin, adminSystemController.cleanOldLogs);

module.exports = router;
