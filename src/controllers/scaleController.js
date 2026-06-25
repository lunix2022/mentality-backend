const scaleService = require('../services/scaleService');

/**
 * 量表控制器
 * 处理量表相关的HTTP请求
 */

/**
 * 获取量表分类列表
 * GET /api/scales/categories
 */
async function getCategories(req, res) {
  try {
    const { featured } = req.query;

    const options = {};
    if (featured === 'true' || featured === '1') {
      options.featured = true;
    }

    const categories = await scaleService.getCategories(options);

    res.json({
      code: 200,
      message: 'success',
      data: categories,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取量表分类错误:', error);

    res.status(500).json({
      code: 500,
      message: '获取分类列表失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取分类详情
 * GET /api/scales/categories/:id
 */
async function getCategoryById(req, res) {
  try {
    const categoryId = parseInt(req.params.id);

    if (isNaN(categoryId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的分类ID',
        timestamp: Date.now()
      });
    }

    const category = await scaleService.getCategoryById(categoryId);

    res.json({
      code: 200,
      message: 'success',
      data: category,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取分类详情错误:', error);

    if (error.message.includes('不存在')) {
      return res.status(404).json({
        code: 404,
        message: error.message,
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '获取分类详情失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取量表列表
 * GET /api/scales
 */
async function getScales(req, res) {
  try {
    const {
      page,
      pageSize,
      categoryId,
      scaleType,
      featured
    } = req.query;

    const options = {
      page: page ? parseInt(page) : 1,
      pageSize: pageSize ? parseInt(pageSize) : 20
    };

    if (categoryId) {
      options.categoryId = parseInt(categoryId);
    }

    if (scaleType) {
      options.scaleType = scaleType;
    }

    if (featured === 'true' || featured === '1') {
      options.isFeatured = true;
    }

    const result = await scaleService.getScales(options);

    res.json({
      code: 200,
      message: 'success',
      data: result,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取量表列表错误:', error);

    res.status(500).json({
      code: 500,
      message: '获取量表列表失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取量表详情
 * GET /api/scales/:scaleId
 */
async function getScaleById(req, res) {
  try {
    const scaleId = parseInt(req.params.scaleId);

    if (isNaN(scaleId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的量表ID',
        timestamp: Date.now()
      });
    }

    const scale = await scaleService.getScaleById(scaleId);

    res.json({
      code: 200,
      message: 'success',
      data: scale,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取量表详情错误:', error);

    if (error.message.includes('不存在')) {
      return res.status(404).json({
        code: 404,
        message: error.message,
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '获取量表详情失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取量表题目列表
 * GET /api/scales/:scaleId/questions
 */
async function getScaleQuestions(req, res) {
  try {
    const scaleId = parseInt(req.params.scaleId);

    if (isNaN(scaleId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的量表ID',
        timestamp: Date.now()
      });
    }

    const questions = await scaleService.getScaleQuestions(scaleId);

    res.json({
      code: 200,
      message: 'success',
      data: questions,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取量表题目错误:', error);

    if (error.message.includes('不存在')) {
      return res.status(404).json({
        code: 404,
        message: error.message,
        timestamp: Date.now()
      });
    }

    res.status(500).json({
      code: 500,
      message: '获取题目列表失败',
      timestamp: Date.now()
    });
  }
}

module.exports = {
  getCategories,
  getCategoryById,
  getScales,
  getScaleById,
  getScaleQuestions
};
