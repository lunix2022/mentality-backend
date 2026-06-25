const qwenService = require('./qwenService');

/**
 * AI服务调用模块
 * 使用已配置的AI提供商提供心理咨询服务
 */

/**
 * 生成共情回应（AI聊天）
 * @param {string} text - 用户输入文本
 * @param {string} context - 上下文信息
 * @param {Array} conversationHistory - 对话历史
 * @returns {Promise<Object>} 共情回应结果
 */
async function generateEmpathy(text, context, conversationHistory = []) {
  try {
    const result = await qwenService.generateCounselingResponse(text, conversationHistory);
    return result;
  } catch (error) {
    console.error('生成共情回应失败:', error.message);
    throw error;
  }
}

/**
 * 生成测试报告AI分析
 * @param {Object} testData - 测试数据
 * @returns {Promise<Object>} AI分析结果
 */
async function analyzeTestReport(testData) {
  try {
    const result = await qwenService.generateTestReportAnalysis(testData);
    return result;
  } catch (error) {
    console.error('生成测试报告分析失败:', error.message);
    throw error;
  }
}

/**
 * 检查AI服务健康状态
 * @returns {Promise<boolean>} 服务是否健康
 */
async function checkHealth() {
  try {
    const status = await qwenService.checkQwenAvailability();
    return status.available;
  } catch (error) {
    console.error('AI服务健康检查失败:', error.message);
    return false;
  }
}

/**
 * 获取AI模型状态
 * @returns {Promise<Object>} 模型状态信息
 */
async function getModelStatus() {
  try {
    const status = await qwenService.checkQwenAvailability();
    return {
      status: status.available ? 'ready' : 'unavailable',
      provider: status.provider || 'unknown',
      model: status.model || 'not_configured',
      message: status.message
    };
  } catch (error) {
    console.error('获取模型状态失败:', error.message);
    throw new Error('获取AI模型状态失败');
  }
}

module.exports = {
  generateEmpathy,
  analyzeTestReport,
  checkHealth,
  getModelStatus
};
