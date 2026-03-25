const express = require('express');
const { pool } = require('../db');
const { authenticate, requireAdmin, requireSuperAdmin } = require('../middleware/auth');
const bcrypt = require('bcryptjs');

const router = express.Router();

// 获取所有用户（管理员）
router.get('/', authenticate, requireAdmin, async (req, res) => {
    try {
        const [users] = await pool.execute(
            `SELECT id, username, email, role, status, created_at, last_login 
             FROM users 
             WHERE role != 'super_admin' 
             ORDER BY created_at DESC`
        );
        
        res.json({ users });
    } catch (error) {
        console.error('获取用户列表错误:', error);
        res.status(500).json({ error: '获取用户列表失败' });
    }
});

// 禁用/启用用户（管理员）
router.put('/:id/status', authenticate, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        if (!['active', 'disabled'].includes(status)) {
            return res.status(400).json({ error: '无效的状态值' });
        }
        
        // 检查目标用户是否存在
        const [users] = await pool.execute(
            'SELECT id, role FROM users WHERE id = ?',
            [id]
        );
        
        if (users.length === 0) {
            return res.status(404).json({ error: '用户不存在' });
        }
        
        const targetUser = users[0];
        
        // 不能禁用超级管理员
        if (targetUser.role === 'super_admin') {
            return res.status(403).json({ error: '不能禁用超级管理员' });
        }
        
        // 普通管理员不能禁用其他管理员
        if (targetUser.role === 'admin' && req.user.role !== 'super_admin') {
            return res.status(403).json({ error: '需要超级管理员权限才能操作其他管理员' });
        }
        
        await pool.execute(
            'UPDATE users SET status = ? WHERE id = ?',
            [status, id]
        );
        
        res.json({ message: status === 'active' ? '用户已启用' : '用户已禁用' });
    } catch (error) {
        console.error('修改用户状态错误:', error);
        res.status(500).json({ error: '修改用户状态失败' });
    }
});

// 设置/取消管理员（超级管理员）
router.put('/:id/role', authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { role } = req.body;
        
        if (!['user', 'admin'].includes(role)) {
            return res.status(400).json({ error: '无效的角色值' });
        }
        
        // 检查目标用户是否存在
        const [users] = await pool.execute(
            'SELECT id, role FROM users WHERE id = ?',
            [id]
        );
        
        if (users.length === 0) {
            return res.status(404).json({ error: '用户不存在' });
        }
        
        const targetUser = users[0];
        
        // 不能修改超级管理员的角色
        if (targetUser.role === 'super_admin') {
            return res.status(403).json({ error: '不能修改超级管理员的角色' });
        }
        
        await pool.execute(
            'UPDATE users SET role = ? WHERE id = ?',
            [role, id]
        );
        
        // 记录操作
        await pool.execute(
            'INSERT INTO admin_settings (super_admin_id, target_user_id, action) VALUES (?, ?, ?)',
            [req.user.id, id, role === 'admin' ? 'promote' : 'demote']
        );
        
        res.json({ message: role === 'admin' ? '已设置为管理员' : '已取消管理员权限' });
    } catch (error) {
        console.error('修改用户角色错误:', error);
        res.status(500).json({ error: '修改用户角色失败' });
    }
});

// 管理员重置用户密码
router.post('/:id/reset-password', authenticate, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        
        // 检查目标用户是否存在
        const [users] = await pool.execute(
            'SELECT id, role FROM users WHERE id = ?',
            [id]
        );
        
        if (users.length === 0) {
            return res.status(404).json({ error: '用户不存在' });
        }
        
        const targetUser = users[0];
        
        // 普通管理员不能重置其他管理员的密码
        if ((targetUser.role === 'admin' || targetUser.role === 'super_admin') && req.user.role !== 'super_admin') {
            return res.status(403).json({ error: '需要超级管理员权限才能重置管理员密码' });
        }
        
        // 重置密码为123456
        const hashedPassword = await bcrypt.hash('123456', 10);
        
        await pool.execute(
            'UPDATE users SET password = ? WHERE id = ?',
            [hashedPassword, id]
        );
        
        // 如果有待处理的密码重置请求，标记为完成
        await pool.execute(
            `UPDATE password_reset_requests 
             SET status = 'completed', admin_id = ?, completed_at = CURRENT_TIMESTAMP 
             WHERE user_id = ? AND status = 'pending'`,
            [req.user.id, id]
        );
        
        res.json({ message: '密码已重置为 123456' });
    } catch (error) {
        console.error('重置密码错误:', error);
        res.status(500).json({ error: '重置密码失败' });
    }
});

// 获取待处理的密码重置请求（管理员）
router.get('/password-reset-requests', authenticate, requireAdmin, async (req, res) => {
    try {
        const [requests] = await pool.execute(
            `SELECT prr.id, prr.user_id, prr.status, prr.requested_at, 
                    u.username, u.email
             FROM password_reset_requests prr
             JOIN users u ON prr.user_id = u.id
             WHERE prr.status = 'pending'
             ORDER BY prr.requested_at DESC`
        );
        
        res.json({ requests });
    } catch (error) {
        console.error('获取密码重置请求错误:', error);
        res.status(500).json({ error: '获取密码重置请求失败' });
    }
});

// 用户请求密码重置
router.post('/request-password-reset', authenticate, async (req, res) => {
    try {
        // 检查是否已有待处理的请求
        const [existing] = await pool.execute(
            'SELECT id FROM password_reset_requests WHERE user_id = ? AND status = "pending"',
            [req.user.id]
        );
        
        if (existing.length > 0) {
            return res.status(400).json({ error: '已存在待处理的密码重置请求' });
        }
        
        // 创建密码重置请求
        await pool.execute(
            'INSERT INTO password_reset_requests (user_id) VALUES (?)',
            [req.user.id]
        );
        
        res.json({ message: '密码重置请求已提交，请等待管理员处理' });
    } catch (error) {
        console.error('请求密码重置错误:', error);
        res.status(500).json({ error: '请求密码重置失败' });
    }
});

// 删除用户（管理员）
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        
        // 检查目标用户是否存在
        const [users] = await pool.execute(
            'SELECT id, role FROM users WHERE id = ?',
            [id]
        );
        
        if (users.length === 0) {
            return res.status(404).json({ error: '用户不存在' });
        }
        
        const targetUser = users[0];
        
        // 不能删除超级管理员
        if (targetUser.role === 'super_admin') {
            return res.status(403).json({ error: '不能删除超级管理员' });
        }
        
        // 普通管理员不能删除其他管理员
        if (targetUser.role === 'admin' && req.user.role !== 'super_admin') {
            return res.status(403).json({ error: '需要超级管理员权限才能删除管理员' });
        }
        
        await pool.execute('DELETE FROM users WHERE id = ?', [id]);
        
        res.json({ message: '用户已删除' });
    } catch (error) {
        console.error('删除用户错误:', error);
        res.status(500).json({ error: '删除用户失败' });
    }
});

module.exports = router;
