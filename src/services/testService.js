const { TestRecord, Scale, Question, User } = require('../models');
const { Op } = require('sequelize');
const aiService = require('./aiService');

/**
 * 测试服务
 * 处理测试答案提交和评分逻辑
 */

/**
 * 提交测试答案
 * @param {number} userId - 用户ID
 * @param {Object} testData - 测试数据
 * @returns {Promise<Object>} 测试结果
 */
async function submitTest(userId, testData) {
  try {
    const { scaleId, answers, startTime, endTime } = testData;

    // 1. 验证量表是否存在
    const scale = await Scale.findOne({
      where: {
        id: scaleId,
        is_deleted: 0,
        is_active: 1,
        status: 'published'  // status 字段存储的是字符串 'published'
      }
    });

    if (!scale) {
      throw new Error('量表不存在或未发布');
    }

    // 2. 获取量表的所有题目
    const questions = await Question.findAll({
      where: {
        scale_id: scaleId,
        is_deleted: 0
      },
      order: [['question_number', 'ASC']]
    });

    if (questions.length === 0) {
      throw new Error('量表没有题目');
    }

    // 3. 验证答案完整性
    const requiredQuestions = questions.filter(q => q.is_required === 1);
    
    // 支持两种答案格式：questionId 或 questionNumber
    const answeredQuestionIds = answers.map(a => a.questionId).filter(Boolean);
    const answeredQuestionNumbers = answers.map(a => a.questionNumber).filter(Boolean);
    
    for (const q of requiredQuestions) {
      const isAnswered = answeredQuestionIds.includes(q.id) || 
                        answeredQuestionNumbers.includes(q.question_number);
      if (!isAnswered) {
        throw new Error(`必答题目 ${q.question_number} 未作答`);
      }
    }

    // 4. 计算总分和评分
    const scoringResult = calculateScore(scale, questions, answers);

    // 5. 计算测试时长（秒）
    const testDuration = Math.floor(
      (new Date(endTime) - new Date(startTime)) / 1000
    );

    // 6. 计算完成率
    const completionRate = (answers.length / questions.length) * 100;

    // 7. 根据评分规则确定结果等级和描述
    const resultInfo = interpretResult(scale, scoringResult);

    // 8. 提取开放式答题文本（用于后续AI分析）
    const openEndedAnswers = answers
      .filter(a => {
        const question = questions.find(q => q.id === a.questionId);
        return question && question.question_type === 'text';
      })
      .map(a => ({
        questionId: a.questionId,
        questionNumber: a.questionNumber,
        answer: a.answer
      }));

    // 9. 计算初步风险等级（基于结果等级）
    const initialRiskLevel = mapLevelToRisk(resultInfo.level);
    
    // 10. 创建测试记录
    const testRecord = await TestRecord.create({
      user_id: userId,
      scale_id: scaleId,
      answers: answers,  // 存储完整的答案JSON
      start_time: new Date(startTime),
      end_time: new Date(endTime),
      duration: testDuration,  // 使用duration而不是test_duration
      total_score: scoringResult.totalScore,
      max_score: scoringResult.maxScore,  // 添加最大分
      score_level: resultInfo.level,  // 使用score_level而不是result_level
      score_percentage: scoringResult.scorePercentage,
      dimension_scores: scoringResult.dimensionScores,
      risk_level: initialRiskLevel,  // 添加风险等级
      is_completed: 1,
      completion_rate: completionRate,
      is_deleted: 0
    });

    // 11. 更新用户统计（异步，不阻塞）
    updateUserStats(userId, scaleId, resultInfo, scoringResult.totalScore).catch(err => {
      console.error('更新用户统计失败:', err);
    });

    // 12. 更新量表统计（异步，不阻塞）
    updateScaleStats(scaleId, scoringResult.totalScore, testDuration).catch(err => {
      console.error('更新量表统计失败:', err);
    });

    // 13. 使用千问AI生成测试报告分析
    let aiAnalysis = null;
    try {
      // 准备测试数据供AI分析 - 包含完整的答题详情
      const testDataForAI = {
        scaleName: scale.name,
        scaleType: scale.scale_type,
        totalScore: scoringResult.totalScore,
        maxScore: scoringResult.maxScore,
        scorePercentage: scoringResult.scorePercentage,
        answers: answers.map(a => {
          const question = questions.find(q => q.id === a.questionId || q.question_number === a.questionNumber);
          return {
            ...a,
            questionText: question ? question.text : '',
            selectedOption: question && question.options && a.answer !== undefined 
              ? (question.options[a.answer]?.text || a.answer)
              : a.answer
          };
        }),
        questions: questions.map(q => ({
          id: q.id,
          questionNumber: q.question_number,
          text: q.text,
          type: q.question_type,
          dimension: q.dimension_code,
          options: q.options
        })),
        dimensionScores: scoringResult.dimensionScores,
        resultLevel: resultInfo.level,
        resultDescription: resultInfo.description
      };

      // 调用千问AI生成深度分析
      const aiResult = await aiService.analyzeTestReport(testDataForAI);
      
      // 根据得分百分比确定情感和风险等级（高分=消极/高风险）
      const percentage = scoringResult.scorePercentage;
      const sentiment = percentage >= 70 ? 'negative' : percentage >= 40 ? 'neutral' : 'positive';
      const sentimentScore = percentage >= 70 ? 0.3 : percentage >= 40 ? 0.5 : 0.8;
      const riskLevel = percentage >= 70 ? 'high' : percentage >= 40 ? 'medium' : 'low';
      
      // 构建AI分析结果 - 优先使用AI返回的结果
      aiAnalysis = {
        keywords: aiResult.keywords || [],
        sentiment: aiResult.sentiment || sentiment,
        sentimentScore: aiResult.sentimentScore || sentimentScore,
        riskLevel: aiResult.riskLevel || riskLevel,
        interpretation: aiResult.interpretation || resultInfo.description,
        deepAnalysis: aiResult.deepAnalysis || '',
        suggestions: aiResult.suggestions || generateSuggestions(riskLevel, percentage),
        aiModel: aiResult.aiModel
      };
      
      // 更新测试记录的AI分析结果和风险等级
      await testRecord.update({
        ai_analysis: aiAnalysis,
        risk_level: aiAnalysis.riskLevel
      });
      
      console.log('千问AI分析完成，风险等级:', aiAnalysis.riskLevel);
    } catch (error) {
      console.error('AI分析失败:', error.message);
      // AI分析失败时使用基于得分百分比的分析
      const percentage = scoringResult.scorePercentage;
      const riskLevel = percentage >= 70 ? 'high' : percentage >= 40 ? 'medium' : 'low';
      
      aiAnalysis = {
        keywords: [],
        sentiment: percentage >= 70 ? 'negative' : percentage >= 40 ? 'neutral' : 'positive',
        sentimentScore: percentage >= 70 ? 0.3 : percentage >= 40 ? 0.5 : 0.8,
        riskLevel: riskLevel,
        interpretation: resultInfo.description,
        suggestions: generateSuggestions(riskLevel, percentage)
      };
    }

    // 14. 返回测试结果
    return {
      testRecordId: testRecord.id,
      reportId: testRecord.id,  // reportId与testRecordId相同
      totalScore: scoringResult.totalScore,
      maxScore: scoringResult.maxScore,
      scorePercentage: scoringResult.scorePercentage,
      resultLevel: resultInfo.level,
      resultDescription: resultInfo.description,
      resultSuggestion: resultInfo.suggestion,
      dimensionScores: scoringResult.dimensionScores,
      completionRate: completionRate,
      testDuration: testDuration,
      aiAnalysis: aiAnalysis,
      needsAiAnalysis: openEndedAnswers.length > 0
    };
  } catch (error) {
    console.error('提交测试失败:', error);
    throw error;
  }
}

/**
 * 计算测试得分
 * @param {Object} scale - 量表对象
 * @param {Array} questions - 题目列表
 * @param {Array} answers - 用户答案
 * @returns {Object} 评分结果
 */
function calculateScore(scale, questions, answers) {
  let totalScore = 0;
  let maxScore = 0;
  const dimensionScores = {};

  console.log('[计分] 量表:', scale.name);
  console.log('[计分] 题目数:', questions.length);
  console.log('[计分] 答案数:', answers.length);

  // 首先计算所有题目的最大分（满分）
  for (const question of questions) {
    if (question.options && Array.isArray(question.options) && question.options.length > 0) {
      const questionMaxScore = Math.max(...question.options.map(opt => opt.score || 0));
      console.log(`[计分] 题目${question.question_number}: 最高分=${questionMaxScore}, 选项=${JSON.stringify(question.options.map(o => ({text: o.text, score: o.score})))}`);
      maxScore += questionMaxScore;
    }
  }
  
  console.log('[计分] 计算的最大分(maxScore):', maxScore);

  // 创建题目映射（支持ID和编号两种方式）
  const questionMap = new Map(questions.map(q => [q.id, q]));
  const questionNumberMap = new Map(questions.map(q => [q.question_number, q]));

  // 计算用户得分
  for (const answer of answers) {
    // 优先使用 questionId，其次使用 questionNumber
    const question = questionMap.get(answer.questionId) || 
                    questionNumberMap.get(answer.questionNumber);
    if (!question) {
      console.log('[计分] 警告: 未找到题目', answer);
      continue;
    }

    // 获取分数：优先使用明确的score，否则使用answer值
    let score = answer.score !== undefined ? answer.score : (answer.answer || 0);
    console.log(`[计分] 题目${question.question_number}: 原始分数=${score}, 是否反向=${question.reverse_score}`);

    // 处理反向计分题
    if (question.reverse_score === 1 && question.options && Array.isArray(question.options)) {
      const maxOptionScore = Math.max(...question.options.map(opt => opt.score || 0));
      score = maxOptionScore - score;
      console.log(`[计分] 题目${question.question_number}: 反向计分后=${score}`);
    }

    totalScore += score;
    console.log(`[计分] 当前总分=${totalScore}`);

    // 统计维度得分
    if (question.dimension_code) {
      if (!dimensionScores[question.dimension_code]) {
        dimensionScores[question.dimension_code] = {
          score: 0,
          count: 0
        };
      }
      dimensionScores[question.dimension_code].score += score;
      dimensionScores[question.dimension_code].count += 1;
    }
  }

  // 计算得分百分比
  const scorePercentage = maxScore > 0 ? (totalScore / maxScore) * 100 : 0;

  console.log('[计分] ========== 最终结果 ==========');
  console.log('[计分] 总分:', totalScore);
  console.log('[计分] 最大分:', maxScore);
  console.log('[计分] 百分比:', scorePercentage.toFixed(2) + '%');
  console.log('[计分] ===================================');

  return {
    totalScore,
    maxScore,
    scorePercentage: parseFloat(scorePercentage.toFixed(2)),
    dimensionScores
  };
}

/**
 * 解释测试结果
 * @param {Object} scale - 量表对象
 * @param {Object} scoringResult - 评分结果
 * @returns {Object} 结果解释
 */
function interpretResult(scale, scoringResult) {
  console.log('[结果解释] 开始解释结果');
  console.log('[结果解释] 量表:', scale.name);
  console.log('[结果解释] 总分:', scoringResult.totalScore);
  console.log('[结果解释] 百分比:', scoringResult.scorePercentage);
  
  const percentage = scoringResult.scorePercentage;
  
  // 默认结果 - 基于得分百分比动态生成（高分=问题严重）
  let result = getDefaultResultByPercentage(percentage, scale.name);

  // 如果量表有评分规则，使用自定义规则
  if (scale.scoring_rules) {
    console.log('[结果解释] 找到评分规则:', JSON.stringify(scale.scoring_rules));
    
    // 支持两种格式：{ levels: [...] } 或直接数组 [...]
    const levels = Array.isArray(scale.scoring_rules) 
      ? scale.scoring_rules 
      : scale.scoring_rules.levels;
    
    if (levels && Array.isArray(levels)) {
      console.log('[结果解释] 评分级别数:', levels.length);
      
      let matched = false;
      for (const level of levels) {
        const score = scoringResult.totalScore;
        
        console.log(`[结果解释] 检查级别: ${level.level}, 范围: ${level.minScore}-${level.maxScore}, 当前分数: ${score}`);
        
        // 支持按总分或百分比判断
        if (level.minScore !== undefined && level.maxScore !== undefined) {
          if (score >= level.minScore && score <= level.maxScore) {
            console.log(`[结果解释] ✓ 匹配到级别: ${level.level}`);
            result = {
              level: level.level,
              description: level.description || result.description,
              suggestion: level.suggestion || result.suggestion
            };
            matched = true;
            break;
          }
        } else if (level.minPercentage !== undefined && level.maxPercentage !== undefined) {
          if (percentage >= level.minPercentage && percentage <= level.maxPercentage) {
            result = {
              level: level.level,
              description: level.description || result.description,
              suggestion: level.suggestion || result.suggestion
            };
            matched = true;
            break;
          }
        }
      }
      
      // 如果没有匹配到任何规则，使用基于百分比的默认结果
      if (!matched) {
        console.log('[结果解释] 未匹配到评分规则，使用百分比默认结果');
        result = getDefaultResultByPercentage(percentage, scale.name);
      }
    }
  } else {
    console.log('[结果解释] 警告: 未找到评分规则，使用百分比默认结果');
  }

  console.log('[结果解释] 最终结果:', result);
  return result;
}

/**
 * 根据得分百分比获取默认结果（高分=问题严重）
 * @param {number} percentage - 得分百分比
 * @param {string} scaleName - 量表名称
 * @returns {Object} 结果对象
 */
function getDefaultResultByPercentage(percentage, scaleName) {
  if (percentage >= 80) {
    return {
      level: '严重',
      description: `您在${scaleName}中的得分较高，表明您当前可能面临较为严重的心理困扰。这需要引起重视，建议您尽快寻求专业心理咨询师或心理医生的帮助。`,
      suggestion: '强烈建议您尽快预约专业心理咨询，可拨打心理援助热线：400-161-9995 或 12320-5。请记住，寻求帮助是勇敢的表现。'
    };
  } else if (percentage >= 60) {
    return {
      level: '中重度',
      description: `您在${scaleName}中的得分偏高，表明您当前存在明显的心理压力或困扰。这些问题可能正在影响您的日常生活和工作。`,
      suggestion: '建议您认真对待当前的心理状态，考虑寻求专业心理咨询。同时可以尝试一些自我调节方法，如规律作息、适度运动、与亲友倾诉等。'
    };
  } else if (percentage >= 40) {
    return {
      level: '中度',
      description: `您在${scaleName}中的得分处于中等水平，表明您可能存在一定程度的心理压力。虽然尚未达到严重程度，但仍需要关注。`,
      suggestion: '建议您关注自己的情绪变化，学习一些压力管理和情绪调节的方法。如果情况持续或加重，建议寻求专业帮助。'
    };
  } else if (percentage >= 20) {
    return {
      level: '轻度',
      description: `您在${scaleName}中的得分较低，表明您当前的心理状态整体良好，可能存在轻微的压力或困扰，属于正常范围。`,
      suggestion: '继续保持良好的生活习惯，适当关注自己的心理健康。遇到困难时可以与亲友交流，保持积极乐观的心态。'
    };
  } else {
    return {
      level: '正常',
      description: `您在${scaleName}中的得分很低，表明您当前的心理状态非常健康，没有明显的心理困扰。`,
      suggestion: '您的心理状态良好，请继续保持。建议定期进行心理自评，关注自身心理健康，培养积极的生活方式。'
    };
  }
}

/**
 * 更新用户统计信息
 * @param {number} userId - 用户ID
 * @param {number} scaleId - 量表ID
 * @param {Object} resultInfo - 测试结果信息（包含level）
 * @param {number} totalScore - 测试总分
 */
async function updateUserStats(userId, scaleId, resultInfo, totalScore) {
  try {
    const user = await User.findByPk(userId);
    if (!user) return;

    // 增加测试次数
    await user.increment('total_tests');

    // 使用统一的风险等级映射函数
    const riskLevel = mapLevelToRisk(resultInfo?.level || '正常');

    console.log(`[更新用户统计] 用户${userId}: 测试结果=${resultInfo?.level}, 风险等级=${riskLevel}`);

    // 更新最近测试时间和风险等级
    await user.update({
      last_test_at: new Date(),
      risk_level: riskLevel
    });
  } catch (error) {
    console.error('更新用户统计失败:', error);
  }
}

/**
 * 更新量表统计信息
 * @param {number} scaleId - 量表ID
 * @param {number} score - 本次测试得分
 * @param {number} duration - 测试时长
 */
async function updateScaleStats(scaleId, score, duration) {
  try {
    const scale = await Scale.findByPk(scaleId);
    if (!scale) return;

    const currentTests = scale.total_tests || 0;
    const currentAvgScore = scale.avg_score || 0;
    const currentAvgDuration = scale.avg_duration || 0;

    // 计算新的平均分
    const newAvgScore = ((currentAvgScore * currentTests) + score) / (currentTests + 1);
    
    // 计算新的平均时长
    const newAvgDuration = ((currentAvgDuration * currentTests) + duration) / (currentTests + 1);

    // 统计不同用户数
    const totalUsers = await TestRecord.count({
      where: {
        scale_id: scaleId,
        is_deleted: 0
      },
      distinct: true,
      col: 'user_id'
    });

    await scale.update({
      total_tests: currentTests + 1,
      total_users: totalUsers,
      avg_score: parseFloat(newAvgScore.toFixed(2)),
      avg_duration: Math.round(newAvgDuration)
    });
  } catch (error) {
    console.error('更新量表统计失败:', error);
  }
}

/**
 * 获取测试记录详情
 * @param {number} testRecordId - 测试记录ID
 * @param {number} userId - 用户ID（用于权限验证）
 * @returns {Promise<Object>} 测试记录详情
 */
async function getTestRecord(testRecordId, userId) {
  try {
    const record = await TestRecord.findOne({
      where: {
        id: testRecordId,
        user_id: userId,
        is_deleted: 0
      },
      include: [{
        model: Scale,
        as: 'scale',
        attributes: ['id', 'name', 'code', 'scale_type', 'cover_image']
      }]
    });

    if (!record) {
      throw new Error('测试记录不存在');
    }

    return {
      id: record.id,
      userId: record.user_id,
      scaleId: record.scale_id,
      answers: record.answers,
      totalScore: record.total_score,
      scorePercentage: record.score_percentage ? parseFloat(record.score_percentage) : 0,
      resultLevel: record.score_level,  // 使用score_level
      dimensionScores: record.dimension_scores,
      testDuration: record.duration,  // 使用duration
      completionRate: record.completion_rate ? parseFloat(record.completion_rate) : 0,
      isCompleted: record.is_completed === 1,
      createdAt: record.created_at,
      scale: record.scale ? {
        id: record.scale.id,
        name: record.scale.name,
        code: record.scale.code,
        scaleType: record.scale.scale_type,
        coverImage: record.scale.cover_image
      } : null
    };
  } catch (error) {
    console.error('获取测试记录失败:', error);
    throw error;
  }
}

/**
 * 获取测试报告
 * @param {number} reportId - 测试记录ID
 * @param {number} userId - 用户ID（用于权限验证）
 * @returns {Promise<Object>} 测试报告
 */
async function getTestReport(reportId, userId) {
  try {
    // 查询测试记录及关联的量表信息
    const record = await TestRecord.findOne({
      where: {
        id: reportId,
        user_id: userId,
        is_deleted: 0
      },
      include: [{
        model: Scale,
        as: 'scale',
        attributes: ['id', 'name', 'code', 'scale_type', 'description', 'scoring_rules', 'interpretation_template']
      }]
    });

    if (!record) {
      throw new Error('测试报告不存在');
    }

    if (record.is_completed !== 1) {
      throw new Error('测试未完成，无法生成报告');
    }

    const scale = record.scale;

    // 1. 基本信息
    const baseInfo = {
      id: record.id,
      scaleId: scale.id,
      scaleName: scale.name,
      scaleType: scale.scale_type,
      completedAt: record.end_time,
      duration: record.duration
    };

    // 2. 得分信息
    // 计算最大分数（从量表题目中获取）
    const questions = await Question.findAll({
      where: {
        scale_id: scale.id,
        is_deleted: 0
      }
    });
    
    let maxScore = 0;
    questions.forEach(q => {
      if (q.options && Array.isArray(q.options) && q.options.length > 0) {
        maxScore += Math.max(...q.options.map(opt => opt.score || 0));
      }
    });
    
    const scoreInfo = {
      totalScore: record.total_score,
      maxScore: maxScore,
      scoreLevel: record.score_level,
      scorePercentage: record.score_percentage ? parseFloat(record.score_percentage) : 0,
      dimensionScores: record.dimension_scores || {}
    };

    // 3. AI分析结果（优先使用）
    let aiAnalysis = null;
    if (record.ai_analysis) {
      const ai = record.ai_analysis;
      aiAnalysis = {
        keywords: ai.keywords || [],
        sentiment: ai.sentiment || 'neutral',
        sentimentScore: ai.sentimentScore || 0,
        riskLevel: ai.riskLevel || 'low',
        interpretation: ai.interpretation || '',
        deepAnalysis: ai.deepAnalysis || '',
        suggestions: ai.suggestions || []
      };
    }

    // 4. 生成解读文本 - 优先使用AI分析的解读
    let interpretation = '您的测试结果已生成。';
    
    // 优先使用AI分析的解读
    if (aiAnalysis && aiAnalysis.interpretation) {
      interpretation = aiAnalysis.interpretation;
    } else if (scale.interpretation_template && scale.interpretation_template.templates) {
      const templates = scale.interpretation_template.templates;
      const levelTemplate = templates.find(t => t.level === record.score_level);
      if (levelTemplate && levelTemplate.text) {
        interpretation = levelTemplate.text;
      }
    } else if (scale.scoring_rules && scale.scoring_rules.levels) {
      const level = scale.scoring_rules.levels.find(l => l.level === record.score_level);
      if (level && level.description) {
        interpretation = level.description;
      }
    } else {
      // 如果都没有，根据得分百分比生成默认解读
      const percentage = scoreInfo.scorePercentage;
      const defaultResult = getDefaultResultByPercentage(percentage, scale.name);
      interpretation = defaultResult.description;
    }

    // 5. 风险评估 - 优先使用AI分析的风险等级，否则根据得分百分比计算
    const percentage = scoreInfo.scorePercentage;
    const riskLevel = aiAnalysis && aiAnalysis.riskLevel ? aiAnalysis.riskLevel : (
      percentage >= 70 ? 'high' :
      percentage >= 40 ? 'medium' : 'low'
    );

    // 6. 风险因素（从AI分析的关键词中提取）
    const riskFactors = aiAnalysis && aiAnalysis.keywords ? aiAnalysis.keywords.slice(0, 3) : [];

    // 7. 是否需要干预
    const needIntervention = riskLevel === 'high' || percentage >= 70;

    // 8. 组装完整报告
    const report = {
      ...baseInfo,
      ...scoreInfo,
      interpretation,
      aiAnalysis,
      riskLevel,
      riskFactors,
      needIntervention
    };

    return report;
  } catch (error) {
    console.error('获取测试报告失败:', error);
    throw error;
  }
}

/**
 * 生成建议（基于风险等级和得分百分比）
 * @param {string} riskLevel - 风险等级 (high/medium/low)
 * @param {number} scorePercentage - 分数百分比
 * @returns {Array<string>} 建议列表
 */
function generateSuggestions(riskLevel, scorePercentage) {
  const suggestions = [];
  
  // 高风险或高分（≥70%）
  if (riskLevel === 'high' || scorePercentage >= 70) {
    suggestions.push('强烈建议尽快预约专业心理咨询师或心理医生');
    suggestions.push('如有紧急情况，请拨打心理援助热线：400-161-9995 或 12320-5');
    suggestions.push('尽量保持规律作息，保证充足睡眠，避免熬夜');
    suggestions.push('适当进行轻度运动，如散步、瑜伽，有助于缓解情绪');
    suggestions.push('尝试与信任的亲友倾诉，不要独自承受压力');
  } 
  // 中等风险或中等分数（40%-70%）
  else if (riskLevel === 'medium' || scorePercentage >= 40) {
    suggestions.push('建议密切关注自己的情绪变化，必要时寻求专业帮助');
    suggestions.push('尝试与朋友或家人交流，分享你的感受');
    suggestions.push('保持规律的作息时间，每天保证7-8小时睡眠');
    suggestions.push('学习一些放松技巧，如深呼吸、冥想、渐进式肌肉放松');
    suggestions.push('适当减少工作压力，给自己留出休息和娱乐的时间');
  } 
  // 低风险或低分（<40%）
  else {
    suggestions.push('继续保持良好的心理状态和生活习惯');
    suggestions.push('定期进行心理自评，关注自身心理健康变化');
    suggestions.push('保持积极乐观的生活态度，培养正向思维');
    suggestions.push('发展兴趣爱好，丰富业余生活，建立社交支持网络');
    suggestions.push('适度运动，保持身心健康，预防心理问题的发生');
  }
  
  return suggestions;
}

/**
 * 生成分析文本（用于没有开放式答题时的AI分析）
 * @param {Object} scale - 量表信息
 * @param {Object} scoringResult - 评分结果
 * @param {Object} resultInfo - 结果解读
 * @returns {string} 分析文本
 */
function generateAnalysisText(scale, scoringResult, resultInfo) {
  const { totalScore, scorePercentage } = scoringResult;
  const { level, description } = resultInfo;
  
  let text = `用户完成了${scale.name}测试，`;
  text += `总分为${totalScore}分（${scorePercentage.toFixed(1)}%），`;
  text += `评级为${level}。`;
  
  if (description) {
    text += ` ${description}`;
  }
  
  // 根据分数添加倾向描述
  if (scorePercentage >= 70) {
    text += ' 测试结果显示出较高程度的心理压力或情绪困扰，建议寻求专业帮助。';
  } else if (scorePercentage >= 40) {
    text += ' 测试结果显示有一定程度的心理压力，建议关注自己的情绪变化。';
  } else {
    text += ' 测试结果显示心理状态整体良好，请继续保持。';
  }
  
  return text;
}

/**
 * 根据结果等级确定情感倾向
 * @param {string} level - 结果等级
 * @returns {string} 情感倾向
 */
function determineSentiment(level) {
  const levelLower = (level || '').toLowerCase();
  
  // 负面情感：严重、重度、高压力、极高
  if (levelLower.includes('严重') || levelLower.includes('重度') || 
      levelLower.includes('高压力') || levelLower.includes('极高') || 
      levelLower.includes('high') || levelLower.includes('severe')) {
    return 'negative';
  }
  // 中性情感：中度、中等压力
  if (levelLower.includes('中度') || levelLower.includes('中等') || 
      levelLower.includes('medium') || levelLower.includes('moderate')) {
    return 'neutral';
  }
  // 正面情感：轻度、低压力、正常、良好
  if (levelLower.includes('轻度') || levelLower.includes('低压力') || 
      levelLower.includes('正常') || levelLower.includes('良好') || 
      levelLower.includes('low') || levelLower.includes('normal') || 
      levelLower.includes('good')) {
    return 'positive';
  }
  
  return 'neutral';
}

/**
 * 根据结果等级计算情感分数
 * @param {string} level - 结果等级
 * @returns {number} 情感分数 (0-1)
 */
function calculateSentimentFromLevel(level) {
  const sentiment = determineSentiment(level);
  
  const scoreMap = {
    'positive': 0.7,
    'neutral': 0.5,
    'negative': 0.3
  };
  
  return scoreMap[sentiment] || 0.5;
}

/**
 * 将结果等级映射到风险等级
 * @param {string} level - 结果等级
 * @returns {string} 风险等级
 */
function mapLevelToRisk(level) {
  const levelLower = (level || '').toLowerCase();
  
  // 高风险：严重、重度、中重度、高压力、极高
  if (levelLower.includes('严重') || levelLower.includes('重度') || 
      levelLower.includes('中重度') || levelLower.includes('高压力') || 
      levelLower.includes('极高') || levelLower.includes('high') || 
      levelLower.includes('severe') || levelLower.includes('critical')) {
    return 'high';
  }
  // 中风险：中度、中等压力、模糊、偏低、需要关注
  if (levelLower.includes('中度') || levelLower.includes('中等') || 
      levelLower.includes('medium') || levelLower.includes('moderate') ||
      levelLower.includes('模糊') || levelLower.includes('偏低') ||
      (levelLower.includes('一般') && !levelLower.includes('良好'))) {
    return 'medium';
  }
  // 低风险：轻度、低压力、正常、良好、明确、突出、优秀
  if (levelLower.includes('轻度') || levelLower.includes('低压力') || 
      levelLower.includes('正常') || levelLower.includes('良好') || 
      levelLower.includes('low') || levelLower.includes('normal') || 
      levelLower.includes('good') || levelLower.includes('明确') ||
      levelLower.includes('突出') || levelLower.includes('优秀') ||
      levelLower.includes('初现')) {
    return 'low';
  }
  
  return 'low';
}

module.exports = {
  submitTest,
  getTestRecord,
  getTestReport
};
