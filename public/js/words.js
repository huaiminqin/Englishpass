// 单词管理功能
let allWords = [];

async function loadWords() {
    try {
        const { words } = await api('/words');
        allWords = words;
        renderWordsList(words);
    } catch (error) {
        showToast('加载单词列表失败', 'error');
    }
}

function renderWordsList(words) {
    const tbody = document.getElementById('words-table-body');
    const emptyState = document.getElementById('words-empty-state');
    
    if (words.length === 0) {
        tbody.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    tbody.innerHTML = words.map((w, index) => `
        <tr data-id="${w.id}">
            <td>${index + 1}</td>
            <td><strong>${escapeHtml(w.word)}</strong></td>
            <td>${escapeHtml(w.part_of_speech || '-')}</td>
            <td>${escapeHtml(w.meaning)}</td>
            <td>
                <span class="badge ${getStatusBadgeClass(w.status)}">${getStatusText(w.status)}</span>
            </td>
            <td>
                <button class="btn btn-sm btn-outline" data-action="edit-word" data-word-id="${w.id}">编辑</button>
                <button class="btn btn-sm btn-danger" data-action="delete-word" data-word-id="${w.id}">删除</button>
            </td>
        </tr>
    `).join('');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function searchWords() {
    const query = document.getElementById('word-search').value.toLowerCase().trim();
    if (!query) {
        renderWordsList(allWords);
        return;
    }
    
    const filtered = allWords.filter(w => 
        w.word.toLowerCase().includes(query) || 
        w.meaning.toLowerCase().includes(query)
    );
    renderWordsList(filtered);
}

async function addWord() {
    const word = document.getElementById('add-word').value.trim();
    const pos = document.getElementById('add-pos').value.trim();
    const meaning = document.getElementById('add-meaning').value.trim();
    
    if (!word || !meaning) {
        showToast('请填写单词和词义', 'warning');
        return;
    }
    
    try {
        await api('/words', {
            method: 'POST',
            body: { word, part_of_speech: pos, meaning }
        });
        
        showToast('单词添加成功', 'success');
        document.getElementById('add-word').value = '';
        document.getElementById('add-pos').value = '';
        document.getElementById('add-meaning').value = '';
        loadWords();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function editWord(id) {
    const word = allWords.find(w => w.id === id);
    if (!word) return;
    
    document.getElementById('edit-word-id').value = word.id;
    document.getElementById('edit-word').value = word.word;
    document.getElementById('edit-pos').value = word.part_of_speech || '';
    document.getElementById('edit-meaning').value = word.meaning;
    
    document.getElementById('edit-word-modal').classList.add('active');
}

async function saveEditWord() {
    const id = document.getElementById('edit-word-id').value;
    const word = document.getElementById('edit-word').value.trim();
    const pos = document.getElementById('edit-pos').value.trim();
    const meaning = document.getElementById('edit-meaning').value.trim();
    
    if (!word || !meaning) {
        showToast('请填写单词和词义', 'warning');
        return;
    }
    
    try {
        await api(`/words/${id}`, {
            method: 'PUT',
            body: { word, part_of_speech: pos, meaning }
        });
        
        showToast('单词更新成功', 'success');
        document.getElementById('edit-word-modal').classList.remove('active');
        loadWords();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function deleteWord(id) {
    const word = allWords.find(w => w.id === id);
    showModal({
        title: '确认删除',
        content: `确定要删除单词 "${word?.word || ''}" 吗？`,
        onConfirm: async () => {
            try {
                await api(`/words/${id}`, { method: 'DELETE' });
                showToast('单词删除成功', 'success');
                loadWords();
            } catch (error) {
                showToast(error.message, 'error');
            }
        }
    });
}

function clearAllWords() {
    showModal({
        title: '确认清空',
        content: '确定要删除所有单词吗？此操作不可恢复！',
        confirmText: '确认清空',
        onConfirm: async () => {
            try {
                await api('/words', { method: 'DELETE' });
                showToast('所有单词已清空', 'success');
                loadWords();
            } catch (error) {
                showToast(error.message, 'error');
            }
        }
    });
}

// 批量添加
async function addBatchWords() {
    const text = document.getElementById('batch-words').value.trim();
    if (!text) {
        showToast('请输入单词列表', 'warning');
        return;
    }
    
    const lines = text.split('\n').filter(l => l.trim());
    const words = [];
    
    for (const line of lines) {
        const parts = line.split(/[,，\t]/);
        if (parts.length >= 2) {
            words.push({
                word: parts[0].trim(),
                meaning: parts[1].trim(),
                part_of_speech: parts[2]?.trim() || ''
            });
        }
    }
    
    if (words.length === 0) {
        showToast('没有解析到有效的单词数据', 'warning');
        return;
    }
    
    try {
        await api('/words/batch', {
            method: 'POST',
            body: { words }
        });
        
        showToast(`成功添加 ${words.length} 个单词`, 'success');
        document.getElementById('batch-words').value = '';
        document.getElementById('batch-modal').classList.remove('active');
        loadWords();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 文件上传
function initFileUpload() {
    const uploadArea = document.getElementById('upload-area');
    const fileInput = document.getElementById('file-input');
    
    uploadArea?.addEventListener('click', () => fileInput?.click());
    
    uploadArea?.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });
    
    uploadArea?.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });
    
    uploadArea?.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileUpload(files[0]);
        }
    });
    
    fileInput?.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileUpload(e.target.files[0]);
        }
    });
}

async function handleFileUpload(file) {
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
        showToast('请上传Excel文件(.xlsx或.xls)', 'warning');
        return;
    }
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
        showToast('正在导入...', 'info');
        
        const response = await fetch(`${API_BASE_URL}/api/words/import`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${storage.getToken()}`
            },
            body: formData
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || '导入失败');
        }
        
        showToast(data.message, 'success');
        document.getElementById('import-modal').classList.remove('active');
        loadWords();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function downloadTemplate() {
    try {
        const token = storage.getToken();
        const response = await fetch(`${API_BASE_URL}/api/words/template/download`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) throw new Error('下载失败');
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = '单词导入模板.xlsx';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();
    } catch (error) {
        showToast('下载模板失败: ' + error.message, 'error');
    }
}

// 初始化单词管理
document.getElementById('words-page')?.addEventListener('show', loadWords);

// 事件监听
document.getElementById('word-search')?.addEventListener('input', debounce(searchWords, 300));
document.getElementById('add-word-btn')?.addEventListener('click', addWord);
document.getElementById('save-edit-word')?.addEventListener('click', saveEditWord);
document.getElementById('clear-all-btn')?.addEventListener('click', clearAllWords);
document.getElementById('save-batch-btn')?.addEventListener('click', addBatchWords);
document.getElementById('download-template-btn')?.addEventListener('click', downloadTemplate);

document.getElementById('words-table-body')?.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;

    const wordId = Number(button.dataset.wordId);
    if (button.dataset.action === 'edit-word') {
        editWord(wordId);
    } else if (button.dataset.action === 'delete-word') {
        deleteWord(wordId);
    }
});

// 模态框关闭
document.getElementById('close-edit-modal')?.addEventListener('click', () => {
    document.getElementById('edit-word-modal').classList.remove('active');
});

document.getElementById('close-batch-modal')?.addEventListener('click', () => {
    document.getElementById('batch-modal').classList.remove('active');
});

document.getElementById('close-import-modal')?.addEventListener('click', () => {
    document.getElementById('import-modal').classList.remove('active');
});

// 显示模态框按钮
document.getElementById('batch-add-btn')?.addEventListener('click', () => {
    document.getElementById('batch-modal').classList.add('active');
});

document.getElementById('import-btn')?.addEventListener('click', () => {
    document.getElementById('import-modal').classList.add('active');
});

initFileUpload();

window.loadWords = loadWords;
window.searchWords = searchWords;
window.addWord = addWord;
window.editWord = editWord;
window.saveEditWord = saveEditWord;
window.deleteWord = deleteWord;
window.clearAllWords = clearAllWords;
window.addBatchWords = addBatchWords;
window.handleFileUpload = handleFileUpload;
window.downloadTemplate = downloadTemplate;
