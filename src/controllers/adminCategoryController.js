const { ScaleCategory } = require('../models');
const { queryCache } = require('../utils/queryOptimizer');

/**
 * 管理员分类管理控制器
 * 处理分类管理相关的HTTP请求
 */

/**
 * 获取分类列表
 * GET /api/admin/categories
 */
async function getCategoryList(req, res) {
  try {
    const { page = 1, pageSize = 20 } = req.query;

    const pageNum = parseInt(page);
    const pageSizeNum = parseInt(pageSize);
    const offset = (pageNum - 1) * pageSizeNum;

    // 查询分类列表
    const { count, rows } = await ScaleCategory.findAndCountAll({
      where: { is_deleted: 0 },
      limit: pageSizeNum,
      offset,
      order: [['sort_order', 'ASC'], ['id', 'ASC']],
      attributes: ['id', 'name', 'code', 'description', 'icon_url', 'sort_order', 'is_visible', 'created_at', 'updated_at']
    });

    // 格式化返回数据
    const list = rows.map(category => ({
      id: category.id,
      name: category.name,
      code: category.code,
      description: category.description,
      iconUrl: category.icon_url,
      sortOrder: category.sort_order,
      isVisible: category.is_visible,
      createdAt: category.created_at,
      updatedAt: category.updated_at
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
    console.error('获取分类列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取分类列表失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 获取分类详情
 * GET /api/admin/categories/:categoryId
 */
async function getCategoryDetail(req, res) {
  try {
    const categoryId = parseInt(req.params.categoryId);

    // 验证参数
    if (isNaN(categoryId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的分类ID',
        timestamp: Date.now()
      });
    }

    // 查找分类
    const category = await ScaleCategory.findOne({
      where: {
        id: categoryId,
        is_deleted: 0
      }
    });

    if (!category) {
      return res.status(404).json({
        code: 404,
        message: '分类不存在',
        timestamp: Date.now()
      });
    }

    res.json({
      code: 200,
      message: 'success',
      data: {
        id: category.id,
        name: category.name,
        code: category.code,
        description: category.description,
        iconUrl: category.icon_url,
        sortOrder: category.sort_order,
        isVisible: category.is_visible,
        isFeatured: category.is_featured,
        scaleCount: category.scale_count,
        testCount: category.test_count,
        createdAt: category.created_at,
        updatedAt: category.updated_at
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取分类详情错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取分类详情失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 新增分类
 * POST /api/admin/categories
 */
async function createCategory(req, res) {
  try {
    const { name, code, description, iconUrl, sortOrder } = req.body;

    // 验证必需字段
    if (!name) {
      return res.status(400).json({
        code: 400,
        message: 'name为必需参数',
        timestamp: Date.now()
      });
    }

    // 生成code（如果没有提供）
    const categoryCode = code || `cat_${Date.now()}`;

    // 检查是否存在同code的软删除记录
    const existingCategory = await ScaleCategory.findOne({
      where: {
        code: categoryCode
      }
    });

    let category;

    if (existingCategory) {
      if (existingCategory.is_deleted === 1) {
        // 如果是软删除的记录，恢复它
        await existingCategory.update({
          name,
          description: description || '',
          icon_url: iconUrl || '',
          sort_order: sortOrder || 0,
          is_visible: 1,
          is_deleted: 0,
          deleted_at: null
        });
        category = existingCategory;
        console.log(`恢复已删除的分类: ${categoryCode}`);
      } else {
        // 如果是正常记录，返回错误
        return res.status(400).json({
          code: 400,
          message: `分类编码 ${categoryCode} 已存在`,
          timestamp: Date.now()
        });
      }
    } else {
      // 创建新分类
      category = await ScaleCategory.create({
        name,
        code: categoryCode,
        description: description || '',
        icon_url: iconUrl || '',
        sort_order: sortOrder || 0,
        is_visible: 1,
        is_deleted: 0
      });
    }

    // 清除分类缓存
    queryCache.clear('categories');
    
    res.status(201).json({
      code: 201,
      message: '分类创建成功',
      data: {
        id: category.id,
        name: category.name,
        code: category.code,
        sortOrder: category.sort_order
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('创建分类错误:', error);
    console.error('错误详情:', {
      message: error.message,
      sql: error.sql,
      stack: error.stack
    });
    res.status(500).json({
      code: 500,
      message: '创建分类失败',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
      timestamp: Date.now()
    });
  }
}

/**
 * 更新分类
 * PUT /api/admin/categories/:categoryId
 */
async function updateCategory(req, res) {
  try {
    const categoryId = parseInt(req.params.categoryId);
    const { name, code, description, iconUrl, sortOrder, isVisible } = req.body;

    // 验证参数
    if (isNaN(categoryId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的分类ID',
        timestamp: Date.now()
      });
    }

    // 查找分类
    const category = await ScaleCategory.findOne({
      where: {
        id: categoryId,
        is_deleted: 0
      }
    });

    if (!category) {
      return res.status(404).json({
        code: 404,
        message: '分类不存在',
        timestamp: Date.now()
      });
    }

    // 如果要修改code，检查是否与其他分类冲突
    if (code !== undefined && code !== category.code) {
      const existingCategory = await ScaleCategory.findOne({
        where: {
          code: code,
          is_deleted: 0
        }
      });

      if (existingCategory && existingCategory.id !== categoryId) {
        return res.status(400).json({
          code: 400,
          message: `分类编码 ${code} 已被其他分类使用`,
          timestamp: Date.now()
        });
      }
    }

    // 构建更新数据
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (code !== undefined) updateData.code = code;
    if (description !== undefined) updateData.description = description;
    if (iconUrl !== undefined) updateData.icon_url = iconUrl;
    if (sortOrder !== undefined) updateData.sort_order = sortOrder;
    if (isVisible !== undefined) updateData.is_visible = isVisible;

    // 更新分类
    await category.update(updateData);

    // 清除分类缓存
    queryCache.clear('categories');

    res.json({
      code: 200,
      message: '分类更新成功',
      data: {
        id: category.id,
        name: category.name,
        updatedAt: category.updated_at
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('更新分类错误:', error);
    console.error('错误详情:', {
      message: error.message,
      sql: error.sql,
      stack: error.stack
    });
    res.status(500).json({
      code: 500,
      message: '更新分类失败',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
      timestamp: Date.now()
    });
  }
}

/**
 * 删除分类（软删除）
 * DELETE /api/admin/categories/:categoryId
 */
async function deleteCategory(req, res) {
  try {
    const categoryId = parseInt(req.params.categoryId);

    // 验证参数
    if (isNaN(categoryId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的分类ID',
        timestamp: Date.now()
      });
    }

    // 查找分类
    const category = await ScaleCategory.findOne({
      where: {
        id: categoryId,
        is_deleted: 0
      }
    });

    if (!category) {
      return res.status(404).json({
        code: 404,
        message: '分类不存在',
        timestamp: Date.now()
      });
    }

    // 软删除分类
    await category.update({
      is_deleted: 1,
      deleted_at: new Date()
    });

    // 清除分类缓存
    queryCache.clear('categories');

    res.json({
      code: 200,
      message: '分类删除成功',
      data: {
        id: category.id
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('删除分类错误:', error);
    res.status(500).json({
      code: 500,
      message: '删除分类失败',
      timestamp: Date.now()
    });
  }
}

module.exports = {
  getCategoryList,
  getCategoryDetail,
  createCategory,
  updateCategory,
  deleteCategory
};
