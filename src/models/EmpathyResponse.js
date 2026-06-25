const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * EmpathyResponse模型 - 共情回应表
 * 严格按照MySQL数据库设计文档定义
 * 存储AI共情回应及用户反馈
 */
const EmpathyResponse = sequelize.define('empathy_responses', {
  // ========== 主键 ==========
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
    comment: '共情回应ID'
  },
  
  // ========== 关联信息 ==========
  emotion_analysis_id: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: false,
    comment: '情绪分析记录ID'
  },
  
  test_record_id: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: false,
    comment: '测试记录ID'
  },
  
  user_id: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: false,
    comment: '用户ID'
  },
  
  // ========== 共情回应内容 ==========
  response_text: {
    type: DataTypes.TEXT,
    allowNull: false,
    comment: 'AI生成的共情回应文本'
  },
  
  response_type: {
    type: DataTypes.STRING(20),
    allowNull: true,
    comment: '回应类型: encourage-鼓励, empathy-共情, warning-预警, suggestion-建议'
  },
  
  // ========== 回应配置（JSON） ==========
  response_data: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '回应完整数据（JSON）'
  },
  
  // ========== 用户反馈 ==========
  is_viewed: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '是否已查看: 0-未查看, 1-已查看'
  },
  
  viewed_at: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '查看时间'
  },
  
  is_helpful: {
    type: DataTypes.TINYINT,
    allowNull: true,
    comment: '是否有帮助: 0-无帮助, 1-有帮助, NULL-未评价'
  },
  
  feedback_text: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '用户反馈文本'
  },
  
  feedback_at: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '反馈时间'
  },
  
  // ========== AI模型信息 ==========
  model_version: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: 'AI共情模型版本'
  },
  
  generated_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    comment: '生成时间'
  },
  
  // ========== 扩展字段 ==========
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '元数据（JSON）'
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
  tableName: 'empathy_responses',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  paranoid: false,
  indexes: [
    {
      fields: ['emotion_analysis_id'],
      name: 'idx_emotion_analysis_id'
    },
    {
      fields: ['test_record_id'],
      name: 'idx_test_record_id'
    },
    {
      fields: ['user_id'],
      name: 'idx_user_id'
    },
    {
      fields: ['response_type'],
      name: 'idx_response_type'
    },
    {
      fields: ['is_helpful'],
      name: 'idx_is_helpful'
    },
    {
      fields: ['is_deleted'],
      name: 'idx_is_deleted'
    }
  ]
});

/**
 * 类方法：获取测试记录的所有共情回应
 */
EmpathyResponse.getByTestRecordId = async function(testRecordId) {
  return await this.findAll({
    where: {
      test_record_id: testRecordId,
      is_deleted: 0
    },
    order: [['created_at', 'ASC']]
  });
};

/**
 * 类方法：获取用户的未查看共情回应
 */
EmpathyResponse.getUnviewedByUserId = async function(userId) {
  return await this.findAll({
    where: {
      user_id: userId,
      is_viewed: 0,
      is_deleted: 0
    },
    order: [['created_at', 'DESC']]
  });
};

/**
 * 实例方法：标记为已查看
 */
EmpathyResponse.prototype.markAsViewed = async function() {
  this.is_viewed = 1;
  this.viewed_at = new Date();
  await this.save();
};

/**
 * 实例方法：提交用户反馈
 */
EmpathyResponse.prototype.submitFeedback = async function(isHelpful, feedbackText = null) {
  this.is_helpful = isHelpful ? 1 : 0;
  this.feedback_text = feedbackText;
  this.feedback_at = new Date();
  await this.save();
};

/**
 * 类方法：统计反馈情况
 */
EmpathyResponse.getFeedbackStats = async function(filters = {}) {
  const where = {
    is_deleted: 0,
    is_helpful: { [sequelize.Sequelize.Op.ne]: null }
  };
  
  if (filters.responseType) {
    where.response_type = filters.responseType;
  }
  
  if (filters.modelVersion) {
    where.model_version = filters.modelVersion;
  }
  
  const responses = await this.findAll({ where });
  
  const stats = {
    total: responses.length,
    helpful: responses.filter(r => r.is_helpful === 1).length,
    notHelpful: responses.filter(r => r.is_helpful === 0).length,
    helpfulRate: 0
  };
  
  if (stats.total > 0) {
    stats.helpfulRate = (stats.helpful / stats.total * 100).toFixed(2);
  }
  
  return stats;
};

module.exports = EmpathyResponse;
