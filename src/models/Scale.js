const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * Scale模型 - 量表表
 * 严格按照MySQL数据库设计文档定义
 * 核心业务表，评分规则和解读模板使用JSON存储，支持任意复杂度的扩展
 */
const Scale = sequelize.define('scales', {
  // ========== 主键 ==========
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
    comment: '量表ID'
  },
  
  // ========== 关联信息 ==========
  category_id: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: false,
    comment: '分类ID'
  },
  
  // ========== 基本信息 ==========
  name: {
    type: DataTypes.STRING(200),
    allowNull: false,
    comment: '量表名称'
  },
  
  code: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: '量表编码（英文唯一标识）'
  },
  
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '量表简介（用于列表展示）'
  },
  
  full_description: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '量表详细说明（用于详情页展示）'
  },
  
  // ========== 量表属性 ==========
  scale_type: {
    type: DataTypes.STRING(50),
    allowNull: false,
    comment: '量表类型: depression-抑郁, anxiety-焦虑, stress-压力, career-职业规划, economic-经济压力'
  },
  
  version: {
    type: DataTypes.STRING(20),
    defaultValue: '1.0',
    comment: '量表版本号'
  },
  
  source: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: '量表来源: 如"SDS自评量表改编"、"自主研发"、"专业量表"'
  },
  
  // ========== 测评配置 ==========
  estimated_time: {
    type: DataTypes.INTEGER,
    defaultValue: 10,
    comment: '预计用时（分钟）'
  },
  
  total_questions: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '题目总数（冗余字段，便于查询）'
  },
  
  difficulty_level: {
    type: DataTypes.STRING(20),
    defaultValue: 'medium',
    comment: '难度: easy-简单, medium-中等, hard-困难'
  },
  
  // ========== 核心扩展字段：评分规则（JSON） ==========
  scoring_rules: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '评分规则（JSON对象）- 支持任意复杂的评分逻辑'
  },
  
  // ========== 核心扩展字段：解读模板（JSON） ==========
  interpretation_template: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '解读模板（JSON对象）- 用于生成测试报告'
  },
  
  // ========== 显示配置 ==========
  cover_image: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: '封面图片URL'
  },
  
  icon_url: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: '图标URL'
  },
  
  tags: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '标签（JSON数组）: ["热门", "专业", "失业场景", "AI分析"]，支持动态标签'
  },
  
  // ========== 状态管理 ==========
  is_active: {
    type: DataTypes.TINYINT,
    defaultValue: 1,
    comment: '是否启用: 0-禁用, 1-启用'
  },
  
  is_featured: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '是否推荐（首页展示）: 0-否, 1-是'
  },
  
  is_public: {
    type: DataTypes.TINYINT,
    defaultValue: 1,
    comment: '是否公开: 0-私有（仅管理员可见）, 1-公开'
  },
  
  status: {
    type: DataTypes.STRING(20),
    defaultValue: 'published',
    comment: '状态: draft-草稿, published-已发布, archived-已归档'
  },
  
  // ========== 统计数据（冗余字段，优化查询性能） ==========
  total_tests: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '总测试次数'
  },
  
  total_users: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '总测试人数（去重）'
  },
  
  avg_score: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0.00,
    comment: '平均分'
  },
  
  avg_duration: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '平均用时（秒）'
  },
  
  // ========== 权限控制（预留） ==========
  access_level: {
    type: DataTypes.STRING(20),
    defaultValue: 'public',
    comment: '访问级别: public-公开, member-会员, vip-VIP（预留付费功能）'
  },
  
  // ========== 通用扩展字段 ==========
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '元数据（JSON）: 存储其他配置，如{"showTimer": true, "allowRetry": false}'
  },
  
  extra_config: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '额外配置（预留扩展）'
  },
  
  // ========== 审核字段 ==========
  audit_status: {
    type: DataTypes.STRING(20),
    defaultValue: 'approved',
    comment: '审核状态: pending-待审核, approved-已通过, rejected-已拒绝'
  },
  
  audited_by: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: true,
    comment: '审核人ID'
  },
  
  audited_at: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '审核时间'
  },
  
  audit_note: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '审核备注'
  },
  
  // ========== 系统字段 ==========
  created_by: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: true,
    comment: '创建人ID'
  },
  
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
  },
  
  published_at: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '发布时间'
  }
}, {
  tableName: 'scales',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  paranoid: false,
  indexes: [
    {
      unique: true,
      fields: ['code'],
      name: 'uk_code'
    },
    {
      fields: ['category_id'],
      name: 'idx_category_id'
    },
    {
      fields: ['scale_type'],
      name: 'idx_scale_type'
    },
    {
      fields: ['is_active'],
      name: 'idx_is_active'
    },
    {
      fields: ['is_featured'],
      name: 'idx_is_featured'
    },
    {
      fields: ['status'],
      name: 'idx_status'
    },
    {
      fields: ['is_deleted'],
      name: 'idx_is_deleted'
    },
    {
      fields: ['total_tests'],
      name: 'idx_total_tests'
    },
    {
      fields: ['created_at'],
      name: 'idx_created_at'
    },
    {
      fields: ['is_active', 'is_featured'],
      name: 'idx_active_featured'
    },
    {
      fields: ['category_id', 'status'],
      name: 'idx_category_status'
    }
  ]
});

/**
 * 类方法：获取活跃的量表列表
 */
Scale.getActiveScales = async function(filters = {}) {
  const where = {
    is_active: 1,
    is_public: 1,
    status: 'published',
    is_deleted: 0
  };
  
  if (filters.categoryId) {
    where.category_id = filters.categoryId;
  }
  
  if (filters.scaleType) {
    where.scale_type = filters.scaleType;
  }
  
  if (filters.isFeatured !== undefined) {
    where.is_featured = filters.isFeatured ? 1 : 0;
  }
  
  return await this.findAll({
    where,
    order: [
      ['is_featured', 'DESC'],
      ['total_tests', 'DESC'],
      ['created_at', 'DESC']
    ]
  });
};

/**
 * 类方法：根据code查找量表
 */
Scale.findByCode = async function(code) {
  return await this.findOne({
    where: {
      code: code,
      is_deleted: 0
    }
  });
};

/**
 * 实例方法：增加测试次数
 */
Scale.prototype.incrementTestCount = async function() {
  this.total_tests += 1;
  await this.save();
};

/**
 * 实例方法：更新统计数据
 */
Scale.prototype.updateStats = async function(score, duration) {
  // 更新平均分
  const totalScore = this.avg_score * this.total_tests;
  this.avg_score = (totalScore + score) / (this.total_tests + 1);
  
  // 更新平均用时
  const totalDuration = this.avg_duration * this.total_tests;
  this.avg_duration = Math.round((totalDuration + duration) / (this.total_tests + 1));
  
  // 增加测试次数
  this.total_tests += 1;
  
  await this.save();
};

/**
 * 实例方法：计算得分等级
 */
Scale.prototype.getScoreLevel = function(score) {
  if (!this.scoring_rules || !this.scoring_rules.scoreRanges) {
    return null;
  }
  
  for (const range of this.scoring_rules.scoreRanges) {
    if (score >= range.min && score <= range.max) {
      return {
        level: range.level,
        color: range.color,
        interpretation: range.interpretation
      };
    }
  }
  
  return null;
};

module.exports = Scale;
