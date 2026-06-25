const { User } = require('../models');
const { Op } = require('sequelize');

/**
 * 管理员用户管理控制器
 * 处理用户管理相关的HTTP请求
 */

/**
 * 获取用户列表
 * GET /api/admin/users
 */
async function getUserList(req, res) {
  try {
    const { 
      page = 1, 
      pageSize = 20, 
      status, 
      riskLevel, 
      keyword 
    } = req.query;

    const pageNum = parseInt(page);
    const pageSizeNum = parseInt(pageSize);
    const offset = (pageNum - 1) * pageSizeNum;

    // 构建查询条件
    const where = {
      is_deleted: 0
    };

    // 状态筛选（排除undefined字符串）
    if (status !== undefined && status !== '' && status !== 'undefined' && status !== 'null') {
      // 前端传递的status可能是：'active'(正常), 'disabled'(已禁用), 'risk'(风险用户)
      if (status === 'active') {
        where.status = 1; // 正常
      } else if (status === 'disabled') {
        where.status = 0; // 禁用
      } else if (status === 'risk') {
        // 风险用户：查询risk_level不是'low'的用户
        where.risk_level = {
          [Op.in]: ['medium', 'high', 'critical']
        };
      } else if (!isNaN(parseInt(status))) {
        // 如果是数字，直接使用
        where.status = parseInt(status);
      }
    }

    // 风险等级筛选（排除undefined字符串）
    if (riskLevel && riskLevel !== 'undefined' && riskLevel !== 'null') {
      where.risk_level = riskLevel;
    }

    // 关键词搜索（昵称）（排除undefined字符串）
    if (keyword && keyword !== 'undefined' && keyword !== 'null' && keyword.trim() !== '') {
      where.nickname = {
        [Op.like]: `%${keyword}%`
      };
    }

    // 查询用户列表
    const { count, rows } = await User.findAndCountAll({
      where,
      limit: pageSizeNum,
      offset,
      order: [['created_at', 'DESC']],
      attributes: [
        'id', 'nickname', 'gender', 'employment_status',
        'total_tests', 'last_test_at', 'risk_level', 
        'status', 'created_at'
      ]
    });

    // 格式化返回数据
    const list = rows.map(user => ({
      id: user.id,
      nickname: user.nickname,
      gender: user.gender,
      employmentStatus: user.employment_status,
      totalTests: user.total_tests,
      lastTestAt: user.last_test_at,
      riskLevel: user.risk_level,
      status: user.status,
      createdAt: user.created_at
    }));

    res.json({
      code: 200,
      message: 'success',
      data: {
        list,
        pagination: {
          page: pageNum,
          pageSize: pageSizeNum,
          total: count,
          totalPages: Math.ceil(count / pageSizeNum)
        }
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取用户列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取用户列表失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 更新用户状态
 * PUT /api/admin/users/:userId/status
 */
async function updateUserStatus(req, res) {
  try {
    const userId = parseInt(req.params.userId);
    const { status } = req.body;

    // 验证参数
    if (isNaN(userId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的用户ID',
        timestamp: Date.now()
      });
    }

    if (status === undefined || (status !== 0 && status !== 1)) {
      return res.status(400).json({
        code: 400,
        message: 'status参数必须为0或1',
        timestamp: Date.now()
      });
    }

    // 查找用户
    const user = await User.findOne({
      where: {
        id: userId,
        is_deleted: 0
      }
    });

    if (!user) {
      return res.status(404).json({
        code: 404,
        message: '用户不存在',
        timestamp: Date.now()
      });
    }

    // 更新状态
    await user.update({ status });

    res.json({
      code: 200,
      message: '更新成功',
      data: {
        id: user.id,
        status: user.status
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('更新用户状态错误:', error);
    res.status(500).json({
      code: 500,
      message: '更新用户状态失败',
      timestamp: Date.now()
    });
  }
}

module.exports = {
  getUserList,
  updateUserStatus
};
