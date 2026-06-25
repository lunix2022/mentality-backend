const { User, TestRecord, Scale } = require('../models');
const { Op } = require('sequelize');

/**
 * 用户服务
 * 处理用户信息相关业务逻辑
 */

/**
 * 获取用户信息
 * @param {number} userId - 用户ID
 * @returns {Promise<Object>} 用户信息
 */
async function getUserProfile(userId) {
  try {
    const user = await User.findOne({
      where: {
        id: userId,
        is_deleted: 0
      }
    });

    if (!user) {
      throw new Error('用户不存在');
    }

    if (user.status === 0) {
      throw new Error('用户账号已被禁用');
    }

    // 返回安全的用户信息（不包含敏感数据）
    return user.toSafeObject();
  } catch (error) {
    console.error('获取用户信息失败:', error);
    throw error;
  }
}

/**
 * 更新用户信息
 * @param {number} userId - 用户ID
 * @param {Object} updateData - 要更新的数据
 * @returns {Promise<Object>} 更新后的用户信息
 */
async function updateUserProfile(userId, updateData) {
  try {
    const user = await User.findOne({
      where: {
        id: userId,
        is_deleted: 0
      }
    });

    if (!user) {
      throw new Error('用户不存在');
    }

    if (user.status === 0) {
      throw new Error('用户账号已被禁用');
    }

    // 允许更新的字段白名单
    const allowedFields = [
      'nickname',
      'avatar_url',
      'gender',
      'phone',          // 新增phone字段
      'bio',            // 新增bio字段
      'age_range',
      'employment_status',
      'user_tags',
      'data_usage_consent'
    ];

    // 过滤出允许更新的字段
    const filteredData = {};
    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        filteredData[field] = updateData[field];
      }
    }

    // 兼容驼峰命名：avatarUrl -> avatar_url
    if (updateData.avatarUrl !== undefined && !filteredData.avatar_url) {
      filteredData.avatar_url = updateData.avatarUrl;
    }

    // 如果没有可更新的字段
    if (Object.keys(filteredData).length === 0) {
      throw new Error('没有可更新的字段');
    }

    // 更新用户信息
    await user.update(filteredData);

    console.log(`用户信息已更新: userId=${userId}, fields=${Object.keys(filteredData).join(',')}`);

    // 返回更新后的用户信息
    return user.toSafeObject();
  } catch (error) {
    console.error('更新用户信息失败:', error);
    throw error;
  }
}

/**
 * 获取用户统计信息
 * @param {number} userId - 用户ID
 * @returns {Promise<Object>} 用户统计信息
 */
async function getUserStats(userId) {
  try {
    const user = await User.findOne({
      where: {
        id: userId,
        is_deleted: 0
      }
    });

    if (!user) {
      throw new Error('用户不存在');
    }

    return {
      totalTests: user.total_tests || 0,
      lastTestAt: user.last_test_at,
      testCountMonth: user.test_count_month || 0,
      riskLevel: user.risk_level || 'low'
    };
  } catch (error) {
    console.error('获取用户统计信息失败:', error);
    throw error;
  }
}

/**
 * 更新用户隐私协议状态
 * @param {number} userId - 用户ID
 * @param {Object} consentData - 隐私协议数据
 * @returns {Promise<boolean>} 是否成功
 */
async function updatePrivacyConsent(userId, consentData) {
  try {
    const user = await User.findOne({
      where: {
        id: userId,
        is_deleted: 0
      }
    });

    if (!user) {
      throw new Error('用户不存在');
    }

    const updateData = {};

    if (consentData.privacyAgreement !== undefined) {
      updateData.privacy_agreement = consentData.privacyAgreement ? 1 : 0;
      if (consentData.privacyAgreement) {
        updateData.privacy_agreement_at = new Date();
      }
    }

    if (consentData.dataUsageConsent !== undefined) {
      updateData.data_usage_consent = consentData.dataUsageConsent ? 1 : 0;
    }

    await user.update(updateData);

    console.log(`用户隐私协议已更新: userId=${userId}`);

    return true;
  } catch (error) {
    console.error('更新隐私协议失败:', error);
    throw error;
  }
}

/**
 * 获取用户测试记录列表
 * @param {number} userId - 用户ID
 * @param {Object} options - 查询选项
 * @returns {Promise<Object>} 测试记录列表和分页信息
 */
async function getTestRecords(userId, options = {}) {
  try {
    const {
      page = 1,
      pageSize = 20,
      scaleType,
      startDate,
      endDate
    } = options;

    const where = {
      user_id: userId,
      is_deleted: 0
    };

    // 量表类型或分类筛选
    if (scaleType) {
      // 先检查是否是分类code（depression, anxiety, stress等）
      const ScaleCategory = require('../models/ScaleCategory');
      const category = await ScaleCategory.findOne({
        where: { 
          code: scaleType,
          is_deleted: 0
        },
        attributes: ['id']
      });

      let scaleIds = [];
      if (category) {
        // 按分类筛选
        const scales = await Scale.findAll({
          where: { 
            category_id: category.id,
            is_deleted: 0
          },
          attributes: ['id']
        });
        scaleIds = scales.map(s => s.id);
      } else {
        // 按量表类型筛选（兼容旧逻辑）
        const scales = await Scale.findAll({
          where: { 
            scale_type: scaleType,
            is_deleted: 0
          },
          attributes: ['id']
        });
        scaleIds = scales.map(s => s.id);
      }

      if (scaleIds.length > 0) {
        where.scale_id = { [Op.in]: scaleIds };
      } else {
        // 如果没有匹配的量表，返回空列表
        return {
          list: [],
          pagination: {
            page,
            pageSize,
            total: 0,
            totalPages: 0
          }
        };
      }
    }

    // 日期范围筛选
    if (startDate || endDate) {
      where.created_at = {};
      if (startDate) {
        where.created_at[Op.gte] = new Date(startDate);
      }
      if (endDate) {
        // 结束日期包含当天全天
        const endDateTime = new Date(endDate);
        endDateTime.setHours(23, 59, 59, 999);
        where.created_at[Op.lte] = endDateTime;
      }
    }

    // 计算分页
    const offset = (page - 1) * pageSize;
    const limit = pageSize;

    // 查询数据
    const { count, rows } = await TestRecord.findAndCountAll({
      where,
      offset,
      limit,
      order: [['created_at', 'DESC']],
      include: [{
        model: Scale,
        as: 'scale',
        required: false,  // 左连接，即使没有关联的Scale也返回TestRecord
        attributes: ['id', 'name', 'code', 'scale_type', 'cover_image']
      }],
      attributes: [
        'id',
        'user_id',
        'scale_id',
        'total_score',
        'score_percentage',
        'score_level',
        'dimension_scores',
        'duration',
        'completion_rate',
        'is_completed',
        'created_at'
      ]
    });

    // 转换为驼峰命名
    const list = rows.map(record => {
      // 计算满分：如果有scorePercentage，则通过百分比反推
      let maxScore = 16;  // 默认满分
      if (record.score_percentage && record.total_score) {
        const percentage = parseFloat(record.score_percentage);
        if (percentage > 0) {
          maxScore = Math.round((record.total_score / percentage) * 100);
        }
      }
      
      const recordData = {
        id: record.id,
        userId: record.user_id,
        scaleId: record.scale_id,
        totalScore: record.total_score,
        maxScore: maxScore,
        scorePercentage: record.score_percentage ? parseFloat(record.score_percentage) : 0,
        resultLevel: record.score_level,  // 使用score_level
        testDuration: record.duration || 0,  // 使用duration
        completionRate: record.completion_rate ? parseFloat(record.completion_rate) : 0,
        isCompleted: record.is_completed === 1,
        createdAt: record.created_at
      };

      // 添加量表信息
      if (record.scale) {
        recordData.scale = {
          id: record.scale.id,
          name: record.scale.name,
          code: record.scale.code,
          scaleType: record.scale.scale_type,
          coverImage: record.scale.cover_image
        };
      }

      return recordData;
    });

    // 计算分页信息
    const totalPages = Math.ceil(count / pageSize);

    return {
      list,
      pagination: {
        page,
        pageSize,
        total: count,
        totalPages
      }
    };
  } catch (error) {
    console.error('获取测试记录失败:', error);
    throw error;
  }
}

/**
 * 删除测试记录（软删除）
 * @param {number} userId - 用户ID
 * @param {number} recordId - 记录ID
 * @returns {Promise<void>}
 */
async function deleteTestRecord(userId, recordId) {
  try {
    // 查找测试记录
    const record = await TestRecord.findOne({
      where: {
        id: recordId,
        user_id: userId,
        is_deleted: 0
      }
    });

    if (!record) {
      throw new Error('测试记录不存在或无权删除');
    }

    // 软删除
    await record.update({
      is_deleted: 1,
      deleted_at: new Date()
    });

    console.log(`测试记录 ${recordId} 已被用户 ${userId} 删除`);
  } catch (error) {
    console.error('删除测试记录失败:', error);
    throw error;
  }
}

module.exports = {
  getUserProfile,
  updateUserProfile,
  getUserStats,
  updatePrivacyConsent,
  getTestRecords,
  deleteTestRecord
};
