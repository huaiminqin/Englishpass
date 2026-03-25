// 仪表盘功能
async function loadDashboard() {
    try {
        // 获取统计数据
        const stats = await api('/practice/stats');
        
        animateCount(document.getElementById('stat-total'), stats.total);
        animateCount(document.getElementById('stat-passed'), stats.passed);
        animateCount(document.getElementById('stat-wrong'), stats.wrong);
        animateCount(document.getElementById('stat-learning'), stats.learning);
        animateCount(document.getElementById('stat-rate'), stats.masteredRate, '%');
        document.getElementById('progress-fill').style.width = stats.masteredRate + '%';
        
        // 加载最近学习的单词
        const { words } = await api('/words');
        if (typeof updateAppFloatWordPool === 'function') {
            updateAppFloatWordPool(words);
            if (typeof renderAppFloatLetters === 'function') {
                renderAppFloatLetters();
            }
        }
        const recentWords = words.slice(0, 5);
        
        const recentWordsList = document.getElementById('recent-words');
        if (recentWords.length === 0) {
            recentWordsList.innerHTML = `
                <div class="empty-state">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
                    </svg>
                    <h3>还没有单词</h3>
                    <p>快去导入一些单词开始学习吧</p>
                </div>
            `;
        } else {
            recentWordsList.innerHTML = recentWords.map(w => `
                <div class="word-item">
                    <div class="word-info">
                        <span class="word-text">${escapeHtml(w.word)}</span>
                        <span class="word-meaning">${escapeHtml(w.meaning)}</span>
                    </div>
                    <span class="badge ${getStatusBadgeClass(w.status)}">${getStatusText(w.status)}</span>
                </div>
            `).join('');
        }
        
        // 加载错题本预览
        const { words: wrongWords } = await api('/practice/wrong-book');
        const previewWrongWords = wrongWords.slice(0, 3);
        
        const wrongBookList = document.getElementById('wrong-book-preview');
        if (previewWrongWords.length === 0) {
            wrongBookList.innerHTML = '<p style="color: var(--text-light); text-align: center;">暂无错题</p>';
        } else {
            wrongBookList.innerHTML = previewWrongWords.map(w => `
                <div class="word-item wrong-item">
                    <div class="word-info">
                        <span class="word-text">${escapeHtml(w.word)}</span>
                        <span class="wrong-count">答错 ${w.wrong_count} 次</span>
                    </div>
                </div>
            `).join('');
        }
        
        // 更新用户信息显示
        const user = storage.getUser();
        if (user) {
            document.getElementById('user-name').textContent = user.username;
            document.getElementById('user-role').textContent = getRoleText(user.role);
        }
        
    } catch (error) {
        showToast('加载仪表盘数据失败', 'error');
    }
}

function animateCount(el, target, suffix = '') {
    if (!el) return;

    const to = Number(target) || 0;
    const from = Number(el.dataset.value || 0);
    const duration = 420;
    const start = performance.now();

    function frame(now) {
        const progress = Math.min((now - start) / duration, 1);
        const value = Math.round(from + (to - from) * progress);
        el.textContent = `${value}${suffix}`;

        if (progress < 1) {
            requestAnimationFrame(frame);
        } else {
            el.dataset.value = String(to);
        }
    }

    requestAnimationFrame(frame);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getStatusBadgeClass(status) {
    const map = {
        'passed': 'badge-success',
        'wrong': 'badge-error',
        'learning': 'badge-info'
    };
    return map[status] || 'badge-info';
}

function getStatusText(status) {
    const map = {
        'passed': '已掌握',
        'wrong': '需复习',
        'learning': '学习中',
        '': '学习中'
    };
    return map[status] || '学习中';
}

function getRoleText(role) {
    const map = {
        'user': '普通用户',
        'admin': '管理员',
        'super_admin': '超级管理员'
    };
    return map[role] || '用户';
}

document.getElementById('dashboard-page')?.addEventListener('show', loadDashboard);

document.getElementById('view-all-wrong-book')?.addEventListener('click', (e) => {
    e.preventDefault();
    showPage('practice-page');
    const wrongTab = document.querySelector('#practice-page .tab[data-tab="wrong-book"]');
    if (wrongTab) wrongTab.click();
});

window.loadDashboard = loadDashboard;
window.getStatusBadgeClass = getStatusBadgeClass;
window.getStatusText = getStatusText;
window.getRoleText = getRoleText;
