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
                : `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-300 text-slate-950 shadow-sm"><i class="fa-solid fa-user-gear text-[10px]"></i> Hỗ trợ Bộ phận</span>`;
        }
        document.getElementById("sidebar-user-badge").innerHTML = badgeHtml;
        document.getElementById("sidebar-avatar-letter").textContent = u.fullName.trim().charAt(0).toUpperCase();

        const supBar = document.getElementById("supervisor-mode-bar");
        if (supBar && this.isSupervisor) {
            supBar.classList.remove("hidden");
        }

        // Tự động chèn Bộ chuyển Bộ phận nhanh trên Sidebar nếu tài khoản được phân >= 2 bộ phận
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
                <i class="fa-solid fa-repeat"></i> Chuyển Bộ phận công việc (${assigns.length})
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
        // Ẩn các nút tạo nhiệm vụ nội bộ hoặc thêm lịch Bộ phận nếu không có quyền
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
        const tbody = document.getElementById("m-tasks-tbody");
        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-slate-400">Chưa có nhiệm vụ nào phù hợp điều kiện lọc.</td></tr>`;
        } else {
            tbody.innerHTML = filtered.map((t, idx) => {
                const st = DataService.getComputedStatus(t);
                const daysLeft = DataService.getDaysRemaining(t.deadline);
                return `
                <tr class="hover:bg-blue-50/40 transition">
                    <td class="px-4 py-3.5 text-center text-xs font-bold text-slate-400">${idx + 1}</td>
                    <td class="px-4 py-3.5 min-w-[260px]">
                        <div class="flex flex-wrap items-center gap-1.5 mb-1">
                            ${UI.getPriorityBadge(t.priority)}
                            ${t.urgedCount > 0 ? `<span class="pulse-urgent text-[10px] font-bold bg-rose-600 text-white px-2 py-0.5 rounded-full"><i class="fa-solid fa-bell mr-1"></i>Lãnh đạo đôn đốc (${t.urgedCount})</span>` : ""}
                        </div>
                        <div class="font-bold text-slate-800 text-sm">${t.title}</div>
                        ${t.description ? `<div class="text-xs text-slate-500 mt-0.5">${t.description}</div>` : ""}
                        ${t.directives && t.directives.length > 0 ? `
                            <div class="mt-1.5 p-2 rounded-lg bg-red-50 border-l-3 border-[#9B0E1D] text-[11px] text-[#8F0B1A]">
                                <i class="fa-solid fa-pen-nib mr-1"></i><strong>Bút phê ${t.directives[0].role}:</strong> ${t.directives[0].text}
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
                        ${canUpdate
                            ? `<button onclick="ModuleApp.openReportModal(${t.id})" class="bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm transition"><i class="fa-solid fa-pen-to-square mr-1"></i>Cập nhật</button>`
                            : `<span class="text-[11px] font-semibold text-slate-400 italic"><i class="fa-solid fa-eye mr-1"></i>Chỉ xem</span>`}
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
                        <span>${n.title}</span>
                        <span class="text-[10px] font-normal text-slate-400">${n.time}</span>
                    </div>
                    <div class="text-slate-700 mt-1">${n.message}</div>
                </div>`).join("");
    },

    openReportModal(taskId) {
        if (!this.can("update_progress") && !this.can("submit_report")) {
            UI.toast("Tài khoản hỗ trợ của đồng chí hiện chỉ có quyền xem tại Bộ phận này.", "warning");
            return;
        }
        const task = DataService.getTasks().find(t => t.id === taskId && t.committeeId === this.committeeId);
        if (!task) return;
        this.activeTaskId = taskId;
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
            UI.toast("Đồng chí không có quyền cập nhật tiến độ tại Bộ phận này.", "error");
            return;
        }
        const tasks = DataService.getTasks();
        const task = tasks.find(t => t.id === this.activeTaskId);
        if (!task) return;

        const prog = parseInt(document.getElementById("rep-progress").value, 10) || 0;
        const note = document.getElementById("rep-note").value.trim();
        const link = document.getElementById("rep-link").value.trim();
        const submitForApprove = this.can("submit_report") && document.getElementById("rep-submit-approve").checked;

        task.progress = submitForApprove ? 100 : prog;
        task.evidenceNote = note;
        task.evidenceLink = link;

        if (submitForApprove && task.status !== "Hoàn thành") {
            task.status = "Chờ duyệt";
            DataService.addNotification("admin", "submit", `Báo cáo chờ duyệt (${this.committee.shortName})`, `${this.currentUser.fullName} đề nghị duyệt hoàn thành: "${task.title}"`, this.currentUser.fullName);
            DataService.addLog(this.currentUser.fullName, "Gửi duyệt hoàn thành", task.title);
        } else if (task.status !== "Hoàn thành") {
            task.status = "Đang thực hiện";
            DataService.addLog(this.currentUser.fullName, "Cập nhật tiến độ", `${task.title} (${task.progress}%)`);
        }

        DataService.saveTasks(tasks);
        this.closeReportModal();
        this.renderDashboard();
        UI.toast(submitForApprove ? "Đã gửi báo cáo hoàn thành tới Lãnh đạo phê duyệt!" : "Đã cập nhật tiến độ nhiệm vụ.", "success");
    },

    openMyTaskModal() {
        if (!this.can("create_task")) {
            UI.toast("Tài khoản của đồng chí không được cấp quyền thêm đầu việc tại Bộ phận này.", "warning");
            return;
        }
        document.getElementById("form-my-task").reset();
        document.getElementById("my-task-deadline").value = getTodayOffset(4);
        document.getElementById("modal-my-task").classList.remove("hidden");
    },

    closeMyTaskModal() {
        document.getElementById("modal-my-task").classList.add("hidden");
    },

    handleCreateMyTask(e) {
        e.preventDefault();
        if (!this.can("create_task")) {
            UI.toast("Đồng chí không có quyền thêm đầu việc tại Bộ phận này.", "error");
            return;
        }
        const tasks = DataService.getTasks();
        const title = document.getElementById("my-task-title").value.trim();
        const newTask = {
            id: Date.now(),
            title,
            description: document.getElementById("my-task-desc").value.trim(),
            committeeId: this.committeeId,
            deadline: document.getElementById("my-task-deadline").value,
            status: "Đang thực hiện",
            priority: document.getElementById("my-task-priority").value,
            progress: 10,
            assignedBy: `${this.currentUser.fullName} (Đề xuất Bộ phận)`,
            evidenceNote: "",
            evidenceLink: "",
            directives: [],
            urgedCount: 0
        };
        tasks.unshift(newTask);
        DataService.saveTasks(tasks);
        DataService.addLog(this.currentUser.fullName, "Thêm đầu việc nội bộ Bộ phận", title);
        this.closeMyTaskModal();
        this.renderDashboard();
        UI.toast("Đã thêm nhiệm vụ mới vào danh sách của Bộ phận.", "success");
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
                            <div class="flex items-center justify-between gap-1 mb-1">
                                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${st.badge}" style="${badgeInline}">${st.label}</span>
                                ${canDelete
                                    ? `<button onclick="ModuleApp.deleteMySchedule('${item.id}')" title="Xóa lịch Bộ phận" class="text-slate-400 hover:text-rose-600 text-xs no-print"><i class="fa-solid fa-trash-can"></i></button>`
                                    : `<span title="Lịch chung chỉ xem để phối hợp" class="text-[10px] text-slate-400 no-print"><i class="fa-solid fa-eye"></i></span>`}
                            </div>
                            <div class="text-xs font-extrabold text-slate-800 leading-snug">${item.title}</div>
                            <div class="text-[11px] text-slate-600 mt-1 space-y-0.5">
                                <div><i class="fa-regular fa-clock text-[#005BAA] w-3.5"></i> <strong>${item.timeRange}</strong></div>
                                <div><i class="fa-solid fa-location-dot text-rose-600 w-3.5"></i> ${item.location}</div>
                                <div><i class="fa-solid fa-user-tie text-emerald-700 w-3.5"></i> ${item.leadPerson}</div>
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
            UI.toast("Tài khoản của đồng chí không được cấp quyền đăng ký lịch tuần tại Bộ phận này.", "warning");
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
            UI.toast("Đồng chí không có quyền thêm lịch tuần tại Bộ phận này.", "error");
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
        DataService.addLog(this.currentUser.fullName, "Đăng ký lịch tuần Bộ phận", `${newItem.title} (${UI.formatDateVN(newItem.date)})`);
        this.closeMyScheduleModal();
        this.renderSharedSchedule();
        UI.toast("Đã đăng ký lịch của Bộ phận lên Lịch tuần chung!", "success");
    },

    deleteMySchedule(id) {
        if (!this.can("manage_schedule")) {
            UI.toast("Đồng chí không có quyền xóa lịch tuần tại Bộ phận này.", "error");
            return;
        }
        if (!confirm("Đồng chí có chắc muốn xóa lịch hoạt động này của Bộ phận?")) return;
        const schedules = DataService.getSchedules().filter(s => String(s.id) !== String(id));
        DataService.saveSchedules(schedules);
        this.renderSharedSchedule();
        UI.toast("Đã xóa lịch hoạt động.", "info");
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