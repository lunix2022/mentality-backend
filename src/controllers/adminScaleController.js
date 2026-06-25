const { Scale, ScaleCategory, Question, sequelize } = require('../models');
const { Op } = require('sequelize');

/**
 * 管理员量表管理控制器
 * 处理量表管理相关的HTTP请求
 */

/**
 * 获取量表列表（管理端）
 * GET /api/admin/scales
 */
async function getScaleList(req, res) {
  try {
    const { 
      page = 1, 
      pageSize = 20, 
      categoryId, 
      status,
      keyword
    } = req.query;

    const pageNum = parseInt(page);
    const pageSizeNum = parseInt(pageSize);
    const offset = (pageNum - 1) * pageSizeNum;

    // 使用原生SQL查询避免Sequelize问题
    let sql = `SELECT * FROM scales WHERE is_deleted = 0`;
    const replacements = {};
    
    // 分类筛选（排除undefined字符串）
    if (categoryId && categoryId !== 'undefined' && categoryId !== 'null') {
      sql += ` AND category_id = :categoryId`;
      replacements.categoryId = parseInt(categoryId);
    }
    
    // 状态筛选（排除undefined字符串和all）
    if (status && status !== 'undefined' && status !== 'null' && status !== 'all') {
      sql += ` AND status = :status`;
      replacements.status = status;
    }

    // 关键词搜索
    if (keyword && keyword !== 'undefined' && keyword !== 'null' && keyword.trim() !== '') {
      sql += ` AND (name LIKE :keyword OR code LIKE :keyword OR description LIKE :keyword)`;
      replacements.keyword = `%${keyword}%`;
    }
    
    sql += ` ORDER BY created_at DESC LIMIT :limit OFFSET :offset`;
    replacements.limit = pageSizeNum;
    replacements.offset = offset;
    
    const rows = await sequelize.query(sql, {
      replacements,
      type: sequelize.QueryTypes.SELECT
    });
    
    // 查询总数（使用相同的筛选条件）
    let countSql = `SELECT COUNT(*) as total FROM scales WHERE is_deleted = 0`;
    const countReplacements = {};
    
    if (categoryId && categoryId !== 'undefined' && categoryId !== 'null') {
      countSql += ` AND category_id = :categoryId`;
      countReplacements.categoryId = parseInt(categoryId);
    }
    
    if (status && status !== 'undefined' && status !== 'null' && status !== 'all') {
      countSql += ` AND status = :status`;
      countReplacements.status = status;
    }

    if (keyword && keyword !== 'undefined' && keyword !== 'null' && keyword.trim() !== '') {
      countSql += ` AND (name LIKE :keyword OR code LIKE :keyword OR description LIKE :keyword)`;
      countReplacements.keyword = `%${keyword}%`;
    }
    
    const countResult = await sequelize.query(countSql, {
      replacements: countReplacements,
      type: sequelize.QueryTypes.SELECT
    });
    const count = countResult[0].total;

    // 格式化返回数据
    const list = rows.map(scale => ({
      id: scale.id,
      categoryId: scale.category_id,
      categoryName: '',  // 暂时不返回分类名称
      name: scale.name,
      code: scale.code,
      description: scale.description,
      scaleType: scale.scale_type,
      estimatedTime: scale.estimated_time,
      totalQuestions: scale.total_questions,
      status: scale.status,
      isOfficial: scale.is_official,
      useCount: scale.use_count || 0,
      totalTests: scale.total_tests || 0,  // 测试次数
      avgScore: scale.avg_score ? parseFloat(scale.avg_score) : 0,  // 平均分
      createdAt: scale.created_at,
      updatedAt: scale.updated_at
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
    console.error('获取量表列表错误:', error);
    console.error('错误详情:', error.message);
    console.error('SQL:', error.sql);
    res.status(500).json({
      code: 500,
      message: '获取量表列表失败',
      error: error.message,  // 临时添加错误信息方便调试
      timestamp: Date.now()
    });
  }
}

/**
 * 新增量表
 * POST /api/admin/scales
 */
async function createScale(req, res) {
  try {
    const {
      categoryId,
      name,
      description,
      scaleType,
      estimatedTime,
      scoringRules,
      interpretationTemplate
    } = req.body;

    // 验证必需字段
    if (!categoryId || !name) {
      return res.status(400).json({
        code: 400,
        message: 'categoryId、name为必需参数',
        timestamp: Date.now()
      });
    }

    // 验证分类是否存在
    const category = await ScaleCategory.findByPk(categoryId);
    if (!category) {
      return res.status(400).json({
        code: 400,
        message: '分类不存在',
        timestamp: Date.now()
      });
    }

    // 生成量表代码（使用分类code + 时间戳）
    const code = `${category.code}_${Date.now()}`.toLowerCase();

    // 创建量表
    const scale = await Scale.create({
      category_id: categoryId,
      name,
      code,
      description: description || '',
      scale_type: scaleType || category.code,
      estimated_time: estimatedTime || 10,
      total_questions: 0,
      scoring_rules: scoringRules || {},
      interpretation_template: interpretationTemplate || {},
      status: 1,
      is_official: 0,
      is_deleted: 0
    });

    res.status(201).json({
      code: 201,
      message: '量表创建成功',
      data: {
        id: scale.id,
        categoryId: scale.category_id,
        name: scale.name,
        code: scale.code
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('创建量表错误:', error);

    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({
        code: 400,
        message: '量表代码已存在',
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '创建量表失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 更新量表
 * PUT /api/admin/scales/:scaleId
 */
async function updateScale(req, res) {
  try {
    const scaleId = parseInt(req.params.scaleId);
    const {
      categoryId,
      name,
      description,
      scaleType,
      estimatedTime,
      scoringRules,
      interpretationTemplate,
      status
    } = req.body;

    // 验证参数
    if (isNaN(scaleId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的量表ID',
        timestamp: Date.now()
      });
    }

    // 查找量表
    const scale = await Scale.findOne({
      where: {
        id: scaleId,
        is_deleted: 0
      }
    });

    if (!scale) {
      return res.status(404).json({
        code: 404,
        message: '量表不存在',
        timestamp: Date.now()
      });
    }

    // 如果更新分类，验证分类是否存在
    if (categoryId && categoryId !== scale.category_id) {
      const category = await ScaleCategory.findByPk(categoryId);
      if (!category) {
        return res.status(400).json({
          code: 400,
          message: '分类不存在',
          timestamp: Date.now()
        });
      }
    }

    // 构建更新数据
    const updateData = {};
    if (categoryId !== undefined) updateData.category_id = categoryId;
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (scaleType !== undefined) updateData.scale_type = scaleType;
    if (estimatedTime !== undefined) updateData.estimated_time = estimatedTime;
    if (scoringRules !== undefined) updateData.scoring_rules = scoringRules;
    if (interpretationTemplate !== undefined) updateData.interpretation_template = interpretationTemplate;
    if (status !== undefined) updateData.status = status;

    // 更新量表
    await scale.update(updateData);

    res.json({
      code: 200,
      message: '量表更新成功',
      data: {
        id: scale.id,
        name: scale.name,
        updatedAt: scale.updated_at
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('更新量表错误:', error);
    res.status(500).json({
      code: 500,
      message: '更新量表失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 更新量表评分规则
 * PUT /api/admin/scales/:scaleId/scoring
 */
async function updateScaleScoring(req, res) {
  try {
    const scaleId = parseInt(req.params.scaleId);
    const { scoringRules, interpretationTemplate } = req.body;

    // 验证参数
    if (isNaN(scaleId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的量表ID',
        timestamp: Date.now()
      });
    }

    // 查找量表
    const scale = await Scale.findOne({
      where: {
        id: scaleId,
        is_deleted: 0
      }
    });

    if (!scale) {
      return res.status(404).json({
        code: 404,
        message: '量表不存在',
        timestamp: Date.now()
      });
    }

    // 构建更新数据
    const updateData = {};
    if (scoringRules !== undefined) updateData.scoring_rules = scoringRules;
    if (interpretationTemplate !== undefined) updateData.interpretation_template = interpretationTemplate;

    // 更新量表
    await scale.update(updateData);

    res.json({
      code: 200,
      message: '评分规则更新成功',
      data: {
        id: scale.id,
        scoringRules: scale.scoring_rules,
        interpretationTemplate: scale.interpretation_template
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('更新评分规则错误:', error);
    res.status(500).json({
      code: 500,
      message: '更新评分规则失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 更新量表状态
 * PUT /api/admin/scales/:scaleId/status
 */
async function updateScaleStatus(req, res) {
  try {
    const scaleId = parseInt(req.params.scaleId);
    const { status } = req.body;

    // 验证参数
    if (isNaN(scaleId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的量表ID',
        timestamp: Date.now()
      });
    }

    if (!status || !['published', 'draft', 'archived'].includes(status)) {
      return res.status(400).json({
        code: 400,
        message: 'status必须是published、draft或archived',
        timestamp: Date.now()
      });
    }

    // 查找量表
    const scale = await Scale.findOne({
      where: {
        id: scaleId,
        is_deleted: 0
      }
    });

    if (!scale) {
      return res.status(404).json({
        code: 404,
        message: '量表不存在',
        timestamp: Date.now()
      });
    }

    // 更新状态
    await scale.update({ status });

    res.json({
      code: 200,
      message: '状态更新成功',
      data: {
        id: scale.id,
        status: scale.status
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('更新量表状态错误:', error);
    res.status(500).json({
      code: 500,
      message: '更新状态失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 删除量表（软删除）
 * DELETE /api/admin/scales/:scaleId
 */
async function deleteScale(req, res) {
  try {
    const scaleId = parseInt(req.params.scaleId);

    // 验证参数
    if (isNaN(scaleId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的量表ID',
        timestamp: Date.now()
      });
    }

    // 查找量表
    const scale = await Scale.findOne({
      where: {
        id: scaleId,
        is_deleted: 0
      }
    });

    if (!scale) {
      return res.status(404).json({
        code: 404,
        message: '量表不存在',
        timestamp: Date.now()
      });
    }

    // 检查是否有关联的测试记录
    // 如果有，可能需要提示管理员或禁止删除
    // 这里先允许软删除

    // 软删除量表
    await scale.update({
      is_deleted: 1,
      deleted_at: new Date()
    });

    res.json({
      code: 200,
      message: '量表删除成功',
      data: {
        id: scale.id
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('删除量表错误:', error);
    res.status(500).json({
      code: 500,
      message: '删除量表失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取量表详情（管理端）
 * GET /api/admin/scales/:scaleId
 */
async function getScaleDetail(req, res) {
  try {
    const scaleId = parseInt(req.params.scaleId);

    if (isNaN(scaleId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的量表ID',
        timestamp: Date.now()
      });
    }

    const scale = await Scale.findOne({
      where: {
        id: scaleId,
        is_deleted: 0
      },
      include: [{
        model: ScaleCategory,
        as: 'category',
        attributes: ['id', 'name']
      }]
    });

    if (!scale) {
      return res.status(404).json({
        code: 404,
        message: '量表不存在',
        timestamp: Date.now()
      });
    }

    res.json({
      code: 200,
      message: 'success',
      data: {
        id: scale.id,
        categoryId: scale.category_id,
        categoryName: scale.category?.name || '',
        name: scale.name,
        code: scale.code,
        description: scale.description,
        scaleType: scale.scale_type,
        estimatedTime: scale.estimated_time,
        totalQuestions: scale.total_questions,
        scoringRules: scale.scoring_rules,
        interpretationTemplate: scale.interpretation_template,
        status: scale.status,
        isOfficial: scale.is_official,
        useCount: scale.use_count || 0,
        totalTests: scale.total_tests || 0,  // 总测试次数
        totalUsers: scale.total_users || 0,  // 测试人数
        avgScore: scale.avg_score ? parseFloat(scale.avg_score) : 0,  // 平均分数
        avgDuration: scale.avg_duration || 0,  // 平均用时（秒）
        createdAt: scale.created_at,
        updatedAt: scale.updated_at
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取量表详情错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取量表详情失败',
      timestamp: Date.now()
    });
  }
}

module.exports = {
  getScaleList,
  createScale,
  updateScale,
  updateScaleScoring,
  updateScaleStatus,
  deleteScale,
  getScaleDetail
};
