const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * ScaleCategory模型 - 量表分类表
 * 严格按照MySQL数据库设计文档定义
 * 用于存储心理测试量表的分类信息
 */
const ScaleCategory = sequelize.define('scale_categories', {
  // ========== 主键 ==========
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
    comment: '分类ID'
  },
  
  // ========== 分类信息 ==========
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '分类名称: 抑郁测评, 焦虑测评, 压力测评等'
  },
  
  code: {
    type: DataTypes.STRING(50),
    allowNull: false,
    // unique: true,  // 注释掉，使用indexes中的定义
    comment: '分类编码(英文): depression, anxiety, stress'
  },
  
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '分类描述'
  },
  
  icon_url: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: '分类图标URL'
  },
  
  // ========== 显示控制 ==========
  sort_order: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '排序权重(越大越靠前)'
  },
  
  is_featured: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '是否推荐: 0-否, 1-是(首页展示)'
  },
  
  is_visible: {
    type: DataTypes.TINYINT,
    defaultValue: 1,
    comment: '是否可见: 0-隐藏, 1-显示'
  },
  
  // ========== 统计数据 ==========
  scale_count: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '该分类下的量表数量(冗余字段)'
  },
  
  test_count: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '该分类的总测试次数(冗余字段)'
  },
  
  // ========== 扩展字段 ==========
  scene_tags: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '适用场景标签(JSON数组): ["失业人群", "职场压力", "学业焦虑"]'
  },
  
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '元数据(JSON)'
  },
  
  // ========== 系统字段 ==========
  is_deleted: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '软删除标记: 0-未删除, 1-已删除'
  },
  
  deleted_at: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '删除时间'
  },
  
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    comment: '创建时间'
  },
  
  updated_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    comment: '更新时间'
  }
}, {
  tableName: 'scale_categories',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  paranoid: false,
  indexes: [
    {
      unique: true,
      fields: ['code'],
      name: 'idx_code'
    },
    {
      fields: ['sort_order'],
      name: 'idx_sort_order'
    },
    {
      fields: ['is_visible'],
      name: 'idx_is_visible'
    },
    {
      fields: ['is_featured'],
      name: 'idx_is_featured'
    }
  ]
});

/**
 * 类方法：获取所有可见分类（按排序权重排序）
 */
ScaleCategory.getVisibleCategories = async function() {
  return await this.findAll({
    where: {
      is_visible: 1,
      is_deleted: 0
    },
    order: [
      ['sort_order', 'DESC'],
      ['created_at', 'ASC']
    ]
  });
};

/**
 * 类方法：获取推荐分类
 */
ScaleCategory.getFeaturedCategories = async function() {
  return await this.findAll({
    where: {
      is_featured: 1,
      is_visible: 1,
      is_deleted: 0
    },
    order: [
      ['sort_order', 'DESC'],
      ['created_at', 'ASC']
    ]
  });
};

/**
 * 类方法：根据code查找分类
 */
ScaleCategory.findByCode = async function(code) {
  return await this.findOne({
    where: {
      code: code,
      is_deleted: 0
    }
  });
};

/**
 * 实例方法：增加量表数量
 */
ScaleCategory.prototype.incrementScaleCount = async function() {
  this.scale_count += 1;
  await this.save();
};

/**
 * 实例方法：减少量表数量
 */
ScaleCategory.prototype.decrementScaleCount = async function() {
  if (this.scale_count > 0) {
    this.scale_count -= 1;
    await this.save();
  }
};

/**
 * 实例方法：增加测试次数
 */
ScaleCategory.prototype.incrementTestCount = async function() {
  this.test_count += 1;
  await this.save();
};

module.exports = ScaleCategory;
