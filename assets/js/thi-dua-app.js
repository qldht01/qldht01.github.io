/* ==========================================================================
   KHÔNG GIAN CHUYÊN MÔN: BỘ PHẬN THI ĐUA, KHEN THƯỞNG (CHẶNG 1)
   File: assets/js/thi-dua-app.js
   ========================================================================== */

const ThiDuaApp = {
    mounted: false,
    loading: false,
    activeTab: "ranking", // ranking | awards | trash

    // Dữ liệu Supabase
    orgUnits: [],
    periods: [],
    deletedPeriods: [],
    entries: [],
    deletedEntries: [],
    campaigns: [],
    deletedCampaigns: [],
    nominees: [],
    deletedNominees: [],

    // Trạng thái Tab 1: Thi đua
    selectedPeriodId: null,
    rankingMode: "board", // board | log
    rankingGroupFilter: "ALL",
    rankingSearch: "",
    rankingSort: { field: "total", dir: "desc" },
    entrySort: { field: "entry_date", dir: "desc" },
    entryPage: 1,
    entryPageSize: 20,
    selectedEntryIds: new Set(),

    // Trạng thái Tab 2: Khen thưởng
    selectedCampaignId: null,
    nomineeTypeFilter: "ALL",
    nomineeStatusFilter: "ALL",
    nomineeSearch: "",
    nomineeSort: { field: "created_at", dir: "desc" },
    nomineePage: 1,
    nomineePageSize: 20,
    selectedNomineeIds: new Set(),

    // Bộ đệm nhập file
    importPreviewRows: [],

    canLeadAction() {
        return !!(ModuleApp.isSupervisor || (ModuleApp.currentAssignment && ModuleApp.currentAssignment.level === "lead"));
    },

    canWrite() {
        return this.canLeadAction() || (typeof ModuleApp.can === "function" && (ModuleApp.can("create_task") || ModuleApp.can("update_progress")));
    },

    esc(s) {
        return String(s ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    fmtDate(iso) {
        if (!iso) return "—";
        if (typeof UI !== "undefined" && typeof UI.formatDateVN === "function") return UI.formatDateVN(iso);
        const [y, m, d] = String(iso).slice(0, 10).split("-");
        return d && m && y ? `${d}/${m}/${y}` : iso;
    },

    toast(msg, type = "info") {
        if (typeof UI !== "undefined" && typeof UI.toast === "function") UI.toast(msg, type);
        else alert(msg);
    },

    // =========================================================================
    // KHỞI TẠO & MÓC NỐI VÀO #view-specialty
    // =========================================================================
    async mount() {
        const host = document.getElementById("view-specialty");
        if (!host) return;
        this.renderShell(host);
        this.ensureModals();
        await this.reloadAll();
    },

    renderShell(host) {
        host.innerHTML = `
        <div id="td-workspace" class="space-y-4">
            <!-- Banner chuyên môn -->
            <div class="bg-gradient-to-r from-[#B45309] via-[#D97706] to-[#EA580C] rounded-2xl p-4 sm:p-5 text-white shadow-md flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div>
                    <div class="text-[11px] font-bold uppercase tracking-wider text-amber-100 flex items-center gap-1.5">
                        <i class="fa-solid fa-award"></i> Bộ phận Thi đua, khen thưởng • Văn phòng Đoàn Học viện
                    </div>
                    <h2 class="text-base sm:text-lg font-black tracking-tight uppercase mt-0.5">Không gian Nghiệp vụ Thi đua – Khen thưởng</h2>
                    <p class="text-xs text-amber-50/90 mt-0.5">Chấm điểm xếp hạng Liên chi đoàn / Chi đoàn / CLB, thẩm định hồ sơ khen thưởng và cấp số -QĐ/ĐTN nối tiếp Sổ chung.</p>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    ${this.canWrite() ? `
                    <button onclick="ThiDuaApp.openScoreEntryModal()" class="px-3.5 py-2 rounded-xl bg-white text-[#B45309] hover:bg-amber-50 text-xs font-extrabold shadow-sm transition">
                        <i class="fa-solid fa-plus-minus mr-1.5"></i>Chấm cộng / trừ điểm
                    </button>
                    <button onclick="ThiDuaApp.openNomineeModal()" class="px-3.5 py-2 rounded-xl bg-slate-900/25 hover:bg-slate-900/40 border border-white/25 text-white text-xs font-extrabold transition">
                        <i class="fa-solid fa-medal mr-1.5"></i>+ Đề nghị Khen thưởng
                    </button>` : ""}
                    <button onclick="ThiDuaApp.reloadAll()" title="Đồng bộ dữ liệu mới nhất" class="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition">
                        <i class="fa-solid fa-rotate"></i>
                    </button>
                </div>
            </div>

            <!-- 4 Thẻ KPI -->
            <div id="td-kpi-bar" class="grid grid-cols-2 lg:grid-cols-4 gap-3"></div>

            <!-- Khu vực Tab chính -->
            <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div id="td-tabs-bar" class="px-3 sm:px-5 pt-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap gap-1.5"></div>
                <div id="td-tab-body" class="p-4 sm:p-5"></div>
            </div>
        </div>`;
    },

    async reloadAll() {
        this.loading = true;
        const body = document.getElementById("td-tab-body");
        if (body) {
            body.innerHTML = `<div class="py-12 text-center text-xs text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Đang đồng bộ dữ liệu Thi đua – Khen thưởng từ Supabase...</div>`;
        }
        try {
            const [orgs, allPeriods, allEntries, allCampaigns, allNominees] = await Promise.all([
                ThiDuaService.fetchOrgUnitsFromToChuc(),
                ThiDuaService.fetchScorePeriods(true),
                ThiDuaService.fetchScoreEntries(true),
                ThiDuaService.fetchAwardCampaigns(true),
                ThiDuaService.fetchAwardNominees(true)
            ]);

            this.orgUnits = orgs;
            this.periods = allPeriods.filter(x => !x.deleted_at);
            this.deletedPeriods = allPeriods.filter(x => !!x.deleted_at);
            this.entries = allEntries.filter(x => !x.deleted_at);
            this.deletedEntries = allEntries.filter(x => !!x.deleted_at);
            this.campaigns = allCampaigns.filter(x => !x.deleted_at);
            this.deletedCampaigns = allCampaigns.filter(x => !!x.deleted_at);
            this.nominees = allNominees.filter(x => !x.deleted_at);
            this.deletedNominees = allNominees.filter(x => !!x.deleted_at);

            if (!this.periods.some(p => p.id === this.selectedPeriodId)) {
                this.selectedPeriodId = this.periods[0]?.id || null;
            }
            if (!this.campaigns.some(c => c.id === this.selectedCampaignId)) {
                this.selectedCampaignId = this.campaigns[0]?.id || null;
            }

            this.loading = false;
            this.renderKPIs();
            this.renderTabsBar();
            this.renderActiveTab();
        } catch (err) {
            this.loading = false;
            console.error(err);
            if (body) {
                body.innerHTML = `<div class="py-10 text-center text-xs text-rose-600 font-semibold"><i class="fa-solid fa-triangle-exclamation mr-1"></i>${this.esc(err.message)}</div>`;
            }
            this.toast("Chưa tải được dữ liệu bảng td_* trên Supabase. Kiểm tra lại Bước 1 SQL!", "error");
        }
    },

    renderKPIs() {
        const bar = document.getElementById("td-kpi-bar");
        if (!bar) return;
        const activePeriod = this.periods.find(p => p.id === this.selectedPeriodId);
        const periodEntries = activePeriod ? this.entries.filter(e => e.period_id === activePeriod.id) : [];
        const issuedCampaigns = this.campaigns.filter(c => !!c.decision_no).length;
        const approvedNominees = this.nominees.filter(n => n.status === "Đã duyệt").length;

        bar.innerHTML = `
            <div class="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
                <div class="text-[11px] font-bold text-slate-500 uppercase">Đơn vị đồng bộ (Tổ chức)</div>
                <div class="text-2xl font-black text-[#B45309] mt-1">${this.orgUnits.length}</div>
                <div class="text-[11px] text-slate-400 mt-0.5">LCĐ, Chi đoàn, CLB đang hoạt động</div>
            </div>
            <div class="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
                <div class="text-[11px] font-bold text-slate-500 uppercase">Đợt Thi đua</div>
                <div class="text-2xl font-black text-blue-700 mt-1">${this.periods.length} <span class="text-sm font-bold text-slate-400">/ ${periodEntries.length} lượt</span></div>
                <div class="text-[11px] text-slate-400 mt-0.5 truncate">${activePeriod ? this.esc(activePeriod.name) : "Chưa tạo đợt chấm"}</div>
            </div>
            <div class="bg-white rounded-2xl border border-amber-200 bg-amber-50/40 p-3.5 shadow-sm">
                <div class="text-[11px] font-bold text-amber-800 uppercase">Đợt & Hồ sơ Khen thưởng</div>
                <div class="text-2xl font-black text-amber-600 mt-1">${this.campaigns.length} <span class="text-sm font-bold text-amber-700/70">/ ${this.nominees.length} HS</span></div>
                <div class="text-[11px] text-amber-700/80 mt-0.5">Đã duyệt chính thức: ${approvedNominees} hồ sơ</div>
            </div>
            <div class="bg-white rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3.5 shadow-sm">
                <div class="text-[11px] font-bold text-emerald-800 uppercase">QĐ Khen thưởng</div>
                <div class="text-2xl font-black text-emerald-700 mt-1">${issuedCampaigns}</div>
                <div class="text-[11px] text-emerald-700/80 mt-0.5">Đã nối tiếp vào Sổ Quyết định chung</div>
            </div>`;
    },

    renderTabsBar() {
        const bar = document.getElementById("td-tabs-bar");
        if (!bar) return;
        const trashCount = this.deletedPeriods.length + this.deletedEntries.length + this.deletedCampaigns.length + this.deletedNominees.length;
        const tabs = [
            { id: "ranking", icon: "fa-ranking-star", label: "1. Chấm điểm Thi đua & Xếp hạng", count: this.periods.length },
            { id: "awards", icon: "fa-medal", label: "2. Đợt & Hồ sơ Khen thưởng", count: this.nominees.length },
            { id: "trash", icon: "fa-trash-arrow-up", label: "3. Thùng rác an toàn", count: trashCount }
        ];
        bar.innerHTML = tabs.map(t => {
            const active = this.activeTab === t.id;
            return `
            <button onclick="ThiDuaApp.switchTab('${t.id}')"
                    class="px-3.5 py-2.5 text-xs font-extrabold rounded-t-xl border-b-2 transition flex items-center gap-2 ${active ? "bg-white text-[#B45309] border-[#D97706]" : "text-slate-500 border-transparent hover:text-slate-800 hover:bg-white/60"}">
                <i class="fa-solid ${t.icon}"></i>
                <span>${t.label}</span>
                <span class="px-1.5 py-0.5 rounded-full text-[10px] ${active ? "bg-amber-100 text-[#B45309]" : "bg-slate-200/80 text-slate-600"}">${t.count}</span>
            </button>`;
        }).join("");
    },

    switchTab(tabId) {
        this.activeTab = tabId;
        this.renderTabsBar();
        this.renderActiveTab();
    },

    renderActiveTab() {
        const body = document.getElementById("td-tab-body");
        if (!body) return;
        if (this.activeTab === "ranking") this._renderRankingTab(body);
        else if (this.activeTab === "awards") this._renderAwardsTab(body);
        else this._renderTrashTab(body);
    },

    // =========================================================================
    // TAB 1: CHẤM ĐIỂM THI ĐUA & XẾP HẠNG
    // =========================================================================
    computeRankings(period) {
        if (!period) return [];
        const base = Number(period.base_score ?? 100);
        const map = new Map();

        // Nạp sẵn toàn bộ đơn vị từ Tổ chức cán bộ
        this.orgUnits.forEach(u => {
            map.set(u.name.toLowerCase(), {
                unit_name: u.name,
                unit_group: u.unit_group,
                base,
                bonus: 0,
                penalty: 0,
                entries: []
            });
        });

        // Cộng dồn bút toán trong đợt
        this.entries.filter(e => e.period_id === period.id).forEach(e => {
            const key = (e.unit_name || "").trim().toLowerCase();
            if (!key) return;
            if (!map.has(key)) {
                map.set(key, {
                    unit_name: e.unit_name.trim(),
                    unit_group: e.unit_group || "Khác",
                    base,
                    bonus: 0,
                    penalty: 0,
                    entries: []
                });
            }
            const item = map.get(key);
            const pts = Math.abs(Number(e.points || 0));
            if (e.entry_type === "tru") item.penalty += pts;
            else item.bonus += pts;
            item.entries.push(e);
        });

        const arr = [...map.values()].map(r => {
            const total = Math.round((r.base + r.bonus - r.penalty) * 100) / 100;
            return {
                ...r,
                bonus: Math.round(r.bonus * 100) / 100,
                penalty: Math.round(r.penalty * 100) / 100,
                total,
                rankInfo: ThiDuaService.getRankClassification(total, base)
            };
        });

        // Tính hạng chuẩn theo tổng điểm giảm dần
        const sortedForRank = [...arr].sort((a, b) => b.total - a.total || b.bonus - a.bonus || a.unit_name.localeCompare(b.unit_name, "vi"));
        sortedForRank.forEach((item, idx) => { item.rank = idx + 1; });

        return arr;
    },

    sortIcon(sortObj, field) {
        if (sortObj.field !== field) return `<i class="fa-solid fa-sort text-slate-300 ml-1"></i>`;
        return sortObj.dir === "asc"
            ? `<i class="fa-solid fa-sort-up text-[#D97706] ml-1"></i>`
            : `<i class="fa-solid fa-sort-down text-[#D97706] ml-1"></i>`;
    },

    toggleRankingSort(field) {
        if (this.rankingSort.field === field) {
            this.rankingSort.dir = this.rankingSort.dir === "asc" ? "desc" : "asc";
        } else {
            this.rankingSort = { field, dir: field === "unit_name" ? "asc" : "desc" };
        }
        this.renderActiveTab();
    },

    toggleEntrySort(field) {
        if (this.entrySort.field === field) {
            this.entrySort.dir = this.entrySort.dir === "asc" ? "desc" : "asc";
        } else {
            this.entrySort = { field, dir: field === "entry_date" ? "desc" : "asc" };
        }
        this.renderActiveTab();
    },

    _renderRankingTab(body) {
        const period = this.periods.find(p => p.id === this.selectedPeriodId) || null;
        const canWrite = this.canWrite();
        const isLead = this.canLeadAction();

        const periodSelectorHtml = `
        <div class="bg-amber-50/60 border border-amber-200 rounded-2xl p-3.5 mb-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2 flex-1">
                <span class="text-xs font-extrabold text-amber-900 uppercase whitespace-nowrap"><i class="fa-solid fa-calendar-check mr-1"></i>Đợt chấm điểm:</span>
                <select onchange="ThiDuaApp.selectPeriod(this.value)" class="flex-1 min-w-[220px] max-w-md border border-amber-300 bg-white rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none">
                    ${this.periods.length === 0
                        ? `<option value="">-- Chưa có đợt thi đua nào --</option>`
                        : this.periods.map(p => `<option value="${p.id}" ${p.id === this.selectedPeriodId ? "selected" : ""}>${this.esc(p.name)} (${this.esc(p.period_type)} • Gốc ${p.base_score}đ • ${this.esc(p.status)})</option>`).join("")}
                </select>
                ${period && canWrite ? `
                <button onclick="ThiDuaApp.openPeriodModal('${period.id}')" title="Sửa đợt chấm" class="px-2.5 py-2 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-amber-800 text-xs font-bold">
                    <i class="fa-solid fa-pen"></i>
                </button>` : ""}
                ${period && isLead ? `
                <button onclick="ThiDuaApp.handleSoftDeletePeriod('${period.id}')" title="Xóa đợt chấm vào Thùng rác" class="px-2.5 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-bold">
                    <i class="fa-solid fa-trash-can"></i>
                </button>` : ""}
            </div>
            <div class="flex flex-wrap items-center gap-2">
                ${canWrite ? `
                <button onclick="ThiDuaApp.openPeriodModal()" class="px-3 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-extrabold shadow-sm">
                    <i class="fa-solid fa-folder-plus mr-1"></i>+ Tạo đợt thi đua
                </button>` : ""}
                ${period && canWrite ? `
                <button onclick="ThiDuaApp.openScoreEntryModal()" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm">
                    <i class="fa-solid fa-plus-minus mr-1"></i>Cộng / Trừ điểm
                </button>` : ""}
                ${period ? `
                <button onclick="ThiDuaApp.exportCurrentRankingWord()" class="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#005BAA] text-xs font-extrabold">
                    <i class="fa-solid fa-file-word mr-1"></i>Xuất Word
                </button>
                <button onclick="ThiDuaApp.exportCurrentRankingCSV()" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold">
                    <i class="fa-solid fa-file-excel text-emerald-700 mr-1"></i>Excel
                </button>` : ""}
            </div>
        </div>`;

        if (!period) {
            body.innerHTML = periodSelectorHtml + `
                <div class="py-12 text-center border-2 border-dashed border-slate-200 rounded-2xl">
                    <div class="w-14 h-14 mx-auto rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-2xl mb-3">
                        <i class="fa-solid fa-ranking-star"></i>
                    </div>
                    <h4 class="font-extrabold text-slate-800 text-sm">Chưa có Đợt chấm điểm Thi đua nào</h4>
                    <p class="text-xs text-slate-500 mt-1 max-w-md mx-auto">Bấm <strong>+ Tạo đợt thi đua</strong> (VD: Thi đua Tháng 12/2026 hoặc Học kỳ I), hệ thống sẽ tự kéo <strong>${this.orgUnits.length} đơn vị</strong> từ Bộ phận Tổ chức sang để chấm điểm ngay.</p>
                </div>`;
            return;
        }

        // Thanh chuyển chế độ Bảng xếp hạng / Nhật ký bút toán + Bộ lọc
        const toolbarHtml = `
        <div class="flex flex-wrap items-center justify-between gap-2.5 mb-3">
            <div class="inline-flex rounded-xl bg-slate-100 p-1">
                <button onclick="ThiDuaApp.setRankingMode('board')" class="px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${this.rankingMode === "board" ? "bg-white text-[#B45309] shadow-sm" : "text-slate-500 hover:text-slate-800"}">
                    <i class="fa-solid fa-trophy mr-1"></i>Bảng xếp hạng đơn vị
                </button>
                <button onclick="ThiDuaApp.setRankingMode('log')" class="px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${this.rankingMode === "log" ? "bg-white text-[#B45309] shadow-sm" : "text-slate-500 hover:text-slate-800"}">
                    <i class="fa-solid fa-list-check mr-1"></i>Nhật ký bút toán (${this.entries.filter(e => e.period_id === period.id).length})
                </button>
            </div>
            <div class="flex flex-wrap items-center gap-2 flex-1 justify-end">
                <div class="relative min-w-[200px] flex-1 max-w-xs">
                    <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input type="text" value="${this.esc(this.rankingSearch)}" oninput="ThiDuaApp.onRankingSearch(this.value)" placeholder="Tìm Chi đoàn, CLB, lý do..."
                           class="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium outline-none focus:border-[#D97706]">
                </div>
                <select onchange="ThiDuaApp.onRankingGroupFilter(this.value)" class="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white outline-none">
                    <option value="ALL">Tất cả khối đơn vị</option>
                    ${ThiDuaService.UNIT_GROUPS.map(g => `<option value="${g}" ${this.rankingGroupFilter === g ? "selected" : ""}>${g}</option>`).join("")}
                </select>
            </div>
        </div>`;

        if (this.rankingMode === "board") {
            let list = this.computeRankings(period).filter(r => {
                if (this.rankingGroupFilter !== "ALL" && r.unit_group !== this.rankingGroupFilter) return false;
                if (this.rankingSearch) {
                    const q = this.rankingSearch.toLowerCase();
                    if (!`${r.unit_name} ${r.unit_group} ${r.rankInfo.label}`.toLowerCase().includes(q)) return false;
                }
                return true;
            });

            const { field, dir } = this.rankingSort;
            const mul = dir === "asc" ? 1 : -1;
            list.sort((a, b) => {
                if (field === "unit_name" || field === "unit_group") return a[field].localeCompare(b[field], "vi") * mul;
                return ((a[field] ?? 0) - (b[field] ?? 0)) * mul;
            });

            const rowsHtml = list.length === 0
                ? `<tr><td colspan="8" class="py-10 text-center text-xs text-slate-400">Chưa có đơn vị nào khớp bộ lọc. Hãy thêm đơn vị ở Bộ phận Tổ chức hoặc chấm điểm trực tiếp.</td></tr>`
                : list.map(r => {
                    const medal = r.rank === 1 ? "🥇" : r.rank === 2 ? "🥈" : r.rank === 3 ? "🥉" : `#${r.rank}`;
                    return `
                    <tr class="hover:bg-amber-50/40 transition">
                        <td class="px-3 py-2.5 text-center font-black text-sm ${r.rank <= 3 ? "text-amber-600" : "text-slate-500"}">${medal}</td>
                        <td class="px-3 py-2.5">
                            <button onclick="ThiDuaApp.openUnitDetailModal('${this.esc(r.unit_name)}')" class="text-left font-extrabold text-slate-800 hover:text-[#B45309] text-xs sm:text-sm">
                                ${this.esc(r.unit_name)}
                            </button>
                            <div class="text-[10.5px] text-slate-400">${r.entries.length} lượt cộng/trừ trong đợt</div>
                        </td>
                        <td class="px-3 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                            <span class="px-2 py-0.5 rounded-md bg-slate-100 font-semibold">${this.esc(r.unit_group)}</span>
                        </td>
                        <td class="px-3 py-2.5 text-center text-xs font-bold text-slate-500">${r.base}</td>
                        <td class="px-3 py-2.5 text-center text-xs font-extrabold text-emerald-700">${r.bonus > 0 ? `+${r.bonus}` : "0"}</td>
                        <td class="px-3 py-2.5 text-center text-xs font-extrabold text-rose-600">${r.penalty > 0 ? `-${r.penalty}` : "0"}</td>
                        <td class="px-3 py-2.5 text-center">
                            <span class="inline-flex items-center justify-center min-w-[46px] px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-sm font-black text-[#B45309]">${r.total}</span>
                        </td>
                        <td class="px-3 py-2.5 text-center whitespace-nowrap">
                            <span class="inline-flex px-2.5 py-1 rounded-full border text-[11px] font-extrabold ${r.rankInfo.cls}">${r.rankInfo.label}</span>
                            ${canWrite ? `
                            <button onclick="ThiDuaApp.openScoreEntryModal(null, '${this.esc(r.unit_name)}', '${this.esc(r.unit_group)}')" title="Cộng/trừ điểm nhanh cho đơn vị này" class="ml-1.5 px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-[#B45309] text-[11px] font-bold">
                                <i class="fa-solid fa-plus-minus"></i>
                            </button>` : ""}
                        </td>
                    </tr>`;
                }).join("");

            body.innerHTML = periodSelectorHtml + toolbarHtml + `
                <div class="overflow-x-auto border border-slate-200 rounded-xl">
                    <table class="w-full text-left border-collapse">
                        <thead>
                            <tr class="bg-slate-50 text-[11px] font-extrabold text-slate-500 uppercase border-b border-slate-200 select-none">
                                <th onclick="ThiDuaApp.toggleRankingSort('rank')" class="px-3 py-3 text-center cursor-pointer hover:text-slate-800 whitespace-nowrap">Hạng ${this.sortIcon(this.rankingSort, "rank")}</th>
                                <th onclick="ThiDuaApp.toggleRankingSort('unit_name')" class="px-3 py-3 cursor-pointer hover:text-slate-800">Đơn vị / Chi đoàn / CLB ${this.sortIcon(this.rankingSort, "unit_name")}</th>
                                <th onclick="ThiDuaApp.toggleRankingSort('unit_group')" class="px-3 py-3 cursor-pointer hover:text-slate-800 whitespace-nowrap">Khối ${this.sortIcon(this.rankingSort, "unit_group")}</th>
                                <th class="px-3 py-3 text-center whitespace-nowrap">Điểm gốc</th>
                                <th onclick="ThiDuaApp.toggleRankingSort('bonus')" class="px-3 py-3 text-center cursor-pointer hover:text-slate-800 whitespace-nowrap">Cộng ${this.sortIcon(this.rankingSort, "bonus")}</th>
                                <th onclick="ThiDuaApp.toggleRankingSort('penalty')" class="px-3 py-3 text-center cursor-pointer hover:text-slate-800 whitespace-nowrap">Trừ ${this.sortIcon(this.rankingSort, "penalty")}</th>
                                <th onclick="ThiDuaApp.toggleRankingSort('total')" class="px-3 py-3 text-center cursor-pointer hover:text-slate-800 whitespace-nowrap">Tổng điểm ${this.sortIcon(this.rankingSort, "total")}</th>
                                <th class="px-3 py-3 text-center whitespace-nowrap">Xếp loại & Chấm nhanh</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">${rowsHtml}</tbody>
                    </table>
                </div>`;
        } else {
            this._renderScoreLogTable(body, period, periodSelectorHtml + toolbarHtml);
        }
    },

    _renderScoreLogTable(body, period, headerHtml) {
        const filtered = this.getFilteredScoreEntries(period.id);
        const filteredIds = filtered.map(e => e.id);
        const filteredSet = new Set(filteredIds);
        [...this.selectedEntryIds].forEach(id => { if (!filteredSet.has(id)) this.selectedEntryIds.delete(id); });

        const totalPages = Math.max(1, Math.ceil(filtered.length / this.entryPageSize));
        if (this.entryPage > totalPages) this.entryPage = totalPages;
        const start = (this.entryPage - 1) * this.entryPageSize;
        const pageItems = filtered.slice(start, start + this.entryPageSize);
        const pageIds = pageItems.map(x => x.id);
        const allPageChecked = pageIds.length > 0 && pageIds.every(id => this.selectedEntryIds.has(id));
        const isLead = this.canLeadAction();
        const canWrite = this.canWrite();

        const bulkBar = isLead && filtered.length > 0 ? `
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5 px-3.5 py-2 rounded-xl border text-xs ${this.selectedEntryIds.size > 0 ? "bg-rose-50 border-rose-300" : "bg-slate-50 border-slate-200"}">
                ${this.selectedEntryIds.size > 0
                    ? `<span class="font-extrabold text-rose-800">Đang chọn <strong>${this.selectedEntryIds.size}</strong> bút toán điểm</span>
                       <div class="flex items-center gap-2">
                           <button onclick="ThiDuaApp.deleteSelectedEntries()" class="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa ${this.selectedEntryIds.size} mục đã chọn</button>
                           <button onclick="ThiDuaApp.selectedEntryIds.clear(); ThiDuaApp.renderActiveTab();" class="px-2.5 py-1 rounded-lg border border-rose-300 bg-white text-rose-700 text-[11px] font-bold">Bỏ chọn</button>
                       </div>`
                    : `<span class="text-[11px] text-slate-500">Tick ô đầu dòng để xóa nhiều bút toán hoặc dọn nhanh bộ lọc hiện tại.</span>
                       <button onclick="ThiDuaApp.deleteAllFilteredEntries()" class="px-2.5 py-1 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-extrabold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa toàn bộ đang lọc (${filtered.length})</button>`}
            </div>` : "";

        const rowsHtml = pageItems.length === 0
            ? `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-400">Chưa có bút toán cộng/trừ điểm nào trong đợt này.</td></tr>`
            : pageItems.map(e => {
                const checked = this.selectedEntryIds.has(e.id);
                const isPlus = e.entry_type !== "tru";
                return `
                <tr class="hover:bg-amber-50/30 ${checked ? "bg-rose-50/40" : ""}">
                    <td class="px-2.5 py-2.5 text-center">
                        ${isLead ? `<input type="checkbox" ${checked ? "checked" : ""} onchange="ThiDuaApp.toggleEntrySelect('${e.id}', this.checked)" class="w-4 h-4 accent-rose-600 cursor-pointer">` : "•"}
                    </td>
                    <td class="px-3 py-2.5 text-xs font-bold text-slate-600 whitespace-nowrap">${this.fmtDate(e.entry_date)}</td>
                    <td class="px-3 py-2.5">
                        <div class="text-xs font-extrabold text-slate-800">${this.esc(e.unit_name)}</div>
                        <div class="text-[10.5px] text-slate-400">${this.esc(e.unit_group)}</div>
                    </td>
                    <td class="px-3 py-2.5 text-xs text-slate-600">${this.esc(e.criteria_group)}</td>
                    <td class="px-3 py-2.5 text-center whitespace-nowrap">
                        <span class="px-2.5 py-1 rounded-full text-xs font-black ${isPlus ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"}">
                            ${isPlus ? "+" : "-"}${e.points}đ
                        </span>
                    </td>
                    <td class="px-3 py-2.5 text-xs text-slate-700 max-w-xs">${this.esc(e.reason)}</td>
                    <td class="px-3 py-2.5 text-center whitespace-nowrap">
                        ${canWrite ? `
                        <button onclick="ThiDuaApp.openScoreEntryModal('${e.id}')" title="Sửa bút toán" class="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-bold mr-1">
                            <i class="fa-solid fa-pen"></i>
                        </button>` : ""}
                        ${isLead ? `
                        <button onclick="ThiDuaApp.handleSoftDeleteEntry('${e.id}')" title="Xóa vào Thùng rác" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>` : ""}
                    </td>
                </tr>`;
            }).join("");

        body.innerHTML = headerHtml + bulkBar + `
            <div class="overflow-x-auto border border-slate-200 rounded-xl">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-slate-50 text-[11px] font-extrabold text-slate-500 uppercase border-b border-slate-200 select-none">
                            <th class="px-2.5 py-3 w-8 text-center">
                                ${isLead ? `<input type="checkbox" ${allPageChecked ? "checked" : ""} onchange="ThiDuaApp.toggleEntryPageSelect(${JSON.stringify(pageIds).replace(/"/g, "'")}, this.checked)" class="w-4 h-4 accent-rose-600 cursor-pointer">` : "#"}
                            </th>
                            <th onclick="ThiDuaApp.toggleEntrySort('entry_date')" class="px-3 py-3 cursor-pointer hover:text-slate-800 whitespace-nowrap">Ngày ${this.sortIcon(this.entrySort, "entry_date")}</th>
                            <th onclick="ThiDuaApp.toggleEntrySort('unit_name')" class="px-3 py-3 cursor-pointer hover:text-slate-800 whitespace-nowrap">Đơn vị ${this.sortIcon(this.entrySort, "unit_name")}</th>
                            <th onclick="ThiDuaApp.toggleEntrySort('criteria_group')" class="px-3 py-3 cursor-pointer hover:text-slate-800">Nhóm tiêu chí ${this.sortIcon(this.entrySort, "criteria_group")}</th>
                            <th onclick="ThiDuaApp.toggleEntrySort('points')" class="px-3 py-3 text-center cursor-pointer hover:text-slate-800 whitespace-nowrap">Điểm ${this.sortIcon(this.entrySort, "points")}</th>
                            <th class="px-3 py-3">Lý do cộng / trừ điểm</th>
                            <th class="px-3 py-3 text-center whitespace-nowrap">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">${rowsHtml}</tbody>
                </table>
            </div>
            ${this._renderPagination(filtered.length, this.entryPage, this.entryPageSize, "ThiDuaApp.setEntryPage")}`;
    },

    getFilteredScoreEntries(periodId) {
        let list = this.entries.filter(e => e.period_id === periodId);
        if (this.rankingGroupFilter !== "ALL") list = list.filter(e => e.unit_group === this.rankingGroupFilter);
        if (this.rankingSearch) {
            const q = this.rankingSearch.toLowerCase();
            list = list.filter(e => `${e.unit_name} ${e.criteria_group} ${e.reason}`.toLowerCase().includes(q));
        }
        const { field, dir } = this.entrySort;
        const mul = dir === "asc" ? 1 : -1;
        list.sort((a, b) => {
            if (field === "points") {
                const va = (a.entry_type === "tru" ? -1 : 1) * Number(a.points || 0);
                const vb = (b.entry_type === "tru" ? -1 : 1) * Number(b.points || 0);
                return (va - vb) * mul;
            }
            return String(a[field] || "").localeCompare(String(b[field] || ""), "vi") * mul;
        });
        return list;
    },

    selectPeriod(id) {
        this.selectedPeriodId = id || null;
        this.entryPage = 1;
        this.selectedEntryIds.clear();
        this.renderKPIs();
        this.renderActiveTab();
    },

    setRankingMode(mode) {
        this.rankingMode = mode;
        this.renderActiveTab();
    },

    onRankingSearch(val) {
        this.rankingSearch = val;
        this.entryPage = 1;
        this.renderActiveTab();
    },

    onRankingGroupFilter(val) {
        this.rankingGroupFilter = val;
        this.entryPage = 1;
        this.renderActiveTab();
    },

    setEntryPage(p, size) {
        if (size) this.entryPageSize = Number(size);
        this.entryPage = Number(p) || 1;
        this.renderActiveTab();
    },

    toggleEntrySelect(id, checked) {
        if (checked) this.selectedEntryIds.add(id);
        else this.selectedEntryIds.delete(id);
        this.renderActiveTab();
    },

    toggleEntryPageSelect(ids, checked) {
        ids.forEach(id => checked ? this.selectedEntryIds.add(id) : this.selectedEntryIds.delete(id));
        this.renderActiveTab();
    },

    // =========================================================================
    // TAB 2: ĐỢT & HỒ SƠ KHEN THƯỞNG
    // =========================================================================
    _getDuplicateKeys(campaignId) {
        const curCounts = new Map();
        const otherCampaignNames = new Map();
        const campMap = new Map(this.campaigns.map(c => [c.id, c.name]));

        this.nominees.forEach(n => {
            const key = `${(n.full_name || "").trim().toLowerCase()}|${(n.unit_name || "").trim().toLowerCase()}`;
            if (n.campaign_id === campaignId) {
                curCounts.set(key, (curCounts.get(key) || 0) + 1);
            } else {
                const cName = campMap.get(n.campaign_id) || "đợt khác";
                if (!otherCampaignNames.has(key)) otherCampaignNames.set(key, []);
                if (!otherCampaignNames.get(key).includes(cName)) otherCampaignNames.get(key).push(cName);
            }
        });
        return { curCounts, otherCampaignNames };
    },

    getFilteredNominees(campaignId) {
        let list = this.nominees.filter(n => n.campaign_id === campaignId);
        if (this.nomineeTypeFilter !== "ALL") list = list.filter(n => n.target_type === this.nomineeTypeFilter);
        if (this.nomineeStatusFilter !== "ALL") list = list.filter(n => n.status === this.nomineeStatusFilter);
        if (this.nomineeSearch) {
            const q = this.nomineeSearch.toLowerCase();
            list = list.filter(n => `${n.full_name} ${n.unit_name} ${n.position_title} ${n.award_form} ${n.achievement} ${n.decision_no}`.toLowerCase().includes(q));
        }
        const { field, dir } = this.nomineeSort;
        const mul = dir === "asc" ? 1 : -1;
        list.sort((a, b) => String(a[field] || "").localeCompare(String(b[field] || ""), "vi") * mul);
        return list;
    },

    toggleNomineeSort(field) {
        if (this.nomineeSort.field === field) {
            this.nomineeSort.dir = this.nomineeSort.dir === "asc" ? "desc" : "asc";
        } else {
            this.nomineeSort = { field, dir: "asc" };
        }
        this.renderActiveTab();
    },

    _renderAwardsTab(body) {
        const campaign = this.campaigns.find(c => c.id === this.selectedCampaignId) || null;
        const canWrite = this.canWrite();
        const isLead = this.canLeadAction();

        const campaignBar = `
        <div class="bg-amber-50/60 border border-amber-200 rounded-2xl p-3.5 mb-4 space-y-2.5">
            <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
                <div class="flex flex-wrap items-center gap-2 flex-1">
                    <span class="text-xs font-extrabold text-amber-900 uppercase whitespace-nowrap"><i class="fa-solid fa-award mr-1"></i>Đợt khen thưởng:</span>
                    <select onchange="ThiDuaApp.selectCampaign(this.value)" class="flex-1 min-w-[230px] max-w-md border border-amber-300 bg-white rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none">
                        ${this.campaigns.length === 0
                            ? `<option value="">-- Chưa có đợt khen thưởng nào --</option>`
                            : this.campaigns.map(c => `<option value="${c.id}" ${c.id === this.selectedCampaignId ? "selected" : ""}>${this.esc(c.name)} (${this.esc(c.award_level)}${c.decision_no ? ` • ${this.esc(c.decision_no)}` : ""})</option>`).join("")}
                    </select>
                    ${campaign && canWrite ? `
                    <button onclick="ThiDuaApp.openCampaignModal('${campaign.id}')" title="Sửa đợt khen thưởng" class="px-2.5 py-2 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-amber-800 text-xs font-bold">
                        <i class="fa-solid fa-pen"></i>
                    </button>` : ""}
                    ${campaign && isLead ? `
                    <button onclick="ThiDuaApp.handleSoftDeleteCampaign('${campaign.id}')" title="Xóa đợt khen thưởng" class="px-2.5 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-bold">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>` : ""}
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    ${canWrite ? `
                    <button onclick="ThiDuaApp.openCampaignModal()" class="px-3 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-folder-plus mr-1"></i>+ Tạo đợt khen
                    </button>` : ""}
                    ${campaign && canWrite ? `
                    <button onclick="ThiDuaApp.openNomineeModal()" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-user-plus mr-1"></i>+ Thêm hồ sơ
                    </button>
                    <button onclick="ThiDuaApp.openImportModal()" class="px-3 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-file-import mr-1"></i>Nhập DS từ File
                    </button>` : ""}
                </div>
            </div>
            ${campaign ? `
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/80 text-xs">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="px-2.5 py-0.5 rounded-full bg-white border border-amber-200 font-bold text-slate-700">Cấp khen: ${this.esc(campaign.award_level)}</span>
                    <span class="px-2.5 py-0.5 rounded-full font-bold ${campaign.decision_no ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}">
                        ${campaign.decision_no ? `<i class="fa-solid fa-file-signature mr-1"></i>Đã cấp số: ${this.esc(campaign.decision_no)} (${this.fmtDate(campaign.decision_date)})` : `Trạng thái: ${this.esc(campaign.status)}`}
                    </span>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    ${isLead ? `
                    <button onclick="ThiDuaApp.openIssueDecisionModal()" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-stamp mr-1"></i>${campaign.decision_no ? "Cấp lại / Xuất QĐ Word" : "Ra QĐ (-QĐ/ĐTN) + Xuất Word"}
                    </button>` : ""}
                    <button onclick="ThiDuaApp.exportCurrentCampaignWord()" class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#005BAA] text-xs font-extrabold">
                        <i class="fa-solid fa-file-word mr-1"></i>Xuất QĐ Word
                    </button>
                    <button onclick="ThiDuaApp.exportCurrentCampaignCSV()" class="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-extrabold">
                        <i class="fa-solid fa-file-excel text-emerald-700 mr-1"></i>Xuất Excel
                    </button>
                </div>
            </div>` : ""}
        </div>`;

        if (!campaign) {
            body.innerHTML = campaignBar + `
                <div class="py-12 text-center border-2 border-dashed border-slate-200 rounded-2xl">
                    <div class="w-14 h-14 mx-auto rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-2xl mb-3">
                        <i class="fa-solid fa-medal"></i>
                    </div>
                    <h4 class="font-extrabold text-slate-800 text-sm">Chưa có Đợt Khen thưởng nào</h4>
                    <p class="text-xs text-slate-500 mt-1 max-w-md mx-auto">Bấm <strong>+ Tạo đợt khen</strong> (VD: Khen thưởng Tháng Thanh niên, Tổng kết năm học) rồi nhập danh sách từ Excel/Word và cấp số <code>-QĐ/ĐTN</code> nối tiếp Sổ chung.</p>
                </div>`;
            return;
        }

        const filtered = this.getFilteredNominees(campaign.id);
        const filteredIds = filtered.map(n => n.id);
        const filteredSet = new Set(filteredIds);
        [...this.selectedNomineeIds].forEach(id => { if (!filteredSet.has(id)) this.selectedNomineeIds.delete(id); });

        const totalPages = Math.max(1, Math.ceil(filtered.length / this.nomineePageSize));
        if (this.nomineePage > totalPages) this.nomineePage = totalPages;
        const start = (this.nomineePage - 1) * this.nomineePageSize;
        const pageItems = filtered.slice(start, start + this.nomineePageSize);
        const pageIds = pageItems.map(x => x.id);
        const allPageChecked = pageIds.length > 0 && pageIds.every(id => this.selectedNomineeIds.has(id));
        const { curCounts, otherCampaignNames } = this._getDuplicateKeys(campaign.id);

        const filterBar = `
        <div class="flex flex-wrap items-center gap-2 mb-3">
            <div class="relative flex-1 min-w-[210px]">
                <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                <input type="text" value="${this.esc(this.nomineeSearch)}" oninput="ThiDuaApp.onNomineeSearch(this.value)" placeholder="Tìm họ tên, tập thể, Chi đoàn, thành tích, số QĐ..."
                       class="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium outline-none focus:border-[#D97706]">
            </div>
            <select onchange="ThiDuaApp.onNomineeTypeFilter(this.value)" class="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white outline-none">
                <option value="ALL">Tập thể & Cá nhân</option>
                <option value="tap-the" ${this.nomineeTypeFilter === "tap-the" ? "selected" : ""}>Chỉ Tập thể</option>
                <option value="ca-nhan" ${this.nomineeTypeFilter === "ca-nhan" ? "selected" : ""}>Chỉ Cá nhân</option>
            </select>
            <select onchange="ThiDuaApp.onNomineeStatusFilter(this.value)" class="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white outline-none">
                <option value="ALL">Mọi trạng thái</option>
                ${ThiDuaService.NOMINEE_STATUSES.map(s => `<option value="${s}" ${this.nomineeStatusFilter === s ? "selected" : ""}>${s}</option>`).join("")}
            </select>
        </div>`;

        const bulkBar = (canWrite || isLead) && filtered.length > 0 ? `
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5 px-3.5 py-2 rounded-xl border text-xs ${this.selectedNomineeIds.size > 0 ? "bg-amber-50 border-amber-300" : "bg-slate-50 border-slate-200"}">
            ${this.selectedNomineeIds.size > 0
                ? `<span class="font-extrabold text-amber-900"><i class="fa-solid fa-check-double mr-1"></i>Đang chọn <strong>${this.selectedNomineeIds.size}</strong> hồ sơ khen thưởng</span>
                   <div class="flex flex-wrap items-center gap-1.5">
                       ${isLead ? `
                       <button onclick="ThiDuaApp.batchApproveSelected('Đã duyệt')" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold"><i class="fa-solid fa-check mr-1"></i>Duyệt đã chọn</button>
                       <button onclick="ThiDuaApp.batchApproveSelected('Đủ điều kiện')" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold">Đủ điều kiện</button>
                       <button onclick="ThiDuaApp.deleteSelectedNominees()" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa đã chọn</button>` : ""}
                       <button onclick="ThiDuaApp.selectedNomineeIds.clear(); ThiDuaApp.renderActiveTab();" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 text-[11px] font-bold">Bỏ chọn</button>
                   </div>`
                : `<span class="text-[11px] text-slate-500">Tick ô đầu dòng để duyệt/xóa hàng loạt, hoặc bấm tiêu đề cột để sắp xếp.</span>
                   ${isLead ? `<button onclick="ThiDuaApp.deleteAllFilteredNominees()" class="px-2.5 py-1 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-extrabold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa toàn bộ đang lọc (${filtered.length})</button>` : ""}`}
        </div>` : "";

        const statusStyle = {
            "Tiếp nhận": "bg-slate-100 text-slate-700",
            "Đủ điều kiện": "bg-blue-100 text-blue-800",
            "Đã duyệt": "bg-emerald-100 text-emerald-800",
            "Không đạt": "bg-rose-100 text-rose-700"
        };

        const rowsHtml = pageItems.length === 0
            ? `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-400">Chưa có hồ sơ đề nghị khen thưởng nào trong đợt này.</td></tr>`
            : pageItems.map(n => {
                const checked = this.selectedNomineeIds.has(n.id);
                const key = `${(n.full_name || "").trim().toLowerCase()}|${(n.unit_name || "").trim().toLowerCase()}`;
                const dupInSame = (curCounts.get(key) || 0) > 1;
                const dupOther = otherCampaignNames.get(key) || [];
                return `
                <tr class="hover:bg-amber-50/30 ${checked ? "bg-amber-50/50" : ""}">
                    <td class="px-2.5 py-2.5 text-center">
                        <input type="checkbox" ${checked ? "checked" : ""} onchange="ThiDuaApp.toggleNomineeSelect('${n.id}', this.checked)" class="w-4 h-4 accent-[#D97706] cursor-pointer">
                    </td>
                    <td class="px-3 py-2.5">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded ${n.target_type === "tap-the" ? "bg-purple-100 text-purple-800" : "bg-sky-100 text-sky-800"}">
                                ${n.target_type === "tap-the" ? "Tập thể" : "Cá nhân"}
                            </span>
                            <span class="text-xs sm:text-sm font-extrabold text-slate-800">${this.esc(n.full_name)}</span>
                        </div>
                        ${n.position_title ? `<div class="text-[11px] text-slate-500 mt-0.5">${this.esc(n.position_title)}</div>` : ""}
                        ${dupInSame ? `<div class="text-[10.5px] font-bold text-rose-600 mt-0.5"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Cảnh báo: Trùng tên trong cùng đợt này!</div>` : ""}
                        ${dupOther.length ? `<div class="text-[10.5px] font-semibold text-amber-700 mt-0.5"><i class="fa-solid fa-clock-rotate-left mr-1"></i>Đã có hồ sơ ở: ${this.esc(dupOther.join(", "))}</div>` : ""}
                    </td>
                    <td class="px-3 py-2.5 text-xs font-semibold text-slate-700">${this.esc(n.unit_name || "—")}</td>
                    <td class="px-3 py-2.5 text-xs">
                        <div class="font-bold text-slate-800">${this.esc(n.award_form)}</div>
                        <div class="text-[10.5px] text-slate-400">${this.esc(n.award_level)}</div>
                    </td>
                    <td class="px-3 py-2.5 text-xs text-slate-600 max-w-[220px]">${this.esc(n.achievement || "—")}</td>
                    <td class="px-3 py-2.5 text-center whitespace-nowrap">
                        <span class="inline-flex px-2.5 py-1 rounded-full text-[11px] font-extrabold ${statusStyle[n.status] || "bg-slate-100 text-slate-700"}">${this.esc(n.status)}</span>
                        ${n.decision_no ? `<div class="text-[10.5px] font-mono font-extrabold text-[#005BAA] mt-0.5">${this.esc(n.decision_no)}</div>` : ""}
                    </td>
                    <td class="px-3 py-2.5 text-center whitespace-nowrap">
                        ${canWrite ? `
                        <button onclick="ThiDuaApp.openNomineeModal('${n.id}')" title="Sửa hồ sơ" class="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-bold mr-1">
                            <i class="fa-solid fa-pen"></i>
                        </button>` : ""}
                        ${isLead ? `
                        <button onclick="ThiDuaApp.handleSoftDeleteNominee('${n.id}')" title="Xóa vào Thùng rác" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>` : ""}
                    </td>
                </tr>`;
            }).join("");

        body.innerHTML = campaignBar + filterBar + bulkBar + `
            <div class="overflow-x-auto border border-slate-200 rounded-xl">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-slate-50 text-[11px] font-extrabold text-slate-500 uppercase border-b border-slate-200 select-none">
                            <th class="px-2.5 py-3 w-8 text-center">
                                <input type="checkbox" ${allPageChecked ? "checked" : ""} onchange="ThiDuaApp.toggleNomineePageSelect(${JSON.stringify(pageIds).replace(/"/g, "'")}, this.checked)" class="w-4 h-4 accent-[#D97706] cursor-pointer">
                            </th>
                            <th onclick="ThiDuaApp.toggleNomineeSort('full_name')" class="px-3 py-3 cursor-pointer hover:text-slate-800">Tập thể / Cá nhân ${this.sortIcon(this.nomineeSort, "full_name")}</th>
                            <th onclick="ThiDuaApp.toggleNomineeSort('unit_name')" class="px-3 py-3 cursor-pointer hover:text-slate-800 whitespace-nowrap">Đơn vị ${this.sortIcon(this.nomineeSort, "unit_name")}</th>
                            <th onclick="ThiDuaApp.toggleNomineeSort('award_form')" class="px-3 py-3 cursor-pointer hover:text-slate-800 whitespace-nowrap">Hình thức & Cấp khen ${this.sortIcon(this.nomineeSort, "award_form")}</th>
                            <th class="px-3 py-3">Thành tích tóm tắt</th>
                            <th onclick="ThiDuaApp.toggleNomineeSort('status')" class="px-3 py-3 text-center cursor-pointer hover:text-slate-800 whitespace-nowrap">Trạng thái / Số QĐ ${this.sortIcon(this.nomineeSort, "status")}</th>
                            <th class="px-3 py-3 text-center whitespace-nowrap">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">${rowsHtml}</tbody>
                </table>
            </div>
            ${this._renderPagination(filtered.length, this.nomineePage, this.nomineePageSize, "ThiDuaApp.setNomineePage")}`;
    },

    selectCampaign(id) {
        this.selectedCampaignId = id || null;
        this.nomineePage = 1;
        this.selectedNomineeIds.clear();
        this.renderActiveTab();
    },

    onNomineeSearch(v) { this.nomineeSearch = v; this.nomineePage = 1; this.renderActiveTab(); },
    onNomineeTypeFilter(v) { this.nomineeTypeFilter = v; this.nomineePage = 1; this.renderActiveTab(); },
    onNomineeStatusFilter(v) { this.nomineeStatusFilter = v; this.nomineePage = 1; this.renderActiveTab(); },
    setNomineePage(p, size) { if (size) this.nomineePageSize = Number(size); this.nomineePage = Number(p) || 1; this.renderActiveTab(); },
    toggleNomineeSelect(id, checked) { checked ? this.selectedNomineeIds.add(id) : this.selectedNomineeIds.delete(id); this.renderActiveTab(); },
    toggleNomineePageSelect(ids, checked) { ids.forEach(id => checked ? this.selectedNomineeIds.add(id) : this.selectedNomineeIds.delete(id)); this.renderActiveTab(); },

    _renderPagination(total, page, pageSize, fnName) {
        if (total <= 0) return "";
        const totalPages = Math.max(1, Math.ceil(total / pageSize));
        return `
        <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div class="flex items-center gap-2">
                <span>Hiển thị <strong>${total}</strong> dòng</span>
                <select onchange="${fnName}(1, this.value)" class="border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold bg-white">
                    ${[20, 50, 100].map(n => `<option value="${n}" ${pageSize === n ? "selected" : ""}>${n} / trang</option>`).join("")}
                </select>
            </div>
            <div class="flex items-center gap-1.5">
                <button ${page <= 1 ? "disabled" : ""} onclick="${fnName}(${page - 1})" class="px-2.5 py-1 rounded-lg border border-slate-200 font-bold disabled:opacity-40 hover:bg-slate-50">← Trước</button>
                <span class="px-2 font-bold">Trang ${page} / ${totalPages}</span>
                <button ${page >= totalPages ? "disabled" : ""} onclick="${fnName}(${page + 1})" class="px-2.5 py-1 rounded-lg border border-slate-200 font-bold disabled:opacity-40 hover:bg-slate-50">Sau →</button>
            </div>
        </div>`;
    },

    // =========================================================================
    // TAB 3: THÙNG RÁC AN TOÀN
    // =========================================================================
    _renderTrashTab(body) {
        const isLead = this.canLeadAction();
        const items = [
            ...this.deletedPeriods.map(x => ({ table: "td_score_periods", typeLabel: "Đợt thi đua", id: x.id, title: x.name, sub: `${x.period_type} • Gốc ${x.base_score}đ`, deleted_by: x.deleted_by, deleted_at: x.deleted_at })),
            ...this.deletedEntries.map(x => ({ table: "td_score_entries", typeLabel: "Bút toán điểm", id: x.id, title: `${x.unit_name} (${x.entry_type === "tru" ? "-" : "+"}${x.points}đ)`, sub: x.reason, deleted_by: x.deleted_by, deleted_at: x.deleted_at })),
            ...this.deletedCampaigns.map(x => ({ table: "td_award_campaigns", typeLabel: "Đợt khen thưởng", id: x.id, title: x.name, sub: x.award_level, deleted_by: x.deleted_by, deleted_at: x.deleted_at })),
            ...this.deletedNominees.map(x => ({ table: "td_award_nominees", typeLabel: "Hồ sơ khen thưởng", id: x.id, title: x.full_name, sub: `${x.unit_name} • ${x.award_form}`, deleted_by: x.deleted_by, deleted_at: x.deleted_at }))
        ].sort((a, b) => String(b.deleted_at || "").localeCompare(String(a.deleted_at || "")));

        if (items.length === 0) {
            body.innerHTML = `<div class="py-12 text-center text-xs text-slate-400"><i class="fa-regular fa-trash-can text-2xl mb-2 block text-slate-300"></i>Thùng rác hiện đang trống.</div>`;
            return;
        }

        const bulkBar = isLead ? `
            <div class="flex flex-wrap items-center justify-between gap-2 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 mb-3 text-xs">
                <span class="font-extrabold text-rose-800"><i class="fa-solid fa-trash-can mr-1.5"></i>Tổng cộng <strong>${items.length}</strong> mục trong Thùng rác</span>
                <div class="flex flex-wrap items-center gap-2">
                    <button onclick="ThiDuaApp.restoreAllTrash()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"><i class="fa-solid fa-rotate-left mr-1"></i>Khôi phục tất cả</button>
                    <button onclick="ThiDuaApp.emptyAllTrash()" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold"><i class="fa-solid fa-fire mr-1"></i>Dọn sạch Thùng rác</button>
                </div>
            </div>` : "";

        body.innerHTML = bulkBar + `
            <div class="overflow-x-auto border border-slate-200 rounded-xl">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-slate-50 text-[11px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                            <th class="px-3 py-2.5">Phân loại</th>
                            <th class="px-3 py-2.5">Nội dung đã xóa</th>
                            <th class="px-3 py-2.5">Người xóa</th>
                            <th class="px-3 py-2.5 text-center">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 text-xs">
                        ${items.map(it => `
                        <tr class="hover:bg-slate-50">
                            <td class="px-3 py-2.5 whitespace-nowrap"><span class="px-2 py-0.5 rounded-md bg-slate-100 font-bold text-slate-700">${it.typeLabel}</span></td>
                            <td class="px-3 py-2.5">
                                <div class="font-bold text-slate-800">${this.esc(it.title)}</div>
                                <div class="text-[11px] text-slate-500">${this.esc(it.sub)}</div>
                            </td>
                            <td class="px-3 py-2.5 text-slate-500 whitespace-nowrap">${this.esc(it.deleted_by || "—")} • ${this.fmtDate(it.deleted_at)}</td>
                            <td class="px-3 py-2.5 text-center whitespace-nowrap">
                                ${isLead ? `
                                <button onclick="ThiDuaApp.restoreOne('${it.table}', '${it.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold mr-1"><i class="fa-solid fa-rotate-left mr-1"></i>Khôi phục</button>
                                <button onclick="ThiDuaApp.hardDeleteOne('${it.table}', '${it.id}')" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold"><i class="fa-solid fa-trash"></i></button>`
                                : `<span class="italic text-slate-400">Chỉ Phụ trách chính / Admin</span>`}
                            </td>
                        </tr>`).join("")}
                    </tbody>
                </table>
            </div>`;
    },

    // =========================================================================
    // MODALS (TẠO/SỬA ĐỢT THI ĐUA, CHẤM ĐIỂM, ĐỢT KHEN, HỒ SƠ, IMPORT, RA QĐ)
    // =========================================================================
    ensureModals() {
        if (document.getElementById("td-modals-wrap")) return;
        const wrap = document.createElement("div");
        wrap.id = "td-modals-wrap";
        wrap.innerHTML = `
        <!-- 1. Modal Đợt Thi đua -->
        <div id="td-modal-period" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
                <div class="bg-[#D97706] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="td-mp-title" class="font-extrabold text-sm">Tạo Đợt chấm điểm Thi đua</h3>
                    <button type="button" onclick="ThiDuaApp.closeModal('td-modal-period')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ThiDuaApp.savePeriod(event)" class="p-4 sm:p-5 space-y-3 text-xs">
                    <input type="hidden" id="td-mp-id">
                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Tên đợt thi đua *</label>
                        <input id="td-mp-name" required placeholder="VD: Thi đua Tháng 12/2026 hoặc Học kỳ I năm học 2026-2027" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Loại đợt</label>
                            <select id="td-mp-type" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                                ${ThiDuaService.PERIOD_TYPES.map(t => `<option value="${t}">${t}</option>`).join("")}
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Điểm gốc khởi điểm</label>
                            <select id="td-mp-base" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                                <option value="100">100 điểm (Cộng thưởng / Trừ lỗi)</option>
                                <option value="0">0 điểm (Chấm tích lũy từ đầu)</option>
                            </select>
                        </div>
                    </div>
                    <div class="grid grid-cols-3 gap-3">
                        <div><label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Từ ngày</label><input id="td-mp-start" type="date" class="w-full border border-slate-300 rounded-xl px-2.5 py-2"></div>
                        <div><label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Đến ngày</label><input id="td-mp-end" type="date" class="w-full border border-slate-300 rounded-xl px-2.5 py-2"></div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Trạng thái</label>
                            <select id="td-mp-status" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold">
                                <option value="Đang chấm">Đang chấm</option>
                                <option value="Đã chốt">Đã chốt</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Ghi chú</label>
                        <textarea id="td-mp-note" rows="2" class="w-full border border-slate-300 rounded-xl px-3 py-2"></textarea>
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThiDuaApp.closeModal('td-modal-period')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold">Lưu đợt chấm</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- 2. Modal Cộng / Trừ điểm (hỗ trợ chấm 1 hoặc nhiều đơn vị) -->
        <div id="td-modal-entry" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden my-auto">
                <div class="bg-emerald-700 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="td-me-title" class="font-extrabold text-sm">Ghi nhận Cộng / Trừ điểm Thi đua</h3>
                    <button type="button" onclick="ThiDuaApp.closeModal('td-modal-entry')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ThiDuaApp.saveScoreEntry(event)" class="p-4 sm:p-5 space-y-3 text-xs max-h-[85vh] overflow-y-auto">
                    <input type="hidden" id="td-me-id">
                    <div id="td-me-single-unit" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Đơn vị / Chi đoàn / CLB *</label>
                            <input id="td-me-unit" list="td-org-datalist" placeholder="Chọn hoặc gõ tên đơn vị..." class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                            <datalist id="td-org-datalist"></datalist>
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Khối đơn vị</label>
                            <select id="td-me-group" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                                ${ThiDuaService.UNIT_GROUPS.map(g => `<option value="${g}">${g}</option>`).join("")}
                            </select>
                        </div>
                    </div>
                    <div id="td-me-multi-wrap" class="hidden border border-slate-200 rounded-xl p-2.5 bg-slate-50">
                        <div class="flex items-center justify-between mb-1.5">
                            <span class="font-extrabold text-slate-700 text-[11px]">Hoặc tick nhanh nhiều đơn vị cùng nhận điểm lần này:</span>
                            <button type="button" onclick="ThiDuaApp.toggleAllMultiUnits()" class="text-[10.5px] font-bold text-[#005BAA] hover:underline">Chọn / Bỏ tất cả</button>
                        </div>
                        <div id="td-me-multi-list" class="max-h-32 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]"></div>
                    </div>
                    <div class="grid grid-cols-3 gap-3">
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Loại bút toán</label>
                            <select id="td-me-type" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-extrabold">
                                <option value="cong">+ Cộng điểm thưởng</option>
                                <option value="tru">- Trừ điểm vi phạm</option>
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Số điểm *</label>
                            <input id="td-me-points" type="number" step="0.5" min="0.5" required value="5" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-black text-center">
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Ngày ghi nhận</label>
                            <input id="td-me-date" type="date" required class="w-full border border-slate-300 rounded-xl px-2.5 py-2">
                        </div>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Nhóm tiêu chí</label>
                        <select id="td-me-criteria" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                            ${ThiDuaService.CRITERIA_GROUPS.map(c => `<option value="${c}">${c}</option>`).join("")}
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Lý do cụ thể *</label>
                        <textarea id="td-me-reason" required rows="2" placeholder="VD: Đạt giải Nhất Hội thi văn nghệ / Nộp báo cáo tháng chậm 02 ngày..." class="w-full border border-slate-300 rounded-xl px-3 py-2"></textarea>
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThiDuaApp.closeModal('td-modal-entry')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold">Lưu điểm thi đua</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- 3. Modal Chi tiết lịch sử điểm của 1 đơn vị -->
        <div id="td-modal-unit-detail" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden max-h-[85vh] flex flex-col">
                <div class="bg-slate-800 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="td-ud-title" class="font-extrabold text-sm">Chi tiết điểm thi đua</h3>
                    <button type="button" onclick="ThiDuaApp.closeModal('td-modal-unit-detail')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div id="td-ud-body" class="p-4 overflow-y-auto space-y-3 text-xs"></div>
            </div>
        </div>

        <!-- 4. Modal Tạo/Sửa Đợt Khen thưởng -->
        <div id="td-modal-campaign" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
                <div class="bg-[#D97706] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="td-mc-title" class="font-extrabold text-sm">Tạo Đợt Khen thưởng</h3>
                    <button type="button" onclick="ThiDuaApp.closeModal('td-modal-campaign')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ThiDuaApp.saveCampaign(event)" class="p-4 sm:p-5 space-y-3 text-xs">
                    <input type="hidden" id="td-mc-id">
                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Tên đợt khen thưởng *</label>
                        <input id="td-mc-name" required placeholder="VD: Khen thưởng Tổng kết Tháng Thanh niên 2026" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Loại đợt</label>
                            <select id="td-mc-type" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                                ${ThiDuaService.CAMPAIGN_TYPES.map(t => `<option value="${t}">${t}</option>`).join("")}
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Cấp khen thưởng</label>
                            <select id="td-mc-level" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                                ${ThiDuaService.AWARD_LEVELS.map(l => `<option value="${l}">${l}</option>`).join("")}
                            </select>
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div><label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Ngày dự kiến trao</label><input id="td-mc-date" type="date" class="w-full border border-slate-300 rounded-xl px-3 py-2"></div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Trạng thái</label>
                            <select id="td-mc-status" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                                <option value="Đang tiếp nhận">Đang tiếp nhận</option>
                                <option value="Đang thẩm định">Đang thẩm định</option>
                                <option value="Đã ban hành QĐ">Đã ban hành QĐ</option>
                            </select>
                        </div>
                    </div>
                    <div><label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Ghi chú</label><textarea id="td-mc-note" rows="2" class="w-full border border-slate-300 rounded-xl px-3 py-2"></textarea></div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThiDuaApp.closeModal('td-modal-campaign')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold">Lưu đợt khen</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- 5. Modal Thêm/Sửa Hồ sơ đề nghị khen thưởng -->
        <div id="td-modal-nominee" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden">
                <div class="bg-emerald-700 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="td-mn-title" class="font-extrabold text-sm">Thêm Hồ sơ Đề nghị Khen thưởng</h3>
                    <button type="button" onclick="ThiDuaApp.closeModal('td-modal-nominee')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ThiDuaApp.saveNominee(event)" class="p-4 sm:p-5 space-y-3 text-xs">
                    <input type="hidden" id="td-mn-id">
                    <div class="grid grid-cols-3 gap-3">
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Đối tượng</label>
                            <select id="td-mn-type" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold">
                                <option value="ca-nhan">Cá nhân</option>
                                <option value="tap-the">Tập thể</option>
                            </select>
                        </div>
                        <div class="col-span-2">
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Họ và tên / Tên tập thể *</label>
                            <input id="td-mn-name" required placeholder="VD: Nguyễn Văn A hoặc Chi đoàn B9D54" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Đơn vị / Chi đoàn</label>
                            <input id="td-mn-unit" list="td-org-datalist" placeholder="VD: Chi đoàn B9D54" class="w-full border border-slate-300 rounded-xl px-3 py-2">
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Chức vụ / Cấp bậc</label>
                            <input id="td-mn-pos" placeholder="VD: Bí thư Chi đoàn, Học viên..." class="w-full border border-slate-300 rounded-xl px-3 py-2">
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Hình thức khen thưởng</label>
                            <select id="td-mn-form" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                                ${ThiDuaService.AWARD_FORMS.map(f => `<option value="${f}">${f}</option>`).join("")}
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Trạng thái thẩm định</label>
                            <select id="td-mn-status" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                                ${ThiDuaService.NOMINEE_STATUSES.map(s => `<option value="${s}">${s}</option>`).join("")}
                            </select>
                        </div>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Tóm tắt thành tích</label>
                        <textarea id="td-mn-ach" rows="2" placeholder="Ghi rõ thành tích nổi bật để in lên Phụ lục Quyết định..." class="w-full border border-slate-300 rounded-xl px-3 py-2"></textarea>
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThiDuaApp.closeModal('td-modal-nominee')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold">Lưu hồ sơ</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- 6. Modal Nhập danh sách từ Excel / Word / Dán nhanh -->
        <div id="td-modal-import" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden my-auto">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-file-import mr-1.5"></i>Nhập hàng loạt Danh sách Đề nghị Khen thưởng</h3>
                    <button type="button" onclick="ThiDuaApp.closeModal('td-modal-import')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div class="p-4 sm:p-5 space-y-3 text-xs max-h-[84vh] overflow-y-auto">
                    <div class="flex flex-wrap items-center justify-between gap-2 bg-blue-50 border border-blue-200 rounded-xl p-3">
                        <div>
                            <div class="font-extrabold text-[#005BAA]">Chọn tệp Excel (.xlsx, .csv) hoặc Word (.docx) chứa bảng danh sách</div>
                            <div class="text-[11px] text-slate-600 mt-0.5">Hệ thống tự nhận diện cột: Họ tên/Tập thể, Đơn vị, Chức vụ, Hình thức khen, Thành tích.</div>
                        </div>
                        <button type="button" onclick="ThiDuaApp.downloadImportTemplate()" class="px-3 py-1.5 rounded-lg bg-white border border-blue-300 text-[#005BAA] font-extrabold hover:bg-blue-100">
                            <i class="fa-solid fa-download mr-1"></i>Tải tệp mẫu
                        </button>
                    </div>
                    <input id="td-imp-file" type="file" accept=".xlsx,.xls,.csv,.docx" onchange="ThiDuaApp.handleImportFileChange(this)"
                           class="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-extrabold file:bg-[#005BAA] file:text-white cursor-pointer">
                    <div>
                        <label class="block font-bold text-slate-600 text-[11px] mb-1">Hoặc Copy bảng từ Excel/Word rồi dán trực tiếp vào đây:</label>
                        <textarea id="td-imp-paste" rows="3" oninput="ThiDuaApp.handleImportPaste()" placeholder="Họ và tên [Tab] Đơn vị [Tab] Chức vụ [Tab] Hình thức khen [Tab] Thành tích" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-[11px]"></textarea>
                    </div>
                    <div id="td-imp-preview" class="border border-slate-200 rounded-xl p-3 bg-slate-50 text-slate-500">Chưa có dữ liệu xem trước.</div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThiDuaApp.closeModal('td-modal-import')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button id="td-imp-submit" type="button" disabled onclick="ThiDuaApp.confirmImportNominees()" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-extrabold">Lưu danh sách vào Đợt</button>
                    </div>
                </div>
            </div>
        </div>

        <!-- 7. Modal Ra Quyết định Khen thưởng nối tiếp Sổ chung (-QĐ/ĐTN) -->
        <div id="td-modal-issue" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
                <div class="bg-rose-700 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-stamp mr-1.5"></i>Ban hành Quyết định Khen thưởng (-QĐ/ĐTN)</h3>
                    <button type="button" onclick="ThiDuaApp.closeModal('td-modal-issue')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ThiDuaApp.confirmIssueDecision(event)" class="p-4 sm:p-5 space-y-3 text-xs">
                    <div id="td-mi-info" class="p-3 rounded-xl bg-slate-50 border border-slate-200"></div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Ngày ban hành *</label>
                            <input id="td-mi-date" type="date" required onchange="ThiDuaApp.refreshDecisionPreview()" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Người ký</label>
                            <input id="td-mi-signer" value="Bí thư Đoàn Học viện" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                        </div>
                    </div>
                    <div id="td-mi-symbol-box"></div>
                    <label class="flex items-center gap-2 text-xs font-bold text-slate-700 pt-1">
                        <input id="td-mi-auto-word" type="checkbox" checked class="w-4 h-4 accent-[#005BAA]">
                        Tự động tải về bản dự thảo Quyết định + Phụ lục Danh sách (.doc) sau khi chốt số
                    </label>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThiDuaApp.closeModal('td-modal-issue')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button id="td-mi-submit" type="submit" class="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold">Chốt số vào Sổ chung</button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    closeModal(id) { document.getElementById(id)?.classList.add("hidden"); },

    _populateOrgDatalist() {
        const dl = document.getElementById("td-org-datalist");
        if (!dl) return;
        dl.innerHTML = this.orgUnits.map(u => `<option value="${this.esc(u.name)}">${this.esc(u.unit_group)}</option>`).join("");
    },

    // --- Actions: Đợt thi đua ---
    openPeriodModal(id = null) {
        const p = id ? this.periods.find(x => x.id === id) : null;
        document.getElementById("td-mp-title").textContent = p ? "Chỉnh sửa Đợt chấm điểm Thi đua" : "Tạo Đợt chấm điểm Thi đua mới";
        document.getElementById("td-mp-id").value = p?.id || "";
        document.getElementById("td-mp-name").value = p?.name || "";
        document.getElementById("td-mp-type").value = p?.period_type || "Tháng";
        document.getElementById("td-mp-base").value = String(p?.base_score ?? 100);
        document.getElementById("td-mp-start").value = p?.start_date || ThiDuaService.todayISO();
        document.getElementById("td-mp-end").value = p?.end_date || "";
        document.getElementById("td-mp-status").value = p?.status || "Đang chấm";
        document.getElementById("td-mp-note").value = p?.note || "";
        document.getElementById("td-modal-period").classList.remove("hidden");
    },

    async savePeriod(e) {
        e.preventDefault();
        const id = document.getElementById("td-mp-id").value;
        const payload = {
            name: document.getElementById("td-mp-name").value.trim(),
            period_type: document.getElementById("td-mp-type").value,
            base_score: Number(document.getElementById("td-mp-base").value),
            start_date: document.getElementById("td-mp-start").value || null,
            end_date: document.getElementById("td-mp-end").value || null,
            status: document.getElementById("td-mp-status").value,
            note: document.getElementById("td-mp-note").value.trim()
        };
        try {
            if (id) {
                await ThiDuaService.updateScorePeriod(id, payload);
                this.toast("Đã cập nhật đợt chấm điểm!", "success");
            } else {
                const created = await ThiDuaService.createScorePeriod(payload, ModuleApp.currentUser);
                if (created?.id) this.selectedPeriodId = created.id;
                this.toast("Đã tạo đợt thi đua mới!", "success");
            }
            this.closeModal("td-modal-period");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async handleSoftDeletePeriod(id) {
        const p = this.periods.find(x => x.id === id);
        if (!p || !confirm(`Chuyển đợt thi đua "${p.name}" vào Thùng rác an toàn?`)) return;
        try {
            await ThiDuaService.batchSoftDelete("td_score_periods", [id], ModuleApp.currentUser);
            this.toast("Đã chuyển đợt thi đua vào Thùng rác.", "info");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    // --- Actions: Bút toán Cộng/Trừ điểm ---
    openScoreEntryModal(entryId = null, prefillUnit = "", prefillGroup = "") {
        if (!this.selectedPeriodId) {
            this.toast("Vui lòng tạo ít nhất 01 Đợt thi đua trước khi chấm điểm!", "warning");
            this.openPeriodModal();
            return;
        }
        this._populateOrgDatalist();
        const e = entryId ? this.entries.find(x => x.id === entryId) : null;
        document.getElementById("td-me-title").textContent = e ? "Chỉnh sửa bút toán điểm" : "Ghi nhận Cộng / Trừ điểm Thi đua";
        document.getElementById("td-me-id").value = e?.id || "";
        document.getElementById("td-me-unit").value = e?.unit_name || prefillUnit || "";
        document.getElementById("td-me-group").value = e?.unit_group || prefillGroup || "Chi đoàn Học viên";
        document.getElementById("td-me-type").value = e?.entry_type || "cong";
        document.getElementById("td-me-points").value = e?.points || 5;
        document.getElementById("td-me-date").value = e?.entry_date || ThiDuaService.todayISO();
        document.getElementById("td-me-criteria").value = e?.criteria_group || ThiDuaService.CRITERIA_GROUPS[1];
        document.getElementById("td-me-reason").value = e?.reason || "";

        // Hiển thị chọn nhanh nhiều đơn vị khi thêm mới không điền sẵn
        const multiWrap = document.getElementById("td-me-multi-wrap");
        const multiList = document.getElementById("td-me-multi-list");
        if (!e && !prefillUnit && this.orgUnits.length > 0) {
            multiWrap.classList.remove("hidden");
            multiList.innerHTML = this.orgUnits.map(u => `
                <label class="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1 cursor-pointer hover:bg-amber-50">
                    <input type="checkbox" class="td-multi-unit-cb accent-[#D97706]" data-name="${this.esc(u.name)}" data-group="${this.esc(u.unit_group)}">
                    <span class="truncate font-semibold text-slate-700">${this.esc(u.name)}</span>
                </label>`).join("");
        } else {
            multiWrap.classList.add("hidden");
            multiList.innerHTML = "";
        }

        document.getElementById("td-modal-entry").classList.remove("hidden");
    },

    toggleAllMultiUnits() {
        const cbs = [...document.querySelectorAll(".td-multi-unit-cb")];
        const allChecked = cbs.length > 0 && cbs.every(c => c.checked);
        cbs.forEach(c => { c.checked = !allChecked; });
    },

    async saveScoreEntry(ev) {
        ev.preventDefault();
        const id = document.getElementById("td-me-id").value;
        const basePayload = {
            period_id: this.selectedPeriodId,
            entry_type: document.getElementById("td-me-type").value,
            points: Math.abs(Number(document.getElementById("td-me-points").value || 0)),
            entry_date: document.getElementById("td-me-date").value || ThiDuaService.todayISO(),
            criteria_group: document.getElementById("td-me-criteria").value,
            reason: document.getElementById("td-me-reason").value.trim()
        };

        try {
            if (id) {
                const unitName = document.getElementById("td-me-unit").value.trim();
                if (!unitName) { this.toast("Vui lòng nhập tên đơn vị!", "warning"); return; }
                const foundOrg = this.orgUnits.find(u => u.name.toLowerCase() === unitName.toLowerCase());
                await ThiDuaService.updateScoreEntry(id, {
                    ...basePayload,
                    unit_name: unitName,
                    unit_group: document.getElementById("td-me-group").value || foundOrg?.unit_group || "Chi đoàn Học viên"
                });
                this.toast("Đã cập nhật bút toán điểm!", "success");
            } else {
                const multiChecked = [...document.querySelectorAll(".td-multi-unit-cb:checked")];
                const items = [];
                if (multiChecked.length > 0) {
                    multiChecked.forEach(cb => items.push({
                        ...basePayload,
                        unit_name: cb.dataset.name,
                        unit_group: cb.dataset.group
                    }));
                } else {
                    const unitName = document.getElementById("td-me-unit").value.trim();
                    if (!unitName) { this.toast("Vui lòng nhập tên đơn vị hoặc tick chọn trong danh sách!", "warning"); return; }
                    const foundOrg = this.orgUnits.find(u => u.name.toLowerCase() === unitName.toLowerCase());
                    items.push({
                        ...basePayload,
                        unit_name: unitName,
                        unit_group: foundOrg ? foundOrg.unit_group : document.getElementById("td-me-group").value
                    });
                }
                await ThiDuaService.createScoreEntriesBatch(items, ModuleApp.currentUser);
                this.toast(`Đã ghi nhận điểm cho ${items.length} đơn vị!`, "success");
            }
            this.closeModal("td-modal-entry");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    openUnitDetailModal(unitName) {
        const period = this.periods.find(p => p.id === this.selectedPeriodId);
        if (!period) return;
        const unitEntries = this.entries.filter(e => e.period_id === period.id && e.unit_name.toLowerCase() === unitName.toLowerCase());
        document.getElementById("td-ud-title").textContent = `Chi tiết lịch sử điểm: ${unitName} (${period.name})`;
        const box = document.getElementById("td-ud-body");
        if (!unitEntries.length) {
            box.innerHTML = `<div class="py-8 text-center text-slate-400">Đơn vị giữ nguyên điểm gốc <strong>${period.base_score}đ</strong>, chưa có bút toán cộng/trừ nào trong đợt này.</div>`;
        } else {
            box.innerHTML = unitEntries.map(e => `
                <div class="p-3 rounded-xl border border-slate-200 flex items-start justify-between gap-3 bg-slate-50/70">
                    <div>
                        <div class="flex items-center gap-2">
                            <span class="px-2 py-0.5 rounded-full font-black ${e.entry_type === "tru" ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-800"}">${e.entry_type === "tru" ? "-" : "+"}${e.points}đ</span>
                            <span class="font-bold text-slate-700">${this.fmtDate(e.entry_date)}</span>
                            <span class="text-slate-400">• ${this.esc(e.criteria_group)}</span>
                        </div>
                        <div class="mt-1 text-slate-800 font-semibold">${this.esc(e.reason)}</div>
                        <div class="text-[10.5px] text-slate-400 mt-0.5">Người chấm: ${this.esc(e.created_by)}</div>
                    </div>
                    ${this.canWrite() ? `
                    <button onclick="ThiDuaApp.closeModal('td-modal-unit-detail'); ThiDuaApp.openScoreEntryModal('${e.id}')" class="px-2 py-1 rounded-lg bg-blue-50 text-[#005BAA] font-bold shrink-0">Sửa</button>` : ""}
                </div>`).join("");
        }
        document.getElementById("td-modal-unit-detail").classList.remove("hidden");
    },

    async handleSoftDeleteEntry(id) {
        if (!confirm("Chuyển bút toán điểm này vào Thùng rác?")) return;
        try {
            await ThiDuaService.batchSoftDelete("td_score_entries", [id], ModuleApp.currentUser);
            this.toast("Đã chuyển bút toán vào Thùng rác.", "info");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async deleteSelectedEntries() {
        const ids = [...this.selectedEntryIds];
        if (!ids.length || !confirm(`Chuyển ${ids.length} bút toán đã chọn vào Thùng rác?`)) return;
        try {
            await ThiDuaService.batchSoftDelete("td_score_entries", ids, ModuleApp.currentUser);
            this.selectedEntryIds.clear();
            this.toast(`Đã xóa ${ids.length} bút toán vào Thùng rác.`, "success");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async deleteAllFilteredEntries() {
        const ids = this.getFilteredScoreEntries(this.selectedPeriodId).map(x => x.id);
        if (!ids.length || !confirm(`Chuyển TOÀN BỘ ${ids.length} bút toán đang lọc vào Thùng rác?`)) return;
        try {
            await ThiDuaService.batchSoftDelete("td_score_entries", ids, ModuleApp.currentUser);
            this.selectedEntryIds.clear();
            this.toast(`Đã xóa ${ids.length} bút toán vào Thùng rác.`, "success");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    // --- Actions: Đợt & Hồ sơ Khen thưởng ---
    openCampaignModal(id = null) {
        const c = id ? this.campaigns.find(x => x.id === id) : null;
        document.getElementById("td-mc-title").textContent = c ? "Chỉnh sửa Đợt Khen thưởng" : "Tạo Đợt Khen thưởng mới";
        document.getElementById("td-mc-id").value = c?.id || "";
        document.getElementById("td-mc-name").value = c?.name || "";
        document.getElementById("td-mc-type").value = c?.campaign_type || "Định kỳ";
        document.getElementById("td-mc-level").value = c?.award_level || "Đoàn Học viện";
        document.getElementById("td-mc-date").value = c?.award_date || ThiDuaService.todayISO();
        document.getElementById("td-mc-status").value = c?.status || "Đang tiếp nhận";
        document.getElementById("td-mc-note").value = c?.note || "";
        document.getElementById("td-modal-campaign").classList.remove("hidden");
    },

    async saveCampaign(e) {
        e.preventDefault();
        const id = document.getElementById("td-mc-id").value;
        const payload = {
            name: document.getElementById("td-mc-name").value.trim(),
            campaign_type: document.getElementById("td-mc-type").value,
            award_level: document.getElementById("td-mc-level").value,
            award_date: document.getElementById("td-mc-date").value || null,
            status: document.getElementById("td-mc-status").value,
            note: document.getElementById("td-mc-note").value.trim()
        };
        try {
            if (id) {
                await ThiDuaService.updateAwardCampaign(id, payload);
                this.toast("Đã cập nhật đợt khen thưởng!", "success");
            } else {
                const created = await ThiDuaService.createAwardCampaign(payload, ModuleApp.currentUser);
                if (created?.id) this.selectedCampaignId = created.id;
                this.toast("Đã tạo đợt khen thưởng mới!", "success");
            }
            this.closeModal("td-modal-campaign");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async handleSoftDeleteCampaign(id) {
        const c = this.campaigns.find(x => x.id === id);
        if (!c || !confirm(`Chuyển đợt khen thưởng "${c.name}" vào Thùng rác?`)) return;
        try {
            await ThiDuaService.batchSoftDelete("td_award_campaigns", [id], ModuleApp.currentUser);
            this.toast("Đã chuyển đợt khen thưởng vào Thùng rác.", "info");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    openNomineeModal(id = null) {
        if (!this.selectedCampaignId) {
            this.toast("Vui lòng tạo ít nhất 01 Đợt khen thưởng trước!", "warning");
            this.switchTab("awards");
            this.openCampaignModal();
            return;
        }
        this._populateOrgDatalist();
        const n = id ? this.nominees.find(x => x.id === id) : null;
        document.getElementById("td-mn-title").textContent = n ? "Chỉnh sửa Hồ sơ Khen thưởng" : "Thêm Hồ sơ Đề nghị Khen thưởng";
        document.getElementById("td-mn-id").value = n?.id || "";
        document.getElementById("td-mn-type").value = n?.target_type || "ca-nhan";
        document.getElementById("td-mn-name").value = n?.full_name || "";
        document.getElementById("td-mn-unit").value = n?.unit_name || "";
        document.getElementById("td-mn-pos").value = n?.position_title || "";
        document.getElementById("td-mn-form").value = n?.award_form || ThiDuaService.AWARD_FORMS[0];
        document.getElementById("td-mn-status").value = n?.status || "Tiếp nhận";
        document.getElementById("td-mn-ach").value = n?.achievement || "";
        document.getElementById("td-modal-nominee").classList.remove("hidden");
    },

    async saveNominee(e) {
        e.preventDefault();
        const id = document.getElementById("td-mn-id").value;
        const camp = this.campaigns.find(c => c.id === this.selectedCampaignId);
        const payload = {
            campaign_id: this.selectedCampaignId,
            target_type: document.getElementById("td-mn-type").value,
            full_name: document.getElementById("td-mn-name").value.trim(),
            unit_name: document.getElementById("td-mn-unit").value.trim(),
            position_title: document.getElementById("td-mn-pos").value.trim(),
            award_form: document.getElementById("td-mn-form").value,
            award_level: camp?.award_level || "Đoàn Học viện",
            status: document.getElementById("td-mn-status").value,
            achievement: document.getElementById("td-mn-ach").value.trim()
        };
        try {
            if (id) {
                await ThiDuaService.updateAwardNominee(id, payload);
                this.toast("Đã cập nhật hồ sơ khen thưởng!", "success");
            } else {
                await ThiDuaService.createAwardNomineesBatch([payload], ModuleApp.currentUser);
                this.toast("Đã thêm hồ sơ vào đợt khen thưởng!", "success");
            }
            this.closeModal("td-modal-nominee");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async handleSoftDeleteNominee(id) {
        if (!confirm("Chuyển hồ sơ khen thưởng này vào Thùng rác?")) return;
        try {
            await ThiDuaService.batchSoftDelete("td_award_nominees", [id], ModuleApp.currentUser);
            this.toast("Đã chuyển hồ sơ vào Thùng rác.", "info");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async batchApproveSelected(newStatus) {
        const ids = [...this.selectedNomineeIds];
        if (!ids.length) return;
        try {
            await ThiDuaService.batchUpdateStatus("td_award_nominees", ids, newStatus);
            this.selectedNomineeIds.clear();
            this.toast(`Đã chuyển ${ids.length} hồ sơ sang trạng thái "${newStatus}"!`, "success");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async deleteSelectedNominees() {
        const ids = [...this.selectedNomineeIds];
        if (!ids.length || !confirm(`Chuyển ${ids.length} hồ sơ đã chọn vào Thùng rác?`)) return;
        try {
            await ThiDuaService.batchSoftDelete("td_award_nominees", ids, ModuleApp.currentUser);
            this.selectedNomineeIds.clear();
            this.toast(`Đã xóa ${ids.length} hồ sơ vào Thùng rác.`, "success");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async deleteAllFilteredNominees() {
        const ids = this.getFilteredNominees(this.selectedCampaignId).map(x => x.id);
        if (!ids.length || !confirm(`Chuyển TOÀN BỘ ${ids.length} hồ sơ đang lọc vào Thùng rác?`)) return;
        try {
            await ThiDuaService.batchSoftDelete("td_award_nominees", ids, ModuleApp.currentUser);
            this.selectedNomineeIds.clear();
            this.toast(`Đã xóa ${ids.length} hồ sơ vào Thùng rác.`, "success");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    // --- Nhập hàng loạt từ File ---
    openImportModal() {
        this.importPreviewRows = [];
        document.getElementById("td-imp-file").value = "";
        document.getElementById("td-imp-paste").value = "";
        document.getElementById("td-imp-preview").innerHTML = "Chưa có dữ liệu xem trước.";
        document.getElementById("td-imp-submit").disabled = true;
        document.getElementById("td-modal-import").classList.remove("hidden");
    },

    downloadImportTemplate() {
        ThiDuaService.exportCSV(
            ["STT", "Họ và tên / Tên tập thể", "Đơn vị / Chi đoàn", "Chức vụ", "Đối tượng", "Hình thức khen thưởng", "Thành tích"],
            [
                [1, "Chi đoàn B9D54", "Liên chi đoàn Khóa D54", "", "Tập thể", "Giấy khen BCH Đoàn Học viện", "Hoàn thành xuất sắc Tháng Thanh niên"],
                [2, "Nguyễn Minh Tuấn", "Chi đoàn B9D54", "Bí thư Chi đoàn", "Cá nhân", "Giấy khen BCH Đoàn Học viện", "Tích cực tham gia tổ chức hoạt động phong trào"]
            ],
            "Mau_DeNghiKhenThuong"
        );
    },

    async handleImportFileChange(input) {
        const file = input.files?.[0];
        if (!file) return;
        try {
            const rows = await ThiDuaService.parseNomineesFile(file);
            this._renderImportPreview(rows);
        } catch (err) {
            this.toast(err.message, "error");
        }
    },

    handleImportPaste() {
        const txt = document.getElementById("td-imp-paste").value;
        const rows = ThiDuaService.parseNomineePastedText(txt);
        this._renderImportPreview(rows);
    },

    _renderImportPreview(rows) {
        this.importPreviewRows = rows || [];
        const box = document.getElementById("td-imp-preview");
        const btn = document.getElementById("td-imp-submit");
        if (!rows.length) {
            box.innerHTML = `<span class="text-rose-600 font-bold">Không đọc được dòng dữ liệu hợp lệ nào.</span>`;
            btn.disabled = true;
            return;
        }
        btn.disabled = false;
        btn.textContent = `Lưu ${rows.length} hồ sơ vào Đợt`;
        box.innerHTML = `
            <div class="font-extrabold text-emerald-700 mb-2"><i class="fa-solid fa-circle-check mr-1"></i>Đã nhận diện ${rows.length} hồ sơ hợp lệ (hiển thị tối đa 10 dòng đầu):</div>
            <div class="overflow-x-auto"><table class="w-full text-[11px] border-collapse">
                <thead><tr class="bg-slate-200/70"><th class="p-1.5 text-left">Loại</th><th class="p-1.5 text-left">Họ tên / Tập thể</th><th class="p-1.5 text-left">Đơn vị</th><th class="p-1.5 text-left">Hình thức</th></tr></thead>
                <tbody>
                    ${rows.slice(0, 10).map(r => `<tr class="border-t border-slate-200"><td class="p-1.5 font-bold">${r.target_type === "tap-the" ? "Tập thể" : "Cá nhân"}</td><td class="p-1.5 font-bold text-slate-800">${this.esc(r.full_name)}</td><td class="p-1.5">${this.esc(r.unit_name)}</td><td class="p-1.5">${this.esc(r.award_form)}</td></tr>`).join("")}
                </tbody>
            </table></div>`;
    },

    async confirmImportNominees() {
        if (!this.selectedCampaignId || !this.importPreviewRows.length) return;
        const camp = this.campaigns.find(c => c.id === this.selectedCampaignId);
        const items = this.importPreviewRows.map(r => ({
            ...r,
            campaign_id: this.selectedCampaignId,
            award_level: r.award_level || camp?.award_level || "Đoàn Học viện",
            status: "Tiếp nhận"
        }));
        try {
            await ThiDuaService.createAwardNomineesBatch(items, ModuleApp.currentUser);
            this.toast(`Đã nhập thành công ${items.length} hồ sơ khen thưởng!`, "success");
            this.closeModal("td-modal-import");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    // --- Cấp số Quyết định nối tiếp Sổ chung (-QĐ/ĐTN) ---
    async openIssueDecisionModal() {
        const camp = this.campaigns.find(c => c.id === this.selectedCampaignId);
        if (!camp) return;
        const eligible = this.nominees.filter(n => n.campaign_id === camp.id && n.status !== "Không đạt");
        if (!eligible.length) {
            this.toast("Đợt này chưa có hồ sơ hợp lệ nào để ban hành Quyết định!", "warning");
            return;
        }
        document.getElementById("td-mi-info").innerHTML = `
            <div class="font-extrabold text-slate-800">${this.esc(camp.name)}</div>
            <div class="text-slate-600 mt-1">Sẽ ban hành cho <strong>${eligible.length}</strong> hồ sơ (${eligible.filter(x => x.target_type === "tap-the").length} tập thể, ${eligible.filter(x => x.target_type !== "tap-the").length} cá nhân).</div>`;
        document.getElementById("td-mi-date").value = camp.decision_date || ThiDuaService.todayISO();
        document.getElementById("td-mi-signer").value = camp.signer || "Bí thư Đoàn Học viện";
        document.getElementById("td-modal-issue").classList.remove("hidden");
        await this.refreshDecisionPreview();
    },

        async refreshDecisionPreview() {
        const dateVal = document.getElementById("td-mi-date").value || ThiDuaService.todayISO();
        const yearNum = parseInt(dateVal.slice(0, 4), 10) || new Date().getFullYear();
        const box = document.getElementById("td-mi-symbol-box");
        box.innerHTML = `<div class="text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang kiểm tra mốc số -QĐ/ĐTN năm ${yearNum} trong Sổ Quyết định chung...</div>`;

        const next = await ThiDuaService.getNextDecisionSymbol(yearNum);
        const statusNotice = next.hasManualSeed
            ? `<div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] mb-2">
                <i class="fa-solid fa-link mr-1"></i>Đã nối tiếp Sổ Quyết định chung năm ${yearNum} (số gần nhất: <strong>${String(next.maxSeq).padStart(2, "0")}${next.suffix}</strong>). Số tiếp theo đề xuất:
               </div>`
            : `<div class="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] mb-2">
                <i class="fa-solid fa-triangle-exclamation mr-1 text-amber-600"></i><strong>Chưa có mốc -QĐ/ĐTN năm ${yearNum}</strong> trong Sổ chung. Hệ thống không tự bắt đầu từ 01 — đồng chí vui lòng nhập đúng số nối tiếp theo sổ giấy (VD: <code>271-QĐ/ĐTN</code>).
               </div>`;

        box.innerHTML = statusNotice + `
            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Số Quyết định chính thức *</label>
            <input id="td-mi-symbol" required value="${this.esc(next.doc_symbol)}" placeholder="VD: 271-QĐ/ĐTN"
                   class="w-full border-2 border-rose-300 rounded-xl px-3 py-2 text-sm font-mono font-black text-rose-700 outline-none focus:border-rose-500">`;
    },

    async confirmIssueDecision(e) {
        e.preventDefault();
        const camp = this.campaigns.find(c => c.id === this.selectedCampaignId);
        if (!camp) return;
        const eligible = this.nominees.filter(n => n.campaign_id === camp.id && n.status !== "Không đạt");
        if (!eligible.length) {
            this.toast("Không có hồ sơ hợp lệ để ban hành Quyết định!", "warning");
            return;
        }

        const symInput = document.getElementById("td-mi-symbol");
        const symbol = (symInput?.value || "").trim();
        const issueDate = document.getElementById("td-mi-date").value || ThiDuaService.todayISO();
        const signer = document.getElementById("td-mi-signer").value.trim() || "Bí thư Đoàn Học viện";
        const autoWord = document.getElementById("td-mi-auto-word").checked;

        if (!symbol || !/^\d+/.test(symbol)) {
            this.toast("Số Quyết định phải bắt đầu bằng chữ số (VD: 271-QĐ/ĐTN)!", "warning");
            return;
        }

        const btn = document.getElementById("td-mi-submit");
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang ghi Sổ chung...`;

        try {
            const res = await ThiDuaService.issueDecisionForCampaign(camp, eligible, symbol, issueDate, signer, ModuleApp.currentUser);
            if (typeof DataService !== "undefined" && typeof DataService.addLog === "function") {
                DataService.addLog(ModuleApp.currentUser?.fullName || "Cán bộ Thi đua", `Ban hành QĐ Khen thưởng ${res.doc_symbol}`, `${camp.name} (${res.count} tập thể/cá nhân)`);
            }
            this.closeModal("td-modal-issue");
            this.toast(`Đã chốt số ${res.doc_symbol} nối tiếp Sổ Quyết định chung cho ${res.count} hồ sơ!`, "success");
            await this.reloadAll();

            if (autoWord) {
                const updatedCamp = this.campaigns.find(c => c.id === camp.id) || { ...camp, decision_no: res.doc_symbol, decision_date: issueDate, signer };
                const approvedList = this.nominees.filter(n => n.campaign_id === camp.id && n.status !== "Không đạt");
                ThiDuaService.exportAwardDecisionWord(updatedCamp, approvedList);
            }
        } catch (err) {
            this.toast(err.message, "error");
        } finally {
            btn.disabled = false;
            btn.textContent = "Chốt số vào Sổ chung";
        }
    },

    // =========================================================================
    // XUẤT WORD & EXCEL
    // =========================================================================
    exportCurrentRankingWord() {
        const period = this.periods.find(p => p.id === this.selectedPeriodId);
        if (!period) return;
        const rankings = this.computeRankings(period).sort((a, b) => a.rank - b.rank);
        ThiDuaService.exportRankingWord(period, rankings);
        this.toast("Đã xuất Bảng xếp hạng Thi đua (.doc)!", "success");
    },

    exportCurrentRankingCSV() {
        const period = this.periods.find(p => p.id === this.selectedPeriodId);
        if (!period) return;
        const rankings = this.computeRankings(period).sort((a, b) => a.rank - b.rank);
        ThiDuaService.exportCSV(
            ["Hạng", "Đơn vị / Chi đoàn / CLB", "Khối", "Điểm gốc", "Tổng cộng", "Tổng trừ", "Tổng điểm", "Xếp loại", "Số lượt ghi nhận"],
            rankings.map(r => [r.rank, r.unit_name, r.unit_group, r.base, r.bonus, r.penalty, r.total, r.rankInfo.label, r.entries.length]),
            "BangXepHang_ThiDua"
        );
        this.toast("Đã xuất Bảng xếp hạng ra Excel (.csv)!", "success");
    },

    exportCurrentCampaignWord() {
        const camp = this.campaigns.find(c => c.id === this.selectedCampaignId);
        if (!camp) return;
        const list = this.nominees.filter(n => n.campaign_id === camp.id && n.status !== "Không đạt");
        if (!list.length) {
            this.toast("Đợt này chưa có hồ sơ hợp lệ để xuất Quyết định!", "warning");
            return;
        }
        ThiDuaService.exportAwardDecisionWord(camp, list);
        this.toast("Đã xuất dự thảo Quyết định + Phụ lục Danh sách (.doc)!", "success");
    },

    exportCurrentCampaignCSV() {
        const camp = this.campaigns.find(c => c.id === this.selectedCampaignId);
        if (!camp) return;
        const list = this.getFilteredNominees(camp.id);
        ThiDuaService.exportCSV(
            ["STT", "Đối tượng", "Họ tên / Tên tập thể", "Đơn vị / Chi đoàn", "Chức vụ", "Hình thức khen", "Cấp khen", "Thành tích", "Trạng thái", "Số QĐ"],
            list.map((n, i) => [
                i + 1,
                n.target_type === "tap-the" ? "Tập thể" : "Cá nhân",
                n.full_name, n.unit_name, n.position_title,
                n.award_form, n.award_level, n.achievement, n.status, n.decision_no || camp.decision_no || ""
            ]),
            "DanhSach_KhenThuong"
        );
        this.toast("Đã xuất danh sách khen thưởng ra Excel (.csv)!", "success");
    },

    // =========================================================================
    // THÙNG RÁC: KHÔI PHỤC / DỌN SẠCH
    // =========================================================================
    async restoreOne(table, id) {
        try {
            await ThiDuaService.batchRestore(table, [id]);
            this.toast("Đã khôi phục dữ liệu thành công!", "success");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async hardDeleteOne(table, id) {
        if (!confirm("Xóa VĨNH VIỄN mục này? Thao tác không thể hoàn tác!")) return;
        try {
            await ThiDuaService.batchHardDelete(table, [id]);
            this.toast("Đã xóa vĩnh viễn khỏi cơ sở dữ liệu.", "info");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async restoreAllTrash() {
        const pIds = this.deletedPeriods.map(x => x.id);
        const eIds = this.deletedEntries.map(x => x.id);
        const cIds = this.deletedCampaigns.map(x => x.id);
        const nIds = this.deletedNominees.map(x => x.id);
        const total = pIds.length + eIds.length + cIds.length + nIds.length;
        if (!total || !confirm(`Khôi phục TOÀN BỘ ${total} mục đang nằm trong Thùng rác?`)) return;

        try {
            if (pIds.length) await ThiDuaService.batchRestore("td_score_periods", pIds);
            if (eIds.length) await ThiDuaService.batchRestore("td_score_entries", eIds);
            if (cIds.length) await ThiDuaService.batchRestore("td_award_campaigns", cIds);
            if (nIds.length) await ThiDuaService.batchRestore("td_award_nominees", nIds);
            this.toast(`Đã khôi phục toàn bộ ${total} mục!`, "success");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async emptyAllTrash() {
        const pIds = this.deletedPeriods.map(x => x.id);
        const eIds = this.deletedEntries.map(x => x.id);
        const cIds = this.deletedCampaigns.map(x => x.id);
        const nIds = this.deletedNominees.map(x => x.id);
        const total = pIds.length + eIds.length + cIds.length + nIds.length;
        if (!total || !confirm(`XÓA VĨNH VIỄN toàn bộ ${total} mục trong Thùng rác?\nThao tác này KHÔNG THỂ hoàn tác!`)) return;

        try {
            if (eIds.length) await ThiDuaService.batchHardDelete("td_score_entries", eIds);
            if (pIds.length) await ThiDuaService.batchHardDelete("td_score_periods", pIds);
            if (nIds.length) await ThiDuaService.batchHardDelete("td_award_nominees", nIds);
            if (cIds.length) await ThiDuaService.batchHardDelete("td_award_campaigns", cIds);
            this.toast(`Đã dọn sạch ${total} mục khỏi Thùng rác!`, "success");
            await this.reloadAll();
        } catch (err) { this.toast(err.message, "error"); }
    },

    // =========================================================================
    // HOOK VÀO ModuleApp (ZERO-DOWNTIME)
    // =========================================================================
    installHook() {
        if (this.mounted) return;
        this.mounted = true;
        if (typeof ModuleApp !== "undefined") {
            const origRender = ModuleApp.renderSpecialtyPlaceholder;
            ModuleApp.renderSpecialtyPlaceholder = function () {
                if (ModuleApp.committee && ModuleApp.committee.id === "thi-dua") {
                    ThiDuaApp.mount();
                } else if (typeof origRender === "function") {
                    origRender.apply(this, arguments);
                }
            };
            if (ModuleApp.committee && ModuleApp.committee.id === "thi-dua") {
                this.mount();
            }
        }
    }
};

document.addEventListener("DOMContentLoaded", () => ThiDuaApp.installHook());
 
