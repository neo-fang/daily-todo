class TodoApp {
    constructor() {
        this.tasks = [];
        this.taskPool = [];
        this.settings = {
            reminderFrequency: 1,
            reminderDays: 3
        };
        this.currentDate = this.getFormattedDate();
        this.reminderCheckInterval = null;
        this.init();
    }

    init() {
        this.loadTasks();
        this.loadTaskPool();
        this.loadSettings();
        this.setupEventListeners();
        this.updateCurrentDate();
        this.renderTasks();
        this.renderTaskPool();
        this.renderSettings();
        this.checkAndShowNotification();
        this.startReminderChecker();
    }

    getFormattedDate() {
        const now = new Date();
        const options = {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long'
        };
        return now.toLocaleDateString('zh-CN', options);
    }

    updateCurrentDate() {
        document.getElementById('currentDate').textContent = this.currentDate;
    }

    loadTasks() {
        const stored = localStorage.getItem('todoTasks');
        if (stored) {
            try {
                const data = JSON.parse(stored);
                if (data.date === this.currentDate) {
                    this.tasks = data.tasks || [];
                } else {
                    // 自动归档昨天的任务
                    this.archivePreviousTasks(data.tasks || [], data.date);
                }
            } catch (e) {
                console.error('加载任务失败:', e);
                this.tasks = [];
            }
        }
    }

    saveTasks() {
        const data = {
            date: this.currentDate,
            tasks: this.tasks
        };
        localStorage.setItem('todoTasks', JSON.stringify(data));
    }

    loadTaskPool() {
        const stored = localStorage.getItem('taskPool');
        if (stored) {
            try {
                this.taskPool = JSON.parse(stored);
            } catch (e) {
                console.error('加载任务池失败:', e);
                this.taskPool = [];
            }
        }
    }

    saveTaskPool() {
        localStorage.setItem('taskPool', JSON.stringify(this.taskPool));
    }

    loadSettings() {
        const stored = localStorage.getItem('todoSettings');
        if (stored) {
            try {
                this.settings = JSON.parse(stored);
            } catch (e) {
                console.error('加载设置失败:', e);
            }
        }
    }

    saveSettings() {
        localStorage.setItem('todoSettings', JSON.stringify(this.settings));
    }

    archivePreviousTasks(tasks, date) {
        const archived = localStorage.getItem('archivedTasks') || '[]';
        const archivedTasks = JSON.parse(archived);
        archivedTasks.push({
            date: date,
            tasks: tasks
        });
        localStorage.setItem('archivedTasks', JSON.stringify(archivedTasks));
        this.tasks = [];
    }

    setupEventListeners() {
        document.getElementById('addTaskBtn').addEventListener('click', () => this.addTask());
        document.getElementById('taskInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.addTask();
            }
        });
        document.getElementById('clearCompletedBtn').addEventListener('click', () => this.clearCompleted());
        document.getElementById('archiveBtn').addEventListener('click', () => this.archiveTodayTasks());

        // 任务池相关事件
        document.getElementById('toggleTaskPoolBtn').addEventListener('click', () => this.toggleTaskPool());
        document.getElementById('addPoolTaskBtn').addEventListener('click', () => this.addTaskToPool());
        document.getElementById('poolTaskInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.addTaskToPool();
            }
        });
        // 设置相关事件
        document.getElementById('toggleSettingsBtn').addEventListener('click', () => this.toggleSettings());
        document.getElementById('reminderFrequency').addEventListener('change', (e) => this.updateReminderFrequency(e.target.value));
        document.getElementById('reminderDays').addEventListener('change', (e) => this.updateReminderDays(e.target.value));
    }

    addTask() {
        const input = document.getElementById('taskInput');
        const prioritySelect = document.getElementById('prioritySelect');
        const text = input.value.trim();
        const priority = prioritySelect.value;

        if (!text) {
            this.showMessage('请输入任务内容');
            return;
        }

        const task = {
            id: Date.now(),
            text: text,
            priority: priority,
            completed: false,
            createdAt: new Date().toISOString()
        };

        this.tasks.unshift(task);
        input.value = '';
        prioritySelect.value = 'medium';
        this.saveTasks();
        this.renderTasks();
        this.requestNotificationPermission();
    }

    renderTasks() {
        const tasksList = document.getElementById('tasksList');
        const emptyState = document.getElementById('emptyState');

        if (this.tasks.length === 0) {
            tasksList.innerHTML = '';
            emptyState.style.display = 'block';
            return;
        }

        // 按优先级排序：高 > 中 > 低
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        const sortedTasks = [...this.tasks].sort((a, b) => {
            if (a.completed !== b.completed) {
                return a.completed ? 1 : -1;
            }
            return (priorityOrder[a.priority] || 1) - (priorityOrder[b.priority] || 1);
        });

        emptyState.style.display = 'none';
        tasksList.innerHTML = sortedTasks.map(task => `
            <div class="task-item priority-${task.priority || 'medium'} ${task.completed ? 'completed' : ''}" data-id="${task.id}">
                <input
                    type="checkbox"
                    class="task-checkbox"
                    ${task.completed ? 'checked' : ''}
                    onchange="todoApp.toggleTask(${task.id})"
                >
                <span class="priority-badge ${task.priority || 'medium'}">${this.getPriorityLabel(task.priority)}</span>
                <span class="task-text">${this.escapeHtml(task.text)}</span>
                <button
                    class="task-delete-btn"
                    onclick="todoApp.deleteTask(${task.id})"
                >
                    删除
                </button>
            </div>
        `).join('');
    }

    getPriorityLabel(priority) {
        const labels = { high: '高', medium: '中', low: '低' };
        return labels[priority] || '中';
    }

    toggleTask(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (task) {
            task.completed = !task.completed;
            this.saveTasks();
            this.renderTasks();

            if (task.completed) {
                this.showNotification('任务完成！', `已完成：${task.text}`);
            }
        }
    }

    deleteTask(taskId) {
        if (confirm('确定要删除这个任务吗？')) {
            this.tasks = this.tasks.filter(t => t.id !== taskId);
            this.saveTasks();
            this.renderTasks();
        }
    }

    clearCompleted() {
        const completedCount = this.tasks.filter(t => t.completed).length;
        if (completedCount === 0) {
            this.showMessage('没有已完成的任务');
            return;
        }

        if (confirm(`确定要清除${completedCount}个已完成的任务吗？`)) {
            this.tasks = this.tasks.filter(t => !t.completed);
            this.saveTasks();
            this.renderTasks();
            this.showMessage(`已清除${completedCount}个已完成任务`);
        }
    }

    archiveTodayTasks() {
        if (this.tasks.length === 0) {
            this.showMessage('没有任务可以归档');
            return;
        }

        if (confirm('确定要归档今日所有任务吗？归档后将清空今日任务列表。')) {
            this.archivePreviousTasks(this.tasks, this.currentDate);
            this.tasks = [];
            this.saveTasks();
            this.renderTasks();
            this.showMessage('今日任务已归档');
        }
    }

    requestNotificationPermission() {
        if (Notification.permission !== 'granted') {
            Notification.requestPermission();
        }
    }

    showNotification(title, body) {
        if (Notification.permission === 'granted') {
            new Notification(title, {
                body: body,
                icon: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgdmlld0JveD0iMCAwIDIwMCAyMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIyMDAiIGhlaWdodD0iMjAwIiBmaWxsPSIjNjY3ZWVhIi8+CjxwYXRoIGQ9Ik0xMDAgMTgwQzE0NC43NzE1IDE4MCAxODAgMTQ0Ljc3MTUgMTgwIDEwMFMxNDQuNzcxNSAyMCAxMDAgMjBTMjAgNTUuMjI4NSAyMCAxMDBTNTUuMjI4NSAxODAgMTAwIDE4MFoiIGZpbGw9IndoaXRlIi8+CjxwYXRoIGQ9Ik0xMDAgMTI1QzExMy44MDcyIDEyNSAxMjUgMTEzLjgwNzIgMTI1IDEwMFMxMTMuODA3MiA3NSAxMDAgNzVTOjc1IDg2LjE5MjggNzUgMTAwUzg2LjE5MjggMTI1IDEwMCAxMjVaIiBmaWxsPSIjNzY0YmEyIi8+CjxwYXRoIGQ9Ik0xMDAgMTQwQzExMC40NjQ0IDE0MCAxMTkgMTMxLjUzNTYgMTE5IDEyMFMxMTAuNDY0NCAxMDAgMTAwIDEwMFg4MC4wMDE5NUM3NC40Nzc1NiAxMDAgNzAgMTA0LjQ3NzYgNzAgMTEwVjEzMEM3MCAxMzUuNTIyNCA3NC40Nzc1NiAxNDAgODAuMDAxOTUgMTQwSDEwMFoiIGZpbGw9IndoaXRlIi8+Cjwvc3ZnPgo='
            });
        }
    }

    showMessage(message) {
        // 创建临时消息提示
        const messageEl = document.createElement('div');
        messageEl.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #333;
            color: white;
            padding: 15px 20px;
            border-radius: 10px;
            z-index: 1000;
            animation: slideIn 0.3s ease;
        `;
        messageEl.textContent = message;
        document.body.appendChild(messageEl);

        setTimeout(() => {
            messageEl.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                document.body.removeChild(messageEl);
            }, 300);
        }, 3000);
    }

    checkAndShowNotification() {
        // 每天第一次打开时显示问候
        const lastVisit = localStorage.getItem('lastVisit');
        if (lastVisit !== this.currentDate) {
            localStorage.setItem('lastVisit', this.currentDate);
            const hour = new Date().getHours();
            let greeting;

            if (hour < 6) {
                greeting = '夜深了，注意休息！';
            } else if (hour < 12) {
                greeting = '早上好！开始高效的一天吧！';
            } else if (hour < 18) {
                greeting = '下午好！继续加油！';
            } else {
                greeting = '晚上好！记得早点休息哦！';
            }

            this.showNotification('每日待办提醒', greeting);
        }
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // 任务池相关方法
    toggleTaskPool() {
        const content = document.getElementById('taskPoolContent');
        const btn = document.getElementById('toggleTaskPoolBtn');
        content.classList.toggle('hidden');
        btn.textContent = content.classList.contains('hidden') ? '展开' : '收起';
    }

    addTaskToPool() {
        const input = document.getElementById('poolTaskInput');
        const prioritySelect = document.getElementById('poolPrioritySelect');
        const dueDateInput = document.getElementById('poolDueDate');
        const text = input.value.trim();
        const priority = prioritySelect.value;
        const dueDate = dueDateInput.value || null;

        if (!text) {
            this.showMessage('请输入任务内容');
            return;
        }

        const task = {
            id: Date.now(),
            text: text,
            priority: priority,
            dueDate: dueDate,
            lastReminded: null,
            createdAt: new Date().toISOString()
        };

        this.taskPool.unshift(task);
        input.value = '';
        prioritySelect.value = 'medium';
        dueDateInput.value = '';
        this.saveTaskPool();
        this.renderTaskPool();
        this.showMessage('已添加到任务池');
    }

    renderTaskPool() {
        const tasksList = document.getElementById('poolTasksList');
        const emptyState = document.getElementById('poolEmptyState');

        if (this.taskPool.length === 0) {
            tasksList.innerHTML = '';
            emptyState.style.display = 'block';
            return;
        }

        // 按截止日期和优先级排序
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        const sortedTasks = [...this.taskPool].sort((a, b) => {
            // 优先按截止日期排序
            if (a.dueDate && b.dueDate) {
                return new Date(a.dueDate) - new Date(b.dueDate);
            }
            if (a.dueDate) return -1;
            if (b.dueDate) return 1;
            // 再按优先级排序
            return (priorityOrder[a.priority] || 1) - (priorityOrder[b.priority] || 1);
        });

        emptyState.style.display = 'none';
        tasksList.innerHTML = sortedTasks.map(task => {
            const dueDateInfo = this.getDueDateInfo(task.dueDate);
            const isEditing = task.editingDueDate;
            return `
                <div class="task-item priority-${task.priority || 'medium'}" data-id="${task.id}">
                    <span class="priority-badge ${task.priority || 'medium'}">${this.getPriorityLabel(task.priority)}</span>
                    ${this.renderDueDate(task, dueDateInfo, isEditing)}
                    <span class="task-text">${this.escapeHtml(task.text)}</span>
                    <button
                        class="task-add-btn"
                        onclick="todoApp.moveToToday(${task.id})"
                    >
                        移到今天
                    </button>
                    <button
                        class="task-delete-btn"
                        onclick="todoApp.deletePoolTask(${task.id})"
                    >
                        删除
                    </button>
                </div>
            `;
        }).join('');
    }

    renderDueDate(task, dueDateInfo, isEditing) {
        if (isEditing) {
            return `
                <div class="due-date-edit">
                    <input type="date" id="editDueDate-${task.id}" value="${task.dueDate || ''}">
                    <button class="save-due-date-btn" onclick="todoApp.saveDueDate(${task.id})">保存</button>
                    <button class="cancel-due-date-btn" onclick="todoApp.cancelEditDueDate(${task.id})">取消</button>
                    ${task.dueDate ? `<button class="remove-due-date-btn" onclick="todoApp.removeDueDate(${task.id})">移除</button>` : ''}
                </div>
            `;
        } else {
            return `
                <div class="due-date-wrapper">
                    ${dueDateInfo ? `<span class="due-date ${dueDateInfo.class}">📅 ${dueDateInfo.text}</span>` : `<span class="due-date">📅 无截止日期</span>`}
                    <button class="edit-due-date-btn" onclick="todoApp.editDueDate(${task.id})">✏️</button>
                </div>
            `;
        }
    }

    getDueDateInfo(dueDate) {
        if (!dueDate) return null;

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const due = new Date(dueDate);
        due.setHours(0, 0, 0, 0);

        const diffTime = due - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        const formattedDate = due.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });

        if (diffDays < 0) {
            return { text: `已过期 ${formattedDate}`, class: 'urgent' };
        } else if (diffDays === 0) {
            return { text: `今天 ${formattedDate}`, class: 'urgent' };
        } else if (diffDays <= this.settings.reminderDays) {
            return { text: `${diffDays}天后 ${formattedDate}`, class: 'soon' };
        } else {
            return { text: `${diffDays}天后 ${formattedDate}`, class: '' };
        }
    }

    moveToToday(taskId) {
        const taskIndex = this.taskPool.findIndex(t => t.id === taskId);
        if (taskIndex !== -1) {
            const task = { ...this.taskPool[taskIndex] };
            task.id = Date.now();
            task.completed = false;
            delete task.lastReminded;
            this.tasks.unshift(task);
            this.taskPool.splice(taskIndex, 1);
            this.saveTasks();
            this.saveTaskPool();
            this.renderTasks();
            this.renderTaskPool();
            this.showMessage('已移到今天任务列表');
        }
    }

    deletePoolTask(taskId) {
        if (confirm('确定要删除这个任务吗？')) {
            this.taskPool = this.taskPool.filter(t => t.id !== taskId);
            this.saveTaskPool();
            this.renderTaskPool();
        }
    }

    // 编辑截止日期相关方法
    editDueDate(taskId) {
        const task = this.taskPool.find(t => t.id === taskId);
        if (task) {
            // 关闭其他编辑状态
            this.taskPool.forEach(t => t.editingDueDate = false);
            task.editingDueDate = true;
            this.renderTaskPool();
            // 聚焦到日期输入框
            setTimeout(() => {
                const input = document.getElementById(`editDueDate-${taskId}`);
                if (input) input.focus();
            }, 50);
        }
    }

    saveDueDate(taskId) {
        const task = this.taskPool.find(t => t.id === taskId);
        if (task) {
            const input = document.getElementById(`editDueDate-${taskId}`);
            const newDueDate = input ? input.value : null;
            task.dueDate = newDueDate || null;
            task.editingDueDate = false;
            task.lastReminded = null; // 重置提醒时间
            this.saveTaskPool();
            this.renderTaskPool();
            this.showMessage('截止日期已更新');
        }
    }

    cancelEditDueDate(taskId) {
        const task = this.taskPool.find(t => t.id === taskId);
        if (task) {
            task.editingDueDate = false;
            this.renderTaskPool();
        }
    }

    removeDueDate(taskId) {
        if (confirm('确定要移除截止日期吗？')) {
            const task = this.taskPool.find(t => t.id === taskId);
            if (task) {
                task.dueDate = null;
                task.editingDueDate = false;
                task.lastReminded = null;
                this.saveTaskPool();
                this.renderTaskPool();
                this.showMessage('截止日期已移除');
            }
        }
    }

    // 设置相关方法
    toggleSettings() {
        const content = document.getElementById('settingsContent');
        const btn = document.getElementById('toggleSettingsBtn');
        content.classList.toggle('hidden');
        btn.textContent = content.classList.contains('hidden') ? '展开' : '收起';
    }

    renderSettings() {
        document.getElementById('reminderFrequency').value = this.settings.reminderFrequency;
        document.getElementById('reminderDays').value = this.settings.reminderDays;
    }

    updateReminderFrequency(value) {
        this.settings.reminderFrequency = parseInt(value);
        this.saveSettings();
        this.restartReminderChecker();
        this.showMessage('提醒频率已更新');
    }

    updateReminderDays(value) {
        this.settings.reminderDays = parseInt(value);
        this.saveSettings();
        this.renderTaskPool();
        this.showMessage('提前提醒天数已更新');
    }

    // 提醒检查相关方法
    startReminderChecker() {
        // 每小时检查一次
        const checkInterval = 60 * 60 * 1000;
        this.checkReminders();
        this.reminderCheckInterval = setInterval(() => {
            this.checkReminders();
        }, checkInterval);
    }

    restartReminderChecker() {
        if (this.reminderCheckInterval) {
            clearInterval(this.reminderCheckInterval);
        }
        this.startReminderChecker();
    }

    checkReminders() {
        const now = new Date();
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        this.taskPool.forEach(task => {
            if (!task.dueDate) return;

            const due = new Date(task.dueDate);
            due.setHours(0, 0, 0, 0);
            const diffTime = due - today;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            // 检查是否需要提醒
            if (diffDays <= this.settings.reminderDays && diffDays >= 0) {
                const lastReminded = task.lastReminded ? new Date(task.lastReminded) : null;
                const hoursSinceLastRemind = lastReminded ? (now - lastReminded) / (1000 * 60 * 60) : Infinity;

                // 根据设置的频率判断是否需要再次提醒
                if (hoursSinceLastRemind >= (24 / this.settings.reminderFrequency)) {
                    this.sendDueDateReminder(task, diffDays);
                    task.lastReminded = now.toISOString();
                    this.saveTaskPool();
                }
            }
        });
    }

    sendDueDateReminder(task, daysLeft) {
        let message;
        if (daysLeft === 0) {
            message = `任务「${task.text}」今天截止！`;
        } else {
            message = `任务「${task.text}」还有${daysLeft}天截止`;
        }

        this.showNotification('任务截止提醒', message);
        this.showMessage(message);
    }
}

// 添加消息提示动画
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }

    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// 初始化应用
const todoApp = new TodoApp();