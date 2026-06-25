const { ScaleCategory, Scale, Question } = require('../models');
const { Op, literal } = require('sequelize');
const sequelize = require('../config/database');
const { queryCache, optimizePagination } = require('../utils/queryOptimizer');

/**
 * 量表服务
 * 处理量表分类和量表相关业务逻辑
 */

/**
 * 获取量表分类列表
 * @param {Object} options - 查询选项
 * @returns {Promise<Array>} 分类列表
 */
async function getCategories(options = {}) {
  try {
    // 尝试从缓存获取
    const cacheKey = queryCache.generateKey('categories', options);
    const cached = queryCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const where = {
      is_deleted: 0,
      is_visible: 1
    };

    // 如果只查询推荐分类
    if (options.featured) {
      where.is_featured = 1;
    }

    const categories = await ScaleCategory.findAll({
      where,
      order: [
        ['sort_order', 'DESC'],
        ['id', 'ASC']
      ],
      attributes: [
        'id',
        'name',
        'code',
        'description',
        'icon_url',
        'sort_order',
        'is_featured',
        'test_count',
        // 实时统计量表数量
        [
          literal(`(
            SELECT COUNT(*) 
            FROM scales 
            WHERE scales.category_id = scale_categories.id 
              AND scales.is_deleted = 0 
              AND scales.status = 1
          )`),
          'scale_count'
        ]
      ]
    });

    // 转换为驼峰命名格式
    const result = categories.map(category => ({
      id: category.id,
      name: category.name,
      code: category.code,
      description: category.description,
      iconUrl: category.icon_url,
      sortOrder: category.sort_order,
      isFeatured: category.is_featured === 1,
      scaleCount: parseInt(category.get('scale_count')) || 0,
      testCount: category.test_count || 0
    }));

    // 缓存结果（1分钟，缩短缓存时间确保数据及时更新）
    queryCache.set(cacheKey, result, 60000);

    return result;
  } catch (error) {
    console.error('获取量表分类失败:', error);
    throw error;
  }
}

/**
 * 获取分类详情
 * @param {number} categoryId - 分类ID
 * @returns {Promise<Object>} 分类详情
 */
async function getCategoryById(categoryId) {
  try {
    const category = await ScaleCategory.findOne({
      where: {
        id: categoryId,
        is_deleted: 0,
        is_visible: 1
      },
      attributes: [
        'id',
        'name',
        'code',
        'description',
        'icon_url',
        'sort_order',
        'is_featured',
        'test_count',
        // 实时统计量表数量
        [
          literal(`(
            SELECT COUNT(*) 
            FROM scales 
            WHERE scales.category_id = scale_categories.id 
              AND scales.is_deleted = 0 
              AND scales.status = 1
          )`),
          'scale_count'
        ]
      ]
    });

    if (!category) {
      throw new Error('分类不存在');
    }

    // 转换为驼峰命名格式
    return {
      id: category.id,
      name: category.name,
      code: category.code,
      description: category.description,
      iconUrl: category.icon_url,
      sortOrder: category.sort_order,
      isFeatured: category.is_featured === 1,
      scaleCount: parseInt(category.get('scale_count')) || 0,
      testCount: category.test_count || 0
    };
  } catch (error) {
    console.error('获取分类详情失败:', error);
    throw error;
  }
}

/**
 * 根据code获取分类
 * @param {string} code - 分类编码
 * @returns {Promise<Object>} 分类详情
 */
async function getCategoryByCode(code) {
  try {
    const category = await ScaleCategory.findOne({
      where: {
        code,
        is_deleted: 0,
        is_visible: 1
      },
      attributes: [
        'id',
        'name',
        'code',
        'description',
        'icon_url',
        'sort_order',
        'is_featured',
        'test_count',
        // 实时统计量表数量
        [
          literal(`(
            SELECT COUNT(*) 
            FROM scales 
            WHERE scales.category_id = scale_categories.id 
              AND scales.is_deleted = 0 
              AND scales.status = 1
          )`),
          'scale_count'
        ]
      ]
    });

    if (!category) {
      throw new Error('分类不存在');
    }

    return {
      id: category.id,
      name: category.name,
      code: category.code,
      description: category.description,
      iconUrl: category.icon_url,
      sortOrder: category.sort_order,
      isFeatured: category.is_featured === 1,
      scaleCount: parseInt(category.get('scale_count')) || 0,
      testCount: category.test_count || 0
    };
  } catch (error) {
    console.error('获取分类失败:', error);
    throw error;
  }
}

/**
 * 获取量表列表
 * @param {Object} options - 查询选项
 * @returns {Promise<Object>} 量表列表和分页信息
 */
async function getScales(options = {}) {
  try {
    const {
      page = 1,
      pageSize = 20,
      categoryId,
      scaleType,
      isFeatured,
      isActive = true
    } = options;

    // 优化分页参数
    const pagination = optimizePagination(page, pageSize, 50);

    const where = {
      is_deleted: 0
    };

    // 筛选条件
    if (isActive) {
      where.is_active = 1;
      where.status = 'published';  // status 字段存储的是字符串，'published' 表示已发布
    }

    if (categoryId) {
      where.category_id = categoryId;
    }

    if (scaleType) {
      where.scale_type = scaleType;
    }

    if (isFeatured !== undefined) {
      where.is_featured = isFeatured ? 1 : 0;
    }

    // 查询数据
    const { count, rows } = await Scale.findAndCountAll({
      where,
      offset: pagination.offset,
      limit: pagination.limit,
      order: [
        ['is_featured', 'DESC'],
        ['total_tests', 'DESC'],
        ['id', 'DESC']
      ],
      attributes: [
        'id',
        'category_id',
        'name',
        'code',
        'description',
        'scale_type',
        'version',
        'estimated_time',
        'total_questions',
        'difficulty_level',
        'cover_image',
        'tags',
        'is_featured',
        'total_tests',
        'total_users',
        'avg_score',
        'created_at'
      ]
    });

    // 转换为驼峰命名
    const list = rows.map(scale => ({
      id: scale.id,
      categoryId: scale.category_id,
      name: scale.name,
      code: scale.code,
      description: scale.description,
      scaleType: scale.scale_type,
      version: scale.version,
      estimatedTime: scale.estimated_time,
      totalQuestions: scale.total_questions,
      difficultyLevel: scale.difficulty_level,
      coverImage: scale.cover_image,
      tags: scale.tags,
      isFeatured: scale.is_featured === 1,
      totalTests: scale.total_tests || 0,
      totalUsers: scale.total_users || 0,
      avgScore: scale.avg_score ? parseFloat(scale.avg_score) : 0,
      createdAt: scale.created_at
    }));

    // 计算分页信息
    const totalPages = Math.ceil(count / pagination.pageSize);

    return {
      list,
      pagination: {
        page: pagination.page,
        pageSize: pagination.pageSize,
        total: count,
        totalPages
      }
    };
  } catch (error) {
    console.error('获取量表列表失败:', error);
    throw error;
  }
}

/**
 * 获取量表详情
 * @param {number} scaleId - 量表ID
 * @returns {Promise<Object>} 量表详情
 */
async function getScaleById(scaleId) {
  try {
    // 先查询量表基本信息
    const scale = await Scale.findOne({
      where: {
        id: scaleId,
        is_deleted: 0
      }
    });

    if (!scale) {
      throw new Error('量表不存在');
    }

    // 再查询题目列表
    const questionList = await Question.findAll({
      where: {
        scale_id: scaleId,
        is_deleted: 0
      },
      attributes: [
        'id', 'question_number', 'question_text', 'question_type',
        'dimension', 'options', 'is_required', 'validation_rules'
      ],
      order: [['question_number', 'ASC']]
    });

    // 格式化题目数据
    const questions = questionList.map(q => ({
      id: q.id,
      questionNumber: q.question_number,
      questionText: q.question_text,
      questionType: q.question_type,
      dimension: q.dimension,
      options: q.options,
      isRequired: q.is_required === 1,
      validationRules: q.validation_rules
    }));

    // 转换为驼峰命名
    return {
      id: scale.id,
      categoryId: scale.category_id,
      name: scale.name,
      code: scale.code,
      description: scale.description,
      fullDescription: scale.full_description,
      scaleType: scale.scale_type,
      version: scale.version,
      source: scale.source,
      estimatedTime: scale.estimated_time,
      totalQuestions: scale.total_questions,
      difficultyLevel: scale.difficulty_level,
      scoringRules: scale.scoring_rules,
      interpretationTemplate: scale.interpretation_template,
      coverImage: scale.cover_image,
      iconUrl: scale.icon_url,
      tags: scale.tags,
      isActive: scale.is_active === 1,
      isFeatured: scale.is_featured === 1,
      isPublic: scale.is_public === 1,
      status: scale.status,
      totalTests: scale.total_tests || 0,
      totalUsers: scale.total_users || 0,
      avgScore: scale.avg_score ? parseFloat(scale.avg_score) : 0,
      avgDuration: scale.avg_duration || 0,
      createdAt: scale.created_at,
      publishedAt: scale.published_at,
      questions  // 添加题目数据
    };
  } catch (error) {
    console.error('获取量表详情失败:', error);
    throw error;
  }
}

/**
 * 获取量表题目列表
 * @param {number} scaleId - 量表ID
 * @returns {Promise<Array>} 题目列表
 */
async function getScaleQuestions(scaleId) {
  try {
    // 先验证量表是否存在
    const scale = await Scale.findOne({
      where: {
        id: scaleId,
        is_deleted: 0
      }
    });

    if (!scale) {
      throw new Error('量表不存在');
    }

    // 获取题目列表
    const questions = await Question.findAll({
      where: {
        scale_id: scaleId,
        is_deleted: 0
      },
      order: [
        ['question_number', 'ASC']
      ],
      attributes: [
        'id',
        'scale_id',
        'question_number',
        'question_type',
        'question_text',
        'question_description',
        'options',
        'is_required',
        'show_condition',
        'dimension',
        'reverse_score',
        'is_key_question'
      ]
    });

    // 转换为驼峰命名
    const list = questions.map(q => ({
      id: q.id,
      scaleId: q.scale_id,
      questionNumber: q.question_number,
      questionType: q.question_type,
      questionText: q.question_text,
      questionDescription: q.question_description,
      options: q.options,
      isRequired: q.is_required === 1,
      showCondition: q.show_condition,
      dimension: q.dimension,
      reverseScore: q.reverse_score === 1,
      isKeyQuestion: q.is_key_question === 1
    }));

    return list;
  } catch (error) {
    console.error('获取量表题目失败:', error);
    throw error;
  }
}

module.exports = {
  getCategories,
  getCategoryById,
  getCategoryByCode,
  getScales,
  getScaleById,
  getScaleQuestions
};
