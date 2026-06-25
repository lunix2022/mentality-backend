/**
 * 文章控制器（用户端）
 */
const Article = require('../models/Article');
const ArticleCategory = require('../models/ArticleCategory');
const ArticleInteraction = require('../models/ArticleInteraction');
const { Op } = require('sequelize');

/**
 * 获取文章列表
 */
async function getArticles(req, res) {
  try {
    const {
      page = 1,
      pageSize = 10,
      category,
      keyword,
      sort = 'publish_time'
    } = req.query;

    const where = {
      status: 'published',
      is_deleted: 0
    };

    // 分类筛选
    if (category) {
      where.category = category;
    }

    // 关键词搜索
    if (keyword) {
      where[Op.or] = [
        { title: { [Op.like]: `%${keyword}%` } },
        { summary: { [Op.like]: `%${keyword}%` } }
      ];
    }

    // 排序
    const orderMap = {
      'publish_time': [['publish_time', 'DESC']],
      'views': [['views', 'DESC']],
      'likes': [['likes', 'DESC']]
    };
    const order = orderMap[sort] || orderMap['publish_time'];

    const offset = (page - 1) * pageSize;
    const limit = parseInt(pageSize);

    const { count, rows } = await Article.findAndCountAll({
      where,
      order,
      offset,
      limit,
      attributes: [
        'id', 'title', 'summary', 'cover_image', 'author',
        'category', 'tags', 'views', 'likes', 'publish_time'
      ]
    });

    res.json({
      code: 200,
      data: {
        list: rows,
        pagination: {
          page: parseInt(page),
          pageSize: limit,
          total: count,
          totalPages: Math.ceil(count / limit)
        }
      }
    });
  } catch (error) {
    console.error('获取文章列表失败:', error);
    res.status(500).json({
      code: 500,
      message: '获取文章列表失败'
    });
  }
}

/**
 * 获取推荐文章（首页）
 */
async function getFeaturedArticles(req, res) {
  try {
    const { limit = 5 } = req.query;

    const articles = await Article.findAll({
      where: {
        status: 'published',
        is_featured: 1,
        is_deleted: 0
      },
      order: [['featured_order', 'ASC'], ['publish_time', 'DESC']],
      limit: parseInt(limit),
      attributes: [
        'id', 'title', 'summary', 'cover_image', 'author',
        'category', 'tags', 'views', 'likes', 'publish_time'
      ]
    });

    res.json({
      code: 200,
      data: articles
    });
  } catch (error) {
    console.error('获取推荐文章失败:', error);
    res.status(500).json({
      code: 500,
      message: '获取推荐文章失败'
    });
  }
}

/**
 * 获取文章详情
 */
async function getArticleDetail(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user?.id; // 如果用户已登录

    const article = await Article.findOne({
      where: {
        id,
        status: 'published',
        is_deleted: 0
      }
    });

    if (!article) {
      return res.status(404).json({
        code: 404,
        message: '文章不存在'
      });
    }

    // 增加浏览量
    await article.increment('views');

    // 获取用户互动信息
    let interaction = null;
    if (userId) {
      interaction = await ArticleInteraction.findOne({
        where: { user_id: userId, article_id: id }
      });
    }

    res.json({
      code: 200,
      data: {
        ...article.toJSON(),
        interaction: interaction ? {
          isLiked: interaction.is_liked,
          isFavorited: interaction.is_favorited,
          readProgress: interaction.read_progress
        } : null
      }
    });
  } catch (error) {
    console.error('获取文章详情失败:', error);
    res.status(500).json({
      code: 500,
      message: '获取文章详情失败'
    });
  }
}

/**
 * 记录浏览（可选，用于详细统计）
 */
async function recordView(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.json({ code: 200, message: '未登录，不记录' });
    }

    // 创建或更新互动记录
    const [interaction, created] = await ArticleInteraction.findOrCreate({
      where: { user_id: userId, article_id: id },
      defaults: { last_read_at: new Date() }
    });

    if (!created) {
      await interaction.update({ last_read_at: new Date() });
    }

    res.json({ code: 200, message: '记录成功' });
  } catch (error) {
    console.error('记录浏览失败:', error);
    res.status(500).json({
      code: 500,
      message: '记录失败'
    });
  }
}

/**
 * 点赞/取消点赞
 */
async function toggleLike(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const article = await Article.findByPk(id);
    if (!article) {
      return res.status(404).json({
        code: 404,
        message: '文章不存在'
      });
    }

    const [interaction, created] = await ArticleInteraction.findOrCreate({
      where: { user_id: userId, article_id: id },
      defaults: { is_liked: true }
    });

    if (!created) {
      // 切换点赞状态
      const newLikeStatus = !interaction.is_liked;
      await interaction.update({ is_liked: newLikeStatus });
      
      // 更新文章点赞数
      if (newLikeStatus) {
        await article.increment('likes');
      } else {
        await article.decrement('likes');
      }
      
      // 重新加载文章以获取最新的点赞数
      await article.reload();

      res.json({
        code: 200,
        data: { 
          isLiked: newLikeStatus,
          likes: article.likes
        },
        message: newLikeStatus ? '点赞成功' : '取消点赞'
      });
    } else {
      await article.increment('likes');
      await article.reload();
      
      res.json({
        code: 200,
        data: { 
          isLiked: true,
          likes: article.likes
        },
        message: '点赞成功'
      });
    }
  } catch (error) {
    console.error('点赞操作失败:', error);
    res.status(500).json({
      code: 500,
      message: '操作失败'
    });
  }
}

/**
 * 收藏/取消收藏
 */
async function toggleFavorite(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const article = await Article.findByPk(id);
    if (!article) {
      return res.status(404).json({
        code: 404,
        message: '文章不存在'
      });
    }

    const [interaction, created] = await ArticleInteraction.findOrCreate({
      where: { user_id: userId, article_id: id },
      defaults: { is_favorited: true }
    });

    if (!created) {
      const newFavoriteStatus = !interaction.is_favorited;
      await interaction.update({ is_favorited: newFavoriteStatus });
      
      res.json({
        code: 200,
        data: { isFavorited: newFavoriteStatus },
        message: newFavoriteStatus ? '收藏成功' : '取消收藏'
      });
    } else {
      res.json({
        code: 200,
        data: { isFavorited: true },
        message: '收藏成功'
      });
    }
  } catch (error) {
    console.error('收藏操作失败:', error);
    res.status(500).json({
      code: 500,
      message: '操作失败'
    });
  }
}

/**
 * 获取分类列表
 */
async function getCategories(req, res) {
  try {
    const categories = await ArticleCategory.findAll({
      where: { is_active: true },
      order: [['sort_order', 'ASC']],
      attributes: ['code', 'name', 'icon', 'color', 'description']
    });

    res.json({
      code: 200,
      data: categories
    });
  } catch (error) {
    console.error('获取分类列表失败:', error);
    res.status(500).json({
      code: 500,
      message: '获取分类列表失败'
    });
  }
}

/**
 * 获取我的收藏
 */
async function getMyFavorites(req, res) {
  try {
    const userId = req.user.id;
    const { page = 1, pageSize = 10 } = req.query;

    const offset = (page - 1) * pageSize;
    const limit = parseInt(pageSize);

    // 获取收藏的文章ID列表
    const interactions = await ArticleInteraction.findAll({
      where: {
        user_id: userId,
        is_favorited: true
      },
      attributes: ['article_id'],
      order: [['updated_at', 'DESC']],
      offset,
      limit
    });

    const articleIds = interactions.map(i => i.article_id);
    
    // 获取文章详情
    const articles = await Article.findAll({
      where: {
        id: articleIds,
        status: 'published',
        is_deleted: 0
      },
      attributes: [
        'id', 'title', 'summary', 'cover_image', 'author',
        'category', 'tags', 'views', 'likes', 'publish_time'
      ]
    });

    // 获取总数
    const total = await ArticleInteraction.count({
      where: {
        user_id: userId,
        is_favorited: true
      }
    });

    res.json({
      code: 200,
      data: {
        list: articles,
        pagination: {
          page: parseInt(page),
          pageSize: limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('获取收藏列表失败:', error);
    res.status(500).json({
      code: 500,
      message: '获取收藏列表失败'
    });
  }
}

module.exports = {
  getArticles,
  getFeaturedArticles,
  getArticleDetail,
  recordView,
  toggleLike,
  toggleFavorite,
  getCategories,
  getMyFavorites
};
