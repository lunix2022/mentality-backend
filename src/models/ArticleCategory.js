const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * 文章分类配置模型
 */
const ArticleCategory = sequelize.define('ArticleCategory', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  code: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
    comment: '分类代码'
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '分类名称'
  },
  icon: {
    type: DataTypes.STRING(100),
    comment: '图标'
  },
  color: {
    type: DataTypes.STRING(20),
    defaultValue: '#2E7CF6',
    comment: '主题色'
  },
  description: {
    type: DataTypes.STRING(500),
    comment: '分类描述'
  },
  sort_order: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '排序'
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: '是否启用'
  }
}, {
  tableName: 'article_categories',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = ArticleCategory;
