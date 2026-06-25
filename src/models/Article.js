const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * 文章模型
 */
const Article = sequelize.define('Article', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  title: {
    type: DataTypes.STRING(200),
    allowNull: false,
    comment: '文章标题'
  },
  summary: {
    type: DataTypes.STRING(500),
    comment: '文章摘要'
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false,
    comment: '文章内容'
  },
  cover_image: {
    type: DataTypes.STRING(500),
    comment: '封面图片URL'
  },
  author: {
    type: DataTypes.STRING(100),
    defaultValue: '心理小助手',
    comment: '作者'
  },
  category: {
    type: DataTypes.STRING(50),
    defaultValue: 'general',
    comment: '分类'
  },
  tags: {
    type: DataTypes.JSON,
    comment: '标签数组'
  },
  views: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '浏览量'
  },
  likes: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '点赞数'
  },
  status: {
    type: DataTypes.STRING(20),
    defaultValue: 'published',
    comment: '状态'
  },
  is_featured: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    comment: '是否推荐'
  },
  featured_order: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '推荐排序'
  },
  publish_time: {
    type: DataTypes.DATE,
    comment: '发布时间'
  },
  created_by: {
    type: DataTypes.INTEGER,
    comment: '创建人'
  },
  is_deleted: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    comment: '是否删除'
  },
  deleted_at: {
    type: DataTypes.DATE,
    comment: '删除时间'
  }
}, {
  tableName: 'articles',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['category'] },
    { fields: ['status'] },
    { fields: ['is_featured', 'featured_order'] },
    { fields: ['publish_time'] }
  ]
});

module.exports = Article;
