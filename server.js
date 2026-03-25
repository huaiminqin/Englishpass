const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

const { testConnection } = require('./db');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const wordRoutes = require('./routes/words');
const practiceRoutes = require('./routes/practice');

const app = express();
const PORT = process.env.PORT || 3000;
const SUPER_ADMIN_USERNAME = process.env.SUPER_ADMIN_USERNAME || 'superadmin';
const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'ChangeMe123!';

// 安全中间件 - 简化CSP以支持内联事件
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
}));

app.use(cors());

// 速率限制
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15分钟
    max: 100 // 每个IP 15分钟内最多100个请求
});
app.use('/api/', limiter);

// 解析JSON请求体
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 静态文件
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API路由
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/words', wordRoutes);
app.use('/api/practice', practiceRoutes);

// 健康检查
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 前端路由 - 所有其他请求都返回index.html
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 错误处理中间件
app.use((err, req, res, next) => {
    console.error('服务器错误:', err);
    res.status(500).json({ 
        error: '服务器内部错误',
        message: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

// 启动服务器
async function startServer() {
    // 测试数据库连接
    await testConnection();
    
    app.listen(PORT, () => {
        console.log(`=================================`);
        console.log(`英语刷单词系统已启动`);
        console.log(`访问地址: http://localhost:${PORT}`);
        console.log(`=================================`);
        console.log(`超级管理员账号: ${SUPER_ADMIN_USERNAME}`);
        console.log(`超级管理员密码: ${SUPER_ADMIN_PASSWORD}`);
        console.log('=================================');
    });
}

startServer().catch(console.error);
