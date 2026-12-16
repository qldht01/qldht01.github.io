/* ==========================================================================
   MỞ RỘNG BỘ PHẬN HẬU CẦN - CHẶNG 2:
   - Phân khu 3: Kho vật tư, Khánh tiết & Sổ Mượn - Trả (cảnh báo sắp hết & quá hạn)
   - Phân khu 4: Bảo đảm sự kiện, Hội trường & Phương tiện (đẩy 1 chạm Lịch tuần / Nhiệm vụ)
   File: assets/js/hau-can-stage2.js
   ========================================================================== */

const HauCanStage2 = {
    _installed: false,

    INVENTORY_CATEGORIES: [
        "Khánh tiết (Cờ, băng rôn, phông bạt)",
        "Đồng phục (Áo thanh niên, huy hiệu)",
        "Thiết bị (Loa kéo, micro, máy ảnh)",
        "Khen thưởng (Khung bằng khen, giấy khen, cúp)",
        "Quà tặng & Tiếp khách",
        "Văn phòng phẩm / Khác"
    ],

    DEFAULT_EVENT_CHECKLIST: [
        { label: "Đăng ký & xác nhận Hội trường / Địa điểm", done: false },
        { label: "Chuẩn bị khánh tiết (Cờ, phông bạt, hoa, biển tên đại biểu)", done: false },
        { label: "Kiểm tra âm thanh, ánh sáng, màn hình LED, micro", done: false },
        { label: "Chuẩn bị nước uống, trà bánh tiếp đón đại biểu", done: false },
        { label: "Chuẩn bị quà tặng, giải thưởng, khay trao thưởng", done: false },
        { label: "Bố trí xe công tác / Đón tiếp đại biểu (nếu có)", done: false }
    ],

    install() {
        if (this._installed || typeof HauCanService === "undefined" || typeof HauCanApp === "undefined") return;
        this._installed = true;

        this._extendService();
        this._extendApp();
    },

    // =========================================================================
    // 1. MỞ RỘNG HauCanService
    // =========================================================================
    _extendService() {
        Object.assign(HauCanService, {
            // --- Kho vật tư ---
            async fetchInventory(includeDeleted = true) {
                const filter = includeDeleted ? "" : "&deleted_at=is.null";
                return (await this._request(`hc_inventory?select=*${filter}&order=category.asc,name.asc`)) || [];
            },
            async createInventoryItem(payload, currentUser) {
                const body = {
                    name: (payload.name || "").trim(),
                    category: (payload.category || "Khánh tiết").trim(),
                    unit: (payload.unit || "Cái").trim(),
                    total_qty: Math.max(0, parseInt(payload.total_qty, 10) || 0),
                    min_qty: Math.max(0, parseInt(payload.min_qty, 10) || 0),
                    location: (payload.location || "Kho Văn phòng Đoàn").trim(),
                    condition: (payload.condition || "Tốt").trim(),
                    note: (payload.note || "").trim(),
                    created_by: currentUser?.fullName || "Cán bộ Hậu cần",
                    updated_by: currentUser?.fullName || "Cán bộ Hậu cần"
                };
                const rows = await this._request("hc_inventory", {
                    method: "POST",
                    headers: { "Prefer": "return=representation" },
                    body: JSON.stringify(body)
                });
                return rows?.[0] || null;
            },
            async updateInventoryItem(id, payload, currentUser) {
                const body = {
                    ...payload,
                    updated_by: currentUser?.fullName || "Cán bộ Hậu cần",
                    updated_at: new Date().toISOString()
                };
                const rows = await this._request(`hc_inventory?id=eq.${id}`, {
                    method: "PATCH",
                    headers: { "Prefer": "return=representation" },
                    body: JSON.stringify(body)
                });
                return rows?.[0] || null;
            },
            async softDeleteInventoryItem(id, currentUser) {
                return await this._request(`hc_inventory?id=eq.${id}`, {
                    method: "PATCH",
                    body: JSON.stringify({ deleted_at: new Date().toISOString(), deleted_by: currentUser?.fullName || "Hậu cần" })
                });
            },
            async restoreInventoryItem(id) {
                return await this._request(`hc_inventory?id=eq.${id}`, {
                    method: "PATCH",
                    body: JSON.stringify({ deleted_at: null, deleted_by: null })
                });
            },
            async hardDeleteInventoryItem(id) {
                return await this._request(`hc_inventory?id=eq.${id}`, { method: "DELETE" });
            },

            // --- Sổ Mượn - Trả ---
            async fetchLoans(includeDeleted = true) {
                const filter = includeDeleted ? "" : "&deleted_at=is.null";
                return (await this._request(`hc_loans?select=*${filter}&order=status.asc,due_date.asc,created_at.desc`)) || [];
            },
            async createLoan(payload, currentUser) {
                const body = {
                    item_id: payload.item_id || null,
                    item_name: (payload.item_name || "").trim(),
                    qty: Math.max(1, parseInt(payload.qty, 10) || 1),
                    borrower_name: (payload.borrower_name || "").trim(),
                    borrower_unit: (payload.borrower_unit || "").trim(),
                    borrower_phone: (payload.borrower_phone || "").trim(),
                    borrow_date: payload.borrow_date || new Date().toISOString().slice(0, 10),
                    due_date: payload.due_date || new Date().toISOString().slice(0, 10),
                    status: "Đang mượn",
                    note: (payload.note || "").trim(),
                    created_by: currentUser?.fullName || "Cán bộ Hậu cần",
                    updated_by: currentUser?.fullName || "Cán bộ Hậu cần"
                };
                const rows = await this._request("hc_loans", {
                    method: "POST",
                    headers: { "Prefer": "return=representation" },
                    body: JSON.stringify(body)
                });
                return rows?.[0] || null;
            },
            async updateLoan(id, payload, currentUser) {
                const body = {
                    ...payload,
                    updated_by: currentUser?.fullName || "Cán bộ Hậu cần",
                    updated_at: new Date().toISOString()
                };
                const rows = await this._request(`hc_loans?id=eq.${id}`, {
                    method: "PATCH",
                    headers: { "Prefer": "return=representation" },
                    body: JSON.stringify(body)
                });
                return rows?.[0] || null;
            },
            async softDeleteLoan(id, currentUser) {
                return await this._request(`hc_loans?id=eq.${id}`, {
                    method: "PATCH",
                    body: JSON.stringify({ deleted_at: new Date().toISOString(), deleted_by: currentUser?.fullName || "Hậu cần" })
                });
            },
            async restoreLoan(id) {
                return await this._request(`hc_loans?id=eq.${id}`, {
                    method: "PATCH",
                    body: JSON.stringify({ deleted_at: null, deleted_by: null })
                });
            },
            async hardDeleteLoan(id) {
                return await this._request(`hc_loans?id=eq.${id}`, { method: "DELETE" });
            },

            // --- Bảo đảm sự kiện, Hội trường & Phương tiện ---
            async fetchChecklists(includeDeleted = true) {
                const filter = includeDeleted ? "" : "&deleted_at=is.null";
                return (await this._request(`hc_checklists?select=*${filter}&order=event_date.desc,created_at.desc`)) || [];
            },
            async createChecklist(payload, currentUser) {
                const body = {
                    event_name: (payload.event_name || "").trim(),
                    event_date: payload.event_date || new Date().toISOString().slice(0, 10),
                    time_range: (payload.time_range || "08:00 - 11:30").trim(),
                    venue: (payload.venue || "").trim(),
                    vehicle_info: (payload.vehicle_info || "").trim(),
                    lead_person: (payload.lead_person || currentUser?.fullName || "").trim(),
                    items: Array.isArray(payload.items) ? payload.items : [],
                    note: (payload.note || "").trim(),
                    created_by: currentUser?.fullName || "Cán bộ Hậu cần",
                    updated_by: currentUser?.fullName || "Cán bộ Hậu cần"
                };
                const rows = await this._request("hc_checklists", {
                    method: "POST",
                    headers: { "Prefer": "return=representation" },
                    body: JSON.stringify(body)
                });
                return rows?.[0] || null;
            },
            async updateChecklist(id, payload, currentUser) {
                const body = {
                    ...payload,
                    updated_by: currentUser?.fullName || "Cán bộ Hậu cần",
                    updated_at: new Date().toISOString()
                };
                const rows = await this._request(`hc_checklists?id=eq.${id}`, {
                    method: "PATCH",
                    headers: { "Prefer": "return=representation" },
                    body: JSON.stringify(body)
                });
                return rows?.[0] || null;
            },
            async softDeleteChecklist(id, currentUser) {
                return await this._request(`hc_checklists?id=eq.${id}`, {
                    method: "PATCH",
                    body: JSON.stringify({ deleted_at: new Date().toISOString(), deleted_by: currentUser?.fullName || "Hậu cần" })
                });
            },
            async restoreChecklist(id) {
                return await this._request(`hc_checklists?id=eq.${id}`, {
                    method: "PATCH",
                    body: JSON.stringify({ deleted_at: null, deleted_by: null })
                });
            },
            async hardDeleteChecklist(id) {
                return await this._request(`hc_checklists?id=eq.${id}`, { method: "DELETE" });
            }
        });
    },

    // =========================================================================
    // 2. MỞ RỘNG HauCanApp (TÍCH HỢP TAB 3 & TAB 4)
    // =========================================================================
    _extendApp() {
        // State mới
        HauCanApp.inventory = [];
        HauCanApp.deletedInventory = [];
        HauCanApp.loans = [];
        HauCanApp.deletedLoans = [];
        HauCanApp.checklists = [];
        HauCanApp.deletedChecklists = [];

        HauCanApp.invSubTab = "stock"; // 'stock' | 'loans'
        HauCanApp.invSearch = "";
        HauCanApp.loanFilter = "Đang mượn"; // 'all' | 'Đang mượn' | 'Quá hạn' | 'Đã trả'
        HauCanApp.checklistSearch = "";
        HauCanApp._editingChecklistItems = [];

        // Chèn thêm 2 tab vào thanh điều hướng sau khi renderShell
        const origRenderShell = HauCanApp.renderShell;
        HauCanApp.renderShell = function (host) {
            origRenderShell.call(this, host);
            const tabsBar = document.getElementById("hc-tabs-bar");
            const trashBtn = document.getElementById("hc-tab-trash");
            if (tabsBar && trashBtn && !document.getElementById("hc-tab-inventory")) {
                const btn3 = document.createElement("button");
                btn3.id = "hc-tab-inventory";
                btn3.onclick = () => HauCanApp.switchTab("inventory");
                btn3.innerHTML = `<i class="fa-solid fa-warehouse"></i>3. Kho vật tư & Mượn – Trả <span id="hc-badge-inventory" class="px-1.5 py-0.5 rounded-full text-[10px] bg-white/80 text-slate-700">0</span>`;

                const btn4 = document.createElement("button");
                btn4.id = "hc-tab-events";
                btn4.onclick = () => HauCanApp.switchTab("events");
                btn4.innerHTML = `<i class="fa-solid fa-building-columns"></i>4. Bảo đảm Sự kiện & Hội trường <span id="hc-badge-events" class="px-1.5 py-0.5 rounded-full text-[10px] bg-white/80 text-slate-700">0</span>`;

                tabsBar.insertBefore(btn3, trashBtn);
                tabsBar.insertBefore(btn4, trashBtn);
                this._updateTabStyles();
            }
        };

        // Cập nhật style cho cả 5 tab
        HauCanApp._updateTabStyles = function () {
            ["budgets", "cashbook", "inventory", "events", "trash"].forEach(t => {
                const btn = document.getElementById(`hc-tab-${t}`);
                if (!btn) return;
                const ml = t === "trash" ? "ml-auto" : "";
                btn.className = t === this.activeTab
                    ? `px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition bg-[#7C3AED] text-white shadow ${ml}`
                    : `px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition text-slate-600 hover:bg-slate-200/70 ${ml}`;
            });
        };

        // Mở rộng reloadAll để tải thêm 3 bảng Chặng 2
        const origReloadAll = HauCanApp.reloadAll;
        HauCanApp.reloadAll = async function () {
            this.loading = true;
            this.renderActiveContent();
            try {
                const [allBudgets, allTx, allInv, allLoans, allChecks] = await Promise.all([
                    HauCanService.fetchBudgets(true),
                    HauCanService.fetchTransactions(true),
                    HauCanService.fetchInventory(true).catch(() => []),
                    HauCanService.fetchLoans(true).catch(() => []),
                    HauCanService.fetchChecklists(true).catch(() => [])
                ]);
                this.budgets = allBudgets.filter(b => !b.deleted_at);
                this.deletedBudgets = allBudgets.filter(b => !!b.deleted_at);
                this.transactions = allTx.filter(t => !t.deleted_at);
                this.deletedTransactions = allTx.filter(t => !!t.deleted_at);
                this.inventory = allInv.filter(i => !i.deleted_at);
                this.deletedInventory = allInv.filter(i => !!i.deleted_at);
                this.loans = allLoans.filter(l => !l.deleted_at);
                this.deletedLoans = allLoans.filter(l => !!l.deleted_at);
                this.checklists = allChecks.filter(c => !c.deleted_at);
                this.deletedChecklists = allChecks.filter(c => !!c.deleted_at);
                this.renderTabBadges();
            } catch (err) {
                return origReloadAll.call(this);
            }
            this.loading = false;
            this.renderActiveContent();
        };

        // Cập nhật bộ đếm badge
        const origBadges = HauCanApp.renderTabBadges;
        HauCanApp.renderTabBadges = function () {
            origBadges.call(this);
            const b3 = document.getElementById("hc-badge-inventory");
            if (b3) b3.textContent = this.inventory.length;
            const b4 = document.getElementById("hc-badge-events");
            if (b4) b4.textContent = this.checklists.length;
            const bTrash = document.getElementById("hc-badge-trash");
            if (bTrash) {
                bTrash.textContent = this.deletedBudgets.length + this.deletedTransactions.length +
                    this.deletedInventory.length + this.deletedLoans.length + this.deletedChecklists.length;
            }
        };

        // Điều hướng render tab 3 & tab 4
        const origRenderActive = HauCanApp.renderActiveContent;
        HauCanApp.renderActiveContent = function () {
            const body = document.getElementById("hc-tab-body");
            if (!body || this.loading) return origRenderActive.call(this);
            if (this.activeTab === "inventory") return HauCanStage2.renderInventoryTab(body);
            if (this.activeTab === "events") return HauCanStage2.renderEventsTab(body);
            return origRenderActive.call(this);
        };

        // Mở rộng Thùng rác
        const origRenderTrash = HauCanApp.renderTrashTab;
        HauCanApp.renderTrashTab = function (container) {
            const totalDeleted = this.deletedBudgets.length + this.deletedTransactions.length +
                this.deletedInventory.length + this.deletedLoans.length + this.deletedChecklists.length;
            if (totalDeleted === 0) return origRenderTrash.call(this, container);

            origRenderTrash.call(this, container);
            const isLead = this.canLeadAction();
            const extra = document.createElement("div");
            extra.className = "space-y-5 mt-5";

            if (this.deletedInventory.length > 0) {
                extra.innerHTML += `
                <div>
                    <h4 class="text-xs font-extrabold text-slate-700 uppercase mb-2">Vật tư kho đã xóa (${this.deletedInventory.length})</h4>
                    <div class="space-y-2">${this.deletedInventory.map(it => `
                        <div class="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                            <div>
                                <div class="text-xs font-extrabold text-slate-800">${this.esc(it.name)} (${it.total_qty} ${this.esc(it.unit)})</div>
                                <div class="text-[11px] text-slate-500">Xóa bởi: ${this.esc(it.deleted_by || "—")}</div>
                            </div>
                            ${isLead ? `<div class="flex items-center gap-1.5">
                                <button onclick="HauCanApp.restoreItem('inv', '${it.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Khôi phục</button>
                                <button onclick="HauCanApp.hardDeleteItem('inv', '${it.id}')" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">Xóa hẳn</button>
                            </div>` : ""}
                        </div>`).join("")}
                    </div>
                </div>`;
            }

            if (this.deletedLoans.length > 0) {
                extra.innerHTML += `
                <div>
                    <h4 class="text-xs font-extrabold text-slate-700 uppercase mb-2">Phiếu Mượn – Trả đã xóa (${this.deletedLoans.length})</h4>
                    <div class="space-y-2">${this.deletedLoans.map(l => `
                        <div class="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                            <div>
                                <div class="text-xs font-extrabold text-slate-800">${this.esc(l.item_name)} (SL: ${l.qty}) — ${this.esc(l.borrower_name)}</div>
                                <div class="text-[11px] text-slate-500">Xóa bởi: ${this.esc(l.deleted_by || "—")}</div>
                            </div>
                            ${isLead ? `<div class="flex items-center gap-1.5">
                                <button onclick="HauCanApp.restoreItem('loan', '${l.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Khôi phục</button>
                                <button onclick="HauCanApp.hardDeleteItem('loan', '${l.id}')" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">Xóa hẳn</button>
                            </div>` : ""}
                        </div>`).join("")}
                    </div>
                </div>`;
            }

            if (this.deletedChecklists.length > 0) {
                extra.innerHTML += `
                <div>
                    <h4 class="text-xs font-extrabold text-slate-700 uppercase mb-2">Checklist Sự kiện đã xóa (${this.deletedChecklists.length})</h4>
                    <div class="space-y-2">${this.deletedChecklists.map(c => `
                        <div class="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                            <div>
                                <div class="text-xs font-extrabold text-slate-800">${this.esc(c.event_name)} (${this.formatDateVN(c.event_date)})</div>
                                <div class="text-[11px] text-slate-500">Xóa bởi: ${this.esc(c.deleted_by || "—")}</div>
                            </div>
                            ${isLead ? `<div class="flex items-center gap-1.5">
                                <button onclick="HauCanApp.restoreItem('event', '${c.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Khôi phục</button>
                                <button onclick="HauCanApp.hardDeleteItem('event', '${c.id}')" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">Xóa hẳn</button>
                            </div>` : ""}
                        </div>`).join("")}
                    </div>
                </div>`;
            }

            if (extra.innerHTML.trim()) {
                if (this.deletedBudgets.length === 0 && this.deletedTransactions.length === 0) {
                    container.innerHTML = "";
                }
                container.appendChild(extra);
            }
        };

        // Mở rộng Xóa mềm / Khôi phục / Xóa vĩnh viễn
        const origSoft = HauCanApp.handleSoftDelete;
        HauCanApp.handleSoftDelete = async function (kind, id) {
            if (["inv", "loan", "event"].includes(kind)) {
                if (!confirm("Chuyển mục này vào Thùng rác an toàn?")) return;
                try {
                    if (kind === "inv") await HauCanService.softDeleteInventoryItem(id, ModuleApp?.currentUser);
                    if (kind === "loan") await HauCanService.softDeleteLoan(id, ModuleApp?.currentUser);
                    if (kind === "event") await HauCanService.softDeleteChecklist(id, ModuleApp?.currentUser);
                    this.toast("Đã chuyển vào Thùng rác.", "info");
                    await this.reloadAll();
                } catch (err) { this.toast("Lỗi xóa: " + err.message, "error"); }
                return;
            }
            return origSoft.call(this, kind, id);
        };

        const origRestore = HauCanApp.restoreItem;
        HauCanApp.restoreItem = async function (kind, id) {
            if (["inv", "loan", "event"].includes(kind)) {
                try {
                    if (kind === "inv") await HauCanService.restoreInventoryItem(id);
                    if (kind === "loan") await HauCanService.restoreLoan(id);
                    if (kind === "event") await HauCanService.restoreChecklist(id);
                    this.toast("Đã khôi phục dữ liệu!", "success");
                    await this.reloadAll();
                } catch (err) { this.toast("Lỗi khôi phục: " + err.message, "error"); }
                return;
            }
            return origRestore.call(this, kind, id);
        };

        const origHard = HauCanApp.hardDeleteItem;
        HauCanApp.hardDeleteItem = async function (kind, id) {
            if (["inv", "loan", "event"].includes(kind)) {
                if (!confirm("Xóa VĨNH VIỄN mục này? Thao tác không thể hoàn tác!")) return;
                try {
                    if (kind === "inv") await HauCanService.hardDeleteInventoryItem(id);
                    if (kind === "loan") await HauCanService.hardDeleteLoan(id);
                    if (kind === "event") await HauCanService.hardDeleteChecklist(id);
                    this.toast("Đã xóa vĩnh viễn.", "info");
                    await this.reloadAll();
                } catch (err) { this.toast("Lỗi xóa vĩnh viễn: " + err.message, "error"); }
                return;
            }
            return origHard.call(this, kind, id);
        };

        // Nếu HauCanApp đã mount trước khi file stage2 tải xong -> cập nhật ngay
        if (document.getElementById("hc-tabs-bar") && !document.getElementById("hc-tab-inventory")) {
            HauCanApp.renderShell(document.getElementById("view-specialty"));
            HauCanApp.reloadAll();
        }
    },

    // =========================================================================
    // 3. PHÂN KHU 3: KHO VẬT TƯ & SỔ MƯỢN - TRẢ
    // =========================================================================
    getBorrowedQty(itemId) {
        return HauCanApp.loans
            .filter(l => l.status === "Đang mượn" && l.item_id === itemId)
            .reduce((s, l) => s + (parseInt(l.qty, 10) || 0), 0);
    },

    isLoanOverdue(loan) {
        if (loan.status !== "Đang mượn" || !loan.due_date) return false;
        const today = HauCanApp.todayISO();
        return loan.due_date < today;
    },

    renderInventoryTab(container) {
        const lowStockCount = HauCanApp.inventory.filter(it => {
            const avail = Math.max(0, (it.total_qty || 0) - this.getBorrowedQty(it.id));
            return avail <= (it.min_qty || 0);
        }).length;
        const activeLoans = HauCanApp.loans.filter(l => l.status === "Đang mượn");
        const overdueLoans = activeLoans.filter(l => this.isLoanOverdue(l));

        container.innerHTML = `
        <div class="space-y-4">
            <!-- 4 thẻ KPI Kho & Mượn-Trả -->
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                    <div class="text-[11px] font-bold text-slate-500">Tổng đầu mục vật tư</div>
                    <div class="text-xl font-black text-slate-800 mt-1">${HauCanApp.inventory.length}</div>
                </div>
                <div class="rounded-xl border ${lowStockCount > 0 ? "border-amber-300 bg-amber-50/80" : "border-slate-200 bg-slate-50/80"} p-3.5">
                    <div class="text-[11px] font-bold text-amber-800">Sắp hết / Dưới định mức</div>
                    <div class="text-xl font-black ${lowStockCount > 0 ? "text-amber-700" : "text-slate-600"} mt-1">${lowStockCount}</div>
                </div>
                <div class="rounded-xl border border-purple-200 bg-purple-50/70 p-3.5">
                    <div class="text-[11px] font-bold text-purple-800">Đang cho mượn</div>
                    <div class="text-xl font-black text-[#6D28D9] mt-1">${activeLoans.length} <span class="text-xs font-semibold">phiếu</span></div>
                </div>
                <div class="rounded-xl border ${overdueLoans.length > 0 ? "border-rose-300 bg-rose-50/90" : "border-emerald-200 bg-emerald-50/70"} p-3.5">
                    <div class="text-[11px] font-bold ${overdueLoans.length > 0 ? "text-rose-700" : "text-emerald-700"}">Quá hạn chưa trả</div>
                    <div class="text-xl font-black ${overdueLoans.length > 0 ? "text-rose-600" : "text-emerald-700"} mt-1">${overdueLoans.length}</div>
                </div>
            </div>

            <!-- Chuyển nhanh giữa Tồn kho và Sổ Mượn - Trả -->
            <div class="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 pb-3">
                <div class="flex items-center gap-1.5">
                    <button onclick="HauCanApp.invSubTab = 'stock'; HauCanApp.renderActiveContent()"
                            class="px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${HauCanApp.invSubTab === "stock" ? "bg-[#7C3AED] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">
                        <i class="fa-solid fa-boxes-stacked mr-1.5"></i>Tồn kho Vật tư (${HauCanApp.inventory.length})
                    </button>
                    <button onclick="HauCanApp.invSubTab = 'loans'; HauCanApp.renderActiveContent()"
                            class="px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${HauCanApp.invSubTab === "loans" ? "bg-[#7C3AED] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">
                        <i class="fa-solid fa-hand-holding-hand mr-1.5"></i>Sổ Mượn – Trả (${activeLoans.length} đang mượn)
                    </button>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <button onclick="HauCanStage2.openInventoryModal()" class="px-3 py-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-extrabold shadow-xs">+ Thêm Vật tư</button>
                    <button onclick="HauCanStage2.openLoanModal()" class="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-extrabold shadow-xs">+ Lập phiếu Mượn</button>
                    <button onclick="HauCanStage2.exportInventoryCSV()" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold"><i class="fa-solid fa-file-excel mr-1"></i>Xuất Kho</button>
                </div>
            </div>

            <div id="hc-inv-subview"></div>
        </div>`;

        const sub = document.getElementById("hc-inv-subview");
        if (HauCanApp.invSubTab === "stock") this._renderStockTable(sub);
        else this._renderLoansTable(sub);
    },

    _renderStockTable(container) {
        const q = HauCanApp.invSearch.trim().toLowerCase();
        const list = HauCanApp.inventory.filter(it => {
            if (!q) return true;
            return `${it.name} ${it.category} ${it.location} ${it.note}`.toLowerCase().includes(q);
        });

        const rows = list.length === 0
            ? `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-400">Chưa có vật tư nào trong kho. Bấm <strong>+ Thêm Vật tư</strong> để nhập kho.</td></tr>`
            : list.map(it => {
                const borrowed = this.getBorrowedQty(it.id);
                const avail = Math.max(0, (it.total_qty || 0) - borrowed);
                const isLow = avail <= (it.min_qty || 0);
                return `
                <tr class="border-b border-slate-100 hover:bg-purple-50/30 transition">
                    <td class="py-3 px-3">
                        <div class="font-extrabold text-xs text-slate-800">${HauCanApp.esc(it.name)}</div>
                        <div class="text-[11px] text-slate-500 mt-0.5">${HauCanApp.esc(it.category)} ${it.location ? `• <i class="fa-solid fa-location-dot text-[10px]"></i> ${HauCanApp.esc(it.location)}` : ""}</div>
                    </td>
                    <td class="py-3 px-3 text-center text-xs font-bold text-slate-600">${HauCanApp.esc(it.unit)}</td>
                    <td class="py-3 px-3 text-right font-mono font-bold text-xs text-slate-800">${it.total_qty}</td>
                    <td class="py-3 px-3 text-right font-mono font-bold text-xs ${borrowed > 0 ? "text-[#7C3AED]" : "text-slate-400"}">${borrowed}</td>
                    <td class="py-3 px-3 text-right font-mono font-black text-xs ${isLow ? "text-rose-600" : "text-emerald-700"}">${avail}</td>
                    <td class="py-3 px-3 text-center">
                        ${isLow
                            ? `<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-extrabold"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Sắp hết (≤${it.min_qty})</span>`
                            : `<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold">${HauCanApp.esc(it.condition || "Tốt")}</span>`}
                    </td>
                    <td class="py-3 px-3 text-right whitespace-nowrap">
                        <button onclick="HauCanStage2.openLoanModal('${it.id}')" title="Cho mượn vật tư này" class="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-extrabold mr-1">Cho mượn</button>
                        <button onclick="HauCanStage2.openInventoryModal('${it.id}')" title="Sửa / Cập nhật số lượng" class="p-1.5 rounded-lg text-[#7C3AED] hover:bg-purple-50"><i class="fa-solid fa-pen-to-square"></i></button>
                        <button onclick="HauCanApp.handleSoftDelete('inv', '${it.id}')" title="Xóa" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>`;
            }).join("");

        container.innerHTML = `
        <div class="space-y-3">
            <div class="flex justify-end">
                <div class="relative w-full sm:w-72">
                    <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-3 top-1/2 -translate-y-1/2"></i>
                    <input type="text" value="${HauCanApp.esc(HauCanApp.invSearch)}" oninput="HauCanApp.invSearch = this.value; HauCanApp.renderActiveContent()" placeholder="Tìm tên vật tư, phân loại, vị trí..." class="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs outline-none">
                </div>
            </div>
            <div class="overflow-x-auto rounded-xl border border-slate-200">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase">
                            <th class="py-2.5 px-3">Tên vật tư / Trang thiết bị</th>
                            <th class="py-2.5 px-3 text-center">ĐVT</th>
                            <th class="py-2.5 px-3 text-right">Tổng kho</th>
                            <th class="py-2.5 px-3 text-right">Đang mượn</th>
                            <th class="py-2.5 px-3 text-right">Khả dụng</th>
                            <th class="py-2.5 px-3 text-center">Tình trạng</th>
                            <th class="py-2.5 px-3 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>`;
    },

    _renderLoansTable(container) {
        const filtered = HauCanApp.loans.filter(l => {
            if (HauCanApp.loanFilter === "all") return true;
            if (HauCanApp.loanFilter === "Quá hạn") return this.isLoanOverdue(l);
            return l.status === HauCanApp.loanFilter;
        });

        const rows = filtered.length === 0
            ? `<tr><td colspan="6" class="py-10 text-center text-xs text-slate-400">Không có phiếu mượn – trả nào khớp bộ lọc.</td></tr>`
            : filtered.map(l => {
                const overdue = this.isLoanOverdue(l);
                const returned = l.status === "Đã trả";
                return `
                <tr class="border-b border-slate-100 ${overdue ? "bg-rose-50/50" : "hover:bg-slate-50"} transition">
                    <td class="py-3 px-3">
                        <div class="font-extrabold text-xs text-slate-800">${HauCanApp.esc(l.item_name)}</div>
                        <div class="text-[11px] text-[#7C3AED] font-bold mt-0.5">Số lượng: ${l.qty}</div>
                    </td>
                    <td class="py-3 px-3">
                        <div class="text-xs font-bold text-slate-800">${HauCanApp.esc(l.borrower_name)}</div>
                        <div class="text-[11px] text-slate-500">${HauCanApp.esc(l.borrower_unit || "—")} ${l.borrower_phone ? `• ${HauCanApp.esc(l.borrower_phone)}` : ""}</div>
                    </td>
                    <td class="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">${HauCanApp.formatDateVN(l.borrow_date)}</td>
                    <td class="py-3 px-3 text-xs font-bold whitespace-nowrap ${overdue ? "text-rose-600" : "text-slate-700"}">
                        ${HauCanApp.formatDateVN(l.due_date)}
                        ${returned && l.return_date ? `<div class="text-[10px] font-normal text-emerald-700">Đã trả: ${HauCanApp.formatDateVN(l.return_date)}</div>` : ""}
                    </td>
                    <td class="py-3 px-3 text-center">
                        ${returned
                            ? `<span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold">Đã trả</span>`
                            : overdue
                                ? `<span class="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-300 text-[10px] font-extrabold"><i class="fa-solid fa-bell mr-1"></i>Quá hạn trả</span>`
                                : `<span class="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-extrabold">Đang mượn</span>`}
                    </td>
                    <td class="py-3 px-3 text-right whitespace-nowrap">
                        ${!returned ? `<button onclick="HauCanStage2.markLoanReturned('${l.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold mr-1"><i class="fa-solid fa-check mr-1"></i>Xác nhận đã trả</button>` : ""}
                        <button onclick="HauCanApp.handleSoftDelete('loan', '${l.id}')" title="Xóa phiếu" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>`;
            }).join("");

        container.innerHTML = `
        <div class="space-y-3">
            <div class="flex flex-wrap items-center gap-1.5">
                ${["Đang mượn", "Quá hạn", "Đã trả", "all"].map(f => `
                    <button onclick="HauCanApp.loanFilter = '${f}'; HauCanApp.renderActiveContent()"
                            class="px-3 py-1 rounded-xl text-[11px] font-bold transition ${HauCanApp.loanFilter === f ? "bg-[#7C3AED] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">
                        ${f === "all" ? "Tất cả phiếu" : f}
                    </button>`).join("")}
            </div>
            <div class="overflow-x-auto rounded-xl border border-slate-200">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase">
                            <th class="py-2.5 px-3">Vật tư / Thiết bị</th>
                            <th class="py-2.5 px-3">Người / Đơn vị mượn</th>
                            <th class="py-2.5 px-3">Ngày mượn</th>
                            <th class="py-2.5 px-3">Hạn trả</th>
                            <th class="py-2.5 px-3 text-center">Trạng thái</th>
                            <th class="py-2.5 px-3 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>`;
    },

    // =========================================================================
    // 4. PHÂN KHU 4: BẢO ĐẢM SỰ KIỆN, HỘI TRƯỜNG & PHƯƠNG TIỆN
    // =========================================================================
    renderEventsTab(container) {
        const q = HauCanApp.checklistSearch.trim().toLowerCase();
        const list = HauCanApp.checklists.filter(c => {
            if (!q) return true;
            return `${c.event_name} ${c.venue} ${c.vehicle_info} ${c.lead_person}`.toLowerCase().includes(q);
        });

        const cardsHtml = list.length === 0
            ? `<div class="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">Chưa có kế hoạch bảo đảm hậu cần sự kiện nào. Bấm <strong>+ Tạo Checklist Sự kiện</strong> để bắt đầu.</div>`
            : `<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                ${list.map(c => {
                    const items = Array.isArray(c.items) ? c.items : [];
                    const doneCount = items.filter(it => it.done).length;
                    const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;
                    return `
                    <div class="rounded-2xl border border-slate-200 bg-white shadow-xs p-4 flex flex-col justify-between gap-3">
                        <div>
                            <div class="flex items-start justify-between gap-2">
                                <div>
                                    <h4 class="font-extrabold text-sm text-slate-800">${HauCanApp.esc(c.event_name)}</h4>
                                    <div class="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                                        <span><i class="fa-regular fa-calendar text-[#7C3AED] mr-1"></i>${HauCanApp.formatDateVN(c.event_date)} (${HauCanApp.esc(c.time_range || "—")})</span>
                                        ${c.venue ? `<span><i class="fa-solid fa-building-columns text-amber-600 mr-1"></i>${HauCanApp.esc(c.venue)}</span>` : ""}
                                        ${c.vehicle_info ? `<span><i class="fa-solid fa-van-shuttle text-emerald-600 mr-1"></i>${HauCanApp.esc(c.vehicle_info)}</span>` : ""}
                                    </div>
                                </div>
                                <span class="px-2.5 py-1 rounded-full text-[10px] font-black ${pct === 100 ? "bg-emerald-100 text-emerald-700" : "bg-purple-100 text-[#6D28D9]"}">${doneCount}/${items.length} (${pct}%)</span>
                            </div>

                            <!-- Thanh tiến độ -->
                            <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2.5">
                                <div class="h-full ${pct === 100 ? "bg-emerald-500" : "bg-[#7C3AED]"} transition-all" style="width:${pct}%"></div>
                            </div>

                            <!-- Danh sách đầu mục tick trực tiếp -->
                            <div class="mt-3 space-y-1.5">
                                ${items.map((it, idx) => `
                                    <label class="flex items-start gap-2 text-xs cursor-pointer hover:bg-slate-50 p-1 rounded-lg">
                                        <input type="checkbox" ${it.done ? "checked" : ""} onchange="HauCanStage2.toggleChecklistItem('${c.id}', ${idx}, this.checked)" class="mt-0.5 accent-[#7C3AED] rounded">
                                        <span class="${it.done ? "line-through text-slate-400" : "text-slate-700 font-medium"}">${HauCanApp.esc(it.label)}</span>
                                    </label>`).join("")}
                            </div>
                        </div>

                        <!-- Thanh thao tác liên thông 1 chạm -->
                        <div class="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <button onclick="HauCanStage2.pushEventToSchedule('${c.id}')" class="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#005BAA] border border-blue-200 text-[11px] font-bold">
                                    <i class="fa-solid fa-calendar-plus mr-1"></i>Đẩy Lịch tuần
                                </button>
                                <button onclick="HauCanStage2.pushEventToTask('${c.id}')" class="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold">
                                    <i class="fa-solid fa-list-check mr-1"></i>Tạo Nhiệm vụ
                                </button>
                            </div>
                            <div class="flex items-center gap-1">
                                <button onclick="HauCanStage2.openEventModal('${c.id}')" title="Sửa sự kiện" class="p-1.5 rounded-lg text-[#7C3AED] hover:bg-purple-50"><i class="fa-solid fa-pen-to-square"></i></button>
                                <button onclick="HauCanApp.handleSoftDelete('event', '${c.id}')" title="Xóa" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                            </div>
                        </div>
                    </div>`;
                }).join("")}
            </div>`;

        container.innerHTML = `
        <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2.5">
                <div class="relative w-full sm:w-72">
                    <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-3 top-1/2 -translate-y-1/2"></i>
                    <input type="text" value="${HauCanApp.esc(HauCanApp.checklistSearch)}" oninput="HauCanApp.checklistSearch = this.value; HauCanApp.renderActiveContent()" placeholder="Tìm sự kiện, hội trường, xe công tác..." class="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs outline-none">
                </div>
                <button onclick="HauCanStage2.openEventModal()" class="px-3.5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-extrabold shadow-xs">
                    <i class="fa-solid fa-plus mr-1.5"></i>Tạo Checklist Sự kiện & Hội trường
                </button>
            </div>
            ${cardsHtml}
        </div>`;
    },

    // =========================================================================
    // 5. MODALS CHẶNG 2 (VẬT TƯ • PHIẾU MƯỢN • CHECKLIST SỰ KIỆN)
    // =========================================================================
    ensureModals() {
        if (document.getElementById("hc-modal-inv")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <!-- Modal Thêm / Sửa Vật tư kho -->
        <div id="hc-modal-inv" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden">
                <div class="bg-[#7C3AED] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="hc-mi-title" class="font-extrabold text-sm uppercase">Thêm Vật tư vào Kho</h3>
                    <button type="button" onclick="HauCanApp.closeModal('hc-modal-inv')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="HauCanStage2.handleSaveInventory(event)" class="p-5 space-y-3">
                    <input type="hidden" id="hc-mi-id">
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tên vật tư / Trang thiết bị *</label>
                        <input id="hc-mi-name" type="text" required placeholder="VD: Cờ Đoàn TNCS Hồ Chí Minh / Loa kéo di động" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Phân loại</label>
                            <select id="hc-mi-cat" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs">
                                ${this.INVENTORY_CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join("")}
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Đơn vị tính</label>
                            <input id="hc-mi-unit" type="text" value="Cái" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tổng số lượng trong kho *</label>
                            <input id="hc-mi-qty" type="number" min="0" required value="10" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngưỡng cảnh báo sắp hết</label>
                            <input id="hc-mi-min" type="number" min="0" value="3" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono">
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Vị trí lưu kho</label>
                            <input id="hc-mi-loc" type="text" value="Kho Văn phòng Đoàn" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tình trạng</label>
                            <select id="hc-mi-cond" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs">
                                <option value="Tốt">Tốt</option>
                                <option value="Cần bảo trì">Cần bảo trì</option>
                                <option value="Hư hỏng nhẹ">Hư hỏng nhẹ</option>
                            </select>
                        </div>
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="HauCanApp.closeModal('hc-modal-inv')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-extrabold">Lưu vật tư</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal Lập phiếu Mượn vật tư -->
        <div id="hc-modal-loan" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden">
                <div class="bg-amber-500 px-5 py-3.5 text-slate-900 flex items-center justify-between">
                    <h3 class="font-extrabold text-sm uppercase">Lập Phiếu Mượn Vật tư / Thiết bị</h3>
                    <button type="button" onclick="HauCanApp.closeModal('hc-modal-loan')" class="text-slate-900/70 hover:text-slate-900"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="HauCanStage2.handleSaveLoan(event)" class="p-5 space-y-3">
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Chọn vật tư trong kho *</label>
                        <select id="hc-ml-item" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold"></select>
                    </div>
                    <div class="grid grid-cols-3 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Số lượng mượn *</label>
                            <input id="hc-ml-qty" type="number" min="1" value="1" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày mượn *</label>
                            <input id="hc-ml-bdate" type="date" required class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Hạn trả *</label>
                            <input id="hc-ml-ddate" type="date" required class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold text-rose-700">
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Họ tên người mượn *</label>
                            <input id="hc-ml-name" type="text" required placeholder="VD: Đ/c Nguyễn Văn A" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Đơn vị / Chi đoàn / CLB</label>
                            <input id="hc-ml-unit" type="text" placeholder="VD: Chi đoàn B9D54 / CLB Guitar" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Số điện thoại liên hệ</label>
                        <input id="hc-ml-phone" type="text" placeholder="VD: 0987..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="HauCanApp.closeModal('hc-modal-loan')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 text-xs font-extrabold">Xác nhận cho mượn</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal Checklist Bảo đảm sự kiện & Hội trường -->
        <div id="hc-modal-event" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto border border-slate-200">
                <div class="bg-[#7C3AED] px-5 py-3.5 text-white flex items-center justify-between sticky top-0 z-10">
                    <h3 id="hc-me-title" class="font-extrabold text-sm uppercase">Tạo Kế hoạch Bảo đảm Sự kiện & Hội trường</h3>
                    <button type="button" onclick="HauCanApp.closeModal('hc-modal-event')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="HauCanStage2.handleSaveEvent(event)" class="p-5 space-y-3.5">
                    <input type="hidden" id="hc-me-id">
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tên sự kiện / Chương trình *</label>
                        <input id="hc-me-name" type="text" required placeholder="VD: Chương trình Đối thoại thanh niên năm 2026" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày tổ chức *</label>
                            <input id="hc-me-date" type="date" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Khung giờ</label>
                            <input id="hc-me-time" type="text" value="08:00 - 11:30" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Cán bộ phụ trách</label>
                            <input id="hc-me-lead" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Hội trường / Địa điểm</label>
                            <input id="hc-me-venue" type="text" placeholder="VD: Hội trường lớn Học viện / Phòng họp 201" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Phương tiện / Xe công tác (nếu có)</label>
                            <input id="hc-me-vehicle" type="text" placeholder="VD: Xe 16 chỗ đón đại biểu lúc 07h30" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>

                    <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                        <div class="flex items-center justify-between">
                            <span class="text-xs font-extrabold text-slate-700">Đầu mục chuẩn bị Hậu cần</span>
                            <button type="button" onclick="HauCanStage2.addChecklistRow()" class="px-2.5 py-1 rounded-lg bg-[#7C3AED] text-white text-[11px] font-bold">+ Thêm đầu mục</button>
                        </div>
                        <div id="hc-me-items" class="space-y-1.5"></div>
                    </div>

                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="HauCanApp.closeModal('hc-modal-event')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-extrabold">Lưu Checklist</button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    // --- Actions Kho vật tư ---
    openInventoryModal(id = null) {
        this.ensureModals();
        const it = id ? HauCanApp.inventory.find(x => x.id === id) : null;
        document.getElementById("hc-mi-id").value = it ? it.id : "";
        document.getElementById("hc-mi-title").textContent = it ? `Cập nhật Vật tư: ${it.name}` : "Thêm Vật tư vào Kho";
        document.getElementById("hc-mi-name").value = it?.name || "";
        document.getElementById("hc-mi-cat").value = it?.category || this.INVENTORY_CATEGORIES[0];
        document.getElementById("hc-mi-unit").value = it?.unit || "Cái";
        document.getElementById("hc-mi-qty").value = it?.total_qty ?? 10;
        document.getElementById("hc-mi-min").value = it?.min_qty ?? 3;
        document.getElementById("hc-mi-loc").value = it?.location || "Kho Văn phòng Đoàn";
        document.getElementById("hc-mi-cond").value = it?.condition || "Tốt";
        document.getElementById("hc-modal-inv").classList.remove("hidden");
    },

    async handleSaveInventory(e) {
        e.preventDefault();
        const id = document.getElementById("hc-mi-id").value;
        const payload = {
            name: document.getElementById("hc-mi-name").value.trim(),
            category: document.getElementById("hc-mi-cat").value,
            unit: document.getElementById("hc-mi-unit").value.trim() || "Cái",
            total_qty: parseInt(document.getElementById("hc-mi-qty").value, 10) || 0,
            min_qty: parseInt(document.getElementById("hc-mi-min").value, 10) || 0,
            location: document.getElementById("hc-mi-loc").value.trim(),
            condition: document.getElementById("hc-mi-cond").value
        };
        try {
            if (id) await HauCanService.updateInventoryItem(id, payload, ModuleApp?.currentUser);
            else await HauCanService.createInventoryItem(payload, ModuleApp?.currentUser);
            HauCanApp.closeModal("hc-modal-inv");
            HauCanApp.toast("Đã lưu thông tin kho vật tư!", "success");
            await HauCanApp.reloadAll();
        } catch (err) { HauCanApp.toast("Lỗi lưu vật tư: " + err.message, "error"); }
    },

    // --- Actions Sổ Mượn - Trả ---
    openLoanModal(presetItemId = null) {
        this.ensureModals();
        if (!HauCanApp.inventory.length) {
            HauCanApp.toast("Kho chưa có vật tư nào. Hãy thêm vật tư vào kho trước khi lập phiếu mượn.", "info");
            return;
        }
        const sel = document.getElementById("hc-ml-item");
        sel.innerHTML = HauCanApp.inventory.map(it => {
            const avail = Math.max(0, (it.total_qty || 0) - this.getBorrowedQty(it.id));
            return `<option value="${it.id}">${HauCanApp.esc(it.name)} (Khả dụng: ${avail} ${HauCanApp.esc(it.unit)})</option>`;
        }).join("");
        if (presetItemId) sel.value = presetItemId;

        const today = HauCanApp.todayISO();
        const due = new Date(); due.setDate(due.getDate() + 3);
        document.getElementById("hc-ml-qty").value = 1;
        document.getElementById("hc-ml-bdate").value = today;
        document.getElementById("hc-ml-ddate").value = due.toISOString().slice(0, 10);
        document.getElementById("hc-ml-name").value = "";
        document.getElementById("hc-ml-unit").value = "";
        document.getElementById("hc-ml-phone").value = "";
        document.getElementById("hc-modal-loan").classList.remove("hidden");
    },

    async handleSaveLoan(e) {
        e.preventDefault();
        const itemId = document.getElementById("hc-ml-item").value;
        const item = HauCanApp.inventory.find(x => x.id === itemId);
        const qty = parseInt(document.getElementById("hc-ml-qty").value, 10) || 1;
        if (item) {
            const avail = Math.max(0, (item.total_qty || 0) - this.getBorrowedQty(item.id));
            if (qty > avail) {
                HauCanApp.toast(`Số lượng khả dụng chỉ còn ${avail} ${item.unit}!`, "error");
                return;
            }
        }
        try {
            await HauCanService.createLoan({
                item_id: itemId,
                item_name: item ? item.name : "Vật tư kho",
                qty,
                borrow_date: document.getElementById("hc-ml-bdate").value,
                due_date: document.getElementById("hc-ml-ddate").value,
                borrower_name: document.getElementById("hc-ml-name").value.trim(),
                borrower_unit: document.getElementById("hc-ml-unit").value.trim(),
                borrower_phone: document.getElementById("hc-ml-phone").value.trim()
            }, ModuleApp?.currentUser);
            HauCanApp.closeModal("hc-modal-loan");
            HauCanApp.invSubTab = "loans";
            HauCanApp.toast("Đã ghi nhận phiếu mượn vật tư!", "success");
            await HauCanApp.reloadAll();
        } catch (err) { HauCanApp.toast("Lỗi lập phiếu mượn: " + err.message, "error"); }
    },

    async markLoanReturned(loanId) {
        if (!confirm("Xác nhận đã nhận hoàn trả đầy đủ vật tư của phiếu này?")) return;
        try {
            await HauCanService.updateLoan(loanId, {
                status: "Đã trả",
                return_date: HauCanApp.todayISO(),
                return_condition: "Đầy đủ, nguyên vẹn"
            }, ModuleApp?.currentUser);
            HauCanApp.toast("Đã xác nhận hoàn trả và cộng lại tồn kho khả dụng!", "success");
            await HauCanApp.reloadAll();
        } catch (err) { HauCanApp.toast("Lỗi xác nhận trả: " + err.message, "error"); }
    },

    exportInventoryCSV() {
        if (!HauCanApp.inventory.length) {
            HauCanApp.toast("Kho vật tư đang trống.", "info");
            return;
        }
        const headers = ["Tên vật tư", "Phân loại", "ĐVT", "Tổng kho", "Đang cho mượn", "Khả dụng", "Vị trí", "Tình trạng"];
        const lines = [headers.join(",")];
        HauCanApp.inventory.forEach(it => {
            const borrowed = this.getBorrowedQty(it.id);
            const avail = Math.max(0, (it.total_qty || 0) - borrowed);
            lines.push([it.name, it.category, it.unit, it.total_qty, borrowed, avail, it.location, it.condition]
                .map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" }));
        a.download = `Kiem_ke_Kho_Hau_can_${HauCanApp.todayISO()}.csv`;
        a.click();
        HauCanApp.toast("Đã xuất bảng kiểm kê kho ra Excel (.csv)!", "success");
    },

    // --- Actions Checklist Bảo đảm sự kiện ---
    openEventModal(id = null) {
        this.ensureModals();
        const c = id ? HauCanApp.checklists.find(x => x.id === id) : null;
        document.getElementById("hc-me-id").value = c ? c.id : "";
        document.getElementById("hc-me-title").textContent = c ? `Cập nhật Sự kiện: ${c.event_name}` : "Tạo Kế hoạch Bảo đảm Sự kiện & Hội trường";
        document.getElementById("hc-me-name").value = c?.event_name || "";
        document.getElementById("hc-me-date").value = c?.event_date || HauCanApp.todayISO();
        document.getElementById("hc-me-time").value = c?.time_range || "08:00 - 11:30";
        document.getElementById("hc-me-lead").value = c?.lead_person || (ModuleApp?.currentUser?.fullName || "");
        document.getElementById("hc-me-venue").value = c?.venue || "";
        document.getElementById("hc-me-vehicle").value = c?.vehicle_info || "";

        HauCanApp._editingChecklistItems = Array.isArray(c?.items) && c.items.length
            ? c.items.map(x => ({ ...x }))
            : this.DEFAULT_EVENT_CHECKLIST.map(x => ({ ...x }));
        this._renderChecklistModalRows();
        document.getElementById("hc-modal-event").classList.remove("hidden");
    },

    _renderChecklistModalRows() {
        const box = document.getElementById("hc-me-items");
        if (!box) return;
        box.innerHTML = HauCanApp._editingChecklistItems.map((it, idx) => `
            <div class="flex items-center gap-2">
                <input type="text" value="${HauCanApp.esc(it.label)}" oninput="HauCanApp._editingChecklistItems[${idx}].label = this.value" placeholder="Nội dung cần chuẩn bị..." class="flex-1 border border-slate-200 bg-white rounded-lg px-2.5 py-1.5 text-xs">
                <button type="button" onclick="HauCanApp._editingChecklistItems.splice(${idx}, 1); HauCanStage2._renderChecklistModalRows()" class="text-rose-500 hover:bg-rose-50 p-1.5 rounded"><i class="fa-solid fa-xmark"></i></button>
            </div>`).join("");
    },

    addChecklistRow() {
        HauCanApp._editingChecklistItems.push({ label: "", done: false });
        this._renderChecklistModalRows();
    },

    async handleSaveEvent(e) {
        e.preventDefault();
        const id = document.getElementById("hc-me-id").value;
        const cleanItems = HauCanApp._editingChecklistItems.filter(it => (it.label || "").trim());
        const payload = {
            event_name: document.getElementById("hc-me-name").value.trim(),
            event_date: document.getElementById("hc-me-date").value,
            time_range: document.getElementById("hc-me-time").value.trim(),
            lead_person: document.getElementById("hc-me-lead").value.trim(),
            venue: document.getElementById("hc-me-venue").value.trim(),
            vehicle_info: document.getElementById("hc-me-vehicle").value.trim(),
            items: cleanItems
        };
        try {
            if (id) await HauCanService.updateChecklist(id, payload, ModuleApp?.currentUser);
            else await HauCanService.createChecklist(payload, ModuleApp?.currentUser);
            HauCanApp.closeModal("hc-modal-event");
            HauCanApp.toast("Đã lưu kế hoạch bảo đảm sự kiện!", "success");
            await HauCanApp.reloadAll();
        } catch (err) { HauCanApp.toast("Lỗi lưu sự kiện: " + err.message, "error"); }
    },

    async toggleChecklistItem(eventId, idx, checked) {
        const c = HauCanApp.checklists.find(x => x.id === eventId);
        if (!c || !Array.isArray(c.items) || !c.items[idx]) return;
        c.items[idx].done = checked;
        try {
            await HauCanService.updateChecklist(eventId, { items: c.items }, ModuleApp?.currentUser);
            HauCanApp.renderActiveContent();
        } catch (err) { HauCanApp.toast("Lỗi cập nhật checklist: " + err.message, "error"); }
    },

    pushEventToSchedule(eventId) {
        const c = HauCanApp.checklists.find(x => x.id === eventId);
        if (!c || typeof DataService === "undefined") return;
        const timeRange = c.time_range || "08:00 - 11:30";
        const startHour = parseInt(timeRange.split(":")[0], 10);
        const session = isNaN(startHour) ? "Sáng" : (startHour < 12 ? "Sáng" : (startHour < 18 ? "Chiều" : "Tối"));

        const list = [...(DataService.getSchedules() || [])];
        list.push({
            id: "sch-" + Date.now(),
            date: c.event_date,
            session,
            timeRange,
            title: `[Hậu cần] ${c.event_name}`,
            location: c.venue || "Học viện ANND",
            leadPerson: c.lead_person || ModuleApp?.currentUser?.fullName || "Bộ phận Hậu cần",
            category: "hau-can",
            ownerLabel: "Hậu cần - Tài chính",
            participants: "",
            note: c.vehicle_info ? `Phương tiện: ${c.vehicle_info}` : "",
            createdBy: ModuleApp?.currentUser?.fullName || "Hậu cần"
        });
        DataService.saveSchedules(list);
        DataService.addLog?.(ModuleApp?.currentUser?.fullName || "Hậu cần", "Đẩy lịch bảo đảm sự kiện lên Lịch tuần", c.event_name);
        HauCanApp.toast("Đã đẩy sự kiện lên Lịch tuần chung!", "success");
    },

    pushEventToTask(eventId) {
        const c = HauCanApp.checklists.find(x => x.id === eventId);
        if (!c || typeof DataService === "undefined") return;
        const tasks = [...(DataService.getTasks() || [])];
        const pending = (c.items || []).filter(i => !i.done).map(i => `- ${i.label}`).join("\n");
        tasks.unshift({
            id: "tk-" + Date.now(),
            title: `Bảo đảm hậu cần: ${c.event_name}`,
            committeeId: "hau-can",
            deadline: c.event_date,
            status: "Đang thực hiện",
            progress: 0,
            priority: "Cao",
            assignee: c.lead_person || ModuleApp?.currentUser?.fullName || "Bộ phận Hậu cần",
            note: `Địa điểm: ${c.venue || "—"}. ${c.vehicle_info ? `Xe: ${c.vehicle_info}. ` : ""}Đầu việc còn lại:\n${pending}`
        });
        DataService.saveTasks(tasks);
        DataService.addLog?.(ModuleApp?.currentUser?.fullName || "Hậu cần", "Tạo nhiệm vụ bảo đảm sự kiện", c.event_name);
        HauCanApp.toast("Đã tạo Nhiệm vụ trên Dashboard Bộ phận!", "success");
    }
};

document.addEventListener("DOMContentLoaded", () => HauCanStage2.install());
if (document.readyState !== "loading") HauCanStage2.install();