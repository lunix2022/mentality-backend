const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const bcrypt = require('bcryptjs');

/**
 * User模型 - 用户表
 * 严格按照MySQL数据库设计文档定义
 * 用于存储微信小程序用户信息（脱敏存储OpenID）
 */
const User = sequelize.define('users', {
  // ========== 主键 ==========
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
    comment: '用户ID'
  },
  
  // ========== 账号信息 ==========
  username: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: '登录用户名（唯一）'
  },
  
  password_hash: {
    type: DataTypes.STRING(255),
    allowNull: true,
    comment: '密码哈希值（bcrypt加密）'
  },
  
  // ========== 微信信息(脱敏，可选) ==========
  openid_hash: {
    type: DataTypes.STRING(64),
    allowNull: true,  // 改为可选，支持非微信登录
    comment: '微信OpenID的SHA-256哈希值(脱敏存储)'
  },
  
  unionid_hash: {
    type: DataTypes.STRING(64),
    allowNull: true,
    comment: '微信UnionID的SHA-256哈希值(预留,支持多应用互通)'
  },
  
  // ========== 基本信息 ==========
  nickname: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '用户昵称'
  },
  
  avatar_url: {
    type: DataTypes.TEXT('long'),
    allowNull: true,
    comment: '用户头像（base64编码或URL）'
  },
  
  // ========== 用户属性 ==========
  gender: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '性别: 0-未知, 1-男, 2-女'
  },
  
  phone: {
    type: DataTypes.STRING(20),
    allowNull: true,
    comment: '手机号'
  },
  
  bio: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '个人简介'
  },
  
  age_range: {
    type: DataTypes.STRING(20),
    allowNull: true,
    comment: '年龄段: 18-25, 26-30, 31-40, 41-50, 50+'
  },
  
  employment_status: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: '就业状态: unemployed-失业, job_seeking-求职中, employed-已就业, other-其他'
  },
  
  // ========== 扩展字段(JSON存储,支持灵活扩展) ==========
  user_tags: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '用户标签(JSON数组): ["高风险用户", "长期失业", "焦虑倾向"],支持后续添加任意标签'
  },
  
  // ========== 统计数据(冗余字段,优化查询) ==========
  total_tests: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '总测试次数'
  },
  
  last_test_at: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '最后测试时间'
  },
  
  test_count_month: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '本月测试次数(用于限流控制)'
  },
  
  // ========== 用户状态 ==========
  status: {
    type: DataTypes.TINYINT,
    defaultValue: 1,
    comment: '用户状态: 0-禁用, 1-正常, 2-风险用户(需特别关注)'
  },
  
  risk_level: {
    type: DataTypes.STRING(20),
    defaultValue: 'low',
    comment: '综合风险等级: low-低风险, medium-中风险, high-高风险, critical-严重'
  },
  
  // ========== 隐私与合规 ==========
  privacy_agreement: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '是否同意隐私协议: 0-未同意, 1-已同意'
  },
  
  privacy_agreement_at: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '同意隐私协议的时间'
  },
  
  data_usage_consent: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '是否同意数据用于AI分析: 0-未同意, 1-已同意'
  },
  
  // ========== 通用扩展字段(预留) ==========
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '元数据(JSON对象): 存储其他动态属性,如{"device": "iOS", "region": "北京", "referrer": "朋友推荐"}'
  },
  
  extra_data: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '额外数据字段(预留未来扩展)'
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
  tableName: 'users',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  paranoid: false,
  indexes: [
    // 暂时移除所有索引定义，避免超过MySQL 64索引限制
    // 必要的索引将通过SQL脚本手动创建
  ]
});

/**
 * 实例方法：将敏感信息过滤后返回安全的用户数据
 */
User.prototype.toSafeObject = function() {
  const values = { ...this.get() };
  // 移除敏感字段
  delete values.password_hash;
  delete values.openid_hash;
  delete values.unionid_hash;
  delete values.deleted_at;
  delete values.is_deleted;
  return values;
};

/**
 * 实例方法：验证密码
 */
User.prototype.validatePassword = async function(password) {
  if (!this.password_hash) {
    return false;
  }
  return await bcrypt.compare(password, this.password_hash);
};

/**
 * 实例方法：设置密码
 */
User.prototype.setPassword = async function(password) {
  const salt = await bcrypt.genSalt(10);
  this.password_hash = await bcrypt.hash(password, salt);
};

/**
 * 类方法：根据username查找用户
 */
User.findByUsername = async function(username) {
  return await this.findOne({
    where: {
      username: username,
      is_deleted: 0
    }
  });
};

/**
 * 类方法：根据phone查找用户
 */
User.findByPhone = async function(phone) {
  return await this.findOne({
    where: {
      phone: phone,
      is_deleted: 0
    }
  });
};

/**
 * 类方法：根据openid_hash查找用户
 */
User.findByOpenidHash = async function(openidHash) {
  return await this.findOne({
    where: {
      openid_hash: openidHash,
      is_deleted: 0
    }
  });
};

/**
 * 类方法：增加用户测试次数
 */
User.prototype.incrementTestCount = async function() {
  this.total_tests += 1;
  this.test_count_month += 1;
  this.last_test_at = new Date();
  await this.save();
};

module.exports = User;
