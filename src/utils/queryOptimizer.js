/**
 * 数据库查询优化工具
 * 提供常用的查询优化方法和缓存机制
 */

const logger = require('./logger');

/**
 * 查询结果缓存
 * 使用内存缓存，简单高效
 */
class QueryCache {
  constructor(ttl = 300000) { // 默认5分钟过期
    this.cache = new Map();
    this.ttl = ttl;
  }

  /**
   * 生成缓存键
   */
  generateKey(prefix, params) {
    return `${prefix}:${JSON.stringify(params)}`;
  }

  /**
   * 获取缓存
   */
  get(key) {
    const item = this.cache.get(key);
    if (!item) return null;

    // 检查是否过期
    if (Date.now() > item.expireAt) {
      this.cache.delete(key);
      return null;
    }

    logger.debug(`缓存命中: ${key}`);
    return item.data;
  }

  /**
   * 设置缓存
   */
  set(key, data, ttl = this.ttl) {
    this.cache.set(key, {
      data,
      expireAt: Date.now() + ttl
    });
    logger.debug(`缓存设置: ${key}`);
  }

  /**
   * 删除缓存
   */
  delete(key) {
    this.cache.delete(key);
    logger.debug(`缓存删除: ${key}`);
  }

  /**
   * 清空缓存
   */
  clear() {
    this.cache.clear();
    logger.info('缓存已清空');
  }

  /**
   * 根据前缀删除缓存
   */
  deleteByPrefix(prefix) {
    const keys = Array.from(this.cache.keys());
    let count = 0;
    keys.forEach(key => {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
        count++;
      }
    });
    logger.debug(`删除缓存前缀 ${prefix}: ${count}个`);
  }

  /**
   * 获取缓存状态
   */
  getStats() {
    return {
      size: this.cache.size,
      ttl: this.ttl
    };
  }
}

// 创建全局缓存实例
const queryCache = new QueryCache();

/**
 * 分页参数优化
 */
function optimizePagination(page, pageSize, maxPageSize = 100) {
  const optimizedPage = Math.max(1, parseInt(page) || 1);
  const optimizedPageSize = Math.min(
    maxPageSize,
    Math.max(1, parseInt(pageSize) || 20)
  );

  return {
    page: optimizedPage,
    pageSize: optimizedPageSize,
    offset: (optimizedPage - 1) * optimizedPageSize,
    limit: optimizedPageSize
  };
}

/**
 * 查询字段优化
 * 只查询需要的字段，减少数据传输
 */
function selectFields(model, includeFields = [], excludeFields = []) {
  const allFields = Object.keys(model.rawAttributes);

  if (includeFields.length > 0) {
    return includeFields.filter(field => allFields.includes(field));
  }

  if (excludeFields.length > 0) {
    return allFields.filter(field => !excludeFields.includes(field));
  }

  return allFields;
}

/**
 * 关联查询优化
 * 使用separate避免笛卡尔积
 */
function optimizeIncludes(includes) {
  return includes.map(include => {
    // 对一对多关联使用separate，避免重复数据
    if (include.hasMany || (include.model && include.as)) {
      return {
        ...include,
        separate: true,
        // 限制关联数据量
        limit: include.limit || 1000
      };
    }
    return include;
  });
}

/**
 * 批量查询优化
 * 使用IN查询代替多次单独查询
 */
async function batchQuery(model, ids, options = {}) {
  if (!ids || ids.length === 0) return [];

  const { Op } = require('sequelize');
  
  return await model.findAll({
    where: {
      id: {
        [Op.in]: ids
      }
    },
    ...options
  });
}

/**
 * 缓存包装器
 * 为查询函数添加缓存支持
 */
function withCache(key, queryFn, ttl) {
  return async (...args) => {
    const cacheKey = queryCache.generateKey(key, args);
    
    // 尝试从缓存获取
    const cached = queryCache.get(cacheKey);
    if (cached !== null) {
      return cached;
    }

    // 执行查询
    const result = await queryFn(...args);
    
    // 存入缓存
    queryCache.set(cacheKey, result, ttl);
    
    return result;
  };
}

/**
 * 查询性能监控
 */
function measureQueryTime(name) {
  return async (queryFn) => {
    const startTime = Date.now();
    try {
      const result = await queryFn();
      const duration = Date.now() - startTime;
      
      if (duration > 1000) {
        logger.warn(`慢查询: ${name} 耗时 ${duration}ms`);
      } else {
        logger.debug(`查询: ${name} 耗时 ${duration}ms`);
      }
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`查询失败: ${name} 耗时 ${duration}ms`, error);
      throw error;
    }
  };
}

/**
 * 数据预加载优化
 * 提前加载关联数据，减少N+1查询问题
 */
async function preloadAssociations(items, associations) {
  if (!items || items.length === 0) return items;

  for (const assoc of associations) {
    const { model, foreignKey, as } = assoc;
    
    // 收集所有外键ID
    const ids = [...new Set(items.map(item => item[foreignKey]).filter(Boolean))];
    
    if (ids.length === 0) continue;

    // 批量查询关联数据
    const associatedData = await batchQuery(model, ids);
    
    // 建立ID映射
    const dataMap = new Map();
    associatedData.forEach(data => {
      dataMap.set(data.id, data);
    });

    // 填充关联数据
    items.forEach(item => {
      item[as] = dataMap.get(item[foreignKey]) || null;
    });
  }

  return items;
}

/**
 * 查询结果去重
 */
function deduplicateResults(results, key = 'id') {
  const seen = new Set();
  return results.filter(item => {
    const value = item[key];
    if (seen.has(value)) {
      return false;
    }
    seen.add(value);
    return true;
  });
}

module.exports = {
  queryCache,
  optimizePagination,
  selectFields,
  optimizeIncludes,
  batchQuery,
  withCache,
  measureQueryTime,
  preloadAssociations,
  deduplicateResults
};
