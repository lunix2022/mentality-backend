const userService = require('../services/userService');

/**
 * 用户控制器
 * 处理用户信息相关的HTTP请求
 */

/**
 * 获取用户信息
 * GET /api/user/profile
 */
async function getProfile(req, res) {
  try {
    const userId = req.userId;

    const userInfo = await userService.getUserProfile(userId);

    res.json({
      code: 200,
      message: 'success',
      data: userInfo,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取用户信息错误:', error);

    if (error.message.includes('不存在')) {
      return res.status(404).json({
        code: 404,
        message: error.message,
        timestamp: Date.now()
      });
    }

    if (error.message.includes('禁用')) {
      return res.status(403).json({
        code: 403,
        message: error.message,
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '获取用户信息失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 更新用户信息
 * PUT /api/user/profile
 */
async function updateProfile(req, res) {
  try {
    const userId = req.userId;
    const updateData = req.body;

    const userInfo = await userService.updateUserProfile(userId, updateData);

    res.json({
      code: 200,
      message: '更新成功',
      data: userInfo,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('更新用户信息错误:', error);

    if (error.message.includes('不存在')) {
      return res.status(404).json({
        code: 404,
        message: error.message,
        timestamp: Date.now()
      });
    }

    if (error.message.includes('禁用')) {
      return res.status(403).json({
        code: 403,
        message: error.message,
        timestamp: Date.now()
      });
    }

    if (error.message.includes('没有可更新的字段')) {
      return res.status(400).json({
        code: 400,
        message: error.message,
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '更新用户信息失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取用户统计信息
 * GET /api/user/stats
 */
async function getStats(req, res) {
  try {
    const userId = req.userId;

    const stats = await userService.getUserStats(userId);

    res.json({
      code: 200,
      message: 'success',
      data: stats,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取用户统计信息错误:', error);

    res.status(500).json({
      code: 500,
      message: '获取统计信息失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 更新隐私协议
 * PUT /api/user/privacy
 */
async function updatePrivacy(req, res) {
  try {
    const userId = req.userId;
    const consentData = req.body;

    await userService.updatePrivacyConsent(userId, consentData);

    res.json({
      code: 200,
      message: '更新成功',
      data: null,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('更新隐私协议错误:', error);

    res.status(500).json({
      code: 500,
      message: '更新失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取用户测试记录列表
 * GET /api/user/test-records
 */
async function getTestRecords(req, res) {
  try {
    const userId = req.userId;
    const {
      page,
      pageSize,
      scaleType,
      startDate,
      endDate
    } = req.query;

    const options = {
      page: page ? parseInt(page) : 1,
      pageSize: pageSize ? parseInt(pageSize) : 20
    };

    if (scaleType) {
      options.scaleType = scaleType;
    }

    if (startDate) {
      options.startDate = startDate;
    }

    if (endDate) {
      options.endDate = endDate;
    }

    const result = await userService.getTestRecords(userId, options);

    res.json({
      code: 200,
      message: 'success',
      data: result,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取测试记录错误:', error);

    res.status(500).json({
      code: 500,
      message: '获取测试记录失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 删除测试记录
 * DELETE /api/user/test-records/:recordId
 */
async function deleteTestRecord(req, res) {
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

    await userService.deleteTestRecord(userId, recordId);

    res.json({
      code: 200,
      message: '删除成功',
      data: null,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('删除测试记录错误:', error);

    if (error.message.includes('不存在') || error.message.includes('未找到')) {
      return res.status(404).json({
        code: 404,
        message: error.message,
        timestamp: Date.now()
      });
    }

    if (error.message.includes('权限') || error.message.includes('无权')) {
      return res.status(403).json({
        code: 403,
        message: error.message,
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '删除测试记录失败',
      timestamp: Date.now()
    });
  }
}

module.exports = {
  getProfile,
  updateProfile,
  getStats,
  updatePrivacy,
  getTestRecords,
  deleteTestRecord
};
