const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// 获取练习单词（按顺序或随机）
router.get('/', authenticate, async (req, res) => {
    try {
        const { mode = 'order', type = 'en-to-cn', excludePassed = 'true' } = req.query;
        
        let sql = `
            SELECT w.id, w.word, w.meaning, w.part_of_speech, w.order_num,
                   COALESCE(uws.status, 'learning') as status
            FROM words w
            LEFT JOIN user_word_status uws ON w.id = uws.word_id AND uws.user_id = ?
            WHERE w.user_id = ?
        `;
        
        const params = [req.user.id, req.user.id];
        
        // 是否排除已pass的单词
        if (excludePassed === 'true') {
            sql += ` AND (uws.status IS NULL OR uws.status != 'passed')`;
        }
        
        // 排序方式
        if (mode === 'random') {
            sql += ` ORDER BY RAND()`;
        } else {
            sql += ` ORDER BY w.order_num, w.id`;
        }
        
        const [words] = await pool.execute(sql, params);
        
        res.json({ 
            words,
            mode,
            type,
            total: words.length
        });
    } catch (error) {
        console.error('获取练习单词错误:', error);
        res.status(500).json({ error: '获取练习单词失败' });
    }
});

// 检查答案
router.post('/check', authenticate, async (req, res) => {
    try {
        const { wordId, answer, type } = req.body;
        
        if (!wordId || !answer) {
            return res.status(400).json({ error: '缺少必要参数' });
        }
        
        // 获取单词信息
        const [words] = await pool.execute(
            'SELECT word, meaning FROM words WHERE id = ? AND user_id = ?',
            [wordId, req.user.id]
        );
        
        if (words.length === 0) {
            return res.status(404).json({ error: '单词不存在' });
        }
        
        const word = words[0];
        let isCorrect = false;
        let correctAnswer = '';
        
        if (type === 'en-to-cn') {
            // 看英语选中文 - 检查答案是否在词义中
            correctAnswer = word.meaning;
            // 简化判断：只要包含关键词就算对
            const meanings = word.meaning.split(/[,，;；]/).map(m => m.trim().toLowerCase());
            const userAnswer = answer.trim().toLowerCase();
            isCorrect = meanings.some(m => userAnswer.includes(m) || m.includes(userAnswer));
        } else {
            // 看中文选英语
            correctAnswer = word.word;
            const userAnswer = answer.trim().toLowerCase();
            isCorrect = userAnswer === word.word.toLowerCase();
        }
        
        // 更新或创建用户单词状态
        const [existingStatus] = await pool.execute(
            'SELECT id, wrong_count, status FROM user_word_status WHERE user_id = ? AND word_id = ?',
            [req.user.id, wordId]
        );
        
        if (existingStatus.length === 0) {
            // 创建新记录
            await pool.execute(
                `INSERT INTO user_word_status (user_id, word_id, status, wrong_count, last_reviewed) 
                 VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
                [req.user.id, wordId, isCorrect ? 'learning' : 'wrong', isCorrect ? 0 : 1]
            );
        } else {
            // 更新现有记录
            const newWrongCount = isCorrect 
                ? existingStatus[0].wrong_count 
                : existingStatus[0].wrong_count + 1;
            
            // 如果答错，设置为wrong状态
            const newStatus = isCorrect 
                ? (existingStatus[0].status === 'wrong' ? 'learning' : existingStatus[0].status)
                : 'wrong';
            
            await pool.execute(
                `UPDATE user_word_status 
                 SET wrong_count = ?, status = ?, last_reviewed = CURRENT_TIMESTAMP 
                 WHERE user_id = ? AND word_id = ?`,
                [newWrongCount, newStatus, req.user.id, wordId]
            );
        }
        
        res.json({
            isCorrect,
            correctAnswer,
            word: word.word,
            meaning: word.meaning,
            shouldAddToWrongBook: !isCorrect
        });
    } catch (error) {
        console.error('检查答案错误:', error);
        res.status(500).json({ error: '检查答案失败' });
    }
});

// 将单词加入错题本
router.post('/add-to-wrong', authenticate, async (req, res) => {
    try {
        const { wordId } = req.body;
        
        if (!wordId) {
            return res.status(400).json({ error: '缺少单词ID' });
        }
        
        // 检查单词是否存在且属于当前用户
        const [words] = await pool.execute(
            'SELECT id FROM words WHERE id = ? AND user_id = ?',
            [wordId, req.user.id]
        );
        
        if (words.length === 0) {
            return res.status(404).json({ error: '单词不存在或无权限' });
        }
        
        const [existing] = await pool.execute(
            'SELECT id FROM user_word_status WHERE user_id = ? AND word_id = ?',
            [req.user.id, wordId]
        );
        
        if (existing.length === 0) {
            await pool.execute(
                `INSERT INTO user_word_status (user_id, word_id, status, wrong_count) 
                 VALUES (?, ?, 'wrong', 1)`,
                [req.user.id, wordId]
            );
        } else {
            await pool.execute(
                `UPDATE user_word_status 
                 SET status = 'wrong', wrong_count = wrong_count + 1 
                 WHERE user_id = ? AND word_id = ?`,
                [req.user.id, wordId]
            );
        }
        
        res.json({ message: '已加入错题本' });
    } catch (error) {
        console.error('加入错题本错误:', error);
        res.status(500).json({ error: '加入错题本失败' });
    }
});

// Pass单词（标记为熟知）
router.post('/pass', authenticate, async (req, res) => {
    try {
        const { wordId } = req.body;
        
        if (!wordId) {
            return res.status(400).json({ error: '缺少单词ID' });
        }
        
        // 检查单词是否存在且属于当前用户
        const [words] = await pool.execute(
            'SELECT id FROM words WHERE id = ? AND user_id = ?',
            [wordId, req.user.id]
        );
        
        if (words.length === 0) {
            return res.status(404).json({ error: '单词不存在或无权限' });
        }
        
        const [existing] = await pool.execute(
            'SELECT id FROM user_word_status WHERE user_id = ? AND word_id = ?',
            [req.user.id, wordId]
        );
        
        if (existing.length === 0) {
            await pool.execute(
                `INSERT INTO user_word_status (user_id, word_id, status, wrong_count, last_reviewed) 
                 VALUES (?, ?, 'passed', 0, CURRENT_TIMESTAMP)`,
                [req.user.id, wordId]
            );
        } else {
            await pool.execute(
                `UPDATE user_word_status 
                 SET status = 'passed', last_reviewed = CURRENT_TIMESTAMP 
                 WHERE user_id = ? AND word_id = ?`,
                [req.user.id, wordId]
            );
        }
        
        res.json({ message: '单词已标记为熟知' });
    } catch (error) {
        console.error('Pass单词错误:', error);
        res.status(500).json({ error: '标记熟知失败' });
    }
});

// 恢复单词到学习状态（取消pass或从错题本移除）
router.post('/restore', authenticate, async (req, res) => {
    try {
        const { wordId } = req.body;
        
        if (!wordId) {
            return res.status(400).json({ error: '缺少单词ID' });
        }
        
        // 检查单词是否存在且属于当前用户
        const [words] = await pool.execute(
            'SELECT id FROM words WHERE id = ? AND user_id = ?',
            [wordId, req.user.id]
        );
        
        if (words.length === 0) {
            return res.status(404).json({ error: '单词不存在或无权限' });
        }
        
        await pool.execute(
            `UPDATE user_word_status 
             SET status = 'learning', last_reviewed = CURRENT_TIMESTAMP 
             WHERE user_id = ? AND word_id = ?`,
            [req.user.id, wordId]
        );
        
        res.json({ message: '单词已恢复到学习状态' });
    } catch (error) {
        console.error('恢复单词错误:', error);
        res.status(500).json({ error: '恢复单词失败' });
    }
});

// 获取错题本
router.get('/wrong-book', authenticate, async (req, res) => {
    try {
        const [words] = await pool.execute(
            `SELECT w.id, w.word, w.meaning, w.part_of_speech, w.order_num,
                    uws.wrong_count, uws.last_reviewed, uws.created_at as added_at
             FROM words w
             JOIN user_word_status uws ON w.id = uws.word_id
             WHERE w.user_id = ? AND uws.user_id = ? AND uws.status = 'wrong'
             ORDER BY uws.wrong_count DESC, uws.last_reviewed DESC`,
            [req.user.id, req.user.id]
        );
        
        res.json({ words });
    } catch (error) {
        console.error('获取错题本错误:', error);
        res.status(500).json({ error: '获取错题本失败' });
    }
});

// 获取已pass的单词
router.get('/passed', authenticate, async (req, res) => {
    try {
        const [words] = await pool.execute(
            `SELECT w.id, w.word, w.meaning, w.part_of_speech, w.order_num,
                    uws.last_reviewed as passed_at
             FROM words w
             JOIN user_word_status uws ON w.id = uws.word_id
             WHERE w.user_id = ? AND uws.user_id = ? AND uws.status = 'passed'
             ORDER BY uws.last_reviewed DESC`,
            [req.user.id, req.user.id]
        );
        
        res.json({ words });
    } catch (error) {
        console.error('获取passed单词错误:', error);
        res.status(500).json({ error: '获取熟知单词失败' });
    }
});

// 获取学习统计
router.get('/stats', authenticate, async (req, res) => {
    try {
        const [[total]] = await pool.execute(
            'SELECT COUNT(*) as count FROM words WHERE user_id = ?',
            [req.user.id]
        );
        
        const [[passed]] = await pool.execute(
            `SELECT COUNT(*) as count FROM user_word_status 
             WHERE user_id = ? AND status = 'passed'`,
            [req.user.id]
        );
        
        const [[wrong]] = await pool.execute(
            `SELECT COUNT(*) as count FROM user_word_status 
             WHERE user_id = ? AND status = 'wrong'`,
            [req.user.id]
        );
        
        const [[learning]] = await pool.execute(
            `SELECT COUNT(*) as count FROM words w
             LEFT JOIN user_word_status uws ON w.id = uws.word_id AND uws.user_id = ?
             WHERE w.user_id = ? AND (uws.status IS NULL OR uws.status = 'learning')`,
            [req.user.id, req.user.id]
        );
        
        res.json({
            total: total.count,
            passed: passed.count,
            wrong: wrong.count,
            learning: learning.count,
            masteredRate: total.count > 0 ? Math.round((passed.count / total.count) * 100) : 0
        });
    } catch (error) {
        console.error('获取统计错误:', error);
        res.status(500).json({ error: '获取统计失败' });
    }
});

module.exports = router;
