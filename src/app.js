const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const requestLogger = require('./middlewares/requestLogger');
const responseTimeMiddleware = require('./middlewares/responseTime');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler');
const { performanceMonitor } = require('./utils/monitor');

const app = express();

// ========== 性能优化中间件 ==========
// 响应时间监控
app.use(responseTimeMiddleware);

// 响应压缩（可选，需安装compression包）
// const compression = require('compression');
// app.use(compression());

// ========== 安全中间件 ==========
app.use(helmet());

// ========== CORS配置 ==========
app.use(cors({
  origin: '*', // 开发环境允许所有来源，生产环境需要配置白名单
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// ========== 请求解析中间件 ==========
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ========== 静态文件服务 ==========
// 提供上传文件的访问服务
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ========== 日志中间件 ==========
// 使用自定义请求日志中间件
app.use(requestLogger);

// Morgan日志（可选，用于简单的访问日志）
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// ========== 健康检查接口 ==========
app.get('/health', (req, res) => {
  try {
    const { memoryMonitor } = require('./utils/monitor');
    
    res.json({
      code: 200,
      message: 'ok',
      data: {
        status: 'healthy',
        timestamp: Date.now(),
        uptime: Math.floor(process.uptime()),
        environment: process.env.NODE_ENV || 'development',
        memory: memoryMonitor ? memoryMonitor.getUsage() : null,
        performance: performanceMonitor ? performanceMonitor.getMetrics() : null
      },
      timestamp: Date.now()
    });
  } catch (error) {
    // 如果monitor模块有问题，至少返回基本的健康状态
    res.json({
      code: 200,
      message: 'ok',
      data: {
        status: 'healthy',
        timestamp: Date.now(),
        uptime: Math.floor(process.uptime()),
        environment: process.env.NODE_ENV || 'development'
      },
      timestamp: Date.now()
    });
  }
});

// ========== API根路径 ==========
app.get('/api', (req, res) => {
  res.json({
    code: 200,
    message: '欢迎使用心理测试平台API',
    data: {
      version: '1.0.0',
      description: '基于微信小程序的失业人群心理测试平台',
      documentation: '/api/docs'
    },
    timestamp: Date.now()
  });
});

// ========== API路由注册 ==========
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const scaleRoutes = require('./routes/scale');
const testRoutes = require('./routes/test');
const aiRoutes = require('./routes/ai');
const adminRoutes = require('./routes/admin');
const uploadRoutes = require('./routes/upload');
const articleRoutes = require('./routes/article');

app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/scales', scaleRoutes);
app.use('/api/test', testRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/articles', articleRoutes);

// ========== 404处理 ==========
app.use(notFoundHandler);

// ========== 全局错误处理中间件 ==========
app.use(errorHandler);

module.exports = app;
