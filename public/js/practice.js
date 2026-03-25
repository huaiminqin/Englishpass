// 刷单词练习功能
let practiceWords = [];
let currentIndex = 0;
let practiceMode = 'en-to-cn'; // 'en-to-cn' or 'cn-to-en'
let practiceOrder = 'order'; // 'order' or 'random'
let currentAnswer = '';

async function startPractice() {
    practiceMode = document.getElementById('practice-type').value;
    practiceOrder = document.getElementById('practice-order').value;
    
    try {
        const { words } = await api(`/practice?type=${practiceMode}&mode=${practiceOrder}&excludePassed=true`);
        
        if (words.length === 0) {
            showToast('没有可练习的单词，请先导入单词或取消"跳过已掌握单词"选项', 'warning');
            return;
        }
        
        practiceWords = words;
        currentIndex = 0;
        
        document.getElementById('practice-setup').classList.add('hidden');
        document.getElementById('practice-session').classList.remove('hidden');
        
        updateProgress();
        showCurrentWord();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function showCurrentWord() {
    if (currentIndex >= practiceWords.length) {
        showPracticeComplete();
        return;
    }
    
    const word = practiceWords[currentIndex];
    const card = document.getElementById('practice-card');
    const input = document.getElementById('answer-input');
    const resultDiv = document.getElementById('answer-result');
    const passBtn = document.getElementById('pass-btn');
    
    resultDiv.innerHTML = '';
    resultDiv.className = '';
    input.value = '';
    input.disabled = false;
    input.focus();
    passBtn.disabled = false;
    
    if (practiceMode === 'en-to-cn') {
        card.innerHTML = `
            <div class="word-display">${escapeHtml(word.word)}</div>
            <div class="word-hint">${word.part_of_speech || ''}</div>
            <div class="word-subtitle">请输入中文释义</div>
        `;
    } else {
        card.innerHTML = `
            <div class="word-display-cn">${escapeHtml(word.meaning)}</div>
            <div class="word-hint">${word.part_of_speech || ''}</div>
            <div class="word-subtitle">请输入英文单词</div>
        `;
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

async function checkAnswer() {
    const input = document.getElementById('answer-input');
    const answer = input.value.trim();
    
    if (!answer) {
        showToast('请输入答案', 'warning');
        return;
    }
    
    const word = practiceWords[currentIndex];
    
    try {
        const result = await api('/practice/check', {
            method: 'POST',
            body: {
                wordId: word.id,
                answer: answer,
                type: practiceMode
            }
        });
        
        const resultDiv = document.getElementById('answer-result');
        input.disabled = true;
        
        if (result.isCorrect) {
            resultDiv.innerHTML = `
                <div class="result-correct">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"/>
                        <path d="M8 12l3 3 5-5"/>
                    </svg>
                    <span>回答正确！</span>
                </div>
            `;
            resultDiv.className = 'result-correct';
            
            // 显示Pass按钮
            document.getElementById('pass-btn').classList.remove('hidden');
            
            // 2秒后自动下一题
            setTimeout(() => nextWord(), 2000);
        } else {
            resultDiv.innerHTML = `
                <div class="result-wrong">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"/>
                        <path d="M15 9l-6 6M9 9l6 6"/>
                    </svg>
                    <div>
                        <div>回答错误</div>
                        <div class="correct-answer">正确答案：${escapeHtml(result.correctAnswer)}</div>
                    </div>
                </div>
            `;
            resultDiv.className = 'result-wrong';
            
            // 询问是否加入错题本
            setTimeout(() => {
                showModal({
                    title: '加入错题本？',
                    content: '这个单词答错了，是否加入错题本以便日后复习？',
                    confirmText: '加入',
                    cancelText: '不加入',
                    onConfirm: async () => {
                        try {
                            await api('/practice/add-to-wrong', {
                                method: 'POST',
                                body: { wordId: word.id }
                            });
                            showToast('已加入错题本', 'success');
                        } catch (error) {
                            showToast(error.message, 'error');
                        }
                        nextWord();
                    },
                    onCancel: () => {
                        nextWord();
                    }
                });
            }, 500);
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function nextWord() {
    currentIndex++;
    updateProgress();
    showCurrentWord();
}

function updateProgress() {
    const total = practiceWords.length;
    const current = Math.min(currentIndex + 1, total);
    const percent = total > 0 ? (currentIndex / total) * 100 : 0;
    
    document.getElementById('progress-text').textContent = `${current} / ${total}`;
    document.getElementById('practice-progress-bar').style.width = `${percent}%`;
}

function showPracticeComplete() {
    document.getElementById('practice-session').classList.add('hidden');
    document.getElementById('practice-complete').classList.remove('hidden');
}

function endPractice() {
    document.getElementById('practice-session').classList.add('hidden');
    document.getElementById('practice-complete').classList.add('hidden');
    document.getElementById('practice-setup').classList.remove('hidden');
    practiceWords = [];
    currentIndex = 0;
}

async function passWord() {
    const word = practiceWords[currentIndex];
    
    try {
        await api('/practice/pass', {
            method: 'POST',
            body: { wordId: word.id }
        });
        
        showToast('已标记为熟知', 'success');
        document.getElementById('pass-btn').disabled = true;
        
        // 1.5秒后自动下一题
        setTimeout(() => nextWord(), 1500);
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 错题本功能
async function loadWrongBook() {
    try {
        const { words } = await api('/practice/wrong-book');
        renderWrongBook(words);
    } catch (error) {
        showToast('加载错题本失败', 'error');
    }
}

function renderWrongBook(words) {
    const container = document.getElementById('wrong-book-list');
    
    if (words.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M9 11l3 3L22 4"/>
                    <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>
                </svg>
                <h3>暂无错题</h3>
                <p>恭喜你，还没有答错的单词！</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = words.map(w => `
        <div class="word-card-item wrong">
            <div class="word-info">
                <div class="word-title">${escapeHtml(w.word)}</div>
                <div class="word-pos">${w.part_of_speech || ''}</div>
                <div class="word-meaning">${escapeHtml(w.meaning)}</div>
            </div>
            <div class="word-meta">
                <span class="wrong-badge">答错 ${w.wrong_count} 次</span>
                <button class="btn btn-sm btn-outline" data-action="restore-word" data-from="wrong-book" data-word-id="${w.id}">移出错题本</button>
            </div>
        </div>
    `).join('');
}

// 已掌握单词
async function loadPassedWords() {
    try {
        const { words } = await api('/practice/passed');
        renderPassedWords(words);
    } catch (error) {
        showToast('加载已掌握单词失败', 'error');
    }
}

function renderPassedWords(words) {
    const container = document.getElementById('passed-words-list');
    
    if (words.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M8 12l3 3 5-5"/>
                </svg>
                <h3>暂无已掌握单词</h3>
                <p>练习时答对的单词可以标记为"熟知"，将在这里显示</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = words.map(w => `
        <div class="word-card-item passed">
            <div class="word-info">
                <div class="word-title">${escapeHtml(w.word)}</div>
                <div class="word-pos">${w.part_of_speech || ''}</div>
                <div class="word-meaning">${escapeHtml(w.meaning)}</div>
            </div>
            <div class="word-meta">
                <span class="passed-badge">已掌握</span>
                <button class="btn btn-sm btn-outline" data-action="restore-word" data-from="passed" data-word-id="${w.id}">恢复学习</button>
            </div>
        </div>
    `).join('');
}

async function restoreWord(wordId, from) {
    try {
        await api('/practice/restore', {
            method: 'POST',
            body: { wordId }
        });
        
        showToast('已恢复到学习状态', 'success');
        
        if (from === 'wrong-book') {
            loadWrongBook();
        } else {
            loadPassedWords();
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 事件监听
document.getElementById('start-practice-btn')?.addEventListener('click', startPractice);
document.getElementById('submit-answer-btn')?.addEventListener('click', checkAnswer);
document.getElementById('pass-btn')?.addEventListener('click', passWord);
document.getElementById('end-practice-btn')?.addEventListener('click', endPractice);
document.getElementById('restart-practice-btn')?.addEventListener('click', endPractice);

document.getElementById('answer-input')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        checkAnswer();
    }
});

document.getElementById('wrong-book-list')?.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action="restore-word"]');
    if (!button) return;

    restoreWord(Number(button.dataset.wordId), button.dataset.from);
});

document.getElementById('passed-words-list')?.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action="restore-word"]');
    if (!button) return;

    restoreWord(Number(button.dataset.wordId), button.dataset.from);
});

// 标签页切换
document.querySelectorAll('.tabs .tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.tabs .tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        
        const tabName = tab.dataset.tab;
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.toggle('hidden', content.dataset.tab !== tabName);
        });
        
        if (tabName === 'wrong-book') {
            loadWrongBook();
        } else if (tabName === 'passed') {
            loadPassedWords();
        }
    });
});

window.startPractice = startPractice;
window.checkAnswer = checkAnswer;
window.passWord = passWord;
window.nextWord = nextWord;
window.endPractice = endPractice;
window.loadWrongBook = loadWrongBook;
window.loadPassedWords = loadPassedWords;
window.restoreWord = restoreWord;
