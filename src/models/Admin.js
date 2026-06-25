const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const bcrypt = require('bcryptjs');

/**
 * Admin模型 - 管理员表
 * 严格按照MySQL数据库设计文档定义
 * 用于存储后台管理员账户信息
 */
const Admin = sequelize.define('admins', {
  // ========== 主键 ==========
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
    comment: '管理员ID'
  },
  
  // ========== 登录信息 ==========
  username: {
    type: DataTypes.STRING(50),
    allowNull: false,
    // unique: true,  // 注释掉，使用indexes中的定义
    comment: '用户名(登录账号)'
  },
  
  password_hash: {
    type: DataTypes.STRING(255),
    allowNull: false,
    comment: 'bcrypt加密后的密码'
  },
  
  // ========== 基本信息 ==========
  real_name: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: '真实姓名'
  },
  
  email: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: '邮箱'
  },
  
  phone: {
    type: DataTypes.STRING(20),
    allowNull: true,
    comment: '手机号'
  },
  
  avatar_url: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: '头像URL'
  },
  
  // ========== 角色与权限 ==========
  role: {
    type: DataTypes.STRING(20),
    defaultValue: 'admin',
    comment: '角色: super_admin-超级管理员, admin-普通管理员, operator-运营人员'
  },
  
  permissions: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '权限列表(JSON数组): ["user:view", "scale:edit", "data:export"]'
  },
  
  // ========== 状态字段 ==========
  status: {
    type: DataTypes.TINYINT,
    defaultValue: 1,
    comment: '状态: 0-禁用, 1-正常'
  },
  
  // ========== 登录安全 ==========
  last_login_at: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '最后登录时间'
  },
  
  last_login_ip: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: '最后登录IP'
  },
  
  login_attempts: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '连续登录失败次数'
  },
  
  locked_until: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '账号锁定截止时间'
  },
  
  // ========== 扩展字段 ==========
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '元数据(JSON)'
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
  tableName: 'admins',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  paranoid: false,
  indexes: [
    {
      unique: true,
      fields: ['username'],
      name: 'idx_username'
    },
    {
      fields: ['status'],
      name: 'idx_status'
    },
    {
      fields: ['role'],
      name: 'idx_role'
    }
  ],
  hooks: {
    /**
     * 保存前钩子：自动加密密码
     */
    beforeCreate: async (admin) => {
      if (admin.password_hash && !admin.password_hash.startsWith('$2')) {
        const salt = await bcrypt.genSalt(10);
        admin.password_hash = await bcrypt.hash(admin.password_hash, salt);
      }
    },
    beforeUpdate: async (admin) => {
      if (admin.changed('password_hash') && !admin.password_hash.startsWith('$2')) {
        const salt = await bcrypt.genSalt(10);
        admin.password_hash = await bcrypt.hash(admin.password_hash, salt);
      }
    }
  }
});

/**
 * 实例方法：验证密码
 * @param {string} password - 待验证的明文密码
 * @returns {Promise<boolean>} 密码是否正确
 */
Admin.prototype.validatePassword = async function(password) {
  return await bcrypt.compare(password, this.password_hash);
};

/**
 * 实例方法：检查账号是否被锁定
 * @returns {boolean} 是否被锁定
 */
Admin.prototype.isLocked = function() {
  if (!this.locked_until) return false;
  return new Date() < new Date(this.locked_until);
};

/**
 * 实例方法：更新最后登录信息
 * @param {string} ip - 登录IP地址
 */
Admin.prototype.updateLoginInfo = async function(ip) {
  this.last_login_at = new Date();
  this.last_login_ip = ip;
  this.login_attempts = 0;
  this.locked_until = null;
  await this.save();
};

/**
 * 实例方法：增加登录失败次数
 */
Admin.prototype.incrementLoginAttempts = async function() {
  this.login_attempts += 1;
  // 5次失败后锁定30分钟
  if (this.login_attempts >= 5) {
    this.locked_until = new Date(Date.now() + 30 * 60 * 1000);
  }
  await this.save();
};

/**
 * 实例方法：检查是否有指定权限
 * @param {string} permission - 权限标识
 * @returns {boolean} 是否拥有权限
 */
Admin.prototype.hasPermission = function(permission) {
  // 超级管理员拥有所有权限
  if (this.role === 'super_admin') return true;
  
  if (!this.permissions || !Array.isArray(this.permissions)) return false;
  return this.permissions.includes(permission);
};

/**
 * 实例方法：返回安全的管理员信息（过滤敏感字段）
 */
Admin.prototype.toSafeObject = function() {
  const values = { ...this.get() };
  // 移除敏感字段
  delete values.password_hash;
  delete values.deleted_at;
  delete values.is_deleted;
  delete values.login_attempts;
  return values;
};

module.exports = Admin;
