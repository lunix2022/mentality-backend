const express = require('express');
const router = express.Router();
const scaleController = require('../controllers/scaleController');
const { optionalAuth } = require('../middlewares/auth');

/**
 * 量表路由
 * 基础路径: /api/scales
 */

/**
 * @route   GET /api/scales/categories
 * @desc    获取量表分类列表
 * @access  Public
 */
router.get(
  '/categories',
  optionalAuth,
  scaleController.getCategories
);

/**
 * @route   GET /api/scales/categories/:id
 * @desc    获取分类详情
 * @access  Public
 */
router.get(
  '/categories/:id',
  optionalAuth,
  scaleController.getCategoryById
);

/**
 * @route   GET /api/scales
 * @desc    获取量表列表
 * @access  Public
 */
router.get(
  '/',
  optionalAuth,
  scaleController.getScales
);

/**
 * @route   GET /api/scales/:scaleId
 * @desc    获取量表详情
 * @access  Public
 */
router.get(
  '/:scaleId',
  optionalAuth,
  scaleController.getScaleById
);

/**
 * @route   GET /api/scales/:scaleId/questions
 * @desc    获取量表题目列表
 * @access  Public
 */
router.get(
  '/:scaleId/questions',
  optionalAuth,
  scaleController.getScaleQuestions
);

module.exports = router;
