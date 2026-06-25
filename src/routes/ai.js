const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { authenticateUser } = require('../middlewares/auth');

/**
 * AI相关路由（阿里云千问模型）
 */

// 获取实时共情回应 - 需要认证
router.post('/empathy-response', authenticateUser, aiController.getEmpathyResponse);

// 清除对话历史 - 需要认证
router.post('/clear-history', authenticateUser, aiController.clearConversationHistory);

// 获取AI模型状态
router.get('/model-status', aiController.getModelStatus);

module.exports = router;
