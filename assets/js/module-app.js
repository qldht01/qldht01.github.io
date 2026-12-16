/* ==========================================================================
   LÕI ĐIỀU HÀNH DÙNG CHUNG CHO 06 FILE BỘ PHẬN CHUYÊN MÔN
   File: assets/js/module-app.js
   ========================================================================== */

const ModuleApp = {
    committeeId: null,
    committee: null,
    currentUser: null,
    isSupervisor: false,
    currentAssignment: null,
    currentTab: "dashboard",
    weekOffset: 0,
    scheduleFilter: "ALL",
    chart: null,
    activeTaskId: null,
    editingTaskId: null,

    init(committeeId) {
        this.committeeId = committeeId;
        this.currentUser = AuthGuard.requireModulePage(committeeId);
        if (!this.currentUser) return;

        this.committee = DataService.getSubcommitteeById(committeeId);
        this.isSupervisor = AuthGuard.isLeadership(this.currentUser);
        this.currentAssignment = DataService.getUserAssignmentForCommittee(this.currentUser, committeeId);

        DataService.recordVisit();
        UI.startClock("header-clock", "header-date");
        UI.renderFooter("app-footer");

        this.renderHeaderAndSidebar();
        this.applyPermissionControls();
        this.renderNotifBadge();
        this.switchTab("dashboard", false);
    },

    can(permKey) {
        if (this.isSupervisor) return true;
        return DataService.hasCommitteePermission(this.currentUser, this.committeeId, permKey);
    },

    isLeadOrSupervisor() {
        return this.isSupervisor || (this.currentAssignment && this.currentAssignment.level === "lead");
    },

    esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    renderHeaderAndSidebar() {
        const logoBox = document.getElementById("sidebar-logos");
        if (logoBox) {
            logoBox.innerHTML = UI.getLogoImageHTML("hocvien", "../assets/images/", "w-11 h-11")
                + UI.getLogoImageHTML("doan", "../assets/images/", "w-11 h-11");
        }

        const c = this.committee;
        document.getElementById("module-badge-title").textContent = `BỘ PHẬN ${c.name.toUpperCase()}`;
        document.getElementById("module-hero-title").textContent = `BỘ PHẬN ${c.name.toUpperCase()}`;
        document.getElementById("module-hero-desc").textContent = c.desc;

        const u = this.currentUser;
        document.getElementById("sidebar-user-name").textContent = u.fullName;

        let badgeHtml = AuthGuard.getRoleBadgeHTML(u.role);
        if (!this.isSupervisor && this.currentAssignment) {
            badgeHtml = this.currentAssignment.level === "lead"
                ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400 text-red-950 shadow-sm"><i class="fa-solid fa-crown text-[10px]"></i> Phụ trách chính</span>`
                : `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-300 text-slate-950 shadow-sm"><i class="fa-solid fa-user-gear text-[10px]"></i> Hỗ trợ bộ phận</span>`;
        }
        document.getElementById("sidebar-user-badge").innerHTML = badgeHtml;
        document.getElementById("sidebar-avatar-letter").textContent = u.fullName.trim().charAt(0).toUpperCase();

        const supBar = document.getElementById("supervisor-mode-bar");
        if (supBar && this.isSupervisor) {
            supBar.classList.remove("hidden");
        }

        // Tự động chèn Bộ chuyển bộ phận nhanh trên Sidebar nếu tài khoản được phân >= 2 bộ phận
        if (!this.isSupervisor) {
            const assigns = DataService.getUserAssignments(u);
            if (assigns.length > 1) {
                this.injectMultiCommitteeSwitcher(assigns);
            }
        }
    },

    injectMultiCommitteeSwitcher(assigns) {
        const sidebar = document.getElementById("app-sidebar");
        if (!sidebar || document.getElementById("multi-committee-switcher")) return;

        const firstNav = sidebar.querySelector(".nav-item-btn");
        if (!firstNav || !firstNav.parentElement) return;

        const switcher = document.createElement("div");
        switcher.id = "multi-committee-switcher";
        switcher.className = "mb-3 p-2.5 rounded-xl bg-white/10 border border-white/15";
        switcher.innerHTML = `
            <div class="sidebar-text text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-1.5 flex items-center gap-1.5">
                <i class="fa-solid fa-repeat"></i> Chuyển bộ phận công việc (${assigns.length})
            </div>
            <select onchange="if(this.value) window.location.href = this.value"
                    class="sidebar-text w-full bg-[#0F3327] text-white text-xs font-semibold rounded-lg px-2.5 py-1.5 border border-white/20 outline-none focus:border-amber-300">
                ${assigns.map(a => {
                    const comm = DataService.getSubcommitteeById(a.committeeId);
                    if (!comm) return "";
                    const roleTxt = a.level === "lead" ? "Chính" : "Hỗ trợ";
                    return `<option value="${comm.file}" ${comm.id === this.committeeId ? "selected" : ""}>${comm.shortName} (${roleTxt})</option>`;
                }).join("")}
            </select>`;
        firstNav.parentElement.insertBefore(switcher, firstNav.parentElement.firstChild);
    },

    applyPermissionControls() {
        document.querySelectorAll('[onclick*="openMyTaskModal"]').forEach(btn => {
            btn.classList.toggle("hidden", !this.can("create_task"));
        });
        document.querySelectorAll('[onclick*="openMyScheduleModal"]').forEach(btn => {
            btn.classList.toggle("hidden", !this.can("manage_schedule"));
        });
    },

    switchTab(tabName, animate = true) {
        this.currentTab = tabName;
        document.querySelectorAll(".nav-item-btn").forEach(btn => {
            btn.classList.toggle("active", btn.dataset.tab === tabName);
        });

        document.querySelectorAll(".view-panel").forEach(panel => {
            panel.classList.add("hidden");
            panel.classList.remove("active-view");
        });

        const target = document.getElementById(`view-${tabName}`);
        if (target) {
            target.classList.remove("hidden");
            if (animate) {
                void target.offsetWidth;
                target.classList.add("active-view");
            }
        }

        const sb = document.getElementById("app-sidebar");
        if (sb && sb.classList.contains("mobile-open")) {
            UI.toggleSidebarMobile();
        }

        if (tabName === "dashboard") this.renderDashboard();
        if (tabName === "schedule") this.renderSharedSchedule();
        if (tabName === "specialty") this.renderSpecialtyPlaceholder();
    },

    // =========================================================================
    // 1. DASHBOARD RIÊNG CỦA BỘ PHẬN
    // =========================================================================
    renderDashboard() {
        const myTasks = DataService.getTasks().filter(t => t.committeeId === this.committeeId);

        let total = myTasks.length;
        let done = 0;
        let active = 0;
        let pending = 0;
        let overdue = 0;

        myTasks.forEach(t => {
            const st = DataService.getComputedStatus(t);
            if (st === "Hoàn thành") done++;
            else if (st === "Chờ duyệt") pending++;
            else if (st === "Quá hạn") overdue++;
            else active++;
        });

        UI.animateCount("m-kpi-total", total);
        UI.animateCount("m-kpi-done", done);
        UI.animateCount("m-kpi-active", active + pending);
        UI.animateCount("m-kpi-overdue", overdue);

        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        document.getElementById("m-kpi-rate").textContent = `Hoàn thành ${pct}% nhiệm vụ được giao`;

        if (typeof Chart !== "undefined") {
            const ctx = document.getElementById("module-status-chart");
            if (ctx) {
                if (this.chart) this.chart.destroy();
                this.chart = new Chart(ctx, {
                    type: "doughnut",
                    data: {
                        labels: ["Hoàn thành", "Chờ duyệt", "Đang làm", "Quá hạn"],
                        datasets: [{
                            data: [done, pending, active, overdue],
                            backgroundColor: ["#10B981", "#7C3AED", "#005BAA", "#E11D48"],
                            borderColor: "#FFFFFF",
                            borderWidth: 2
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        cutout: "65%",
                        plugins: {
                            legend: { position: "bottom", labels: { boxWidth: 10, font: { family: "Inter", size: 11 } } }
                        }
                    }
                });
            }
        }

        const stFilter = document.getElementById("m-filter-status").value;
        const q = document.getElementById("m-filter-search").value.toLowerCase().trim();
        const filtered = myTasks.filter(t => {
            const st = DataService.getComputedStatus(t);
            const matchSt = stFilter === "ALL" || st === stFilter;
            const matchQ = !q || t.title.toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q);
            return matchSt && matchQ;
        });

        const canUpdate = this.can("update_progress") || this.can("submit_report");
        const canEditMeta = this.isLeadOrSupervisor() || this.can("create_task");
        const canDelete = this.isLeadOrSupervisor();

        const tbody = document.getElementById("m-tasks-tbody");
        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-slate-400">Chưa có nhiệm vụ nào phù hợp điều kiện lọc.</td></tr>`;
        } else {
            tbody.innerHTML = filtered.map((t, idx) => {
                const st = DataService.getComputedStatus(t);
                const daysLeft = DataService.getDaysRemaining(t.deadline);
                const tid = String(t.id).replace(/'/g, "");
                const actionLabel = (st === "Chờ duyệt" || st === "Hoàn thành") ? "Trình lại" : "Cập nhật";

                return `
                <tr class="hover:bg-blue-50/40 transition">
                    <td class="px-4 py-3.5 text-center text-xs font-bold text-slate-400">${idx + 1}</td>
                    <td class="px-4 py-3.5 min-w-[260px]">
                        <div class="flex flex-wrap items-center gap-1.5 mb-1">
                            ${UI.getPriorityBadge(t.priority)}
                            ${t.urgedCount > 0 ? `<span class="pulse-urgent text-[10px] font-bold bg-rose-600 text-white px-2 py-0.5 rounded-full"><i class="fa-solid fa-bell mr-1"></i>Lãnh đạo đôn đốc (${t.urgedCount})</span>` : ""}
                        </div>
                        <div class="font-bold text-slate-800 text-sm">${this.esc(t.title)}</div>
                        ${(t.assignee || t.leaderName) ? `
                            <div class="flex flex-wrap items-center gap-1.5 mt-1">
                                ${t.assignee ? `<span class="text-[10.5px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md"><i class="fa-solid fa-user text-[#005BAA] mr-1"></i>Phụ trách: ${this.esc(t.assignee)}</span>` : ""}
                                ${t.leaderName ? `<span class="text-[10.5px] font-bold bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md" title="Đã tự động đồng bộ lên Lịch tuần Lãnh đạo"><i class="fa-solid fa-user-tie mr-1"></i>LĐ phụ trách: ${this.esc(t.leaderName)} <i class="fa-solid fa-calendar-check ml-1 text-emerald-600"></i></span>` : ""}
                            </div>` : ""}
                        ${t.description ? `<div class="text-xs text-slate-500 mt-0.5">${this.esc(t.description)}</div>` : ""}
                        ${t.evidenceLink ? `
                            <div class="mt-1">
                                <a href="${this.esc(t.evidenceLink)}" target="_blank" class="inline-flex items-center gap-1 text-[11px] font-bold text-[#005BAA] hover:underline">
                                    <i class="fa-solid fa-paperclip"></i>${this.esc(t.evidenceNote || "Xem văn bản / minh chứng đính kèm")}
                                </a>
                            </div>` : ""}
                        ${t.directives && t.directives.length > 0 ? `
                            <div class="mt-1.5 p-2 rounded-lg bg-red-50 border-l-3 border-[#9B0E1D] text-[11px] text-[#8F0B1A]">
                                <i class="fa-solid fa-pen-nib mr-1"></i><strong>Bút phê ${this.esc(t.directives[0].role)}:</strong> ${this.esc(t.directives[0].text)}
                            </div>` : ""}
                    </td>
                    <td class="px-4 py-3.5 text-center whitespace-nowrap">
                        <div class="text-xs font-bold text-slate-700">${UI.formatDateVN(t.deadline)}</div>
                        <div class="mt-0.5">${UI.getRemainingBadge(st, daysLeft)}</div>
                    </td>
                    <td class="px-4 py-3.5 text-center">
                        <div class="text-xs font-extrabold text-[#005BAA]">${t.progress || 0}%</div>
                        <div class="w-20 mx-auto bg-slate-100 h-2 rounded-full mt-1 overflow-hidden">
                            <div class="h-full rounded-full bg-[#005BAA] transition-all" style="width:${t.progress || 0}%"></div>
                        </div>
                    </td>
                    <td class="px-4 py-3.5 text-center whitespace-nowrap">${UI.getStatusBadge(st)}</td>
                    <td class="px-4 py-3.5 text-center whitespace-nowrap">
                        <div class="inline-flex items-center gap-1">
                            ${canUpdate
                                ? `<button onclick="ModuleApp.openReportModal('${tid}')" title="Cập nhật tiến độ / Nộp minh chứng / Trình duyệt lại" class="bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-bold px-2.5 py-1.5 rounded-lg shadow-sm transition"><i class="fa-solid fa-paper-plane mr-1"></i>${actionLabel}</button>`
                                : ""}
                            ${canEditMeta
                                ? `<button onclick="ModuleApp.openEditMyTaskModal('${tid}')" title="Đổi tên, sửa nội dung & hạn xử lý" class="bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-bold px-2 py-1.5 rounded-lg transition"><i class="fa-solid fa-pen"></i></button>`
                                : ""}
                            ${canDelete
                                ? `<button onclick="ModuleApp.deleteMyTask('${tid}')" title="Xóa nhiệm vụ" class="bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold px-2 py-1.5 rounded-lg transition"><i class="fa-solid fa-trash-can"></i></button>`
                                : ""}
                            ${(!canUpdate && !canEditMeta && !canDelete)
                                ? `<span class="text-[11px] font-semibold text-slate-400 italic"><i class="fa-solid fa-eye mr-1"></i>Chỉ xem</span>`
                                : ""}
                        </div>
                    </td>
                </tr>`;
            }).join("");
        }

        const notifBox = document.getElementById("m-directives-feed");
        const myNotifs = DataService.getNotifications().filter(n => n.targetCommitteeId === this.committeeId);
        notifBox.innerHTML = myNotifs.length === 0
            ? `<div class="text-xs text-slate-400 italic py-4 text-center">Chưa có thông báo đôn đốc hoặc bút phê mới.</div>`
            : myNotifs.slice(0, 6).map(n => `
                <div class="p-3 rounded-xl border ${n.type === 'urge' ? 'bg-rose-50/70 border-rose-200' : n.type === 'approve' ? 'bg-emerald-50/70 border-emerald-200' : 'bg-blue-50/60 border-blue-200'} text-xs">
                    <div class="flex justify-between font-bold ${n.type === 'urge' ? 'text-rose-700' : n.type === 'approve' ? 'text-emerald-700' : 'text-[#005BAA]'}">
                        <span>${this.esc(n.title)}</span>
                        <span class="text-[10px] font-normal text-slate-400">${this.esc(n.time)}</span>
                    </div>
                    <div class="text-slate-700 mt-1">${this.esc(n.message)}</div>
                </div>`).join("");
    },

    // =========================================================================
    // CẬP NHẬT TIẾN ĐỘ & TRÌNH DUYỆT / TRÌNH LẠI
    // =========================================================================
    openReportModal(taskId) {
        if (!this.can("update_progress") && !this.can("submit_report")) {
            UI.toast("Tài khoản hỗ trợ của đồng chí hiện chỉ có quyền xem tại bộ phận này.", "warning");
            return;
        }
        const task = DataService.getTasks().find(t => String(t.id) === String(taskId) && t.committeeId === this.committeeId);
        if (!task) return;
        this.activeTaskId = task.id;
        document.getElementById("rep-task-title").textContent = task.title;
        document.getElementById("rep-progress").value = task.progress || 0;
        document.getElementById("rep-progress-val").textContent = `${task.progress || 0}%`;
        document.getElementById("rep-note").value = task.evidenceNote || "";
        document.getElementById("rep-link").value = task.evidenceLink || "";

        const submitCb = document.getElementById("rep-submit-approve");
        const canSubmit = this.can("submit_report");
        submitCb.checked = task.status === "Chờ duyệt";
        submitCb.disabled = !canSubmit;
        if (submitCb.parentElement) {
            submitCb.parentElement.classList.toggle("opacity-50", !canSubmit);
            submitCb.parentElement.title = canSubmit ? "" : "Chỉ Phụ trách chính hoặc tài khoản được cấp quyền mới được gửi duyệt hoàn thành";
            const spanLbl = submitCb.parentElement.querySelector("span");
            if (spanLbl) {
                spanLbl.textContent = (task.status === "Chờ duyệt" || task.status === "Hoàn thành")
                    ? "Trình duyệt lại cho Lãnh đạo / Admin (100%)"
                    : "Đề nghị Lãnh đạo / Admin phê duyệt hoàn thành (100%)";
            }
        }

        document.getElementById("modal-report").classList.remove("hidden");
    },

    closeReportModal() {
        document.getElementById("modal-report").classList.add("hidden");
        this.activeTaskId = null;
    },

    handleSaveReport(e) {
        e.preventDefault();
        if (!this.can("update_progress") && !this.can("submit_report")) {
            UI.toast("Đồng chí không có quyền cập nhật tiến độ tại bộ phận này.", "error");
            return;
        }
        const tasks = DataService.getTasks();
        const task = tasks.find(t => String(t.id) === String(this.activeTaskId));
        if (!task) return;

        const prog = parseInt(document.getElementById("rep-progress").value, 10) || 0;
        const note = document.getElementById("rep-note").value.trim();
        const link = document.getElementById("rep-link").value.trim();
        const submitForApprove = this.can("submit_report") && document.getElementById("rep-submit-approve").checked;
        const wasSubmittedOrDone = task.status === "Chờ duyệt" || task.status === "Hoàn thành";

        task.evidenceNote = note;
        task.evidenceLink = link;

        if (submitForApprove) {
            task.progress = 100;
            task.status = "Chờ duyệt";
            const notifTitle = wasSubmittedOrDone
                ? `Trình duyệt lại báo cáo (${this.committee.shortName})`
                : `Báo cáo chờ duyệt (${this.committee.shortName})`;
            DataService.addNotification(
                "admin",
                "submit",
                notifTitle,
                `${this.currentUser.fullName} đề nghị duyệt hoàn thành: "${task.title}"`,
                this.currentUser.fullName
            );
            DataService.addLog(
                this.currentUser.fullName,
                wasSubmittedOrDone ? "Trình duyệt lại hoàn thành" : "Gửi duyệt hoàn thành",
                task.title
            );
        } else {
            task.progress = prog;
            if (task.status !== "Hoàn thành") {
                task.status = "Đang thực hiện";
            }
            DataService.addLog(this.currentUser.fullName, "Cập nhật tiến độ", `${task.title} (${task.progress}%)`);
        }

        DataService.saveTasks(tasks);
        this.closeReportModal();
        this.renderDashboard();
        UI.toast(
            submitForApprove
                ? (wasSubmittedOrDone ? "Đã trình duyệt lại báo cáo tới Lãnh đạo / Admin!" : "Đã gửi báo cáo hoàn thành tới Lãnh đạo phê duyệt!")
                : "Đã cập nhật tiến độ nhiệm vụ.",
            "success"
        );
    },

    // =========================================================================
    // THÊM MỚI, ĐỔI TÊN / SỬA & XÓA NHIỆM VỤ BỘ PHẬN
    // =========================================================================
    ensureTaskPeopleFields() {
        const form = document.getElementById("form-my-task");
        if (!form) return;

        // Lấy danh sách Bí thư / Phó Bí thư hiện có trong hệ thống
        const users = DataService.getUsers ? DataService.getUsers() : [];
        const leaders = users.filter(u => (u.role === "bithu" || u.role === "phobithu") && u.status !== "locked");
        const leaderOptions = leaders.length > 0
            ? leaders.map(u => {
                const roleLbl = u.role === "bithu" ? "Bí thư" : "Phó Bí thư";
                const display = DataService.formatOfficerName ? DataService.formatOfficerName(u) : u.fullName;
                return `<option value="${u.role}|${this.esc(display)}">${roleLbl}: ${this.esc(display)}</option>`;
            }).join("")
            : `<option value="bithu|Bí thư Đoàn Học viện">Bí thư Đoàn Học viện</option>
               <option value="phobithu|Phó Bí thư Đoàn Học viện">Phó Bí thư Đoàn Học viện</option>`;

        let box = document.getElementById("my-task-people-box");
        if (!box) {
            box = document.createElement("div");
            box.id = "my-task-people-box";
            box.className = "space-y-2.5 pt-1";
            box.innerHTML = `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-slate-700 uppercase mb-1">Người phụ trách thực hiện</label>
                        <input id="my-task-assignee" type="text" placeholder="Họ tên cán bộ trực tiếp làm..." class="w-full border border-slate-300 rounded-xl p-2.5 text-xs">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-700 uppercase mb-1">Lãnh đạo phụ trách (tùy chọn)</label>
                        <select id="my-task-leader" onchange="ModuleApp.toggleLeaderScheduleRow()" class="w-full border border-slate-300 rounded-xl p-2.5 text-xs bg-white"></select>
                    </div>
                </div>
                <div id="my-task-leader-sched-row" class="hidden p-2.5 rounded-xl bg-rose-50/70 border border-rose-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                        <label class="block text-[11px] font-bold text-rose-800 uppercase mb-1"><i class="fa-solid fa-calendar-check mr-1"></i>Buổi hiển thị trên Lịch Lãnh đạo</label>
                        <select id="my-task-leader-session" class="w-full border border-rose-200 bg-white rounded-lg px-2.5 py-1.5 text-xs font-semibold">
                            <option value="Sáng">Buổi Sáng</option>
                            <option value="Chiều">Buổi Chiều</option>
                            <option value="Tối">Buổi Tối</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-rose-800 uppercase mb-1">Địa điểm / Khung giờ (nếu có)</label>
                        <input id="my-task-leader-loc" type="text" placeholder="VD: 08:00 • Hội trường lớn" class="w-full border border-rose-200 bg-white rounded-lg px-2.5 py-1.5 text-xs">
                    </div>
                </div>`;
            const footer = form.querySelector(".border-t");
            form.insertBefore(box, footer || null);
        }

        const sel = document.getElementById("my-task-leader");
        if (sel) {
            sel.innerHTML = `<option value="">-- Không có (Bỏ qua) --</option>` + leaderOptions;
        }
    },

    toggleLeaderScheduleRow() {
        const val = document.getElementById("my-task-leader")?.value || "";
        const row = document.getElementById("my-task-leader-sched-row");
        if (row) row.classList.toggle("hidden", !val);
    },

    syncTaskToLeaderSchedule(task) {
        const linkedId = `sch-task-${task.id}`;
        let schedules = DataService.getSchedules().filter(s => String(s.id) !== linkedId);

        if (task.leaderCategory && task.leaderName && task.deadline) {
            schedules.push({
                id: linkedId,
                title: `[Chỉ đạo nhiệm vụ] ${task.title}`,
                date: task.deadline,
                session: task.leaderSession || "Sáng",
                timeRange: "Theo hạn nhiệm vụ",
                location: task.leaderLocation || `Bộ phận ${this.committee.shortName}`,
                category: task.leaderCategory, // "bithu" hoặc "phobithu"
                ownerLabel: task.leaderCategory === "bithu" ? "Lịch Bí thư" : "Lịch Phó Bí thư",
                leadPerson: task.leaderName,
                participants: task.assignee ? `Phụ trách thực hiện: ${task.assignee}` : "",
                note: `Tự động đồng bộ từ nhiệm vụ Bộ phận ${this.committee.shortName}${task.description ? ` — ${task.description}` : ""}`,
                sourceTaskId: task.id,
                createdBy: this.currentUser.username
            });
        }
        DataService.saveSchedules(schedules);
    },

    openMyTaskModal() {
        if (!this.can("create_task")) {
            UI.toast("Tài khoản của đồng chí không được cấp quyền thêm đầu việc tại bộ phận này.", "warning");
            return;
        }
        this.editingTaskId = null;
        this.ensureTaskPeopleFields();
        document.getElementById("form-my-task").reset();
        document.getElementById("my-task-deadline").value = getTodayOffset(4);
        document.getElementById("my-task-assignee").value =
            (DataService.getCommitteeLeadName && DataService.getCommitteeLeadName(this.committeeId)) || this.currentUser.fullName;
        document.getElementById("my-task-leader").value = "";
        this.toggleLeaderScheduleRow();

        const titleEl = document.querySelector("#modal-my-task h3");
        if (titleEl) {
            titleEl.innerHTML = `<i class="fa-solid fa-plus-circle mr-2 text-amber-300"></i>Thêm đầu việc Bộ phận ${this.esc(this.committee.name)}`;
        }
        const submitBtn = document.querySelector('#form-my-task button[type="submit"]');
        if (submitBtn) submitBtn.textContent = "Thêm nhiệm vụ";

        document.getElementById("modal-my-task").classList.remove("hidden");
    },

    openEditMyTaskModal(taskId) {
        if (!this.isLeadOrSupervisor() && !this.can("create_task")) {
            UI.toast("Đồng chí không có quyền chỉnh sửa thông tin nhiệm vụ tại bộ phận này.", "warning");
            return;
        }
        const task = DataService.getTasks().find(t => String(t.id) === String(taskId) && t.committeeId === this.committeeId);
        if (!task) return;

        this.editingTaskId = task.id;
        this.ensureTaskPeopleFields();
        document.getElementById("my-task-title").value = task.title || "";
        document.getElementById("my-task-desc").value = task.description || "";
        document.getElementById("my-task-deadline").value = task.deadline || getTodayOffset(4);
        document.getElementById("my-task-priority").value = task.priority || "Thường";
        document.getElementById("my-task-assignee").value = task.assignee || "";

        const leaderSel = document.getElementById("my-task-leader");
        const targetVal = task.leaderCategory && task.leaderName ? `${task.leaderCategory}|${task.leaderName}` : "";
        if (targetVal && ![...leaderSel.options].some(o => o.value === targetVal)) {
            leaderSel.insertAdjacentHTML("beforeend", `<option value="${this.esc(targetVal)}">${this.esc(task.leaderName)}</option>`);
        }
        leaderSel.value = targetVal;
        document.getElementById("my-task-leader-session").value = task.leaderSession || "Sáng";
        document.getElementById("my-task-leader-loc").value = task.leaderLocation || "";
        this.toggleLeaderScheduleRow();

        const titleEl = document.querySelector("#modal-my-task h3");
        if (titleEl) {
            titleEl.innerHTML = `<i class="fa-solid fa-pen-to-square mr-2 text-amber-300"></i>Chỉnh sửa thông tin nhiệm vụ`;
        }
        const submitBtn = document.querySelector('#form-my-task button[type="submit"]');
        if (submitBtn) submitBtn.textContent = "Lưu thay đổi";

        document.getElementById("modal-my-task").classList.remove("hidden");
    },

    closeMyTaskModal() {
        document.getElementById("modal-my-task").classList.add("hidden");
        this.editingTaskId = null;
    },

    handleCreateMyTask(e) {
        e.preventDefault();
        const tasks = DataService.getTasks();
        const title = document.getElementById("my-task-title").value.trim();
        const description = document.getElementById("my-task-desc").value.trim();
        const deadline = document.getElementById("my-task-deadline").value;
        const priority = document.getElementById("my-task-priority").value;
        const assignee = (document.getElementById("my-task-assignee")?.value || "").trim();
        const leaderRaw = document.getElementById("my-task-leader")?.value || "";
        const [leaderCategory, leaderName] = leaderRaw ? leaderRaw.split("|") : ["", ""];
        const leaderSession = document.getElementById("my-task-leader-session")?.value || "Sáng";
        const leaderLocation = (document.getElementById("my-task-leader-loc")?.value || "").trim();

        if (this.editingTaskId !== null) {
            if (!this.isLeadOrSupervisor() && !this.can("create_task")) {
                UI.toast("Đồng chí không có quyền sửa nhiệm vụ tại bộ phận này.", "error");
                return;
            }
            const task = tasks.find(t => String(t.id) === String(this.editingTaskId));
            if (!task) return;

            task.title = title;
            task.description = description;
            task.deadline = deadline;
            task.priority = priority;
            task.assignee = assignee;
            task.leaderCategory = leaderCategory;
            task.leaderName = leaderName;
            task.leaderSession = leaderSession;
            task.leaderLocation = leaderLocation;

            DataService.saveTasks(tasks);
            this.syncTaskToLeaderSchedule(task);
            DataService.addLog(this.currentUser.fullName, "Sửa thông tin nhiệm vụ", title);
            this.closeMyTaskModal();
            this.renderDashboard();
            UI.toast(
                leaderCategory ? "Đã cập nhật nhiệm vụ & tự động đồng bộ Lịch tuần Lãnh đạo!" : "Đã lưu thay đổi thông tin nhiệm vụ!",
                "success"
            );
            return;
        }

        if (!this.can("create_task")) {
            UI.toast("Đồng chí không có quyền thêm đầu việc tại bộ phận này.", "error");
            return;
        }
        const newTask = {
            id: Date.now(),
            title,
            description,
            committeeId: this.committeeId,
            deadline,
            status: "Đang thực hiện",
            priority,
            progress: 10,
            assignee,
            leaderCategory,
            leaderName,
            leaderSession,
            leaderLocation,
            assignedBy: `${this.currentUser.fullName} (Đề xuất bộ phận)`,
            evidenceNote: "",
            evidenceLink: "",
            directives: [],
            urgedCount: 0
        };
        tasks.unshift(newTask);
        DataService.saveTasks(tasks);
        this.syncTaskToLeaderSchedule(newTask);
        DataService.addLog(this.currentUser.fullName, "Thêm đầu việc bộ phận", title);
        this.closeMyTaskModal();
        this.renderDashboard();
        UI.toast(
            leaderCategory ? "Đã thêm nhiệm vụ & tự động đưa lên Lịch tuần Lãnh đạo!" : "Đã thêm nhiệm vụ mới vào danh sách của Bộ phận.",
            "success"
        );
    },

    deleteMyTask(taskId) {
        if (!this.isLeadOrSupervisor()) {
            UI.toast("Chỉ Phụ trách chính hoặc Admin/Lãnh đạo mới có quyền xóa nhiệm vụ.", "error");
            return;
        }
        const tasks = DataService.getTasks();
        const task = tasks.find(t => String(t.id) === String(taskId) && t.committeeId === this.committeeId);
        if (!task) return;

        if (!confirm(`Đồng chí có chắc chắn muốn xóa nhiệm vụ:\n"${task.title}"?`)) return;

        DataService.saveTasks(tasks.filter(t => String(t.id) !== String(taskId)));
        // Gỡ luôn thẻ lịch tự động (nếu có) khỏi Lịch tuần Lãnh đạo
        const linkedId = `sch-task-${task.id}`;
        const curScheds = DataService.getSchedules();
        if (curScheds.some(s => String(s.id) === linkedId)) {
            DataService.saveSchedules(curScheds.filter(s => String(s.id) !== linkedId));
        }
        DataService.addLog(this.currentUser.fullName, "Xóa nhiệm vụ bộ phận", task.title);
        this.renderDashboard();
        UI.toast("Đã xóa nhiệm vụ khỏi danh sách.", "info");
    },

    // =========================================================================
    // 2. LỊCH TUẦN CHUNG
    // =========================================================================
    getWeekRange(offsetWeeks) {
        const monday = getCurrentMonday();
        monday.setDate(monday.getDate() + offsetWeeks * 7);
        const days = [];
        const names = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"];
        for (let i = 0; i < 7; i++) {
            const d = new Date(monday);
            d.setDate(monday.getDate() + i);
            days.push({
                label: names[i],
                iso: formatISO(d),
                display: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`
            });
        }
        return days;
    },

    changeWeek(delta) {
        this.weekOffset = delta === 0 ? 0 : this.weekOffset + delta;
        this.renderSharedSchedule();
    },

    setScheduleFilter(cat) {
        this.scheduleFilter = cat;
        this.renderSharedSchedule();
    },

    renderSharedSchedule() {
        const days = this.getWeekRange(this.weekOffset);
        const rangeLabel = `Tuần từ ${days[0].display} đến ${days[6].display}/${days[6].iso.slice(0, 4)}`;
        document.getElementById("m-schedule-week-label").textContent = rangeLabel;

        const pills = [
            { id: "ALL", label: "Toàn bộ Lịch chung (Phối hợp)" },
            { id: "LEADERSHIP", label: "Lịch Bí thư, Phó Bí thư & BTV (Chỉ đọc)" },
            { id: "MINE", label: `Lịch riêng Bộ phận ${this.committee.shortName}` }
        ];
        document.getElementById("m-schedule-pills").innerHTML = pills.map(p => {
            const active = this.scheduleFilter === p.id;
            return `<button onclick="ModuleApp.setScheduleFilter('${p.id}')" class="px-3 py-1.5 rounded-full text-xs font-bold transition border ${active ? 'bg-[#005BAA] text-white border-[#005BAA] shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'}">${p.label}</button>`;
        }).join("");

        const weekIsos = new Set(days.map(d => d.iso));
        const filtered = DataService.getSchedules().filter(s => {
            if (!weekIsos.has(s.date)) return false;
            if (this.scheduleFilter === "ALL") return true;
            if (this.scheduleFilter === "LEADERSHIP") return ["bithu", "phobithu", "btv"].includes(s.category);
            if (this.scheduleFilter === "MINE") return s.category === this.committeeId;
            return true;
        });

        const todayISO = formatISO(new Date());
        const sessions = ["Sáng", "Chiều", "Tối"];
        const tbody = document.getElementById("m-schedule-tbody");

        tbody.innerHTML = days.map(day => {
            const isToday = day.iso === todayISO;
            const cells = sessions.map(sess => {
                const items = filtered.filter(s => s.date === day.iso && s.session === sess)
                    .sort((a, b) => (a.timeRange || "").localeCompare(b.timeRange || ""));
                if (items.length === 0) {
                    return `<td class="p-2.5 align-top border border-slate-200 bg-slate-50/30 text-center text-[11px] text-slate-300">—</td>`;
                }
                return `<td class="p-2.5 align-top border border-slate-200 space-y-2 min-w-[205px]">
                    ${items.map(item => {
                        const st = UI.getScheduleStyle(item.category);
                        const canDelete = this.isSupervisor || (item.category === this.committeeId && this.can("manage_schedule"));
                        const borderInline = st.borderColor ? `border-left-color:${st.borderColor};` : "";
                        const badgeInline = st.badgeBg ? `background:${st.badgeBg};` : "";
                        return `
                        <div class="schedule-event-chip p-2.5 rounded-lg border border-slate-200/80 shadow-sm ${st.border} ${st.bg}" style="${borderInline}">
                            <div class="flex items-center gap-1.5 no-print">
                                    <button onclick="ModuleApp.openScheduleDetailModal('${String(item.id).replace(/'/g, "")}')" title="Xem chi tiết lịch công tác" class="text-slate-400 hover:text-[#005BAA] text-xs transition">
                                        <i class="fa-solid fa-eye"></i>
                                    </button>
                                    ${canDelete
                                        ? `<button onclick="ModuleApp.deleteMySchedule('${String(item.id).replace(/'/g, "")}')" title="Xóa lịch bộ phận" class="text-slate-400 hover:text-rose-600 text-xs transition"><i class="fa-solid fa-trash-can"></i></button>`
                                        : ""}
                            </div>
                            <div class="text-xs font-extrabold text-slate-800 leading-snug">${this.esc(item.title)}</div>
                            <div class="text-[11px] text-slate-600 mt-1 space-y-0.5">
                                <div><i class="fa-regular fa-clock text-[#005BAA] w-3.5"></i> <strong>${this.esc(item.timeRange)}</strong></div>
                                <div><i class="fa-solid fa-location-dot text-rose-600 w-3.5"></i> ${this.esc(item.location)}</div>
                                <div><i class="fa-solid fa-user-tie text-emerald-700 w-3.5"></i> ${this.esc(item.leadPerson)}</div>
                            </div>
                        </div>`;
                    }).join("")}
                </td>`;
            }).join("");

            return `
            <tr class="${isToday ? 'bg-blue-50/40' : 'bg-white'}">
                <td class="p-3 align-top border border-slate-200 font-bold w-32 ${isToday ? 'bg-[#005BAA]/10 text-[#005BAA]' : 'bg-slate-50 text-slate-700'}">
                    <div class="text-xs uppercase">${day.label}</div>
                    <div class="text-base font-extrabold mt-0.5">${day.display}</div>
                </td>
                ${cells}
            </tr>`;
        }).join("");
    },

    openMyScheduleModal() {
        if (!this.can("manage_schedule")) {
            UI.toast("Tài khoản của đồng chí không được cấp quyền đăng ký lịch tuần tại bộ phận này.", "warning");
            return;
        }
        document.getElementById("form-my-schedule").reset();
        document.getElementById("msch-date").value = formatISO(new Date());
        document.getElementById("msch-lead").value =
            DataService.getCommitteeLeadName(this.committeeId) || DataService.formatOfficerName(this.currentUser);
        document.getElementById("modal-my-schedule").classList.remove("hidden");
    },

    closeMyScheduleModal() {
        document.getElementById("modal-my-schedule").classList.add("hidden");
    },

    handleSaveMySchedule(e) {
        e.preventDefault();
        if (!this.can("manage_schedule")) {
            UI.toast("Đồng chí không có quyền thêm lịch tuần tại bộ phận này.", "error");
            return;
        }
        const schedules = DataService.getSchedules();
        const newItem = {
            id: "sch-" + Date.now(),
            title: document.getElementById("msch-title").value.trim(),
            date: document.getElementById("msch-date").value,
            session: document.getElementById("msch-session").value,
            timeRange: document.getElementById("msch-time").value.trim(),
            location: document.getElementById("msch-location").value.trim(),
            category: this.committeeId,
            ownerLabel: this.committee.name,
            leadPerson: document.getElementById("msch-lead").value.trim(),
            participants: "",
            note: document.getElementById("msch-note").value.trim(),
            createdBy: this.currentUser.username
        };
        schedules.push(newItem);
        DataService.saveSchedules(schedules);
        DataService.addLog(this.currentUser.fullName, "Đăng ký lịch tuần bộ phận", `${newItem.title} (${UI.formatDateVN(newItem.date)})`);
        this.closeMyScheduleModal();
        this.renderSharedSchedule();
        UI.toast("Đã đăng ký lịch của Bộ phận lên Lịch tuần chung!", "success");
    },

    deleteMySchedule(id) {
        if (!this.can("manage_schedule")) {
            UI.toast("Đồng chí không có quyền xóa lịch tuần tại bộ phận này.", "error");
            return;
        }
        if (!confirm("Đồng chí có chắc muốn xóa lịch hoạt động này của Bộ phận?")) return;
        const schedules = DataService.getSchedules().filter(s => String(s.id) !== String(id));
        DataService.saveSchedules(schedules);
        this.renderSharedSchedule();
        UI.toast("Đã xóa lịch hoạt động.", "info");
    },

    openScheduleDetailModal(id) {
        const item = DataService.getSchedules().find(s => String(s.id) === String(id));
        if (!item) return;

        if (!document.getElementById("modal-schedule-detail")) {
            const wrap = document.createElement("div");
            wrap.id = "modal-schedule-detail";
            wrap.className = "hidden fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4";
            wrap.innerHTML = `
                <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                    <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                        <h3 class="font-extrabold text-sm uppercase flex items-center gap-2">
                            <i class="fa-solid fa-calendar-day text-amber-300"></i> Chi tiết Lịch công tác
                        </h3>
                        <button onclick="document.getElementById('modal-schedule-detail').classList.add('hidden')" class="text-white/80 hover:text-white">
                            <i class="fa-solid fa-xmark text-lg"></i>
                        </button>
                    </div>
                    <div id="modal-schedule-detail-body" class="p-5 space-y-3 text-xs text-slate-700"></div>
                    <div class="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
                        <button onclick="document.getElementById('modal-schedule-detail').classList.add('hidden')" class="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold">Đóng</button>
                    </div>
                </div>`;
            document.body.appendChild(wrap);
        }

        const st = UI.getScheduleStyle(item.category);
        const badgeInline = st.badgeBg ? `background:${st.badgeBg};` : "";
        document.getElementById("modal-schedule-detail-body").innerHTML = `
            <div class="flex flex-wrap items-center gap-2">
                <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${st.badge}" style="${badgeInline}">${st.label}</span>
                <span class="text-[11px] font-bold text-slate-500">${UI.formatDateVN(item.date)} • Buổi ${this.esc(item.session)}</span>
            </div>
            <div class="text-base font-extrabold text-slate-900 leading-snug">${this.esc(item.title)}</div>
            <div class="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-2">
                <div><i class="fa-regular fa-clock text-[#005BAA] w-5"></i><strong>Thời gian:</strong> ${this.esc(item.timeRange || "—")}</div>
                <div><i class="fa-solid fa-location-dot text-rose-600 w-5"></i><strong>Địa điểm:</strong> ${this.esc(item.location || "—")}</div>
                <div><i class="fa-solid fa-user-tie text-emerald-700 w-5"></i><strong>Chủ trì / Lãnh đạo:</strong> ${this.esc(item.leadPerson || "—")}</div>
                ${item.participants ? `<div><i class="fa-solid fa-users text-indigo-600 w-5"></i><strong>Phối hợp / Thực hiện:</strong> ${this.esc(item.participants)}</div>` : ""}
                ${item.note ? `<div class="pt-2 border-t border-slate-200"><strong>Ghi chú:</strong> ${this.esc(item.note)}</div>` : ""}
            </div>`;
        document.getElementById("modal-schedule-detail").classList.remove("hidden");
    },

    // =========================================================================
    // 3. KHUNG CHỨC NĂNG CHUYÊN MÔN
    // =========================================================================
    renderSpecialtyPlaceholder() {
        const grid = document.getElementById("specialty-modules-grid");
        if (!grid) return;
        const c = this.committee;
        grid.innerHTML = c.futureModules.map((mod, idx) => `
            <div class="bg-white rounded-2xl border border-slate-200 p-5 hover:border-blue-300 hover:shadow-md transition flex flex-col justify-between">
                <div>
                    <div class="flex items-center justify-between mb-3">
                        <div class="w-11 h-11 rounded-xl flex items-center justify-center text-lg" style="background:${c.bgSoft}; color:${c.color}">
                            <i class="fa-solid ${mod.icon}"></i>
                        </div>
                        <span class="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                            Phân hệ 0${idx + 1} • Sẵn sàng mở rộng
                        </span>
                    </div>
                    <h4 class="font-extrabold text-slate-800 text-base">${mod.title}</h4>
                    <p class="text-xs text-slate-500 mt-1.5 leading-relaxed">${mod.desc}</p>
                </div>
                <div class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span class="text-[11px] text-slate-400">Mã file: <code>modules/${c.file}</code></span>
                    <button onclick="UI.toast('Phân hệ ${mod.title} đã định vị sẵn khung trong file modules/${c.file} để phát triển ở bước tiếp theo!', 'info')" class="text-xs font-bold text-[#005BAA] hover:underline">
                        Xem lộ trình →
                    </button>
                </div>
            </div>`).join("");
    },

    renderNotifBadge() {
        const unread = DataService.getNotifications().filter(n => n.targetCommitteeId === this.committeeId && !n.read);
        const dot = document.getElementById("m-notif-dot");
        if (dot) dot.classList.toggle("hidden", unread.length === 0);
    },

    markAllRead() {
        DataService.markNotificationsRead(this.committeeId);
        this.renderNotifBadge();
        UI.toast("Đã đánh dấu đọc toàn bộ thông báo của Bộ phận.", "info");
    }
};