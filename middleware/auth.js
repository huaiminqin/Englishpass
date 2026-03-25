const jwt = require('jsonwebtoken');
const { pool } = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key_here';

const authenticate = async (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        
        if (!token) {
            return res.status(401).json({ error: '未提供认证令牌' });
        }
        
        const decoded = jwt.verify(token, JWT_SECRET);
        
        // 检查用户是否存在且状态正常
        const [users] = await pool.execute(
            'SELECT id, username, email, role, status FROM users WHERE id = ?',
            [decoded.userId]
        );
        
        if (users.length === 0) {
            return res.status(401).json({ error: '用户不存在' });
        }
        
        const user = users[0];
        
        if (user.status === 'disabled') {
            return res.status(403).json({ error: '账号已被禁用' });
        }
        
        req.user = user;
        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ error: '令牌已过期' });
        }
        return res.status(401).json({ error: '无效的令牌' });
    }
};

const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
        return res.status(403).json({ error: '需要管理员权限' });
    }
    next();
};

const requireSuperAdmin = (req, res, next) => {
    if (req.user.role !== 'super_admin') {
        return res.status(403).json({ error: '需要超级管理员权限' });
    }
    next();
};

const generateToken = (userId) => {
    return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '24h' });
};

module.exports = { authenticate, requireAdmin, requireSuperAdmin, generateToken };
