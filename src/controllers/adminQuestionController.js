const { Question, Scale } = require('../models');
const { Op } = require('sequelize');

/**
 * 管理员题目管理控制器
 * 处理题目管理相关的HTTP请求
 */

/**
 * 获取量表题目列表
 * GET /api/admin/scales/:scaleId/questions
 */
async function getQuestions(req, res) {
  try {
    const scaleId = parseInt(req.params.scaleId);

    // 验证参数
    if (isNaN(scaleId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的量表ID',
        timestamp: Date.now()
      });
    }

    // 验证量表是否存在
    const scale = await Scale.findOne({
      where: {
        id: scaleId,
        is_deleted: 0
      }
    });

    if (!scale) {
      return res.status(404).json({
        code: 404,
        message: '量表不存在',
        timestamp: Date.now()
      });
    }

    // 获取题目列表
    const questions = await Question.findAll({
      where: {
        scale_id: scaleId,
        is_deleted: 0
      },
      order: [['question_number', 'ASC']]
    });

    // 格式化返回数据
    const list = questions.map(q => ({
      id: q.id,
      questionNumber: q.question_number,
      questionText: q.question_text,
      questionType: q.question_type,
      options: q.options,
      dimension: q.dimension,
      dimensionCode: q.dimension_code,
      reverseScore: q.reverse_score,
      isRequired: q.is_required,
      createdAt: q.created_at,
      updatedAt: q.updated_at
    }));

    res.json({
      code: 200,
      message: 'success',
      data: {
        scaleId,
        scaleName: scale.name,
        totalQuestions: list.length,
        list
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('获取题目列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取题目列表失败',
      timestamp: Date.now()
    });
  }
}

/**
 * 批量导入题目
 * POST /api/admin/scales/:scaleId/questions/import
 */
async function importQuestions(req, res) {
  try {
    const scaleId = parseInt(req.params.scaleId);
    const { questions } = req.body;

    // 验证参数
    if (isNaN(scaleId)) {
      return res.status(400).json({
        code: 400,
        message: '无效的量表ID',
        timestamp: Date.now()
      });
    }

    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({
        code: 400,
        message: 'questions为必需参数且不能为空',
        timestamp: Date.now()
      });
    }

    // 验证量表是否存在
    const scale = await Scale.findOne({
      where: {
        id: scaleId,
        is_deleted: 0
      }
    });

    if (!scale) {
      return res.status(404).json({
        code: 404,
        message: '量表不存在',
        timestamp: Date.now()
      });
    }

    // 验证题目数据
    const errors = [];
    questions.forEach((q, index) => {
      // 兼容多种题号字段名：questionNumber, sortOrder, id
      const questionNumber = q.questionNumber || q.sortOrder || q.id || (index + 1);
      
      if (!questionNumber) {
        errors.push(`第${index + 1}个题目缺少题号`);
      }
      if (!q.questionText || q.questionText.trim() === '') {
        errors.push(`第${index + 1}个题目缺少questionText`);
      }
      if (!q.questionType) {
        errors.push(`第${index + 1}个题目缺少questionType`);
      }
      // 单选和多选题必须有选项
      if (['single', 'multiple'].includes(q.questionType)) {
        if (!q.options || !Array.isArray(q.options) || q.options.length === 0) {
          errors.push(`第${index + 1}个题目是${q.questionType}类型，必须提供options`);
        }
      }
      
      // 将题号统一设置到questionNumber字段
      q.questionNumber = questionNumber;
    });

    if (errors.length > 0) {
      return res.status(400).json({
        code: 400,
        message: '题目数据验证失败',
        errors,
        timestamp: Date.now()
      });
    }

    // 开始导入题目
    const createdQuestions = [];
    
    for (const questionData of questions) {
      // 检查题号是否已存在
      const existing = await Question.findOne({
        where: {
          scale_id: scaleId,
          question_number: questionData.questionNumber,
          is_deleted: 0
        }
      });

      if (existing) {
        // 更新现有题目
        await existing.update({
          question_text: questionData.questionText,
          question_type: questionData.questionType,
          options: questionData.options || [],
          dimension: questionData.dimension || null,
          is_required: questionData.isRequired !== undefined ? questionData.isRequired : 1
        });
        createdQuestions.push(existing);
      } else {
        // 创建新题目
        const question = await Question.create({
          scale_id: scaleId,
          question_number: questionData.questionNumber,
          question_text: questionData.questionText,
          question_type: questionData.questionType,
          options: questionData.options || [],
          dimension: questionData.dimension || null,
          is_required: questionData.isRequired !== undefined ? questionData.isRequired : 1,
          is_deleted: 0
        });
        createdQuestions.push(question);
      }
    }

    // 更新量表的题目总数
    await scale.update({
      total_questions: await Question.count({
        where: {
          scale_id: scaleId,
          is_deleted: 0
        }
      })
    });

    res.status(201).json({
      code: 201,
      message: '题目导入成功',
      data: {
        scaleId,
        totalImported: createdQuestions.length,
        questions: createdQuestions.map(q => ({
          id: q.id,
          questionNumber: q.question_number,
          questionText: q.question_text,
          questionType: q.question_type
        }))
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('导入题目错误:', error);
    res.status(500).json({
      code: 500,
      message: '导入题目失败',
      timestamp: Date.now()
    });
  }
}

module.exports = {
  getQuestions,
  importQuestions
};
