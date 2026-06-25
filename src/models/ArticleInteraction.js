const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * 文章互动模型
 */
const ArticleInteraction = sequelize.define('ArticleInteraction', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '用户ID'
  },
  article_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '文章ID'
  },
  is_liked: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    comment: '是否点赞'
  },
  is_favorited: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    comment: '是否收藏'
  },
  read_progress: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '阅读进度（百分比）'
  },
  read_time: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '阅读时长（秒）'
  },
  last_read_at: {
    type: DataTypes.DATE,
    comment: '最后阅读时间'
  }
}, {
  tableName: 'article_interactions',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['user_id'] },
    { fields: ['article_id'] },
    { unique: true, fields: ['user_id', 'article_id'] }
  ]
});

module.exports = ArticleInteraction;
