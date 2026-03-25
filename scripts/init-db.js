const mysql = require('mysql2/promise');
require('dotenv').config();

const adminConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'your_mysql_password'
};

const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'your_mysql_password',
    database: process.env.DB_NAME || 'english_pass'
};

const SUPER_ADMIN_USERNAME = process.env.SUPER_ADMIN_USERNAME || 'superadmin';
const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'ChangeMe123!';
const SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || 'superadmin@example.com';

async function initDatabase() {
    const connection = await mysql.createConnection(adminConfig);
    
    try {
        // 创建数据库
        await connection.execute(`CREATE DATABASE IF NOT EXISTS ${dbConfig.database} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
        console.log(`数据库 ${dbConfig.database} 创建成功或已存在`);
        
        // 切换到新创建的数据库
        await connection.query(`USE ${dbConfig.database}`);
        
        // 创建用户表
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(50) NOT NULL UNIQUE,
                email VARCHAR(100) NOT NULL,
                password VARCHAR(255) NOT NULL,
                role ENUM('user', 'admin', 'super_admin') DEFAULT 'user',
                status ENUM('active', 'disabled') DEFAULT 'active',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                last_login TIMESTAMP NULL,
                INDEX idx_username (username),
                INDEX idx_status (status),
                INDEX idx_role (role)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        console.log('用户表创建成功');
        
        // 创建单词表
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS words (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                word VARCHAR(100) NOT NULL,
                meaning TEXT NOT NULL,
                part_of_speech VARCHAR(50),
                order_num INT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                INDEX idx_user_word (user_id, word),
                INDEX idx_order (user_id, order_num)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        console.log('单词表创建成功');
        
        // 创建用户单词状态表（用于记录熟知和错题）
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS user_word_status (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                word_id INT NOT NULL,
                status ENUM('learning', 'passed', 'wrong') DEFAULT 'learning',
                wrong_count INT DEFAULT 0,
                last_reviewed TIMESTAMP NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE,
                UNIQUE KEY unique_user_word (user_id, word_id),
                INDEX idx_status (user_id, status)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        console.log('用户单词状态表创建成功');
        
        // 创建密码重置请求表
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS password_reset_requests (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                admin_id INT,
                status ENUM('pending', 'completed') DEFAULT 'pending',
                requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                completed_at TIMESTAMP NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE SET NULL,
                INDEX idx_status (status),
                INDEX idx_user (user_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        console.log('密码重置请求表创建成功');
        
        // 创建管理员设置表（用于设置其他管理员）
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS admin_settings (
                id INT AUTO_INCREMENT PRIMARY KEY,
                super_admin_id INT NOT NULL,
                target_user_id INT NOT NULL,
                action ENUM('promote', 'demote') NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (super_admin_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        console.log('管理员设置表创建成功');
        
        // 创建超级管理员账号
        const bcrypt = require('bcryptjs');
        const hashedPassword = await bcrypt.hash(SUPER_ADMIN_PASSWORD, 10);
        
        try {
            await connection.execute(`
                INSERT INTO users (username, email, password, role, status)
                VALUES (?, ?, ?, 'super_admin', 'active')
                ON DUPLICATE KEY UPDATE password = VALUES(password), role = 'super_admin', status = 'active'
            `, [SUPER_ADMIN_USERNAME, SUPER_ADMIN_EMAIL, hashedPassword]);
            console.log('超级管理员账号创建/更新成功');
        } catch (err) {
            console.log('超级管理员已存在或创建失败:', err.message);
        }
        
        console.log('数据库初始化完成！');
        console.log(`超级管理员账号: ${SUPER_ADMIN_USERNAME}`);
        console.log(`超级管理员密码: ${SUPER_ADMIN_PASSWORD}`);
        
    } catch (error) {
        console.error('数据库初始化失败:', error);
    } finally {
        await connection.end();
    }
}

// 如果直接运行此脚本
if (require.main === module) {
    initDatabase();
}

module.exports = { initDatabase };
