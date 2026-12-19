/* ==========================================================================
   BỘ PHẬN CUỘC THI - GIAO DIỆN NGHIỆP VỤ CHẶNG 1 (TÔNG ĐỎ CỜ #C8102E)
   - Mục 1: Kế hoạch & Cuộc thi (Kéo KH Tham mưu, Gửi xin số, BGK, Cơ cấu giải)
   - Mục 2: Thu bài & Mã số riêng (Nhập lẻ/Excel/Word, Cấp mã tự động, Mẫu 01 & 02)
   - Mục 3: Thùng rác an toàn
   File: assets/js/cuoc-thi-app.js
   ========================================================================== */

const CuocThiApp = {
    contests: [],
    deletedContests: [],
    entries: [],
    deletedEntries: [],
    orgUnits: [],

    activeContestId: null,
    activeTab: "contests", // contests | entries | trash

    // Lọc & sắp xếp Tab 1 (Cuộc thi)
    cYearFilter: "all",
    cFormatFilter: "all",
    cStatusFilter: "all",
    cSearch: "",
    cSortCol: "created_at",
    cSortDir: "desc",

    // Lọc, sắp xếp, phân trang & chọn nhiều Tab 2 (Thu bài)
    eTypeFilter: "all",
    eBlockFilter: "all",
    eScreenFilter: "all",
    eSearch: "",
    eSortCol: "entry_code",
    eSortDir: "asc",
    ePage: 1,
    ePageSize: 20,
    selectedEntryIds: new Set(),
    _lastPageEntryIds: [],
    _lastFilteredEntryIds: [],

    // Tạm cho hộp thoại nhập File & Ban Giám khảo / Cơ cấu giải
    _importPreview: [],
    _draftJudges: [],
    _draftAwards: [],
    _mounted: false,

    esc(s) {
        return String(s ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    toast(msg, type = "info") {
        if (typeof UI !== "undefined" && typeof UI.toast === "function") UI.toast(msg, type);
        else alert(msg);
    },

    fmtDate(iso) {
        if (!iso) return "—";
        if (typeof UI !== "undefined" && typeof UI.formatDateVN === "function") return UI.formatDateVN(iso);
        const p = String(iso).slice(0, 10).split("-");
        return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
    },

    actor() {
        return ModuleApp?.currentUser?.fullName || "Cán bộ Cuộc thi";
    },

    canLeadAction() {
        const u = ModuleApp?.currentUser;
        if (!u) return false;
        if (u.role === "admin") return true;
        if (typeof DataService?.getCommitteePermission === "function") {
            return DataService.getCommitteePermission(u, "cuoc-thi") === "lead";
        }
        return true;
    },

    getActiveContest() {
        return this.contests.find(c => c.id === this.activeContestId) || this.contests[0] || null;
    },

    // =========================================================================
    // 1. KHỞI TẠO & GẮN VÀO #view-specialty
    // =========================================================================
    async mount() {
        const host = document.getElementById("view-specialty");
        if (!host) return;
        this._mounted = true;
        this.renderShell(host);
        this.ensureModals();
        await this.reloadAll();
    },

    async reloadAll() {
        try {
            const [allContests, delEntries, orgs] = await Promise.all([
                CuocThiService.listContests(true),
                CuocThiService.listAllDeletedEntries(),
                CuocThiService.fetchOrgUnits()
            ]);
            this.contests = allContests.filter(c => !c.deleted_at);
            this.deletedContests = allContests.filter(c => !!c.deleted_at);
            this.deletedEntries = delEntries || [];
            this.orgUnits = orgs || [];

            if (!this.activeContestId || !this.contests.some(c => c.id === this.activeContestId)) {
                this.activeContestId = this.contests[0]?.id || null;
            }
            await this.loadActiveContestEntries();
            this.renderWorkspace();
        } catch (err) {
            console.error("CuocThiApp reloadAll error:", err);
            this.toast(err.message || "Lỗi tải dữ liệu Cuộc thi.", "error");
            const body = document.getElementById("ct-tab-body");
            if (body) {
                body.innerHTML = `<div class="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                    <i class="fa-solid fa-triangle-exclamation mr-1.5"></i>${this.esc(err.message)}
                </div>`;
            }
        }
    },

    async loadActiveContestEntries() {
        if (!this.activeContestId) {
            this.entries = [];
            return;
        }
        this.entries = await CuocThiService.listEntries(this.activeContestId, false);
        this.selectedEntryIds.clear();
        this.ePage = 1;
    },

    async selectContest(contestId, switchToEntries = false) {
        this.activeContestId = contestId;
        if (switchToEntries) this.activeTab = "entries";
        await this.loadActiveContestEntries();
        this.renderWorkspace();
    },

    switchTab(tab) {
        this.activeTab = tab;
        this.renderWorkspace();
    },

    renderShell(host) {
        host.innerHTML = `
        <div id="ct-workspace" class="space-y-4">
                        <!-- Banner Đỏ cờ -->
            <div class="rounded-2xl bg-gradient-to-r from-[#C8102E] via-[#A50D25] to-[#7F0A1D] text-white px-5 py-4 shadow-md">
                <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-rose-100/90">
                            <i class="fa-solid fa-trophy text-amber-300"></i>
                            <span>Nghiệp vụ chuyên môn • Bộ phận Cuộc thi</span>
                        </div>
                        <h2 class="text-base sm:text-lg font-extrabold tracking-tight uppercase mt-0.5 leading-snug">Quản lý và Điều hành Nghiệp vụ Cuộc thi</h2>
                        <p class="text-xs text-rose-100/90 mt-0.5 leading-relaxed">Triển khai kế hoạch, tiếp nhận & mã hóa bài dự thi, chấm điểm xét giải và lập hồ sơ dự thi cấp trên.</p>
                    </div>
                    <div class="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0">
                        <button onclick="CuocThiApp.openContestModal()" class="whitespace-nowrap px-3.5 py-2 rounded-xl bg-white text-[#A50D25] hover:bg-rose-50 text-xs font-extrabold shadow-sm transition">
                            <i class="fa-solid fa-plus mr-1.5"></i>Tạo cuộc thi mới
                        </button>
                        <button onclick="CuocThiApp.openPullPlanModal()" class="whitespace-nowrap px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold transition">
                            <i class="fa-solid fa-file-arrow-down mr-1.5"></i>Lấy KH Tham mưu
                        </button>
                        <button onclick="CuocThiApp.openSendDraftModal()" class="whitespace-nowrap px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-red-950 text-xs font-extrabold shadow-sm transition">
                            <i class="fa-solid fa-paper-plane mr-1.5"></i>Gửi KH xin số
                        </button>
                        <button onclick="CuocThiApp.reloadAll()" title="Làm mới dữ liệu" class="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-bold transition shrink-0">
                            <i class="fa-solid fa-rotate"></i>
                        </button>
                    </div>
                </div>
            </div>

            <!-- Thanh chọn Cuộc thi đang làm việc -->
            <div id="ct-selector-bar"></div>

            <!-- 4 Thẻ KPI -->
            <div id="ct-kpi-row" class="grid grid-cols-2 lg:grid-cols-4 gap-3"></div>

            <!-- Khung Tabs + Nội dung -->
            <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div id="ct-tab-bar" class="flex flex-nowrap overflow-x-auto items-center gap-1 px-3 pt-2 border-b border-slate-200 bg-slate-50/70"></div>
                <div id="ct-tab-body" class="p-4"></div>
            </div>
        </div>`;
    },

    renderWorkspace() {
        this.renderSelectorBar();
        this.renderKPIs();
        this.renderTabBar();
        const body = document.getElementById("ct-tab-body");
        if (!body) return;
        if (this.activeTab === "contests") this.renderContestsTab(body);
        else if (this.activeTab === "entries") this.renderEntriesTab(body);
        else this.renderTrashTab(body);
    },

    renderSelectorBar() {
        const el = document.getElementById("ct-selector-bar");
        if (!el) return;
        const c = this.getActiveContest();
        if (!this.contests.length) {
            el.innerHTML = `
            <div class="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                <span><i class="fa-solid fa-circle-info text-amber-600 mr-1.5"></i>Chưa có cuộc thi nào. Bấm <strong>Tạo cuộc thi mới</strong> hoặc <strong>Lấy KH từ Tham mưu</strong> để bắt đầu.</span>
            </div>`;
            return;
        }
        const sampleCode = CuocThiService.buildEntryCode(c, "tap-the", 1);
        el.innerHTML = `
        <div class="bg-white border border-slate-200 rounded-2xl p-3 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div class="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                <span class="text-[11px] font-extrabold uppercase text-slate-500 whitespace-nowrap"><i class="fa-solid fa-folder-open text-[#C8102E] mr-1"></i>Cuộc thi đang chọn:</span>
                <select onchange="CuocThiApp.selectContest(this.value)" class="flex-1 min-w-[240px] max-w-xl border border-rose-300 bg-rose-50/40 rounded-xl px-3 py-1.5 text-xs font-extrabold text-slate-800">
                    ${this.contests.map(x => `<option value="${x.id}" ${x.id === c.id ? "selected" : ""}>[${this.esc(x.contest_code || "CHƯA MÃ")}] ${this.esc(x.name)} (${this.esc(x.status)})</option>`).join("")}
                </select>
                <span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-[11px] font-bold">Mã mẫu: ${this.esc(sampleCode)}</span>
                ${c.plan_no_academy ? `<span class="px-2.5 py-1 rounded-lg bg-blue-50 text-[#005BAA] text-[11px] font-bold">KH: ${this.esc(c.plan_no_academy)}</span>` : ""}
                ${c.submit_deadline ? `<span class="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 text-[11px] font-bold">Hạn nộp: ${this.fmtDate(c.submit_deadline)}</span>` : ""}
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
                ${c.tm_doc_id && !c.plan_no_academy ? `
                    <button onclick="CuocThiApp.handleSyncPlanNo('${c.id}')" class="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold">
                        <i class="fa-solid fa-arrows-rotate mr-1"></i>Lấy số KH đã cấp
                    </button>` : ""}
                <button onclick="CuocThiApp.openScheduleModal('${c.id}')" class="px-2.5 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-[11px] font-bold">
                    <i class="fa-regular fa-calendar-plus text-[#C8102E] mr-1"></i>Đưa lên Lịch tuần
                </button>
                <button onclick="CuocThiApp.openProposalModal('${c.id}')" class="px-2.5 py-1.5 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] text-white text-[11px] font-extrabold">
                    <i class="fa-solid fa-file-word mr-1"></i>Xuất Báo cáo đánh giá 
                </button>
            </div>
        </div>`;
    },

    renderKPIs() {
        const el = document.getElementById("ct-kpi-row");
        if (!el) return;
        const c = this.getActiveContest();
        const totalEntries = this.entries.length;
        const teamCount = this.entries.filter(e => e.entry_type === "tap-the").length;
        const indivCount = this.entries.filter(e => e.entry_type === "ca-nhan").length;
        const qualifiedCount = this.entries.filter(e => e.screening_status === "Đạt vòng chấm").length;
        const cbgvCount = this.entries.filter(e => e.author_block === "can-bo-gv" || e.author_block === "lien-quan").length;
        const codedCount = this.entries.filter(e => !!String(e.entry_code || "").trim()).length;
        const missingCode = totalEntries - codedCount;

        el.innerHTML = `
        <div class="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs">
            <div class="text-[11px] font-bold text-slate-500 uppercase">Tổng số Cuộc thi</div>
            <div class="text-2xl font-black text-[#C8102E] mt-1">${this.contests.length}</div>
            <div class="text-[11px] text-slate-500 mt-0.5 truncate">${c ? `Đang chọn: ${this.esc(c.contest_code || c.short_name || c.name)}` : "Chưa chọn cuộc thi"}</div>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs">
            <div class="text-[11px] font-bold text-slate-500 uppercase">Bài dự thi đã nhập</div>
            <div class="text-2xl font-black text-slate-800 mt-1">${totalEntries}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">${teamCount} tập thể/nhóm • ${indivCount} cá nhân</div>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs">
            <div class="text-[11px] font-bold text-slate-500 uppercase">Đạt sơ loại vào chấm</div>
            <div class="text-2xl font-black text-emerald-700 mt-1">${qualifiedCount}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">${cbgvCount} bài có CB/GV tham gia</div>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs">
            <div class="text-[11px] font-bold text-slate-500 uppercase">Đã cấp Mã số riêng</div>
            <div class="text-2xl font-black ${missingCode > 0 ? "text-amber-600" : "text-[#005BAA]"} mt-1">${codedCount} / ${totalEntries}</div>
            <div class="text-[11px] ${missingCode > 0 ? "text-amber-700 font-bold" : "text-slate-500"} mt-0.5">${missingCode > 0 ? `Còn ${missingCode} bài chưa có mã` : "Đã đánh mã đầy đủ"}</div>
        </div>`;
    },

    renderTabBar() {
        const bar = document.getElementById("ct-tab-bar");
        if (!bar) return;
        const trashCount = this.deletedContests.length + this.deletedEntries.length;
        const tabs = [
            { id: "contests", icon: "fa-flag", label: "1. Kế hoạch & Cuộc thi", count: this.contests.length },
            { id: "entries", icon: "fa-inbox", label: "2. Thu bài & Mã số", count: this.entries.length },
            { id: "trash", icon: "fa-trash-can", label: "3. Thùng rác an toàn", count: trashCount }
        ];
        bar.innerHTML = tabs.map(t => {
            const active = this.activeTab === t.id;
            return `
            <button type="button" onclick="CuocThiApp.switchTab('${t.id}')"
                class="whitespace-nowrap shrink-0 px-3.5 py-2.5 text-xs font-extrabold border-b-2 transition flex items-center gap-1.5 ${active ? "border-[#C8102E] text-[#C8102E] bg-rose-50/50" : "border-transparent text-slate-600 hover:text-[#C8102E] hover:bg-slate-100/70"}">
                <i class="fa-solid ${t.icon}"></i>
                <span>${t.label}</span>
                <span class="px-1.5 py-0.5 rounded-full text-[10px] ${active ? "bg-rose-100 text-[#C8102E]" : "bg-slate-200/80 text-slate-600"}">${t.count}</span>
            </button>`;
        }).join("");
    },

    // =========================================================================
    // 2. TAB 1: KẾ HOẠCH & DANH MỤC CUỘC THI
    // =========================================================================
    renderContestsTab(container) {
        const years = [...new Set(this.contests.map(c => c.school_year).filter(Boolean))].sort().reverse();
        const q = this.cSearch.trim().toLowerCase();

        const filtered = this.contests.filter(c => {
            if (this.cYearFilter !== "all" && c.school_year !== this.cYearFilter) return false;
            if (this.cFormatFilter !== "all" && c.contest_format !== this.cFormatFilter) return false;
            if (this.cStatusFilter !== "all" && c.status !== this.cStatusFilter) return false;
            if (q && !`${c.contest_code} ${c.name} ${c.plan_no_academy} ${c.plan_no_ministry}`.toLowerCase().includes(q)) return false;
            return true;
        });

        const statusBadge = (st) => {
            const m = {
                "Dự thảo kế hoạch": "bg-slate-100 text-slate-700",
                "Chờ cấp số": "bg-amber-100 text-amber-800",
                "Đang triển khai": "bg-blue-100 text-[#005BAA]",
                "Đang sơ loại": "bg-purple-100 text-purple-800",
                "Đang chấm điểm": "bg-rose-100 text-[#C8102E]",
                "Đã hoàn thành": "bg-emerald-100 text-emerald-800"
            };
            return `<span class="inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-extrabold ${m[st] || "bg-slate-100 text-slate-700"}">${this.esc(st)}</span>`;
        };

        const activeC = this.getActiveContest();
        const judges = Array.isArray(activeC?.judges) ? activeC.judges : [];
        const awards = Array.isArray(activeC?.award_structure) ? activeC.award_structure : [];

        container.innerHTML = `
        <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                    <select onchange="CuocThiApp.cYearFilter=this.value; CuocThiApp.renderWorkspace()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.cYearFilter === "all" ? "selected" : ""}>Tất cả năm học</option>
                        ${years.map(y => `<option value="${this.esc(y)}" ${this.cYearFilter === y ? "selected" : ""}>Năm học ${this.esc(y)}</option>`).join("")}
                    </select>
                    <select onchange="CuocThiApp.cFormatFilter=this.value; CuocThiApp.renderWorkspace()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.cFormatFilter === "all" ? "selected" : ""}>Tất cả hình thức</option>
                        ${CuocThiService.CONTEST_FORMATS.map(f => `<option value="${this.esc(f)}" ${this.cFormatFilter === f ? "selected" : ""}>${this.esc(f)}</option>`).join("")}
                    </select>
                    <select onchange="CuocThiApp.cStatusFilter=this.value; CuocThiApp.renderWorkspace()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.cStatusFilter === "all" ? "selected" : ""}>Tất cả trạng thái</option>
                        ${CuocThiService.CONTEST_STATUSES.map(s => `<option value="${this.esc(s)}" ${this.cStatusFilter === s ? "selected" : ""}>${this.esc(s)}</option>`).join("")}
                    </select>
                    <input id="ct-c-search" type="text" value="${this.esc(this.cSearch)}" oninput="CuocThiApp.cSearch=this.value; CuocThiApp.renderWorkspace(); const el=document.getElementById('ct-c-search'); if(el){el.focus(); el.setSelectionRange(el.value.length, el.value.length);}" placeholder="Tìm tên cuộc thi, mã, số KH..." class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs w-56">
                </div>
                <button onclick="CuocThiApp.openContestModal()" class="px-3.5 py-1.5 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] text-white text-xs font-extrabold shadow-xs">
                    <i class="fa-solid fa-plus mr-1"></i>Thêm cuộc thi
                </button>
            </div>

            <div class="overflow-x-auto border border-slate-200 rounded-xl">
                <table class="w-full text-left border-collapse">
                    <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                        <tr>
                            <th class="py-2.5 px-3">Ký hiệu mã</th>
                            <th class="py-2.5 px-3">Tên Cuộc thi & Hình thức</th>
                            <th class="py-2.5 px-3">Số Kế hoạch</th>
                            <th class="py-2.5 px-3">Mốc thời gian</th>
                            <th class="py-2.5 px-3">Trạng thái</th>
                            <th class="py-2.5 px-3 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filtered.length === 0 ? `<tr><td colspan="6" class="py-10 text-center text-xs text-slate-400 italic">Chưa có cuộc thi nào khớp bộ lọc.</td></tr>` : filtered.map(c => {
                            const isSel = c.id === activeC?.id;
                            const sample = CuocThiService.buildEntryCode(c, "tap-the", 1);
                            return `
                            <tr class="border-b border-slate-100 ${isSel ? "bg-rose-50/50" : "hover:bg-slate-50"}">
                                <td class="py-2.5 px-3 align-top whitespace-nowrap">
                                    <div class="font-mono text-xs font-black text-[#C8102E]">${this.esc(c.contest_code || "—")}</div>
                                    <div class="text-[10px] text-slate-500 font-mono">VD: ${this.esc(sample)}</div>
                                </td>
                                <td class="py-2.5 px-3 align-top">
                                    <div class="font-extrabold text-xs text-slate-800 cursor-pointer hover:text-[#C8102E]" onclick="CuocThiApp.selectContest('${c.id}', true)">${this.esc(c.name)}</div>
                                    <div class="flex flex-wrap items-center gap-1.5 mt-1 text-[10.5px] text-slate-500">
                                        <span class="px-1.5 py-0.5 rounded bg-slate-100 font-semibold">${this.esc(c.contest_format)}</span>
                                        <span>• ${this.esc(c.level_scope)}</span>
                                        <span>• ${this.esc(c.school_year)}</span>
                                        ${c.ministry_quota > 0 ? `<span class="text-blue-700 font-bold">• Gửi Bộ: ${c.ministry_quota} bài</span>` : ""}
                                    </div>
                                    ${c.rule_file_url ? `<a href="${this.esc(c.rule_file_url)}" target="_blank" class="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-[#005BAA] hover:underline"><i class="fa-solid fa-paperclip"></i>${this.esc(c.rule_file_name || "Xem Thể lệ / Kế hoạch")}</a>` : ""}
                                </td>
                                <td class="py-2.5 px-3 align-top text-[11px] whitespace-nowrap">
                                    <div><span class="text-slate-400">Học viện:</span> <strong class="text-slate-700">${this.esc(c.plan_no_academy || "Chưa cấp số")}</strong></div>
                                    ${c.plan_no_ministry ? `<div class="mt-0.5"><span class="text-slate-400">Cấp Bộ:</span> <span class="text-slate-600">${this.esc(c.plan_no_ministry)}</span></div>` : ""}
                                    ${c.tm_doc_id && !c.plan_no_academy ? `<button onclick="CuocThiApp.handleSyncPlanNo('${c.id}')" class="mt-1 text-[10.5px] font-bold text-blue-600 hover:underline"><i class="fa-solid fa-arrows-rotate mr-0.5"></i>Kiểm tra số Tham mưu</button>` : ""}
                                </td>
                                <td class="py-2.5 px-3 align-top text-[11px] text-slate-600 whitespace-nowrap">
                                    <div>Hạn nộp: <strong>${this.fmtDate(c.submit_deadline)}</strong></div>
                                    <div>Họp chấm: <span>${this.fmtDate(c.judging_date)}</span></div>
                                </td>
                                <td class="py-2.5 px-3 align-top whitespace-nowrap">${statusBadge(c.status)}</td>
                                <td class="py-2.5 px-3 align-top text-right whitespace-nowrap">
                                    <button onclick="CuocThiApp.selectContest('${c.id}', true)" title="Mở danh sách thu bài" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#C8102E] text-[11px] font-extrabold mr-1">
                                        <i class="fa-solid fa-inbox mr-1"></i>Thu bài
                                    </button>
                                    <button onclick="CuocThiApp.openContestModal('${c.id}')" title="Sửa cuộc thi, BGK & Cơ cấu giải" class="p-1.5 rounded-lg text-[#005BAA] hover:bg-blue-50"><i class="fa-solid fa-pen-to-square"></i></button>
                                    <button onclick="CuocThiApp.openProposalModal('${c.id}')" title="Xuất Báo cáo đề xuất đánh giá (Mẫu 02)" class="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"><i class="fa-solid fa-file-word"></i></button>
                                    <button onclick="CuocThiApp.handleSoftDeleteContest('${c.id}')" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                                </td>
                            </tr>`;
                        }).join("")}
                    </tbody>
                </table>
            </div>

            ${activeC ? `
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
                <div class="rounded-2xl border border-slate-200 p-3.5 bg-slate-50/50">
                    <div class="flex items-center justify-between mb-2">
                        <h4 class="text-xs font-extrabold text-slate-800 uppercase"><i class="fa-solid fa-users-gear text-[#C8102E] mr-1.5"></i>Ban Giám khảo dự kiến (${judges.length})</h4>
                        <button onclick="CuocThiApp.openContestModal('${activeC.id}')" class="text-[11px] font-bold text-[#005BAA] hover:underline">Cập nhật BGK</button>
                    </div>
                    ${judges.length === 0 ? `<div class="text-xs text-slate-400 italic">Chưa nhập thành phần Ban Giám khảo (sẽ tự điền vào Báo cáo đề xuất đánh giá).</div>` : `
                    <ol class="list-decimal list-inside space-y-1 text-xs text-slate-700">
                        ${judges.map(j => `<li><strong>${this.esc(j.full_name)}</strong>${j.title_unit ? `, ${this.esc(j.title_unit)}` : ""}${j.role ? ` — <span class="text-[#C8102E] font-bold">${this.esc(j.role)}</span>` : ""}</li>`).join("")}
                    </ol>`}
                </div>
                <div class="rounded-2xl border border-slate-200 p-3.5 bg-slate-50/50">
                    <div class="flex items-center justify-between mb-2">
                        <h4 class="text-xs font-extrabold text-slate-800 uppercase"><i class="fa-solid fa-award text-amber-600 mr-1.5"></i>Cơ cấu giải thưởng & Phương án chấm</h4>
                        <button onclick="CuocThiApp.openContestModal('${activeC.id}')" class="text-[11px] font-bold text-[#005BAA] hover:underline">Chỉnh sửa</button>
                    </div>
                    <div class="text-xs text-slate-600 mb-2">${this.esc(activeC.score_breakdown_note || "")}</div>
                    ${awards.length === 0 ? `<div class="text-xs text-slate-400 italic">Chưa cấu hình cơ cấu giải (VD: 10 Giải A, 20 Giải B, 30 Giải C).</div>` : `
                    <div class="flex flex-wrap gap-1.5">
                        ${awards.map(a => `<span class="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-xs font-bold text-slate-700">${this.esc(a.label || a.tier)}: <strong class="text-[#C8102E]">${a.total_count || ((a.team_count || 0) + (a.indiv_count || 0))}</strong> ${(a.team_count || a.indiv_count) ? `(${a.team_count || 0} TT, ${a.indiv_count || 0} CN)` : ""}</span>`).join("")}
                    </div>`}
                </div>
            </div>` : ""}
        </div>`;
    },

    // =========================================================================
    // 3. TAB 2: THU BÀI & ĐÁNH MÃ SỐ RIÊNG (LỌC, SẮP XẾP, PHÂN TRANG, CHỌN NHIỀU)
    // =========================================================================
    toggleEntrySort(col) {
        if (this.eSortCol === col) this.eSortDir = this.eSortDir === "asc" ? "desc" : "asc";
        else { this.eSortCol = col; this.eSortDir = "asc"; }
        this.renderWorkspace();
    },

    _sortIcon(col) {
        if (this.eSortCol !== col) return `<i class="fa-solid fa-sort text-slate-300 ml-1"></i>`;
        return this.eSortDir === "asc"
            ? `<i class="fa-solid fa-sort-up text-[#C8102E] ml-1"></i>`
            : `<i class="fa-solid fa-sort-down text-[#C8102E] ml-1"></i>`;
    },

    togglePageEntrySelect(checked) {
        this._lastPageEntryIds.forEach(id => checked ? this.selectedEntryIds.add(id) : this.selectedEntryIds.delete(id));
        this.renderWorkspace();
    },

    toggleRowEntrySelect(id, checked) {
        if (checked) this.selectedEntryIds.add(id);
        else this.selectedEntryIds.delete(id);
        this.renderWorkspace();
    },

    renderEntriesTab(container) {
        const c = this.getActiveContest();
        if (!c) {
            container.innerHTML = `<div class="py-10 text-center text-xs text-slate-500">Vui lòng tạo ít nhất 01 cuộc thi ở mục <strong>1. Kế hoạch & Cuộc thi</strong> trước khi tiếp nhận bài dự thi.</div>`;
            return;
        }

        const q = this.eSearch.trim().toLowerCase();
        const filtered = this.entries.filter(e => {
            if (this.eTypeFilter !== "all" && e.entry_type !== this.eTypeFilter) return false;
            if (this.eBlockFilter !== "all" && e.author_block !== this.eBlockFilter) return false;
            if (this.eScreenFilter !== "all" && e.screening_status !== this.eScreenFilter) return false;
            if (q) {
                const hay = `${e.entry_code} ${e.group_name} ${e.authors_text} ${e.units_text} ${e.primary_unit} ${e.components_text} ${e.work_title} ${e.note}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const dir = this.eSortDir === "asc" ? 1 : -1;
        filtered.sort((a, b) => {
            if (this.eSortCol === "entry_code") {
                if (a.entry_type !== b.entry_type && c.code_split_type !== false) {
                    return (a.entry_type === "tap-the" ? -1 : 1) * dir;
                }
                const na = a.seq_no || CuocThiService.extractSeqFromCode(a.entry_code);
                const nb = b.seq_no || CuocThiService.extractSeqFromCode(b.entry_code);
                if (na !== nb) return (na - nb) * dir;
                return String(a.entry_code || "").localeCompare(String(b.entry_code || ""), "vi") * dir;
            }
            const va = String(a[this.eSortCol] || "");
            const vb = String(b[this.eSortCol] || "");
            return va.localeCompare(vb, "vi") * dir;
        });

        const totalPages = Math.max(1, Math.ceil(filtered.length / this.ePageSize));
        if (this.ePage > totalPages) this.ePage = totalPages;
        const start = (this.ePage - 1) * this.ePageSize;
        const pageItems = filtered.slice(start, start + this.ePageSize);

        this._lastPageEntryIds = pageItems.map(x => x.id);
        this._lastFilteredEntryIds = filtered.map(x => x.id);
        const allPageChecked = pageItems.length > 0 && pageItems.every(x => this.selectedEntryIds.has(x.id));
        const selCount = this.selectedEntryIds.size;
        const missingCodes = this.entries.filter(e => !String(e.entry_code || "").trim()).length;

        const blockLabel = {
            "hoc-vien": `<span class="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold">Học viên</span>`,
            "can-bo-gv": `<span class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">CB / GV</span>`,
            "lien-quan": `<span class="px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 text-[10px] font-bold">Liên quân CBGV+HV</span>`
        };

        const screenColor = {
            "Đạt vòng chấm": "bg-emerald-50 text-emerald-800 border-emerald-200",
            "Mới tiếp nhận": "bg-slate-100 text-slate-700 border-slate-200",
            "Không đạt sơ loại": "bg-rose-50 text-rose-700 border-rose-200",
            "Trùng lặp / Hình thức": "bg-amber-50 text-amber-800 border-amber-200"
        };

                const rowsHtml = pageItems.length === 0
            ? `<tr><td colspan="8" class="py-10 text-center text-xs text-slate-400 italic">Chưa có bài dự thi nào khớp bộ lọc hiện tại.</td></tr>`
            : pageItems.map(e => {
                const authorCount = this.countEntryAuthors(e);
                const isMultiAuthor = authorCount >= 2;
                let typeBadge;
                if (e.entry_type === "tap-the") {
                    typeBadge = isMultiAuthor
                        ? `<span title="Nhóm có ${authorCount} tác giả — không thể đổi sang Cá nhân" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-50 text-[#C8102E] border border-rose-200 text-[10px] font-extrabold"><i class="fa-solid fa-users text-[9px]"></i>Tập thể (${authorCount})</span>`
                        : `<button type="button" onclick="CuocThiApp.quickToggleEntryType('${e.id}')" title="Bài 1 dòng tác giả — bấm để đổi nhanh sang Cá nhân" class="px-1.5 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-[#C8102E] border border-rose-200 text-[10px] font-extrabold cursor-pointer">Tập thể ⇄</button>`;
                } else {
                    typeBadge = `<button type="button" onclick="CuocThiApp.quickToggleEntryType('${e.id}')" title="Bấm để đổi nhanh sang Tập thể" class="px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-[#005BAA] border border-blue-200 text-[10px] font-extrabold cursor-pointer">Cá nhân ⇄</button>`;
                }
                const showGroupName = e.group_name && e.group_name.trim().toLowerCase() !== String(e.authors_text || "").trim().toLowerCase();

                return `
                <tr class="border-b border-slate-100 hover:bg-slate-50/80">
                    <td class="py-2 px-2 text-center align-top">
                        <input type="checkbox" ${this.selectedEntryIds.has(e.id) ? "checked" : ""} onchange="CuocThiApp.toggleRowEntrySelect('${e.id}', this.checked)" class="w-3.5 h-3.5 accent-[#C8102E]">
                    </td>
                    <td class="py-2 px-2.5 align-top whitespace-nowrap">
                        ${e.entry_code
                            ? `<span class="inline-block font-mono text-xs font-black text-[#C8102E] bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg">${this.esc(e.entry_code)}</span>`
                            : `<span class="text-[11px] text-amber-600 font-bold italic">Chưa đánh mã</span>`}
                    </td>
                    <td class="py-2 px-2.5 align-top whitespace-nowrap">
                        <div class="flex flex-col gap-1 items-start">${typeBadge}${blockLabel[e.author_block] || ""}</div>
                    </td>
                    <td class="py-2 px-2.5 align-top">
                        ${showGroupName ? `<div class="font-extrabold text-xs text-slate-900">${this.esc(e.group_name)}</div>` : ""}
                        <div class="text-xs ${showGroupName ? "text-slate-600" : "font-bold text-slate-800"} whitespace-pre-line leading-snug">${this.esc(e.authors_text)}</div>
                        ${e.work_title ? `<div class="text-[11px] text-blue-700 italic mt-0.5">Tác phẩm: ${this.esc(e.work_title)}</div>` : ""}
                    </td>
                    <td class="py-2 px-2.5 align-top text-xs text-slate-700 whitespace-pre-line leading-snug">${this.esc(e.units_text || e.primary_unit || "—")}</td>
                    <td class="py-2 px-2.5 align-top text-[11.5px] text-slate-600 whitespace-pre-line leading-snug max-w-[220px]">
                        ${this.esc(e.components_text || "—")}
                        ${e.file_url ? `<div class="mt-1"><a href="${this.esc(e.file_url)}" target="_blank" class="text-[#005BAA] font-bold hover:underline"><i class="fa-solid fa-link mr-0.5"></i>${this.esc(e.file_name || "Tệp đính kèm")}</a></div>` : ""}
                    </td>
                    <td class="py-2 px-2.5 align-top whitespace-nowrap">
                        <select onchange="CuocThiApp.quickUpdateScreening('${e.id}', this.value)" class="text-[11px] font-bold rounded-lg px-2 py-1 border cursor-pointer ${screenColor[e.screening_status] || "bg-slate-100"}">
                            ${CuocThiService.SCREENING_STATUSES.map(st => `<option value="${this.esc(st)}" ${e.screening_status === st ? "selected" : ""}>${this.esc(st)}</option>`).join("")}
                        </select>
                        ${e.note ? `<div class="text-[10.5px] text-slate-400 mt-0.5 max-w-[140px] truncate" title="${this.esc(e.note)}">${this.esc(e.note)}</div>` : ""}
                    </td>
                    <td class="py-2 px-2.5 align-top text-right whitespace-nowrap">
                        <button onclick="CuocThiApp.openEntryModal('${e.id}')" title="Sửa bài dự thi" class="p-1.5 rounded-lg text-[#005BAA] hover:bg-blue-50"><i class="fa-solid fa-pen-to-square"></i></button>
                        <button onclick="CuocThiApp.handleSoftDeleteEntries(['${e.id}'])" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>`;
            }).join("");


        const from = filtered.length ? start + 1 : 0;
        const to = Math.min(filtered.length, start + this.ePageSize);

        container.innerHTML = `
        <div class="space-y-3">
            <!-- Thanh thao tác chuyên môn -->
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                    <button onclick="CuocThiApp.openEntryModal()" class="px-3.5 py-1.5 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] text-white text-xs font-extrabold shadow-xs">
                        <i class="fa-solid fa-plus mr-1"></i>Tiếp nhận bài
                    </button>
                    <button onclick="CuocThiApp.openImportModal()" class="px-3 py-1.5 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-extrabold">
                        <i class="fa-solid fa-file-import mr-1"></i>Nhập Word / Excel
                    </button>
                    <button onclick="CuocThiApp.handleAutoAssignCodes()" ${missingCodes === 0 ? "disabled" : ""} class="px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${missingCodes > 0 ? "bg-amber-500 hover:bg-amber-600 text-white shadow-xs" : "bg-slate-100 text-slate-400 cursor-not-allowed"}">
                        <i class="fa-solid fa-hashtag mr-1"></i>Cấp mã tự động${missingCodes > 0 ? ` (${missingCodes})` : ""}
                    </button>
                    <button onclick="CuocThiApp.handleAutoClassifyTypes()" class="px-3 py-1.5 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-extrabold">
                        <i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Tự phân loại TT / CN
                    </button>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    <button onclick="CuocThiApp.handleExportMẫu01(false)" class="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                        <i class="fa-solid fa-file-word mr-1"></i>Xuất Thống kê
                    </button>
                    <button onclick="CuocThiApp.openProposalModal('${c.id}')" class="px-3 py-1.5 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-[#C8102E] text-xs font-extrabold">
                        <i class="fa-solid fa-file-lines mr-1"></i>Báo cáo đánh giá
                    </button>
                    <button onclick="CuocThiService.exportEntriesCSV(CuocThiApp.getActiveContest(), CuocThiApp.entries)" class="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold">
                        <i class="fa-solid fa-file-excel text-emerald-600 mr-1"></i>Excel (.csv)
                    </button>
                </div>
            </div>

            <!-- Thanh lọc đa tiêu chí + Xóa nhanh -->
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                    <select onchange="CuocThiApp.eTypeFilter=this.value; CuocThiApp.ePage=1; CuocThiApp.renderWorkspace()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.eTypeFilter === "all" ? "selected" : ""}>Tất cả loại hình</option>
                        <option value="tap-the" ${this.eTypeFilter === "tap-the" ? "selected" : ""}>Tập thể / Nhóm</option>
                        <option value="ca-nhan" ${this.eTypeFilter === "ca-nhan" ? "selected" : ""}>Cá nhân</option>
                    </select>
                    <select onchange="CuocThiApp.eBlockFilter=this.value; CuocThiApp.ePage=1; CuocThiApp.renderWorkspace()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.eBlockFilter === "all" ? "selected" : ""}>Tất cả khối</option>
                        ${CuocThiService.AUTHOR_BLOCKS.map(b => `<option value="${b.id}" ${this.eBlockFilter === b.id ? "selected" : ""}>${b.label}</option>`).join("")}
                    </select>
                    <select onchange="CuocThiApp.eScreenFilter=this.value; CuocThiApp.ePage=1; CuocThiApp.renderWorkspace()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.eScreenFilter === "all" ? "selected" : ""}>Tất cả sơ loại</option>
                        ${CuocThiService.SCREENING_STATUSES.map(st => `<option value="${this.esc(st)}" ${this.eScreenFilter === st ? "selected" : ""}>${this.esc(st)}</option>`).join("")}
                    </select>
                    <input id="ct-e-search" type="text" value="${this.esc(this.eSearch)}" oninput="CuocThiApp.eSearch=this.value; CuocThiApp.ePage=1; CuocThiApp.renderWorkspace(); const el=document.getElementById('ct-e-search'); if(el){el.focus(); el.setSelectionRange(el.value.length, el.value.length);}" placeholder="Tìm mã số, tên, đơn vị..." class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs w-52">
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    ${selCount > 0 ? `
                        <button onclick="CuocThiApp.handleBulkScreening('Đạt vòng chấm')" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold">Đạt sơ loại (${selCount})</button>
                        <button onclick="CuocThiApp.handleBulkChangeType('ca-nhan')" class="px-2.5 py-1 rounded-lg bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-[11px] font-bold">Đổi Cá nhân (${selCount})</button>
                        <button onclick="CuocThiApp.handleBulkChangeType('tap-the')" class="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold">Đổi Tập thể (${selCount})</button>
                        <button onclick="CuocThiApp.handleSoftDeleteEntries([...CuocThiApp.selectedEntryIds])" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold">Xóa đã chọn (${selCount})</button>
                    ` : ""}
                    ${filtered.length > 0 ? `
                        <button onclick="CuocThiApp.handleSoftDeleteEntries([...CuocThiApp._lastFilteredEntryIds])" class="px-2.5 py-1 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold">
                            <i class="fa-solid fa-trash-can mr-1"></i>Xóa đang lọc (${filtered.length})
                        </button>` : ""}
                </div>
            </div>

            <!-- Bảng dữ liệu -->
            <div class="overflow-x-auto border border-slate-200 rounded-xl">
                <table class="w-full text-left border-collapse">
                    <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                        <tr>
                            <th class="py-2.5 px-2 w-8 text-center"><input type="checkbox" ${allPageChecked ? "checked" : ""} onchange="CuocThiApp.togglePageEntrySelect(this.checked)" class="w-3.5 h-3.5 accent-[#C8102E]"></th>
                            <th onclick="CuocThiApp.toggleEntrySort('entry_code')" class="py-2.5 px-2.5 cursor-pointer select-none whitespace-nowrap">Mã số ${this._sortIcon("entry_code")}</th>
                            <th onclick="CuocThiApp.toggleEntrySort('entry_type')" class="py-2.5 px-2.5 cursor-pointer select-none whitespace-nowrap">Phân loại ${this._sortIcon("entry_type")}</th>
                            <th onclick="CuocThiApp.toggleEntrySort('authors_text')" class="py-2.5 px-2.5 cursor-pointer select-none">Họ và tên / Nhóm tác giả ${this._sortIcon("authors_text")}</th>
                            <th onclick="CuocThiApp.toggleEntrySort('primary_unit')" class="py-2.5 px-2.5 cursor-pointer select-none">Đơn vị ${this._sortIcon("primary_unit")}</th>
                            <th class="py-2.5 px-2.5">Thành phần tác phẩm</th>
                            <th onclick="CuocThiApp.toggleEntrySort('screening_status')" class="py-2.5 px-2.5 cursor-pointer select-none">Sơ loại ${this._sortIcon("screening_status")}</th>
                            <th class="py-2.5 px-2.5 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>

            <!-- Phân trang -->
            ${filtered.length > 0 ? `
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-600">
                <div class="flex items-center gap-2">
                    <span>Hiển thị <strong>${from}–${to}</strong> / <strong>${filtered.length}</strong> bài</span>
                    <select onchange="CuocThiApp.ePageSize=parseInt(this.value,10); CuocThiApp.ePage=1; CuocThiApp.renderWorkspace()" class="border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold bg-white">
                        ${[20, 50, 100].map(n => `<option value="${n}" ${this.ePageSize === n ? "selected" : ""}>${n} dòng/trang</option>`).join("")}
                    </select>
                </div>
                <div class="flex items-center gap-1.5">
                    <button ${this.ePage <= 1 ? "disabled" : ""} onclick="CuocThiApp.ePage=1; CuocThiApp.renderWorkspace()" class="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold">« Đầu</button>
                    <button ${this.ePage <= 1 ? "disabled" : ""} onclick="CuocThiApp.ePage=Math.max(1, CuocThiApp.ePage-1); CuocThiApp.renderWorkspace()" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold">‹ Trước</button>
                    <span class="px-2.5 py-1 rounded-lg bg-[#C8102E] text-white text-[11px] font-extrabold">Trang ${this.ePage} / ${totalPages}</span>
                    <button ${this.ePage >= totalPages ? "disabled" : ""} onclick="CuocThiApp.ePage=Math.min(${totalPages}, CuocThiApp.ePage+1); CuocThiApp.renderWorkspace()" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold">Sau ›</button>
                    <button ${this.ePage >= totalPages ? "disabled" : ""} onclick="CuocThiApp.ePage=${totalPages}; CuocThiApp.renderWorkspace()" class="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold">Cuối »</button>
                </div>
            </div>` : ""}
        </div>`;
    },

    // =========================================================================
    // 4. TAB 3: THÙNG RÁC AN TOÀN
    // =========================================================================
    renderTrashTab(container) {
        const isLead = this.canLeadAction();
        const total = this.deletedContests.length + this.deletedEntries.length;
        const contestMap = new Map([...this.contests, ...this.deletedContests].map(c => [c.id, c]));

        container.innerHTML = `
        <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="text-xs text-slate-600">
                    Đang lưu tạm <strong>${this.deletedContests.length}</strong> cuộc thi và <strong>${this.deletedEntries.length}</strong> bài dự thi.
                </div>
                ${total > 0 ? `
                <div class="flex items-center gap-2">
                    <button onclick="CuocThiApp.handleRestoreAllTrash()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">
                        <i class="fa-solid fa-rotate-left mr-1"></i>Khôi phục tất cả
                    </button>
                    ${isLead ? `<button onclick="CuocThiApp.handleEmptyTrash()" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold">
                        <i class="fa-solid fa-fire mr-1"></i>Dọn sạch Thùng rác
                    </button>` : ""}
                </div>` : ""}
            </div>

            ${total === 0 ? `<div class="py-10 text-center text-xs text-slate-400 italic">Thùng rác hiện đang trống.</div>` : `
                ${this.deletedContests.length ? `
                <div>
                    <h4 class="text-xs font-extrabold text-slate-700 uppercase mb-2">Cuộc thi đã xóa (${this.deletedContests.length})</h4>
                    <div class="overflow-x-auto border border-slate-200 rounded-xl">
                        <table class="w-full text-left border-collapse text-xs">
                            <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b">
                                <tr><th class="py-2 px-3">Mã</th><th class="py-2 px-3">Tên Cuộc thi</th><th class="py-2 px-3">Người xóa</th><th class="py-2 px-3 text-right">Thao tác</th></tr>
                            </thead>
                            <tbody>
                                ${this.deletedContests.map(c => `
                                <tr class="border-b border-slate-100">
                                    <td class="py-2 px-3 font-mono font-bold text-[#C8102E]">${this.esc(c.contest_code)}</td>
                                    <td class="py-2 px-3 font-bold text-slate-800">${this.esc(c.name)}</td>
                                    <td class="py-2 px-3 text-slate-500">${this.esc(c.deleted_by || "—")}</td>
                                    <td class="py-2 px-3 text-right whitespace-nowrap">
                                        <button onclick="CuocThiApp.handleRestoreContest('${c.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold mr-1">Khôi phục</button>
                                        ${isLead ? `<button onclick="CuocThiApp.handleHardDeleteContest('${c.id}')" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold">Xóa vĩnh viễn</button>` : ""}
                                    </td>
                                </tr>`).join("")}
                            </tbody>
                        </table>
                    </div>
                </div>` : ""}

                ${this.deletedEntries.length ? `
                <div>
                    <h4 class="text-xs font-extrabold text-slate-700 uppercase mb-2">Bài dự thi đã xóa (${this.deletedEntries.length})</h4>
                    <div class="overflow-x-auto border border-slate-200 rounded-xl">
                        <table class="w-full text-left border-collapse text-xs">
                            <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b">
                                <tr><th class="py-2 px-3">Mã số</th><th class="py-2 px-3">Cuộc thi</th><th class="py-2 px-3">Tác giả / Nhóm</th><th class="py-2 px-3">Đơn vị</th><th class="py-2 px-3 text-right">Thao tác</th></tr>
                            </thead>
                            <tbody>
                                ${this.deletedEntries.map(e => {
                                    const ct = contestMap.get(e.contest_id);
                                    return `
                                    <tr class="border-b border-slate-100">
                                        <td class="py-2 px-3 font-mono font-bold text-[#C8102E]">${this.esc(e.entry_code || "—")}</td>
                                        <td class="py-2 px-3 text-slate-500">${this.esc(ct?.contest_code || ct?.name || "—")}</td>
                                        <td class="py-2 px-3 font-bold text-slate-800">${this.esc(e.group_name || e.authors_text.split("\n")[0])}</td>
                                        <td class="py-2 px-3 text-slate-600">${this.esc(e.primary_unit || "—")}</td>
                                        <td class="py-2 px-3 text-right whitespace-nowrap">
                                            <button onclick="CuocThiApp.handleRestoreEntries(['${e.id}'])" class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold mr-1">Khôi phục</button>
                                            ${isLead ? `<button onclick="CuocThiApp.handleHardDeleteEntries(['${e.id}'])" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold">Xóa vĩnh viễn</button>` : ""}
                                        </td>
                                    </tr>`;
                                }).join("")}
                            </tbody>
                        </table>
                    </div>
                </div>` : ""}
            `}
        </div>`;
    },

    // =========================================================================
    // 5. HỆ THỐNG HỘP THOẠI (MODALS)
    // =========================================================================
    closeModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add("hidden");
    },

    ensureModals() {
        if (document.getElementById("ct-modals-root")) return;
        const root = document.createElement("div");
        root.id = "ct-modals-root";
        root.innerHTML = `
        <!-- Modal 1: Tạo / Sửa Cuộc thi -->
        <div id="ct-modal-contest" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#C8102E] to-[#8C0B20] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="ct-mc-title" class="font-extrabold text-sm"><i class="fa-solid fa-trophy text-amber-300 mr-1.5"></i>Tạo Cuộc thi mới</h3>
                    <button type="button" onclick="CuocThiApp.closeModal('ct-modal-contest')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                    <form onsubmit="CuocThiApp.handleSaveContest(event)" class="flex-1 flex flex-col min-h-0 text-xs">
                        <div class="p-5 overflow-y-auto space-y-4 flex-1">
                    <input type="hidden" id="ct-mc-id">
                    <input type="hidden" id="ct-mc-tmdocid">

                    <div class="p-3.5 rounded-xl bg-rose-50/60 border border-rose-200 space-y-3">
                        <div class="font-extrabold text-[#C8102E] uppercase text-[11px]">A. Thông tin chung & Quy tắc Mã số bài dự thi (Riêng cho cuộc thi)</div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Tên đầy đủ Cuộc thi *</label>
                            <input id="ct-mc-name" type="text" required placeholder="VD: Tìm hiểu truyền thống 80 năm xây dựng và phát triển của Học viện An ninh nhân dân" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold bg-white">
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Ký hiệu mã riêng * (không trùng)</label>
                                <input id="ct-mc-code" type="text" required oninput="CuocThiApp.updateCodePreview()" placeholder="VD: HV80, AN80, TTTT26" class="w-full border border-rose-300 rounded-xl px-3 py-2 font-mono font-black uppercase text-[#C8102E] bg-white">
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Kiểu đánh mã số</label>
                                <select id="ct-mc-split" onchange="CuocThiApp.updateCodePreview()" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold bg-white">
                                    <option value="true">Tách Tập thể (TT) & Cá nhân (CN)</option>
                                    <option value="false">Đánh liên tiếp chung (001, 002...)</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Độ dài số đệm</label>
                                <select id="ct-mc-pad" onchange="CuocThiApp.updateCodePreview()" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold bg-white">
                                    <option value="2">2 chữ số (01, 02...)</option>
                                    <option value="3">3 chữ số (001, 002...)</option>
                                </select>
                            </div>
                        </div>
                        <div id="ct-mc-code-preview" class="text-[11px] font-mono text-slate-700 bg-white px-3 py-1.5 rounded-lg border border-rose-200"></div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Tên BTC hiển thị trên Quốc hiệu</label>
                                <input id="ct-mc-btc" type="text" placeholder="VD: BTC CUỘC THI “TÌM HIỂU 80 NĂM...”" class="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white">
                            </div>
                            <div class="grid grid-cols-2 gap-2">
                                <div>
                                    <label class="block text-[11px] font-bold text-slate-600 mb-1">Hình thức</label>
                                    <select id="ct-mc-format" class="w-full border border-slate-300 rounded-xl px-2 py-2 font-bold bg-white">
                                        ${CuocThiService.CONTEST_FORMATS.map(f => `<option value="${this.esc(f)}">${this.esc(f)}</option>`).join("")}
                                    </select>
                                </div>
                                <div>
                                    <label class="block text-[11px] font-bold text-slate-600 mb-1">Năm học</label>
                                    <input id="ct-mc-year" type="text" value="2025 - 2026" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold bg-white">
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                        <div class="font-extrabold text-slate-700 uppercase text-[11px]">B. Kế hoạch, Thời hạn, Thể lệ & Chỉ tiêu cấp Bộ</div>
                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Số KH Học viện</label>
                                <input id="ct-mc-plan-ac" type="text" placeholder="313/KH-T01-CT" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 bg-white">
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Ngày KH Học viện</label>
                                <input id="ct-mc-date-ac" type="date" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 bg-white">
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Số KH cấp Bộ (nếu có)</label>
                                <input id="ct-mc-plan-min" type="text" placeholder="59/KH-BCA-X03" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 bg-white">
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Ngày KH cấp Bộ</label>
                                <input id="ct-mc-date-min" type="date" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 bg-white">
                            </div>
                        </div>
                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Phạm vi</label>
                                <select id="ct-mc-scope" class="w-full border border-slate-300 rounded-xl px-2 py-1.5 bg-white font-semibold">
                                    ${CuocThiService.CONTEST_SCOPES.map(s => `<option value="${this.esc(s)}">${this.esc(s)}</option>`).join("")}
                                </select>
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Trạng thái</label>
                                <select id="ct-mc-status" class="w-full border border-slate-300 rounded-xl px-2 py-1.5 bg-white font-semibold">
                                    ${CuocThiService.CONTEST_STATUSES.map(s => `<option value="${this.esc(s)}">${this.esc(s)}</option>`).join("")}
                                </select>
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Hạn nộp bài</label>
                                <input id="ct-mc-deadline" type="date" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 bg-white">
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Ngày họp chấm</label>
                                <input id="ct-mc-judging" type="date" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 bg-white">
                            </div>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Chỉ tiêu gửi cấp Bộ (0 = không gửi)</label>
                                <input id="ct-mc-quota" type="number" min="0" value="0" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 bg-white font-bold">
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Đơn vị nhận cấp Bộ</label>
                                <input id="ct-mc-receiver" type="text" value="Cục Công tác chính trị" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 bg-white">
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Đính kèm file Kế hoạch / Thể lệ</label>
                                <input id="ct-mc-rulefile" type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" class="w-full text-[11px] bg-white border border-slate-300 rounded-xl px-2 py-1">
                            </div>
                        </div>
                    </div>

                    <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                        <div class="flex items-center justify-between">
                            <span class="font-extrabold text-slate-700 uppercase text-[11px]">C. Ban Giám khảo & Cơ cấu giải thưởng</span>
                            <button type="button" onclick="CuocThiApp.addDraftJudge()" class="px-2.5 py-1 rounded-lg bg-[#005BAA] text-white text-[11px] font-bold">+ Thêm Giám khảo</button>
                        </div>
                        <div id="ct-mc-judges-list" class="space-y-1.5"></div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Hình thức đánh giá</label>
                                <input id="ct-mc-jmethod" type="text" value="Ban Giám khảo tổ chức họp và đánh giá trực tiếp." class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 bg-white">
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Mô tả thang điểm</label>
                                <input id="ct-mc-sbreak" type="text" value="Thang điểm chung: 100 điểm, trong đó 90 điểm đánh giá về nội dung và 10 điểm đánh giá về hình thức trình bày." class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 bg-white">
                            </div>
                        </div>

                        <div class="pt-2 border-t border-slate-200 space-y-1.5">
                            <div class="flex items-center justify-between">
                                <span class="text-[11px] font-bold text-slate-600">Cơ cấu giải cấp Học viện</span>
                                <button type="button" onclick="CuocThiApp.addDraftAward()" class="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold">+ Thêm hạng giải</button>
                            </div>
                            <div id="ct-mc-awards-list" class="space-y-1.5"></div>
                        </div>
                    </div>

                        </div>
                        <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 shrink-0">
                            <button type="button" onclick="CuocThiApp.closeModal('ct-modal-contest')" class="px-4 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-600">Hủy</button>
                            <button id="ct-mc-submit" type="submit" class="px-5 py-2 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] text-white font-extrabold shadow">Lưu Cuộc thi</button>
                        </div>
                    </form>
            </div>
        </div>

        <!-- Modal 2: Tiếp nhận / Sửa Bài dự thi -->
        <div id="ct-modal-entry" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#C8102E] to-[#8C0B20] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="ct-me-title" class="font-extrabold text-sm"><i class="fa-solid fa-file-circle-plus text-amber-300 mr-1.5"></i>Tiếp nhận Bài dự thi</h3>
                    <button type="button" onclick="CuocThiApp.closeModal('ct-modal-entry')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="CuocThiApp.handleSaveEntry(event)" class="p-5 overflow-y-auto space-y-3 text-xs">
                    <input type="hidden" id="ct-me-id">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Loại hình bài dự thi *</label>
                            <select id="ct-me-type" onchange="CuocThiApp.onEntryTypeChange()" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold bg-slate-50">
                                <option value="tap-the"Tập thể / Nhóm</option>
                                <option value="ca-nhan">Cá nhân</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Khối tác giả *</label>
                            <select id="ct-me-block" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold bg-slate-50">
                                ${CuocThiService.AUTHOR_BLOCKS.map(b => `<option value="${b.id}">${b.label}</option>`).join("")}
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Mã số bài dự thi</label>
                            <div class="flex gap-1">
                                <input id="ct-me-code" type="text" placeholder="HV80-TT-01" class="w-full border border-rose-300 bg-rose-50/40 rounded-xl px-2.5 py-2 font-mono font-black uppercase text-[#C8102E]">
                                <button type="button" onclick="CuocThiApp.fillNextEntryCode()" title="Sinh mã tiếp theo" class="px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"><i class="fa-solid fa-wand-magic-sparkles"></i></button>
                            </div>
                        </div>
                    </div>

                    <div id="ct-me-group-wrap">
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Tên Nhóm / Tập thể (nếu có)</label>
                        <input id="ct-me-group" type="text" placeholder="VD: Nhóm Sao Vàng, Khoa NV4, Cơ quan UBKTĐU Học viện..." class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Họ và tên tác giả * (mỗi thành viên 1 dòng)</label>
                            <textarea id="ct-me-authors" rows="5" required oninput="CuocThiApp.autoSuggestAuthorBlock()" placeholder="Đại úy Nguyễn Anh Tú&#10;Phạm Trần Khắc Nguyên&#10;Tạ Đức Tài..." class="w-full border border-slate-300 rounded-xl px-3 py-2"></textarea>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Đơn vị tương ứng (mỗi dòng 1 đơn vị hoặc 1 đơn vị chung)</label>
                            <textarea id="ct-me-units" rows="5" oninput="CuocThiApp.autoSuggestAuthorBlock()" placeholder="P.QLHV&#10;B3D57&#10;B11D57..." class="w-full border border-slate-300 rounded-xl px-3 py-2"></textarea>
                            <div id="ct-me-unit-suggest" class="mt-1"></div>
                        </div>
                    </div>

                    <div>
                        <div class="flex flex-wrap items-center justify-between gap-1 mb-1">
                            <label class="text-[11px] font-bold text-slate-600">Thành phần tác phẩm (mỗi hiện vật 1 dòng)</label>
                            <div class="flex flex-wrap gap-1">
                                ${["01 quyển nội dung", "01 phụ lục", "01 quyển hình ảnh", "01 infographic", "01 đĩa CD", "01 hộp đựng", "01 mô hình"].map(tag => `<button type="button" onclick="CuocThiApp.appendComponent('${tag}')" class="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-rose-100 text-[10px] font-bold text-slate-600">+ ${tag}</button>`).join("")}
                            </div>
                        </div>
                        <textarea id="ct-me-components" rows="3" placeholder="02 quyển nội dung&#10;01 đĩa CD&#10;01 hộp đựng" class="w-full border border-slate-300 rounded-xl px-3 py-2"></textarea>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Tên tác phẩm (ca khúc/video...)</label>
                            <input id="ct-me-worktitle" type="text" placeholder="Không bắt buộc với bài viết" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Trạng thái sơ loại</label>
                            <select id="ct-me-screen" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold bg-white">
                                ${CuocThiService.SCREENING_STATUSES.map(st => `<option value="${this.esc(st)}">${this.esc(st)}</option>`).join("")}
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">SĐT liên hệ</label>
                            <input id="ct-me-phone" type="text" placeholder="09xx..." class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Tệp mềm / Sản phẩm số (nếu có)</label>
                            <input id="ct-me-file" type="file" class="w-full text-[11px] border border-slate-300 rounded-xl px-2 py-1 bg-slate-50">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Ghi chú</label>
                            <input id="ct-me-note" type="text" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5">
                        </div>
                    </div>

                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="CuocThiApp.closeModal('ct-modal-entry')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button id="ct-me-submit" type="submit" class="px-5 py-2 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] text-white font-extrabold shadow">Lưu bài dự thi</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal 3: Nhập hàng loạt từ Word (.docx Mẫu 01) / Excel / Dán -->
        <div id="ct-modal-import" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <div>
                        <h3 class="font-extrabold text-sm"><i class="fa-solid fa-file-import text-amber-300 mr-1.5"></i>Nhập danh sách bài dự thi từ Word / Excel</h3>
                        <p class="text-[11px] text-blue-100">Hỗ trợ đọc trực tiếp file Word (tự tách Phần I Tập thể & Phần II Cá nhân), file Excel/CSV hoặc dán từ bảng tính</p>
                    </div>
                    <button type="button" onclick="CuocThiApp.closeModal('ct-modal-import')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <div class="p-5 overflow-y-auto space-y-3 text-xs">
                    <div class="flex flex-wrap items-center justify-between gap-2 bg-blue-50 border border-blue-200 rounded-xl p-3">
                        <div class="flex flex-wrap items-center gap-2">
                            <input id="ct-imp-file" type="file" accept=".docx,.xlsx,.xls,.csv" onchange="CuocThiApp.handleImportFileSelect(event)" class="text-xs bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
                            <label class="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                                <input id="ct-imp-autocode" type="checkbox" checked class="accent-[#C8102E]"> Tự động cấp mã số cho các bài chưa có mã
                            </label>
                        </div>
                        <button type="button" onclick="CuocThiService.downloadImportTemplateCSV()" class="px-3 py-1.5 rounded-xl bg-white border border-blue-300 text-[#005BAA] font-extrabold hover:bg-blue-100">
                            <i class="fa-solid fa-download mr-1"></i>Tải tệp mẫu CSV
                        </button>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Hoặc dán trực tiếp các dòng từ Excel (Tab-separated)</label>
                        <div class="flex gap-2">
                            <textarea id="ct-imp-paste" rows="3" placeholder="Dán dữ liệu từ Excel rồi bấm Phân tích..." class="flex-1 border border-slate-300 rounded-xl px-3 py-2 font-mono text-[11px]"></textarea>
                            <button type="button" onclick="CuocThiApp.handleImportPaste()" class="px-3.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold">Phân tích</button>
                        </div>
                    </div>
                    <div id="ct-imp-preview" class="border border-slate-200 rounded-xl overflow-hidden"></div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="CuocThiApp.closeModal('ct-modal-import')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Đóng</button>
                        <button id="ct-imp-save" type="button" disabled onclick="CuocThiApp.handleCommitImport()" class="px-5 py-2 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] disabled:opacity-40 text-white font-extrabold shadow">Lưu danh sách lên hệ thống</button>
                    </div>
                </div>
            </div>
        </div>

        <!-- Modal 4: Kéo Kế hoạch từ Bộ phận Tham mưu -->
        <div id="ct-modal-pull-plan" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-file-arrow-down text-amber-300 mr-1.5"></i>Chọn Kế hoạch Cuộc thi từ Bộ phận Tham mưu</h3>
                    <button type="button" onclick="CuocThiApp.closeModal('ct-modal-pull-plan')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <div id="ct-pull-plan-body" class="p-4 overflow-y-auto text-xs space-y-2">Đang tải danh sách văn bản từ Bộ phận Tham mưu...</div>
            </div>
        </div>

        <!-- Modal 5: Gửi dự thảo Kế hoạch sang Tham mưu xin số -->
        <div id="ct-modal-send-draft" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#005BAA] to-[#0A3D7A] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-paper-plane text-amber-300 mr-1.5"></i>Gửi dự thảo sang Tham mưu xin cấp số</h3>
                    <button type="button" onclick="CuocThiApp.closeModal('ct-modal-send-draft')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="CuocThiApp.handleSendDraft(event)" class="p-5 space-y-3 text-xs">
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Loại văn bản</label>
                            <select id="ct-sd-type" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold bg-slate-50">
                                <option value="Kế hoạch">Kế hoạch (-KH/ĐTN)</option>
                                <option value="Công văn">Công văn (-CV/ĐTN)</option>
                                <option value="Thông báo">Thông báo (-TB/ĐTN)</option>
                                <option value="Báo cáo">Báo cáo (-BC/ĐTN)</option>
                                <option value="Quyết định">Quyết định (-QĐ/ĐTN)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Ngày dự kiến</label>
                            <input id="ct-sd-date" type="date" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Trích yếu văn bản *</label>
                        <input id="ct-sd-title" type="text" required class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Gắn với Cuộc thi (để tự đồng bộ số khi cấp)</label>
                        <select id="ct-sd-contest" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 bg-white font-semibold"></select>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Đính kèm tệp dự thảo Word/PDF</label>
                        <input id="ct-sd-file" type="file" accept=".doc,.docx,.pdf" class="w-full text-[11px] bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5">
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Ghi chú gửi Văn thư Tham mưu</label>
                        <textarea id="ct-sd-note" rows="2" class="w-full border border-slate-300 rounded-xl px-3 py-2"></textarea>
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="CuocThiApp.closeModal('ct-modal-send-draft')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button id="ct-sd-submit" type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white font-extrabold shadow">Gửi xin số</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal 6: Tùy chỉnh & Xuất Báo cáo đề xuất đánh giá (Mẫu 02) -->
        <div id="ct-modal-proposal" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#C8102E] to-[#8C0B20] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-file-word text-amber-300 mr-1.5"></i>Xuất Báo cáo đề xuất đánh giá bài dự thi (Mẫu 02)</h3>
                    <button type="button" onclick="CuocThiApp.closeModal('ct-modal-proposal')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="CuocThiApp.handleExportProposal(event)" class="p-5 overflow-y-auto space-y-3 text-xs">
                    <input type="hidden" id="ct-mp-cid">
                    <div class="grid grid-cols-3 gap-2.5 bg-amber-50 border border-amber-200 rounded-xl p-3">
                        <div>
                            <label class="block text-[10.5px] font-bold text-amber-900 mb-1">Tổng bài tiếp nhận ban đầu</label>
                            <input id="ct-mp-total" type="text" placeholder="VD: hơn 200" class="w-full border border-amber-300 rounded-lg px-2.5 py-1.5 bg-white font-bold">
                        </div>
                        <div>
                            <label class="block text-[10.5px] font-bold text-amber-900 mb-1">Bài có CB/GV tham gia</label>
                            <input id="ct-mp-cbgv" type="text" placeholder="VD: 20" class="w-full border border-amber-300 rounded-lg px-2.5 py-1.5 bg-white font-bold">
                        </div>
                        <div>
                            <label class="block text-[10.5px] font-bold text-amber-900 mb-1">Bài khối Học viên</label>
                            <input id="ct-mp-hv" type="text" placeholder="VD: hơn 180" class="w-full border border-amber-300 rounded-lg px-2.5 py-1.5 bg-white font-bold">
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Kính gửi</label>
                            <textarea id="ct-mp-recipient" rows="2" class="w-full border border-slate-300 rounded-xl px-3 py-1.5"></textarea>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Ngày báo cáo</label>
                            <input id="ct-mp-date" type="date" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Đánh giá ưu điểm sơ bộ</label>
                        <textarea id="ct-mp-strength" rows="2" class="w-full border border-slate-300 rounded-xl px-3 py-1.5"></textarea>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Nhận xét tồn tại, hạn chế</label>
                        <textarea id="ct-mp-weak" rows="2" class="w-full border border-slate-300 rounded-xl px-3 py-1.5"></textarea>
                    </div>
                    <div class="grid grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Chức danh người ký</label>
                            <input id="ct-mp-stitle" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-1.5 font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Họ tên người ký</label>
                            <input id="ct-mp-sname" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-1.5 font-bold">
                        </div>
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="CuocThiApp.closeModal('ct-modal-proposal')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] text-white font-extrabold shadow">
                            <i class="fa-solid fa-download mr-1"></i>Lưu cấu hình & Xuất Word (.doc)
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal 7: Đẩy mốc lên Lịch tuần chung -->
        <div id="ct-modal-schedule" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-regular fa-calendar-plus text-amber-300 mr-1.5"></i>Đưa mốc Cuộc thi lên Lịch tuần chung</h3>
                    <button type="button" onclick="CuocThiApp.closeModal('ct-modal-schedule')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="CuocThiApp.handlePushSchedule(event)" class="p-5 space-y-3 text-xs">
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Nội dung lịch *</label>
                        <input id="ct-ms-title" type="text" required class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                    </div>
                    <div class="grid grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Ngày *</label>
                            <input id="ct-ms-date" type="date" required class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Giờ</label>
                            <input id="ct-ms-time" type="time" value="08:00" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold">
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Địa điểm</label>
                            <input id="ct-ms-loc" type="text" value="Phòng họp Học viện ANND" class="w-full border border-slate-300 rounded-xl px-2.5 py-2">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Chủ trì</label>
                            <input id="ct-ms-host" type="text" value="Ban Tổ chức Cuộc thi" class="w-full border border-slate-300 rounded-xl px-2.5 py-2">
                        </div>
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="CuocThiApp.closeModal('ct-modal-schedule')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white font-extrabold shadow">Đưa lên Lịch tuần</button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(root);
    },

    // =========================================================================
    // 6. XỬ LÝ SỰ KIỆN MODAL CUỘC THI, BGK & CƠ CẤU GIẢI
    // =========================================================================
    updateCodePreview() {
        const box = document.getElementById("ct-mc-code-preview");
        if (!box) return;
        const fake = {
            contest_code: document.getElementById("ct-mc-code").value || "CT",
            code_split_type: document.getElementById("ct-mc-split").value === "true",
            code_pad_length: parseInt(document.getElementById("ct-mc-pad").value, 10) || 2
        };
        const t1 = CuocThiService.buildEntryCode(fake, "tap-the", 1);
        const c1 = CuocThiService.buildEntryCode(fake, "ca-nhan", 1);
        box.innerHTML = fake.code_split_type
            ? `Xem trước mã sinh tự động — Tập thể: <strong class="text-[#C8102E]">${this.esc(t1)}</strong> • Cá nhân: <strong class="text-[#005BAA]">${this.esc(c1)}</strong>`
            : `Xem trước mã sinh tự động — Liên tiếp: <strong class="text-[#C8102E]">${this.esc(t1)}</strong>, <strong>${this.esc(CuocThiService.buildEntryCode(fake, "tap-the", 2))}</strong>...`;
    },

        renderDraftJudges() {
        const box = document.getElementById("ct-mc-judges-list");
        if (!box) return;
        if (!this._draftJudges.length) {
            box.innerHTML = `<div class="text-[11px] text-slate-400 italic">Chưa có thành viên Ban Giám khảo. Bấm "+ Thêm Giám khảo" để khai báo.</div>`;
            return;
        }
        box.innerHTML = `
        <div class="grid grid-cols-12 gap-1.5 px-1 text-[10px] font-extrabold uppercase text-slate-500">
            <div class="col-span-4">Học hàm, cấp bậc, họ tên</div>
            <div class="col-span-4">Chức vụ, đơn vị</div>
            <div class="col-span-3">Vai trò trong BGK</div>
            <div class="col-span-1"></div>
        </div>` + this._draftJudges.map((j, idx) => `
        <div class="grid grid-cols-12 gap-1.5 items-center">
            <input type="text" value="${this.esc(j.full_name || "")}" oninput="CuocThiApp._draftJudges[${idx}].full_name=this.value" placeholder="VD: Đại tá Nguyễn Văn A" class="col-span-4 border border-slate-300 rounded-lg px-2 py-1.5 bg-white">
            <input type="text" value="${this.esc(j.title_unit || "")}" oninput="CuocThiApp._draftJudges[${idx}].title_unit=this.value" placeholder="VD: Phó Trưởng phòng..." class="col-span-4 border border-slate-300 rounded-lg px-2 py-1.5 bg-white">
            <input type="text" value="${this.esc(j.role || "")}" oninput="CuocThiApp._draftJudges[${idx}].role=this.value" placeholder="Trưởng Ban / Ủy viên" class="col-span-3 border border-slate-300 rounded-lg px-2 py-1.5 bg-white">
            <button type="button" onclick="CuocThiApp._draftJudges.splice(${idx},1); CuocThiApp.renderDraftJudges()" class="col-span-1 text-rose-500 hover:bg-rose-50 py-1.5 rounded-lg"><i class="fa-solid fa-trash-can"></i></button>
        </div>`).join("");
    },

    addDraftJudge() {
        this._draftJudges.push({ full_name: "", title_unit: "", role: this._draftJudges.length === 0 ? "Trưởng Ban" : "Ủy viên" });
        this.renderDraftJudges();
    },

    onDraftAwardChange(idx, field, rawVal) {
        const item = this._draftAwards[idx];
        if (!item) return;
        const val = Math.max(0, parseInt(rawVal, 10) || 0);
        item[field] = val;
        if (field === "team_count" || field === "indiv_count") {
            item.total_count = (parseInt(item.team_count, 10) || 0) + (parseInt(item.indiv_count, 10) || 0);
            const totalInput = document.getElementById(`ct-aw-total-${idx}`);
            if (totalInput) totalInput.value = item.total_count;
        }
        this.updateDraftAwardsSummary();
    },

    updateDraftAwardsSummary() {
        const el = document.getElementById("ct-mc-awards-summary");
        if (!el) return;
        const sumTT = this._draftAwards.reduce((s, a) => s + (parseInt(a.team_count, 10) || 0), 0);
        const sumCN = this._draftAwards.reduce((s, a) => s + (parseInt(a.indiv_count, 10) || 0), 0);
        const sumAll = this._draftAwards.reduce((s, a) => s + (parseInt(a.total_count, 10) || 0), 0);
        el.innerHTML = `Tổng cơ cấu: <strong class="text-[#C8102E]">${sumAll} giải</strong> (${sumTT} tập thể • ${sumCN} cá nhân)`;
    },

    renderDraftAwards() {
        const box = document.getElementById("ct-mc-awards-list");
        if (!box) return;
        if (!this._draftAwards.length) {
            box.innerHTML = `<div class="text-[11px] text-slate-400 italic">Chưa khai báo cơ cấu giải (VD: Giải A, Giải B, Giải C).</div>`;
            return;
        }
        box.innerHTML = `
        <div class="grid grid-cols-12 gap-1.5 px-1 text-[10px] font-extrabold uppercase text-slate-500">
            <div class="col-span-5">Tên hạng giải</div>
            <div class="col-span-2 text-center">Tập thể</div>
            <div class="col-span-2 text-center">Cá nhân</div>
            <div class="col-span-2 text-center text-amber-700">Tổng giải</div>
            <div class="col-span-1"></div>
        </div>` + this._draftAwards.map((a, idx) => `
        <div class="grid grid-cols-12 gap-1.5 items-center">
            <input type="text" value="${this.esc(a.label || "")}" oninput="CuocThiApp._draftAwards[${idx}].label=this.value; CuocThiApp._draftAwards[${idx}].tier=this.value" placeholder="Tên giải (Giải A, Giải Nhất...)" class="col-span-5 border border-slate-300 rounded-lg px-2 py-1.5 bg-white font-bold">
            <input type="number" min="0" value="${a.team_count ?? 0}" oninput="CuocThiApp.onDraftAwardChange(${idx}, 'team_count', this.value)" title="Số giải Tập thể" class="col-span-2 border border-slate-300 rounded-lg px-2 py-1.5 bg-white text-center">
            <input type="number" min="0" value="${a.indiv_count ?? 0}" oninput="CuocThiApp.onDraftAwardChange(${idx}, 'indiv_count', this.value)" title="Số giải Cá nhân" class="col-span-2 border border-slate-300 rounded-lg px-2 py-1.5 bg-white text-center">
            <input id="ct-aw-total-${idx}" type="number" min="0" value="${a.total_count ?? ((a.team_count || 0) + (a.indiv_count || 0))}" oninput="CuocThiApp.onDraftAwardChange(${idx}, 'total_count', this.value)" title="Tổng số giải (tự cộng từ Tập thể + Cá nhân, hoặc gõ trực tiếp nếu không tách)" class="col-span-2 border border-amber-300 rounded-lg px-2 py-1.5 bg-amber-50/60 text-center font-black text-amber-900">
            <button type="button" onclick="CuocThiApp._draftAwards.splice(${idx},1); CuocThiApp.renderDraftAwards()" class="col-span-1 text-rose-500 hover:bg-rose-50 py-1.5 rounded-lg"><i class="fa-solid fa-trash-can"></i></button>
        </div>`).join("") + `<div id="ct-mc-awards-summary" class="text-[11px] text-right text-slate-600 pt-1 pr-8"></div>`;
        this.updateDraftAwardsSummary();
    },

    addDraftAward() {
        const defaults = ["Giải A", "Giải B", "Giải C", "Giải Khuyến khích"];
        const label = defaults[this._draftAwards.length] || `Giải ${this._draftAwards.length + 1}`;
        this._draftAwards.push({ tier: label, label, team_count: 0, indiv_count: 0, total_count: 0 });
        this.renderDraftAwards();
    },

    openContestModal(contestId = null, prefill = null) {
        const c = contestId ? this.contests.find(x => x.id === contestId) : null;
        document.getElementById("ct-mc-title").innerHTML = c
            ? `<i class="fa-solid fa-pen-to-square text-amber-300 mr-1.5"></i>Cập nhật Hồ sơ Cuộc thi`
            : `<i class="fa-solid fa-trophy text-amber-300 mr-1.5"></i>Tạo Cuộc thi mới`;

        document.getElementById("ct-mc-id").value = c?.id || "";
        document.getElementById("ct-mc-tmdocid").value = c?.tm_doc_id || prefill?.tm_doc_id || "";
        document.getElementById("ct-mc-name").value = c?.name || prefill?.name || "";
        document.getElementById("ct-mc-code").value = c?.contest_code || "";
        document.getElementById("ct-mc-split").value = String(c ? c.code_split_type !== false : true);
        document.getElementById("ct-mc-pad").value = String(c?.code_pad_length || 2);
        document.getElementById("ct-mc-btc").value = c?.btc_header_name || "";
        document.getElementById("ct-mc-format").value = c?.contest_format || "Thi viết tìm hiểu";
        document.getElementById("ct-mc-year").value = c?.school_year || "2025 - 2026";
        document.getElementById("ct-mc-plan-ac").value = c?.plan_no_academy || prefill?.plan_no_academy || "";
        document.getElementById("ct-mc-date-ac").value = c?.plan_date_academy || prefill?.plan_date_academy || "";
        document.getElementById("ct-mc-plan-min").value = c?.plan_no_ministry || "";
        document.getElementById("ct-mc-date-min").value = c?.plan_date_ministry || "";
        document.getElementById("ct-mc-scope").value = c?.level_scope || "Cấp Bộ (Tổ chức vòng Học viện)";
        document.getElementById("ct-mc-status").value = c?.status || "Đang triển khai";
        document.getElementById("ct-mc-deadline").value = c?.submit_deadline || prefill?.submit_deadline || "";
        document.getElementById("ct-mc-judging").value = c?.judging_date || "";
        document.getElementById("ct-mc-quota").value = c?.ministry_quota ?? 0;
        document.getElementById("ct-mc-receiver").value = c?.ministry_receiver || "Cục Công tác chính trị";
        document.getElementById("ct-mc-rulefile").value = "";
        document.getElementById("ct-mc-jmethod").value = c?.judging_method || "Ban Giám khảo tổ chức họp và đánh giá trực tiếp.";
        document.getElementById("ct-mc-sbreak").value = c?.score_breakdown_note || "Thang điểm chung: 100 điểm, trong đó 90 điểm đánh giá về nội dung và 10 điểm đánh giá về hình thức trình bày.";

        this._draftJudges = Array.isArray(c?.judges) ? JSON.parse(JSON.stringify(c.judges)) : [];
        this._draftAwards = Array.isArray(c?.award_structure) && c.award_structure.length
            ? JSON.parse(JSON.stringify(c.award_structure))
            : [
                { tier: "Giải A", label: "Giải A", team_count: 5, indiv_count: 5, total_count: 10 },
                { tier: "Giải B", label: "Giải B", team_count: 10, indiv_count: 10, total_count: 20 },
                { tier: "Giải C", label: "Giải C", team_count: 15, indiv_count: 15, total_count: 30 }
            ];

        this.updateCodePreview();
        this.renderDraftJudges();
        this.renderDraftAwards();
        document.getElementById("ct-modal-contest").classList.remove("hidden");
    },

    async handleSaveContest(e) {
        e.preventDefault();
        const btn = document.getElementById("ct-mc-submit");
        btn.disabled = true;
        btn.textContent = "Đang lưu...";
        try {
            const id = document.getElementById("ct-mc-id").value;
            const file = document.getElementById("ct-mc-rulefile").files?.[0] || null;
            let fileInfo = null;
            if (file) fileInfo = await CuocThiService.uploadFile(file, "rules");

            const payload = {
                name: document.getElementById("ct-mc-name").value.trim(),
                contest_code: document.getElementById("ct-mc-code").value.trim().toUpperCase(),
                code_split_type: document.getElementById("ct-mc-split").value === "true",
                code_pad_length: parseInt(document.getElementById("ct-mc-pad").value, 10) || 2,
                btc_header_name: document.getElementById("ct-mc-btc").value.trim(),
                contest_format: document.getElementById("ct-mc-format").value,
                school_year: document.getElementById("ct-mc-year").value.trim() || "2025 - 2026",
                plan_no_academy: document.getElementById("ct-mc-plan-ac").value.trim(),
                plan_date_academy: document.getElementById("ct-mc-date-ac").value || null,
                plan_no_ministry: document.getElementById("ct-mc-plan-min").value.trim(),
                plan_date_ministry: document.getElementById("ct-mc-date-min").value || null,
                level_scope: document.getElementById("ct-mc-scope").value,
                status: document.getElementById("ct-mc-status").value,
                submit_deadline: document.getElementById("ct-mc-deadline").value || null,
                judging_date: document.getElementById("ct-mc-judging").value || null,
                ministry_quota: parseInt(document.getElementById("ct-mc-quota").value, 10) || 0,
                ministry_receiver: document.getElementById("ct-mc-receiver").value.trim() || "Cục Công tác chính trị",
                judging_method: document.getElementById("ct-mc-jmethod").value.trim(),
                score_breakdown_note: document.getElementById("ct-mc-sbreak").value.trim(),
                judges: this._draftJudges.filter(j => (j.full_name || "").trim()),
                award_structure: this._draftAwards.filter(a => (a.label || "").trim())
            };
            const tmDocId = document.getElementById("ct-mc-tmdocid").value;
            if (tmDocId) payload.tm_doc_id = tmDocId;
            if (fileInfo) {
                payload.rule_file_url = fileInfo.file_url;
                payload.rule_file_name = fileInfo.file_name;
            }

            let saved;
            if (id) saved = await CuocThiService.updateContest(id, payload, this.actor());
            else saved = await CuocThiService.createContest(payload, this.actor());

            if (saved?.id) this.activeContestId = saved.id;
            DataService?.addLog?.(this.actor(), id ? "Cập nhật Cuộc thi" : "Tạo Cuộc thi mới", `[${payload.contest_code}] ${payload.name}`);
            this.closeModal("ct-modal-contest");
            this.toast(id ? "Đã cập nhật hồ sơ Cuộc thi!" : "Đã tạo Cuộc thi mới thành công!", "success");
            await this.reloadAll();
        } catch (err) {
            this.toast(err.message, "error");
        } finally {
            btn.disabled = false;
            btn.textContent = "Lưu Cuộc thi";
        }
    },

    // =========================================================================
    // 7. XỬ LÝ MODAL TIẾP NHẬN BÀI DỰ THI & ĐÁNH MÃ SỐ
    // =========================================================================
    openEntryModal(entryId = null) {
        const c = this.getActiveContest();
        if (!c) return this.toast("Vui lòng chọn hoặc tạo cuộc thi trước.", "warning");
        const e = entryId ? this.entries.find(x => x.id === entryId) : null;

        document.getElementById("ct-me-title").innerHTML = e
            ? `<i class="fa-solid fa-pen-to-square text-amber-300 mr-1.5"></i>Cập nhật Bài dự thi`
            : `<i class="fa-solid fa-file-circle-plus text-amber-300 mr-1.5"></i>Tiếp nhận Bài dự thi — [${this.esc(c.contest_code)}]`;

        document.getElementById("ct-me-id").value = e?.id || "";
        document.getElementById("ct-me-type").value = e?.entry_type || "tap-the";
        document.getElementById("ct-me-block").value = e?.author_block || "hoc-vien";
        document.getElementById("ct-me-group").value = e?.group_name || "";
        document.getElementById("ct-me-authors").value = e?.authors_text || "";
        document.getElementById("ct-me-units").value = e?.units_text || "";
        document.getElementById("ct-me-components").value = e?.components_text || "01 quyển nội dung";
        document.getElementById("ct-me-worktitle").value = e?.work_title || "";
        document.getElementById("ct-me-screen").value = e?.screening_status || "Đạt vòng chấm";
        document.getElementById("ct-me-phone").value = e?.contact_phone || "";
        document.getElementById("ct-me-note").value = e?.note || "";
        document.getElementById("ct-me-file").value = "";

        if (e) {
            document.getElementById("ct-me-code").value = e.entry_code || "";
        } else {
            this.fillNextEntryCode();
        }
        this.onEntryTypeChange(true);

        // Gợi ý chọn nhanh đơn vị từ Tổ chức cán bộ
        const sugBox = document.getElementById("ct-me-unit-suggest");
        if (sugBox && this.orgUnits.length) {
            sugBox.innerHTML = `<select onchange="if(this.value){ const ta=document.getElementById('ct-me-units'); ta.value=(ta.value?ta.value+'\\n':'')+this.value; this.value=''; CuocThiApp.autoSuggestAuthorBlock(); }" class="w-full border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-600 bg-slate-50">
                <option value="">+ Chèn nhanh đơn vị từ Tổ chức cán bộ...</option>
                ${this.orgUnits.map(u => `<option value="${this.esc(u.name)}">${this.esc(u.name)}</option>`).join("")}
            </select>`;
        }

        document.getElementById("ct-modal-entry").classList.remove("hidden");
    },

    onEntryTypeChange(skipCodeRefresh = false) {
        const type = document.getElementById("ct-me-type").value;
        document.getElementById("ct-me-group-wrap").classList.toggle("hidden", type === "ca-nhan");
        if (!skipCodeRefresh && !document.getElementById("ct-me-id").value) {
            this.fillNextEntryCode();
        }
    },

    fillNextEntryCode() {
        const c = this.getActiveContest();
        if (!c) return;
        const type = document.getElementById("ct-me-type").value || "tap-the";
        const next = CuocThiService.getNextCodeInfo(c, this.entries, type);
        document.getElementById("ct-me-code").value = next.entry_code;
    },

    autoSuggestAuthorBlock() {
        const a = document.getElementById("ct-me-authors").value;
        const u = document.getElementById("ct-me-units").value;
        document.getElementById("ct-me-block").value = CuocThiService.detectAuthorBlock(a, u);
    },

    appendComponent(text) {
        const ta = document.getElementById("ct-me-components");
        ta.value = ta.value.trim() ? `${ta.value.trim()}\n${text}` : text;
    },

        async handleSaveEntry(e) {
        e.preventDefault();
        const c = this.getActiveContest();
        if (!c) return;
        const checkType = document.getElementById("ct-me-type").value;
        const checkAuthors = document.getElementById("ct-me-authors").value.trim();
        if (checkType === "ca-nhan" && this.countEntryAuthors({ authors_text: checkAuthors }) >= 2) {
            return this.toast("Bài dự thi có từ 2 tác giả trở lên không thể lưu ở loại Cá nhân!", "warning");
        }
        const btn = document.getElementById("ct-me-submit");
        btn.disabled = true;
        btn.textContent = "Đang lưu...";
        try {
            const id = document.getElementById("ct-me-id").value;
            const entryType = document.getElementById("ct-me-type").value;
            const entryCode = document.getElementById("ct-me-code").value.trim().toUpperCase();
            const unitsText = document.getElementById("ct-me-units").value.trim();
            const file = document.getElementById("ct-me-file").files?.[0] || null;
            let fileInfo = null;
            if (file) fileInfo = await CuocThiService.uploadFile(file, `entries/${c.contest_code || c.id}`);

            const payload = {
                contest_id: c.id,
                entry_type: entryType,
                author_block: document.getElementById("ct-me-block").value,
                entry_code: entryCode,
                seq_no: CuocThiService.extractSeqFromCode(entryCode),
                group_name: entryType === "tap-the" ? document.getElementById("ct-me-group").value.trim() : "",
                authors_text: document.getElementById("ct-me-authors").value.trim(),
                units_text: unitsText,
                primary_unit: CuocThiService.extractPrimaryUnit(unitsText),
                components_text: document.getElementById("ct-me-components").value.trim(),
                work_title: document.getElementById("ct-me-worktitle").value.trim(),
                screening_status: document.getElementById("ct-me-screen").value,
                contact_phone: document.getElementById("ct-me-phone").value.trim(),
                note: document.getElementById("ct-me-note").value.trim()
            };
            if (fileInfo) {
                payload.file_url = fileInfo.file_url;
                payload.file_name = fileInfo.file_name;
            }

            if (id) await CuocThiService.updateEntry(id, payload, this.actor());
            else await CuocThiService.createEntry(payload, this.actor());

            this.closeModal("ct-modal-entry");
            this.toast(id ? "Đã cập nhật bài dự thi!" : `Đã tiếp nhận bài dự thi (${entryCode || "chưa mã"})!`, "success");
            await this.loadActiveContestEntries();
            this.renderWorkspace();
        } catch (err) {
            this.toast(err.message, "error");
        } finally {
            btn.disabled = false;
            btn.textContent = "Lưu bài dự thi";
        }
    },

    async quickUpdateScreening(id, nextStatus) {
        try {
            await CuocThiService.updateEntry(id, { screening_status: nextStatus }, this.actor());
            const item = this.entries.find(x => x.id === id);
            if (item) item.screening_status = nextStatus;
            this.renderKPIs();
            this.toast(`Đã đổi trạng thái sơ loại → ${nextStatus}`, "success");
        } catch (err) {
            this.toast(err.message, "error");
        }
    },

    async handleBulkScreening(status) {
        const ids = [...this.selectedEntryIds];
        if (!ids.length) return;
        try {
            await CuocThiService.batchUpdateEntries(ids, { screening_status: status }, this.actor());
            this.selectedEntryIds.clear();
            this.toast(`Đã chuyển ${ids.length} bài sang "${status}"!`, "success");
            await this.loadActiveContestEntries();
            this.renderWorkspace();
        } catch (err) {
            this.toast(err.message, "error");
        }
    },

    async handleAutoAssignCodes() {
        const c = this.getActiveContest();
        if (!c) return;
        try {
            this.toast("Đang cấp mã số tự động...", "info");
            const count = await CuocThiService.assignMissingCodes(c, this.entries, this.actor());
            this.toast(`Đã cấp mã số riêng cho ${count} bài dự thi!`, "success");
            await this.loadActiveContestEntries();
            this.renderWorkspace();
        } catch (err) {
            this.toast(err.message, "error");
        }
    },

            countEntryAuthors(e) {
        const lines = String(e?.authors_text || "")
            .split(/\r?\n/)
            .map(s => s.trim())
            .filter(Boolean);
        if (lines.length >= 2) return lines.length;
        const single = lines[0] || "";
        const commaParts = single.split(/[;,]/).map(s => s.trim()).filter(s => s.split(/\s+/).length >= 2);
        return Math.max(lines.length, commaParts.length);
    },

    async quickToggleEntryType(id) {
        const e = this.entries.find(x => x.id === id);
        if (!e) return;
        const nextType = e.entry_type === "tap-the" ? "ca-nhan" : "tap-the";
        const authorCount = this.countEntryAuthors(e);

        if (nextType === "ca-nhan" && authorCount >= 2) {
            return this.toast(`Bài ${e.entry_code || ""} có ${authorCount} tác giả, không thể chuyển sang Cá nhân. Hãy bấm Sửa và giữ lại 01 tác giả nếu cần đổi.`, "warning");
        }
        if (nextType === "tap-the" && authorCount === 1) {
            const firstLine = String(e.group_name || e.authors_text || "").trim();
            const looksOrg = /^(Nhóm|Tập thể|Khoa|Phòng|Chi đoàn|Liên chi|Cơ quan|CLB|Câu lạc bộ|Đội|Ban|Viện|Trung tâm)/i.test(firstLine);
            if (!looksOrg && !confirm(`Bài ${e.entry_code || ""} hiện chỉ có 01 tác giả ("${firstLine}"). Vẫn muốn chuyển sang Tập thể?`)) {
                return;
            }
        }

        const patch = { entry_type: nextType };
        if (nextType === "ca-nhan") {
            if (!e.authors_text && e.group_name) patch.authors_text = e.group_name;
            patch.group_name = "";
        }
        try {
            await CuocThiService.updateEntry(id, patch, this.actor());
            Object.assign(e, patch);
            this.renderWorkspace();
            this.toast(`Đã chuyển bài ${e.entry_code || ""} sang ${nextType === "ca-nhan" ? "Cá nhân" : "Tập thể"}.`, "success");
        } catch (err) { this.toast(err.message, "error"); }
    },

    async handleBulkChangeType(nextType) {
        const ids = [...this.selectedEntryIds];
        if (!ids.length) return;

        let validIds = ids;
        let skipped = 0;
        if (nextType === "ca-nhan") {
            const selectedRows = this.entries.filter(x => ids.includes(x.id));
            validIds = selectedRows.filter(x => this.countEntryAuthors(x) < 2).map(x => x.id);
            skipped = ids.length - validIds.length;
            if (!validIds.length) {
                return this.toast(`Cả ${ids.length} bài đang chọn đều có từ 2 tác giả trở lên, không thể chuyển sang Cá nhân!`, "warning");
            }
        }

        const patch = nextType === "ca-nhan" ? { entry_type: "ca-nhan", group_name: "" } : { entry_type: "tap-the" };
        try {
            await CuocThiService.batchUpdateEntries(validIds, patch, this.actor());
            this.selectedEntryIds.clear();
            const skipNote = skipped > 0 ? ` (đã giữ nguyên ${skipped} bài nhiều tác giả ở loại Tập thể)` : "";
            this.toast(`Đã chuyển ${validIds.length} bài sang ${nextType === "ca-nhan" ? "Cá nhân" : "Tập thể"}${skipNote}!`, "success");
            await this.loadActiveContestEntries();
            this.renderWorkspace();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async handleAutoClassifyTypes() {
        if (!this.entries.length) return;
        const toIndiv = [];
        const toTeam = [];
        this.entries.forEach(e => {
            const uniqLines = [...new Set(`${e.group_name || ""}\n${e.authors_text || ""}`.split(/\r?\n/).map(s => s.trim()).filter(Boolean))];
            const detected = CuocThiService.inferEntryType(uniqLines.join("\n"), e.units_text || "", null);
            if (detected !== e.entry_type) {
                if (detected === "ca-nhan") toIndiv.push(e);
                else toTeam.push(e);
            }
        });
        if (!toIndiv.length && !toTeam.length) {
            return this.toast("Toàn bộ danh sách đã đúng loại Tập thể / Cá nhân!", "info");
        }
        if (!confirm(`Phát hiện ${toIndiv.length} bài chỉ có 01 tác giả (chuyển sang Cá nhân) và ${toTeam.length} bài nhiều tác giả/tổ chức (chuyển sang Tập thể).\nÁp dụng cập nhật hàng loạt ngay?`)) return;
        try {
            if (toIndiv.length) {
                await CuocThiService.batchUpdateEntries(toIndiv.map(x => x.id), { entry_type: "ca-nhan", group_name: "" }, this.actor());
            }
            if (toTeam.length) {
                await CuocThiService.batchUpdateEntries(toTeam.map(x => x.id), { entry_type: "tap-the" }, this.actor());
            }
            this.toast(`Đã tự động phân loại lại ${toIndiv.length + toTeam.length} bài dự thi!`, "success");
            await this.loadActiveContestEntries();
            this.renderWorkspace();
        } catch (err) { this.toast(err.message, "error"); }
    },

    // =========================================================================
    // 8. NHẬP HÀNG LOẠT WORD / EXCEL / DÁN
    // =========================================================================
    openImportModal() {
        const c = this.getActiveContest();
        if (!c) return this.toast("Vui lòng chọn cuộc thi trước.", "warning");
        this._importPreview = [];
        document.getElementById("ct-imp-file").value = "";
        document.getElementById("ct-imp-paste").value = "";
        document.getElementById("ct-imp-save").disabled = true;
        document.getElementById("ct-imp-preview").innerHTML = `<div class="p-6 text-center text-slate-400 italic">Chọn tệp Word(.docx), Excel (.xlsx/.csv) hoặc dán bảng để xem trước.</div>`;
        document.getElementById("ct-modal-import").classList.remove("hidden");
    },

    async handleImportFileSelect(ev) {
        const file = ev.target.files?.[0];
        if (!file) return;
        try {
            const parsed = await CuocThiService.parseImportFile(file);
            this._importPreview = parsed;
            this.renderImportPreview();
        } catch (err) {
            this.toast(err.message, "error");
        }
    },

    handleImportPaste() {
        const txt = document.getElementById("ct-imp-paste").value;
        if (!txt.trim()) return this.toast("Chưa có dữ liệu dán.", "warning");
        this._importPreview = CuocThiService.parsePastedText(txt);
        this.renderImportPreview();
    },

    renderImportPreview() {
        const box = document.getElementById("ct-imp-preview");
        const saveBtn = document.getElementById("ct-imp-save");
        const list = this._importPreview;
        if (!list.length) {
            box.innerHTML = `<div class="p-5 text-center text-rose-600 font-bold">Không bóc tách được dòng bài dự thi nào. Hãy kiểm tra đúng định dạng bảng.</div>`;
            saveBtn.disabled = true;
            return;
        }
        const tt = list.filter(x => x.entry_type === "tap-the").length;
        const cn = list.filter(x => x.entry_type === "ca-nhan").length;
        saveBtn.disabled = false;
        saveBtn.textContent = `Lưu ${list.length} bài dự thi lên hệ thống`;

        box.innerHTML = `
        <div class="bg-emerald-50 px-3 py-2 border-b border-emerald-200 font-bold text-emerald-800">
            Đã nhận diện ${list.length} bài dự thi (${tt} tập thể/nhóm • ${cn} cá nhân). Xem trước 15 dòng đầu:
        </div>
        <div class="overflow-x-auto max-h-64">
            <table class="w-full text-left border-collapse text-[11px]">
                <thead class="bg-slate-50 border-b font-extrabold text-slate-500 uppercase">
                    <tr><th class="p-2">#</th><th class="p-2">Loại</th><th class="p-2">Mã số</th><th class="p-2">Tác giả / Nhóm</th><th class="p-2">Đơn vị</th><th class="p-2">Thành phần</th></tr>
                </thead>
                <tbody>
                    ${list.slice(0, 15).map((r, i) => `
                    <tr class="border-b border-slate-100">
                        <td class="p-2">${i + 1}</td>
                        <td class="p-2 font-bold ${r.entry_type === "tap-the" ? "text-[#C8102E]" : "text-[#005BAA]"}">${r.entry_type === "tap-the" ? "Tập thể" : "Cá nhân"}</td>
                        <td class="p-2 font-mono">${this.esc(r.entry_code || "(Tự cấp)")}</td>
                        <td class="p-2 whitespace-pre-line">${r.group_name ? `<strong>${this.esc(r.group_name)}</strong><br>` : ""}${this.esc(r.authors_text)}</td>
                        <td class="p-2 whitespace-pre-line">${this.esc(r.units_text)}</td>
                        <td class="p-2 whitespace-pre-line">${this.esc(r.components_text)}</td>
                    </tr>`).join("")}
                </tbody>
            </table>
        </div>`;
    },

    async handleCommitImport() {
        const c = this.getActiveContest();
        if (!c || !this._importPreview.length) return;
        const autoCode = document.getElementById("ct-imp-autocode").checked;
        const btn = document.getElementById("ct-imp-save");
        btn.disabled = true;
        btn.textContent = "Đang lưu lên Supabase...";
        try {
            const working = this.entries.map(e => ({ ...e }));
            const rowsToInsert = this._importPreview.map(r => {
                let code = r.entry_code;
                let seq = CuocThiService.extractSeqFromCode(code);
                if (!code && autoCode) {
                    const next = CuocThiService.getNextCodeInfo(c, working, r.entry_type);
                    code = next.entry_code;
                    seq = next.seq_no;
                }
                const row = { ...r, contest_id: c.id, entry_code: code, seq_no: seq };
                working.push(row);
                return row;
            });

            const count = await CuocThiService.batchCreateEntries(rowsToInsert, this.actor());
            DataService?.addLog?.(this.actor(), "Nhập hàng loạt bài dự thi", `[${c.contest_code}] ${count} bài`);
            this.closeModal("ct-modal-import");
            this.toast(`Đã nhập thành công ${count} bài dự thi!`, "success");
            await this.loadActiveContestEntries();
            this.renderWorkspace();
        } catch (err) {
            this.toast(err.message, "error");
        } finally {
            btn.disabled = false;
        }
    },

    // =========================================================================
    // 9. LIÊN THÔNG THAM MƯU, LỊCH TUẦN & XUẤT MẪU 01 / MẪU 02
    // =========================================================================
    async openPullPlanModal() {
        const modal = document.getElementById("ct-modal-pull-plan");
        const body = document.getElementById("ct-pull-plan-body");
        modal.classList.remove("hidden");
        body.innerHTML = `<div class="py-6 text-center text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang đọc kế hoạch từ Bộ phận Tham mưu...</div>`;
        try {
            const docs = await CuocThiService.fetchThamMuuPlans(true);
            if (!docs.length) {
                body.innerHTML = `<div class="py-6 text-center text-slate-400 italic">Chưa tìm thấy văn bản Kế hoạch nào bên Tham mưu.</div>`;
                return;
            }
            this._tmPlansCache = docs;
            body.innerHTML = docs.map((d, idx) => `
            <div class="p-3 rounded-xl border border-slate-200 hover:border-[#005BAA] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <div class="font-extrabold text-slate-800">${this.esc(d.title)}</div>
                    <div class="text-[11px] text-slate-500 mt-0.5">
                        <span class="font-mono font-bold text-[#005BAA]">${this.esc(d.doc_code || "Chưa cấp số")}</span>
                        • ${this.esc(d.doc_type || "Văn bản")}
                        • Ngày: ${this.fmtDate(d.issue_date)}
                        ${d.deadline ? `• Hạn: ${this.fmtDate(d.deadline)}` : ""}
                    </div>
                </div>
                <button type="button" onclick="CuocThiApp.initContestFromThamMuu(${idx})" class="shrink-0 px-3 py-1.5 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] text-white font-extrabold text-[11px]">
                    Khởi tạo cuộc thi
                </button>
            </div>`).join("");
        } catch (err) {
            body.innerHTML = `<div class="p-4 rounded-xl bg-rose-50 text-rose-700">${this.esc(err.message)}</div>`;
        }
    },

    initContestFromThamMuu(idx) {
        const d = this._tmPlansCache?.[idx];
        if (!d) return;
        this.closeModal("ct-modal-pull-plan");
        this.openContestModal(null, {
            tm_doc_id: d.id,
            name: d.title,
            plan_no_academy: d.doc_code || "",
            plan_date_academy: d.issue_date || "",
            submit_deadline: d.deadline || ""
        });
    },

    openSendDraftModal() {
        const c = this.getActiveContest();
        document.getElementById("ct-sd-date").value = CuocThiService._todayISO();
        document.getElementById("ct-sd-title").value = c ? `Kế hoạch tổ chức Cuộc thi “${c.name}”` : "";
        document.getElementById("ct-sd-file").value = "";
        document.getElementById("ct-sd-note").value = "";
        const sel = document.getElementById("ct-sd-contest");
        sel.innerHTML = `<option value="">-- Không gắn cuộc thi cụ thể --</option>` +
            this.contests.map(x => `<option value="${x.id}" ${x.id === c?.id ? "selected" : ""}>[${this.esc(x.contest_code)}] ${this.esc(x.name)}</option>`).join("");
        document.getElementById("ct-modal-send-draft").classList.remove("hidden");
    },

    async handleSendDraft(e) {
        e.preventDefault();
        const btn = document.getElementById("ct-sd-submit");
        btn.disabled = true;
        btn.textContent = "Đang gửi...";
        try {
            await CuocThiService.sendDraftToThamMuu({
                docType: document.getElementById("ct-sd-type").value,
                issueDate: document.getElementById("ct-sd-date").value,
                title: document.getElementById("ct-sd-title").value.trim(),
                contestId: document.getElementById("ct-sd-contest").value || null,
                file: document.getElementById("ct-sd-file").files?.[0] || null,
                note: document.getElementById("ct-sd-note").value.trim()
            }, this.actor());
            this.closeModal("ct-modal-send-draft");
            this.toast("Đã gửi dự thảo sang Bộ phận Tham mưu chờ cấp số!", "success");
            await this.reloadAll();
        } catch (err) {
            this.toast(err.message, "error");
        } finally {
            btn.disabled = false;
            btn.textContent = "Gửi xin số";
        }
    },

    async handleSyncPlanNo(contestId) {
        const c = this.contests.find(x => x.id === contestId);
        if (!c) return;
        try {
            const res = await CuocThiService.syncPlanNumberFromThamMuu(c, this.actor());
            if (res.updated) {
                this.toast(`Đã đồng bộ số Kế hoạch mới: ${res.doc_code}!`, "success");
                await this.reloadAll();
            } else {
                this.toast(res.message, "info");
            }
        } catch (err) {
            this.toast(err.message, "error");
        }
    },

    handleExportMẫu01(onlyQualified = false) {
        const c = this.getActiveContest();
        if (!c) return;
        CuocThiService.exportStatisticsWord(c, this.entries, { onlyQualified });
        this.toast("Đã xuất Bảng Thống kê bài dự thi (.docx)!", "success");
    },

    async openProposalModal(contestId) {
        const c = this.contests.find(x => x.id === contestId) || this.getActiveContest();
        if (!c) return this.toast("Vui lòng chọn cuộc thi.", "warning");
        if (c.id !== this.activeContestId) {
            this.activeContestId = c.id;
            await this.loadActiveContestEntries();
        }
        const cfg = { ...CuocThiService.DEFAULT_REPORT_CONFIG, ...(c.report_config || {}) };
        const autoCbgv = this.entries.filter(e => e.author_block === "can-bo-gv" || e.author_block === "lien-quan").length;
        const autoHv = this.entries.filter(e => e.author_block === "hoc-vien").length;

        document.getElementById("ct-mp-cid").value = c.id;
        document.getElementById("ct-mp-total").value = c.total_received_raw > 0 ? String(c.total_received_raw) : String(this.entries.length);
        document.getElementById("ct-mp-cbgv").value = c.raw_cbgv_count > 0 ? String(c.raw_cbgv_count) : String(autoCbgv);
        document.getElementById("ct-mp-hv").value = c.raw_hv_count > 0 ? String(c.raw_hv_count) : String(autoHv);
        document.getElementById("ct-mp-recipient").value = cfg.recipient;
        document.getElementById("ct-mp-date").value = CuocThiService._todayISO();
        document.getElementById("ct-mp-strength").value = cfg.eval_strengths;
        document.getElementById("ct-mp-weak").value = cfg.eval_weaknesses;
        document.getElementById("ct-mp-stitle").value = cfg.standing_signer_title;
        document.getElementById("ct-mp-sname").value = cfg.standing_signer_name;

        document.getElementById("ct-modal-proposal").classList.remove("hidden");
    },

    async handleExportProposal(e) {
        e.preventDefault();
        const cid = document.getElementById("ct-mp-cid").value;
        const c = this.contests.find(x => x.id === cid) || this.getActiveContest();
        if (!c) return;

        const custom = {
            reportDate: document.getElementById("ct-mp-date").value,
            totalReceivedText: document.getElementById("ct-mp-total").value.trim(),
            cbgvCountText: document.getElementById("ct-mp-cbgv").value.trim(),
            hvCountText: document.getElementById("ct-mp-hv").value.trim(),
            recipient: document.getElementById("ct-mp-recipient").value.trim(),
            eval_strengths: document.getElementById("ct-mp-strength").value.trim(),
            eval_weaknesses: document.getElementById("ct-mp-weak").value.trim(),
            standing_signer_title: document.getElementById("ct-mp-stitle").value.trim(),
            standing_signer_name: document.getElementById("ct-mp-sname").value.trim()
        };

        // Lưu lại cấu hình báo cáo cho cuộc thi
        const nextCfg = { ...(c.report_config || {}), ...custom };
        try {
            await CuocThiService.updateContest(c.id, { report_config: nextCfg }, this.actor());
            c.report_config = nextCfg;
        } catch {}

        CuocThiService.exportEvaluationProposalWord(c, this.entries, custom);
        this.closeModal("ct-modal-proposal");
        this.toast("Đã xuất Báo cáo đề xuất đánh giá!", "success");
    },

    openScheduleModal(contestId) {
        const c = this.contests.find(x => x.id === contestId) || this.getActiveContest();
        if (!c) return;
        document.getElementById("ct-ms-title").value = `Họp Ban Giám khảo chấm bài Cuộc thi “${c.name}”`;
        document.getElementById("ct-ms-date").value = c.judging_date || c.submit_deadline || CuocThiService._todayISO();
        document.getElementById("ct-modal-schedule").classList.remove("hidden");
    },

    handlePushSchedule(e) {
        e.preventDefault();
        try {
            CuocThiService.pushMilestoneToSchedule({
                title: document.getElementById("ct-ms-title").value.trim(),
                date: document.getElementById("ct-ms-date").value,
                time: document.getElementById("ct-ms-time").value,
                location: document.getElementById("ct-ms-loc").value.trim(),
                host: document.getElementById("ct-ms-host").value.trim()
            }, this.actor());
            this.closeModal("ct-modal-schedule");
            this.toast("Đã đưa mốc Cuộc thi lên Lịch tuần chung!", "success");
        } catch (err) {
            this.toast(err.message, "error");
        }
    },

    // =========================================================================
    // 10. XÓA MỀM / KHÔI PHỤC / XÓA VĨNH VIỄN
    // =========================================================================
    async handleSoftDeleteContest(id) {
        if (!confirm("Chuyển cuộc thi này vào Thùng rác an toàn?")) return;
        try {
            await CuocThiService.softDeleteContest(id, this.actor());
            this.toast("Đã chuyển cuộc thi vào Thùng rác.", "info");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async handleRestoreContest(id) {
        try {
            await CuocThiService.restoreContest(id);
            this.toast("Đã khôi phục cuộc thi!", "success");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async handleHardDeleteContest(id) {
        if (!this.canLeadAction()) return this.toast("Chỉ Phụ trách chính / Admin mới được xóa vĩnh viễn.", "warning");
        if (!confirm("Xóa vĩnh viễn cuộc thi này và toàn bộ bài dự thi bên trong? Không thể khôi phục!")) return;
        try {
            await CuocThiService.hardDeleteContest(id);
            this.toast("Đã xóa vĩnh viễn cuộc thi.", "info");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async handleSoftDeleteEntries(ids) {
        if (!ids?.length) return;
        if (!confirm(`Chuyển ${ids.length} bài dự thi vào Thùng rác an toàn?`)) return;
        try {
            await CuocThiService.softDeleteEntries(ids, this.actor());
            this.selectedEntryIds.clear();
            this.toast(`Đã chuyển ${ids.length} bài vào Thùng rác.`, "info");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

        async handleRestoreEntries(ids) {
        if (!ids?.length) return;
        try {
            await CuocThiService.restoreEntries(ids);
            this.toast(`Đã khôi phục ${ids.length} bài dự thi!`, "success");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async handleHardDeleteEntries(ids) {
        if (!this.canLeadAction()) return this.toast("Chỉ Phụ trách chính / Admin mới được xóa vĩnh viễn.", "warning");
        if (!ids?.length) return;
        if (!confirm(`Xóa vĩnh viễn ${ids.length} bài dự thi khỏi cơ sở dữ liệu? Không thể khôi phục!`)) return;
        try {
            await CuocThiService.hardDeleteEntries(ids);
            this.toast(`Đã xóa vĩnh viễn ${ids.length} bài dự thi.`, "info");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async handleRestoreAllTrash() {
        const total = this.deletedContests.length + this.deletedEntries.length;
        if (!total) return;
        if (!confirm(`Khôi phục toàn bộ ${total} mục đang nằm trong Thùng rác?`)) return;
        try {
            for (const c of this.deletedContests) {
                await CuocThiService.restoreContest(c.id);
            }
            if (this.deletedEntries.length) {
                await CuocThiService.restoreEntries(this.deletedEntries.map(e => e.id));
            }
            this.toast(`Đã khôi phục toàn bộ ${total} mục từ Thùng rác!`, "success");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async handleEmptyTrash() {
        if (!this.canLeadAction()) return this.toast("Chỉ Phụ trách chính / Admin mới được dọn sạch Thùng rác.", "warning");
        const total = this.deletedContests.length + this.deletedEntries.length;
        if (!total) return;
        if (!confirm(`Dọn sạch vĩnh viễn toàn bộ ${total} mục trong Thùng rác? Hành động này không thể hoàn tác!`)) return;
        try {
            if (this.deletedEntries.length) {
                await CuocThiService.hardDeleteEntries(this.deletedEntries.map(e => e.id));
            }
            for (const c of this.deletedContests) {
                await CuocThiService.hardDeleteContest(c.id);
            }
            this.toast("Đã dọn sạch Thùng rác an toàn!", "info");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    // =========================================================================
    // 11. TỰ ĐỘNG GẮN GỌN VÀO TAB "CHỨC NĂNG CHUYÊN MÔN" (#view-specialty)
    // =========================================================================
    installHooks() {
        if (this._hooksInstalled) return;
        this._hooksInstalled = true;

        const tryMount = () => {
            const host = document.getElementById("view-specialty");
            if (!host) return;
            // Đảm bảo không bị chèn ra ngoài #view-specialty và chỉ dựng lại khi khung bị ghi đè
            if (!host.querySelector("#ct-workspace")) {
                this.mount();
            }
        };

        // Bọc các hàm chuyển tab / dựng khu chuyên môn của ModuleApp (nếu có)
        if (typeof ModuleApp !== "undefined") {
            ["renderSpecialty", "renderSpecialtyPlaceholder", "switchView", "switchMainTab", "showView"].forEach(fnName => {
                if (typeof ModuleApp[fnName] !== "function") return;
                const orig = ModuleApp[fnName];
                ModuleApp[fnName] = function () {
                    const out = orig.apply(this, arguments);
                    const host = document.getElementById("view-specialty");
                    if (host && !host.classList.contains("hidden")) {
                        tryMount();
                    }
                    return out;
                };
            });
        }

        // Giám sát thuộc tính class trên #view-specialty để tự mount ngay khi mở tab Chức năng chuyên môn
        const attachObserver = () => {
            const host = document.getElementById("view-specialty");
            if (!host) return;
            if (!host.classList.contains("hidden")) tryMount();

            const obs = new MutationObserver(() => {
                if (!host.classList.contains("hidden") && !host.querySelector("#ct-workspace")) {
                    tryMount();
                }
            });
            obs.observe(host, { attributes: true, attributeFilter: ["class"], childList: true });
        };

        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", () => setTimeout(attachObserver, 80));
        } else {
            setTimeout(attachObserver, 80);
        }
    }
};

CuocThiApp.installHooks();
