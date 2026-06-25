const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * Question模型 - 题目表
 * 严格按照MySQL数据库设计文档定义
 * 选项和验证规则使用JSON存储，支持多种题型和复杂跳转逻辑
 */
const Question = sequelize.define('questions', {
  // ========== 主键 ==========
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
    comment: '题目ID'
  },
  
  // ========== 关联信息 ==========
  scale_id: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: false,
    comment: '量表ID'
  },
  
  // ========== 题目信息 ==========
  question_number: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '题目序号（在量表中的顺序）'
  },
  
  question_text: {
    type: DataTypes.TEXT,
    allowNull: false,
    comment: '题目内容'
  },
  
  question_description: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '题目说明（辅助文字、提示信息）'
  },
  
  // ========== 题型配置 ==========
  question_type: {
    type: DataTypes.STRING(20),
    allowNull: false,
    comment: '题目类型: single-单选, multiple-多选, text-文本输入, scale-量表(1-5分), slider-滑块, matrix-矩阵'
  },
  
  // ========== 核心扩展字段：选项配置（JSON） ==========
  options: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '选项配置（JSON数组）- 支持动态数量的选项，每个选项可配置分数和权重'
  },
  
  // ========== 评分配置 ==========
  dimension: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: '所属维度: emotion-情绪, cognition-认知, behavior-行为, social-社交'
  },
  
  weight: {
    type: DataTypes.DECIMAL(5, 2),
    defaultValue: 1.00,
    comment: '权重（用于加权计算总分）'
  },
  
  max_score: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: '最高得分'
  },
  
  min_score: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '最低得分'
  },
  
  reverse_score: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '是否反向计分: 0-否, 1-是（如积极情绪题目需要反向计分）'
  },
  
  // ========== 显示配置 ==========
  is_required: {
    type: DataTypes.TINYINT,
    defaultValue: 1,
    comment: '是否必答: 0-非必答, 1-必答'
  },
  
  is_key_question: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '是否关键题目: 0-否, 1-是（用于重点分析、风险识别）'
  },
  
  // ========== 题目跳转逻辑（JSON） ==========
  show_condition: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '显示条件（JSON）- 用于实现题目跳转逻辑，支持复杂的条件逻辑'
  },
  
  // ========== 验证规则（JSON） ==========
  validation_rules: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '验证规则（JSON）- 用于文本输入等题型'
  },
  
  // ========== 媒体资源 ==========
  image_url: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: '题目配图URL'
  },
  
  audio_url: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: '题目音频URL（预留语音题型）'
  },
  
  video_url: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: '题目视频URL（预留视频题型）'
  },
  
  // ========== 扩展字段 ==========
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '元数据（JSON）: 存储其他配置，如{"placeholder": "请输入...", "tips": "提示信息"}'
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
  tableName: 'questions',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  paranoid: false,
  indexes: [
    {
      fields: ['scale_id'],
      name: 'idx_scale_id'
    },
    {
      fields: ['question_type'],
      name: 'idx_question_type'
    },
    {
      fields: ['dimension'],
      name: 'idx_dimension'
    },
    {
      fields: ['is_key_question'],
      name: 'idx_is_key_question'
    },
    {
      fields: ['is_deleted'],
      name: 'idx_is_deleted'
    },
    {
      fields: ['scale_id', 'question_number'],
      name: 'idx_scale_number'
    }
  ]
});

/**
 * 类方法：获取量表的所有题目（按序号排序）
 */
Question.getByScaleId = async function(scaleId) {
  return await this.findAll({
    where: {
      scale_id: scaleId,
      is_deleted: 0
    },
    order: [['question_number', 'ASC']]
  });
};

/**
 * 类方法：获取量表的关键题目
 */
Question.getKeyQuestions = async function(scaleId) {
  return await this.findAll({
    where: {
      scale_id: scaleId,
      is_key_question: 1,
      is_deleted: 0
    },
    order: [['question_number', 'ASC']]
  });
};

/**
 * 实例方法：计算题目得分
 * @param {string|array} answer - 用户答案
 * @returns {number} 得分
 */
Question.prototype.calculateScore = function(answer) {
  if (!this.options || !Array.isArray(this.options)) {
    return 0;
  }
  
  let score = 0;
  
  // 单选题
  if (this.question_type === 'single') {
    const selectedOption = this.options.find(opt => opt.key === answer || opt.value === answer);
    if (selectedOption) {
      score = selectedOption.score || 0;
    }
  }
  
  // 多选题
  else if (this.question_type === 'multiple' && Array.isArray(answer)) {
    answer.forEach(ans => {
      const selectedOption = this.options.find(opt => opt.key === ans || opt.value === ans);
      if (selectedOption) {
        score += selectedOption.score || 0;
      }
    });
  }
  
  // 量表题（1-5分）
  else if (this.question_type === 'scale') {
    score = parseInt(answer) || 0;
  }
  
  // 反向计分
  if (this.reverse_score === 1 && this.max_score) {
    score = this.max_score - score;
  }
  
  // 应用权重
  score = score * (this.weight || 1);
  
  return score;
};

/**
 * 实例方法：验证答案
 * @param {any} answer - 用户答案
 * @returns {object} 验证结果 {valid: boolean, message: string}
 */
Question.prototype.validateAnswer = function(answer) {
  // 必答题验证
  if (this.is_required === 1) {
    if (answer === null || answer === undefined || answer === '') {
      return { valid: false, message: '此题为必答题' };
    }
    if (Array.isArray(answer) && answer.length === 0) {
      return { valid: false, message: '此题为必答题，请至少选择一项' };
    }
  }
  
  // 文本题验证规则
  if (this.question_type === 'text' && this.validation_rules) {
    const rules = this.validation_rules;
    const text = String(answer);
    
    if (rules.minLength && text.length < rules.minLength) {
      return { valid: false, message: rules.errorMessage || `至少需要输入${rules.minLength}个字符` };
    }
    
    if (rules.maxLength && text.length > rules.maxLength) {
      return { valid: false, message: rules.errorMessage || `最多只能输入${rules.maxLength}个字符` };
    }
    
    if (rules.pattern) {
      const regex = new RegExp(rules.pattern);
      if (!regex.test(text)) {
        return { valid: false, message: rules.errorMessage || '输入格式不正确' };
      }
    }
  }
  
  // 单选题验证
  if (this.question_type === 'single' && this.options) {
    const validKeys = this.options.map(opt => opt.key);
    const validValues = this.options.map(opt => opt.value);
    if (!validKeys.includes(answer) && !validValues.includes(answer)) {
      return { valid: false, message: '选项无效' };
    }
  }
  
  // 多选题验证
  if (this.question_type === 'multiple' && this.options) {
    if (!Array.isArray(answer)) {
      return { valid: false, message: '多选题答案必须是数组' };
    }
    const validKeys = this.options.map(opt => opt.key);
    for (const ans of answer) {
      if (!validKeys.includes(ans)) {
        return { valid: false, message: '包含无效选项' };
      }
    }
  }
  
  return { valid: true, message: '验证通过' };
};

/**
 * 实例方法：检查是否应该显示（根据条件逻辑）
 * @param {object} previousAnswers - 之前的答案 {questionId: answer}
 * @returns {boolean} 是否显示
 */
Question.prototype.shouldShow = function(previousAnswers) {
  if (!this.show_condition) {
    return true;
  }
  
  const condition = this.show_condition;
  
  if (condition.type === 'depends_on') {
    const dependsOnAnswer = previousAnswers[condition.dependsOn];
    
    if (condition.operator === 'in') {
      return condition.expectedValue.includes(dependsOnAnswer);
    }
    
    if (condition.operator === 'equals') {
      return dependsOnAnswer === condition.expectedValue;
    }
    
    if (condition.operator === 'not_equals') {
      return dependsOnAnswer !== condition.expectedValue;
    }
  }
  
  return true;
};

module.exports = Question;
