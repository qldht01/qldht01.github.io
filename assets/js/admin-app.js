/* ==========================================================================
   TRUNG TÂM ĐIỀU HÀNH ADMIN, BÍ THƯ & PHÓ BÍ THƯ
   File: assets/js/admin-app.js
   ========================================================================== */

const AdminApp = {
    currentUser: null,
    currentTab: "dashboard",
    weekOffset: 0,
    scheduleFilter: "ALL",
    accountSubTab: "accounts",
    accountStatusFilter: "ALL",
    barChart: null,
    doughnutChart: null,
    activeTaskIdForDirective: null,

    init() {
        this.currentUser = AuthGuard.requireAdminPage();
        if (!this.currentUser) return;

        DataService.recordVisit();
        UI.startClock("header-clock", "header-date");
        UI.renderFooter("app-footer");

        this.renderLogosAndUser();
        this.populateCommitteeSelects();
        this.renderNotificationBadge();
        this.switchTab("dashboard", false);
    },

    renderLogosAndUser() {
        const logoBox = document.getElementById("sidebar-logos");
        if (logoBox) {
            logoBox.innerHTML = UI.getLogoImageHTML("hocvien", "assets/images/", "w-11 h-11")
                + UI.getLogoImageHTML("doan", "assets/images/", "w-11 h-11");
        }

        const u = this.currentUser;
        document.getElementById("sidebar-user-name").textContent = u.fullName;
        document.getElementById("sidebar-user-badge").innerHTML = AuthGuard.getRoleBadgeHTML(u.role);
        document.getElementById("sidebar-avatar-letter").textContent = u.fullName.trim().charAt(0).toUpperCase();

        const leaderBanner = document.getElementById("leadership-specialty-bar");
        if (leaderBanner) {
            if (u.role === "bithu" || u.role === "phobithu") {
                leaderBanner.classList.remove("hidden");
                const roleTitle = u.role === "bithu" ? "BÍ THƯ ĐOÀN HỌC VIỆN" : "PHÓ BÍ THƯ ĐOÀN HỌC VIỆN";
                document.getElementById("leader-role-heading").textContent = `CHẾ ĐỘ CHỈ ĐẠO CHUYÊN MÔN – ${roleTitle}`;
            } else {
                leaderBanner.classList.add("hidden");
            }
        }

        const pName = document.getElementById("profile-fullname");
        const pTitle = document.getElementById("profile-ranktitle");
        const pEmail = document.getElementById("profile-email");
        if (pName) pName.value = u.fullName;
        if (pTitle) pTitle.value = u.rankTitle || "";
        if (pEmail) pEmail.value = u.email || "";
    },

    populateCommitteeSelects() {
        const comms = DataService.getSubcommittees();
        const opts = comms.map(c => `<option value="${c.id}">Bộ phận ${c.name}</option>`).join("");

        ["filter-committee", "task-committee"].forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            if (id === "filter-committee") {
                el.innerHTML = `<option value="ALL">--  Tất cả Bộ phận --</option>` + opts;
            } else {
                el.innerHTML = `<option value="">-- Chọn Bộ phận phụ trách --</option>` + opts;
            }
        });

        const schCat = document.getElementById("sch-category");
        if (schCat) {
            schCat.innerHTML = `
                <optgroup label="Lịch Lãnh đạo & Ban Thường vụ">
                    <option value="bithu">Lịch công tác Bí thư Đoàn Học viện</option>
                    <option value="phobithu">Lịch công tác Phó Bí thư Đoàn Học viện</option>
                    <option value="btv">Lịch chung Ban Thường vụ / Toàn Đoàn</option>
                </optgroup>
                <optgroup label="Lịch 06 Bộ phận chuyên môn">
                    ${comms.map(c => `<option value="${c.id}">Bộ phận ${c.name}</option>`).join("")}
                </optgroup>`;
        }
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
        if (tabName === "schedule") this.renderSchedule();
        if (tabName === "committees") this.renderCommitteesView();
        if (tabName === "accounts") this.renderAccountsView();
    },

    // =========================================================================
    // 1. DASHBOARD TỔNG QUAN
    // =========================================================================
    renderDashboard() {
        const tasks = DataService.getTasks();
        const comms = DataService.getSubcommittees();

        let total = tasks.length;
        let completed = 0;
        let inProgress = 0;
        let pendingApprove = 0;
        let overdue = 0;

        tasks.forEach(t => {
            const st = DataService.getComputedStatus(t);
            if (st === "Hoàn thành") completed++;
            else if (st === "Chờ duyệt") pendingApprove++;
            else if (st === "Quá hạn") overdue++;
            else inProgress++;
        });

        const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

        UI.animateCount("kpi-total", total);
        UI.animateCount("kpi-completed", completed);
        UI.animateCount("kpi-inprogress", inProgress + pendingApprove);
        UI.animateCount("kpi-overdue", overdue);

        const rateEl = document.getElementById("kpi-completed-rate");
        if (rateEl) rateEl.textContent = `Đạt ${rate}% tổng kế hoạch`;

        const pendingHint = document.getElementById("kpi-pending-hint");
        if (pendingHint) {
            pendingHint.textContent = pendingApprove > 0
                ? `Có ${pendingApprove} nhiệm vụ đang chờ phê duyệt`
                : "Đang triển khai đúng kế hoạch";
        }

        const badgePending = document.getElementById("badge-pending-count");
        if (badgePending) {
            badgePending.textContent = pendingApprove;
            badgePending.classList.toggle("hidden", pendingApprove === 0);
        }

        const noticeText = document.getElementById("dashboard-notice-text");
        if (noticeText) noticeText.textContent = DataService.getNotice();

        this.renderCharts(tasks, comms, { completed, inProgress, pendingApprove, overdue });

        const priorityTasks = tasks
            .filter(t => DataService.getComputedStatus(t) !== "Hoàn thành")
            .sort((a, b) => {
                const stA = DataService.getComputedStatus(a);
                const stB = DataService.getComputedStatus(b);
                const order = { "Chờ duyệt": 0, "Quá hạn": 1, "Đang thực hiện": 2 };
                if (order[stA] !== order[stB]) return order[stA] - order[stB];
                return new Date(a.deadline) - new Date(b.deadline);
            });

        document.getElementById("priority-task-count").textContent = `${priorityTasks.length} đầu việc`;
        const tbody = document.getElementById("dashboard-priority-tbody");
        if (priorityTasks.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-slate-400">${total === 0 ? "Chưa có nhiệm vụ nào được giao trên hệ thống." : "Tất cả nhiệm vụ đã hoàn thành xuất sắc!"}</td></tr>`;
        } else {
            tbody.innerHTML = priorityTasks.map((t, idx) => {
                const st = DataService.getComputedStatus(t);
                const daysLeft = DataService.getDaysRemaining(t.deadline);
                const comm = DataService.getSubcommitteeById(t.committeeId);
                return `
                <tr class="hover:bg-blue-50/40 transition">
                    <td class="px-3.5 py-3 text-center text-xs font-bold text-slate-400">${idx + 1}</td>
                    <td class="px-3.5 py-3">
                        <div class="flex flex-wrap items-center gap-1.5 mb-0.5">
                            ${UI.getPriorityBadge(t.priority)}
                            ${t.urgedCount > 0 ? `<span class="text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-200 px-1.5 py-0.5 rounded"><i class="fa-solid fa-bell mr-0.5"></i>Đã đôn đốc ${t.urgedCount} lần</span>` : ""}
                        </div>
                        <div class="font-semibold text-slate-800 text-sm leading-snug">${t.title}</div>
                        ${t.directives && t.directives.length > 0 ? `<div class="text-[11px] text-[#9B0E1D] mt-1 bg-red-50/70 px-2 py-1 rounded border-l-2 border-[#9B0E1D]"><i class="fa-solid fa-pen-nib mr-1"></i><strong>${t.directives[0].role}:</strong> ${t.directives[0].text}</div>` : ""}
                    </td>
                    <td class="px-3.5 py-3 text-center whitespace-nowrap">
                        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border" style="background:${comm?.bgSoft}; color:${comm?.color}; border-color:${comm?.color}33">
                            <i class="fa-solid ${comm?.icon}"></i> ${comm?.shortName || t.committeeId}
                        </span>
                    </td>
                    <td class="px-3.5 py-3 text-center whitespace-nowrap">
                        <div class="text-xs font-bold text-slate-700">${UI.formatDateVN(t.deadline)}</div>
                        <div class="mt-0.5">${UI.getRemainingBadge(st, daysLeft)}</div>
                    </td>
                    <td class="px-3.5 py-3 text-center whitespace-nowrap">
                        ${UI.getStatusBadge(st)}
                        <div class="w-20 mx-auto bg-slate-100 h-1.5 rounded-full mt-1.5 overflow-hidden">
                            <div class="h-full rounded-full ${st === 'Quá hạn' ? 'bg-rose-500' : st === 'Chờ duyệt' ? 'bg-violet-500' : 'bg-[#005BAA]'}" style="width:${t.progress || 0}%"></div>
                        </div>
                    </td>
                    <td class="px-3.5 py-3 text-center whitespace-nowrap">
                        <div class="inline-flex items-center gap-1">
                            ${st === "Chờ duyệt" ? `<button onclick="AdminApp.approveTask(${t.id})" title="Phê duyệt hoàn thành" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-2.5 py-1.5 rounded-lg font-bold shadow-sm transition"><i class="fa-solid fa-check-double mr-1"></i>Duyệt</button>` : ""}
                            <button onclick="AdminApp.openDirectiveModal(${t.id})" title="Bút phê chỉ đạo / Chi tiết" class="bg-blue-50 hover:bg-blue-100 text-[#005BAA] p-1.5 rounded-lg transition"><i class="fa-solid fa-pen-nib"></i></button>
                            ${st !== "Chờ duyệt" ? `<button onclick="AdminApp.urgeTask(${t.id})" title="Gửi đôn đốc ngay" class="bg-amber-50 hover:bg-amber-100 text-amber-700 p-1.5 rounded-lg transition"><i class="fa-solid fa-bell"></i></button>` : ""}
                        </div>
                    </td>
                </tr>`;
            }).join("");
        }

        const rankingBox = document.getElementById("dashboard-subcommittee-ranking");
        const stats = comms.map(c => {
            const ct = tasks.filter(t => t.committeeId === c.id);
            const done = ct.filter(t => DataService.getComputedStatus(t) === "Hoàn thành").length;
            const over = ct.filter(t => DataService.getComputedStatus(t) === "Quá hạn").length;
            const pct = ct.length > 0 ? Math.round((done / ct.length) * 100) : 0;
            return { ...c, total: ct.length, done, over, pct };
        }).sort((a, b) => b.pct - a.pct);

        rankingBox.innerHTML = stats.map(c => `
            <div class="p-3 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-slate-50/70 transition cursor-pointer" onclick="AdminApp.jumpToCommitteeFilter('${c.id}')">
                <div class="flex items-center justify-between gap-2 mb-1.5">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs shrink-0" style="background:${c.bgSoft}; color:${c.color}">
                            <i class="fa-solid ${c.icon}"></i>
                        </span>
                        <span class="text-xs font-bold text-slate-700 truncate">${c.name}</span>
                    </div>
                    <div class="text-xs font-extrabold whitespace-nowrap" style="color:${c.color}">${c.done}/${c.total} (${c.pct}%)</div>
                </div>
                <div class="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div class="h-full rounded-full transition-all duration-700" style="width:${c.pct}%; background:${c.color}"></div>
                </div>
                ${c.over > 0 ? `<div class="text-[11px] text-rose-600 font-semibold mt-1"><i class="fa-solid fa-circle-exclamation mr-1"></i>${c.over} nhiệm vụ quá hạn</div>` : `<div class="text-[11px] text-emerald-600 font-medium mt-1"><i class="fa-solid fa-check mr-1"></i>Đảm bảo tiến độ</div>`}
            </div>
        `).join("");
    },

    renderCharts(tasks, comms, counts) {
        if (typeof Chart === "undefined") return;

        const barCtx = document.getElementById("chart-subcommittees");
        if (barCtx) {
            const labels = comms.map(c => c.shortName);
            const doneData = comms.map(c => tasks.filter(t => t.committeeId === c.id && DataService.getComputedStatus(t) === "Hoàn thành").length);
            const activeData = comms.map(c => tasks.filter(t => t.committeeId === c.id && ["Đang thực hiện", "Chờ duyệt"].includes(DataService.getComputedStatus(t))).length);
            const overdueData = comms.map(c => tasks.filter(t => t.committeeId === c.id && DataService.getComputedStatus(t) === "Quá hạn").length);

            if (this.barChart) this.barChart.destroy();
            this.barChart = new Chart(barCtx, {
                type: "bar",
                data: {
                    labels,
                    datasets: [
                        { label: "Hoàn thành", data: doneData, backgroundColor: "#10B981", borderRadius: 6, barPercentage: 0.72 },
                        { label: "Đang làm / Chờ duyệt", data: activeData, backgroundColor: "#005BAA", borderRadius: 6, barPercentage: 0.72 },
                        { label: "Quá hạn", data: overdueData, backgroundColor: "#E11D48", borderRadius: 6, barPercentage: 0.72 }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: "bottom", labels: { boxWidth: 12, font: { family: "Inter", size: 11, weight: "600" } } }
                    },
                    scales: {
                        x: { stacked: true, grid: { display: false }, ticks: { font: { family: "Inter", size: 11 } } },
                        y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1, font: { family: "Inter", size: 11 } }, grid: { color: "#F1F5F9" } }
                    }
                }
            });
        }

        const doughCtx = document.getElementById("chart-status-pie");
        if (doughCtx) {
            if (this.doughnutChart) this.doughnutChart.destroy();
            this.doughnutChart = new Chart(doughCtx, {
                type: "doughnut",
                data: {
                    labels: ["Đã hoàn thành", "Chờ phê duyệt", "Đang thực hiện", "Quá hạn"],
                    datasets: [{
                        data: [counts.completed, counts.pendingApprove, counts.inProgress, counts.overdue],
                        backgroundColor: ["#10B981", "#7C3AED", "#F59E0B", "#E11D48"],
                        borderWidth: 2,
                        borderColor: "#FFFFFF",
                        hoverOffset: 8
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: "66%",
                    plugins: {
                        legend: { position: "bottom", labels: { boxWidth: 11, padding: 14, font: { family: "Inter", size: 11, weight: "600" } } }
                    }
                }
            });
        }
    },

    editNoticePrompt() {
        const current = DataService.getNotice();
        const updated = prompt("Cập nhật Lưu ý điều hành hiển thị trên Dashboard:", current);
        if (updated !== null && updated.trim() !== "") {
            DataService.saveNotice(updated.trim());
            DataService.addLog(this.currentUser.fullName, "Cập nhật Lưu ý điều hành", updated.trim().slice(0, 70));
            this.renderDashboard();
            UI.toast("Đã cập nhật thông báo Lưu ý điều hành.", "success");
        }
    },

    // =========================================================================
    // 2. LỊCH TUẦN TỔNG HỢP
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
        this.renderSchedule();
    },

    setScheduleFilter(cat) {
        this.scheduleFilter = cat;
        this.renderSchedule();
    },

    renderSchedule() {
        const days = this.getWeekRange(this.weekOffset);
        const rangeLabel = `Tuần từ ${days[0].display} đến ${days[6].display}/${days[6].iso.slice(0, 4)}`;
        document.getElementById("schedule-week-label").textContent = rangeLabel;
        const printSub = document.getElementById("print-week-subtitle");
        if (printSub) printSub.textContent = rangeLabel;

        const comms = DataService.getSubcommittees();
        const pills = [
            { id: "ALL", label: "Tất cả lịch chung" },
            { id: "LEADERSHIP", label: "Lịch Bí thư & Phó Bí thư" },
            { id: "btv", label: "Ban Thường vụ" },
            ...comms.map(c => ({ id: c.id, label: c.shortName }))
        ];
        const pillBox = document.getElementById("schedule-filter-pills");
        pillBox.innerHTML = pills.map(p => {
            const active = this.scheduleFilter === p.id;
            return `<button onclick="AdminApp.setScheduleFilter('${p.id}')" class="px-3 py-1.5 rounded-full text-xs font-bold transition border ${active ? 'bg-[#005BAA] text-white border-[#005BAA] shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-[#005BAA]'}">${p.label}</button>`;
        }).join("");

        const allSchedules = DataService.getSchedules();
        const weekIsos = new Set(days.map(d => d.iso));
        const filtered = allSchedules.filter(s => {
            if (!weekIsos.has(s.date)) return false;
            if (this.scheduleFilter === "ALL") return true;
            if (this.scheduleFilter === "LEADERSHIP") return s.category === "bithu" || s.category === "phobithu";
            return s.category === this.scheduleFilter;
        });

        const conflictIds = new Set();
        for (let i = 0; i < filtered.length; i++) {
            for (let j = i + 1; j < filtered.length; j++) {
                if (filtered[i].date === filtered[j].date && filtered[i].session === filtered[j].session) {
                    conflictIds.add(filtered[i].id);
                    conflictIds.add(filtered[j].id);
                }
            }
        }

        const todayISO = formatISO(new Date());
        const tbody = document.getElementById("schedule-table-body");
        const sessions = ["Sáng", "Chiều", "Tối"];

        tbody.innerHTML = days.map(day => {
            const isToday = day.iso === todayISO;
            const cells = sessions.map(sess => {
                const items = filtered.filter(s => s.date === day.iso && s.session === sess)
                    .sort((a, b) => (a.timeRange || "").localeCompare(b.timeRange || ""));
                if (items.length === 0) {
                    return `<td class="p-2.5 align-top border border-slate-200 bg-slate-50/30 text-center text-[11px] text-slate-300">—</td>`;
                }
                return `<td class="p-2.5 align-top border border-slate-200 space-y-2 min-w-[210px]">
                    ${items.map(item => {
                        const st = UI.getScheduleStyle(item.category);
                        const isConflict = conflictIds.has(item.id);
                        const borderInline = st.borderColor ? `border-left-color:${st.borderColor};` : "";
                        const badgeInline = st.badgeBg ? `background:${st.badgeBg};` : "";
                        return `
                        <div class="schedule-event-chip p-2.5 rounded-lg border border-slate-200/80 shadow-sm ${st.border} ${st.bg}" style="${borderInline}">
                            <div class="flex items-center justify-between gap-1 mb-1">
                                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${st.badge}" style="${badgeInline}">${st.label}</span>
                                <div class="flex items-center gap-1 no-print">
                                    ${isConflict ? `<span title="Có hơn 1 hoạt động cùng buổi" class="text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded"><i class="fa-solid fa-code-merge"></i> Trùng buổi</span>` : ""}
                                    <button onclick="AdminApp.deleteSchedule('${item.id}')" title="Xóa lịch" class="text-slate-400 hover:text-rose-600 text-xs px-1"><i class="fa-solid fa-trash-can"></i></button>
                                </div>
                            </div>
                            <div class="text-xs font-extrabold text-slate-800 leading-snug">${item.title}</div>
                            <div class="text-[11px] text-slate-600 mt-1 space-y-0.5">
                                <div><i class="fa-regular fa-clock text-[#005BAA] w-3.5"></i> <strong>${item.timeRange}</strong></div>
                                <div><i class="fa-solid fa-location-dot text-rose-600 w-3.5"></i> ${item.location}</div>
                                <div><i class="fa-solid fa-user-tie text-emerald-700 w-3.5"></i> ${item.leadPerson}</div>
                                ${item.note ? `<div class="text-[10px] text-slate-500 italic pt-0.5 border-t border-slate-200/60 mt-1">${item.note}</div>` : ""}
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
                    ${isToday ? `<span class="inline-block mt-1 text-[10px] bg-[#005BAA] text-white px-2 py-0.5 rounded-full">Hôm nay</span>` : ""}
                </td>
                ${cells}
            </tr>`;
        }).join("");
    },

    openScheduleModal(presetCategory = "") {
        document.getElementById("form-schedule").reset();
        document.getElementById("sch-date").value = formatISO(new Date());
        if (presetCategory) {
            document.getElementById("sch-category").value = presetCategory;
        } else if (this.currentUser.role === "bithu") {
            document.getElementById("sch-category").value = "bithu";
        } else if (this.currentUser.role === "phobithu") {
            document.getElementById("sch-category").value = "phobithu";
        }
        document.getElementById("modal-schedule").classList.remove("hidden");
    },

    closeScheduleModal() {
        document.getElementById("modal-schedule").classList.add("hidden");
    },

    handleSaveSchedule(e) {
        e.preventDefault();
        const schedules = DataService.getSchedules();
        const cat = document.getElementById("sch-category").value;
        const st = UI.getScheduleStyle(cat);

        const newItem = {
            id: "sch-" + Date.now(),
            title: document.getElementById("sch-title").value.trim(),
            date: document.getElementById("sch-date").value,
            session: document.getElementById("sch-session").value,
            timeRange: document.getElementById("sch-time").value.trim(),
            location: document.getElementById("sch-location").value.trim(),
            category: cat,
            ownerLabel: st.label,
            leadPerson: document.getElementById("sch-lead").value.trim(),
            participants: document.getElementById("sch-participants").value.trim(),
            note: document.getElementById("sch-note").value.trim(),
            createdBy: this.currentUser.username
        };

        schedules.push(newItem);
        DataService.saveSchedules(schedules);
        DataService.addLog(this.currentUser.fullName, "Thêm lịch tuần", `${newItem.title} (${UI.formatDateVN(newItem.date)})`);
        this.closeScheduleModal();
        this.renderSchedule();
        UI.toast("Đã cập nhật hoạt động vào Lịch tuần chung.", "success");
    },

    deleteSchedule(id) {
        if (!confirm("Đồng chí có chắc muốn xóa lịch công tác này?")) return;
        const schedules = DataService.getSchedules().filter(s => s.id !== id);
        DataService.saveSchedules(schedules);
        DataService.addLog(this.currentUser.fullName, "Xóa lịch tuần", `Xóa mục lịch mã ${id}`);
        this.renderSchedule();
        UI.toast("Đã xóa mục lịch công tác.", "info");
    },

    // =========================================================================
    // 3. CÁC BỘ PHẬN CÔNG VIỆC (ĐỒNG BỘ TÊN PHỤ TRÁCH THẬT TỪ TÀI KHOẢN)
    // =========================================================================
    jumpToCommitteeFilter(committeeId) {
        this.switchTab("committees");
        const sel = document.getElementById("filter-committee");
        if (sel) sel.value = committeeId;
        this.renderTasksTable();
    },

    renderCommitteesView() {
        const tasks = DataService.getTasks();
        const comms = DataService.getSubcommittees();
        const grid = document.getElementById("committees-cards-grid");

        grid.innerHTML = comms.map(c => {
            const ct = tasks.filter(t => t.committeeId === c.id);
            const done = ct.filter(t => DataService.getComputedStatus(t) === "Hoàn thành").length;
            const pending = ct.filter(t => DataService.getComputedStatus(t) === "Chờ duyệt").length;
            const overdue = ct.filter(t => DataService.getComputedStatus(t) === "Quá hạn").length;
            const pct = ct.length > 0 ? Math.round((done / ct.length) * 100) : 0;

            const leadUser = DataService.getCommitteeLead(c.id);
            const supporters = DataService.getCommitteeSupporters(c.id);
            const supportTitle = supporters.map(s => DataService.formatOfficerName(s)).join(", ");

            let leadHTML = "";
            if (leadUser) {
                leadHTML = `
                    <i class="fa-solid fa-user-tie mr-1 text-[#005BAA]"></i>
                    <span class="font-semibold text-slate-700">${DataService.formatOfficerName(leadUser)}</span>
                    ${supporters.length > 0 ? `<span title="Hỗ trợ: ${supportTitle}" class="inline-block ml-1 text-[10px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">+${supporters.length} hỗ trợ</span>` : ""}`;
            } else if (supporters.length > 0) {
                leadHTML = `
                    <i class="fa-solid fa-user-clock mr-1 text-amber-600"></i>
                    <span class="italic text-amber-700">Chưa có phụ trách chính</span>
                    <span title="Hỗ trợ: ${supportTitle}" class="inline-block ml-1 text-[10px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">${supporters.length} hỗ trợ</span>`;
            } else {
                leadHTML = `<i class="fa-solid fa-user-slash mr-1 text-slate-400"></i><span class="italic text-slate-400">Chưa phân công phụ trách</span>`;
            }

            return `
            <div class="subcommittee-card p-4 flex flex-col justify-between">
                <div>
                    <div class="flex items-start justify-between gap-2">
                        <div class="flex items-center gap-3 min-w-0">
                            <div class="w-11 h-11 rounded-xl flex items-center justify-center text-lg shadow-sm shrink-0" style="background:${c.bgSoft}; color:${c.color}">
                                <i class="fa-solid ${c.icon}"></i>
                            </div>
                            <div class="min-w-0">
                                <h4 class="font-extrabold text-slate-800 text-sm leading-tight">Bộ phận ${c.name}</h4>
                                <p class="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-y-0.5">${leadHTML}</p>
                            </div>
                        </div>
                        ${overdue > 0 ? `<span class="pulse-urgent bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">${overdue} quá hạn</span>` : ""}
                    </div>
                    <p class="text-xs text-slate-500 mt-2.5 line-clamp-2">${c.desc}</p>

                    <div class="mt-3">
                        <div class="flex justify-between text-xs mb-1">
                            <span class="font-semibold text-slate-600">Tiến độ hoàn thành</span>
                            <span class="font-extrabold" style="color:${c.color}">${pct}%</span>
                        </div>
                        <div class="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div class="h-full rounded-full transition-all duration-500" style="width:${pct}%; background:${c.color}"></div>
                        </div>
                        <div class="grid grid-cols-3 gap-1.5 mt-2.5 text-center text-[11px]">
                            <div class="bg-slate-50 rounded-lg py-1"><span class="font-bold text-slate-700">${ct.length}</span> <span class="text-slate-400">Tổng</span></div>
                            <div class="bg-emerald-50 rounded-lg py-1"><span class="font-bold text-emerald-700">${done}</span> <span class="text-emerald-600">Xong</span></div>
                            <div class="bg-violet-50 rounded-lg py-1"><span class="font-bold text-violet-700">${pending}</span> <span class="text-violet-600">Chờ duyệt</span></div>
                        </div>
                    </div>
                </div>

                <div class="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                    <button onclick="document.getElementById('filter-committee').value='${c.id}'; AdminApp.renderTasksTable();" class="flex-1 text-xs font-bold py-2 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition">
                        <i class="fa-solid fa-filter mr-1"></i>Lọc bảng dưới
                    </button>
                    <a href="modules/${c.file}" class="flex-1 text-center text-xs font-bold py-2 px-2.5 rounded-lg text-white transition shadow-sm" style="background:${c.color}">
                        Vào Bộ phận <i class="fa-solid fa-arrow-up-right-from-square ml-1"></i>
                    </a>
                </div>
            </div>`;
        }).join("");

        this.renderTasksTable();
    },

    renderTasksTable() {
        const commFilter = document.getElementById("filter-committee").value;
        const statusFilter = document.getElementById("filter-status").value;
        const priorityFilter = document.getElementById("filter-priority").value;
        const q = document.getElementById("filter-search").value.toLowerCase().trim();

        const tasks = DataService.getTasks().filter(t => {
            const st = DataService.getComputedStatus(t);
            const matchComm = commFilter === "ALL" || t.committeeId === commFilter;
            const matchSt = statusFilter === "ALL" || st === statusFilter;
            const matchPr = priorityFilter === "ALL" || t.priority === priorityFilter;
            const matchQ = !q || t.title.toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q);
            return matchComm && matchSt && matchPr && matchQ;
        });

        const tbody = document.getElementById("all-tasks-tbody");
        document.getElementById("all-tasks-counter").textContent = `Hiển thị ${tasks.length} nhiệm vụ`;

        if (tasks.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="py-10 text-center text-slate-400">Không tìm thấy nhiệm vụ nào phù hợp bộ lọc.</td></tr>`;
            return;
        }

        tbody.innerHTML = tasks.map((t, idx) => {
            const st = DataService.getComputedStatus(t);
            const daysLeft = DataService.getDaysRemaining(t.deadline);
            const comm = DataService.getSubcommitteeById(t.committeeId);

            return `
            <tr class="hover:bg-slate-50/90 transition">
                <td class="px-3.5 py-3 text-center text-xs font-bold text-slate-400">${idx + 1}</td>
                <td class="px-3.5 py-3 min-w-[260px]">
                    <div class="flex flex-wrap items-center gap-1.5 mb-1">
                        ${UI.getPriorityBadge(t.priority)}
                        <span class="text-[10px] text-slate-400">Giao bởi: ${t.assignedBy || "Văn phòng"}</span>
                    </div>
                    <div class="font-bold text-slate-800 text-sm">${t.title}</div>
                    ${t.description ? `<div class="text-xs text-slate-500 mt-0.5 line-clamp-1">${t.description}</div>` : ""}
                    ${t.evidenceNote ? `<div class="text-[11px] text-emerald-700 mt-1"><i class="fa-solid fa-paperclip mr-1"></i>Báo cáo Bộ phận: ${t.evidenceNote}</div>` : ""}
                </td>
                <td class="px-3.5 py-3 whitespace-nowrap">
                    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border" style="background:${comm?.bgSoft}; color:${comm?.color}; border-color:${comm?.color}33">
                        <i class="fa-solid ${comm?.icon}"></i> ${comm?.shortName || t.committeeId}
                    </span>
                </td>
                <td class="px-3.5 py-3 text-center whitespace-nowrap">
                    <div class="text-xs font-bold text-slate-700">${UI.formatDateVN(t.deadline)}</div>
                    <div class="mt-0.5">${UI.getRemainingBadge(st, daysLeft)}</div>
                </td>
                <td class="px-3.5 py-3 text-center">
                    <div class="text-xs font-extrabold text-[#005BAA]">${t.progress || 0}%</div>
                    <div class="w-16 mx-auto bg-slate-100 h-1.5 rounded-full mt-1 overflow-hidden">
                        <div class="h-full bg-[#005BAA] rounded-full" style="width:${t.progress || 0}%"></div>
                    </div>
                </td>
                <td class="px-3.5 py-3 text-center whitespace-nowrap">${UI.getStatusBadge(st)}</td>
                <td class="px-3.5 py-3 text-center whitespace-nowrap">
                    <div class="inline-flex items-center gap-1">
                        ${st === "Chờ duyệt" ? `<button onclick="AdminApp.approveTask(${t.id})" title="Phê duyệt hoàn thành" class="bg-emerald-600 hover:bg-emerald-700 text-white p-1.5 rounded-lg text-xs transition"><i class="fa-solid fa-check-double"></i></button>` : ""}
                        <button onclick="AdminApp.openDirectiveModal(${t.id})" title="Bút phê / Xem chi tiết" class="bg-blue-50 hover:bg-blue-100 text-[#005BAA] p-1.5 rounded-lg text-xs transition"><i class="fa-solid fa-pen-nib"></i></button>
                        <button onclick="AdminApp.urgeTask(${t.id})" title="Gửi đôn đốc" class="bg-amber-50 hover:bg-amber-100 text-amber-700 p-1.5 rounded-lg text-xs transition"><i class="fa-solid fa-bell"></i></button>
                        <button onclick="AdminApp.deleteTask(${t.id})" title="Xóa nhiệm vụ" class="bg-rose-50 hover:bg-rose-100 text-rose-600 p-1.5 rounded-lg text-xs transition"><i class="fa-solid fa-trash-can"></i></button>
                    </div>
                </td>
            </tr>`;
        }).join("");
    },

    openTaskModal(presetPriority = "Thường") {
        document.getElementById("form-task").reset();
        document.getElementById("task-deadline").value = getTodayOffset(3);
        document.getElementById("task-priority").value = presetPriority;
        document.getElementById("modal-task").classList.remove("hidden");
    },

    closeTaskModal() {
        document.getElementById("modal-task").classList.add("hidden");
    },

    handleSaveTask(e) {
        e.preventDefault();
        const tasks = DataService.getTasks();
        const commId = document.getElementById("task-committee").value;
        const title = document.getElementById("task-title").value.trim();
        const priority = document.getElementById("task-priority").value;

        const newTask = {
            id: Date.now(),
            title,
            description: document.getElementById("task-desc").value.trim(),
            committeeId: commId,
            deadline: document.getElementById("task-deadline").value,
            status: "Đang thực hiện",
            priority,
            progress: 0,
            assignedBy: this.currentUser.fullName,
            evidenceNote: "",
            evidenceLink: "",
            directives: [],
            urgedCount: 0
        };

        tasks.unshift(newTask);
        DataService.saveTasks(tasks);
        DataService.addNotification(commId, "directive", `Nhiệm vụ mới (${priority})`, `${this.currentUser.fullName} vừa giao: "${title}"`, this.currentUser.fullName);
        DataService.addLog(this.currentUser.fullName, "Giao nhiệm vụ mới", `[${priority}] ${title}`);

        this.closeTaskModal();
        this.refreshCurrentView();
        UI.toast("Đã giao nhiệm vụ mới cho Bộ phận thành công.", "success");
    },

    approveTask(taskId) {
        const tasks = DataService.getTasks();
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        task.status = "Hoàn thành";
        task.progress = 100;
        DataService.saveTasks(tasks);
        DataService.addNotification(task.committeeId, "approve", "Đã phê duyệt hoàn thành", `${this.currentUser.fullName} đã phê duyệt nhiệm vụ: "${task.title}"`, this.currentUser.fullName);
        DataService.addLog(this.currentUser.fullName, "Phê duyệt hoàn thành", task.title);
        this.refreshCurrentView();
        UI.toast(`Đã phê duyệt hoàn thành nhiệm vụ "${task.title}".`, "success");
    },

    rejectTask(taskId) {
        const reason = prompt("Nhập nội dung yêu cầu Bộ phận bổ sung/hoàn thiện:");
        if (!reason || !reason.trim()) return;
        const tasks = DataService.getTasks();
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        task.status = "Đang thực hiện";
        task.progress = Math.min(task.progress || 80, 85);
        task.directives = task.directives || [];
        const roleLabel = this.currentUser.role === "bithu" ? "Bí thư" : this.currentUser.role === "phobithu" ? "Phó Bí thư" : "Admin VP";
        task.directives.unshift({
            author: this.currentUser.fullName,
            role: roleLabel,
            text: `[Yêu cầu bổ sung] ${reason.trim()}`,
            time: "Vừa xong"
        });
        DataService.saveTasks(tasks);
        DataService.addNotification(task.committeeId, "urge", "Yêu cầu bổ sung hồ sơ", `${this.currentUser.fullName}: ${reason.trim()}`, this.currentUser.fullName);
        DataService.addLog(this.currentUser.fullName, "Trả lại yêu cầu bổ sung", `${task.title} - ${reason.trim()}`);
        this.closeDirectiveModal();
        this.refreshCurrentView();
        UI.toast("Đã chuyển lại nhiệm vụ kèm yêu cầu bổ sung cho Bộ phận.", "warning");
    },

    urgeTask(taskId) {
        const tasks = DataService.getTasks();
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        task.urgedCount = (task.urgedCount || 0) + 1;
        DataService.saveTasks(tasks);
        DataService.addNotification(task.committeeId, "urge", "Đôn đốc tiến độ nhiệm vụ", `${this.currentUser.fullName} đôn đốc đẩy nhanh tiến độ: "${task.title}"`, this.currentUser.fullName);
        DataService.addLog(this.currentUser.fullName, "Gửi đôn đốc", task.title);
        this.refreshCurrentView();
        UI.toast(`Đã gửi tín hiệu đôn đốc tới Bộ phận phụ trách!`, "warning");
    },

    deleteTask(taskId) {
        if (!confirm("Đồng chí xác nhận xóa nhiệm vụ này khỏi hệ thống?")) return;
        const tasks = DataService.getTasks().filter(t => t.id !== taskId);
        DataService.saveTasks(tasks);
        DataService.addLog(this.currentUser.fullName, "Xóa nhiệm vụ", `Mã nhiệm vụ #${taskId}`);
        this.refreshCurrentView();
        UI.toast("Đã xóa nhiệm vụ.", "info");
    },

    openDirectiveModal(taskId) {
        const task = DataService.getTasks().find(t => t.id === taskId);
        if (!task) return;
        this.activeTaskIdForDirective = taskId;
        const comm = DataService.getSubcommitteeById(task.committeeId);
        const st = DataService.getComputedStatus(task);

        document.getElementById("dir-task-title").textContent = task.title;
        document.getElementById("dir-task-meta").innerHTML = `
            <span><i class="fa-solid ${comm?.icon} mr-1"></i>Bộ phận ${comm?.name}</span> •
            <span>Hạn: <strong>${UI.formatDateVN(task.deadline)}</strong></span> •
            <span>Tiến độ: <strong>${task.progress || 0}%</strong></span>`;
        document.getElementById("dir-task-desc").textContent = task.description || "Không có mô tả chi tiết.";
        document.getElementById("dir-evidence-box").innerHTML = task.evidenceNote
            ? `<div class="text-xs text-slate-700">${task.evidenceNote}</div>${task.evidenceLink ? `<a href="${task.evidenceLink}" target="_blank" class="inline-flex items-center gap-1 text-xs font-bold text-[#005BAA] hover:underline mt-1"><i class="fa-solid fa-link"></i> Mở liên kết minh chứng</a>` : ""}`
            : `<span class="text-xs text-slate-400 italic">Bộ phận chưa cập nhật báo cáo tiến độ / minh chứng.</span>`;

        const actionBar = document.getElementById("dir-approve-actions");
        if (st === "Chờ duyệt") {
            actionBar.classList.remove("hidden");
            actionBar.innerHTML = `
                <button type="button" onclick="AdminApp.approveTask(${task.id}); AdminApp.closeDirectiveModal();" class="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 rounded-lg shadow transition"><i class="fa-solid fa-check-double mr-1.5"></i>Phê duyệt Hoàn thành</button>
                <button type="button" onclick="AdminApp.rejectTask(${task.id})" class="flex-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold py-2.5 rounded-lg transition"><i class="fa-solid fa-rotate-left mr-1.5"></i>Yêu cầu bổ sung</button>`;
        } else {
            actionBar.classList.add("hidden");
        }

        const listEl = document.getElementById("dir-history-list");
        const dirs = task.directives || [];
        listEl.innerHTML = dirs.length === 0
            ? `<div class="text-xs text-slate-400 italic py-2">Chưa có bút phê chỉ đạo nào cho nhiệm vụ này.</div>`
            : dirs.map(d => `
                <div class="p-2.5 rounded-lg bg-red-50/70 border border-red-100 text-xs">
                    <div class="flex justify-between font-bold text-[#9B0E1D]">
                        <span><i class="fa-solid fa-pen-nib mr-1"></i>${d.author} (${d.role})</span>
                        <span class="text-[10px] text-slate-400 font-normal">${d.time}</span>
                    </div>
                    <div class="text-slate-700 mt-1">${d.text}</div>
                </div>`).join("");

        document.getElementById("dir-input-text").value = "";
        document.getElementById("modal-directive").classList.remove("hidden");
    },

    closeDirectiveModal() {
        document.getElementById("modal-directive").classList.add("hidden");
        this.activeTaskIdForDirective = null;
    },

    handleSaveDirective(e) {
        e.preventDefault();
        const text = document.getElementById("dir-input-text").value.trim();
        if (!text || !this.activeTaskIdForDirective) return;

        const tasks = DataService.getTasks();
        const task = tasks.find(t => t.id === this.activeTaskIdForDirective);
        if (!task) return;

        const roleLabel = this.currentUser.role === "bithu" ? "Bí thư" : this.currentUser.role === "phobithu" ? "Phó Bí thư" : "Admin VP";
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} hôm nay`;

        task.directives = task.directives || [];
        task.directives.unshift({
            author: this.currentUser.fullName,
            role: roleLabel,
            text,
            time: timeStr
        });

        DataService.saveTasks(tasks);
        DataService.addNotification(task.committeeId, "directive", `Bút phê chỉ đạo từ ${roleLabel}`, `"${task.title}": ${text}`, this.currentUser.fullName);
        DataService.addLog(this.currentUser.fullName, "Bút phê chỉ đạo", `${task.title} →${text}`);

        this.openDirectiveModal(task.id);
        this.refreshCurrentView();
        UI.toast("Đã lưu bút phê chỉ đạo và thông báo tới Bộ phận.", "success");
    },

    // =========================================================================
    // 4. PHÂN QUYỀN ĐA BỘ PHẬN & QUẢN LÝ TÀI KHOẢN
    // =========================================================================
    switchAccountSubTab(sub) {
        this.accountSubTab = sub;
        this.renderAccountsView();
    },

    setAccountStatusFilter(st) {
        this.accountStatusFilter = st;
        this.renderAccountsView();
    },

    renderAccountsView() {
        const users = DataService.getUsers();
        const comms = DataService.getSubcommittees();

        document.getElementById("count-units-tab").textContent = comms.length;
        document.getElementById("count-accounts-tab").textContent = users.length;

        const btnUnits = document.getElementById("subtab-btn-units");
        const btnAccs = document.getElementById("subtab-btn-accounts");
        if (this.accountSubTab === "units") {
            btnUnits.className = "p-4 rounded-2xl border-2 text-left transition cursor-pointer bg-gradient-to-r from-[#0A3370] to-[#005BAA] text-white border-[#005BAA] shadow-md";
            btnAccs.className = "p-4 rounded-2xl border-2 text-left transition cursor-pointer bg-white text-slate-700 border-slate-200 hover:border-blue-300";
            document.getElementById("panel-units-list").classList.remove("hidden");
            document.getElementById("panel-accounts-list").classList.add("hidden");
            this.renderUnitsTable(comms, users);
        } else {
            btnAccs.className = "p-4 rounded-2xl border-2 text-left transition cursor-pointer bg-gradient-to-r from-[#0A3370] to-[#005BAA] text-white border-[#005BAA] shadow-md";
            btnUnits.className = "p-4 rounded-2xl border-2 text-left transition cursor-pointer bg-white text-slate-700 border-slate-200 hover:border-blue-300";
            document.getElementById("panel-accounts-list").classList.remove("hidden");
            document.getElementById("panel-units-list").classList.add("hidden");
            this.renderAccountsTable(users);
        }

        const logs = DataService.getLogs();
        document.getElementById("audit-log-list").innerHTML = logs.length === 0
            ? `<div class="text-xs text-slate-400 italic py-4 text-center">Chưa có nhật ký tác nghiệp nào.</div>`
            : logs.slice(0, 12).map(l => `
            <div class="flex items-start gap-3 py-2.5 border-b border-slate-100 last:border-0 text-xs">
                <span class="w-2 h-2 rounded-full bg-[#005BAA] mt-1.5 shrink-0"></span>
                <div class="flex-1 min-w-0">
                    <div class="flex flex-wrap justify-between gap-1">
                        <span class="font-bold text-slate-800">${l.user} <span class="text-[#005BAA] font-semibold">• ${l.action}</span></span>
                        <span class="text-[11px] text-slate-400">${l.time}</span>
                    </div>
                    <div class="text-slate-500 mt-0.5">${l.detail}</div>
                </div>
            </div>`).join("");
    },

    renderUnitsTable(comms, users) {
        const tbody = document.getElementById("units-tbody");
        tbody.innerHTML = comms.map((c, i) => {
            const linked = users.filter(u => DataService.isUserInCommittee(u, c.id));
            const leadUser = DataService.getCommitteeLead(c.id);
            const supporters = DataService.getCommitteeSupporters(c.id);

            const leadHtml = leadUser
                ? `<div class="text-xs font-bold text-slate-800"><i class="fa-solid fa-crown text-amber-500 mr-1"></i>${DataService.formatOfficerName(leadUser)} <span class="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full ml-1">Phụ trách chính</span></div>`
                : `<div class="text-xs italic text-slate-400">Chưa phân công phụ trách chính</div>`;

            const supportHtml = supporters.length > 0
                ? `<div class="text-[11px] text-slate-500 mt-1">Hỗ trợ: ${supporters.map(s => DataService.formatOfficerName(s)).join(", ")}</div>`
                : "";

            return `
            <tr class="hover:bg-slate-50 transition">
                <td class="px-4 py-3 text-center text-xs font-bold text-slate-400">${i + 1}</td>
                <td class="px-4 py-3">
                    <div class="flex items-center gap-2.5">
                        <span class="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style="background:${c.bgSoft}; color:${c.color}"><i class="fa-solid ${c.icon}"></i></span>
                        <div>
                            <div class="font-bold text-slate-800 text-sm">Bộ phận ${c.name}</div>
                            <div class="text-[11px] text-slate-400">File giao diện: modules/${c.file}</div>
                        </div>
                    </div>
                </td>
                <td class="px-4 py-3">
                    ${leadHtml}
                    ${supportHtml}
                </td>
                <td class="px-4 py-3 text-center">
                    <span class="bg-blue-50 text-[#005BAA] text-xs font-bold px-2.5 py-1 rounded-full">${linked.length} tài khoản</span>
                </td>
                <td class="px-4 py-3 text-center">
                    <a href="modules/${c.file}" class="text-xs font-bold text-[#005BAA] hover:underline">Mở giao diện ↗</a>
                </td>
            </tr>`;
        }).join("");
    },

    renderAccountsTable(users) {
        const q = (document.getElementById("account-search")?.value || "").toLowerCase().trim();
        const activeCnt = users.filter(u => u.status === "active").length;
        const lockedCnt = users.filter(u => u.status === "locked").length;

        document.getElementById("acc-pill-all").textContent = users.length;
        document.getElementById("acc-pill-active").textContent = activeCnt;
        document.getElementById("acc-pill-locked").textContent = lockedCnt;

        const filtered = users.filter(u => {
            const matchSt = this.accountStatusFilter === "ALL" || u.status === this.accountStatusFilter;
            const matchQ = !q || u.fullName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q) || (u.rankTitle || "").toLowerCase().includes(q);
            return matchSt && matchQ;
        });

        const tbody = document.getElementById("accounts-tbody");
        tbody.innerHTML = filtered.map(u => {
            const isSelf = u.id === this.currentUser.id;
            let scopeHtml = `<div class="text-xs text-slate-600 font-medium">Toàn hệ thống (Điều hành)</div>`;

            if (u.role === "module") {
                const assigns = DataService.getUserAssignments(u);
                if (assigns.length === 0) {
                    scopeHtml = `<div class="text-xs italic text-rose-600">Chưa gắn Bộ phận chuyên môn</div>`;
                } else {
                    scopeHtml = `<div class="flex flex-wrap gap-1.5 mt-1">` + assigns.map(a => {
                        const comm = DataService.getSubcommitteeById(a.committeeId);
                        if (!comm) return "";
                        const isLead = a.level === "lead";
                        const permCount = a.permissions.filter(p => p !== "view").length;
                        return `
                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${isLead ? 'bg-amber-50 text-amber-900 border-amber-300' : 'bg-slate-50 text-slate-700 border-slate-200'}">
                            <i class="fa-solid ${isLead ? 'fa-crown text-amber-500' : 'fa-user-gear text-slate-400'} text-[10px]"></i>
                            <span>${comm.shortName}</span>
                            <span class="text-[10px] opacity-75">(${isLead ? 'Chính' : `Hỗ trợ • ${permCount} quyền`})</span>
                        </span>`;
                    }).join("") + `</div>`;
                }
            }

            return `
            <tr class="${isSelf ? 'bg-blue-50/40' : 'hover:bg-slate-50'} transition">
                <td class="px-4 py-3">
                    <div class="flex items-center gap-2">
                        <span class="font-bold text-slate-800 text-sm">${u.fullName}</span>
                        ${isSelf ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#005BAA]/10 text-[#005BAA] border border-[#005BAA]/20"><span class="w-1.5 h-1.5 rounded-full bg-[#005BAA] animate-pulse"></span>Bạn</span>` : ""}
                    </div>
                    <div class="text-[11px] text-slate-500">Tài khoản: <code class="bg-slate-100 px-1.5 py-0.5 rounded font-bold text-[#005BAA]">${u.username}</code> • Mật khẩu: <code class="bg-slate-100 px-1.5 py-0.5 rounded tracking-widest">••••••••</code></div>
                </td>
                <td class="px-4 py-3">
                    <div class="mb-1">${AuthGuard.getRoleBadgeHTML(u.role)}</div>
                    ${scopeHtml}
                </td>
                <td class="px-4 py-3 text-center whitespace-nowrap">
                    ${u.status === "active"
                        ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 whitespace-nowrap"><span class="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0"></span>Đang hoạt động</span>`
                        : `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 whitespace-nowrap"><i class="fa-solid fa-lock text-[10px] shrink-0"></i>Đã khóa</span>`}
                </td>
                <td class="px-4 py-3 text-center whitespace-nowrap">
                    <button onclick="AdminApp.openEditAccountModal('${u.id}')" title="Sửa thông tin & phân quyền" class="text-xs bg-blue-50 hover:bg-blue-100 text-[#005BAA] px-2.5 py-1.5 rounded-lg font-semibold transition mr-1">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                    <button onclick="AdminApp.resetPassword('${u.id}')" title="Đặt lại mật khẩu" class="text-xs bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-[#005BAA] px-2.5 py-1.5 rounded-lg font-semibold transition mr-1">
                        <i class="fa-solid fa-key"></i>
                    </button>
                    ${!isSelf ? `
                    <button onclick="AdminApp.toggleLockAccount('${u.id}')" title="${u.status === 'active' ? 'Khóa tài khoản' : 'Mở khóa'}" class="text-xs ${u.status === 'active' ? 'bg-amber-50 hover:bg-amber-100 text-amber-700' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'} px-2.5 py-1.5 rounded-lg font-semibold transition mr-1">
                        <i class="fa-solid ${u.status === 'active' ? 'fa-lock' : 'fa-lock-open'}"></i>
                    </button>
                    <button onclick="AdminApp.deleteAccount('${u.id}')" title="Xóa tài khoản" class="text-xs bg-rose-50 hover:bg-rose-100 text-rose-600 px-2.5 py-1.5 rounded-lg font-semibold transition">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>` : `
                    <button disabled title="Không thể tự khóa tài khoản đang đăng nhập" class="text-xs bg-slate-100 text-slate-300 px-2.5 py-1.5 rounded-lg cursor-not-allowed mr-1">
                        <i class="fa-solid fa-lock"></i>
                    </button>
                    <button disabled title="Không thể tự xóa tài khoản đang đăng nhập" class="text-xs bg-slate-100 text-slate-300 px-2.5 py-1.5 rounded-lg cursor-not-allowed">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>`}
                </td>
            </tr>`;
        }).join("");
    },

    renderAssignmentsEditor(existingAssignments = [], editingUserId = null) {
        const container = document.getElementById("acc-assignments-list");
        if (!container) return;

        const comms = DataService.getSubcommittees();
        const permsDef = DataService.getModulePermissionsDef();
        const assignMap = new Map(existingAssignments.map(a => [a.committeeId, a]));

        container.innerHTML = comms.map(c => {
            const current = assignMap.get(c.id);
            const checked = !!current;
            const level = current ? current.level : "support";
            const perms = current ? current.permissions : DEFAULT_SUPPORT_PERMISSION_KEYS;

            const currentLead = DataService.getCommitteeLead(c.id, editingUserId);
            const leadHint = currentLead
                ? `<span class="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">Phụ trách chính hiện tại: <strong>${DataService.formatOfficerName(currentLead)}</strong></span>`
                : `<span class="text-[10px] text-slate-400 italic">Chưa có phụ trách chính</span>`;

            return `
            <div class="rounded-xl border ${checked ? 'border-[#005BAA] bg-blue-50/30' : 'border-slate-200 bg-slate-50/40'} p-3 transition" id="assign-row-${c.id}">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <label class="inline-flex items-center gap-2.5 cursor-pointer select-none">
                        <input type="checkbox" class="acc-comm-check w-4 h-4 accent-[#005BAA]" data-comm="${c.id}" ${checked ? "checked" : ""} onchange="AdminApp.toggleAssignmentRow('${c.id}')">
                        <span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs shrink-0" style="background:${c.bgSoft}; color:${c.color}">
                            <i class="fa-solid ${c.icon}"></i>
                        </span>
                        <span class="text-xs font-extrabold text-slate-800">Bộ phận ${c.name}</span>
                    </label>
                    <div class="flex flex-wrap items-center gap-2">
                        ${leadHint}
                        <select id="assign-level-${c.id}" onchange="AdminApp.toggleAssignmentRow('${c.id}')" class="${checked ? '' : 'hidden'} border border-slate-300 bg-white rounded-lg px-2 py-1 text-[11px] font-bold text-slate-700">
                            <option value="lead" ${level === "lead" ? "selected" : ""}>Phụ trách chính (Toàn quyền)</option>
                            <option value="support" ${level === "support" ? "selected" : ""}>Hỗ trợ (Giới hạn quyền)</option>
                        </select>
                    </div>
                </div>

                <div id="assign-perms-${c.id}" class="${checked && level === 'support' ? '' : 'hidden'} mt-2.5 pt-2.5 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    ${permsDef.map(p => `
                        <label class="inline-flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer select-none">
                            <input type="checkbox" class="acc-perm-check w-3.5 h-3.5 accent-[#005BAA]" data-comm="${c.id}" value="${p.key}" ${perms.includes(p.key) ? "checked" : ""}>
                            <span>${p.label}</span>
                        </label>
                    `).join("")}
                </div>
            </div>`;
        }).join("");
    },

    toggleAssignmentRow(commId) {
        const cb = document.querySelector(`.acc-comm-check[data-comm="${commId}"]`);
        const row = document.getElementById(`assign-row-${commId}`);
        const levelSel = document.getElementById(`assign-level-${commId}`);
        const permsBox = document.getElementById(`assign-perms-${commId}`);
        if (!cb || !row || !levelSel || !permsBox) return;

        const isChecked = cb.checked;
        row.classList.toggle("border-[#005BAA]", isChecked);
        row.classList.toggle("bg-blue-50/30", isChecked);
        row.classList.toggle("border-slate-200", !isChecked);
        row.classList.toggle("bg-slate-50/40", !isChecked);

        levelSel.classList.toggle("hidden", !isChecked);
        permsBox.classList.toggle("hidden", !(isChecked && levelSel.value === "support"));
    },

    collectAssignmentsFromModal() {
        const result = [];
        document.querySelectorAll(".acc-comm-check:checked").forEach(cb => {
            const commId = cb.dataset.comm;
            const levelSel = document.getElementById(`assign-level-${commId}`);
            const level = levelSel ? levelSel.value : "support";

            if (level === "lead") {
                result.push({
                    committeeId: commId,
                    level: "lead",
                    permissions: [...ALL_MODULE_PERMISSION_KEYS]
                });
            } else {
                const selectedPerms = ["view"];
                document.querySelectorAll(`.acc-perm-check[data-comm="${commId}"]:checked`).forEach(p => {
                    selectedPerms.push(p.value);
                });
                result.push({
                    committeeId: commId,
                    level: "support",
                    permissions: selectedPerms
                });
            }
        });
        return result;
    },

    openAccountModal() {
        document.getElementById("form-account").reset();
        document.getElementById("acc-edit-id").value = "";
        document.getElementById("modal-account-title").innerHTML = `<i class="fa-solid fa-user-plus mr-2 text-amber-300"></i>Cấp tài khoản & Phân quyền mới`;
        document.getElementById("btn-save-account").textContent = "Tạo tài khoản";

        const userInp = document.getElementById("acc-username");
        userInp.readOnly = false;
        userInp.classList.remove("bg-slate-100", "text-slate-500", "cursor-not-allowed");

        const passInp = document.getElementById("acc-password");
        passInp.required = true;
        passInp.value = "Hvan@123";
        passInp.placeholder = "Nhập mật khẩu khởi tạo...";
        document.getElementById("acc-password-label").innerHTML = `Mật khẩu khởi tạo <span class="text-rose-500">*</span>`;

        document.getElementById("acc-role").disabled = false;
        this.renderAssignmentsEditor([], null);
        this.handleRoleSelectChange();
        document.getElementById("modal-account").classList.remove("hidden");
    },

    closeAccountModal() {
        document.getElementById("modal-account").classList.add("hidden");
    },

    openEditAccountModal(id) {
        const u = DataService.getUsers().find(x => x.id === id);
        if (!u) return;

        document.getElementById("form-account").reset();
        document.getElementById("acc-edit-id").value = u.id;
        document.getElementById("modal-account-title").innerHTML = `<i class="fa-solid fa-user-pen mr-2 text-amber-300"></i>Chỉnh sửa thông tin & phân quyền`;
        document.getElementById("btn-save-account").textContent = "Lưu cập nhật";

        // Khóa tên đăng nhập khi sửa để luôn khớp 1-1 với Supabase Auth
        const userInp = document.getElementById("acc-username");
        userInp.value = u.username;
        userInp.readOnly = true;
        userInp.classList.add("bg-slate-100", "text-slate-500", "cursor-not-allowed");

        const passInp = document.getElementById("acc-password");
        passInp.required = false;
        passInp.value = "";
        passInp.placeholder = "Để trống nếu giữ nguyên mật khẩu (tối thiểu 6 ký tự)";
        document.getElementById("acc-password-label").textContent = "Mật khẩu mới (tùy chọn)";

        document.getElementById("acc-fullname").value = u.fullName || "";
        document.getElementById("acc-ranktitle").value = u.rankTitle || "";
        document.getElementById("acc-email").value = u.email || "";

        const roleSel = document.getElementById("acc-role");
        roleSel.value = u.role;
        roleSel.disabled = (u.id === this.currentUser.id);

        this.renderAssignmentsEditor(DataService.getUserAssignments(u), u.id);
        this.handleRoleSelectChange();
        document.getElementById("modal-account").classList.remove("hidden");
    },

    handleRoleSelectChange() {
        const role = document.getElementById("acc-role").value;
        const commWrap = document.getElementById("acc-committee-wrap");
        if (role === "module") {
            commWrap.classList.remove("hidden");
        } else {
            commWrap.classList.add("hidden");
        }
    },

    async handleSaveAccount(e) {
        e.preventDefault();
        const users = DataService.getUsers();
        const editId = document.getElementById("acc-edit-id").value.trim();
        const username = document.getElementById("acc-username").value.trim().toLowerCase().split("@")[0];
        const role = document.getElementById("acc-role").value;
        const fullName = document.getElementById("acc-fullname").value.trim();
        const rankTitle = document.getElementById("acc-ranktitle").value.trim();
        const email = document.getElementById("acc-email").value.trim();
        const passwordVal = document.getElementById("acc-password").value.trim();
        const saveBtn = document.getElementById("btn-save-account");

        if (!username || /\s/.test(username)) {
            UI.toast("Tên đăng nhập không được để trống và không chứa dấu cách!", "error");
            return;
        }
        if ((!editId || passwordVal) && passwordVal.length < 6) {
            UI.toast("Mật khẩu phải có tối thiểu 6 ký tự theo chuẩn bảo mật Supabase Auth!", "error");
            return;
        }

        let assignments = [];
        let primaryCommitteeId = null;

        if (role === "module") {
            assignments = this.collectAssignmentsFromModal();
            if (assignments.length === 0) {
                UI.toast("Vui lòng chọn ít nhất 01 Bộ phận chuyên môn cho tài khoản này!", "error");
                return;
            }

            // Kiểm tra ràng buộc: Mỗi bộ phận chỉ có tối đa 01 Phụ trách chính
            const conflicts = [];
            assignments.filter(a => a.level === "lead").forEach(a => {
                const existingLead = DataService.getCommitteeLead(a.committeeId, editId || null, true);
                if (existingLead) {
                    const comm = DataService.getSubcommitteeById(a.committeeId);
                    conflicts.push({ comm, existingLead });
                }
            });

            if (conflicts.length > 0) {
                const msg = conflicts
                    .map(c => `- Bộ phận ${c.comm.name}: đang do ${DataService.formatOfficerName(c.existingLead)} phụ trách chính`)
                    .join("\n");
                const ok = confirm(
                    `Phát hiện trùng Phụ trách chính:\n${msg}\n\nĐồng chí có muốn chuyển quyền Phụ trách chính sang "${fullName}" và tự động chuyển đồng chí cũ sang vai trò Hỗ trợ không?`
                );
                if (!ok) return;

                conflicts.forEach(({ comm, existingLead }) => {
                    const target = users.find(u => u.id === existingLead.id);
                    if (!target) return;
                    const updatedAssigns = DataService.getUserAssignments(target).map(a =>
                        a.committeeId === comm.id
                            ? { committeeId: a.committeeId, level: "support", permissions: [...DEFAULT_SUPPORT_PERMISSION_KEYS] }
                            : a
                    );
                    target.assignments = updatedAssigns;
                    const firstLead = updatedAssigns.find(a => a.level === "lead") || updatedAssigns[0];
                    target.committeeId = firstLead ? firstLead.committeeId : null;
                });
            }

            const primary = assignments.find(a => a.level === "lead") || assignments[0];
            primaryCommitteeId = primary ? primary.committeeId : null;
        }

        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = "Đang đồng bộ...";
        }

        try {
            // Chế độ cập nhật tài khoản đã cấp
            if (editId) {
                const idx = users.findIndex(u => u.id === editId);
                if (idx === -1) return;

                if (passwordVal) {
                    await DataService.manageAuthAccount({
                        action: "update_password",
                        username: users[idx].username,
                        password: passwordVal
                    });
                }

                users[idx].fullName = fullName;
                users[idx].rankTitle = rankTitle;
                users[idx].email = email;
                delete users[idx].password; // Không lưu mật khẩu chữ rõ vào kv_store

                if (users[idx].id !== this.currentUser.id) {
                    users[idx].role = role;
                    users[idx].committeeId = primaryCommitteeId;
                    users[idx].assignments = role === "module" ? assignments : [];
                }

                DataService.saveUsers(users);

                if (users[idx].id === this.currentUser.id) {
                    this.currentUser = users[idx];
                    AuthGuard.setSession(users[idx]);
                    this.renderLogosAndUser();
                }

                DataService.addLog(this.currentUser.fullName, "Cập nhật tài khoản", `${users[idx].fullName} (${users[idx].username} - ${users[idx].role})`);
                this.closeAccountModal();
                this.renderAccountsView();
                UI.toast(`Đã cập nhật tài khoản "${users[idx].username}" thành công!`, "success");
                return;
            }

            // Chế độ cấp tài khoản mới -> tự động tạo trên Supabase Auth & user_profiles
            if (users.some(u => u.username.toLowerCase() === username)) {
                UI.toast("Tên đăng nhập đã tồn tại trong hệ thống!", "error");
                return;
            }

            const authRes = await DataService.manageAuthAccount({
                action: "create",
                username,
                password: passwordVal,
                fullName,
                rankTitle,
                role,
                committeeId: primaryCommitteeId,
                assignments: role === "module" ? assignments : []
            });

            const newUser = {
                id: authRes.id || ("u-" + Date.now()),
                username,
                fullName,
                rankTitle,
                role,
                committeeId: primaryCommitteeId,
                assignments: role === "module" ? assignments : [],
                status: "active",
                email,
                createdAt: formatISO(new Date())
            };

            users.push(newUser);
            DataService.saveUsers(users);
            DataService.addLog(this.currentUser.fullName, "Cấp tài khoản mới", `${newUser.fullName} (${newUser.username} - ${role})`);
            this.closeAccountModal();
            this.renderAccountsView();
            UI.toast(`Đã cấp tài khoản "${newUser.username}" và đồng bộ bảo mật Auth thành công!`, "success");
        } catch (err) {
            UI.toast(err.message || "Lỗi đồng bộ tài khoản lên máy chủ Auth.", "error");
        } finally {
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = editId ? "Lưu cập nhật" : "Tạo tài khoản";
            }
        }
    },

    async toggleLockAccount(id) {
        const users = DataService.getUsers();
        const u = users.find(x => x.id === id);
        if (!u) return;
        const nextStatus = u.status === "active" ? "locked" : "active";

        try {
            await DataService.manageAuthAccount({
                action: "set_status",
                username: u.username,
                status: nextStatus
            });
            u.status = nextStatus;
            DataService.saveUsers(users);
            DataService.addLog(this.currentUser.fullName, nextStatus === "locked" ? "Khóa tài khoản" : "Mở khóa tài khoản", u.username);
            this.renderAccountsView();
            UI.toast(`Đã ${nextStatus === "locked" ? "khóa" : "mở khóa"} tài khoản ${u.username}.`, "warning");
        } catch (err) {
            UI.toast(err.message || "Không thể thay đổi trạng thái tài khoản trên Auth.", "error");
        }
    },

    async resetPassword(id) {
        const users = DataService.getUsers();
        const u = users.find(x => x.id === id);
        if (!u) return;
        const np = prompt(`Nhập mật khẩu mới cho tài khoản "${u.username}" (tối thiểu 6 ký tự):`, "Hvan@123");
        if (!np || !np.trim()) return;
        if (np.trim().length < 6) {
            UI.toast("Mật khẩu mới phải có tối thiểu 6 ký tự!", "error");
            return;
        }

        try {
            await DataService.manageAuthAccount({
                action: "update_password",
                username: u.username,
                password: np.trim()
            });
            delete u.password;
            DataService.saveUsers(users);
            DataService.addLog(this.currentUser.fullName, "Đặt lại mật khẩu", `Tài khoản ${u.username}`);
            this.renderAccountsView();
            UI.toast(`Đã đổi mật khẩu bảo mật cho tài khoản ${u.username}.`, "success");
        } catch (err) {
            UI.toast(err.message || "Không thể đặt lại mật khẩu trên Auth.", "error");
        }
    },

    async deleteAccount(id) {
        const users = DataService.getUsers();
        const target = users.find(u => u.id === id);
        if (!target) return;
        if (!confirm(`Đồng chí có chắc chắn muốn xóa vĩnh viễn tài khoản "${target.username}"?`)) return;

        try {
            await DataService.manageAuthAccount({
                action: "delete",
                username: target.username
            });
        } catch (err) {
            // Nếu tài khoản cũ chưa từng tồn tại trên Auth thì vẫn cho xóa sạch khỏi kv_store
            if (!String(err.message || "").includes("Không tìm thấy")) {
                UI.toast(err.message || "Không thể xóa tài khoản trên Auth.", "error");
                return;
            }
        }

        const remaining = users.filter(u => u.id !== id);
        DataService.saveUsers(remaining);
        DataService.addLog(this.currentUser.fullName, "Xóa tài khoản", `${target.fullName} (${target.username})`);
        this.renderAccountsView();
        UI.toast(`Đã xóa vĩnh viễn tài khoản "${target.username}".`, "info");
    },

    async handleUpdateProfile(e) {
        e.preventDefault();
        const users = DataService.getUsers();
        const idx = users.findIndex(u => u.id === this.currentUser.id);
        if (idx === -1) return;

        const newPass = document.getElementById("profile-newpass").value.trim();
        if (newPass && newPass.length < 6) {
            UI.toast("Mật khẩu mới phải có tối thiểu 6 ký tự!", "error");
            return;
        }

        try {
            if (newPass) {
                await DataService.manageAuthAccount({
                    action: "update_password",
                    username: users[idx].username,
                    password: newPass
                });
            }

            users[idx].fullName = document.getElementById("profile-fullname").value.trim();
            users[idx].rankTitle = document.getElementById("profile-ranktitle").value.trim();
            users[idx].email = document.getElementById("profile-email").value.trim();
            delete users[idx].password;

            DataService.saveUsers(users);
            this.currentUser = users[idx];
            document.getElementById("profile-newpass").value = "";
            this.renderLogosAndUser();
            this.renderAccountsView();
            UI.toast("Đã lưu cập nhật thông tin tài khoản cá nhân.", "success");
        } catch (err) {
            UI.toast(err.message || "Không thể cập nhật mật khẩu lên Auth.", "error");
        }
    },

    handleImportCSV(event) {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (e) => {
            const lines = e.target.result.split(/\r?\n/).filter(l => l.trim());
            const users = DataService.getUsers();
            let added = 0;
            let failed = 0;

            for (const line of lines.slice(1)) {
                const cols = line.split(",").map(c => c.trim());
                if (cols.length >= 4) {
                    const [rawUser, rawPass, fullName, role, committeeId] = cols;
                    const username = String(rawUser || "").trim().toLowerCase().split("@")[0];
                    const password = (rawPass && rawPass.length >= 6) ? rawPass : "Hvan@123";
                    if (username && !users.some(u => u.username.toLowerCase() === username)) {
                        const finalRole = role || "module";
                        const assigns = (finalRole === "module" && committeeId)
                            ? [{ committeeId, level: "support", permissions: [...DEFAULT_SUPPORT_PERMISSION_KEYS] }]
                            : [];
                        try {
                            const authRes = await DataService.manageAuthAccount({
                                action: "create",
                                username,
                                password,
                                fullName,
                                rankTitle: "Cán bộ Bộ phận",
                                role: finalRole,
                                committeeId: committeeId || null,
                                assignments: assigns
                            });
                            users.push({
                                id: authRes.id || ("u-" + Date.now() + "-" + added),
                                username,
                                fullName,
                                rankTitle: "Cán bộ Bộ phận",
                                role: finalRole,
                                committeeId: committeeId || null,
                                assignments: assigns,
                                status: "active",
                                email: `${username}@hvannd.edu.vn`,
                                createdAt: formatISO(new Date())
                            });
                            added++;
                        } catch (err) {
                            console.error(`Lỗi import tài khoản ${username}:`, err);
                            failed++;
                        }
                    }
                }
            }
            DataService.saveUsers(users);
            this.renderAccountsView();
            UI.toast(
                failed > 0
                    ? `Đã nhập ${added} tài khoản, bỏ qua ${failed} tài khoản lỗi (xem F12).`
                    : `Đã nhập và đồng bộ Auth thành công ${added} tài khoản từ tệp CSV.`,
                failed > 0 ? "warning" : "success"
            );
        };
        reader.readAsText(file, "UTF-8");
        event.target.value = "";
    },

    exportBackupJSON() {
        const data = DataService.exportAllJSON();
        const blob = new Blob([data], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `SaoLuu_DieuHanh_Doan_HVANND_${formatISO(new Date())}.json`;
        a.click();
        URL.revokeObjectURL(url);
        UI.toast("Đã tải xuống tệp sao lưu toàn bộ dữ liệu hệ thống.", "success");
    },

    // =========================================================================
    // THÔNG BÁO & TIỆN ÍCH CHUNG
    // =========================================================================
    renderNotificationBadge() {
        const notifs = DataService.getNotifications().filter(n => n.targetCommitteeId === "admin" && !n.read);
        const dot = document.getElementById("header-notif-dot");
        if (dot) dot.classList.toggle("hidden", notifs.length === 0);
    },

    toggleNotificationsPanel() {
        const panel = document.getElementById("notif-dropdown");
        if (!panel) return;
        panel.classList.toggle("hidden");
        if (!panel.classList.contains("hidden")) {
            const list = DataService.getNotifications().filter(n => n.targetCommitteeId === "admin");
            const body = document.getElementById("notif-list-body");
            body.innerHTML = list.length === 0
                ? `<div class="p-6 text-center text-xs text-slate-400">Chưa có thông báo mới từ các Bộ phận.</div>`
                : list.slice(0, 10).map(n => `
                    <div class="p-3 border-b border-slate-100 last:border-0 hover:bg-slate-50">
                        <div class="flex justify-between text-xs font-bold text-slate-800">
                            <span>${n.title}</span>
                            <span class="text-[10px] text-slate-400 font-normal">${n.time}</span>
                        </div>
                        <div class="text-xs text-slate-600 mt-0.5">${n.message}</div>
                    </div>`).join("");
            DataService.markNotificationsRead("admin");
            this.renderNotificationBadge();
        }
    },

    refreshCurrentView() {
        if (this.currentTab === "dashboard") this.renderDashboard();
        if (this.currentTab === "committees") this.renderCommitteesView();
        if (this.currentTab === "schedule") this.renderSchedule();
        if (this.currentTab === "accounts") this.renderAccountsView();
    }
};