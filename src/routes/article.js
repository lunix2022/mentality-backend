/**
 * 文章路由（用户端）
 */
const express = require('express');
const router = express.Router();
const articleController = require('../controllers/articleController');
const { authenticateUser, optionalAuth } = require('../middlewares/auth');

// 公开接口
router.get('/', articleController.getArticles);                    // 获取文章列表
router.get('/featured', articleController.getFeaturedArticles);    // 获取推荐文章
router.get('/categories', articleController.getCategories);        // 获取分类列表

// 需要登录的接口（必须放在 /:id 之前）
router.get('/user/favorites', authenticateUser, articleController.getMyFavorites); // 我的收藏
router.post('/:id/view', authenticateUser, articleController.recordView);      // 记录浏览
router.post('/:id/like', authenticateUser, articleController.toggleLike);      // 点赞/取消
router.post('/:id/favorite', authenticateUser, articleController.toggleFavorite); // 收藏/取消

// 动态路由放最后
router.get('/:id', optionalAuth, articleController.getArticleDetail); // 获取文章详情（可选登录）

module.exports = router;
