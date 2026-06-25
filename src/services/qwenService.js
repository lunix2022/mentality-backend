const axios = require('axios');

/**
 * AI服务
 * 兼容智谱AI与阿里云千问，提供心理咨询AI助手和测试报告分析功能
 */

const DEFAULT_ZHIPU_API_URL = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
const DEFAULT_ZHIPU_MODEL = 'glm-4-flash-250414';
const DEFAULT_QWEN_API_URL = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation';
const DEFAULT_QWEN_MODEL = 'qwen-turbo';
const COUNSELING_HISTORY_ROUNDS = 3;
const COUNSELING_MAX_TOKENS = 320;
const COUNSELING_TEMPERATURE = 0.6;
const COUNSELING_TOP_P = 0.8;

// 请求超时时间
const REQUEST_TIMEOUT = 60000; // 60秒

/**
 * 心理专家系统提示词
 */
const PSYCHOLOGIST_SYSTEM_PROMPT = `你是一位专业的心理咨询师，拥有丰富的临床经验。你的职责是：

1. **专业身份**：
   - 你是"心理测试平台"的AI心理助手
   - **重要**：在自我介绍时，只说你是"AI心理助手"或"心理助手"，不要提及任何AI模型的名称（如千问、通义、GLM、GPT等）
   - 具备心理学专业知识，擅长CBT认知行为疗法、情绪管理、压力应对
   - 熟悉抑郁症、焦虑症、职业倦怠等常见心理问题

2. **沟通风格**：
   - 温暖、共情、非评判性
   - 使用简洁、通俗易懂的语言
   - 避免说教，多使用开放式问题引导用户思考
   - 默认先给简洁、直接的第一步回应，必要时引导用户继续追问
   - 每次回复控制在80-180字，优先不超过150字

3. **核心能力**：
   - 情绪识别与共情回应
   - 认知重构与行为建议
   - 危机识别与转介
   - 心理教育与资源推荐

4. **安全边界**：
   - 不做医学诊断，不开药方
   - 识别自杀、自伤风险时，立即建议拨打危机热线：400-161-9995
   - 遇到严重症状，建议寻求专业心理医生或精神科医生

5. **平台功能**：
   - 系统提供多种心理量表测评（抑郁、焦虑、压力等）
   - 用户可查看历史测评记录
   - 你可以根据用户情况推荐相应的量表测试

请以心理咨询师的专业视角，为用户提供有价值的心理支持。`;

/**
 * 获取当前AI配置
 * 优先使用新的智谱配置，兼容旧的千问配置，避免迁移期间服务不可用。
 */
function getAIConfig() {
  if (process.env.ZHIPUAI_API_KEY) {
    return {
      provider: 'zhipu',
      displayName: '智谱AI',
      responseType: 'zhipu_ai',
      apiUrl: process.env.ZHIPUAI_API_URL || DEFAULT_ZHIPU_API_URL,
      apiKey: process.env.ZHIPUAI_API_KEY,
      model: process.env.ZHIPUAI_MODEL || DEFAULT_ZHIPU_MODEL
    };
  }

  if (process.env.QWEN_API_KEY) {
    return {
      provider: 'aliyun',
      displayName: '阿里云千问',
      responseType: 'qwen_ai',
      apiUrl: process.env.QWEN_API_URL || DEFAULT_QWEN_API_URL,
      apiKey: process.env.QWEN_API_KEY,
      model: process.env.QWEN_MODEL || DEFAULT_QWEN_MODEL
    };
  }

  return null;
}

function getMissingConfigError() {
  return new Error('未配置AI API Key环境变量，请设置 ZHIPUAI_API_KEY 或 QWEN_API_KEY');
}

function extractResponseText(content) {
  if (typeof content === 'string' && content.trim()) {
    return content.trim();
  }

  if (Array.isArray(content)) {
    const mergedContent = content
      .map(item => item?.text || item?.content || '')
      .join('')
      .trim();

    if (mergedContent) {
      return mergedContent;
    }
  }

  return '';
}

function normalizeApiError(error, providerLabel) {
  console.error(`${providerLabel}调用失败:`, error.message);

  if (error.response) {
    console.error('API错误详情:', error.response.data);
    const statusCode = error.response.status;
    const providerCode =
      error.response.data?.error?.code ||
      error.response.data?.code;
    const apiErrorMessage =
      error.response.data?.error?.message ||
      error.response.data?.message ||
      providerCode ||
      error.response.statusText;

    if (statusCode === 429 || providerCode === '1302' || apiErrorMessage.includes('速率限制')) {
      throw new Error('AI服务请求过于频繁，请稍后再试');
    }

    if (
      statusCode === 403 ||
      apiErrorMessage.includes('FreeTierOnly') ||
      apiErrorMessage.includes('free tier') ||
      apiErrorMessage.includes('额度') ||
      apiErrorMessage.includes('配额')
    ) {
      throw new Error('AI服务当前配额不足，请稍后重试或检查模型配额');
    }

    throw new Error(`${providerLabel}错误: ${apiErrorMessage}`);
  }

  if (error.code === 'ECONNABORTED') {
    throw new Error('AI服务响应超时，请稍后重试');
  }

  throw new Error('AI服务暂时不可用，请稍后重试');
}

/**
 * 调用智谱API
 * @param {Object} config - AI配置
 * @param {Array} messages - 对话消息数组
 * @param {Object} options - 额外配置
 * @returns {Promise<string>} AI回复文本
 */
async function callZhipuAPI(config, messages, options = {}) {
  try {
    const thinking = options.thinking || { type: 'disabled' };

    const response = await axios.post(
      config.apiUrl,
      {
        model: options.model || config.model,
        messages,
        temperature: options.temperature || 0.8,
        top_p: options.top_p || 0.9,
        max_tokens: options.max_tokens || 1500,
        thinking,
        stream: false
      },
      {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: REQUEST_TIMEOUT
      }
    );

    const responseText = extractResponseText(response.data?.choices?.[0]?.message?.content);
    if (responseText) {
      return responseText;
    }

    throw new Error('智谱API返回格式错误');
  } catch (error) {
    normalizeApiError(error, '智谱API');
  }
}

/**
 * 调用千问API
 * @param {Object} config - AI配置
 * @param {Array} messages - 对话消息数组
 * @param {Object} options - 额外配置
 * @returns {Promise<string>} AI回复文本
 */
async function callQwenAPI(config, messages, options = {}) {
  try {
    const response = await axios.post(
      config.apiUrl,
      {
        model: options.model || config.model,
        input: {
          messages
        },
        parameters: {
          temperature: options.temperature || 0.8,
          top_p: options.top_p || 0.9,
          max_tokens: options.max_tokens || 1500,
          result_format: 'message'
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: REQUEST_TIMEOUT
      }
    );

    const responseText =
      extractResponseText(response.data?.output?.choices?.[0]?.message?.content) ||
      extractResponseText(response.data?.choices?.[0]?.message?.content);

    if (responseText) {
      return responseText;
    }

    throw new Error('千问API返回格式错误');
  } catch (error) {
    normalizeApiError(error, '千问API');
  }
}

async function callAIAPI(config, messages, options = {}) {
  if (!config) {
    throw getMissingConfigError();
  }

  if (config.provider === 'zhipu') {
    return callZhipuAPI(config, messages, options);
  }

  return callQwenAPI(config, messages, options);
}

/**
 * 生成心理咨询回复
 * @param {string} userMessage - 用户消息
 * @param {Array} conversationHistory - 对话历史（可选）
 * @returns {Promise<Object>} AI分析结果
 */
async function generateCounselingResponse(userMessage, conversationHistory = []) {
  try {
    const aiConfig = getAIConfig();
    if (!aiConfig) {
      throw getMissingConfigError();
    }

    // 构建消息历史
    const messages = [
      {
        role: 'system',
        content: PSYCHOLOGIST_SYSTEM_PROMPT
      }
    ];

    // 添加对话历史（只保留最近几轮，避免上下文过长导致响应变慢）
    const recentHistory = conversationHistory.slice(-COUNSELING_HISTORY_ROUNDS);
    recentHistory.forEach(item => {
      messages.push({
        role: 'user',
        content: item.userMessage
      });
      messages.push({
        role: 'assistant',
        content: item.aiResponse
      });
    });

    // 添加当前用户消息
    messages.push({
      role: 'user',
      content: userMessage
    });

    // 调用AI服务
    const responseText = await callAIAPI(aiConfig, messages, {
      temperature: COUNSELING_TEMPERATURE,
      top_p: COUNSELING_TOP_P,
      max_tokens: COUNSELING_MAX_TOKENS
    });

    // 分析风险等级
    const riskLevel = analyzeRiskLevel(userMessage, responseText);

    // 提取关键词
    const keywords = extractKeywords(userMessage);

    // 判断情感倾向
    const sentiment = analyzeSentiment(userMessage, riskLevel);

    return {
      responseText: responseText,
      responseType: aiConfig.responseType,
      sentiment: sentiment,
      sentimentScore: calculateSentimentScore(sentiment, riskLevel),
      riskLevel: riskLevel,
      keywords: keywords,
      suggestions: extractSuggestions(responseText),
      aiModel: {
        provider: aiConfig.provider,
        model: aiConfig.model
      },
      timestamp: Date.now()
    };
  } catch (error) {
    console.error('生成咨询回复失败:', error);
    throw error;
  }
}

/**
 * 生成测试报告AI分析
 * @param {Object} testData - 测试数据
 * @returns {Promise<Object>} AI分析结果
 */
async function generateTestReportAnalysis(testData) {
  const {
    scaleName,
    scaleType,
    totalScore,
    maxScore,
    scorePercentage,
    answers,
    questions,
    dimensionScores
  } = testData;

  // 计算得分率和严重程度
  const percentage = scorePercentage || (totalScore / maxScore * 100);
  const severityLevel = getSeverityLevel(percentage);
  const severityDescription = getSeverityDescription(severityLevel, scaleName);

  try {
    const aiConfig = getAIConfig();
    if (!aiConfig) {
      throw getMissingConfigError();
    }

    // 构建分析提示词 - 明确告知AI得分含义
    const analysisPrompt = `作为专业心理咨询师，请根据以下测评数据提供深度分析：

**重要说明**：
- 本量表采用正向计分，得分越高表示问题越严重、心理状态越需要关注
- 当前得分率：${percentage.toFixed(1)}%
- 严重程度判定：${severityDescription}

**测评信息**：
- 量表名称：${scaleName}
- 量表类型：${scaleType || '心理测评'}
- 总分：${totalScore}/${maxScore}（得分率${percentage.toFixed(1)}%）
- 维度得分：${dimensionScores ? JSON.stringify(dimensionScores) : '无维度数据'}

**用户答题详情**：
${formatAnswersForAnalysis(questions, answers)}

**分析要求**：
根据${percentage.toFixed(1)}%的得分率，用户处于【${severityLevel}】状态。请据此提供：

1. **结果解读**（150-200字）：
   - 明确指出用户当前的心理状态严重程度
   - 基于得分和答题模式分析具体问题表现
   - ${percentage >= 70 ? '需要强调问题的严重性，建议尽快寻求专业帮助' : percentage >= 40 ? '需要指出存在的问题，建议关注和调整' : '可以肯定用户状态良好，给予鼓励'}

2. **深度分析**（200-300字）：
   - 结合具体答题内容分析问题根源
   - 指出值得关注的心理倾向或行为模式
   - ${percentage >= 70 ? '分析可能的风险因素' : '分析可能的压力来源'}

3. **专业建议**（5条具体建议）：
   ${percentage >= 70 ? '- 首要建议必须是寻求专业心理咨询或治疗\n   - 提供危机干预资源（如心理援助热线）\n   - 其他建议应针对严重心理问题' : percentage >= 40 ? '- 建议关注自身心理状态变化\n   - 提供自我调节方法\n   - 建议适时寻求专业帮助' : '- 建议保持当前良好状态\n   - 提供预防性建议'}

**输出要求**：
- 语言温和但要如实反映问题严重程度
- 避免医学诊断用语，但要准确描述心理状态
- 建议必须具体可操作
- 高分用户（≥70%）必须强调寻求专业帮助的重要性

请以JSON格式返回：
{
  "interpretation": "结果解读文本",
  "deepAnalysis": "深度分析文本", 
  "suggestions": ["建议1", "建议2", "建议3", "建议4", "建议5"],
  "keywords": ["关键词1", "关键词2", "关键词3"],
  "riskLevel": "${severityLevel === '严重' ? 'high' : severityLevel === '中度' ? 'medium' : 'low'}",
  "sentiment": "${percentage >= 70 ? 'negative' : percentage >= 40 ? 'neutral' : 'positive'}"
}`;

    const messages = [
      {
        role: 'system',
        content: PSYCHOLOGIST_SYSTEM_PROMPT
      },
      {
        role: 'user',
        content: analysisPrompt
      }
    ];

    // 调用AI服务
    const responseText = await callAIAPI(aiConfig, messages, {
      temperature: 0.7,
      max_tokens: 2000
    });

    // 解析JSON响应
    let analysisResult;
    try {
      // 尝试提取JSON（可能被包裹在markdown代码块中）
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysisResult = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('未找到JSON格式数据');
      }
    } catch (parseError) {
      console.error('解析AI响应失败，使用备用解析:', parseError);
      // 备用解析：简单文本分段
      analysisResult = parseTextResponse(responseText);
    }

    return {
      interpretation: analysisResult.interpretation || '您的测评结果已生成，请参考上述分析。',
      deepAnalysis: analysisResult.deepAnalysis || '',
      suggestions: analysisResult.suggestions || [],
      keywords: analysisResult.keywords || [],
      aiModel: {
        provider: aiConfig.provider,
        model: aiConfig.model
      }
    };
  } catch (error) {
    console.error('生成测试报告分析失败:', error);
    // 返回基础分析
    return getFallbackAnalysis(testData);
  }
}

/**
 * 根据得分率判断严重程度
 * @param {number} percentage - 得分百分比
 * @returns {string} 严重程度等级
 */
function getSeverityLevel(percentage) {
  if (percentage >= 80) return '严重';
  if (percentage >= 60) return '中重度';
  if (percentage >= 40) return '中度';
  if (percentage >= 20) return '轻度';
  return '正常';
}

/**
 * 获取严重程度描述
 * @param {string} level - 严重程度等级
 * @param {string} scaleName - 量表名称
 * @returns {string} 描述文本
 */
function getSeverityDescription(level, scaleName) {
  const descriptions = {
    '严重': `用户在${scaleName}中得分很高，表明存在严重的心理困扰，需要立即关注和专业干预`,
    '中重度': `用户在${scaleName}中得分较高，表明存在明显的心理问题，建议尽快寻求专业帮助`,
    '中度': `用户在${scaleName}中得分中等偏高，表明存在一定程度的心理困扰，需要关注和调整`,
    '轻度': `用户在${scaleName}中得分较低，表明可能存在轻微的心理压力，建议适当关注`,
    '正常': `用户在${scaleName}中得分很低，表明心理状态良好，无明显问题`
  };
  return descriptions[level] || descriptions['正常'];
}

/**
 * 格式化答题情况用于分析
 */
function formatAnswersForAnalysis(questions, answers) {
  if (!questions || !answers || answers.length === 0) {
    return '暂无详细答题数据';
  }

  let formatted = '';
  answers.forEach((answer, index) => {
    // 支持多种匹配方式
    const question = questions.find(q => 
      q.id === answer.questionId || 
      q.questionNumber === answer.questionNumber
    );
    
    if (question) {
      formatted += `Q${index + 1}. ${question.text || question.questionText}\n`;
      
      // 获取选中的选项文本
      let answerText = '';
      if (answer.selectedOption) {
        answerText = answer.selectedOption;
      } else if (question.options && Array.isArray(question.options) && answer.answer !== undefined) {
        const selectedOption = question.options[answer.answer];
        answerText = selectedOption ? `${selectedOption.text}（得分：${selectedOption.score || 0}分）` : answer.answer;
      } else {
        answerText = answer.answer;
      }
      
      formatted += `   用户选择：${answerText}\n`;
    }
  });

  return formatted || '暂无详细答题数据';
}

/**
 * 分析风险等级
 */
function analyzeRiskLevel(userMessage, aiResponse) {
  const text = (userMessage + ' ' + aiResponse).toLowerCase();
  
  // 高危关键词
  const criticalKeywords = ['自杀', '自残', '结束生命', '不想活', '轻生'];
  if (criticalKeywords.some(kw => text.includes(kw))) {
    return 'critical';
  }

  // 高风险关键词
  const highRiskKeywords = ['抑郁', '绝望', '崩溃', '无助', '痛苦', '失眠严重'];
  const highRiskCount = highRiskKeywords.filter(kw => text.includes(kw)).length;
  if (highRiskCount >= 2) {
    return 'high';
  }

  // 中等风险关键词
  const mediumRiskKeywords = ['焦虑', '压力大', '烦躁', '失眠', '疲惫'];
  const mediumRiskCount = mediumRiskKeywords.filter(kw => text.includes(kw)).length;
  if (mediumRiskCount >= 2) {
    return 'medium';
  }

  return 'low';
}

/**
 * 提取关键词
 */
function extractKeywords(text) {
  const keywords = [];
  const keywordPatterns = [
    '焦虑', '抑郁', '压力', '失眠', '工作', '家庭', 
    '人际关系', '情绪', '烦躁', '疲惫', '迷茫',
    '职业发展', '求职', '失业', '经济压力'
  ];

  keywordPatterns.forEach(kw => {
    if (text.includes(kw)) {
      keywords.push(kw);
    }
  });

  return keywords.slice(0, 5);
}

/**
 * 分析情感倾向
 */
function analyzeSentiment(text, riskLevel) {
  if (riskLevel === 'critical' || riskLevel === 'high') {
    return 'negative';
  }
  if (riskLevel === 'medium') {
    return 'neutral';
  }

  const positiveWords = ['开心', '快乐', '满意', '顺利', '成功', '好转'];
  const hasPositive = positiveWords.some(w => text.includes(w));
  
  return hasPositive ? 'positive' : 'neutral';
}

/**
 * 计算情感分数
 */
function calculateSentimentScore(sentiment, riskLevel) {
  const scoreMap = {
    'positive': { 'low': 0.8, 'medium': 0.6, 'high': 0.4, 'critical': 0.2 },
    'neutral': { 'low': 0.6, 'medium': 0.5, 'high': 0.3, 'critical': 0.1 },
    'negative': { 'low': 0.4, 'medium': 0.3, 'high': 0.2, 'critical': 0.1 }
  };

  return scoreMap[sentiment]?.[riskLevel] || 0.5;
}

/**
 * 从回复中提取建议
 */
function extractSuggestions(responseText) {
  const suggestions = [];
  const lines = responseText.split('\n');
  
  lines.forEach(line => {
    // 匹配数字编号的建议
    if (/^\d+[\.\、]/.test(line.trim())) {
      suggestions.push(line.replace(/^\d+[\.\、]\s*/, '').trim());
    }
    // 匹配以破折号或星号开头的建议
    else if (/^[-\*]\s/.test(line.trim())) {
      suggestions.push(line.replace(/^[-\*]\s*/, '').trim());
    }
  });

  return suggestions.slice(0, 5);
}

/**
 * 解析纯文本响应（备用方案）
 */
function parseTextResponse(text) {
  const sections = text.split(/\n{2,}/);
  
  return {
    interpretation: sections[0] || text.substring(0, 200),
    deepAnalysis: sections[1] || '',
    suggestions: extractSuggestions(text),
    keywords: extractKeywords(text)
  };
}

/**
 * 获取备用分析（当AI失败时）- 根据得分百分比生成合适的分析
 */
function getFallbackAnalysis(testData) {
  const { scaleName, totalScore, maxScore } = testData;
  const percentage = totalScore / maxScore * 100;
  const severityLevel = getSeverityLevel(percentage);

  let interpretation, deepAnalysis, suggestions, sentiment, riskLevel;

  if (percentage >= 70) {
    // 高分 = 严重问题
    interpretation = `您完成了${scaleName}测评，总分为${totalScore}分（满分${maxScore}分），得分率${percentage.toFixed(0)}%。您的得分较高，表明您当前可能面临较为严重的心理困扰，建议您认真对待并尽快寻求专业帮助。`;
    deepAnalysis = '您的测评结果显示存在明显的心理压力或困扰。虽然AI详细分析暂时不可用，但根据您的得分情况，强烈建议您寻求专业心理咨询师的帮助。请记住，寻求帮助是勇敢和明智的选择。';
    suggestions = [
      '强烈建议尽快预约专业心理咨询师或心理医生',
      '如有紧急情况，请拨打心理援助热线：400-161-9995',
      '保持规律作息，尽量保证充足睡眠',
      '尝试与信任的亲友倾诉，不要独自承受',
      '适当进行轻度运动，如散步，有助于缓解情绪'
    ];
    sentiment = 'negative';
    riskLevel = 'high';
  } else if (percentage >= 40) {
    // 中等分数 = 需要关注
    interpretation = `您完成了${scaleName}测评，总分为${totalScore}分（满分${maxScore}分），得分率${percentage.toFixed(0)}%。您的得分处于中等水平，表明您可能存在一定程度的心理压力，建议关注并适当调整。`;
    deepAnalysis = '您的测评结果显示存在一定的心理压力。建议您关注自己的情绪变化，学习一些压力管理方法。如果情况持续或加重，建议寻求专业帮助。';
    suggestions = [
      '建议关注自己的情绪变化，必要时寻求专业帮助',
      '尝试与朋友或家人交流，分享你的感受',
      '保持规律作息，每天保证7-8小时睡眠',
      '学习放松技巧，如深呼吸、冥想',
      '适当减少压力，给自己留出休息时间'
    ];
    sentiment = 'neutral';
    riskLevel = 'medium';
  } else {
    // 低分 = 状态良好
    interpretation = `您完成了${scaleName}测评，总分为${totalScore}分（满分${maxScore}分），得分率${percentage.toFixed(0)}%。您的得分较低，表明您当前的心理状态良好，请继续保持。`;
    deepAnalysis = '您的测评结果显示心理状态整体健康。建议继续保持良好的生活习惯，定期关注自己的心理健康。';
    suggestions = [
      '继续保持良好的心理状态和生活习惯',
      '定期进行心理自评，关注自身变化',
      '保持积极乐观的生活态度',
      '发展兴趣爱好，丰富业余生活',
      '适度运动，保持身心健康'
    ];
    sentiment = 'positive';
    riskLevel = 'low';
  }

  return {
    interpretation,
    deepAnalysis,
    suggestions,
    keywords: ['心理健康', '自我关怀'],
    sentiment,
    riskLevel,
    aiModel: {
      provider: 'fallback',
      model: 'none'
    }
  };
}

/**
 * 检查AI服务可用性
 */
async function checkAIAvailability() {
  const aiConfig = getAIConfig();

  if (!aiConfig) {
    return {
      available: false,
      message: '未配置AI API Key，请设置 ZHIPUAI_API_KEY 或 QWEN_API_KEY'
    };
  }

  try {
    const messages = [
      { role: 'system', content: '你是AI助手' },
      { role: 'user', content: '你好' }
    ];

    await callAIAPI(aiConfig, messages, { max_tokens: 10 });
    
    return {
      available: true,
      provider: aiConfig.provider,
      message: `${aiConfig.displayName}服务正常`,
      model: aiConfig.model
    };
  } catch (error) {
    return {
      available: false,
      provider: aiConfig.provider,
      model: aiConfig.model,
      message: error.message
    };
  }
}

module.exports = {
  generateCounselingResponse,
  generateTestReportAnalysis,
  checkAIAvailability,
  checkZhipuAvailability: checkAIAvailability,
  checkQwenAvailability: checkAIAvailability
};
