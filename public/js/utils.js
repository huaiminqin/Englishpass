// API 基础配置
const API_BASE_URL = '';

// 存储工具
const storage = {
    getToken: () => localStorage.getItem('token'),
    setToken: (token) => localStorage.setItem('token', token),
    removeToken: () => localStorage.removeItem('token'),
    getUser: () => {
        const user = localStorage.getItem('user');
        return user ? JSON.parse(user) : null;
    },
    setUser: (user) => localStorage.setItem('user', JSON.stringify(user)),
    removeUser: () => localStorage.removeItem('user')
};

const FLOAT_LETTER_POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const FLOAT_WORD_POOL = [
    'SUCCESS', 'EXCELLENT', 'GREAT', 'FOCUS', 'BRAVE',
    'KEEP GOING', 'YOU CAN', 'WELL DONE', 'PROGRESS', 'PERSIST'
];
let APP_IMPORTED_WORD_POOL = [];

// API 请求工具
async function api(endpoint, options = {}) {
    const url = `${API_BASE_URL}/api${endpoint}`;
    
    const config = {
        headers: {
            'Content-Type': 'application/json',
            ...options.headers
        },
        ...options
    };
    
    const token = storage.getToken();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    
    if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
        config.body = JSON.stringify(config.body);
    }
    
    try {
        const response = await fetch(url, config);
        const data = await response.json();
        
        if (!response.ok) {
            if (response.status === 401) {
                storage.removeToken();
                storage.removeUser();
                showLoginPage();
            }
            throw new Error(data.error || '请求失败');
        }
        
        return data;
    } catch (error) {
        if (error.message === 'Failed to fetch') {
            throw new Error('无法连接到服务器，请检查网络连接');
        }
        throw error;
    }
}

function updateAppFloatWordPool(words = []) {
    const uniqueWords = Array.from(new Set(
        words
            .map(item => (item?.word || '').toString().trim())
            .filter(word => word.length > 1)
    ));

    APP_IMPORTED_WORD_POOL = uniqueWords.slice(0, 80);
}

function renderAppFloatLetters() {
    const container = document.getElementById('app-float-letters');
    if (!container) return;

    const tokens = [];
    for (let i = 0; i < 9; i++) tokens.push(randomFrom(FLOAT_LETTER_POOL));

    const sourceWords = APP_IMPORTED_WORD_POOL.length > 0 ? APP_IMPORTED_WORD_POOL : FLOAT_WORD_POOL;
    const shuffledWords = [...sourceWords].sort(() => Math.random() - 0.5);
    shuffledWords.slice(0, 4).forEach(word => tokens.push(word));

    container.innerHTML = '';

    tokens.forEach((token) => {
        const span = document.createElement('span');
        const isWord = token.length > 1;

        span.textContent = token;
        const edgeX = Math.random() < 0.55
            ? (5 + Math.random() * 24)
            : (72 + Math.random() * 23);
        span.style.setProperty('--x', `${edgeX.toFixed(2)}%`);
        span.style.setProperty('--y', `${(8 + Math.random() * 82).toFixed(2)}%`);
        span.style.setProperty('--d', `${(-Math.random() * 9).toFixed(2)}s`);
        span.style.setProperty('--dur', `${(12 + Math.random() * 9).toFixed(2)}s`);
        span.style.setProperty('--dx', `${(-36 + Math.random() * 72).toFixed(0)}px`);
        span.style.setProperty('--dy', `${(-24 + Math.random() * 48).toFixed(0)}px`);
        span.style.setProperty('--r', `${(-5 + Math.random() * 10).toFixed(1)}deg`);
        span.style.setProperty('--s', isWord
            ? `${(0.9 + Math.random() * 0.6).toFixed(2)}rem`
            : `${(1.2 + Math.random() * 0.62).toFixed(2)}rem`
        );

        container.appendChild(span);
    });
}

// Toast 提示
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container') || createToastContainer();
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = {
        success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>',
        error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/></svg>',
        warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
        info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    }[type];
    
    toast.innerHTML = `${icon}<span>${message}</span>`;
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function createToastContainer() {
    const container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
    return container;
}

// 模态框
function showModal(options) {
    const { title, content, onConfirm, onCancel, showCancel = true, confirmText = '确认', cancelText = '取消' } = options;
    
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay active';
    overlay.innerHTML = `
        <div class="modal">
            <div class="modal-header">
                <h3 class="modal-title">${title}</h3>
                <button class="modal-close">&times;</button>
            </div>
            <div class="modal-body">
                ${content}
            </div>
            <div class="modal-footer">
                ${showCancel ? `<button class="btn btn-outline modal-cancel">${cancelText}</button>` : ''}
                <button class="btn btn-primary modal-confirm">${confirmText}</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(overlay);
    
    const closeModal = () => overlay.remove();
    
    overlay.querySelector('.modal-close').onclick = () => {
        closeModal();
        onCancel?.();
    };
    
    if (showCancel) {
        overlay.querySelector('.modal-cancel').onclick = () => {
            closeModal();
            onCancel?.();
        };
    }
    
    overlay.querySelector('.modal-confirm').onclick = async () => {
        if (onConfirm) {
            const result = await onConfirm();
            if (result !== false) {
                closeModal();
            }
        } else {
            closeModal();
        }
    };
    
    overlay.onclick = (e) => {
        if (e.target === overlay) {
            closeModal();
            onCancel?.();
        }
    };
}

// 页面导航
function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => {
        page.classList.add('hidden');
        page.classList.remove('page-enter');
    });

    const activePage = document.getElementById(pageId);
    if (activePage) {
        activePage.classList.remove('hidden');
        requestAnimationFrame(() => activePage.classList.add('page-enter'));
    }
    
    // 更新导航状态
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.toggle('active', link.dataset.page === pageId);
    });

    const appContainer = document.getElementById('app-container');
    if (appContainer && !appContainer.classList.contains('hidden')) {
        renderAppFloatLetters();
    }
}

function randomFrom(pool) {
    return pool[Math.floor(Math.random() * pool.length)];
}

function renderAuthFloatLetters() {
    const container = document.getElementById('auth-float-letters');
    if (!container) return;

    const tokens = [];
    for (let i = 0; i < 12; i++) tokens.push(randomFrom(FLOAT_LETTER_POOL));
    for (let i = 0; i < 5; i++) tokens.push(randomFrom(FLOAT_WORD_POOL));

    container.innerHTML = '';

    tokens.forEach((token) => {
        const span = document.createElement('span');
        const isWord = token.length > 1;

        span.textContent = token;
        span.style.setProperty('--x', `${(4 + Math.random() * 92).toFixed(2)}%`);
        span.style.setProperty('--y', `${(6 + Math.random() * 86).toFixed(2)}%`);
        span.style.setProperty('--d', `${(-Math.random() * 10).toFixed(2)}s`);
        span.style.setProperty('--dur', `${(7 + Math.random() * 8).toFixed(2)}s`);
        span.style.setProperty('--dx', `${(-46 + Math.random() * 92).toFixed(0)}px`);
        span.style.setProperty('--dy', `${(-30 + Math.random() * 60).toFixed(0)}px`);
        span.style.setProperty('--r', `${(-8 + Math.random() * 16).toFixed(1)}deg`);
        span.style.setProperty('--s', isWord
            ? `${(0.95 + Math.random() * 0.75).toFixed(2)}rem`
            : `${(2.1 + Math.random() * 2.1).toFixed(2)}rem`
        );

        container.appendChild(span);
    });
}

// 显示登录页面
function showLoginPage() {
    document.getElementById('app-container').classList.add('hidden');
    document.getElementById('auth-container').classList.remove('hidden');
    renderAuthFloatLetters();
    showPage('login-page');
}

// 显示主应用
function showMainApp() {
    document.getElementById('auth-container').classList.add('hidden');
    document.getElementById('app-container').classList.remove('hidden');
    renderAppFloatLetters();
}

// 检查登录状态
async function checkAuth() {
    const token = storage.getToken();
    if (!token) {
        showLoginPage();
        return false;
    }
    
    try {
        const data = await api('/auth/me');
        storage.setUser(data.user);
        updateUIForUser(data.user);
        showMainApp();
        return true;
    } catch (error) {
        storage.removeToken();
        storage.removeUser();
        showLoginPage();
        return false;
    }
}

// 更新UI根据用户角色
function updateUIForUser(user) {
    const adminOnly = document.querySelectorAll('.admin-only');
    const superAdminOnly = document.querySelectorAll('.super-admin-only');
    
    adminOnly.forEach(el => {
        el.classList.toggle('hidden', user.role === 'user');
    });
    
    superAdminOnly.forEach(el => {
        el.classList.toggle('hidden', user.role !== 'super_admin');
    });
}

// 格式化日期
function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// 防抖函数
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// 导出
window.api = api;
window.storage = storage;
window.showToast = showToast;
window.showModal = showModal;
window.showPage = showPage;
window.showLoginPage = showLoginPage;
window.showMainApp = showMainApp;
window.checkAuth = checkAuth;
window.updateUIForUser = updateUIForUser;
window.formatDate = formatDate;
window.debounce = debounce;
window.renderAuthFloatLetters = renderAuthFloatLetters;
window.updateAppFloatWordPool = updateAppFloatWordPool;
window.renderAppFloatLetters = renderAppFloatLetters;
