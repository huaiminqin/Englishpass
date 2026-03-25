// 认证相关功能
async function initAuth() {
    // 登录表单
    document.getElementById('login-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;
        
        if (!username || !password) {
            showToast('请填写用户名和密码', 'warning');
            return;
        }
        
        const btn = e.target.querySelector('button[type="submit"]');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<span class="loading"></span> 登录中...';
        btn.disabled = true;
        
        try {
            const data = await api('/auth/login', {
                method: 'POST',
                body: { username, password }
            });
            
            storage.setToken(data.token);
            storage.setUser(data.user);
            showToast('登录成功', 'success');
            updateUIForUser(data.user);
            showMainApp();
            loadDashboard();
        } catch (error) {
            showToast(error.message, 'error');
        } finally {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    });
    
    // 注册表单
    document.getElementById('register-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('reg-username').value.trim();
        const email = document.getElementById('reg-email').value.trim();
        const password = document.getElementById('reg-password').value;
        const confirmPassword = document.getElementById('reg-confirm-password').value;
        
        if (!username || !email || !password) {
            showToast('请填写所有必填字段', 'warning');
            return;
        }
        
        if (password.length < 6) {
            showToast('密码至少需要6个字符', 'warning');
            return;
        }
        
        if (password !== confirmPassword) {
            showToast('两次输入的密码不一致', 'error');
            return;
        }
        
        const btn = e.target.querySelector('button[type="submit"]');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<span class="loading"></span> 注册中...';
        btn.disabled = true;
        
        try {
            await api('/auth/register', {
                method: 'POST',
                body: { username, email, password }
            });
            
            showToast('注册成功，请登录', 'success');
            showPage('login-page');
            e.target.reset();
        } catch (error) {
            showToast(error.message, 'error');
        } finally {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    });
    
    // 切换登录/注册
    document.getElementById('show-register')?.addEventListener('click', (e) => {
        e.preventDefault();
        showPage('register-page');
    });
    
    document.getElementById('show-login')?.addEventListener('click', (e) => {
        e.preventDefault();
        showPage('login-page');
    });
    
    // 登出
    document.getElementById('logout-btn')?.addEventListener('click', () => {
        showModal({
            title: '确认登出',
            content: '确定要退出登录吗？',
            onConfirm: () => {
                storage.removeToken();
                storage.removeUser();
                showToast('已退出登录', 'info');
                showLoginPage();
                return true;
            }
        });
    });
    
    // 修改密码
    document.getElementById('change-password-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const currentPassword = document.getElementById('current-password').value;
        const newPassword = document.getElementById('new-password').value;
        const confirmPassword = document.getElementById('confirm-new-password').value;
        
        if (!currentPassword || !newPassword) {
            showToast('请填写所有密码字段', 'warning');
            return;
        }
        
        if (newPassword.length < 6) {
            showToast('新密码至少需要6个字符', 'warning');
            return;
        }
        
        if (newPassword !== confirmPassword) {
            showToast('两次输入的新密码不一致', 'error');
            return;
        }
        
        const btn = e.target.querySelector('button[type="submit"]');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<span class="loading"></span> 修改中...';
        btn.disabled = true;
        
        try {
            await api('/auth/change-password', {
                method: 'POST',
                body: { currentPassword, newPassword }
            });
            
            showToast('密码修改成功', 'success');
            e.target.reset();
            document.getElementById('change-password-modal').classList.remove('active');
        } catch (error) {
            showToast(error.message, 'error');
        } finally {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    });
    
    // 请求密码重置
    document.getElementById('request-reset-btn')?.addEventListener('click', async () => {
        showModal({
            title: '请求密码重置',
            content: '确定要通知管理员重置密码吗？管理员会将您的密码重置为"123456"。',
            onConfirm: async () => {
                try {
                    await api('/users/request-password-reset', {
                        method: 'POST'
                    });
                    showToast('密码重置请求已提交，请等待管理员处理', 'success');
                } catch (error) {
                    showToast(error.message, 'error');
                    return false;
                }
            }
        });
    });
}

// 初始化修改密码模态框
document.getElementById('change-password-btn')?.addEventListener('click', () => {
    document.getElementById('change-password-modal').classList.add('active');
});

document.getElementById('close-change-password')?.addEventListener('click', () => {
    document.getElementById('change-password-modal').classList.remove('active');
});

window.initAuth = initAuth;
