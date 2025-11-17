// app.js – Dark Todo Application
// This script implements a Task class, a TaskManager singleton, and UI wiring
// for CRUD operations, filtering, and persistence via localStorage.
// It is wrapped in an IIFE to avoid polluting the global scope.

(() => {
  // ---------- Task Model ----------
  class Task {
    /**
     * @param {string} id - Unique identifier (UUID).
     * @param {string} text - Task description.
     * @param {boolean} completed - Completion status.
     */
    constructor(id, text, completed = false) {
      this.id = id;
      this.text = text;
      this.completed = completed;
    }
  }

  // ---------- Task Manager Singleton ----------
  const TaskManager = (() => {
    const STORAGE_KEY = 'darkTodoTasks';
    let tasks = [];
    let currentFilter = 'all'; // 'all' | 'active' | 'completed'

    // Private helper: persist tasks to localStorage
    const saveTasks = () => {
      try {
        const data = JSON.stringify(tasks);
        localStorage.setItem(STORAGE_KEY, data);
      } catch (e) {
        console.error('Failed to save tasks:', e);
      }
    };

    // Private helper: load raw data from storage and hydrate Task instances
    const loadFromStorage = () => {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw);
        // Ensure each object has required fields
        return parsed.map(item => new Task(item.id, item.text, !!item.completed));
      } catch (e) {
        console.error('Failed to parse tasks from storage:', e);
        return [];
      }
    };

    // Public API
    return {
      /** Load tasks from localStorage and initialize internal array */
      loadTasks() {
        tasks = loadFromStorage();
        return tasks;
      },

      /** Save current tasks array to localStorage */
      saveTasks,

      /** Add a new task with the given text */
      addTask(text) {
        const id = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
        const newTask = new Task(id, text.trim(), false);
        tasks.push(newTask);
        this.saveTasks();
        return newTask;
      },

      /** Edit an existing task's text */
      editTask(id, newText) {
        const task = tasks.find(t => t.id === id);
        if (task) {
          task.text = newText.trim();
          this.saveTasks();
        }
      },

      /** Toggle completion state of a task */
      toggleComplete(id) {
        const task = tasks.find(t => t.id === id);
        if (task) {
          task.completed = !task.completed;
          this.saveTasks();
        }
      },

      /** Delete a task by id */
      deleteTask(id) {
        const index = tasks.findIndex(t => t.id === id);
        if (index !== -1) {
          tasks.splice(index, 1);
          this.saveTasks();
        }
      },

      /** Set the current filter ("all", "active", "completed") */
      setFilter(filter) {
        if (['all', 'active', 'completed'].includes(filter)) {
          currentFilter = filter;
        }
      },

      /** Get the current filter */
      getFilter() {
        return currentFilter;
      },

      /** Return tasks according to the current filter */
      filterTasks(filter = currentFilter) {
        switch (filter) {
          case 'active':
            return tasks.filter(t => !t.completed);
          case 'completed':
            return tasks.filter(t => t.completed);
          case 'all':
          default:
            return [...tasks];
        }
      },

      /** Expose raw tasks for internal use (read‑only) */
      getAllTasks() {
        return [...tasks];
      }
    };
  })();

  // ---------- UI Helpers ----------
  const taskListEl = document.getElementById('task-list');
  const tasksLeftEl = document.getElementById('tasks-left');
  const filterNavEl = document.getElementById('filter-nav');

  /** Render an array of Task instances into the task list */
  const renderTasks = (tasksArray) => {
    // Clear existing list
    taskListEl.innerHTML = '';

    tasksArray.forEach(task => {
      const li = document.createElement('li');
      li.className = 'task-item';
      li.dataset.id = task.id;
      if (task.completed) li.classList.add('completed');

      // Checkbox
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'complete-checkbox';
      checkbox.checked = task.completed;
      li.appendChild(checkbox);

      // Text container (span) – will be replaced with input on edit
      const textSpan = document.createElement('span');
      textSpan.className = 'task-text';
      textSpan.textContent = task.text;
      textSpan.style.flex = '1';
      textSpan.style.margin = '0 0.5rem';
      li.appendChild(textSpan);

      // Delete button
      const delBtn = document.createElement('button');
      delBtn.className = 'delete-btn';
      delBtn.setAttribute('aria-label', 'Delete task');
      delBtn.textContent = '✖';
      li.appendChild(delBtn);

      // ----- Event Listeners for this task -----
      // Toggle completion
      checkbox.addEventListener('change', () => {
        TaskManager.toggleComplete(task.id);
        // Re‑render respecting current filter
        renderCurrentTasks();
        updateTaskCount();
      });

      // Delete task
      delBtn.addEventListener('click', () => {
        TaskManager.deleteTask(task.id);
        renderCurrentTasks();
        updateTaskCount();
      });

      // Inline edit on double‑click of the text
      const enableEdit = () => {
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'edit-input';
        input.value = task.text;
        input.style.flex = '1';
        input.style.margin = '0 0.5rem';
        // Replace span with input
        li.replaceChild(input, textSpan);
        input.focus();
        // Commit edit on blur or Enter
        const commit = () => {
          const newText = input.value.trim();
          if (newText && newText !== task.text) {
            TaskManager.editTask(task.id, newText);
          }
          // Restore span
          textSpan.textContent = task.text; // task may have been updated
          li.replaceChild(textSpan, input);
        };
        input.addEventListener('blur', commit);
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            input.blur();
          }
        });
      };
      textSpan.addEventListener('dblclick', enableEdit);

      taskListEl.appendChild(li);
    });
  };

  /** Render tasks based on the current filter state */
  const renderCurrentTasks = () => {
    const filtered = TaskManager.filterTasks();
    renderTasks(filtered);
    updateFilterNav();
  };

  /** Update the tasks‑left counter */
  const updateTaskCount = () => {
    const remaining = TaskManager.getAllTasks().filter(t => !t.completed).length;
    tasksLeftEl.textContent = `${remaining} item${remaining !== 1 ? 's' : ''} left`;
  };

  /** Highlight the active filter button */
  const updateFilterNav = () => {
    const current = TaskManager.getFilter();
    const buttons = filterNavEl.querySelectorAll('button[data-filter]');
    buttons.forEach(btn => {
      if (btn.dataset.filter === current) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  };

  // ---------- Event Wiring ----------
  document.addEventListener('DOMContentLoaded', () => {
    // Initial load
    TaskManager.loadTasks();
    renderCurrentTasks();
    updateTaskCount();

    // New task form handling
    const newTaskForm = document.getElementById('new-task-form');
    const newTaskInput = document.getElementById('new-task-input');
    newTaskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = newTaskInput.value.trim();
      if (text) {
        TaskManager.addTask(text);
        newTaskInput.value = '';
        renderCurrentTasks();
        updateTaskCount();
      }
    });

    // Filter navigation handling
    filterNavEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      const filter = btn.dataset.filter;
      TaskManager.setFilter(filter);
      renderCurrentTasks();
    });
  });
})();
