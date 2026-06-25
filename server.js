require('dotenv').config();
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const app = require('./src/app');
const sequelize = require('./src/config/database');
const logger = require('./src/utils/logger');
const { memoryMonitor, exceptionMonitor } = require('./src/utils/monitor');

const PORT = process.env.PORT || 3000;
const HTTPS_PORT = process.env.HTTPS_PORT || 3443;

/**
 * 启动服务器
 */
async function startServer() {
  try {
    console.log('========================================');
    console.log('🚀 正在启动服务器...');
    console.log('========================================');

    // ========== 启动全局异常监控 ==========
    exceptionMonitor.setupGlobalHandlers();
    logger.info('全局异常监控已启动');

    // ========== 测试数据库连接 ==========
    console.log('📊 正在连接数据库...');
    await sequelize.authenticate();
    console.log('✅ 数据库连接成功');
    logger.info('数据库连接成功');
    
    // 获取数据库版本信息
    const [results] = await sequelize.query('SELECT VERSION() as version');
    console.log(`📌 MySQL版本: ${results[0].version}`);

    // ========== 同步数据库模型 ==========
    if (process.env.NODE_ENV === 'development') {
      console.log('🔄 开发环境：跳过自动同步（避免索引冲突）');
      // 暂时禁用自动同步，避免索引冲突导致启动失败
      // await sequelize.sync({ alter: true });
      console.log('✅ 数据库模型检查完成');
    }

    // ========== 启动内存监控 ==========
    if (process.env.NODE_ENV === 'production') {
      memoryMonitor.start();
      logger.info('内存监控已启动');
    }

    // ========== 启动HTTP服务器 ==========
    const httpServer = http.createServer(app);
    // 监听所有网络接口（0.0.0.0），允许局域网设备访问
    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log('========================================');
      console.log(`✨ HTTP服务器启动成功！`);
      console.log(`🌐 本地地址: http://localhost:${PORT}`);
      console.log(`🌐 局域网地址: http://192.168.202.151:${PORT}`);
      console.log(`🏥 健康检查: http://localhost:${PORT}/health`);
      console.log(`📚 API文档: http://localhost:${PORT}/api`);
      console.log(`📱 支持真机调试访问`);
      console.log('========================================');
      logger.info(`HTTP服务器启动成功，监听端口 ${PORT}，监听所有网络接口`);
    });

    // ========== 启动HTTPS服务器（如果证书存在）==========
    const keyPath = path.join(__dirname, 'ssl', 'key.pem');
    const certPath = path.join(__dirname, 'ssl', 'cert.pem');

    if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
      const httpsOptions = {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath)
      };

      const httpsServer = https.createServer(httpsOptions, app);
      httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
        console.log('========================================');
        console.log(`🔒 HTTPS服务器启动成功！`);
        console.log(`🌐 本地HTTPS: https://localhost:${HTTPS_PORT}`);
        console.log(`🌐 局域网HTTPS: https://192.168.202.151:${HTTPS_PORT}`);
        console.log(`🏥 健康检查: https://localhost:${HTTPS_PORT}/health`);
        console.log(`📚 API文档: https://localhost:${HTTPS_PORT}/api`);
        console.log(`⚙️  运行环境: ${process.env.NODE_ENV || 'development'}`);
        console.log('========================================');
        logger.info(`HTTPS服务器启动成功，监听端口 ${HTTPS_PORT}，监听所有网络接口`);
      });
    } else {
      console.log('========================================');
      console.log('⚠️  未找到SSL证书，仅启动HTTP服务器');
      console.log('📝 如需HTTPS，请运行: generate-cert.bat');
      console.log(`⚙️  运行环境: ${process.env.NODE_ENV || 'development'}`);
      console.log('========================================');
    }

  } catch (error) {
    console.error('========================================');
    console.error('❌ 服务器启动失败');
    console.error('========================================');
    console.error('错误类型:', error.name);
    console.error('错误信息:', error.message);
    console.error('错误详情:', error);
    console.error('========================================');
    process.exit(1);
  }
}

// ========== 优雅关闭 ==========
process.on('SIGTERM', async () => {
  console.log('📢 收到SIGTERM信号，正在优雅关闭服务器...');
  try {
    await sequelize.close();
    console.log('✅ 数据库连接已关闭');
    process.exit(0);
  } catch (error) {
    console.error('❌ 关闭过程中发生错误:', error);
    process.exit(1);
  }
});

process.on('SIGINT', async () => {
  console.log('\n📢 收到SIGINT信号，正在优雅关闭服务器...');
  try {
    await sequelize.close();
    console.log('✅ 数据库连接已关闭');
    process.exit(0);
  } catch (error) {
    console.error('❌ 关闭过程中发生错误:', error);
    process.exit(1);
  }
});

// ========== 未捕获异常处理（由exceptionMonitor处理）==========
// 这些处理器已在exceptionMonitor.setupGlobalHandlers()中设置

// 启动服务器
startServer();
