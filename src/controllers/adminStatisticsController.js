const { User, TestRecord, Scale, ScaleCategory, sequelize } = require('../models');
const { Op, literal } = require('sequelize');

/**
 * 管理员统计控制器
 * 处理数据统计相关的HTTP请求
 */

/**
 * 获取统计概览
 * GET /api/admin/statistics/overview
 */
async function getOverview(req, res) {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    // 1. 用户总数
    const totalUsers = await User.count({
      where: { is_deleted: 0 }
    });

    // 昨日用户数
    const yesterdayUsers = await User.count({
      where: {
        is_deleted: 0,
        created_at: { [Op.lt]: today }
      }
    });
    const usersTrend = totalUsers - yesterdayUsers;

    // 2. 测试总数
    const totalTests = await TestRecord.count({
      where: { is_deleted: 0 }
    });

    // 昨日测试数
    const yesterdayTests = await TestRecord.count({
      where: {
        is_deleted: 0,
        created_at: { [Op.lt]: today }
      }
    });
    const testsTrend = totalTests - yesterdayTests;

    // 3. 量表总数
    const totalScales = await Scale.count({
      where: { is_deleted: 0 }
    });

    // 昨日量表数
    const yesterdayScales = await Scale.count({
      where: {
        is_deleted: 0,
        created_at: { [Op.lt]: today }
      }
    });
    const scalesTrend = totalScales - yesterdayScales;

    // 3.5. 分类总数
    const totalCategories = await ScaleCategory.count({
      where: { is_deleted: 0 }
    });

    // 4. 今日活跃用户数（今日有测试记录的用户）
    const todayActive = await TestRecord.count({
      where: {
        is_deleted: 0,
        created_at: { [Op.gte]: today }
      },
      distinct: true,
      col: 'user_id'
    });

    // 昨日活跃用户数
    const yesterdayActive = await TestRecord.count({
      where: {
        is_deleted: 0,
        created_at: { [Op.between]: [yesterday, today] }
      },
      distinct: true,
      col: 'user_id'
    });
    const activeTrend = todayActive - yesterdayActive;

    // 5. 测试趋势数据（最近7天）
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const trendTests = await TestRecord.findAll({
      where: {
        is_deleted: 0,
        created_at: { [Op.gte]: sevenDaysAgo }
      },
      attributes: ['created_at'],
      raw: true
    });

    // 按日期分组统计
    const trendData = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = `${date.getMonth() + 1}/${date.getDate()}`;
      
      const count = trendTests.filter(test => {
        const testDate = new Date(test.created_at);
        return testDate.toDateString() === date.toDateString();
      }).length;
      
      trendData.push({
        label: dateStr,
        value: count
      });
    }

    // 6. 量表使用排行Top5 - 使用原生SQL查询
    const scaleUsageResult = await sequelize.query(`
      SELECT 
        tr.scale_id,
        s.name as scale_name,
        COUNT(*) as count
      FROM test_records tr
      INNER JOIN scales s ON tr.scale_id = s.id
      WHERE tr.is_deleted = 0 AND s.is_deleted = 0
      GROUP BY tr.scale_id, s.name
      ORDER BY count DESC
      LIMIT 5
    `, {
      type: sequelize.QueryTypes.SELECT
    });

    const scaleRankings = scaleUsageResult.map(item => ({
      scaleId: item.scale_id,
      name: item.scale_name,
      count: parseInt(item.count)
    }));

    // 7. 风险等级分布（统计用户数，不是测试次数）
    const riskLevels = ['low', 'medium', 'high', 'critical'];
    const riskCounts = await Promise.all(
      riskLevels.map(async (level) => {
        const count = await User.count({
          where: {
            is_deleted: 0,
            risk_level: level
          }
        });
        return { level, count };
      })
    );

    const riskDistribution = [
      { label: '低风险', level: 'low', count: riskCounts[0].count, color: '#34C759' },
      { label: '中风险', level: 'medium', count: riskCounts[1].count, color: '#FF9F0A' },
      { label: '高风险', level: 'high', count: riskCounts[2].count, color: '#FF3B30' },
      { label: '极高风险', level: 'critical', count: riskCounts[3].count, color: '#FF0000' }
    ];

    res.json({
      code: 200,
      message: 'success',
      data: {
        totalUsers,
        usersTrend,
        totalTests,
        testsTrend,
        totalScales,
        scalesTrend,
        totalCategories,
        todayActive,
        activeTrend,
        trendData,
        scaleRankings,
        riskDistribution
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取统计概览错误:', error);
    console.error('错误详情:', error.message);
    console.error('错误堆栈:', error.stack);
    res.status(500).json({
      code: 500,
      message: '获取统计概览失败',
      error: error.message,
      timestamp: Date.now()
    });
  }
}

/**
 * 获取测试数据统计
 * GET /api/admin/statistics/tests
 */
async function getTestStatistics(req, res) {
  try {
    const { startDate, endDate, scaleType } = req.query;

    // 构建查询条件
    const where = { is_deleted: 0 };

    // 日期范围筛选
    if (startDate && endDate) {
      where.created_at = {
        [Op.between]: [new Date(startDate), new Date(endDate)]
      };
    }

    // 按量表类型分组统计（简化查询）
    let testsByType = [];
    try {
      // 获取所有测试记录及关联的量表
      const tests = await TestRecord.findAll({
        where,
        include: [{
          model: Scale,
          as: 'scale',
          attributes: ['scale_type'],
          required: true,
          where: scaleType ? { scale_type: scaleType } : undefined
        }],
        attributes: ['id', 'total_score']
      });

      // 手动分组统计
      const typeStats = {};
      tests.forEach(test => {
        const type = test.scale.scale_type;
        if (!typeStats[type]) {
          typeStats[type] = { count: 0, totalScore: 0 };
        }
        typeStats[type].count++;
        typeStats[type].totalScore += test.total_score || 0;
      });

      testsByType = Object.keys(typeStats).map(type => ({
        scaleType: type,
        count: typeStats[type].count,
        avgScore: (typeStats[type].totalScore / typeStats[type].count).toFixed(2)
      }));
    } catch (error) {
      console.error('按类型统计错误:', error);
      testsByType = [];
    }

    // 按日期分组统计（最近7天）
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const recentTests = await TestRecord.findAll({
      where: {
        is_deleted: 0,
        created_at: {
          [Op.gte]: sevenDaysAgo
        }
      },
      attributes: ['id', 'created_at']
    });

    // 手动按日期分组
    const dateStats = {};
    recentTests.forEach(test => {
      const date = test.created_at.toISOString().split('T')[0];
      dateStats[date] = (dateStats[date] || 0) + 1;
    });

    const testsByDate = Object.keys(dateStats).sort().map(date => ({
      date,
      count: dateStats[date]
    }));

    // 风险等级分布
    const allTests = await TestRecord.findAll({
      where,
      attributes: ['risk_level']
    });

    const riskStats = {};
    allTests.forEach(test => {
      const level = test.risk_level || 'unknown';
      riskStats[level] = (riskStats[level] || 0) + 1;
    });

    const riskDistribution = Object.keys(riskStats).map(level => ({
      riskLevel: level,
      count: riskStats[level]
    }));

    res.json({
      code: 200,
      message: 'success',
      data: {
        testsByType,
        testsByDate,
        riskDistribution
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取测试统计错误:', error);
    console.error('错误详情:', error.message);
    res.status(500).json({
      code: 500,
      message: '获取测试统计失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取风险用户统计
 * GET /api/admin/statistics/risk-users
 */
async function getRiskUsers(req, res) {
  try {
    const { page = 1, pageSize = 20, riskLevel, startDate, endDate } = req.query;

    const pageNum = parseInt(page);
    const pageSizeNum = parseInt(pageSize);
    const offset = (pageNum - 1) * pageSizeNum;

    // 构建查询条件
    const where = {
      is_deleted: 0
    };

    // 风险等级筛选
    if (riskLevel && riskLevel !== '') {
      where.risk_level = riskLevel;
    }

    // 日期筛选（基于最后测试时间）
    if (startDate || endDate) {
      where.last_test_at = {};
      if (startDate) {
        where.last_test_at[Op.gte] = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setDate(end.getDate() + 1);
        where.last_test_at[Op.lt] = end;
      }
    }

    // 查询用户（只查询有测试记录的用户）
    const { count, rows } = await User.findAndCountAll({
      where: {
        ...where,
        total_tests: {
          [Op.gt]: 0
        }
      },
      limit: pageSizeNum,
      offset,
      order: [
        [literal("FIELD(risk_level, 'high', 'medium', 'low', 'normal', '')"), 'ASC'],
        ['last_test_at', 'DESC']
      ],
      attributes: [
        'id', 'nickname', 'avatar_url', 'gender', 'age_range', 'employment_status',
        'risk_level', 'total_tests', 'last_test_at', 'created_at'
      ]
    });

    // 获取每个用户的最近一次测试记录
    const userIds = rows.map(u => u.id);
    const latestTests = await TestRecord.findAll({
      where: {
        user_id: { [Op.in]: userIds },
        is_deleted: 0
      },
      include: [{
        model: Scale,
        as: 'scale',
        attributes: ['id', 'name']
      }],
      order: [['created_at', 'DESC']],
      attributes: ['id', 'user_id', 'scale_id', 'total_score', 'max_score', 'score_level', 'created_at']
    });

    // 为每个用户找到最近的测试记录
    const userLatestTestMap = {};
    for (const test of latestTests) {
      if (!userLatestTestMap[test.user_id]) {
        userLatestTestMap[test.user_id] = test;
      }
    }

    // 格式化返回数据
    const list = rows.map(user => {
      const latestTest = userLatestTestMap[user.id];
      return {
        userId: user.id,
        nickname: user.nickname || '未知用户',
        avatar: user.avatar_url || '',
        gender: user.gender,
        ageRange: user.age_range,
        employmentStatus: user.employment_status,
        riskLevel: user.risk_level || 'low',
        totalTests: user.total_tests,
        lastTestAt: user.last_test_at,
        // 最近测试信息
        scaleName: latestTest?.scale?.name || '未知量表',
        score: latestTest ? `${latestTest.total_score}/${latestTest.max_score || '?'}` : '-',
        scoreLevel: latestTest?.score_level || '',
        testTime: user.last_test_at ? formatTime(user.last_test_at) : '-'
      };
    });

    // 风险用户统计汇总
    const riskSummary = await User.findAll({
      where: {
        is_deleted: 0,
        total_tests: { [Op.gt]: 0 }
      },
      attributes: [
        'risk_level',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      group: ['risk_level'],
      raw: true
    });

    const highRisk = riskSummary.find(item => item.risk_level === 'high')?.count || 0;
    const mediumRisk = riskSummary.find(item => item.risk_level === 'medium')?.count || 0;
    const lowRisk = riskSummary.find(item => item.risk_level === 'low')?.count || 0;
    const normalRisk = riskSummary.find(item => !item.risk_level || item.risk_level === 'normal')?.count || 0;

    res.json({
      code: 200,
      message: 'success',
      data: {
        users: list,
        stats: [
          { level: 'high', count: parseInt(highRisk) },
          { level: 'medium', count: parseInt(mediumRisk) },
          { level: 'low', count: parseInt(lowRisk) },
          { level: 'normal', count: parseInt(normalRisk) }
        ],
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
    console.error('获取风险用户错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取风险用户失败',
      timestamp: Date.now()
    });
  }
}

// 格式化时间
function formatTime(date) {
  if (!date) return '-';
  const d = new Date(date);
  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');
  return `${month}-${day} ${hours}:${minutes}`;
}

module.exports = {
  getOverview,
  getTestStatistics,
  getRiskUsers
};
