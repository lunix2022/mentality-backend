const testService = require('../services/testService');

/**
 * 测试控制器
 * 处理测试相关的HTTP请求
 */

/**
 * 提交测试答案
 * POST /api/test/submit
 */
async function submitTest(req, res) {
  try {
    const userId = req.userId;
    const testData = req.body;

    // 验证必需字段
    if (!testData.scaleId) {
      return res.status(400).json({
        code: 400,
        message: 'scaleId为必需参数',
        timestamp: Date.now()
      });
    }

    if (!testData.answers || !Array.isArray(testData.answers) || testData.answers.length === 0) {
      return res.status(400).json({
        code: 400,
        message: 'answers为必需参数且不能为空',
        timestamp: Date.now()
      });
    }

    if (!testData.startTime || !testData.endTime) {
      return res.status(400).json({
        code: 400,
        message: 'startTime和endTime为必需参数',
        timestamp: Date.now()
      });
    }

    // 提交测试
    const result = await testService.submitTest(userId, testData);

    res.status(201).json({
      code: 201,
      message: '测试提交成功',
      data: result,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('提交测试错误:', error);

    // 业务逻辑错误
    if (error.message.includes('不存在') || error.message.includes('未作答')) {
      return res.status(400).json({
        code: 400,
        message: error.message,
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '提交测试失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取测试记录详情
 * GET /api/test/record/:recordId
 */
async function getTestRecord(req, res) {
  try {
    const userId = req.userId;
    const recordId = parseInt(req.params.recordId);

    if (isNaN(recordId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的记录ID',
        timestamp: Date.now()
      });
    }

    const record = await testService.getTestRecord(recordId, userId);

    res.json({
      code: 200,
      message: 'success',
      data: record,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取测试记录错误:', error);

    if (error.message.includes('不存在')) {
      return res.status(404).json({
        code: 404,
        message: error.message,
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '获取测试记录失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取测试报告
 * GET /api/test/report/:reportId
 */
async function getTestReport(req, res) {
  try {
    const userId = req.userId;
    const reportId = parseInt(req.params.reportId);

    if (isNaN(reportId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的报告ID',
        timestamp: Date.now()
      });
    }

    const report = await testService.getTestReport(reportId, userId);

    res.json({
      code: 200,
      message: 'success',
      data: report,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取测试报告错误:', error);

    if (error.message.includes('不存在') || error.message.includes('未找到')) {
      return res.status(404).json({
        code: 404,
        message: error.message,
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '获取测试报告失败',
      timestamp: Date.now()
    });
  }
}

module.exports = {
  submitTest,
  getTestRecord,
  getTestReport
};
