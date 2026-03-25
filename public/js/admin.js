// 管理员功能
let allUsers = [];
let passwordResetRequests = [];

async function loadUsers() {
    try {
        const { users } = await api('/users');
        allUsers = users;
        renderUsersList(users);
    } catch (error) {
        showToast('加载用户列表失败', 'error');
    }
}

function renderUsersList(users) {
    const tbody = document.getElementById('users-table-body');
    const emptyState = document.getElementById('users-empty-state');
    
    if (users.length === 0) {
        tbody.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    tbody.innerHTML = users.map(u => `
        <tr data-id="${u.id}">
            <td>${u.id}</td>
            <td><strong>${escapeHtml(u.username)}</strong></td>
            <td>${escapeHtml(u.email)}</td>
            <td>
                <span class="badge ${getRoleBadgeClass(u.role)}">${getRoleText(u.role)}</span>
            </td>
            <td>
                <span class="badge ${u.status === 'active' ? 'badge-success' : 'badge-error'}">
                    ${u.status === 'active' ? '正常' : '已禁用'}
                </span>
            </td>
            <td>${formatDate(u.created_at)}</td>
            <td>${formatDate(u.last_login)}</td>
            <td>
                ${renderUserActions(u)}
            </td>
        </tr>
    `).join('');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getRoleBadgeClass(role) {
    const map = {
        'super_admin': 'badge-error',
        'admin': 'badge-warning',
        'user': 'badge-info'
    };
    return map[role] || 'badge-info';
}

function getRoleText(role) {
    const map = {
        'super_admin': '超级管理员',
        'admin': '管理员',
        'user': '普通用户'
    };
    return map[role] || '用户';
}

function renderUserActions(user) {
    const currentUser = storage.getUser();
    const actions = [];
    
    // 重置密码按钮（管理员和超级管理员都可以）
    actions.push(`<button class="btn btn-sm btn-outline" data-action="reset-password" data-user-id="${user.id}">重置密码</button>`);
    
    // 禁用/启用按钮（不能操作超级管理员）
    if (user.role !== 'super_admin') {
        if (user.status === 'active') {
            actions.push(`<button class="btn btn-sm btn-danger" data-action="toggle-status" data-user-id="${user.id}" data-status="disabled">禁用</button>`);
        } else {
            actions.push(`<button class="btn btn-sm btn-secondary" data-action="toggle-status" data-user-id="${user.id}" data-status="active">启用</button>`);
        }
    }
    
    // 设置/取消管理员（仅超级管理员）
    if (currentUser?.role === 'super_admin' && user.role !== 'super_admin') {
        if (user.role === 'admin') {
            actions.push(`<button class="btn btn-sm btn-outline" data-action="set-role" data-user-id="${user.id}" data-role="user">取消管理员</button>`);
        } else {
            actions.push(`<button class="btn btn-sm btn-accent" data-action="set-role" data-user-id="${user.id}" data-role="admin">设为管理员</button>`);
        }
        // 删除用户按钮
        actions.push(`<button class="btn btn-sm btn-danger" data-action="delete-user" data-user-id="${user.id}">删除</button>`);
    }
    
    return actions.join(' ');
}

async function toggleUserStatus(userId, status) {
    const action = status === 'active' ? '启用' : '禁用';
    
    showModal({
        title: `确认${action}`,
        content: `确定要${action}该用户账号吗？`,
        onConfirm: async () => {
            try {
                await api(`/users/${userId}/status`, {
                    method: 'PUT',
                    body: { status }
                });
                showToast(`用户已${action}`, 'success');
                loadUsers();
            } catch (error) {
                showToast(error.message, 'error');
            }
        }
    });
}

async function setUserRole(userId, role) {
    const action = role === 'admin' ? '设为管理员' : '取消管理员权限';
    
    showModal({
        title: `确认${action}`,
        content: `确定要${action}吗？`,
        onConfirm: async () => {
            try {
                await api(`/users/${userId}/role`, {
                    method: 'PUT',
                    body: { role }
                });
                showToast(action + '成功', 'success');
                loadUsers();
            } catch (error) {
                showToast(error.message, 'error');
            }
        }
    });
}

async function resetUserPassword(userId) {
    showModal({
        title: '确认重置密码',
        content: '确定要重置该用户的密码吗？密码将被重置为 "123456"。',
        confirmText: '确认重置',
        onConfirm: async () => {
            try {
                await api(`/users/${userId}/reset-password`, {
                    method: 'POST'
                });
                showToast('密码已重置为 123456', 'success');
            } catch (error) {
                showToast(error.message, 'error');
            }
        }
    });
}

async function deleteUser(userId) {
    showModal({
        title: '确认删除用户',
        content: '确定要删除该用户吗？此操作不可恢复，该用户的所有数据将被删除！',
        confirmText: '确认删除',
        onConfirm: async () => {
            try {
                await api(`/users/${userId}`, {
                    method: 'DELETE'
                });
                showToast('用户已删除', 'success');
                loadUsers();
            } catch (error) {
                showToast(error.message, 'error');
            }
        }
    });
}

// 搜索用户
function searchUsers() {
    const query = document.getElementById('user-search').value.toLowerCase().trim();
    if (!query) {
        renderUsersList(allUsers);
        return;
    }
    
    const filtered = allUsers.filter(u => 
        u.username.toLowerCase().includes(query) || 
        u.email.toLowerCase().includes(query)
    );
    renderUsersList(filtered);
}

// 加载密码重置请求
async function loadPasswordResetRequests() {
    try {
        const { requests } = await api('/users/password-reset-requests');
        passwordResetRequests = requests;
        renderPasswordResetRequests(requests);
    } catch (error) {
        showToast('加载密码重置请求失败', 'error');
    }
}

function renderPasswordResetRequests(requests) {
    const tbody = document.getElementById('reset-requests-body');
    const emptyState = document.getElementById('reset-requests-empty');
    const badge = document.getElementById('reset-requests-badge');
    
    badge.textContent = requests.length;
    badge.style.display = requests.length > 0 ? 'inline-flex' : 'none';
    
    if (requests.length === 0) {
        tbody.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    tbody.innerHTML = requests.map(r => `
        <tr>
            <td>${r.id}</td>
            <td><strong>${escapeHtml(r.username)}</strong></td>
            <td>${escapeHtml(r.email)}</td>
            <td>${formatDate(r.requested_at)}</td>
            <td>
                <button class="btn btn-sm btn-primary" data-action="handle-reset-request" data-user-id="${r.user_id}">重置密码</button>
            </td>
        </tr>
    `).join('');
}

async function handleResetRequest(userId) {
    showModal({
        title: '处理密码重置请求',
        content: '确定要重置该用户的密码吗？密码将被重置为 "123456"，并自动完成此请求。',
        confirmText: '确认重置',
        onConfirm: async () => {
            try {
                await api(`/users/${userId}/reset-password`, {
                    method: 'POST'
                });
                showToast('密码已重置为 123456', 'success');
                loadPasswordResetRequests();
            } catch (error) {
                showToast(error.message, 'error');
            }
        }
    });
}

// 初始化
document.getElementById('admin-page')?.addEventListener('show', () => {
    loadUsers();
    loadPasswordResetRequests();
});

document.getElementById('user-search')?.addEventListener('input', debounce(searchUsers, 300));

document.getElementById('users-table-body')?.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;

    const action = button.dataset.action;
    const userId = Number(button.dataset.userId);

    if (action === 'reset-password') {
        resetUserPassword(userId);
    } else if (action === 'toggle-status') {
        toggleUserStatus(userId, button.dataset.status);
    } else if (action === 'set-role') {
        setUserRole(userId, button.dataset.role);
    } else if (action === 'delete-user') {
        deleteUser(userId);
    }
});

document.getElementById('reset-requests-body')?.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action="handle-reset-request"]');
    if (!button) return;

    handleResetRequest(Number(button.dataset.userId));
});

// 标签页切换
document.querySelectorAll('#admin-page .tabs .tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('#admin-page .tabs .tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        
        const tabName = tab.dataset.tab;
        document.querySelectorAll('#admin-page .tab-content').forEach(content => {
            content.classList.toggle('hidden', content.dataset.tab !== tabName);
        });
        
        if (tabName === 'reset-requests') {
            loadPasswordResetRequests();
        }
    });
});

window.loadUsers = loadUsers;
window.toggleUserStatus = toggleUserStatus;
window.setUserRole = setUserRole;
window.resetUserPassword = resetUserPassword;
window.deleteUser = deleteUser;
window.searchUsers = searchUsers;
window.loadPasswordResetRequests = loadPasswordResetRequests;
window.handleResetRequest = handleResetRequest;
