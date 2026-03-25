const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');
const xlsx = require('xlsx');
const multer = require('multer');
const path = require('path');

const router = express.Router();

// 配置multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ storage });

// 获取用户的所有单词
router.get('/', authenticate, async (req, res) => {
    try {
        const [words] = await pool.execute(
            `SELECT w.id, w.word, w.meaning, w.part_of_speech, w.order_num, w.created_at,
                    COALESCE(uws.status, 'learning') as status,
                    COALESCE(uws.wrong_count, 0) as wrong_count
             FROM words w
             LEFT JOIN user_word_status uws ON w.id = uws.word_id AND uws.user_id = ?
             WHERE w.user_id = ?
             ORDER BY w.order_num, w.id`,
            [req.user.id, req.user.id]
        );
        
        res.json({ words });
    } catch (error) {
        console.error('获取单词列表错误:', error);
        res.status(500).json({ error: '获取单词列表失败' });
    }
});

// 添加单个单词
router.post('/', authenticate, async (req, res) => {
    try {
        const { word, meaning, part_of_speech, order_num } = req.body;
        
        if (!word || !meaning) {
            return res.status(400).json({ error: '单词和词义不能为空' });
        }
        
        // 获取当前最大order_num
        const [maxOrder] = await pool.execute(
            'SELECT MAX(order_num) as max_order FROM words WHERE user_id = ?',
            [req.user.id]
        );
        
        const newOrderNum = order_num || ((maxOrder[0].max_order || 0) + 1);
        
        const [result] = await pool.execute(
            'INSERT INTO words (user_id, word, meaning, part_of_speech, order_num) VALUES (?, ?, ?, ?, ?)',
            [req.user.id, word.trim(), meaning.trim(), part_of_speech?.trim() || null, newOrderNum]
        );
        
        res.status(201).json({
            message: '单词添加成功',
            wordId: result.insertId
        });
    } catch (error) {
        console.error('添加单词错误:', error);
        res.status(500).json({ error: '添加单词失败' });
    }
});

// 批量添加单词
router.post('/batch', authenticate, async (req, res) => {
    try {
        const { words } = req.body;
        
        if (!Array.isArray(words) || words.length === 0) {
            return res.status(400).json({ error: '单词列表不能为空' });
        }
        
        // 获取当前最大order_num
        const [maxOrder] = await pool.execute(
            'SELECT MAX(order_num) as max_order FROM words WHERE user_id = ?',
            [req.user.id]
        );
        
        let currentOrder = (maxOrder[0].max_order || 0);
        const connection = await pool.getConnection();
        
        try {
            await connection.beginTransaction();
            
            const insertedWords = [];
            
            for (const item of words) {
                if (!item.word || !item.meaning) continue;
                
                currentOrder++;
                const [result] = await connection.execute(
                    'INSERT INTO words (user_id, word, meaning, part_of_speech, order_num) VALUES (?, ?, ?, ?, ?)',
                    [req.user.id, item.word.trim(), item.meaning.trim(), item.part_of_speech?.trim() || null, currentOrder]
                );
                
                insertedWords.push({
                    id: result.insertId,
                    word: item.word,
                    meaning: item.meaning
                });
            }
            
            await connection.commit();
            
            res.status(201).json({
                message: `成功添加 ${insertedWords.length} 个单词`,
                words: insertedWords
            });
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('批量添加单词错误:', error);
        res.status(500).json({ error: '批量添加单词失败' });
    }
});

// 通过Excel导入单词
router.post('/import', authenticate, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: '请上传文件' });
        }
        
        const workbook = xlsx.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const data = xlsx.utils.sheet_to_json(worksheet);
        
        if (data.length === 0) {
            return res.status(400).json({ error: '文件中没有数据' });
        }
        
        // 获取当前最大order_num
        const [maxOrder] = await pool.execute(
            'SELECT MAX(order_num) as max_order FROM words WHERE user_id = ?',
            [req.user.id]
        );
        
        let currentOrder = (maxOrder[0].max_order || 0);
        const connection = await pool.getConnection();
        
        const validWords = [];
        const invalidRows = [];
        
        try {
            await connection.beginTransaction();
            
            for (let i = 0; i < data.length; i++) {
                const row = data[i];
                const word = row['单词'] || row['word'] || row['Word'];
                const meaning = row['词义'] || row['meaning'] || row['Meaning'] || row['释义'];
                const part_of_speech = row['词性'] || row['part_of_speech'] || row['PartOfSpeech'] || row['词类'];
                
                if (!word || !meaning) {
                    invalidRows.push({ row: i + 2, reason: '单词或词义为空' });
                    continue;
                }
                
                currentOrder++;
                const [result] = await connection.execute(
                    'INSERT INTO words (user_id, word, meaning, part_of_speech, order_num) VALUES (?, ?, ?, ?, ?)',
                    [req.user.id, word.toString().trim(), meaning.toString().trim(), part_of_speech?.toString().trim() || null, currentOrder]
                );
                
                validWords.push({
                    id: result.insertId,
                    word: word.toString().trim(),
                    meaning: meaning.toString().trim()
                });
            }
            
            await connection.commit();
            
            res.status(201).json({
                message: `成功导入 ${validWords.length} 个单词${invalidRows.length > 0 ? `，${invalidRows.length} 行数据无效` : ''}`,
                words: validWords,
                invalidRows: invalidRows.length > 0 ? invalidRows : undefined
            });
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('导入单词错误:', error);
        res.status(500).json({ error: '导入单词失败' });
    }
});

// 更新单词
router.put('/:id', authenticate, async (req, res) => {
    try {
        const { id } = req.params;
        const { word, meaning, part_of_speech, order_num } = req.body;
        
        // 检查单词是否存在且属于当前用户
        const [existing] = await pool.execute(
            'SELECT id FROM words WHERE id = ? AND user_id = ?',
            [id, req.user.id]
        );
        
        if (existing.length === 0) {
            return res.status(404).json({ error: '单词不存在或无权限' });
        }
        
        const updates = [];
        const values = [];
        
        if (word !== undefined) {
            updates.push('word = ?');
            values.push(word.trim());
        }
        if (meaning !== undefined) {
            updates.push('meaning = ?');
            values.push(meaning.trim());
        }
        if (part_of_speech !== undefined) {
            updates.push('part_of_speech = ?');
            values.push(part_of_speech?.trim() || null);
        }
        if (order_num !== undefined) {
            updates.push('order_num = ?');
            values.push(order_num);
        }
        
        if (updates.length === 0) {
            return res.status(400).json({ error: '没有要更新的字段' });
        }
        
        values.push(id);
        
        await pool.execute(
            `UPDATE words SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
        
        res.json({ message: '单词更新成功' });
    } catch (error) {
        console.error('更新单词错误:', error);
        res.status(500).json({ error: '更新单词失败' });
    }
});

// 删除单词
router.delete('/:id', authenticate, async (req, res) => {
    try {
        const { id } = req.params;
        
        // 检查单词是否存在且属于当前用户
        const [existing] = await pool.execute(
            'SELECT id FROM words WHERE id = ? AND user_id = ?',
            [id, req.user.id]
        );
        
        if (existing.length === 0) {
            return res.status(404).json({ error: '单词不存在或无权限' });
        }
        
        await pool.execute('DELETE FROM words WHERE id = ?', [id]);
        
        res.json({ message: '单词删除成功' });
    } catch (error) {
        console.error('删除单词错误:', error);
        res.status(500).json({ error: '删除单词失败' });
    }
});

// 清空所有单词
router.delete('/', authenticate, async (req, res) => {
    try {
        await pool.execute('DELETE FROM words WHERE user_id = ?', [req.user.id]);
        res.json({ message: '所有单词已清空' });
    } catch (error) {
        console.error('清空单词错误:', error);
        res.status(500).json({ error: '清空单词失败' });
    }
});

// 下载导入模板
router.get('/template/download', authenticate, (req, res) => {
    const templateData = [
        { '单词': 'apple', '词义': '苹果', '词性': 'n.' },
        { '单词': 'run', '词义': '跑，跑步', '词性': 'v.' },
        { '单词': 'beautiful', '词义': '美丽的，漂亮的', '词性': 'adj.' },
        { '单词': 'quickly', '词义': '快速地', '词性': 'adv.' }
    ];
    
    const wb = xlsx.utils.book_new();
    const ws = xlsx.utils.json_to_sheet(templateData);
    xlsx.utils.book_append_sheet(wb, ws, '单词模板');
    
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const asciiFilename = 'word-template.xlsx';
    const utf8Filename = encodeURIComponent('单词导入模板.xlsx');

    res.setHeader(
        'Content-Disposition',
        `attachment; filename="${asciiFilename}"; filename*=UTF-8''${utf8Filename}`
    );
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
});

module.exports = router;
