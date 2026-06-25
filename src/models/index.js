/**
 * 模型索引文件
 * 配置所有模型的关联关系
 * 严格按照MySQL数据库设计文档的ER关系图配置
 */

const sequelize = require('../config/database');

// 导入所有模型
const User = require('./User');
const Admin = require('./Admin');
const ScaleCategory = require('./ScaleCategory');
const Scale = require('./Scale');
const Question = require('./Question');
const TestRecord = require('./TestRecord');
const EmotionAnalysis = require('./EmotionAnalysis');
const EmpathyResponse = require('./EmpathyResponse');
const SystemLog = require('./SystemLog')(sequelize);  // SystemLog需要传入sequelize

// ========== 配置模型关联关系 ==========

/**
 * 1. User <-> TestRecord (一对多)
 * 一个用户可以有多条测试记录
 */
User.hasMany(TestRecord, {
  foreignKey: 'user_id',
  as: 'testRecords'
});

TestRecord.belongsTo(User, {
  foreignKey: 'user_id',
  as: 'user'
});

/**
 * 2. Scale <-> TestRecord (一对多)
 * 一个量表可以被多次测试
 */
Scale.hasMany(TestRecord, {
  foreignKey: 'scale_id',
  as: 'testRecords'
});

TestRecord.belongsTo(Scale, {
  foreignKey: 'scale_id',
  as: 'scale'
});

/**
 * 3. ScaleCategory <-> Scale (一对多)
 * 一个分类可以有多个量表
 */
ScaleCategory.hasMany(Scale, {
  foreignKey: 'category_id',
  as: 'scales'
});

Scale.belongsTo(ScaleCategory, {
  foreignKey: 'category_id',
  as: 'category'
});

/**
 * 4. Scale <-> Question (一对多)
 * 一个量表有多个题目
 */
Scale.hasMany(Question, {
  foreignKey: 'scale_id',
  as: 'questions'
});

Question.belongsTo(Scale, {
  foreignKey: 'scale_id',
  as: 'scale'
});

/**
 * 5. TestRecord <-> EmotionAnalysis (一对多)
 * 一条测试记录可以有多条情绪分析（针对不同的开放式问题）
 */
TestRecord.hasMany(EmotionAnalysis, {
  foreignKey: 'test_record_id',
  as: 'emotionAnalyses'
});

EmotionAnalysis.belongsTo(TestRecord, {
  foreignKey: 'test_record_id',
  as: 'testRecord'
});

/**
 * 6. User <-> EmotionAnalysis (一对多)
 * 一个用户可以有多条情绪分析
 */
User.hasMany(EmotionAnalysis, {
  foreignKey: 'user_id',
  as: 'emotionAnalyses'
});

EmotionAnalysis.belongsTo(User, {
  foreignKey: 'user_id',
  as: 'user'
});

/**
 * 7. EmotionAnalysis <-> EmpathyResponse (一对多)
 * 一条情绪分析可以有多条共情回应
 */
EmotionAnalysis.hasMany(EmpathyResponse, {
  foreignKey: 'emotion_analysis_id',
  as: 'empathyResponses'
});

EmpathyResponse.belongsTo(EmotionAnalysis, {
  foreignKey: 'emotion_analysis_id',
  as: 'emotionAnalysis'
});

/**
 * 8. TestRecord <-> EmpathyResponse (一对多)
 * 一条测试记录可以有多条共情回应
 */
TestRecord.hasMany(EmpathyResponse, {
  foreignKey: 'test_record_id',
  as: 'empathyResponses'
});

EmpathyResponse.belongsTo(TestRecord, {
  foreignKey: 'test_record_id',
  as: 'testRecord'
});

/**
 * 9. User <-> EmpathyResponse (一对多)
 * 一个用户可以收到多条共情回应
 */
User.hasMany(EmpathyResponse, {
  foreignKey: 'user_id',
  as: 'empathyResponses'
});

EmpathyResponse.belongsTo(User, {
  foreignKey: 'user_id',
  as: 'user'
});

/**
 * 10. Question <-> EmotionAnalysis (一对多，可选关联)
 * 一个题目可以对应多条情绪分析
 */
Question.hasMany(EmotionAnalysis, {
  foreignKey: 'question_id',
  as: 'emotionAnalyses'
});

EmotionAnalysis.belongsTo(Question, {
  foreignKey: 'question_id',
  as: 'question'
});

// 导出所有模型和sequelize实例
module.exports = {
  sequelize,
  User,
  Admin,
  ScaleCategory,
  Scale,
  Question,
  TestRecord,
  EmotionAnalysis,
  EmpathyResponse,
  SystemLog
};
