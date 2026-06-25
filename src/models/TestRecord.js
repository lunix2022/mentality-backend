const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * TestRecord模型 - 测试记录表
 * 严格按照MySQL数据库设计文档定义
 * 最核心的业务表，答案和AI分析结果使用JSON存储，支持任意复杂度的扩展
 */
const TestRecord = sequelize.define('test_records', {
  // ========== 主键 ==========
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
    comment: '测试记录ID'
  },
  
  // ========== 关联信息 ==========
  user_id: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: false,
    comment: '用户ID'
  },
  
  scale_id: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: false,
    comment: '量表ID'
  },
  
  // ========== 核心扩展字段：答案数据（JSON） ==========
  answers: {
    type: DataTypes.JSON,
    allowNull: false,
    comment: '答案数据（JSON数组）- 存储完整的答题记录，支持各种题型的答案存储'
  },
  
  // ========== 测试时间 ==========
  start_time: {
    type: DataTypes.DATE,
    allowNull: false,
    comment: '开始答题时间'
  },
  
  end_time: {
    type: DataTypes.DATE,
    allowNull: false,
    comment: '结束答题时间'
  },
  
  duration: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '用时（秒）'
  },
  
  submit_time: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    comment: '提交时间'
  },
  
  // ========== 评分结果 ==========
  total_score: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: true,
    comment: '总分'
  },
  
  score_level: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: '得分等级: 正常, 轻度, 中度, 重度, 严重'
  },
  
  score_percentage: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
    comment: '得分百分比（相对于满分）'
  },
  
  // ========== 核心扩展字段：各维度得分（JSON） ==========
  dimension_scores: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '各维度得分（JSON对象）- 支持动态维度配置'
  },
  
  // ========== 核心扩展字段：AI分析结果（JSON） ==========
  ai_analysis: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: 'AI分析结果（JSON对象）- 存储完整的AI分析数据，支持AI模型升级后添加新的分析维度'
  },
  
  // ========== 风险识别 ==========
  risk_level: {
    type: DataTypes.STRING(20),
    allowNull: true,
    comment: '综合风险等级: low-低风险, medium-中风险, high-高风险, critical-严重（紧急干预）'
  },
  
  risk_score: {
    type: DataTypes.DECIMAL(5, 4),
    allowNull: true,
    comment: '风险评分（0-1之间）'
  },
  
  risk_factors: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '风险因素（JSON数组）: ["抑郁倾向", "自伤想法", "社会退缩"]'
  },
  
  need_intervention: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '是否需要心理干预: 0-否, 1-是'
  },
  
  intervention_note: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '干预建议'
  },
  
  // ========== 报告生成 ==========
  report_generated: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '报告是否已生成: 0-未生成, 1-已生成'
  },
  
  report_data: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '报告完整数据（JSON）- 存储生成的完整报告'
  },
  
  report_url: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: '报告PDF链接（预留导出功能）'
  },
  
  // ========== 用户行为 ==========
  is_completed: {
    type: DataTypes.TINYINT,
    defaultValue: 1,
    comment: '是否完成: 0-未完成（中途退出）, 1-已完成'
  },
  
  completion_rate: {
    type: DataTypes.DECIMAL(5, 2),
    defaultValue: 100.00,
    comment: '完成率（%）'
  },
  
  view_count: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '报告查看次数'
  },
  
  last_viewed_at: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '最后查看报告时间'
  },
  
  is_shared: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '是否分享过: 0-否, 1-是（预留分享功能）'
  },
  
  // ========== 数据来源 ==========
  device_info: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '设备信息（JSON）'
  },
  
  ip_address: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: 'IP地址'
  },
  
  location: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: '地理位置（省市）'
  },
  
  user_agent: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'User Agent'
  },
  
  // ========== 扩展字段 ==========
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '元数据（JSON）: 存储其他数据'
  },
  
  extra_analysis: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '额外分析数据（预留AI模型扩展）'
  },
  
  tags: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '标签（JSON数组）: ["重点关注", "已回访"]'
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
  tableName: 'test_records',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  paranoid: false,
  indexes: [
    {
      fields: ['user_id'],
      name: 'idx_user_id'
    },
    {
      fields: ['scale_id'],
      name: 'idx_scale_id'
    },
    {
      fields: ['created_at'],
      name: 'idx_created_at'
    },
    {
      fields: ['risk_level'],
      name: 'idx_risk_level'
    },
    {
      fields: ['is_completed'],
      name: 'idx_is_completed'
    },
    {
      fields: ['is_deleted'],
      name: 'idx_is_deleted'
    },
    {
      fields: ['user_id', 'created_at'],
      name: 'idx_user_created'
    },
    {
      fields: ['user_id', 'scale_id'],
      name: 'idx_user_scale'
    },
    {
      fields: ['risk_level', 'need_intervention'],
      name: 'idx_risk_intervention'
    },
    {
      fields: ['submit_time'],
      name: 'idx_submit_time'
    }
  ]
});

/**
 * 类方法：获取用户的测试记录
 */
TestRecord.getUserRecords = async function(userId, filters = {}) {
  const where = {
    user_id: userId,
    is_deleted: 0
  };
  
  if (filters.scaleId) {
    where.scale_id = filters.scaleId;
  }
  
  if (filters.isCompleted !== undefined) {
    where.is_completed = filters.isCompleted ? 1 : 0;
  }
  
  if (filters.riskLevel) {
    where.risk_level = filters.riskLevel;
  }
  
  return await this.findAll({
    where,
    order: [['created_at', 'DESC']],
    limit: filters.limit || 50
  });
};

/**
 * 类方法：获取需要干预的记录
 */
TestRecord.getInterventionNeededRecords = async function() {
  return await this.findAll({
    where: {
      need_intervention: 1,
      is_deleted: 0
    },
    order: [['risk_score', 'DESC'], ['created_at', 'DESC']]
  });
};

/**
 * 实例方法：增加查看次数
 */
TestRecord.prototype.incrementViewCount = async function() {
  this.view_count += 1;
  this.last_viewed_at = new Date();
  await this.save();
};

/**
 * 实例方法：生成报告
 */
TestRecord.prototype.generateReport = async function(scale, interpretationData) {
  const report = {
    title: '心理测评报告',
    scaleName: scale.name,
    scaleType: scale.scale_type,
    testDate: this.created_at,
    duration: this.duration,
    totalScore: this.total_score,
    scoreLevel: this.score_level,
    scorePercentage: this.score_percentage,
    dimensionScores: this.dimension_scores,
    interpretation: interpretationData,
    aiAnalysis: this.ai_analysis,
    riskLevel: this.risk_level,
    riskFactors: this.risk_factors,
    suggestions: interpretationData.suggestions || [],
    resources: interpretationData.resources || []
  };
  
  this.report_data = report;
  this.report_generated = 1;
  await this.save();
  
  return report;
};

/**
 * 实例方法：更新风险评估
 */
TestRecord.prototype.updateRiskAssessment = async function(riskData) {
  this.risk_level = riskData.level;
  this.risk_score = riskData.score;
  this.risk_factors = riskData.factors;
  this.need_intervention = riskData.needIntervention ? 1 : 0;
  this.intervention_note = riskData.note;
  await this.save();
};

module.exports = TestRecord;
