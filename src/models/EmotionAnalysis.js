const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * EmotionAnalysis模型 - 情绪分析记录表
 * 严格按照MySQL数据库设计文档定义
 * 存储AI情绪分析结果，支持实时共情回应
 */
const EmotionAnalysis = sequelize.define('emotion_analyses', {
  // ========== 主键 ==========
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
    comment: '情绪分析记录ID'
  },
  
  // ========== 关联信息 ==========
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
  
  question_id: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: true,
    comment: '题目ID（关联questions表）'
  },
  
  // ========== 文本内容 ==========
  text_content: {
    type: DataTypes.TEXT,
    allowNull: false,
    comment: '用户输入的文本内容（开放式答题）'
  },
  
  text_length: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '文本长度（字符数）'
  },
  
  // ========== 情感分析结果 ==========
  sentiment: {
    type: DataTypes.STRING(20),
    allowNull: true,
    comment: '情感分类: positive-正面, neutral-中性, negative-负面'
  },
  
  sentiment_score: {
    type: DataTypes.DECIMAL(5, 4),
    allowNull: true,
    comment: '情感分数（0-1之间，越接近1越消极）'
  },
  
  sentiment_detail: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '情感详细分布（JSON）'
  },
  
  // ========== 风险识别 ==========
  risk_level: {
    type: DataTypes.STRING(20),
    allowNull: true,
    comment: '风险等级: low-低风险, medium-中风险, high-高风险, critical-严重'
  },
  
  risk_score: {
    type: DataTypes.DECIMAL(5, 4),
    allowNull: true,
    comment: '风险评分（0-1之间）'
  },
  
  // ========== 关键词提取（JSON） ==========
  keywords: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '提取的关键词（JSON数组）'
  },
  
  // ========== 情绪分布（JSON） ==========
  emotion_distribution: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '情绪分布（JSON对象）'
  },
  
  // ========== AI模型信息 ==========
  model_version: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: 'AI模型版本，如"bert-base-chinese-v1.2"'
  },
  
  analyzed_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    comment: '分析时间'
  },
  
  analysis_duration: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: '分析耗时（毫秒）'
  },
  
  // ========== 扩展字段 ==========
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '元数据（JSON）: 存储其他分析数据'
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
  }
}, {
  tableName: 'emotion_analyses',
  timestamps: false,
  createdAt: 'created_at',
  updatedAt: false,
  paranoid: false,
  indexes: [
    {
      fields: ['test_record_id'],
      name: 'idx_test_record_id'
    },
    {
      fields: ['user_id'],
      name: 'idx_user_id'
    },
    {
      fields: ['sentiment'],
      name: 'idx_sentiment'
    },
    {
      fields: ['risk_level'],
      name: 'idx_risk_level'
    },
    {
      fields: ['analyzed_at'],
      name: 'idx_analyzed_at'
    },
    {
      fields: ['is_deleted'],
      name: 'idx_is_deleted'
    }
  ]
});

/**
 * 类方法：获取测试记录的所有情绪分析
 */
EmotionAnalysis.getByTestRecordId = async function(testRecordId) {
  return await this.findAll({
    where: {
      test_record_id: testRecordId,
      is_deleted: 0
    },
    order: [['created_at', 'ASC']]
  });
};

/**
 * 类方法：获取高风险情绪分析
 */
EmotionAnalysis.getHighRiskAnalyses = async function() {
  return await this.findAll({
    where: {
      risk_level: ['high', 'critical'],
      is_deleted: 0
    },
    order: [['risk_score', 'DESC'], ['analyzed_at', 'DESC']]
  });
};

/**
 * 实例方法：判断是否为负面情绪
 */
EmotionAnalysis.prototype.isNegative = function() {
  return this.sentiment === 'negative' || (this.sentiment_score && this.sentiment_score > 0.6);
};

/**
 * 实例方法：判断是否为高风险
 */
EmotionAnalysis.prototype.isHighRisk = function() {
  return ['high', 'critical'].includes(this.risk_level);
};

/**
 * 实例方法：获取主要情绪
 */
EmotionAnalysis.prototype.getPrimaryEmotion = function() {
  if (!this.emotion_distribution || typeof this.emotion_distribution !== 'object') {
    return null;
  }
  
  let maxEmotion = null;
  let maxScore = 0;
  
  for (const [emotion, score] of Object.entries(this.emotion_distribution)) {
    if (score > maxScore) {
      maxScore = score;
      maxEmotion = emotion;
    }
  }
  
  return maxEmotion ? { emotion: maxEmotion, score: maxScore } : null;
};

module.exports = EmotionAnalysis;
