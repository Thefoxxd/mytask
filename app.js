// ===== CONFIGURACIÓN OFFLINE =====
// Ya no necesitamos URL de servidor ni flags de sincronización

// ===== ESTADO DE LA APP =====
let tasks = [];
let currentFilter = 'all';
let editingTaskId = null;

// ===== ELEMENTOS DEL DOM =====
const elements = {
    tasksList: document.getElementById('tasksList'),
    emptyState: document.getElementById('emptyState'),
    addTaskBtn: document.getElementById('addTaskBtn'),
    taskModal: document.getElementById('taskModal'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    taskForm: document.getElementById('taskForm'),
    cancelBtn: document.getElementById('cancelBtn'),
    modalTitle: document.getElementById('modalTitle'),
    submitBtnText: document.getElementById('submitBtnText'),
    notificationBtn: document.getElementById('notificationBtn'),

    // Inputs del formulario
    taskTitle: document.getElementById('taskTitle'),
    taskDescription: document.getElementById('taskDescription'),
    taskDate: document.getElementById('taskDate'),
    taskTime: document.getElementById('taskTime'),
    taskImportant: document.getElementById('taskImportant'),

    // Contadores
    countAll: document.getElementById('countAll'),
    countPending: document.getElementById('countPending'),
    countImportant: document.getElementById('countImportant'),
    countWork: document.getElementById('countWork'),
    countPersonal: document.getElementById('countPersonal'),
    countCompleted: document.getElementById('countCompleted'),
};

// ===== INICIALIZACIÓN =====
document.addEventListener('DOMContentLoaded', () => {
    loadTasks(); // Carga directa desde LocalStorage
    renderTasks();
    updateCounts();
    
    setupEventListeners();
    checkNotificationPermission();
    checkPendingNotifications();
});

// ===== LISTENERS DE EVENTOS =====
function setupEventListeners() {
    elements.addTaskBtn.addEventListener('click', openAddTaskModal);
    elements.closeModalBtn.addEventListener('click', closeModal);
    elements.cancelBtn.addEventListener('click', closeModal);
    elements.taskForm.addEventListener('submit', handleFormSubmit);

    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            currentFilter = tab.dataset.filter;
            document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            renderTasks();
        });
    });

    elements.notificationBtn.addEventListener('click', requestNotificationPermission);
    elements.taskModal.addEventListener('click', (e) => {
        if (e.target === elements.taskModal) closeModal();
    });
}

// ===== FUNCIONES DEL MODAL =====
function openAddTaskModal() {
    editingTaskId = null;
    elements.modalTitle.textContent = 'Nueva Tarea';
    elements.submitBtnText.textContent = 'Agregar Tarea';
    elements.taskForm.reset();
    
    const today = new Date().toISOString().split('T')[0];
    elements.taskDate.value = today;

    elements.taskModal.classList.add('active');
    elements.taskTitle.focus();
}

function openEditTaskModal(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    editingTaskId = taskId;
    elements.modalTitle.textContent = 'Editar Tarea';
    elements.submitBtnText.textContent = 'Guardar Cambios';

    elements.taskTitle.value = task.title;
    elements.taskDescription.value = task.description || '';
    elements.taskDate.value = task.date || '';
    elements.taskTime.value = task.time || '';
    document.getElementById('taskPriority').value = task.priority || 'medium';

    const categoryRadio = document.querySelector(`input[name="category"][value="${task.category || 'work'}"]`);
    if (categoryRadio) categoryRadio.checked = true;

    elements.taskImportant.checked = task.important || false;

    elements.taskModal.classList.add('active');
    elements.taskTitle.focus();
}

function closeModal() {
    elements.taskModal.classList.remove('active');
    elements.taskForm.reset();
    editingTaskId = null;
}

// ===== MANEJO DEL FORMULARIO =====
function handleFormSubmit(e) {
    e.preventDefault();

    const taskData = {
        title: elements.taskTitle.value.trim(),
        description: elements.taskDescription.value.trim(),
        date: elements.taskDate.value,
        time: elements.taskTime.value,
        important: elements.taskImportant.checked,
        priority: document.getElementById('taskPriority').value,
        category: document.querySelector('input[name="category"]:checked').value,
    };

    if (editingTaskId) {
        updateTask(editingTaskId, taskData);
    } else {
        addTask(taskData);
    }

    closeModal();
}

// ===== LÓGICA DE TAREAS =====
function addTask(taskData) {
    const task = {
        id: Date.now().toString(),
        ...taskData,
        completed: false,
        createdAt: new Date().toISOString(),
    };

    tasks.unshift(task);
    saveTasks(); // Guarda solo local
    renderTasks();
    updateCounts();

    if (task.date && task.time) scheduleNotification(task);
    showToast('Tarea agregada correctamente', 'success');
}

function updateTask(taskId, taskData) {
    const taskIndex = tasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return;

    const oldTask = tasks[taskIndex];
    tasks[taskIndex] = {
        ...oldTask,
        ...taskData,
        updatedAt: new Date().toISOString(),
    };

    saveTasks();
    renderTasks();
    updateCounts();

    if (tasks[taskIndex].date && tasks[taskIndex].time) {
        scheduleNotification(tasks[taskIndex]);
    }
    showToast('Tarea actualizada', 'success');
}

function toggleTaskComplete(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    task.completed = !task.completed;
    saveTasks();
    renderTasks();
    updateCounts();
}

function deleteTask(taskId) {
    if (!confirm('¿Estás seguro de eliminar esta tarea?')) return;

    tasks = tasks.filter(t => t.id !== taskId);
    saveTasks();
    renderTasks();
    updateCounts();
    showToast('Tarea eliminada', 'danger');
}

// ===== RENDERIZADO =====
function renderTasks() {
    const filteredTasks = getFilteredTasks();

    if (filteredTasks.length === 0) {
        elements.emptyState.classList.remove('hidden');
        elements.tasksList.innerHTML = '';
        return;
    }

    elements.emptyState.classList.add('hidden');
    elements.tasksList.innerHTML = filteredTasks.map(task => `
        <div class="task-card ${task.completed ? 'completed' : ''} ${task.important ? 'important' : ''}" data-task-id="${task.id}">
            <div class="task-header">
                <div class="task-checkbox" onclick="toggleTaskComplete('${task.id}')"></div>
                <div class="task-content">
                    <div class="task-title">${escapeHtml(task.title)}</div>
                    ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ''}
                    <div class="task-meta">
                        ${task.date || task.time ? `
                            <div class="task-datetime">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                ${formatDateTime(task.date, task.time)}
                            </div>
                        ` : ''}
                        ${getPriorityBadge(task.priority)}
                        ${getCategoryBadge(task.category)}
                        ${task.important ? `<div class="task-important-badge">Importante</div>` : ''}
                    </div>
                </div>
                <div class="task-actions">
                    <button class="task-action-btn" onclick="openEditTaskModal('${task.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg></button>
                    <button class="task-action-btn delete" onclick="deleteTask('${task.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                </div>
            </div>
        </div>
    `).join('');
}

function getFilteredTasks() {
    switch (currentFilter) {
        case 'pending': return tasks.filter(t => !t.completed);
        case 'important': return tasks.filter(t => t.important && !t.completed);
        case 'work': return tasks.filter(t => (t.category || 'work') === 'work' && !t.completed);
        case 'personal': return tasks.filter(t => (t.category || 'work') === 'personal' && !t.completed);
        case 'completed': return tasks.filter(t => t.completed);
        default: return tasks;
    }
}

function updateCounts() {
    elements.countAll.textContent = tasks.length;
    elements.countPending.textContent = tasks.filter(t => !t.completed).length;
    elements.countImportant.textContent = tasks.filter(t => t.important && !t.completed).length;
    elements.countWork.textContent = tasks.filter(t => (t.category || 'work') === 'work' && !t.completed).length;
    elements.countPersonal.textContent = tasks.filter(t => (t.category || 'work') === 'personal' && !t.completed).length;
    elements.countCompleted.textContent = tasks.filter(t => t.completed).length;
}

// ===== ALMACENAMIENTO LOCAL (CORE) =====
function saveTasks() {
    // Solo guardamos en el navegador. 100% Offline.
    localStorage.setItem('tasks', JSON.stringify(tasks));
}

function loadTasks() {
    const stored = localStorage.getItem('tasks');
    tasks = stored ? JSON.parse(stored) : [];
    // Migración de datos antiguos si faltan campos
    tasks = tasks.map(task => ({
        ...task,
        priority: task.priority || 'medium',
        category: task.category || 'work'
    }));
}

// ===== NOTIFICACIONES Y UTILIDADES =====
// (Mantengo estas funciones igual que antes porque funcionan bien offline)
function checkNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'granted') {
        elements.notificationBtn.classList.add('notification-enabled');
    }
}

async function requestNotificationPermission() {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted') return;
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
        elements.notificationBtn.classList.add('notification-enabled');
        showToast('Notificaciones activadas', 'success');
    }
}

function scheduleNotification(task) {
    // Lógica simplificada de notificación (sin cambios mayores necesarios)
    if (!task.date || !task.time || Notification.permission !== 'granted') return;
    const taskDateTime = new Date(`${task.date}T${task.time}`);
    const timeUntilTask = taskDateTime - new Date();
    
    if (timeUntilTask > 0 && timeUntilTask < 24 * 60 * 60 * 1000) {
        setTimeout(() => {
            if (Notification.permission === 'granted') {
                new Notification(task.title, { body: task.description, icon: 'icon-192.png' });
            }
        }, timeUntilTask);
    }
}

function checkPendingNotifications() {
    setInterval(() => {
        const now = new Date();
        tasks.forEach(task => {
            if (task.completed || !task.date || !task.time) return;
            const diff = new Date(`${task.date}T${task.time}`) - now;
            if (diff > 0 && diff <= 300000 && Notification.permission === 'granted') { // 5 min
                // Aquí podrías disparar notificación si no se ha disparado ya
            }
        });
    }, 60000);
}

function formatDateTime(date, time) {
    if (!date && !time) return '';
    if (!date) return time;
    const d = new Date(date + 'T00:00:00');
    return d.toLocaleDateString() + (time ? ' - ' + time : '');
}

function getPriorityBadge(priority) {
    const labels = { high: 'Alta', medium: 'Media', low: 'Baja' };
    return `<span class="badge ${priority}">${labels[priority] || 'Media'}</span>`;
}

function getCategoryBadge(category) {
    const labels = { work: 'Trabajo', personal: 'Personal' };
    return `<span class="badge ${category}">${labels[category] || 'Gral'}</span>`;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showToast(message, type) {
    console.log(`[${type}] ${message}`); 
    // Aquí podrías agregar una UI visual de toast si quisieras
}

// Globales para el HTML
window.toggleTaskComplete = toggleTaskComplete;
window.openEditTaskModal = openEditTaskModal;
window.deleteTask = deleteTask;