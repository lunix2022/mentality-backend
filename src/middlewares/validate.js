const { validationResult, body, param, query } = require('express-validator');

/**
 * 参数验证中间件
 * 使用express-validator进行请求参数验证
 */

/**
 * 处理验证结果的中间件
 * 如果验证失败，返回400错误
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(err => ({
      field: err.path || err.param,
      message: err.msg,
      value: err.value
    }));

    return res.status(400).json({
      code: 400,
      message: '参数验证失败',
      data: {
        errors: errorMessages
      },
      timestamp: Date.now()
    });
  }
  
  next();
};

/**
 * 通用验证规则
 */
const validationRules = {
  // ID验证
  id: param('id')
    .isInt({ min: 1 })
    .withMessage('ID必须是正整数'),

  // 分页参数验证
  pagination: [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('页码必须是正整数')
      .toInt(),
    query('pageSize')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('每页数量必须在1-100之间')
      .toInt()
  ],

  // 微信登录验证
  wechatLogin: [
    body('code')
      .notEmpty()
      .withMessage('微信登录凭证不能为空')
      .isString()
      .withMessage('code必须是字符串'),
    body('userInfo')
      .optional()
      .isObject()
      .withMessage('用户信息必须是对象'),
    body('userInfo.nickName')
      .optional()
      .isString()
      .withMessage('昵称必须是字符串')
      .isLength({ max: 100 })
      .withMessage('昵称长度不能超过100个字符'),
    body('userInfo.avatarUrl')
      .optional()
      .isString()
      .withMessage('头像URL必须是字符串')
  ],

  // 管理员登录验证
  adminLogin: [
    body('username')
      .notEmpty()
      .withMessage('用户名不能为空')
      .isString()
      .withMessage('用户名必须是字符串')
      .isLength({ min: 3, max: 50 })
      .withMessage('用户名长度必须在3-50个字符之间'),
    body('password')
      .notEmpty()
      .withMessage('密码不能为空')
      .isString()
      .withMessage('密码必须是字符串')
      .isLength({ min: 6 })
      .withMessage('密码长度不能少于6个字符')
  ],

  // 用户信息更新验证
  updateUserProfile: [
    body('nickname')
      .optional()
      .isString()
      .withMessage('昵称必须是字符串')
      .isLength({ min: 2, max: 100 })
      .withMessage('昵称长度必须在2-100个字符之间'),
    body('avatarUrl')
      .optional()
      .isString()
      .withMessage('头像URL必须是字符串'),
    body('avatar_url')
      .optional()
      .isString()
      .withMessage('头像URL必须是字符串'),
    body('gender')
      .optional()
      .isInt({ min: 0, max: 2 })
      .withMessage('性别必须是0-2之间的整数'),
    body('phone')
      .optional()
      .custom((value) => {
        if (value === '' || value === null) return true;
        return /^1[3-9]\d{9}$/.test(value);
      })
      .withMessage('手机号格式不正确'),
    body('bio')
      .optional()
      .isString()
      .withMessage('个人简介必须是字符串')
      .isLength({ max: 500 })
      .withMessage('个人简介长度不能超过500个字符'),
    body('age_range')
      .optional()
      .isString()
      .withMessage('年龄段必须是字符串')
      .isIn(['18-25', '26-30', '31-40', '41-50', '50+'])
      .withMessage('年龄段格式不正确'),
    body('employment_status')
      .optional()
      .isString()
      .withMessage('就业状态必须是字符串')
      .isIn(['unemployed', 'job_seeking', 'employed', 'other'])
      .withMessage('就业状态格式不正确')
  ],

  // 量表ID验证
  scaleId: param('scaleId')
    .isInt({ min: 1 })
    .withMessage('量表ID必须是正整数')
    .toInt(),

  // 测试提交验证
  submitTest: [
    body('scaleId')
      .notEmpty()
      .withMessage('量表ID不能为空')
      .isInt({ min: 1 })
      .withMessage('量表ID必须是正整数'),
    body('answers')
      .notEmpty()
      .withMessage('答案数据不能为空')
      .isArray({ min: 1 })
      .withMessage('答案必须是非空数组'),
    body('startTime')
      .notEmpty()
      .withMessage('开始时间不能为空')
      .isISO8601()
      .withMessage('开始时间格式不正确'),
    body('endTime')
      .notEmpty()
      .withMessage('结束时间不能为空')
      .isISO8601()
      .withMessage('结束时间格式不正确')
  ],

  // 邮箱验证
  email: body('email')
    .optional()
    .isEmail()
    .withMessage('邮箱格式不正确')
    .normalizeEmail(),

  // 手机号验证（中国大陆）
  phone: body('phone')
    .optional()
    .matches(/^1[3-9]\d{9}$/)
    .withMessage('手机号格式不正确'),

  // 日期范围验证
  dateRange: [
    query('startDate')
      .optional()
      .isISO8601()
      .withMessage('开始日期格式不正确'),
    query('endDate')
      .optional()
      .isISO8601()
      .withMessage('结束日期格式不正确')
  ],

  // 状态验证
  status: query('status')
    .optional()
    .isIn(['0', '1', '2'])
    .withMessage('状态值无效'),

  // 排序验证
  sort: [
    query('sortBy')
      .optional()
      .isString()
      .withMessage('排序字段必须是字符串'),
    query('order')
      .optional()
      .isIn(['asc', 'desc', 'ASC', 'DESC'])
      .withMessage('排序方向必须是asc或desc')
  ]
};

/**
 * 验证中间件工厂函数
 * @param {Array} validations - 验证规则数组
 * @returns {Array} 包含验证规则和错误处理的中间件数组
 */
const validate = (validations) => {
  return [
    ...(Array.isArray(validations) ? validations : [validations]),
    handleValidationErrors
  ];
};

module.exports = {
  handleValidationErrors,
  validationRules,
  validate,
  // 导出express-validator的常用方法，方便使用
  body,
  param,
  query
};
