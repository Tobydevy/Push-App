// ==========================================================================
// State Management & LocalStorage
// ==========================================================================

let tasks = JSON.parse(localStorage.getItem('taskmaster_tasks')) || [];
let currentFilter = 'all'; // 'all', 'today', 'high', 'completed'
let streakDays = parseInt(localStorage.getItem('taskmaster_streak')) || 0;
let lastActiveDate = localStorage.getItem('taskmaster_last_active');

// Elements
const taskListEl = document.getElementById('task-list');
const emptyStateEl = document.getElementById('empty-state');
const totalTasksEl = document.getElementById('total-tasks-count');
const completedTasksEl = document.getElementById('completed-tasks-count');
const pendingTasksEl = document.getElementById('pending-tasks-count');
const completionRateEl = document.getElementById('completion-rate');
const progressBarFill = document.getElementById('progress-bar-fill');
const streakCounterEl = document.getElementById('streak-counter');

// Modal Elements
const modal = document.getElementById('task-modal');
const taskForm = document.getElementById('task-form');
const openModalBtn = document.getElementById('open-add-modal-btn');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelModalBtn = document.getElementById('cancel-modal-btn');
const modalTitle = document.getElementById('modal-title');

// Form Inputs
const idInput = document.getElementById('task-id');
const titleInput = document.getElementById('task-title');
const categoryInput = document.getElementById('task-category');
const priorityInput = document.getElementById('task-priority');
const dueDateInput = document.getElementById('task-due-date');
const notesInput = document.getElementById('task-notes');

// Actions
const searchInput = document.getElementById('search-input');
const exportBtn = document.getElementById('export-btn');
const importBtn = document.getElementById('import-btn');
const importFile = document.getElementById('import-file');
const loadDemoBtn = document.getElementById('load-demo-btn');
const filterNavItems = document.querySelectorAll('.nav-item');

// ==========================================================================
// Initialization
// ==========================================================================

function init() {
    updateStreak();
    renderTasks();
    setupEventListeners();
}

function saveTasks() {
    localStorage.setItem('taskmaster_tasks', JSON.stringify(tasks));
    updateMetrics();
}

// ==========================================================================
// Streak Logic
// ==========================================================================
function updateStreak() {
    const today = new Date().toISOString().split('T')[0];
    
    if (lastActiveDate) {
        if (lastActiveDate !== today) {
            const lastDate = new Date(lastActiveDate);
            const currentDate = new Date(today);
            const diffTime = Math.abs(currentDate - lastDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
            
            if (diffDays === 1) {
                // Consecutive day
                streakDays++;
            } else if (diffDays > 1) {
                // Streak broken
                streakDays = 1;
            }
        }
    } else {
        streakDays = 1; // First day
    }
    
    lastActiveDate = today;
    localStorage.setItem('taskmaster_streak', streakDays.toString());
    localStorage.setItem('taskmaster_last_active', lastActiveDate);
    
    streakCounterEl.textContent = `${streakDays} Day${streakDays !== 1 ? 's' : ''}`;
}


// ==========================================================================
// Rendering
// ==========================================================================

function renderTasks() {
    const searchTerm = searchInput.value.toLowerCase();
    const today = new Date().toISOString().split('T')[0];
    
    const filteredTasks = tasks.filter(task => {
        // Search filter
        const matchesSearch = task.title.toLowerCase().includes(searchTerm) || 
                              (task.notes && task.notes.toLowerCase().includes(searchTerm));
        if (!matchesSearch) return false;
        
        // Navigation filter
        switch (currentFilter) {
            case 'today':
                return task.dueDate === today && !task.completed;
            case 'high':
                return task.priority === 'High' && !task.completed;
            case 'completed':
                return task.completed;
            case 'all':
            default:
                return true;
        }
    });

    // Sort: Pending first, then by date, completed at the bottom
    filteredTasks.sort((a, b) => {
        if (a.completed === b.completed) {
            if (a.dueDate && b.dueDate) return new Date(a.dueDate) - new Date(b.dueDate);
            if (a.dueDate) return -1;
            if (b.dueDate) return 1;
            return b.createdAt - a.createdAt; // Newer first
        }
        return a.completed ? 1 : -1;
    });

    taskListEl.innerHTML = '';

    if (filteredTasks.length === 0) {
        emptyStateEl.style.display = 'flex';
        if (tasks.length > 0) {
            // Hide demo button if user has tasks but search/filter is empty
            if(loadDemoBtn) loadDemoBtn.style.display = 'none';
        }
        taskListEl.appendChild(emptyStateEl);
    } else {
        emptyStateEl.style.display = 'none';
        filteredTasks.forEach(task => {
            taskListEl.appendChild(createTaskElement(task));
        });
    }

    updateMetrics();
}

function createTaskElement(task) {
    const div = document.createElement('div');
    div.className = `task-item ${task.completed ? 'completed' : ''}`;
    div.dataset.id = task.id;

    const formattedDate = task.dueDate ? new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    
    div.innerHTML = `
        <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} onchange="toggleTaskStatus('${task.id}')">
        <div class="task-content">
            <div class="task-header-row">
                <h4 class="task-title-text">${escapeHTML(task.title)}</h4>
                <div class="task-actions">
                    <button class="icon-btn edit-btn" onclick="editTask('${task.id}')" title="Edit">✏️</button>
                    <button class="icon-btn delete-btn" onclick="deleteTask('${task.id}')" title="Delete">🗑️</button>
                </div>
            </div>
            ${task.notes ? `<p class="task-desc">${escapeHTML(task.notes)}</p>` : ''}
            <div class="task-meta">
                <span class="badge badge-category">${task.category}</span>
                <span class="badge badge-priority priority-${task.priority.toLowerCase()}">${task.priority}</span>
                ${formattedDate ? `<span class="badge badge-date">📅 ${formattedDate}</span>` : ''}
            </div>
        </div>
    `;

    return div;
}

function updateMetrics() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const pending = total - completed;
    const rate = total === 0 ? 0 : Math.round((completed / total) * 100);

    totalTasksEl.textContent = total;
    completedTasksEl.textContent = completed;
    pendingTasksEl.textContent = pending;
    
    completionRateEl.textContent = `${rate}%`;
    progressBarFill.style.width = `${rate}%`;
}

// ==========================================================================
// CRUD Operations
// ==========================================================================

function saveTaskHandler(e) {
    e.preventDefault();
    
    const id = idInput.value;
    const newTask = {
        id: id || Date.now().toString(),
        title: titleInput.value.trim(),
        category: categoryInput.value,
        priority: priorityInput.value,
        dueDate: dueDateInput.value,
        notes: notesInput.value.trim(),
        completed: false,
        createdAt: id ? tasks.find(t => t.id === id).createdAt : Date.now()
    };

    if (id) {
        // Update existing
        const index = tasks.findIndex(t => t.id === id);
        if (index !== -1) {
            newTask.completed = tasks[index].completed; // Preserve completion status
            tasks[index] = newTask;
            showToast('Task updated successfully', 'success');
        }
    } else {
        // Add new
        tasks.push(newTask);
        showToast('Task created successfully', 'success');
    }

    saveTasks();
    renderTasks();
    closeModal();
}

window.toggleTaskStatus = function(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        saveTasks();
        renderTasks();
        
        if (task.completed) {
            showToast('Task completed! Great job! 🎉', 'success');
        }
    }
};

window.editTask = function(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        idInput.value = task.id;
        titleInput.value = task.title;
        categoryInput.value = task.category || 'Work';
        priorityInput.value = task.priority || 'Medium';
        dueDateInput.value = task.dueDate || '';
        notesInput.value = task.notes || '';
        
        modalTitle.textContent = 'Edit Task';
        openModal();
    }
};

window.deleteTask = function(id) {
    if (confirm('Are you sure you want to delete this task?')) {
        tasks = tasks.filter(t => t.id !== id);
        saveTasks();
        renderTasks();
        showToast('Task deleted', 'error');
    }
};

// ==========================================================================
// Modal Controllers
// ==========================================================================

function openModal() {
    modal.classList.add('active');
    setTimeout(() => titleInput.focus(), 100);
}

function closeModal() {
    modal.classList.remove('active');
    setTimeout(() => {
        taskForm.reset();
        idInput.value = '';
        modalTitle.textContent = 'Create New Task';
    }, 300);
}

// ==========================================================================
// Utilities & Events
// ==========================================================================

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = message;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.add('fade-out');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag])
    );
}

function loadDemoTasks() {
    const demoTasks = [
        { id: 'd1', title: 'Review Q3 Financial Reports', category: 'Work', priority: 'High', dueDate: new Date().toISOString().split('T')[0], notes: 'Need to prepare summary for tomorrow\'s board meeting.', completed: false, createdAt: Date.now() },
        { id: 'd2', title: 'Morning Workout (Leg Day)', category: 'Fitness', priority: 'Medium', dueDate: new Date().toISOString().split('T')[0], notes: 'Squats, Lunges, Deadlifts.', completed: true, createdAt: Date.now() - 86400000 },
        { id: 'd3', title: 'Buy groceries for meal prep', category: 'Personal', priority: 'Low', dueDate: '', notes: 'Chicken, Rice, Broccoli, Almond milk.', completed: false, createdAt: Date.now() },
        { id: 'd4', title: 'Complete advanced JavaScript course', category: 'Study', priority: 'High', dueDate: '', notes: 'Finish modules on asynchronous programming and promises.', completed: false, createdAt: Date.now() }
    ];
    
    tasks = demoTasks;
    saveTasks();
    renderTasks();
    showToast('Demo tasks loaded successfully!', 'success');
}

function setupEventListeners() {
    // Modal
    openModalBtn.addEventListener('click', () => {
        taskForm.reset();
        idInput.value = '';
        modalTitle.textContent = 'Create New Task';
        openModal();
    });
    
    closeModalBtn.addEventListener('click', closeModal);
    cancelModalBtn.addEventListener('click', closeModal);
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    // Form Submit
    taskForm.addEventListener('submit', saveTaskHandler);

    // Search
    searchInput.addEventListener('input', renderTasks);

    // Navigation / Filters
    filterNavItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            filterNavItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
            currentFilter = item.dataset.filter;
            renderTasks();
        });
    });

    // Import / Export
    exportBtn.addEventListener('click', () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(tasks));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", "taskmaster_backup.json");
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
        showToast('Tasks exported successfully', 'success');
    });

    importBtn.addEventListener('click', () => importFile.click());

    importFile.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const importedTasks = JSON.parse(event.target.result);
                if (Array.isArray(importedTasks)) {
                    tasks = importedTasks;
                    saveTasks();
                    renderTasks();
                    showToast('Tasks imported successfully', 'success');
                } else {
                    throw new Error("Invalid format");
                }
            } catch (err) {
                showToast('Failed to import tasks. Invalid file format.', 'error');
            }
            importFile.value = ''; // Reset file input
        };
        reader.readAsText(file);
    });

    if(loadDemoBtn) {
        loadDemoBtn.addEventListener('click', loadDemoTasks);
    }
}

// Boot the app
document.addEventListener('DOMContentLoaded', init);
