const aiService = require('../services/aiService');

/**
 * AI控制器
 * 处理AI相关的HTTP请求（使用阿里云千问模型）
 */

// 临时存储用户对话历史（实际生产环境应使用Redis或数据库）
const conversationHistories = new Map();

/**
 * 获取实时共情回应
 * POST /api/ai/empathy-response
 */
async function getEmpathyResponse(req, res) {
  try {
    const { text, context, userId } = req.body;

    // 验证必需字段
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({
        code: 400,
        message: 'text为必需参数且不能为空',
        timestamp: Date.now()
      });
    }

    // 获取用户对话历史
    const userIdKey = userId || req.user?.id || 'anonymous';
    let conversationHistory = conversationHistories.get(userIdKey) || [];

    // 调用AI服务生成共情回应
    const result = await aiService.generateEmpathy(text, context, conversationHistory);

    // 更新对话历史（保留最近10轮）
    conversationHistory.push({
      userMessage: text,
      aiResponse: result.responseText,
      timestamp: Date.now()
    });

    if (conversationHistory.length > 10) {
      conversationHistory = conversationHistory.slice(-10);
    }

    conversationHistories.set(userIdKey, conversationHistory);

    // 如果对话历史过多，定期清理（简单策略）
    if (conversationHistories.size > 1000) {
      const keys = Array.from(conversationHistories.keys());
      keys.slice(0, 500).forEach(key => conversationHistories.delete(key));
    }

    res.json({
      code: 200,
      message: 'success',
      data: result,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取共情回应错误:', error);

    // 处理AI服务错误
    if (error.message.includes('未配置')) {
      return res.status(503).json({
        code: 503,
        message: 'AI服务未配置，请联系管理员',
        timestamp: Date.now()
      });
    }

    if (
      error.message.includes('超时') ||
      error.message.includes('不可用') ||
      error.message.includes('频繁') ||
      error.message.includes('API错误') ||
      error.message.includes('配额') ||
      error.message.includes('quota') ||
      error.message.includes('403')
    ) {
      return res.status(503).json({
        code: 503,
        message: 'AI服务暂时不可用，请稍后重试或检查模型配额',
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '获取共情回应失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 清除用户对话历史
 * POST /api/ai/clear-history
 */
async function clearConversationHistory(req, res) {
  try {
    const userId = req.user?.id || req.body.userId || 'anonymous';
    
    conversationHistories.delete(userId);

    res.json({
      code: 200,
      message: '对话历史已清除',
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('清除对话历史错误:', error);
    res.status(500).json({
      code: 500,
      message: '清除对话历史失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取AI模型状态
 * GET /api/ai/model-status
 */
async function getModelStatus(req, res) {
  try {
    const status = await aiService.getModelStatus();

    res.json({
      code: 200,
      message: 'success',
      data: status,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取模型状态错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取模型状态失败',
      timestamp: Date.now()
    });
  }
}

module.exports = {
  getEmpathyResponse,
  clearConversationHistory,
  getModelStatus
};
