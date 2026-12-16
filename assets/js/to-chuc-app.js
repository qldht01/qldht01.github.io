/* ==========================================================================
   GIAO DIỆN CHUYÊN MÔN - BỘ PHẬN TỔ CHỨC CÁN BỘ (CHẶNG 1)
   File: assets/js/to-chuc-app.js
   ========================================================================== */

const ToChucApp = {
    activeTab: "party",       // 'party' | 'decisions' | 'trash'
    partyFilterType: "all",   // 'all' | 'ket-nap' | 'chuyen-chinh-thuc' | 'probation'
    partySearch: "",
    decisionFilterYear: String(new Date().getFullYear()),
    decisionFilterSuffix: "all",
    decisionSearch: "",
    records: [],
    decisions: [],
    deletedRecords: [],
    deletedDecisions: [],
    loading: false,
    _initialized: false,

    esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    canLeadAction() {
        const u = typeof ModuleApp !== "undefined" ? ModuleApp.currentUser : null;
        if (!u) return false;
        if (["admin", "bithu", "phobithu"].includes(u.role)) return true;
        if (Array.isArray(u.assignments) && u.assignments.length > 0) {
            const asg = u.assignments.find(a => a.committeeId === "to-chuc");
            return asg ? asg.level === "lead" : false;
        }
        return u.committeeId === "to-chuc";
    },

    mount() {
        const host = document.getElementById("view-specialty");
        if (!host) return;
        this._ensureModals();
        this.renderShell(host);
        this.reloadAll();
    },

    async reloadAll() {
        this.loading = true;
        this.renderActiveContent();
        try {
            const [allRecs, allDecs] = await Promise.all([
                ToChucService.fetchPartyRecords(true),
                ToChucService.fetchDecisions(true)
            ]);
            this.records = allRecs.filter(r => !r.deleted_at);
            this.deletedRecords = allRecs.filter(r => !!r.deleted_at);
            this.decisions = allDecs.filter(d => !d.deleted_at);
            this.deletedDecisions = allDecs.filter(d => !!d.deleted_at);
        } catch (err) {
            console.error("Lỗi tải dữ liệu Tổ chức cán bộ:", err);
            const body = document.getElementById("tc-tab-body");
            if (body) {
                body.innerHTML = `
                <div class="bg-rose-50 border border-rose-200 rounded-2xl p-5 text-xs text-rose-700">
                    <div class="font-extrabold text-sm mb-1"><i class="fa-solid fa-triangle-exclamation mr-1.5"></i>Không tải được dữ liệu Tổ chức cán bộ</div>
                    <div class="font-mono text-[11px] bg-white/80 p-2.5 rounded-lg border border-rose-200 mt-2">${this.esc(err.message)}</div>
                    <div class="mt-2 text-slate-600">Kiểm tra lại kết nối Supabase hoặc chạy lệnh <code class="bg-rose-100 px-1 rounded">notify pgrst, 'reload schema';</code> trong SQL Editor.</div>
                </div>`;
            }
            this.loading = false;
            return;
        }
        this.loading = false;
        this.renderStats();
        this.renderTabBadges();
        this.renderActiveContent();
    },

    renderShell(host) {
        const isLead = this.canLeadAction();
        host.innerHTML = `
        <div class="space-y-4">
            <!-- Header không gian chuyên môn -->
            <div class="bg-gradient-to-r from-[#0F766E] via-[#0D5F59] to-[#123E30] rounded-2xl p-5 text-white shadow-lg relative overflow-hidden">
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
                    <div>
                        <div class="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold tracking-wide uppercase mb-2">
                            <i class="fa-solid fa-users-gear text-amber-300"></i>
                            Bộ phận Tổ chức cán bộ • Quản lý Hồ sơ & Sổ cấp số
                        </div>
                        <h2 class="text-lg sm:text-xl font-black tracking-tight">Phát triển Đảng & Sổ vào số Quyết định tập trung</h2>
                        <p class="text-xs text-teal-100 mt-1">Kiểm tra hồ sơ, Tự động cấp số và Quản lý Đảng viên dự bị</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <button onclick="ToChucApp.openPartyModal('ket-nap')" class="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-extrabold shadow transition">
                            <i class="fa-solid fa-user-plus mr-1.5"></i>+ Hồ sơ Kết nạp Đảng
                        </button>
                        <button onclick="ToChucApp.openPartyModal('chuyen-chinh-thuc')" class="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-extrabold transition">
                            <i class="fa-solid fa-file-circle-check mr-1.5"></i>+ Chuyển chính thức
                        </button>
                        <button onclick="ToChucApp.reloadAll()" title="Tải lại dữ liệu" class="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition">
                            <i class="fa-solid fa-rotate-right"></i>
                        </button>
                    </div>
                </div>
                ${!isLead ? `<div class="mt-3 text-[11px] bg-black/20 border border-white/15 rounded-xl px-3 py-1.5 inline-flex items-center gap-2"><i class="fa-solid fa-shield-halved text-amber-300"></i>Bạn đang truy cập với vai trò <strong>Hỗ trợ</strong>: có thể tiếp nhận & kiểm tra hồ sơ giấy; thao tác chốt cấp số chính thức và xóa vĩnh viễn dành cho Phụ trách chính / Admin.</div>` : ""}
            </div>

            <!-- 4 thẻ KPI nhanh -->
            <div id="tc-stats-grid" class="grid grid-cols-2 lg:grid-cols-4 gap-3"></div>

            <!-- Thanh điều hướng phân khu -->
            <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div class="flex flex-wrap items-center gap-1.5 p-2.5 border-b border-slate-200 bg-slate-50/70">
                    <button id="tc-tab-party" onclick="ToChucApp.switchTab('party')" class="px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition">
                        <i class="fa-solid fa-star text-rose-600"></i>1. Phát triển Đảng (Hồ sơ giấy)
                        <span id="tc-badge-party" class="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-700">0</span>
                    </button>
                    <button id="tc-tab-decisions" onclick="ToChucApp.switchTab('decisions')" class="px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition">
                        <i class="fa-solid fa-book-bookmark text-[#005BAA]"></i>2. Sổ vào số tập trung
                        <span id="tc-badge-decisions" class="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-700">0</span>
                    </button>
                    <button id="tc-tab-trash" onclick="ToChucApp.switchTab('trash')" class="px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition ml-auto">
                        <i class="fa-solid fa-trash-can text-slate-500"></i>Thùng rác
                        <span id="tc-badge-trash" class="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-700">0</span>
                    </button>
                </div>
                <div id="tc-tab-body" class="p-4"></div>
            </div>
        </div>`;
        this._updateTabStyles();
    },

    switchTab(tab) {
        this.activeTab = tab;
        this._updateTabStyles();
        this.renderActiveContent();
    },

    _updateTabStyles() {
        ["party", "decisions", "trash"].forEach(t => {
            const btn = document.getElementById(`tc-tab-${t}`);
            if (!btn) return;
            if (t === this.activeTab) {
                btn.className = `px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition bg-[#0F766E] text-white shadow ${t === "trash" ? "ml-auto" : ""}`;
            } else {
                btn.className = `px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition text-slate-600 hover:bg-slate-200/70 ${t === "trash" ? "ml-auto" : ""}`;
            }
        });
    },

    renderTabBadges() {
        const b1 = document.getElementById("tc-badge-party");
        const b2 = document.getElementById("tc-badge-decisions");
        const b3 = document.getElementById("tc-badge-trash");
        if (b1) b1.textContent = this.records.length;
        if (b2) b2.textContent = this.decisions.length;
        if (b3) b3.textContent = this.deletedRecords.length + this.deletedDecisions.length;
    },

    renderStats() {
        const el = document.getElementById("tc-stats-grid");
        if (!el) return;
        const ketNapCount = this.records.filter(r => r.record_type === "ket-nap").length;
        const chuyenCount = this.records.filter(r => r.record_type === "chuyen-chinh-thuc").length;
        const incompleteCount = this.records.filter(r => !ToChucService.getChecklistSummary(r.record_type, r.checklist).isComplete).length;
        const probationAlertCount = this.records.filter(r => {
            const p = ToChucService.getProbationInfo(r.admission_date);
            return p && (p.level === "soon" || p.level === "overdue");
        }).length;

        el.innerHTML = `
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div class="text-[11px] font-bold text-slate-500 uppercase">Kết nạp Đảng</div>
            <div class="mt-1.5 flex items-baseline justify-between">
                <span class="text-2xl font-black text-[#0F766E]">${ketNapCount}</span>
                <span class="text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">Đoàn viên</span>
            </div>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div class="text-[11px] font-bold text-slate-500 uppercase">Chuyển Đảng chính thức</div>
            <div class="mt-1.5 flex items-baseline justify-between">
                <span class="text-2xl font-black text-[#005BAA]">${chuyenCount}</span>
                <span class="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">Đảng viên dự bị</span>
            </div>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div class="text-[11px] font-bold text-slate-500 uppercase">Hồ sơ thiếu giấy tờ</div>
            <div class="mt-1.5 flex items-baseline justify-between">
                <span class="text-2xl font-black ${incompleteCount > 0 ? "text-amber-600" : "text-emerald-600"}">${incompleteCount}</span>
                <span class="text-[11px] font-semibold ${incompleteCount > 0 ? "text-amber-700 bg-amber-50" : "text-emerald-700 bg-emerald-50"} px-2 py-0.5 rounded-full">${incompleteCount > 0 ? "Cần bổ sung" : "Đủ giấy tờ"}</span>
            </div>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div class="text-[11px] font-bold text-slate-500 uppercase">Cảnh báo mốc 12 tháng dự bị</div>
            <div class="mt-1.5 flex items-baseline justify-between">
                <span class="text-2xl font-black ${probationAlertCount > 0 ? "text-rose-600" : "text-slate-700"}">${probationAlertCount}</span>
                <span class="text-[11px] font-semibold ${probationAlertCount > 0 ? "text-rose-700 bg-rose-50" : "text-slate-600 bg-slate-100"} px-2 py-0.5 rounded-full">≤ 30 ngày / Quá hạn</span>
            </div>
        </div>`;
    },

    renderActiveContent() {
        const body = document.getElementById("tc-tab-body");
        if (!body) return;
        if (this.loading) {
            body.innerHTML = `<div class="py-12 text-center text-slate-400 text-xs font-semibold"><i class="fa-solid fa-circle-notch fa-spin text-lg text-[#0F766E] mb-2 block"></i>Đang tải dữ liệu từ Supabase...</div>`;
            return;
        }
        if (this.activeTab === "party") this._renderPartyTab(body);
        else if (this.activeTab === "decisions") this._renderDecisionsTab(body);
        else this._renderTrashTab(body);
    },

    // =========================================================================
    // TAB 1: PHÁT TRIỂN ĐẢNG (HỒ SƠ GIẤY)
    // =========================================================================
    _renderPartyTab(container) {
        const q = this.partySearch.trim().toLowerCase();
        const filtered = this.records.filter(r => {
            if (this.partyFilterType === "ket-nap" && r.record_type !== "ket-nap") return false;
            if (this.partyFilterType === "chuyen-chinh-thuc" && r.record_type !== "chuyen-chinh-thuc") return false;
            if (this.partyFilterType === "probation") {
                const p = ToChucService.getProbationInfo(r.admission_date);
                if (!p || (p.level !== "soon" && p.level !== "overdue")) return false;
            }
            if (q) {
                const hay = `${r.full_name} ${r.unit_name} ${r.decision_no} ${r.paper_status} ${r.missing_note}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const isLead = this.canLeadAction();
        const rowsHtml = filtered.length === 0
            ? `<tr><td colspan="6" class="py-10 text-center text-xs text-slate-400 italic">Chưa có hồ sơ Phát triển Đảng nào khớp bộ lọc. Bấm <strong>+ Hồ sơ Kết nạp Đảng</strong> hoặc <strong>+ Chuyển chính thức</strong> để bắt đầu.</td></tr>`
            : filtered.map(r => {
                const isChuyen = r.record_type === "chuyen-chinh-thuc";
                const typeBadge = isChuyen
                    ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-50 text-[#005BAA] border border-blue-200">Chuyển chính thức (-NX/ĐTN)</span>`
                    : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200">Kết nạp Đảng (-NQ/ĐTN)</span>`;

                const chk = ToChucService.getChecklistSummary(r.record_type, r.checklist);
                const chkHtml = chk.isComplete
                    ? `<span class="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200"><i class="fa-solid fa-circle-check"></i>Đủ ${chk.checked}/${chk.total} giấy tờ</span>`
                    : `<div class="space-y-1">
                        <span class="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200"><i class="fa-solid fa-clock"></i>${chk.checked}/${chk.total} — Thiếu ${chk.total - chk.checked} mục</span>
                        <div class="text-[10px] text-slate-500 line-clamp-2" title="${this.esc(chk.missing.join("; "))}">Thiếu: ${this.esc(chk.missing.slice(0, 2).join(", "))}${chk.missing.length > 2 ? "..." : ""}</div>
                       </div>`;

                const prob = ToChucService.getProbationInfo(r.admission_date);
                const probHtml = prob
                    ? `<div class="mt-1 text-[10px] font-bold ${prob.level === "overdue" ? "text-rose-600" : prob.level === "soon" ? "text-amber-600" : "text-slate-500"}">
                        <i class="fa-solid fa-hourglass-half mr-1"></i>Mốc 12 tháng: ${UI.formatDateVN(prob.targetISO)} (${prob.badge})
                       </div>`
                    : "";

                const statusColors = {
                    "Mới tiếp nhận": "bg-slate-100 text-slate-700",
                    "Đã trả bổ sung": "bg-amber-100 text-amber-800",
                    "Đủ điều kiện (Chờ lấy số)": "bg-sky-100 text-sky-800",
                    "Đã vào số & Trình ký": "bg-emerald-100 text-emerald-800",
                    "Đã bàn giao": "bg-teal-700 text-white"
                };

                const decHtml = r.decision_no
                    ? `<div>
                        <span class="inline-block font-mono text-xs font-black text-[#005BAA] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-lg">${this.esc(r.decision_no)}</span>
                        ${r.decision_date ? `<div class="text-[10px] text-slate-400 mt-0.5">Ngày: ${UI.formatDateVN(r.decision_date)}</div>` : ""}
                       </div>`
                    : (isLead
                        ? `<button onclick="ToChucApp.openIssueNumberModal('${r.id}')" class="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#0B5A54] text-white text-[11px] font-extrabold shadow-sm transition">
                            <i class="fa-solid fa-hashtag mr-1"></i>Lấy số ${isChuyen ? "NX" : "NQ"}
                           </button>`
                        : `<span class="text-[11px] text-slate-400 italic">Chờ Phụ trách lấy số</span>`);

                return `
                <tr class="hover:bg-slate-50/80 border-b border-slate-100 transition">
                    <td class="py-3 px-3 align-top">
                        <div class="font-extrabold text-xs text-slate-800">${this.esc(r.full_name)}</div>
                        <div class="text-[11px] text-slate-500 mt-0.5"><i class="fa-solid fa-building-user mr-1 text-slate-400"></i>${this.esc(r.unit_name || "Chưa ghi đơn vị")}</div>
                        <div class="mt-1">${typeBadge}</div>
                        ${probHtml}
                    </td>
                    <td class="py-3 px-3 align-top">${chkHtml}</td>
                    <td class="py-3 px-3 align-top">
                        <select onchange="ToChucApp.quickChangeStatus('${r.id}', this.value)" class="text-[11px] font-bold rounded-lg px-2 py-1 border border-slate-200 cursor-pointer ${statusColors[r.paper_status] || "bg-slate-100"}">
                            ${ToChucService.PAPER_STATUSES.map(st => `<option value="${st}" ${r.paper_status === st ? "selected" : ""}>${st}</option>`).join("")}
                        </select>
                        <div class="text-[10px] text-slate-400 mt-1">Tiếp nhận: ${r.submit_date ? UI.formatDateVN(r.submit_date) : "—"}</div>
                    </td>
                    <td class="py-3 px-3 align-top">${decHtml}</td>
                    <td class="py-3 px-3 align-top text-[11px] text-slate-600 max-w-[180px]">
                        ${r.missing_note ? `<div class="text-amber-700 font-semibold">${this.esc(r.missing_note)}</div>` : ""}
                        ${r.note ? `<div class="text-slate-500">${this.esc(r.note)}</div>` : (!r.missing_note ? "<span class='text-slate-300'>—</span>" : "")}
                    </td>
                    <td class="py-3 px-3 align-top text-right whitespace-nowrap">
                        <button onclick="ToChucApp.openPartyModal('${r.record_type}', '${r.id}')" title="Kiểm tra checklist / Sửa hồ sơ" class="p-1.5 rounded-lg text-[#005BAA] hover:bg-blue-50 transition"><i class="fa-solid fa-clipboard-check"></i></button>
                        ${!chk.isComplete ? `<button onclick="ToChucApp.pushReminderTask('${r.id}')" title="Tạo nhiệm vụ đôn đốc bổ sung hồ sơ thiếu" class="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition"><i class="fa-solid fa-bell"></i></button>` : ""}
                        <button onclick="ToChucApp.handleSoftDeleteParty('${r.id}')" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>`;
            }).join("");

        container.innerHTML = `
        <div class="space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div class="flex flex-wrap items-center gap-1.5">
                    ${[
                        { id: "all", label: "Tất cả" },
                        { id: "ket-nap", label: "Kết nạp Đảng" },
                        { id: "chuyen-chinh-thuc", label: "Chuyển chính thức" },
                        { id: "probation", label: "Sắp đến mốc 12 tháng" }
                    ].map(f => `
                        <button onclick="ToChucApp.setPartyFilter('${f.id}')" class="px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${this.partyFilterType === f.id ? "bg-[#0F766E] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">${f.label}</button>
                    `).join("")}
                </div>
                <div class="relative w-full sm:w-64">
                    <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-3 top-1/2 -translate-y-1/2"></i>
                    <input type="text" value="${this.esc(this.partySearch)}" oninput="ToChucApp.partySearch = this.value; ToChucApp.renderActiveContent()" placeholder="Tìm họ tên, Chi đoàn, số NQ/NX..." class="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E] outline-none">
                </div>
            </div>

            <div class="overflow-x-auto border border-slate-200 rounded-xl">
                <table class="w-full text-left border-collapse">
                    <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                        <tr>
                            <th class="py-2.5 px-3">Quần chúng / Đảng viên & Đơn vị</th>
                            <th class="py-2.5 px-3">Kiểm tra hồ sơ giấy</th>
                            <th class="py-2.5 px-3">Trạng thái luồng giấy</th>
                            <th class="py-2.5 px-3">Số NQ / NX cấp</th>
                            <th class="py-2.5 px-3">Ghi chú bổ sung</th>
                            <th class="py-2.5 px-3 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        </div>`;
    },

    setPartyFilter(val) {
        this.partyFilterType = val;
        this.renderActiveContent();
    },

    // =========================================================================
    // TAB 2: SỔ VÀO SỐ QUYẾT ĐỊNH / NGHỊ QUYẾT / NHẬN XÉT TẬP TRUNG
    // =========================================================================
    _renderDecisionsTab(container) {
        const years = [...new Set([String(new Date().getFullYear()), ...this.decisions.map(d => String(d.year_num))])].sort((a, b) => b - a);
        const q = this.decisionSearch.trim().toLowerCase();

        const filtered = this.decisions.filter(d => {
            if (this.decisionFilterYear !== "all" && String(d.year_num) !== this.decisionFilterYear) return false;
            if (this.decisionFilterSuffix !== "all" && !(d.doc_symbol || "").toUpperCase().includes(this.decisionFilterSuffix.toUpperCase())) return false;
            if (q) {
                const hay = `${d.doc_symbol} ${d.title} ${d.related_unit} ${d.signer} ${d.note}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const isLead = this.canLeadAction();
        const rowsHtml = filtered.length === 0
            ? `<tr><td colspan="6" class="py-10 text-center text-xs text-slate-400 italic">Chưa có số văn bản nào trong bộ lọc hiện tại.</td></tr>`
            : filtered.map(d => `
                <tr class="hover:bg-slate-50 border-b border-slate-100">
                    <td class="py-2.5 px-3 font-mono font-black text-xs text-[#005BAA] whitespace-nowrap">${this.esc(d.doc_symbol)}</td>
                    <td class="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">${d.issue_date ? UI.formatDateVN(d.issue_date) : "—"}</td>
                    <td class="py-2.5 px-3 text-xs font-bold text-slate-800">${this.esc(d.title)}</td>
                    <td class="py-2.5 px-3 text-xs text-slate-600">${this.esc(d.related_unit || "—")}</td>
                    <td class="py-2.5 px-3 text-[11px] text-slate-500">${this.esc(d.signer || "—")}<div class="text-[10px] text-slate-400">Vào sổ: ${this.esc(d.created_by)}</div></td>
                    <td class="py-2.5 px-3 text-right">
                        ${isLead ? `<button onclick="ToChucApp.handleSoftDeleteDecision('${d.id}')" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>` : `<span class="text-[10px] text-slate-400">Chỉ xem</span>`}
                    </td>
                </tr>`).join("");

        container.innerHTML = `
        <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                    <select onchange="ToChucApp.decisionFilterYear = this.value; ToChucApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.decisionFilterYear === "all" ? "selected" : ""}>Tất cả năm</option>
                        ${years.map(y => `<option value="${y}" ${this.decisionFilterYear === y ? "selected" : ""}>Năm ${y}</option>`).join("")}
                    </select>
                    <select onchange="ToChucApp.decisionFilterSuffix = this.value; ToChucApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.decisionFilterSuffix === "all" ? "selected" : ""}>Tất cả ký hiệu</option>
                        <option value="-NQ/ĐTN" ${this.decisionFilterSuffix === "-NQ/ĐTN" ? "selected" : ""}>Nghị quyết Đảng (-NQ/ĐTN)</option>
                        <option value="-NX/ĐTN" ${this.decisionFilterSuffix === "-NX/ĐTN" ? "selected" : ""}>Nhận xét chuyển chính thức (-NX/ĐTN)</option>
                        <option value="-QĐ/ĐTN" ${this.decisionFilterSuffix === "-QĐ/ĐTN" ? "selected" : ""}>Quyết định (-QĐ/ĐTN)</option>
                    </select>
                    <input type="text" value="${this.esc(this.decisionSearch)}" oninput="ToChucApp.decisionSearch = this.value; ToChucApp.renderActiveContent()" placeholder="Tìm số hiệu, trích yếu..." class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs w-52">
                </div>
                <div class="flex items-center gap-2">
                    <button onclick="ToChucApp.exportDecisionsCSV()" class="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                        <i class="fa-solid fa-file-excel mr-1"></i>Xuất Sổ Excel
                    </button>
                    ${isLead ? `<button onclick="ToChucApp.openManualDecisionModal()" class="px-3.5 py-1.5 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-plus mr-1"></i>Cấp số mới
                    </button>` : ""}
                </div>
            </div>

            <div class="overflow-x-auto border border-slate-200 rounded-xl">
                <table class="w-full text-left border-collapse">
                    <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                        <tr>
                            <th class="py-2.5 px-3">Số, ký hiệu</th>
                            <th class="py-2.5 px-3">Ngày ban hành</th>
                            <th class="py-2.5 px-3">Trích yếu nội dung</th>
                            <th class="py-2.5 px-3">Đơn vị / Chi đoàn</th>
                            <th class="py-2.5 px-3">Người ký / Vào sổ</th>
                            <th class="py-2.5 px-3 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        </div>`;
    },

    // =========================================================================
    // TAB 3: THÙNG RÁC AN TOÀN
    // =========================================================================
    _renderTrashTab(container) {
        const isLead = this.canLeadAction();
        const total = this.deletedRecords.length + this.deletedDecisions.length;
        if (total === 0) {
            container.innerHTML = `<div class="py-12 text-center text-xs text-slate-400 italic"><i class="fa-solid fa-shield-check text-2xl text-emerald-400 mb-2 block"></i>Thùng rác trống — toàn bộ hồ sơ và sổ số liệu đang an toàn.</div>`;
            return;
        }
        container.innerHTML = `
        <div class="space-y-4">
            <div class="text-xs text-slate-600 bg-amber-50 border border-amber-200 rounded-xl p-3">
                <i class="fa-solid fa-circle-info text-amber-600 mr-1.5"></i>Hồ sơ bị xóa tạm được lưu tại đây để chống mất dữ liệu. Chỉ <strong>Phụ trách chính</strong> hoặc <strong>Admin</strong> mới có quyền khôi phục hoặc xóa vĩnh viễn.
            </div>
            ${this.deletedRecords.length > 0 ? `
                <div>
                    <h4 class="text-xs font-extrabold text-slate-700 uppercase mb-2">Hồ sơ Phát triển Đảng đã xóa (${this.deletedRecords.length})</h4>
                    <div class="space-y-2">
                        ${this.deletedRecords.map(r => `
                            <div class="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                                <div>
                                    <div class="text-xs font-extrabold text-slate-800">${this.esc(r.full_name)} <span class="text-slate-400 font-normal">(${this.esc(r.unit_name || "—")})</span></div>
                                    <div class="text-[10px] text-slate-500">Xóa bởi: ${this.esc(r.deleted_by || "—")} • Số đã cấp: ${this.esc(r.decision_no || "Chưa có")}</div>
                                </div>
                                ${isLead ? `<div class="flex items-center gap-1.5">
                                    <button onclick="ToChucApp.restoreItem('party', '${r.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Khôi phục</button>
                                    <button onclick="ToChucApp.hardDeleteItem('party', '${r.id}')" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">Xóa hẳn</button>
                                </div>` : ""}
                            </div>`).join("")}
                    </div>
                </div>` : ""}
            ${this.deletedDecisions.length > 0 ? `
                <div>
                    <h4 class="text-xs font-extrabold text-slate-700 uppercase mb-2">Số văn bản trong Sổ đã xóa (${this.deletedDecisions.length})</h4>
                    <div class="space-y-2">
                        ${this.deletedDecisions.map(d => `
                            <div class="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                                <div>
                                    <div class="text-xs font-extrabold text-[#005BAA]">${this.esc(d.doc_symbol)} — <span class="text-slate-800">${this.esc(d.title)}</span></div>
                                    <div class="text-[10px] text-slate-500">Xóa bởi: ${this.esc(d.deleted_by || "—")}</div>
                                </div>
                                ${isLead ? `<div class="flex items-center gap-1.5">
                                    <button onclick="ToChucApp.restoreItem('decision', '${d.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Khôi phục</button>
                                    <button onclick="ToChucApp.hardDeleteItem('decision', '${d.id}')" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">Xóa hẳn</button>
                                </div>` : ""}
                            </div>`).join("")}
                    </div>
                </div>` : ""}
        </div>`;
    },

    // =========================================================================
    // MODALS: TIẾP NHẬN / CHECKLIST HỒ SƠ GIẤY • LẤY SỐ TỰ ĐỘNG • CẤP SỐ THỦ CÔNG
    // =========================================================================
    _ensureModals() {
        if (document.getElementById("tc-modal-party")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <!-- Modal Hồ sơ Phát triển Đảng -->
        <div id="tc-modal-party" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto border border-slate-200">
                <div class="bg-gradient-to-r from-[#0F766E] to-[#123E30] px-5 py-3.5 text-white flex items-center justify-between sticky top-0 z-10">
                    <h3 id="tc-mp-title" class="font-extrabold text-sm uppercase tracking-wide">Tiếp nhận & Kiểm tra hồ sơ giấy</h3>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-party')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="ToChucApp.handleSaveParty(event)" class="p-5 space-y-4">
                    <input type="hidden" id="tc-mp-id">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Loại hồ sơ Đảng *</label>
                            <select id="tc-mp-type" onchange="ToChucApp.renderChecklistInModal()" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-slate-50">
                                <option value="ket-nap">Hồ sơ Kết nạp Đảng (Cấp số -NQ/ĐTN)</option>
                                <option value="chuyen-chinh-thuc">Hồ sơ Chuyển Đảng chính thức (Cấp số -NX/ĐTN)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày tiếp nhận hồ sơ giấy</label>
                            <input id="tc-mp-submit-date" type="date" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Họ và tên quần chúng / Đảng viên *</label>
                            <input id="tc-mp-fullname" type="text" required placeholder="VD: Nguyễn Văn A" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Chi đoàn / Liên chi đoàn *</label>
                            <input id="tc-mp-unit" type="text" required placeholder="VD: Chi đoàn B1D55 / LCĐ Khoa NV..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày kết nạp Đảng (để tính mốc 12 tháng dự bị)</label>
                            <input id="tc-mp-admission-date" type="date" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Trạng thái luồng hồ sơ giấy</label>
                            <select id="tc-mp-status" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                                ${ToChucService.PAPER_STATUSES.map(st => `<option value="${st}">${st}</option>`).join("")}
                            </select>
                        </div>
                    </div>

                    <!-- Checklist giấy tờ -->
                    <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                        <div class="flex items-center justify-between mb-2">
                            <span class="text-xs font-extrabold text-slate-700"><i class="fa-solid fa-list-check text-[#0F766E] mr-1.5"></i>Checklist kiểm tra thành phần hồ sơ giấy</span>
                            <button type="button" onclick="ToChucApp.toggleAllChecklist(true)" class="text-[11px] font-bold text-[#005BAA] hover:underline">Tick đủ tất cả</button>
                        </div>
                        <div id="tc-mp-checklist" class="space-y-1.5"></div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ghi chú giấy tờ thiếu / Yêu cầu bổ sung</label>
                            <input id="tc-mp-missing" type="text" placeholder="VD: Thiếu dấu xác nhận lý lịch tại địa phương..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ghi chú khác</label>
                            <input id="tc-mp-note" type="text" placeholder="Người nộp hồ sơ, SĐT liên hệ..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>

                    <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-party')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] text-white text-xs font-extrabold shadow">
                            <i class="fa-solid fa-floppy-disk mr-1.5"></i>Lưu hồ sơ
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal Xác nhận Lấy số tự động cho hồ sơ Đảng -->
        <div id="tc-modal-issue" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-hashtag text-amber-300 mr-1.5"></i>Cấp số tự động vào Sổ Tổ chức</h3>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-issue')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ToChucApp.handleConfirmIssueNumber(event)" class="p-5 space-y-3.5">
                    <input type="hidden" id="tc-mi-record-id">
                    <div id="tc-mi-preview" class="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-slate-700"></div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày vào số *</label>
                            <input id="tc-mi-date" type="date" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Người ký</label>
                            <input id="tc-mi-signer" type="text" placeholder="VD: Bí thư Đoàn Học viện" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-issue')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow">Chốt cấp số ngay</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal Cấp số thủ công trong Sổ Quyết định tập trung -->
        <div id="tc-modal-decision" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-book-bookmark text-amber-300 mr-1.5"></i>Vào sổ cấp số mới</h3>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-decision')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ToChucApp.handleSaveManualDecision(event)" class="p-5 space-y-3">
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Loại ký hiệu *</label>
                            <select id="tc-md-suffix" onchange="ToChucApp.previewManualSymbol()" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-slate-50">
                                <option value="QD">Quyết định (-QĐ/ĐTN)</option>
                                <option value="NQ">Nghị quyết Đảng (-NQ/ĐTN)</option>
                                <option value="NX">Nhận xét chuyển chính thức (-NX/ĐTN)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Số dự kiến (tự động)</label>
                            <input id="tc-md-symbol" type="text" required class="w-full border border-blue-300 bg-blue-50 rounded-xl px-3 py-2 text-xs font-mono font-black text-[#005BAA]">
                            <input type="hidden" id="tc-md-seq">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Trích yếu nội dung *</label>
                        <input id="tc-md-title" type="text" required placeholder="VD: Quyết định kiện toàn BCH Liên chi đoàn Khoa..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Đơn vị / Đối tượng</label>
                            <input id="tc-md-unit" type="text" placeholder="VD: LCĐ Khóa D56" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày ban hành *</label>
                            <input id="tc-md-date" type="date" required onchange="ToChucApp.previewManualSymbol()" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Người ký</label>
                        <input id="tc-md-signer" type="text" placeholder="VD: Bí thư Đoàn Học viện" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-decision')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow">Lưu vào Sổ</button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    closeModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add("hidden");
    },

    openPartyModal(defaultType = "ket-nap", recordId = null) {
        this._ensureModals();
        const rec = recordId ? this.records.find(r => r.id === recordId) : null;
        document.getElementById("tc-mp-id").value = rec ? rec.id : "";
        document.getElementById("tc-mp-title").textContent = rec ? `Kiểm tra hồ sơ: ${rec.full_name}` : "Tiếp nhận & Kiểm tra hồ sơ giấy";
        document.getElementById("tc-mp-type").value = rec ? rec.record_type : defaultType;
        document.getElementById("tc-mp-submit-date").value = rec?.submit_date || formatISO(new Date());
        document.getElementById("tc-mp-fullname").value = rec?.full_name || "";
        document.getElementById("tc-mp-unit").value = rec?.unit_name || "";
        document.getElementById("tc-mp-admission-date").value = rec?.admission_date || "";
        document.getElementById("tc-mp-status").value = rec?.paper_status || "Mới tiếp nhận";
        document.getElementById("tc-mp-missing").value = rec?.missing_note || "";
        document.getElementById("tc-mp-note").value = rec?.note || "";

        this._editingChecklist = rec?.checklist ? { ...rec.checklist } : {};
        this.renderChecklistInModal();
        document.getElementById("tc-modal-party").classList.remove("hidden");
    },

    renderChecklistInModal() {
        const type = document.getElementById("tc-mp-type").value;
        const tpl = ToChucService.CHECKLIST_TEMPLATES[type] || ToChucService.CHECKLIST_TEMPLATES["ket-nap"];
        const box = document.getElementById("tc-mp-checklist");
        if (!box) return;
        box.innerHTML = tpl.map(item => `
            <label class="flex items-start gap-2.5 p-2 rounded-xl bg-white border border-slate-200 hover:border-[#0F766E]/50 cursor-pointer text-xs">
                <input type="checkbox" data-chk-key="${item.key}" ${this._editingChecklist?.[item.key] ? "checked" : ""} onchange="ToChucApp.onChecklistToggle()" class="mt-0.5 w-4 h-4 accent-[#0F766E] rounded">
                <span class="text-slate-700 font-medium leading-snug">${this.esc(item.label)}</span>
            </label>`).join("");
    },

    toggleAllChecklist(checked) {
        document.querySelectorAll("#tc-mp-checklist input[data-chk-key]").forEach(cb => { cb.checked = checked; });
        this.onChecklistToggle();
    },

    onChecklistToggle() {
        const boxes = [...document.querySelectorAll("#tc-mp-checklist input[data-chk-key]")];
        const allChecked = boxes.length > 0 && boxes.every(b => b.checked);
        const statusSel = document.getElementById("tc-mp-status");
        if (allChecked && (statusSel.value === "Mới tiếp nhận" || statusSel.value === "Đã trả bổ sung")) {
            statusSel.value = "Đủ điều kiện (Chờ lấy số)";
        }
    },

    async handleSaveParty(e) {
        e.preventDefault();
        const id = document.getElementById("tc-mp-id").value;
        const checklist = {};
        document.querySelectorAll("#tc-mp-checklist input[data-chk-key]").forEach(cb => {
            checklist[cb.getAttribute("data-chk-key")] = cb.checked;
        });

        const payload = {
            record_type: document.getElementById("tc-mp-type").value,
            submit_date: document.getElementById("tc-mp-submit-date").value || formatISO(new Date()),
            full_name: document.getElementById("tc-mp-fullname").value.trim(),
            unit_name: document.getElementById("tc-mp-unit").value.trim(),
            admission_date: document.getElementById("tc-mp-admission-date").value || null,
            paper_status: document.getElementById("tc-mp-status").value,
            checklist,
            missing_note: document.getElementById("tc-mp-missing").value.trim(),
            note: document.getElementById("tc-mp-note").value.trim()
        };

        try {
            if (id) {
                await ToChucService.updatePartyRecord(id, payload, ModuleApp.currentUser);
                DataService.addLog(ModuleApp.currentUser.fullName, "Cập nhật hồ sơ Đảng", `${payload.full_name} (${payload.unit_name})`);
                UI.toast("Đã cập nhật hồ sơ giấy thành công!", "success");
            } else {
                await ToChucService.createPartyRecord(payload, ModuleApp.currentUser);
                DataService.addLog(ModuleApp.currentUser.fullName, "Tiếp nhận hồ sơ Đảng", `${payload.full_name} (${payload.unit_name})`);
                UI.toast("Đã tiếp nhận hồ sơ mới!", "success");
            }
            this.closeModal("tc-modal-party");
            await this.reloadAll();
        } catch (err) {
            UI.toast("Lỗi lưu hồ sơ: " + err.message, "error");
        }
    },

    async quickChangeStatus(id, newStatus) {
        try {
            await ToChucService.updatePartyRecord(id, { paper_status: newStatus }, ModuleApp.currentUser);
            const rec = this.records.find(r => r.id === id);
            if (rec) rec.paper_status = newStatus;
            UI.toast(`Đã chuyển trạng thái → ${newStatus}`, "success");
            this.renderActiveContent();
        } catch (err) {
            UI.toast("Lỗi đổi trạng thái: " + err.message, "error");
        }
    },

    async openIssueNumberModal(recordId) {
        const rec = this.records.find(r => r.id === recordId);
        if (!rec) return;
        const suffixType = rec.record_type === "chuyen-chinh-thuc" ? "NX" : "NQ";
        const today = formatISO(new Date());
        document.getElementById("tc-mi-record-id").value = rec.id;
        document.getElementById("tc-mi-date").value = today;
        document.getElementById("tc-mi-signer").value = "Bí thư Đoàn Học viện";

        const preview = document.getElementById("tc-mi-preview");
        preview.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang lấy số kế tiếp...`;
        document.getElementById("tc-modal-issue").classList.remove("hidden");

        try {
            const next = await ToChucService.getNextSymbol(new Date().getFullYear(), suffixType);
            const chk = ToChucService.getChecklistSummary(rec.record_type, rec.checklist);
            preview.innerHTML = `
                <div class="font-bold text-slate-800">${this.esc(rec.full_name)} <span class="text-slate-500 font-normal">(${this.esc(rec.unit_name)})</span></div>
                <div class="mt-1.5 flex items-center gap-2">
                    <span>Số tự động dự kiến:</span>
                    <span class="font-mono text-sm font-black text-[#005BAA] bg-white px-2.5 py-0.5 rounded-lg border border-blue-300">${next.doc_symbol}</span>
                </div>
                ${!chk.isComplete ? `<div class="mt-2 text-[11px] text-amber-700 font-bold"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Lưu ý: Hồ sơ hiện mới tick ${chk.checked}/${chk.total} giấy tờ. Bạn vẫn có thể chốt cấp số nếu đã kiểm tra bản giấy trực tiếp.</div>` : ""}`;
        } catch (err) {
            preview.innerHTML = `<span class="text-rose-600">Lỗi tính số: ${this.esc(err.message)}</span>`;
        }
    },

    async handleConfirmIssueNumber(e) {
        e.preventDefault();
        const recordId = document.getElementById("tc-mi-record-id").value;
        const rec = this.records.find(r => r.id === recordId);
        if (!rec) return;

        const issueDate = document.getElementById("tc-mi-date").value;
        const signer = document.getElementById("tc-mi-signer").value.trim();

        try {
            const { decision } = await ToChucService.issueNumberForPartyRecord(rec, issueDate, signer, ModuleApp.currentUser);
            DataService.addLog(ModuleApp.currentUser.fullName, "Cấp số hồ sơ Đảng", `${decision.doc_symbol} — ${rec.full_name}`);
            this.closeModal("tc-modal-issue");
            UI.toast(`Đã cấp số ${decision.doc_symbol} và ghi vào Sổ tập trung!`, "success");
            await this.reloadAll();
        } catch (err) {
            UI.toast("Lỗi cấp số: " + err.message, "error");
        }
    },

    async openManualDecisionModal() {
        this._ensureModals();
        document.getElementById("tc-md-date").value = formatISO(new Date());
        document.getElementById("tc-md-title").value = "";
        document.getElementById("tc-md-unit").value = "";
        document.getElementById("tc-md-signer").value = "Bí thư Đoàn Học viện";
        document.getElementById("tc-modal-decision").classList.remove("hidden");
        await this.previewManualSymbol();
    },

    async previewManualSymbol() {
        const suffixType = document.getElementById("tc-md-suffix").value;
        const dateVal = document.getElementById("tc-md-date").value || formatISO(new Date());
        const yearNum = parseInt(dateVal.slice(0, 4), 10) || new Date().getFullYear();
        try {
            const next = await ToChucService.getNextSymbol(yearNum, suffixType);
            document.getElementById("tc-md-symbol").value = next.doc_symbol;
            document.getElementById("tc-md-seq").value = next.seq_no;
        } catch (err) {
            console.error(err);
        }
    },

    async handleSaveManualDecision(e) {
        e.preventDefault();
        const suffixType = document.getElementById("tc-md-suffix").value;
        const dateVal = document.getElementById("tc-md-date").value || formatISO(new Date());
        const yearNum = parseInt(dateVal.slice(0, 4), 10) || new Date().getFullYear();
        const symbol = document.getElementById("tc-md-symbol").value.trim();
        const seqMatch = symbol.match(/^(\d+)/);
        const seqNo = seqMatch ? parseInt(seqMatch[1], 10) : (parseInt(document.getElementById("tc-md-seq").value, 10) || 1);
        const cfg = ToChucService.DOC_SUFFIX_MAP[suffixType] || ToChucService.DOC_SUFFIX_MAP.QD;

        try {
            await ToChucService.createDecision({
                year_num: yearNum,
                seq_no: seqNo,
                doc_symbol: symbol,
                doc_group: cfg.group,
                title: document.getElementById("tc-md-title").value.trim(),
                related_unit: document.getElementById("tc-md-unit").value.trim(),
                issue_date: dateVal,
                signer: document.getElementById("tc-md-signer").value.trim()
            }, ModuleApp.currentUser);
            DataService.addLog(ModuleApp.currentUser.fullName, "Vào sổ cấp số Tổ chức", `${symbol} — ${document.getElementById("tc-md-title").value.trim()}`);
            this.closeModal("tc-modal-decision");
            UI.toast(`Đã vào sổ số hiệu ${symbol}!`, "success");
            await this.reloadAll();
        } catch (err) {
            UI.toast("Lỗi lưu sổ: " + err.message, "error");
        }
    },

    pushReminderTask(recordId) {
        const rec = this.records.find(r => r.id === recordId);
        if (!rec) return;
        const chk = ToChucService.getChecklistSummary(rec.record_type, rec.checklist);
        const tasks = DataService.getTasks();
        tasks.unshift({
            id: Date.now(),
            title: `Đôn đốc bổ sung hồ sơ Đảng: ${rec.full_name} (${rec.unit_name || "Chưa rõ đơn vị"})`,
            description: `Hồ sơ còn thiếu: ${chk.missing.join("; ")}.${rec.missing_note ? " Ghi chú: " + rec.missing_note : ""}`,
            committeeId: "to-chuc",
            deadline: getTodayOffset(3),
            status: "Đang thực hiện",
            priority: "Khẩn",
            progress: 10,
            assignedBy: `${ModuleApp.currentUser.fullName} (Tổ chức cán bộ)`,
            evidenceNote: "",
            evidenceLink: "",
            directives: [],
            urgedCount: 0
        });
        DataService.saveTasks(tasks);
        DataService.addLog(ModuleApp.currentUser.fullName, "Tạo việc đôn đốc bổ sung hồ sơ", rec.full_name);
        UI.toast("Đã đẩy đầu việc đôn đốc lên Dashboard Bộ phận Tổ chức!", "success");
    },

    async handleSoftDeleteParty(id) {
        const rec = this.records.find(r => r.id === id);
        if (!rec || !confirm(`Chuyển hồ sơ của "${rec.full_name}" vào Thùng rác?`)) return;
        try {
            await ToChucService.softDeletePartyRecord(id, ModuleApp.currentUser);
            UI.toast("Đã chuyển hồ sơ vào Thùng rác.", "info");
            await this.reloadAll();
        } catch (err) {
            UI.toast("Lỗi xóa: " + err.message, "error");
        }
    },

    async handleSoftDeleteDecision(id) {
        const d = this.decisions.find(x => x.id === id);
        if (!d || !confirm(`Chuyển số hiệu "${d.doc_symbol}" vào Thùng rác?`)) return;
        try {
            await ToChucService.softDeleteDecision(id, ModuleApp.currentUser);
            UI.toast("Đã chuyển số văn bản vào Thùng rác.", "info");
            await this.reloadAll();
        } catch (err) {
            UI.toast("Lỗi xóa: " + err.message, "error");
        }
    },

    async restoreItem(kind, id) {
        try {
            if (kind === "party") await ToChucService.restorePartyRecord(id);
            else await ToChucService.restoreDecision(id);
            UI.toast("Đã khôi phục thành công!", "success");
            await this.reloadAll();
        } catch (err) {
            UI.toast("Lỗi khôi phục: " + err.message, "error");
        }
    },

    async hardDeleteItem(kind, id) {
        if (!confirm("Xóa VĨNH VIỄN mục này khỏi cơ sở dữ liệu? Thao tác không thể hoàn tác!")) return;
        try {
            if (kind === "party") await ToChucService.hardDeletePartyRecord(id);
            else await ToChucService.hardDeleteDecision(id);
            UI.toast("Đã xóa vĩnh viễn.", "info");
            await this.reloadAll();
        } catch (err) {
            UI.toast("Lỗi xóa vĩnh viễn: " + err.message, "error");
        }
    },

    exportDecisionsCSV() {
        const header = ["Số ký hiệu", "Ngày ban hành", "Trích yếu nội dung", "Đơn vị", "Người ký", "Người vào sổ"];
        const lines = [header.join(",")];
        this.decisions.forEach(d => {
            const row = [d.doc_symbol, d.issue_date || "", d.title, d.related_unit || "", d.signer || "", d.created_by || ""]
                .map(v => `"${String(v).replace(/"/g, '""')}"`);
            lines.push(row.join(","));
        });
        const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `So_Cap_So_To_Chuc_${new Date().getFullYear()}.csv`;
        a.click();
        UI.toast("Đã xuất Sổ cấp số ra tệp Excel (.csv)!", "success");
    },

    installHook() {
        if (this._initialized) return;
        this._initialized = true;
        if (typeof ModuleApp !== "undefined") {
            const origRender = ModuleApp.renderSpecialtyPlaceholder;
            ModuleApp.renderSpecialtyPlaceholder = function () {
                if (ModuleApp.committee && ModuleApp.committee.id === "to-chuc") {
                    ToChucApp.mount();
                } else if (typeof origRender === "function") {
                    origRender.apply(this, arguments);
                }
            };
        }
        // Nếu trang đã nạp xong và đang mở sẵn to-chuc.html
        if (typeof ModuleApp !== "undefined" && ModuleApp.committee && ModuleApp.committee.id === "to-chuc") {
            this.mount();
        }
    }
};

document.addEventListener("DOMContentLoaded", () => {
    ToChucApp.installHook();
});