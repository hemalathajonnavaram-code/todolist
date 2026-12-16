(() => {
    const apiUrl = "/tasks/";
    const taskForm = document.querySelector("#task-form");
    const taskList = document.querySelector("#task-list");
    const emptyState = document.querySelector("#empty-state");
    const formTitle = document.querySelector("#form-title");
    const formKicker = document.querySelector("#form-kicker");
    const saveButton = document.querySelector("#save-button");
    const cancelEditButton = document.querySelector("#cancel-edit");
    const formError = document.querySelector("#form-error");
    const searchInput = document.querySelector("#task-search");
    const toast = document.querySelector("#toast");
    const fields = {
        title: document.querySelector("#task-title"),
        description: document.querySelector("#task-description"),
        dueDate: document.querySelector("#task-due-date"),
        priority: document.querySelector("#task-priority"),
        completed: document.querySelector("#task-completed"),
    };

    let tasks = [];
    let filter = "all";
    let editingId = null;
    let toastTimer;

    function showToast(message, isError = false) {
        window.clearTimeout(toastTimer);
        toast.textContent = message;
        toast.classList.toggle("error", isError);
        toast.classList.add("show");
        toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2800);
    }

    async function request(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: {
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...options.headers,
            },
        });
        const contentType = response.headers.get("content-type") || "";
        const body = contentType.includes("application/json") ? await response.json() : null;
        if (!response.ok) {
            throw new Error(body?.error || `Request failed (${response.status})`);
        }
        return body;
    }

    function formatDate(dateString) {
        if (!dateString) return "";
        const date = new Date(`${dateString}T00:00:00`);
        if (Number.isNaN(date.getTime())) return dateString;
        return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
    }

    function makeChip(text, className = "") {
        const chip = document.createElement("span");
        chip.className = `meta-chip ${className}`.trim();
        chip.textContent = text;
        return chip;
    }

    function createTaskCard(task, index) {
        const card = document.createElement("article");
        card.className = `task-card${task.completed ? " is-completed" : ""}`;
        card.dataset.id = task.id;
        card.style.animationDelay = `${Math.min(index * 35, 245)}ms`;

        const toggle = document.createElement("button");
        toggle.className = "task-toggle";
        toggle.type = "button";
        toggle.setAttribute("aria-label", task.completed ? `Mark ${task.title} as not completed` : `Mark ${task.title} as completed`);
        toggle.setAttribute("aria-pressed", String(Boolean(task.completed)));
        toggle.innerHTML = "<span aria-hidden=\"true\">✓</span>";
        toggle.addEventListener("click", () => toggleCompleted(task));

        const main = document.createElement("div");
        main.className = "task-main";
        const title = document.createElement("h3");
        title.className = "task-title";
        title.textContent = task.title;
        main.append(title);

        if (task.description) {
            const description = document.createElement("p");
            description.className = "task-description";
            description.textContent = task.description;
            main.append(description);
        }

        const meta = document.createElement("div");
        meta.className = "task-meta";
        const priority = (task.priority || "medium").toLowerCase();
        meta.append(makeChip(`${priority[0].toUpperCase()}${priority.slice(1)} priority`, `priority-${priority}`));
        if (task.due_date) meta.append(makeChip(`Due ${formatDate(task.due_date)}`));
        if (task.updated_at) {
            const updated = new Date(task.updated_at);
            if (!Number.isNaN(updated.getTime())) {
                meta.append(makeChip(`Updated ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(updated)}`));
            }
        }
        main.append(meta);

        const actions = document.createElement("div");
        actions.className = "task-actions";
        const edit = document.createElement("button");
        edit.className = "icon-button";
        edit.type = "button";
        edit.setAttribute("aria-label", `Edit ${task.title}`);
        edit.title = "Edit task";
        edit.innerHTML = "<span aria-hidden=\"true\">✎</span>";
        edit.addEventListener("click", () => startEdit(task));

        const remove = document.createElement("button");
        remove.className = "icon-button delete-button";
        remove.type = "button";
        remove.setAttribute("aria-label", `Delete ${task.title}`);
        remove.title = "Delete task";
        remove.innerHTML = "<span aria-hidden=\"true\">⌫</span>";
        remove.addEventListener("click", () => deleteTask(task, card));
        actions.append(edit, remove);

        card.append(toggle, main, actions);
        return card;
    }

    function render() {
        const query = searchInput.value.trim().toLocaleLowerCase();
        const visibleTasks = tasks.filter((task) => {
            const matchesFilter = filter === "all" ||
                (filter === "active" && !task.completed) ||
                (filter === "completed" && task.completed);
            const text = `${task.title} ${task.description || ""}`.toLocaleLowerCase();
            return matchesFilter && text.includes(query);
        });

        taskList.replaceChildren(...visibleTasks.map(createTaskCard));
        document.querySelector("#total-count").textContent = tasks.length;
        document.querySelector("#completed-count").textContent = tasks.filter((task) => task.completed).length;
        document.querySelector("#open-count").textContent = tasks.filter((task) => !task.completed).length;
        document.querySelector("#remaining-count").textContent = tasks.filter((task) => !task.completed).length;
        emptyState.hidden = visibleTasks.length > 0;

        const hasAnyTasks = tasks.length > 0;
        document.querySelector("#empty-title").textContent = hasAnyTasks ? "Nothing to show" : "A fresh start";
        document.querySelector("#empty-copy").textContent = hasAnyTasks
            ? "Try another filter or search term."
            : "Add your first task above and watch your list take shape.";
    }

    function resetForm() {
        taskForm.reset();
        editingId = null;
        formTitle.textContent = "Add a task";
        formKicker.textContent = "A NEW BEGINNING";
        saveButton.disabled = false;
        saveButton.innerHTML = "<span aria-hidden=\"true\">＋</span> Create task";
        cancelEditButton.hidden = true;
        formError.hidden = true;
        formError.textContent = "";
    }

    function startEdit(task) {
        editingId = task.id;
        fields.title.value = task.title;
        fields.description.value = task.description || "";
        fields.dueDate.value = task.due_date || "";
        fields.priority.value = task.priority || "medium";
        fields.completed.checked = Boolean(task.completed);
        formTitle.textContent = "Edit your task";
        formKicker.textContent = "MAKE IT JUST RIGHT";
        saveButton.innerHTML = "<span aria-hidden=\"true\">✓</span> Save changes";
        cancelEditButton.hidden = false;
        formError.hidden = true;
        taskForm.scrollIntoView({ behavior: "smooth", block: "center" });
        fields.title.focus({ preventScroll: true });
    }

    async function loadTasks() {
        taskList.setAttribute("aria-busy", "true");
        taskList.innerHTML = "<div class=\"loading\">Gathering your tasks…</div>";
        try {
            tasks = await request(apiUrl);
            render();
        } catch (error) {
            taskList.replaceChildren();
            emptyState.hidden = true;
            showToast(error.message || "Could not load tasks.", true);
        } finally {
            taskList.setAttribute("aria-busy", "false");
        }
    }

    taskForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        formError.hidden = true;
        const title = fields.title.value.trim();
        if (!title) {
            formError.textContent = "Please enter a task title.";
            formError.hidden = false;
            fields.title.focus();
            return;
        }

        const payload = {
            title,
            description: fields.description.value.trim(),
            due_date: fields.dueDate.value || null,
            priority: fields.priority.value,
            completed: fields.completed.checked,
        };
        const wasEditing = editingId !== null;
        const url = wasEditing ? `${apiUrl}${editingId}/` : apiUrl;
        saveButton.disabled = true;
        saveButton.innerHTML = wasEditing
            ? "<span aria-hidden=\"true\">…</span> Saving"
            : "<span aria-hidden=\"true\">…</span> Creating";

        try {
            const savedTask = await request(url, {
                method: wasEditing ? "PUT" : "POST",
                body: JSON.stringify(payload),
            });
            if (wasEditing) {
                tasks = tasks.map((task) => task.id === savedTask.id ? savedTask : task);
            } else {
                tasks.unshift(savedTask);
            }
            resetForm();
            render();
            showToast(wasEditing ? "Changes saved." : "Task created.");
        } catch (error) {
            formError.textContent = error.message || "Could not save this task.";
            formError.hidden = false;
            saveButton.disabled = false;
            saveButton.innerHTML = wasEditing
                ? "<span aria-hidden=\"true\">✓</span> Save changes"
                : "<span aria-hidden=\"true\">＋</span> Create task";
        }
    });

    async function toggleCompleted(task) {
        try {
            const updated = await request(`${apiUrl}${task.id}/`, {
                method: "PUT",
                body: JSON.stringify({ completed: !task.completed }),
            });
            tasks = tasks.map((item) => item.id === updated.id ? updated : item);
            render();
            showToast(updated.completed ? "Task completed — nice work!" : "Task moved back to your list.");
        } catch (error) {
            showToast(error.message || "Could not update task.", true);
        }
    }

    async function deleteTask(task, card) {
        if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
        card.classList.add("is-removing");
        const deleteButton = card.querySelector(".delete-button");
        deleteButton.disabled = true;
        try {
            await request(`${apiUrl}${task.id}/`, { method: "DELETE" });
            tasks = tasks.filter((item) => item.id !== task.id);
            if (editingId === task.id) resetForm();
            window.setTimeout(() => render(), 220);
            showToast("Task deleted.");
        } catch (error) {
            card.classList.remove("is-removing");
            deleteButton.disabled = false;
            showToast(error.message || "Could not delete task.", true);
        }
    }

    document.querySelectorAll(".filter-tab").forEach((button) => {
        button.addEventListener("click", () => {
            filter = button.dataset.filter;
            document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("active", tab === button));
            render();
        });
    });
    searchInput.addEventListener("input", render);
    cancelEditButton.addEventListener("click", resetForm);

    loadTasks();
})();