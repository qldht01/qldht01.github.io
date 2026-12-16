/* ==========================================================================
   GIAO DIỆN CHUYÊN MÔN - BỘ PHẬN HẬU CẦN (CHẶNG 1)
   File: assets/js/hau-can-app.js
   ========================================================================== */

const HauCanApp = {
    activeTab: "budgets", // 'budgets' | 'cashbook' | 'trash'
    loading: false,
    budgets: [],
    deletedBudgets: [],
    transactions: [],
    deletedTransactions: [],

    // Bộ lọc
    budgetFilterStatus: "all",
    budgetSearch: "",
    txFilterType: "all",
    txFilterMonth: "",
    txSearch: "",

    // Trạng thái dòng hạng mục đang sửa trong Modal Dự trù
    _editingItems: [],
    _mounted: false,

    esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    todayISO() {
        if (typeof formatISO === "function") return formatISO(new Date());
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    },

    formatDateVN(iso) {
        if (!iso) return "—";
        if (typeof UI !== "undefined" && typeof UI.formatDateVN === "function") return UI.formatDateVN(iso);
        const p = String(iso).slice(0, 10).split("-");
        return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
    },

    toast(msg, type = "info") {
        if (typeof UI !== "undefined" && typeof UI.toast === "function") UI.toast(msg, type);
        else alert(msg);
    },

    canLeadAction() {
        const u = (typeof ModuleApp !== "undefined" && ModuleApp.currentUser) || null;
        if (!u) return false;
        if (["admin", "bithu", "phobithu", "leadership"].includes(u.role)) return true;
        if (Array.isArray(u.assignments) && u.assignments.length > 0) {
            return u.assignments.some(a => a.committeeId === "hau-can" && a.level === "lead");
        }
        return u.committeeId === "hau-can";
    },

    getRoleBadge() {
        const u = (typeof ModuleApp !== "undefined" && ModuleApp.currentUser) || null;
        if (!u) return { text: "Khách", icon: "fa-user", cls: "bg-white/20 text-white" };
        if (u.role === "admin") return { text: "Quyền Quản trị (Admin)", icon: "fa-crown", cls: "bg-amber-400 text-slate-900" };
        if (u.role === "bithu" || u.role === "phobithu" || u.role === "leadership") {
            return { text: "Quyền Lãnh đạo Đoàn", icon: "fa-star", cls: "bg-amber-400 text-slate-900" };
        }
        if (this.canLeadAction()) return { text: "Quyền Phụ trách chính", icon: "fa-shield-halved", cls: "bg-amber-400 text-slate-900" };
        return { text: "Quyền Hỗ trợ", icon: "fa-user-check", cls: "bg-white/20 text-white" };
    },

    // =========================================================================
    // 1. TỰ ĐỘNG GẮN VÀO TAB "CHỨC NĂNG CHUYÊN MÔN" CỦA modules/hau-can.html
    // =========================================================================
    mount() {
        const host = document.getElementById("view-specialty");
        if (!host) return;
        this.renderShell(host);
        this.ensureModals();
        this.reloadAll();
    },

    installHook() {
        if (this._mounted) return;
        this._mounted = true;
        if (typeof ModuleApp !== "undefined") {
            const origRender = ModuleApp.renderSpecialtyPlaceholder;
            ModuleApp.renderSpecialtyPlaceholder = function () {
                if (ModuleApp.committee && ModuleApp.committee.id === "hau-can") {
                    HauCanApp.mount();
                } else if (typeof origRender === "function") {
                    origRender.apply(this, arguments);
                }
            };
            if (ModuleApp.committee && ModuleApp.committee.id === "hau-can") {
                this.mount();
            }
        }
    },

   renderShell(host) {
        const badge = this.getRoleBadge();
        host.innerHTML = `
        <div id="hc-app-shell" class="space-y-4">
            <!-- Banner đầu trang chuyên môn -->
            <div class="rounded-2xl bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#6D28D9] text-white p-5 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div class="flex items-start gap-3.5">
                    <div class="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center text-2xl shrink-0 border border-white/20">
                        <i class="fa-solid fa-boxes-stacked"></i>
                    </div>
                    <div>
                        <div class="flex flex-wrap items-center gap-2">
                            <h2 class="text-base sm:text-lg font-black tracking-tight uppercase">Không gian Nghiệp vụ Hậu cần – Tài chính</h2>
                        </div>
                        <p class="text-xs text-purple-100 mt-1">Dự trù & quyết toán kinh phí sự kiện, sổ quỹ thu–chi kèm ảnh chứng từ, kho vật tư và bảo đảm hậu cần.</p>
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <button onclick="HauCanApp.openBudgetModal()" class="px-3.5 py-2 rounded-xl bg-white text-[#6D28D9] hover:bg-purple-50 text-xs font-extrabold shadow-sm transition">
                        <i class="fa-solid fa-file-invoice-dollar mr-1.5"></i>+ Lập Dự trù
                    </button>
                    <button onclick="HauCanApp.openTxModal('chi')" class="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-extrabold shadow-sm transition">
                        <i class="fa-solid fa-money-bill-transfer mr-1.5"></i>+ Ghi Thu / Chi
                    </button>
                    <button onclick="HauCanApp.reloadAll()" title="Làm mới dữ liệu" class="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition">
                        <i class="fa-solid fa-rotate"></i>
                    </button>
                </div>
            </div>

            <!-- Thanh điều hướng phân khu -->
            <div id="hc-tabs-bar" class="bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200 flex flex-wrap items-center gap-1.5">
                <button id="hc-tab-budgets" onclick="HauCanApp.switchTab('budgets')">
                    <i class="fa-solid fa-file-invoice-dollar"></i>1. Dự trù & Quyết toán
                    <span id="hc-badge-budgets" class="px-1.5 py-0.5 rounded-full text-[10px] bg-white/80 text-slate-700">0</span>
                </button>
                <button id="hc-tab-cashbook" onclick="HauCanApp.switchTab('cashbook')">
                    <i class="fa-solid fa-wallet"></i>2. Sổ quỹ Thu – Chi
                    <span id="hc-badge-cashbook" class="px-1.5 py-0.5 rounded-full text-[10px] bg-white/80 text-slate-700">0</span>
                </button>
                <button id="hc-tab-trash" onclick="HauCanApp.switchTab('trash')">
                    <i class="fa-solid fa-trash-can"></i>Thùng rác
                    <span id="hc-badge-trash" class="px-1.5 py-0.5 rounded-full text-[10px] bg-white/80 text-slate-700">0</span>
                </button>
            </div>

            <!-- Vùng hiển thị nội dung phân khu -->
            <div id="hc-tab-body" class="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 min-h-[320px]"></div>
        </div>`;
        this._updateTabStyles();
    },

    _updateTabStyles() {
        ["budgets", "cashbook", "trash"].forEach(t => {
            const btn = document.getElementById(`hc-tab-${t}`);
            if (!btn) return;
            const ml = t === "trash" ? "ml-auto" : "";
            btn.className = t === this.activeTab
                ? `px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition bg-[#7C3AED] text-white shadow ${ml}`
                : `px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition text-slate-600 hover:bg-slate-200/70 ${ml}`;
        });
    },

    switchTab(tab) {
        this.activeTab = tab;
        this._updateTabStyles();
        this.renderActiveContent();
    },

    async reloadAll() {
        this.loading = true;
        this.renderActiveContent();
        try {
            const [allBudgets, allTx] = await Promise.all([
                HauCanService.fetchBudgets(true),
                HauCanService.fetchTransactions(true)
            ]);
            this.budgets = allBudgets.filter(b => !b.deleted_at);
            this.deletedBudgets = allBudgets.filter(b => !!b.deleted_at);
            this.transactions = allTx.filter(t => !t.deleted_at);
            this.deletedTransactions = allTx.filter(t => !!t.deleted_at);
            this.renderTabBadges();
        } catch (err) {
            const body = document.getElementById("hc-tab-body");
            if (body) {
                body.innerHTML = `<div class="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                    <div class="font-extrabold mb-1"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Chưa tải được dữ liệu Hậu cần từ Supabase</div>
                    <div>${this.esc(err.message)}</div>
                    <div class="mt-2 text-slate-600">Hãy kiểm tra đã chạy đoạn SQL tạo bảng <code>hc_budgets</code> và <code>hc_transactions</code> trên đúng dự án Supabase chưa.</div>
                </div>`;
            }
            this.loading = false;
            return;
        }
        this.loading = false;
        this.renderActiveContent();
    },

    renderTabBadges() {
        const b1 = document.getElementById("hc-badge-budgets");
        if (b1) b1.textContent = this.budgets.length;
        const b2 = document.getElementById("hc-badge-cashbook");
        if (b2) b2.textContent = this.transactions.length;
        const bTrash = document.getElementById("hc-badge-trash");
        if (bTrash) bTrash.textContent = this.deletedBudgets.length + this.deletedTransactions.length;
    },

    renderActiveContent() {
        const body = document.getElementById("hc-tab-body");
        if (!body) return;
        if (this.loading) {
            body.innerHTML = `<div class="py-16 text-center text-xs text-slate-400"><i class="fa-solid fa-spinner fa-spin text-xl text-[#7C3AED] mb-2 block"></i>Đang đồng bộ dữ liệu Hậu cần...</div>`;
            return;
        }
        if (this.activeTab === "budgets") this.renderBudgetsTab(body);
        else if (this.activeTab === "cashbook") this.renderCashbookTab(body);
        else if (this.activeTab === "trash") this.renderTrashTab(body);
    },

    // =========================================================================
    // 2. PHÂN KHU 1: DỰ TRÙ & QUYẾT TOÁN KINH PHÍ
    // =========================================================================
    getBudgetActualFromCashbook(budgetId) {
        return this.transactions
            .filter(t => t.tx_type === "chi" && t.budget_id === budgetId)
            .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    },

    renderBudgetsTab(container) {
        const isLead = this.canLeadAction();
        const q = this.budgetSearch.trim().toLowerCase();
        const filtered = this.budgets.filter(b => {
            if (this.budgetFilterStatus !== "all" && b.status !== this.budgetFilterStatus) return false;
            if (q) {
                const hay = `${b.event_name} ${b.proposer} ${b.note}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const totalEstApproved = this.budgets
            .filter(b => b.status === "Đã duyệt" || b.status === "Đã quyết toán")
            .reduce((s, b) => s + (Number(b.total_estimated) || 0), 0);
        const totalActualAll = this.budgets.reduce((s, b) => {
            const actual = Math.max(Number(b.total_actual) || 0, this.getBudgetActualFromCashbook(b.id));
            return s + actual;
        }, 0);
        const pendingCount = this.budgets.filter(b => b.status === "Trình duyệt").length;

        const statusStyle = {
            "Dự thảo": "bg-slate-100 text-slate-700 border-slate-200",
            "Trình duyệt": "bg-amber-50 text-amber-800 border-amber-200",
            "Đã duyệt": "bg-blue-50 text-blue-800 border-blue-200",
            "Đã quyết toán": "bg-emerald-50 text-emerald-700 border-emerald-200"
        };

        const rowsHtml = filtered.length === 0
            ? `<tr><td colspan="6" class="py-12 text-center text-xs text-slate-400">Chưa có phiếu dự trù kinh phí nào. Bấm <strong>+ Lập Dự trù</strong> ở góc trên để tạo mới.</td></tr>`
            : filtered.map(b => {
                const est = Number(b.total_estimated) || 0;
                const txChi = this.getBudgetActualFromCashbook(b.id);
                const act = Math.max(Number(b.total_actual) || 0, txChi);
                const diff = act - est;
                const overBudget = act > est && est > 0;
                const itemCount = Array.isArray(b.items) ? b.items.length : 0;

                return `
                <tr class="border-b border-slate-100 hover:bg-purple-50/30 transition">
                    <td class="py-3 px-3">
                        <div class="font-extrabold text-xs text-slate-800">${this.esc(b.event_name)}</div>
                        <div class="text-[11px] text-slate-500 mt-0.5">
                            <i class="fa-regular fa-calendar mr-1"></i>${this.formatDateVN(b.event_date)}
                            • ${itemCount} hạng mục
                            ${b.proposer ? `• Đề xuất: <strong>${this.esc(b.proposer)}</strong>` : ""}
                        </div>
                    </td>
                    <td class="py-3 px-3 text-right font-mono font-bold text-xs text-slate-800">${HauCanService.formatMoney(est)}</td>
                    <td class="py-3 px-3 text-right font-mono font-bold text-xs ${overBudget ? "text-rose-600" : "text-emerald-700"}">
                        ${HauCanService.formatMoney(act)}
                        ${txChi > 0 ? `<div class="text-[10px] font-sans font-normal text-slate-400">Sổ quỹ đã chi: ${HauCanService.formatMoney(txChi)}</div>` : ""}
                    </td>
                    <td class="py-3 px-3 text-right text-[11px] font-bold">
                        ${act === 0
                            ? `<span class="text-slate-400">Chưa chi</span>`
                            : overBudget
                                ? `<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Vượt ${HauCanService.formatMoney(diff)}</span>`
                                : `<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Còn ${HauCanService.formatMoney(est - act)}</span>`}
                    </td>
                    <td class="py-3 px-3 text-center">
                        <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${statusStyle[b.status] || statusStyle["Dự thảo"]}">${this.esc(b.status)}</span>
                    </td>
                    <td class="py-3 px-3">
                        <div class="flex items-center justify-end gap-1">
                            ${b.status === "Dự thảo" ? `<button onclick="HauCanApp.changeBudgetStatus('${b.id}', 'Trình duyệt')" class="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-extrabold" title="Gửi trình duyệt">Trình duyệt</button>` : ""}
                            ${isLead && b.status === "Trình duyệt" ? `<button onclick="HauCanApp.changeBudgetStatus('${b.id}', 'Đã duyệt')" class="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-extrabold" title="Duyệt dự toán">Duyệt</button>` : ""}
                            ${isLead && b.status === "Đã duyệt" ? `<button onclick="HauCanApp.changeBudgetStatus('${b.id}', 'Đã quyết toán')" class="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold" title="Chốt quyết toán">Quyết toán</button>` : ""}
                            <button onclick="HauCanApp.openTxModal('chi', '${b.id}')" title="Ghi nhanh phiếu Chi vào Sổ quỹ cho sự kiện này" class="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"><i class="fa-solid fa-money-bill-wave"></i></button>
                            <button onclick="HauCanApp.exportBudgetWord('${b.id}')" title="Xuất bảng Dự trù / Quyết toán ra Word (.doc)" class="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"><i class="fa-solid fa-file-word"></i></button>
                            <button onclick="HauCanApp.openBudgetModal('${b.id}')" title="Xem chi tiết / Sửa hạng mục" class="p-1.5 rounded-lg text-[#7C3AED] hover:bg-purple-50"><i class="fa-solid fa-pen-to-square"></i></button>
                            <button onclick="HauCanApp.handleSoftDelete('budget', '${b.id}')" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                        </div>
                    </td>
                </tr>`;
            }).join("");

        container.innerHTML = `
        <div class="space-y-4">
            <!-- 4 thẻ tổng hợp -->
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                    <div class="text-[11px] font-bold text-slate-500">Tổng phiếu dự trù</div>
                    <div class="text-xl font-black text-slate-800 mt-1">${this.budgets.length}</div>
                </div>
                <div class="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                    <div class="text-[11px] font-bold text-amber-800">Đang chờ duyệt</div>
                    <div class="text-xl font-black text-amber-700 mt-1">${pendingCount}</div>
                </div>
                <div class="rounded-xl border border-purple-200 bg-purple-50/70 p-3.5">
                    <div class="text-[11px] font-bold text-purple-800">Tổng dự toán đã duyệt</div>
                    <div class="text-base sm:text-lg font-black text-[#6D28D9] mt-1 font-mono">${HauCanService.formatMoney(totalEstApproved)}</div>
                </div>
                <div class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                    <div class="text-[11px] font-bold text-emerald-800">Tổng thực chi ghi nhận</div>
                    <div class="text-base sm:text-lg font-black text-emerald-700 mt-1 font-mono">${HauCanService.formatMoney(totalActualAll)}</div>
                </div>
            </div>

            <!-- Thanh lọc & tìm kiếm -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div class="flex flex-wrap items-center gap-1.5">
                    ${["all", ...HauCanService.BUDGET_STATUSES].map(st => `
                        <button onclick="HauCanApp.budgetFilterStatus = '${st}'; HauCanApp.renderActiveContent()"
                                class="px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${this.budgetFilterStatus === st ? "bg-[#7C3AED] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">
                            ${st === "all" ? "Tất cả" : st}
                        </button>`).join("")}
                </div>
                <div class="relative w-full sm:w-64">
                    <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-3 top-1/2 -translate-y-1/2"></i>
                    <input type="text" value="${this.esc(this.budgetSearch)}" oninput="HauCanApp.budgetSearch = this.value; HauCanApp.renderActiveContent()" placeholder="Tìm tên sự kiện, người đề xuất..." class="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#7C3AED]/30">
                </div>
            </div>

            <!-- Bảng dự trù -->
            <div class="overflow-x-auto rounded-xl border border-slate-200">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase">
                            <th class="py-2.5 px-3">Sự kiện / Chương trình</th>
                            <th class="py-2.5 px-3 text-right">Dự toán</th>
                            <th class="py-2.5 px-3 text-right">Thực chi</th>
                            <th class="py-2.5 px-3 text-right">Đối chiếu</th>
                            <th class="py-2.5 px-3 text-center">Trạng thái</th>
                            <th class="py-2.5 px-3 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        </div>`;
    },

    // =========================================================================
    // 3. PHÂN KHU 2: SỔ QUỸ THU - CHI & HÓA ĐƠN CHỨNG TỪ
    // =========================================================================
    renderCashbookTab(container) {
        const q = this.txSearch.trim().toLowerCase();
        const filtered = this.transactions.filter(t => {
            if (this.txFilterType !== "all" && t.tx_type !== this.txFilterType) return false;
            if (this.txFilterMonth && !(t.tx_date || "").startsWith(this.txFilterMonth)) return false;
            if (q) {
                const hay = `${t.description} ${t.category} ${t.counterparty} ${t.budget_name}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const totalThu = this.transactions.filter(t => t.tx_type === "thu").reduce((s, t) => s + (Number(t.amount) || 0), 0);
        const totalChi = this.transactions.filter(t => t.tx_type === "chi").reduce((s, t) => s + (Number(t.amount) || 0), 0);
        const balance = totalThu - totalChi;

        const rowsHtml = filtered.length === 0
            ? `<tr><td colspan="6" class="py-12 text-center text-xs text-slate-400">Chưa có giao dịch thu – chi nào khớp bộ lọc.</td></tr>`
            : filtered.map(t => {
                const isThu = t.tx_type === "thu";
                return `
                <tr class="border-b border-slate-100 hover:bg-slate-50/70 transition">
                    <td class="py-3 px-3 text-xs font-semibold text-slate-600 whitespace-nowrap">${this.formatDateVN(t.tx_date)}</td>
                    <td class="py-3 px-3">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${isThu ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-rose-50 text-rose-700 border border-rose-200"}">
                            ${isThu ? "PHIẾU THU" : "PHIẾU CHI"}
                        </span>
                        <div class="text-[11px] font-bold text-slate-700 mt-1">${this.esc(t.category)}</div>
                    </td>
                    <td class="py-3 px-3">
                        <div class="text-xs font-bold text-slate-800">${this.esc(t.description)}</div>
                        <div class="text-[11px] text-slate-500 mt-0.5">
                            ${t.counterparty ? `Đối tượng: <strong>${this.esc(t.counterparty)}</strong>` : ""}
                            ${t.budget_name ? `${t.counterparty ? " • " : ""}Sự kiện: <span class="text-[#7C3AED] font-semibold">${this.esc(t.budget_name)}</span>` : ""}
                        </div>
                    </td>
                    <td class="py-3 px-3 text-right font-mono font-black text-xs whitespace-nowrap ${isThu ? "text-emerald-700" : "text-rose-600"}">
                        ${isThu ? "+" : "-"}${HauCanService.formatMoney(t.amount)}
                    </td>
                    <td class="py-3 px-3 text-center">
                        ${t.receipt_url
                            ? `<button onclick="HauCanApp.openReceiptViewer('${this.esc(t.receipt_url)}', '${this.esc(t.receipt_name || t.description)}')" class="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-[#6D28D9] border border-purple-200 text-[11px] font-bold">
                                <i class="fa-solid fa-paperclip mr-1"></i>Xem HĐ
                               </button>`
                            : `<span class="text-[11px] text-slate-400 italic">Không có</span>`}
                    </td>
                    <td class="py-3 px-3 text-right whitespace-nowrap">
                        <button onclick="HauCanApp.openTxModal('${t.tx_type}', null, '${t.id}')" title="Sửa phiếu" class="p-1.5 rounded-lg text-[#7C3AED] hover:bg-purple-50"><i class="fa-solid fa-pen-to-square"></i></button>
                        <button onclick="HauCanApp.handleSoftDelete('tx', '${t.id}')" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>`;
            }).join("");

        container.innerHTML = `
        <div class="space-y-4">
            <!-- 3 thẻ dòng tiền -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-center justify-between">
                    <div>
                        <div class="text-[11px] font-bold text-emerald-800 uppercase">Tổng Thu</div>
                        <div class="text-lg font-black text-emerald-700 font-mono mt-1">+${HauCanService.formatMoney(totalThu)}</div>
                    </div>
                    <i class="fa-solid fa-arrow-trend-up text-2xl text-emerald-400"></i>
                </div>
                <div class="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-center justify-between">
                    <div>
                        <div class="text-[11px] font-bold text-rose-800 uppercase">Tổng Chi</div>
                        <div class="text-lg font-black text-rose-600 font-mono mt-1">-${HauCanService.formatMoney(totalChi)}</div>
                    </div>
                    <i class="fa-solid fa-arrow-trend-down text-2xl text-rose-400"></i>
                </div>
                <div class="rounded-xl border ${balance >= 0 ? "border-purple-200 bg-purple-50/80" : "border-rose-300 bg-rose-100/70"} p-4 flex items-center justify-between">
                    <div>
                        <div class="text-[11px] font-bold text-slate-700 uppercase">Tồn quỹ thực tế</div>
                        <div class="text-lg font-black font-mono mt-1 ${balance >= 0 ? "text-[#6D28D9]" : "text-rose-700"}">${HauCanService.formatMoney(balance)}</div>
                    </div>
                    <i class="fa-solid fa-vault text-2xl text-[#7C3AED]/60"></i>
                </div>
            </div>

            <!-- Thanh công cụ Sổ quỹ -->
            <div class="flex flex-wrap items-center justify-between gap-2.5">
                <div class="flex flex-wrap items-center gap-1.5">
                    ${[
                        { id: "all", label: "Tất cả" },
                        { id: "thu", label: "Phiếu Thu" },
                        { id: "chi", label: "Phiếu Chi" }
                    ].map(f => `
                        <button onclick="HauCanApp.txFilterType = '${f.id}'; HauCanApp.renderActiveContent()"
                                class="px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${this.txFilterType === f.id ? "bg-[#7C3AED] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">${f.label}</button>`).join("")}
                    <input type="month" value="${this.esc(this.txFilterMonth)}" onchange="HauCanApp.txFilterMonth = this.value; HauCanApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-700">
                    ${this.txFilterMonth ? `<button onclick="HauCanApp.txFilterMonth = ''; HauCanApp.renderActiveContent()" class="text-[11px] text-rose-600 font-bold hover:underline">Bỏ lọc tháng</button>` : ""}
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <div class="relative w-52">
                        <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-3 top-1/2 -translate-y-1/2"></i>
                        <input type="text" value="${this.esc(this.txSearch)}" oninput="HauCanApp.txSearch = this.value; HauCanApp.renderActiveContent()" placeholder="Tìm diễn giải, người nộp/nhận..." class="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs outline-none">
                    </div>
                    <button onclick="HauCanApp.openTxModal('thu')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">+ Phiếu Thu</button>
                    <button onclick="HauCanApp.openTxModal('chi')" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold">+ Phiếu Chi</button>
                    <button onclick="HauCanApp.exportCashbookCSV()" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold"><i class="fa-solid fa-file-excel mr-1"></i>Xuất Excel</button>
                </div>
            </div>

            <!-- Bảng Sổ quỹ -->
            <div class="overflow-x-auto rounded-xl border border-slate-200">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase">
                            <th class="py-2.5 px-3">Ngày</th>
                            <th class="py-2.5 px-3">Loại / Hạng mục</th>
                            <th class="py-2.5 px-3">Nội dung diễn giải</th>
                            <th class="py-2.5 px-3 text-right">Số tiền</th>
                            <th class="py-2.5 px-3 text-center">Chứng từ</th>
                            <th class="py-2.5 px-3 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        </div>`;
    },

    // =========================================================================
    // 4. PHÂN KHU THÙNG RÁC AN TOÀN
    // =========================================================================
    renderTrashTab(container) {
        const isLead = this.canLeadAction();
        if (this.deletedBudgets.length === 0 && this.deletedTransactions.length === 0) {
            container.innerHTML = `<div class="py-16 text-center text-xs text-slate-400"><i class="fa-solid fa-trash-can text-2xl text-slate-300 mb-2 block"></i>Thùng rác đang trống.</div>`;
            return;
        }
        container.innerHTML = `
        <div class="space-y-5">
            ${!isLead ? `<div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold"><i class="fa-solid fa-lock mr-1"></i>Tài khoản Hỗ trợ chỉ xem được thùng rác. Chỉ <strong>Phụ trách chính</strong> hoặc <strong>Admin</strong> mới được khôi phục / xóa vĩnh viễn chứng từ tài chính.</div>` : ""}

            ${this.deletedBudgets.length > 0 ? `
            <div>
                <h4 class="text-xs font-extrabold text-slate-700 uppercase mb-2">Phiếu Dự trù đã xóa (${this.deletedBudgets.length})</h4>
                <div class="space-y-2">
                    ${this.deletedBudgets.map(b => `
                        <div class="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                            <div>
                                <div class="text-xs font-extrabold text-slate-800">${this.esc(b.event_name)} — <span class="font-mono text-[#7C3AED]">${HauCanService.formatMoney(b.total_estimated)}</span></div>
                                <div class="text-[11px] text-slate-500">Xóa bởi: ${this.esc(b.deleted_by || "—")}</div>
                            </div>
                            ${isLead ? `<div class="flex items-center gap-1.5">
                                <button onclick="HauCanApp.restoreItem('budget', '${b.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Khôi phục</button>
                                <button onclick="HauCanApp.hardDeleteItem('budget', '${b.id}')" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">Xóa hẳn</button>
                            </div>` : ""}
                        </div>`).join("")}
                </div>
            </div>` : ""}

            ${this.deletedTransactions.length > 0 ? `
            <div>
                <h4 class="text-xs font-extrabold text-slate-700 uppercase mb-2">Phiếu Thu – Chi đã xóa (${this.deletedTransactions.length})</h4>
                <div class="space-y-2">
                    ${this.deletedTransactions.map(t => `
                        <div class="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                            <div>
                                <div class="text-xs font-extrabold text-slate-800">[${t.tx_type === "thu" ? "THU" : "CHI"}] ${this.esc(t.description)} — <span class="font-mono">${HauCanService.formatMoney(t.amount)}</span></div>
                                <div class="text-[11px] text-slate-500">Ngày ${this.formatDateVN(t.tx_date)} • Xóa bởi: ${this.esc(t.deleted_by || "—")}</div>
                            </div>
                            ${isLead ? `<div class="flex items-center gap-1.5">
                                <button onclick="HauCanApp.restoreItem('tx', '${t.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Khôi phục</button>
                                <button onclick="HauCanApp.hardDeleteItem('tx', '${t.id}')" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">Xóa hẳn</button>
                            </div>` : ""}
                        </div>`).join("")}
                </div>
            </div>` : ""}
        </div>`;
    },

    // =========================================================================
    // 5. MODALS: DỰ TRÙ KINH PHÍ • PHIẾU THU/CHI • XEM ẢNH HÓA ĐƠN
    // =========================================================================
    ensureModals() {
        if (document.getElementById("hc-modal-budget")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <!-- Modal Lập / Sửa Phiếu Dự trù & Quyết toán -->
        <div id="hc-modal-budget" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto border border-slate-200">
                <div class="bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] px-5 py-3.5 text-white flex items-center justify-between sticky top-0 z-10">
                    <h3 id="hc-mb-title" class="font-extrabold text-sm uppercase">Lập Phiếu Dự trù Kinh phí Sự kiện</h3>
                    <button type="button" onclick="HauCanApp.closeModal('hc-modal-budget')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="HauCanApp.handleSaveBudget(event)" class="p-5 space-y-4">
                    <input type="hidden" id="hc-mb-id">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div class="sm:col-span-2">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tên sự kiện / Chương trình *</label>
                            <input id="hc-mb-event" type="text" required placeholder="VD: Lễ kỷ niệm ngày thành lập Đoàn 26/3" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày dự kiến tổ chức</label>
                            <input id="hc-mb-date" type="date" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Người lập / Bộ phận đề xuất</label>
                            <input id="hc-mb-proposer" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Trạng thái</label>
                            <select id="hc-mb-status" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-slate-50">
                                <option value="Dự thảo">Dự thảo</option>
                                <option value="Trình duyệt">Trình duyệt</option>
                                <option value="Đã duyệt">Đã duyệt</option>
                                <option value="Đã quyết toán">Đã quyết toán</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ghi chú nguồn kinh phí</label>
                            <input id="hc-mb-note" type="text" placeholder="VD: Quỹ Đoàn / Xin kinh phí Học viện" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>

                    <!-- Bảng hạng mục dự trù -->
                    <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                        <div class="flex items-center justify-between">
                            <span class="text-xs font-extrabold text-slate-700"><i class="fa-solid fa-list-ol text-[#7C3AED] mr-1.5"></i>Chi tiết hạng mục Dự toán & Thực chi</span>
                            <button type="button" onclick="HauCanApp.addBudgetRow()" class="px-2.5 py-1 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[11px] font-bold">+ Thêm hạng mục</button>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr class="text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                                        <th class="py-1.5 pr-1.5">Nội dung chi *</th>
                                        <th class="py-1.5 px-1 w-20">ĐVT</th>
                                        <th class="py-1.5 px-1 w-16 text-right">SL</th>
                                        <th class="py-1.5 px-1 w-28 text-right">Đơn giá (đ)</th>
                                        <th class="py-1.5 px-1 w-28 text-right">Thành tiền DT</th>
                                        <th class="py-1.5 px-1 w-28 text-right">Thực chi (đ)</th>
                                        <th class="py-1.5 pl-1 w-8"></th>
                                    </tr>
                                </thead>
                                <tbody id="hc-mb-items-body"></tbody>
                            </table>
                        </div>
                        <div id="hc-mb-totals-bar" class="flex flex-wrap items-center justify-end gap-4 pt-2 border-t border-slate-200 text-xs"></div>
                    </div>

                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="HauCanApp.closeModal('hc-modal-budget')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-extrabold shadow">Lưu phiếu dự trù</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal Ghi Phiếu Thu / Chi & Tải ảnh hóa đơn -->
        <div id="hc-modal-tx" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto border border-slate-200">
                <div id="hc-mt-header" class="bg-rose-600 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="hc-mt-title" class="font-extrabold text-sm uppercase">Ghi Phiếu Chi</h3>
                    <button type="button" onclick="HauCanApp.closeModal('hc-modal-tx')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="HauCanApp.handleSaveTx(event)" class="p-5 space-y-3.5">
                    <input type="hidden" id="hc-mt-id">
                    <input type="hidden" id="hc-mt-existing-url">
                    <input type="hidden" id="hc-mt-existing-name">

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Loại phiếu *</label>
                            <select id="hc-mt-type" onchange="HauCanApp.syncTxCategories()" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-extrabold">
                                <option value="chi">Phiếu CHI (-)</option>
                                <option value="thu">Phiếu THU (+)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày giao dịch *</label>
                            <input id="hc-mt-date" type="date" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Khoản mục *</label>
                            <select id="hc-mt-category" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold"></select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Số tiền (VNĐ) *</label>
                            <input id="hc-mt-amount" type="number" min="0" step="1000" required placeholder="VD: 500000" class="w-full border-2 border-purple-300 rounded-xl px-3 py-2 text-sm font-mono font-black text-slate-800">
                        </div>
                    </div>

                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Gắn với Sự kiện dự trù (nếu có)</label>
                        <select id="hc-mt-budget" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"></select>
                    </div>

                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Nội dung diễn giải *</label>
                        <input id="hc-mt-desc" type="text" required placeholder="VD: In 02 băng rôn + 01 phông bạt hội trường" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                    </div>

                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Người nộp / Người nhận tiền</label>
                        <input id="hc-mt-party" type="text" placeholder="VD: Đ/c Nguyễn Văn A / Cửa hàng in ấn..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                    </div>

                    <div class="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-3 space-y-1.5">
                        <label class="block text-[11px] font-extrabold text-slate-700"><i class="fa-solid fa-camera text-[#7C3AED] mr-1"></i>Đính kèm ảnh Hóa đơn / Biên nhận (Ảnh hoặc PDF)</label>
                        <input id="hc-mt-file" type="file" accept="image/*,.pdf" class="w-full text-xs text-slate-600 file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-purple-100 file:text-[#6D28D9] file:font-bold">
                        <div id="hc-mt-file-status" class="text-[11px] text-slate-500"></div>
                    </div>

                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="HauCanApp.closeModal('hc-modal-tx')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button id="hc-mt-submit" type="submit" class="px-5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-extrabold shadow">Lưu vào Sổ quỹ</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal Xem ảnh / PDF chứng từ trực tiếp -->
        <div id="hc-modal-viewer" class="hidden fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
                <div class="bg-slate-800 px-5 py-3 text-white flex items-center justify-between">
                    <h3 id="hc-mv-title" class="font-extrabold text-xs sm:text-sm truncate pr-4">Xem chứng từ</h3>
                    <div class="flex items-center gap-2">
                        <a id="hc-mv-download" href="#" target="_blank" rel="noopener" class="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold"><i class="fa-solid fa-up-right-from-square mr-1"></i>Mở tab mới</a>
                        <button type="button" onclick="HauCanApp.closeModal('hc-modal-viewer')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                    </div>
                </div>
                <div id="hc-mv-body" class="p-4 bg-slate-100 overflow-auto flex-1 flex items-center justify-center min-h-[400px]"></div>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    closeModal(id) {
        document.getElementById(id)?.classList.add("hidden");
    },

    // --- Xử lý Modal Dự trù ---
    openBudgetModal(budgetId = null) {
        this.ensureModals();
        const b = budgetId ? this.budgets.find(x => x.id === budgetId) : null;
        const isLead = this.canLeadAction();

        document.getElementById("hc-mb-id").value = b ? b.id : "";
        document.getElementById("hc-mb-title").textContent = b ? `Cập nhật Dự trù: ${b.event_name}` : "Lập Phiếu Dự trù Kinh phí Sự kiện";
        document.getElementById("hc-mb-event").value = b?.event_name || "";
        document.getElementById("hc-mb-date").value = b?.event_date || this.todayISO();
        document.getElementById("hc-mb-proposer").value = b?.proposer || (ModuleApp?.currentUser?.fullName || "");
        document.getElementById("hc-mb-note").value = b?.note || "";

        const stSelect = document.getElementById("hc-mb-status");
        stSelect.value = b?.status || "Dự thảo";
        // Khóa trạng thái Đã duyệt / Đã quyết toán với tài khoản Hỗ trợ
        Array.from(stSelect.options).forEach(opt => {
            if (!isLead && (opt.value === "Đã duyệt" || opt.value === "Đã quyết toán")) {
                opt.disabled = true;
            } else {
                opt.disabled = false;
            }
        });

        this._editingItems = Array.isArray(b?.items) && b.items.length
            ? b.items.map(it => ({ ...it }))
            : [{ name: "", unit: "Cái", qty: 1, unit_price: 0, actual_amount: 0, note: "" }];
        this.renderBudgetItemRows();
        document.getElementById("hc-modal-budget").classList.remove("hidden");
    },

    renderBudgetItemRows() {
        const tbody = document.getElementById("hc-mb-items-body");
        if (!tbody) return;
        tbody.innerHTML = this._editingItems.map((it, i) => {
            const est = Math.round((Number(it.qty) || 0) * (Number(it.unit_price) || 0));
            return `
            <tr class="border-b border-slate-200/70">
                <td class="py-1.5 pr-1.5"><input value="${this.esc(it.name)}" oninput="HauCanApp._editingItems[${i}].name = this.value" placeholder="VD: Nước suối đại biểu" class="w-full border border-slate-200 bg-white rounded-lg px-2 py-1 text-xs"></td>
                <td class="py-1.5 px-1"><input value="${this.esc(it.unit || "")}" oninput="HauCanApp._editingItems[${i}].unit = this.value" placeholder="Thùng" class="w-full border border-slate-200 bg-white rounded-lg px-2 py-1 text-xs"></td>
                <td class="py-1.5 px-1"><input type="number" min="0" step="0.5" value="${it.qty ?? 1}" oninput="HauCanApp.updateBudgetItemNum(${i}, 'qty', this.value)" class="w-full border border-slate-200 bg-white rounded-lg px-1.5 py-1 text-xs text-right font-mono"></td>
                <td class="py-1.5 px-1"><input type="number" min="0" step="1000" value="${it.unit_price ?? 0}" oninput="HauCanApp.updateBudgetItemNum(${i}, 'unit_price', this.value)" class="w-full border border-slate-200 bg-white rounded-lg px-1.5 py-1 text-xs text-right font-mono"></td>
                <td id="hc-mb-row-est-${i}" class="py-1.5 px-1 text-right font-mono font-bold text-slate-700 whitespace-nowrap">${HauCanService.formatMoney(est)}</td>
                <td class="py-1.5 px-1"><input type="number" min="0" step="1000" value="${it.actual_amount ?? 0}" oninput="HauCanApp.updateBudgetItemNum(${i}, 'actual_amount', this.value)" class="w-full border border-slate-200 bg-white rounded-lg px-1.5 py-1 text-xs text-right font-mono text-emerald-700 font-bold"></td>
                <td class="py-1.5 pl-1 text-center"><button type="button" onclick="HauCanApp.removeBudgetRow(${i})" class="text-rose-500 hover:bg-rose-50 p-1 rounded"><i class="fa-solid fa-xmark"></i></button></td>
            </tr>`;
        }).join("");
        this.updateBudgetTotalsUI();
    },

    updateBudgetItemNum(idx, field, val) {
        if (!this._editingItems[idx]) return;
        this._editingItems[idx][field] = Number(val) || 0;
        const it = this._editingItems[idx];
        const estEl = document.getElementById(`hc-mb-row-est-${idx}`);
        if (estEl) estEl.textContent = HauCanService.formatMoney((Number(it.qty) || 0) * (Number(it.unit_price) || 0));
        this.updateBudgetTotalsUI();
    },

    updateBudgetTotalsUI() {
        const bar = document.getElementById("hc-mb-totals-bar");
        if (!bar) return;
        const calc = HauCanService.calcBudgetTotals(this._editingItems);
        const over = calc.totalActual > calc.totalEstimated && calc.totalEstimated > 0;
        bar.innerHTML = `
            <div>Tổng Dự toán: <strong class="font-mono text-sm text-[#6D28D9]">${HauCanService.formatMoney(calc.totalEstimated)}</strong></div>
            <div>Tổng Thực chi: <strong class="font-mono text-sm ${over ? "text-rose-600" : "text-emerald-700"}">${HauCanService.formatMoney(calc.totalActual)}</strong></div>
            ${over ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-extrabold text-[11px]">Vượt dự toán ${HauCanService.formatMoney(calc.totalActual - calc.totalEstimated)}</span>` : ""}`;
    },

    addBudgetRow() {
        this._editingItems.push({ name: "", unit: "Cái", qty: 1, unit_price: 0, actual_amount: 0, note: "" });
        this.renderBudgetItemRows();
    },

    removeBudgetRow(idx) {
        this._editingItems.splice(idx, 1);
        this.renderBudgetItemRows();
    },

    async handleSaveBudget(e) {
        e.preventDefault();
        const id = document.getElementById("hc-mb-id").value;
        const payload = {
            event_name: document.getElementById("hc-mb-event").value.trim(),
            event_date: document.getElementById("hc-mb-date").value || this.todayISO(),
            proposer: document.getElementById("hc-mb-proposer").value.trim(),
            status: document.getElementById("hc-mb-status").value,
            note: document.getElementById("hc-mb-note").value.trim(),
            items: this._editingItems
        };
        if (!payload.items.some(it => (it.name || "").trim())) {
            this.toast("Vui lòng nhập ít nhất 01 hạng mục chi phí.", "error");
            return;
        }
        try {
            if (id) {
                await HauCanService.updateBudget(id, payload, ModuleApp?.currentUser);
                DataService?.addLog?.(ModuleApp?.currentUser?.fullName || "Hậu cần", "Cập nhật dự trù kinh phí", payload.event_name);
                this.toast("Đã cập nhật phiếu dự trù kinh phí!", "success");
            } else {
                await HauCanService.createBudget(payload, ModuleApp?.currentUser);
                DataService?.addLog?.(ModuleApp?.currentUser?.fullName || "Hậu cần", "Lập dự trù kinh phí", payload.event_name);
                this.toast("Đã lưu phiếu dự trù kinh phí mới!", "success");
            }
            this.closeModal("hc-modal-budget");
            await this.reloadAll();
        } catch (err) {
            this.toast("Lỗi lưu dự trù: " + err.message, "error");
        }
    },

    async changeBudgetStatus(id, nextStatus) {
        const b = this.budgets.find(x => x.id === id);
        if (!b) return;
        if ((nextStatus === "Đã duyệt" || nextStatus === "Đã quyết toán") && !this.canLeadAction()) {
            this.toast("Chỉ Phụ trách chính hoặc Admin mới được duyệt / chốt quyết toán.", "error");
            return;
        }
        try {
            const patch = { status: nextStatus };
            if (nextStatus === "Đã duyệt") {
                patch.approved_by = ModuleApp?.currentUser?.fullName || "Phụ trách chính";
                patch.approved_at = new Date().toISOString();
            }
            await HauCanService.updateBudget(id, patch, ModuleApp?.currentUser);
            DataService?.addLog?.(ModuleApp?.currentUser?.fullName || "Hậu cần", `Chuyển trạng thái dự trù → ${nextStatus}`, b.event_name);
            this.toast(`Đã chuyển "${b.event_name}" sang trạng thái ${nextStatus}!`, "success");
            await this.reloadAll();
        } catch (err) {
            this.toast("Lỗi đổi trạng thái: " + err.message, "error");
        }
    },

    // --- Xử lý Modal Phiếu Thu / Chi ---
    openTxModal(defaultType = "chi", presetBudgetId = null, txId = null) {
        this.ensureModals();
        const t = txId ? this.transactions.find(x => x.id === txId) : null;
        const type = t ? t.tx_type : defaultType;

        document.getElementById("hc-mt-id").value = t ? t.id : "";
        document.getElementById("hc-mt-type").value = type;
        document.getElementById("hc-mt-date").value = t?.tx_date || this.todayISO();
        document.getElementById("hc-mt-amount").value = t?.amount || "";
        document.getElementById("hc-mt-desc").value = t?.description || "";
        document.getElementById("hc-mt-party").value = t?.counterparty || "";
        document.getElementById("hc-mt-existing-url").value = t?.receipt_url || "";
        document.getElementById("hc-mt-existing-name").value = t?.receipt_name || "";
        document.getElementById("hc-mt-file").value = "";
        document.getElementById("hc-mt-file-status").innerHTML = t?.receipt_url
            ? `<span class="text-emerald-700 font-bold"><i class="fa-solid fa-check mr-1"></i>Đã có chứng từ: ${this.esc(t.receipt_name || "Tệp đính kèm")} (chọn tệp mới nếu muốn thay)</span>`
            : "Chưa đính kèm tệp (tùy chọn).";

        // Nạp danh sách sự kiện dự trù
        const bSel = document.getElementById("hc-mt-budget");
        bSel.innerHTML = `<option value="">-- Không gắn sự kiện cụ thể --</option>` +
            this.budgets.map(b => `<option value="${b.id}">${this.esc(b.event_name)} (${this.formatDateVN(b.event_date)})</option>`).join("");
        bSel.value = t?.budget_id || presetBudgetId || "";

        if (!t && presetBudgetId) {
            const b = this.budgets.find(x => x.id === presetBudgetId);
            if (b) document.getElementById("hc-mt-desc").value = `Chi thực hiện ${b.event_name}`;
        }

        this.syncTxCategories(t?.category);
        document.getElementById("hc-modal-tx").classList.remove("hidden");
    },

    syncTxCategories(selectedCat = null) {
        const type = document.getElementById("hc-mt-type").value;
        const header = document.getElementById("hc-mt-header");
        const title = document.getElementById("hc-mt-title");
        const isEdit = !!document.getElementById("hc-mt-id").value;
        header.className = `${type === "thu" ? "bg-emerald-600" : "bg-rose-600"} px-5 py-3.5 text-white flex items-center justify-between`;
        title.textContent = isEdit
            ? (type === "thu" ? "Cập nhật Phiếu Thu" : "Cập nhật Phiếu Chi")
            : (type === "thu" ? "Ghi Phiếu Thu mới (+)" : "Ghi Phiếu Chi mới (-)");

        const cats = HauCanService.TX_CATEGORIES[type] || HauCanService.TX_CATEGORIES.chi;
        const sel = document.getElementById("hc-mt-category");
        sel.innerHTML = cats.map(c => `<option value="${this.esc(c)}">${this.esc(c)}</option>`).join("");
        if (selectedCat && cats.includes(selectedCat)) sel.value = selectedCat;
    },

    async handleSaveTx(e) {
        e.preventDefault();
        const btn = document.getElementById("hc-mt-submit");
        const origText = btn.textContent;
        btn.disabled = true;
        btn.textContent = "Đang lưu...";

        try {
            const id = document.getElementById("hc-mt-id").value;
            const budgetId = document.getElementById("hc-mt-budget").value || null;
            const budgetObj = budgetId ? this.budgets.find(x => x.id === budgetId) : null;

            let receiptUrl = document.getElementById("hc-mt-existing-url").value;
            let receiptName = document.getElementById("hc-mt-existing-name").value;
            const fileInput = document.getElementById("hc-mt-file");
            if (fileInput.files && fileInput.files[0]) {
                btn.textContent = "Đang tải chứng từ...";
                const uploaded = await HauCanService.uploadReceipt(fileInput.files[0]);
                receiptUrl = uploaded.url;
                receiptName = uploaded.name;
            }

            const payload = {
                tx_type: document.getElementById("hc-mt-type").value,
                tx_date: document.getElementById("hc-mt-date").value,
                category: document.getElementById("hc-mt-category").value,
                amount: Number(document.getElementById("hc-mt-amount").value) || 0,
                budget_id: budgetId,
                budget_name: budgetObj ? budgetObj.event_name : "",
                description: document.getElementById("hc-mt-desc").value.trim(),
                counterparty: document.getElementById("hc-mt-party").value.trim(),
                receipt_url: receiptUrl,
                receipt_name: receiptName
            };

            if (id) {
                await HauCanService.updateTransaction(id, payload, ModuleApp?.currentUser);
                this.toast("Đã cập nhật giao dịch Sổ quỹ!", "success");
            } else {
                await HauCanService.createTransaction(payload, ModuleApp?.currentUser);
                DataService?.addLog?.(ModuleApp?.currentUser?.fullName || "Hậu cần", `Ghi phiếu ${payload.tx_type.toUpperCase()}`, `${payload.description} (${HauCanService.formatMoney(payload.amount)})`);
                this.toast("Đã ghi giao dịch vào Sổ quỹ!", "success");
            }
            this.closeModal("hc-modal-tx");
            await this.reloadAll();
        } catch (err) {
            this.toast("Lỗi lưu phiếu: " + err.message, "error");
        } finally {
            btn.disabled = false;
            btn.textContent = origText;
        }
    },

    openReceiptViewer(url, title) {
        this.ensureModals();
        document.getElementById("hc-mv-title").textContent = title || "Xem chứng từ";
        document.getElementById("hc-mv-download").href = url;
        const body = document.getElementById("hc-mv-body");
        const isPdf = /\.pdf(\?|$)/i.test(url);
        body.innerHTML = isPdf
            ? `<iframe src="${url}" class="w-full h-[72vh] rounded-lg border border-slate-300 bg-white"></iframe>`
            : `<img src="${url}" alt="Chứng từ" class="max-h-[72vh] max-w-full rounded-lg shadow object-contain">`;
        document.getElementById("hc-modal-viewer").classList.remove("hidden");
    },

    // =========================================================================
    // 6. XÓA MỀM / KHÔI PHỤC / XÓA VĨNH VIỄN
    // =========================================================================
    async handleSoftDelete(kind, id) {
        if (!confirm("Chuyển mục này vào Thùng rác an toàn?")) return;
        try {
            if (kind === "budget") await HauCanService.softDeleteBudget(id, ModuleApp?.currentUser);
            else if (kind === "tx") await HauCanService.softDeleteTransaction(id, ModuleApp?.currentUser);
            this.toast("Đã chuyển vào Thùng rác.", "info");
            await this.reloadAll();
        } catch (err) {
            this.toast("Lỗi xóa: " + err.message, "error");
        }
    },

    async restoreItem(kind, id) {
        try {
            if (kind === "budget") await HauCanService.restoreBudget(id);
            else if (kind === "tx") await HauCanService.restoreTransaction(id);
            this.toast("Đã khôi phục dữ liệu thành công!", "success");
            await this.reloadAll();
        } catch (err) {
            this.toast("Lỗi khôi phục: " + err.message, "error");
        }
    },

    async hardDeleteItem(kind, id) {
        if (!confirm("Xóa VĨNH VIỄN dữ liệu tài chính này? Thao tác không thể hoàn tác!")) return;
        try {
            if (kind === "budget") await HauCanService.hardDeleteBudget(id);
            else if (kind === "tx") await HauCanService.hardDeleteTransaction(id);
            this.toast("Đã xóa vĩnh viễn.", "info");
            await this.reloadAll();
        } catch (err) {
            this.toast("Lỗi xóa vĩnh viễn: " + err.message, "error");
        }
    },

    // =========================================================================
    // 7. XUẤT PHIẾU DỰ TRÙ RA WORD (.DOC) & XUẤT SỔ QUỸ RA EXCEL (.CSV)
    // =========================================================================
    exportBudgetWord(budgetId) {
        const b = this.budgets.find(x => x.id === budgetId);
        if (!b) return;
        const dObj = new Date((b.event_date || this.todayISO()) + "T00:00:00");
        const day = String(dObj.getDate()).padStart(2, "0");
        const month = String(dObj.getMonth() + 1).padStart(2, "0");
        const year = dObj.getFullYear();
        const items = Array.isArray(b.items) ? b.items : [];
        const isSettled = b.status === "Đã quyết toán";

        const rows = items.map((it, idx) => `
            <tr>
                <td style="border:1px solid #000; padding:4pt; text-align:center;">${idx + 1}</td>
                <td style="border:1px solid #000; padding:4pt;">${this.esc(it.name)}</td>
                <td style="border:1px solid #000; padding:4pt; text-align:center;">${this.esc(it.unit || "")}</td>
                <td style="border:1px solid #000; padding:4pt; text-align:right;">${it.qty || 0}</td>
                <td style="border:1px solid #000; padding:4pt; text-align:right;">${(Number(it.unit_price) || 0).toLocaleString("vi-VN")}</td>
                <td style="border:1px solid #000; padding:4pt; text-align:right; font-weight:bold;">${(Number(it.estimated_amount) || 0).toLocaleString("vi-VN")}</td>
                ${isSettled ? `<td style="border:1px solid #000; padding:4pt; text-align:right;">${(Number(it.actual_amount) || 0).toLocaleString("vi-VN")}</td>` : ""}
            </tr>`).join("");

        const htmlDoc = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="utf-8"><title>Dự trù kinh phí</title>
        <style>
            @page { size: A4; margin: 2cm 1.5cm 2cm 2.5cm; }
            body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.4; color: #000; }
        </style></head>
        <body>
            <table style="width:100%; border-collapse:collapse; margin-bottom:12pt;">
                <tr>
                    <td style="width:45%; text-align:center; vertical-align:top;">
                        <div>ĐOÀN TNCS HỒ CHÍ MINH</div>
                        <div><b>BCH ĐOÀN HỌC VIỆN ANND</b></div>
                        <div><i>Bộ phận Hậu cần – Tài chính</i></div>
                    </td>
                    <td style="width:55%; text-align:center; vertical-align:top;">
                        <div><b>ĐOÀN TNCS HỒ CHÍ MINH</b></div>
                        <div style="font-style:italic; margin-top:8pt;">Hà Nội, ngày ${day} tháng ${month} năm ${year}</div>
                    </td>
                </tr>
            </table>

            <div style="text-align:center; margin:12pt 0;">
                <div style="font-size:15pt; font-weight:bold;">${isSettled ? "BẢNG QUYẾT TOÁN KINH PHÍ" : "BẢNG DỰ TRÙ KINH PHÍ"}</div>
                <div style="font-size:13pt; font-weight:bold; margin-top:4pt;">${this.esc(b.event_name)}</div>
                ${b.note ? `<div style="font-size:12pt; font-style:italic; margin-top:2pt;">(${this.esc(b.note)})</div>` : ""}
            </div>

            <table style="width:100%; border-collapse:collapse; font-size:12pt; margin-top:10pt;">
                <thead>
                    <tr style="background:#f2f2f2;">
                        <th style="border:1px solid #000; padding:5pt; width:30pt;">STT</th>
                        <th style="border:1px solid #000; padding:5pt;">Nội dung chi</th>
                        <th style="border:1px solid #000; padding:5pt; width:45pt;">ĐVT</th>
                        <th style="border:1px solid #000; padding:5pt; width:40pt;">SL</th>
                        <th style="border:1px solid #000; padding:5pt; width:75pt;">Đơn giá (đ)</th>
                        <th style="border:1px solid #000; padding:5pt; width:85pt;">Thành tiền (đ)</th>
                        ${isSettled ? `<th style="border:1px solid #000; padding:5pt; width:85pt;">Thực chi (đ)</th>` : ""}
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                    <tr>
                        <td colspan="5" style="border:1px solid #000; padding:5pt; text-align:right; font-weight:bold;">TỔNG CỘNG:</td>
                        <td style="border:1px solid #000; padding:5pt; text-align:right; font-weight:bold;">${(Number(b.total_estimated) || 0).toLocaleString("vi-VN")} đ</td>
                        ${isSettled ? `<td style="border:1px solid #000; padding:5pt; text-align:right; font-weight:bold;">${(Number(b.total_actual) || 0).toLocaleString("vi-VN")} đ</td>` : ""}
                    </tr>
                </tbody>
            </table>

            <table style="width:100%; border-collapse:collapse; margin-top:22pt; text-align:center;">
                <tr>
                    <td style="width:50%; vertical-align:top;">
                        <div><b>NGƯỜI LẬP BẢNG</b></div>
                        <div style="height:55pt;"></div>
                        <div><b>${this.esc(b.proposer || "")}</b></div>
                    </td>
                    <td style="width:50%; vertical-align:top;">
                        <div><b>PHÊ DUYỆT CỦA BTV ĐOÀN HỌC VIỆN</b></div>
                        <div style="height:55pt;"></div>
                        <div><i>(Ký, ghi rõ họ tên)</i></div>
                    </td>
                </tr>
            </table>
        </body></html>`;

        const blob = new Blob(["\uFEFF" + htmlDoc], { type: "application/msword;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        const safe = b.event_name.replace(/[^\p{L}\p{N}_-]+/gu, "_").slice(0, 40);
        a.download = `Du_tru_kinh_phi_${safe}.doc`;
        a.click();
        this.toast("Đã xuất bảng Dự trù / Quyết toán ra file Word (.doc)!", "success");
    },

    exportCashbookCSV() {
        if (!this.transactions.length) {
            this.toast("Sổ quỹ chưa có dữ liệu để xuất.", "info");
            return;
        }
        const headers = ["Ngày", "Loại", "Khoản mục", "Nội dung diễn giải", "Sự kiện liên quan", "Người nộp/nhận", "Số tiền Thu", "Số tiền Chi", "Người ghi"];
        const lines = [headers.join(",")];
        this.transactions.forEach(t => {
            const row = [
                this.formatDateVN(t.tx_date),
                t.tx_type === "thu" ? "Thu" : "Chi",
                t.category || "",
                t.description || "",
                t.budget_name || "",
                t.counterparty || "",
                t.tx_type === "thu" ? (t.amount || 0) : 0,
                t.tx_type === "chi" ? (t.amount || 0) : 0,
                t.created_by || ""
            ].map(v => `"${String(v).replace(/"/g, '""')}"`);
            lines.push(row.join(","));
        });
        const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `So_quy_Hau_can_${this.todayISO()}.csv`;
        a.click();
        this.toast("Đã xuất Sổ quỹ ra tệp Excel (.csv)!", "success");
    }
};

document.addEventListener("DOMContentLoaded", () => HauCanApp.installHook());