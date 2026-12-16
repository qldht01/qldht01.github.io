/* ==========================================================================
   MỞ RỘNG BỘ PHẬN HẬU CẦN - CHẶNG 3 (HOÀN THIỆN):
   1. Phân khu 5: Thống kê tổng hợp Tài chính & Tài sản + Xuất Báo cáo Word
   2. Sắp xếp tăng/giảm theo từng cột cho toàn bộ các bảng & sự kiện
   3. Chọn 1 / nhiều, Xóa đã chọn, Xóa toàn bộ đang lọc & Dọn Thùng rác
   4. Bổ sung Chỉnh sửa phiếu Mượn - Trả
   File: assets/js/hau-can-stage3.js
   ========================================================================== */

const HauCanStage3 = {
    _installed: false,
    statsYear: String(new Date().getFullYear()),
    eventSort: "date_desc", // date_desc | date_asc | name_asc | pct_desc

    // Trạng thái sắp xếp cho từng bảng
    sortState: {
        budgets:  { col: "event_date", dir: "desc" },
        cashbook: { col: "tx_date",    dir: "desc" },
        stock:    { col: "name",       dir: "asc"  },
        loans:    { col: "due_date",   dir: "asc"  }
    },

    // Trạng thái chọn nhiều cho từng phân khu
    selected: {
        budgets:  new Set(),
        cashbook: new Set(),
        stock:    new Set(),
        loans:    new Set(),
        events:   new Set()
    },

    TABLE_CFG: {
        budgets:  { table: "hc_budgets",      label: "phiếu dự trù",     regex: /handleSoftDelete\('budget',\s*'([^']+)'\)/ },
        cashbook: { table: "hc_transactions", label: "phiếu thu – chi",  regex: /handleSoftDelete\('tx',\s*'([^']+)'\)/ },
        stock:    { table: "hc_inventory",    label: "vật tư kho",       regex: /handleSoftDelete\('inv',\s*'([^']+)'\)/ },
        loans:    { table: "hc_loans",        label: "phiếu mượn – trả", regex: /handleSoftDelete\('loan',\s*'([^']+)'\)/ },
        events:   { table: "hc_checklists",   label: "checklist sự kiện",regex: /handleSoftDelete\('event',\s*'([^']+)'\)/ }
    },

    // Cấu hình cột có thể bấm sắp xếp (theo đúng thứ tự <th> gốc trước khi chèn cột checkbox)
    SORT_COLUMNS: {
        budgets:  ["event_name", "total_estimated", "total_actual", null, "status", null],
        cashbook: ["tx_date", "category", "description", "amount", null, null],
        stock:    ["name", "unit", "total_qty", "borrowed_qty", "avail_qty", "condition", null],
        loans:    ["item_name", "borrower_name", "borrow_date", "due_date", "status", null]
    },

    install() {
        if (this._installed || typeof HauCanApp === "undefined" || typeof HauCanService === "undefined") return;
        this._installed = true;
        this._hookApp();
    },

    _hookApp() {
        // 1. Chèn Tab 5 (Thống kê) vào thanh điều hướng
        const origRenderShell = HauCanApp.renderShell;
        HauCanApp.renderShell = function (host) {
            origRenderShell.call(this, host);
            HauCanStage3._injectStatsTabButton();
        };

        // 2. Cập nhật style cho đủ 6 tab
        HauCanApp._updateTabStyles = function () {
            ["budgets", "cashbook", "inventory", "events", "stats", "trash"].forEach(t => {
                const btn = document.getElementById(`hc-tab-${t}`);
                if (!btn) return;
                const ml = t === "trash" ? "ml-auto" : "";
                btn.className = t === this.activeTab
                    ? `px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition bg-[#7C3AED] text-white shadow ${ml}`
                    : `px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition text-slate-600 hover:bg-slate-200/70 ${ml}`;
            });
        };

        // 3. Móc vào renderActiveContent: render Tab 5 & tự động gắn Sort + Checkbox + Bulk Delete + Edit Loan
        const origRenderActive = HauCanApp.renderActiveContent;
        HauCanApp.renderActiveContent = function () {
            const body = document.getElementById("hc-tab-body");
            if (!body || this.loading) return origRenderActive.call(this);

            if (this.activeTab === "stats") {
                HauCanStage3.renderStatsTab(body);
                return;
            }

            HauCanStage3._applyCurrentSort();
            origRenderActive.call(this);
            HauCanStage3.enhanceCurrentView(body);
        };

        // Nếu giao diện đã mount sẵn -> chèn ngay tab 5 và nâng cấp luôn
        if (document.getElementById("hc-tabs-bar")) {
            this._injectStatsTabButton();
            HauCanApp._updateTabStyles();
            if (!HauCanApp.loading) {
                const body = document.getElementById("hc-tab-body");
                if (body) HauCanApp.renderActiveContent();
            }
        }
    },

    _injectStatsTabButton() {
        const tabsBar = document.getElementById("hc-tabs-bar");
        const trashBtn = document.getElementById("hc-tab-trash");
        if (tabsBar && trashBtn && !document.getElementById("hc-tab-stats")) {
            const btn5 = document.createElement("button");
            btn5.id = "hc-tab-stats";
            btn5.onclick = () => HauCanApp.switchTab("stats");
            btn5.innerHTML = `<i class="fa-solid fa-chart-pie"></i>5. Thống kê`;
            tabsBar.insertBefore(btn5, trashBtn);
            HauCanApp._updateTabStyles();
        }
    },

    // =========================================================================
    // 1. SẮP XẾP DỮ LIỆU THEO CỘT (TIẾNG VIỆT / SỐ / NGÀY)
    // =========================================================================
    _cmp(a, b, dir = "asc") {
        let res = 0;
        if (typeof a === "number" && typeof b === "number") {
            res = a - b;
        } else {
            res = String(a ?? "").localeCompare(String(b ?? ""), "vi", { numeric: true, sensitivity: "base" });
        }
        return dir === "asc" ? res : -res;
    },

    _applyCurrentSort() {
        const tab = HauCanApp.activeTab;
        if (tab === "budgets") {
            const { col, dir } = this.sortState.budgets;
            HauCanApp.budgets.sort((a, b) => {
                if (col === "total_actual") {
                    const va = Math.max(Number(a.total_actual) || 0, HauCanApp.getBudgetActualFromCashbook(a.id));
                    const vb = Math.max(Number(b.total_actual) || 0, HauCanApp.getBudgetActualFromCashbook(b.id));
                    return this._cmp(va, vb, dir);
                }
                if (col === "total_estimated") return this._cmp(Number(a.total_estimated) || 0, Number(b.total_estimated) || 0, dir);
                return this._cmp(a[col], b[col], dir);
            });
        } else if (tab === "cashbook") {
            const { col, dir } = this.sortState.cashbook;
            HauCanApp.transactions.sort((a, b) => {
                if (col === "amount") return this._cmp(Number(a.amount) || 0, Number(b.amount) || 0, dir);
                return this._cmp(a[col], b[col], dir);
            });
        } else if (tab === "inventory" && HauCanApp.invSubTab === "stock") {
            const { col, dir } = this.sortState.stock;
            HauCanApp.inventory.sort((a, b) => {
                if (col === "total_qty") return this._cmp(Number(a.total_qty) || 0, Number(b.total_qty) || 0, dir);
                if (col === "borrowed_qty") return this._cmp(HauCanStage2.getBorrowedQty(a.id), HauCanStage2.getBorrowedQty(b.id), dir);
                if (col === "avail_qty") {
                    const va = Math.max(0, (a.total_qty || 0) - HauCanStage2.getBorrowedQty(a.id));
                    const vb = Math.max(0, (b.total_qty || 0) - HauCanStage2.getBorrowedQty(b.id));
                    return this._cmp(va, vb, dir);
                }
                return this._cmp(a[col], b[col], dir);
            });
        } else if (tab === "inventory" && HauCanApp.invSubTab === "loans") {
            const { col, dir } = this.sortState.loans;
            HauCanApp.loans.sort((a, b) => this._cmp(a[col], b[col], dir));
        } else if (tab === "events") {
            const mode = this.eventSort;
            HauCanApp.checklists.sort((a, b) => {
                if (mode === "date_asc") return this._cmp(a.event_date, b.event_date, "asc");
                if (mode === "name_asc") return this._cmp(a.event_name, b.event_name, "asc");
                if (mode === "pct_desc") {
                    const pa = (a.items?.length ? a.items.filter(x => x.done).length / a.items.length : 0);
                    const pb = (b.items?.length ? b.items.filter(x => x.done).length / b.items.length : 0);
                    return pb - pa;
                }
                return this._cmp(a.event_date, b.event_date, "desc");
            });
        }
    },

    toggleSort(key, col) {
        const st = this.sortState[key];
        if (!st || !col) return;
        if (st.col === col) st.dir = st.dir === "asc" ? "desc" : "asc";
        else { st.col = col; st.dir = "asc"; }
        HauCanApp.renderActiveContent();
    },

    // =========================================================================
    // 2. NÂNG CẤP GIAO DIỆN: SORT + CHECKBOX + XÓA NHIỀU/TẤT CẢ + SỬA MƯỢN TRẢ
    // =========================================================================
    enhanceCurrentView(body) {
        const tab = HauCanApp.activeTab;

        // A. Tab Thùng rác: Thêm nút Khôi phục tất cả & Dọn sạch Thùng rác
        if (tab === "trash") {
            this._enhanceTrash(body);
            return;
        }

        // B. Tab 4 (Sự kiện - dạng thẻ): Thêm bộ chọn Sắp xếp + Checkbox chọn nhiều trên từng thẻ
        if (tab === "events") {
            this._enhanceEventsView(body);
            return;
        }

        // C. Các tab dạng bảng: budgets, cashbook, inventory (stock / loans)
        let key = tab;
        if (tab === "inventory") key = HauCanApp.invSubTab === "loans" ? "loans" : "stock";
        const cfg = this.TABLE_CFG[key];
        if (!cfg) return;

        const tableWrap = body.querySelector(".overflow-x-auto");
        const table = tableWrap?.querySelector("table");
        if (!table) return;

        // 1. Gắn nút sắp xếp vào tiêu đề cột <th>
        const headRow = table.querySelector("thead tr");
        const sortCols = this.SORT_COLUMNS[key] || [];
        const curSort = this.sortState[key] || {};
        if (headRow) {
            const ths = [...headRow.querySelectorAll("th")];
            ths.forEach((th, idx) => {
                const colKey = sortCols[idx];
                if (!colKey) return;
                const active = curSort.col === colKey;
                const icon = active
                    ? (curSort.dir === "asc" ? "fa-sort-up text-[#7C3AED]" : "fa-sort-down text-[#7C3AED]")
                    : "fa-sort text-slate-300";
                th.classList.add("cursor-pointer", "select-none", "hover:text-[#7C3AED]", "transition");
                th.title = "Bấm để sắp xếp theo cột này";
                th.innerHTML = `<span class="inline-flex items-center gap-1">${th.innerHTML}<i class="fa-solid ${icon} text-[10px]"></i></span>`;
                th.onclick = () => HauCanStage3.toggleSort(key, colKey);
            });
        }

        // 2. Quét các dòng dữ liệu & gắn nút Sửa cho bảng Sổ Mượn - Trả + cột Checkbox
        const selSet = this.selected[key];
        const visibleIds = [];
        const bodyRows = [...table.querySelectorAll("tbody tr")];

        bodyRows.forEach(tr => {
            const match = tr.innerHTML.match(cfg.regex);
            if (match) {
                const id = match[1];
                visibleIds.push(id);

                // Bổ sung nút Sửa cho bảng Sổ Mượn - Trả
                if (key === "loans") {
                    const lastTd = tr.lastElementChild;
                    const delBtn = lastTd?.querySelector("button[title='Xóa phiếu']");
                    if (delBtn && !lastTd.querySelector(".hc-btn-edit-loan")) {
                        const editBtn = document.createElement("button");
                        editBtn.type = "button";
                        editBtn.title = "Chỉnh sửa phiếu mượn";
                        editBtn.className = "hc-btn-edit-loan p-1.5 rounded-lg text-[#7C3AED] hover:bg-purple-50";
                        editBtn.innerHTML = `<i class="fa-solid fa-pen-to-square"></i>`;
                        editBtn.onclick = () => HauCanStage3.openEditLoanModal(id);
                        lastTd.insertBefore(editBtn, delBtn);
                    }
                }

                // Chèn ô checkbox đầu dòng
                const checked = selSet.has(id);
                if (checked) tr.classList.add("bg-purple-50/60");
                const td = document.createElement("td");
                td.className = "py-3 px-2.5 w-8 text-center";
                td.innerHTML = `<input type="checkbox" ${checked ? "checked" : ""} onchange="HauCanStage3.toggleRow('${key}', '${id}', this.checked)" class="w-4 h-4 accent-[#7C3AED] rounded cursor-pointer">`;
                tr.insertBefore(td, tr.firstChild);
            } else {
                const emptyTd = tr.querySelector("td[colspan]");
                if (emptyTd) {
                    const cs = parseInt(emptyTd.getAttribute("colspan"), 10) || 6;
                    emptyTd.setAttribute("colspan", String(cs + 1));
                }
            }
        });

        // Dọn ID đã bị xóa khỏi tập đang chọn
        const visSet = new Set(visibleIds);
        [...selSet].forEach(id => { if (!visSet.has(id)) selSet.delete(id); });

        // Chèn ô checkbox chọn tất cả ở tiêu đề bảng
        if (headRow) {
            const allChecked = visibleIds.length > 0 && visibleIds.every(id => selSet.has(id));
            const th = document.createElement("th");
            th.className = "py-2.5 px-2.5 w-8 text-center";
            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.checked = allChecked;
            cb.title = "Chọn / Bỏ chọn tất cả dòng đang hiển thị";
            cb.className = "w-4 h-4 accent-[#7C3AED] rounded cursor-pointer";
            cb.onchange = () => HauCanStage3.toggleAllVisible(key, visibleIds, cb.checked);
            th.appendChild(cb);
            headRow.insertBefore(th, headRow.firstChild);
        }

        // 3. Chèn thanh thao tác Xóa đã chọn / Xóa toàn bộ ngay phía trên bảng
        this._insertBulkBar(tableWrap.parentNode, tableWrap, key, visibleIds);
    },

    _enhanceEventsView(body) {
        const key = "events";
        const cfg = this.TABLE_CFG[key];
        const selSet = this.selected[key];
        const topBar = body.querySelector(".flex.flex-wrap.items-center.justify-between");

        // Thêm hộp chọn Sắp xếp cạnh ô tìm kiếm
        if (topBar && !document.getElementById("hc-event-sort-sel")) {
            const sel = document.createElement("select");
            sel.id = "hc-event-sort-sel";
            sel.className = "border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-white";
            sel.innerHTML = `
                <option value="date_desc" ${this.eventSort === "date_desc" ? "selected" : ""}>Sắp xếp: Ngày mới nhất</option>
                <option value="date_asc" ${this.eventSort === "date_asc" ? "selected" : ""}>Sắp xếp: Ngày cũ nhất</option>
                <option value="name_asc" ${this.eventSort === "name_asc" ? "selected" : ""}>Sắp xếp: Tên sự kiện A → Z</option>
                <option value="pct_desc" ${this.eventSort === "pct_desc" ? "selected" : ""}>Sắp xếp: Tiến độ cao → thấp</option>`;
            sel.onchange = () => { HauCanStage3.eventSort = sel.value; HauCanApp.renderActiveContent(); };
            topBar.insertBefore(sel, topBar.lastElementChild);
        }

        const grid = body.querySelector(".grid.grid-cols-1.lg\\:grid-cols-2");
        if (!grid) return;

        const visibleIds = [];
        [...grid.children].forEach(card => {
            const match = card.innerHTML.match(cfg.regex);
            if (!match) return;
            const id = match[1];
            visibleIds.push(id);
            const checked = selSet.has(id);
            if (checked) card.classList.add("ring-2", "ring-[#7C3AED]", "bg-purple-50/30");

            const titleEl = card.querySelector("h4");
            if (titleEl && !titleEl.querySelector(".hc-event-cb")) {
                const cb = document.createElement("input");
                cb.type = "checkbox";
                cb.checked = checked;
                cb.className = "hc-event-cb w-4 h-4 accent-[#7C3AED] rounded mr-2 align-middle cursor-pointer";
                cb.onchange = () => HauCanStage3.toggleRow(key, id, cb.checked);
                titleEl.prepend(cb);
            }
        });

        const visSet = new Set(visibleIds);
        [...selSet].forEach(id => { if (!visSet.has(id)) selSet.delete(id); });
        this._insertBulkBar(grid.parentNode, grid, key, visibleIds);
    },

    _insertBulkBar(parent, beforeEl, key, visibleIds) {
        if (!visibleIds.length) return;
        const cfg = this.TABLE_CFG[key];
        const selSet = this.selected[key];
        const bar = document.createElement("div");
        bar.className = selSet.size > 0
            ? "flex flex-wrap items-center justify-between gap-2 bg-rose-50 border border-rose-300 rounded-xl px-3.5 py-2 text-xs"
            : "flex flex-wrap items-center justify-between gap-2 bg-slate-50/90 border border-slate-200 rounded-xl px-3.5 py-1.5 text-xs";

        bar.innerHTML = selSet.size > 0
            ? `<span class="font-extrabold text-rose-800"><i class="fa-solid fa-check-double mr-1.5"></i>Đang chọn <strong>${selSet.size}</strong> ${cfg.label}</span>
               <div class="flex flex-wrap items-center gap-2">
                   <button type="button" onclick="HauCanStage3.deleteSelected('${key}')" class="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold shadow-xs">
                       <i class="fa-solid fa-trash-can mr-1"></i>Xóa ${selSet.size} mục đã chọn
                   </button>
                   <button type="button" onclick="HauCanStage3.clearSelection('${key}')" class="px-2.5 py-1 rounded-lg border border-rose-300 bg-white text-rose-700 text-[11px] font-bold">Bỏ chọn</button>
               </div>`
            : `<span class="text-[11px] text-slate-500"><i class="fa-regular fa-square-check mr-1 text-slate-400"></i>Bấm tiêu đề cột để sắp xếp • Tick ô đầu dòng để xóa nhiều.</span>
               <div class="flex items-center gap-2">
                   <button type="button" onclick="HauCanStage3.toggleAllVisible('${key}', ${JSON.stringify(visibleIds).replace(/"/g, "&quot;")}, true)" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold">Chọn tất cả (${visibleIds.length})</button>
                   <button type="button" onclick="HauCanStage3.deleteAllVisible('${key}', ${JSON.stringify(visibleIds).replace(/"/g, "&quot;")})" class="px-2.5 py-1 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-extrabold">
                       <i class="fa-solid fa-trash-can mr-1"></i>Xóa toàn bộ (${visibleIds.length})
                   </button>
               </div>`;
        parent.insertBefore(bar, beforeEl);
    },

    _enhanceTrash(body) {
        if (!HauCanApp.canLeadAction()) return;
        const total = (HauCanApp.deletedBudgets?.length || 0)
            + (HauCanApp.deletedTransactions?.length || 0)
            + (HauCanApp.deletedInventory?.length || 0)
            + (HauCanApp.deletedLoans?.length || 0)
            + (HauCanApp.deletedChecklists?.length || 0);
        if (total === 0 || document.getElementById("hc-trash-bulk-bar")) return;

        const bar = document.createElement("div");
        bar.id = "hc-trash-bulk-bar";
        bar.className = "flex flex-wrap items-center justify-between gap-2 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 mb-4 text-xs";
        bar.innerHTML = `
            <span class="font-extrabold text-rose-800"><i class="fa-solid fa-trash-can mr-1.5"></i>Tổng cộng <strong>${total}</strong> mục trong Thùng rác</span>
            <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="HauCanStage3.restoreAllTrash()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">
                    <i class="fa-solid fa-rotate-left mr-1"></i>Khôi phục tất cả (${total})
                </button>
                <button type="button" onclick="HauCanStage3.emptyAllTrash()" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold">
                    <i class="fa-solid fa-fire mr-1"></i>Dọn sạch Thùng rác (Xóa hẳn)
                </button>
            </div>`;
        body.insertBefore(bar, body.firstChild);
    },

    // --- Xử lý chọn & xóa hàng loạt ---
    toggleRow(key, id, checked) {
        const set = this.selected[key];
        if (!set) return;
        if (checked) set.add(id); else set.delete(id);
        HauCanApp.renderActiveContent();
    },

    toggleAllVisible(key, ids, checked) {
        const set = this.selected[key];
        if (!set) return;
        (ids || []).forEach(id => { if (checked) set.add(id); else set.delete(id); });
        HauCanApp.renderActiveContent();
    },

    clearSelection(key) {
        this.selected[key]?.clear();
        HauCanApp.renderActiveContent();
    },

    async _batchSoftDelete(table, ids) {
        const actor = ModuleApp?.currentUser?.fullName || "Cán bộ Hậu cần";
        const now = new Date().toISOString();
        for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            await HauCanService._request(`${table}?id=in.(${chunk.join(",")})`, {
                method: "PATCH",
                body: JSON.stringify({ deleted_at: now, deleted_by: actor })
            });
        }
    },

    async deleteSelected(key) {
        const cfg = this.TABLE_CFG[key];
        const ids = [...(this.selected[key] || [])];
        if (!cfg || !ids.length) return;
        if (!confirm(`Chuyển ${ids.length} ${cfg.label} đã chọn vào Thùng rác?`)) return;
        try {
            await this._batchSoftDelete(cfg.table, ids);
            this.selected[key].clear();
            HauCanApp.toast(`Đã chuyển ${ids.length} ${cfg.label} vào Thùng rác!`, "success");
            await HauCanApp.reloadAll();
        } catch (err) { HauCanApp.toast("Lỗi xóa nhiều: " + err.message, "error"); }
    },

    async deleteAllVisible(key, ids) {
        const cfg = this.TABLE_CFG[key];
        if (!cfg || !ids?.length) return;
        if (!confirm(`Chuyển TOÀN BỘ ${ids.length} ${cfg.label} đang hiển thị vào Thùng rác?\n(Vẫn có thể khôi phục trong Thùng rác).`)) return;
        try {
            await this._batchSoftDelete(cfg.table, ids);
            this.selected[key].clear();
            HauCanApp.toast(`Đã chuyển toàn bộ ${ids.length} ${cfg.label} vào Thùng rác!`, "success");
            await HauCanApp.reloadAll();
        } catch (err) { HauCanApp.toast("Lỗi xóa toàn bộ: " + err.message, "error"); }
    },

    async restoreAllTrash() {
        const groups = [
            ["hc_budgets", HauCanApp.deletedBudgets || []],
            ["hc_transactions", HauCanApp.deletedTransactions || []],
            ["hc_inventory", HauCanApp.deletedInventory || []],
            ["hc_loans", HauCanApp.deletedLoans || []],
            ["hc_checklists", HauCanApp.deletedChecklists || []]
        ];
        if (!confirm("Khôi phục TOÀN BỘ dữ liệu đang nằm trong Thùng rác?")) return;
        try {
            for (const [tb, arr] of groups) {
                const ids = arr.map(x => x.id);
                for (let i = 0; i < ids.length; i += 50) {
                    await HauCanService._request(`${tb}?id=in.(${ids.slice(i, i + 50).join(",")})`, {
                        method: "PATCH",
                        body: JSON.stringify({ deleted_at: null, deleted_by: null })
                    });
                }
            }
            HauCanApp.toast("Đã khôi phục toàn bộ Thùng rác!", "success");
            await HauCanApp.reloadAll();
        } catch (err) { HauCanApp.toast("Lỗi khôi phục: " + err.message, "error"); }
    },

    async emptyAllTrash() {
        const groups = [
            ["hc_budgets", HauCanApp.deletedBudgets || []],
            ["hc_transactions", HauCanApp.deletedTransactions || []],
            ["hc_inventory", HauCanApp.deletedInventory || []],
            ["hc_loans", HauCanApp.deletedLoans || []],
            ["hc_checklists", HauCanApp.deletedChecklists || []]
        ];
        if (!confirm("XÓA VĨNH VIỄN toàn bộ Thùng rác? Thao tác này KHÔNG THỂ hoàn tác!")) return;
        try {
            for (const [tb, arr] of groups) {
                const ids = arr.map(x => x.id);
                for (let i = 0; i < ids.length; i += 50) {
                    await HauCanService._request(`${tb}?id=in.(${ids.slice(i, i + 50).join(",")})`, { method: "DELETE" });
                }
            }
            HauCanApp.toast("Đã dọn sạch Thùng rác!", "info");
            await HauCanApp.reloadAll();
        } catch (err) { HauCanApp.toast("Lỗi dọn thùng rác: " + err.message, "error"); }
    },

    // =========================================================================
    // 3. MODAL CHỈNH SỬA PHIẾU MƯỢN - TRẢ
    // =========================================================================
    ensureEditLoanModal() {
        if (document.getElementById("hc-modal-edit-loan")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <div id="hc-modal-edit-loan" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden">
                <div class="bg-[#7C3AED] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm uppercase">Chỉnh sửa Phiếu Mượn – Trả</h3>
                    <button type="button" onclick="HauCanApp.closeModal('hc-modal-edit-loan')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="HauCanStage3.handleSaveEditLoan(event)" class="p-5 space-y-3">
                    <input type="hidden" id="hc-el-id">
                    <div class="grid grid-cols-3 gap-3">
                        <div class="col-span-2">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tên vật tư / Thiết bị *</label>
                            <input id="hc-el-item" type="text" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Số lượng *</label>
                            <input id="hc-el-qty" type="number" min="1" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold">
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Người mượn *</label>
                            <input id="hc-el-name" type="text" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Đơn vị / Chi đoàn</label>
                            <input id="hc-el-unit" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>
                    <div class="grid grid-cols-3 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">SĐT liên hệ</label>
                            <input id="hc-el-phone" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày mượn</label>
                            <input id="hc-el-bdate" type="date" required class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Hạn trả</label>
                            <input id="hc-el-ddate" type="date" required class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Trạng thái</label>
                        <select id="hc-el-status" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                            <option value="Đang mượn">Đang mượn</option>
                            <option value="Đã trả">Đã trả</option>
                        </select>
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="HauCanApp.closeModal('hc-modal-edit-loan')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-extrabold">Lưu thay đổi</button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    openEditLoanModal(loanId) {
        this.ensureEditLoanModal();
        const l = (HauCanApp.loans || []).find(x => x.id === loanId);
        if (!l) return;
        document.getElementById("hc-el-id").value = l.id;
        document.getElementById("hc-el-item").value = l.item_name || "";
        document.getElementById("hc-el-qty").value = l.qty || 1;
        document.getElementById("hc-el-name").value = l.borrower_name || "";
        document.getElementById("hc-el-unit").value = l.borrower_unit || "";
        document.getElementById("hc-el-phone").value = l.borrower_phone || "";
        document.getElementById("hc-el-bdate").value = l.borrow_date || "";
        document.getElementById("hc-el-ddate").value = l.due_date || "";
        document.getElementById("hc-el-status").value = l.status || "Đang mượn";
        document.getElementById("hc-modal-edit-loan").classList.remove("hidden");
    },

    async handleSaveEditLoan(e) {
        e.preventDefault();
        const id = document.getElementById("hc-el-id").value;
        const st = document.getElementById("hc-el-status").value;
        const payload = {
            item_name: document.getElementById("hc-el-item").value.trim(),
            qty: Math.max(1, parseInt(document.getElementById("hc-el-qty").value, 10) || 1),
            borrower_name: document.getElementById("hc-el-name").value.trim(),
            borrower_unit: document.getElementById("hc-el-unit").value.trim(),
            borrower_phone: document.getElementById("hc-el-phone").value.trim(),
            borrow_date: document.getElementById("hc-el-bdate").value,
            due_date: document.getElementById("hc-el-ddate").value,
            status: st,
            return_date: st === "Đã trả" ? HauCanApp.todayISO() : null
        };
        try {
            await HauCanService.updateLoan(id, payload, ModuleApp?.currentUser);
            HauCanApp.closeModal("hc-modal-edit-loan");
            HauCanApp.toast("Đã cập nhật phiếu Mượn – Trả!", "success");
            await HauCanApp.reloadAll();
        } catch (err) { HauCanApp.toast("Lỗi cập nhật: " + err.message, "error"); }
    },

    // =========================================================================
    // 4. PHÂN KHU 5: THỐNG KÊ TỔNG HỢP TÀI CHÍNH & TÀI SẢN + XUẤT WORD
    // =========================================================================
    renderStatsTab(container) {
        const years = [...new Set([
            String(new Date().getFullYear()),
            ...(HauCanApp.transactions || []).map(t => String(t.tx_date || "").slice(0, 4)).filter(Boolean),
            ...(HauCanApp.budgets || []).map(b => String(b.event_date || "").slice(0, 4)).filter(Boolean)
        ])].sort((a, b) => b - a);

        const y = this.statsYear;
        const txs = (HauCanApp.transactions || []).filter(t => y === "all" || String(t.tx_date || "").startsWith(y));
        const budgets = (HauCanApp.budgets || []).filter(b => y === "all" || String(b.event_date || "").startsWith(y));

        const totalThu = txs.filter(t => t.tx_type === "thu").reduce((s, t) => s + (Number(t.amount) || 0), 0);
        const totalChi = txs.filter(t => t.tx_type === "chi").reduce((s, t) => s + (Number(t.amount) || 0), 0);
        const balance = totalThu - totalChi;

        // Gom thu - chi theo 12 tháng
        const monthly = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, thu: 0, chi: 0 }));
        txs.forEach(t => {
            const m = parseInt(String(t.tx_date || "").slice(5, 7), 10);
            if (m >= 1 && m <= 12) {
                if (t.tx_type === "thu") monthly[m - 1].thu += Number(t.amount) || 0;
                else monthly[m - 1].chi += Number(t.amount) || 0;
            }
        });
        const maxMonthVal = Math.max(1, ...monthly.map(x => Math.max(x.thu, x.chi)));

        // Gom theo khoản mục Chi
        const chiByCat = {};
        txs.filter(t => t.tx_type === "chi").forEach(t => {
            const k = t.category || "Chi khác";
            chiByCat[k] = (chiByCat[k] || 0) + (Number(t.amount) || 0);
        });
        const chiCats = Object.entries(chiByCat).sort((a, b) => b[1] - a[1]);

        // Thống kê kho & sự kiện
        const inv = HauCanApp.inventory || [];
        const lowInv = inv.filter(it => Math.max(0, (it.total_qty || 0) - HauCanStage2.getBorrowedQty(it.id)) <= (it.min_qty || 0)).length;
        const activeLoans = (HauCanApp.loans || []).filter(l => l.status === "Đang mượn");
        const overdueLoans = activeLoans.filter(l => HauCanStage2.isLoanOverdue(l));

        container.innerHTML = `
        <div class="space-y-5">
            <!-- Thanh chọn năm & Xuất báo cáo -->
            <div class="flex flex-wrap items-center justify-between gap-2.5">
                <div class="flex items-center gap-2">
                    <span class="text-xs font-extrabold text-slate-700 uppercase">Kỳ thống kê:</span>
                    <select onchange="HauCanStage3.statsYear = this.value; HauCanApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${y === "all" ? "selected" : ""}>Tất cả các năm</option>
                        ${years.map(yr => `<option value="${yr}" ${y === yr ? "selected" : ""}>Năm ${yr}</option>`).join("")}
                    </select>
                </div>
                <button onclick="HauCanStage3.exportSummaryWord()" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs">
                    <i class="fa-solid fa-file-word mr-1.5"></i>Xuất Báo cáo Hậu cần (.doc)
                </button>
            </div>

            <!-- 4 thẻ tổng quan -->
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <div class="text-[11px] font-bold text-emerald-800 uppercase">Tổng Thu</div>
                    <div class="text-base sm:text-lg font-black font-mono text-emerald-700 mt-1">+${HauCanService.formatMoney(totalThu)}</div>
                </div>
                <div class="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
                    <div class="text-[11px] font-bold text-rose-800 uppercase">Tổng Chi</div>
                    <div class="text-base sm:text-lg font-black font-mono text-rose-600 mt-1">-${HauCanService.formatMoney(totalChi)}</div>
                </div>
                <div class="rounded-xl border border-purple-200 bg-purple-50/70 p-4">
                    <div class="text-[11px] font-bold text-purple-800 uppercase">Chênh lệch / Tồn quỹ</div>
                    <div class="text-base sm:text-lg font-black font-mono ${balance >= 0 ? "text-[#6D28D9]" : "text-rose-700"} mt-1">${HauCanService.formatMoney(balance)}</div>
                </div>
                <div class="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div class="text-[11px] font-bold text-slate-600 uppercase">Phiếu dự trù / Sự kiện</div>
                    <div class="text-lg font-black text-slate-800 mt-1">${budgets.length} <span class="text-xs font-semibold text-slate-500">dự trù • ${(HauCanApp.checklists || []).length} sự kiện</span></div>
                </div>
            </div>

            <!-- Biểu đồ cột Thu - Chi 12 tháng -->
            <div class="rounded-2xl border border-slate-200 p-4 bg-white">
                <div class="flex items-center justify-between mb-3">
                    <h4 class="text-xs font-extrabold text-slate-700 uppercase"><i class="fa-solid fa-chart-column text-[#7C3AED] mr-1.5"></i>Biểu đồ Thu – Chi theo tháng ${y === "all" ? "(Tất cả)" : `năm ${y}`}</h4>
                    <div class="flex items-center gap-3 text-[11px] font-bold">
                        <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block"></span>Thu</span>
                        <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block"></span>Chi</span>
                    </div>
                </div>
                <div class="grid grid-cols-12 gap-1.5 items-end h-40 pt-4 border-b border-slate-200">
                    ${monthly.map(it => {
                        const hThu = Math.round((it.thu / maxMonthVal) * 100);
                        const hChi = Math.round((it.chi / maxMonthVal) * 100);
                        return `
                        <div class="flex flex-col items-center h-full justify-end group">
                            <div class="w-full flex items-end justify-center gap-0.5 h-32">
                                <div title="Tháng ${it.m} Thu: ${HauCanService.formatMoney(it.thu)}" class="w-2.5 sm:w-3.5 bg-emerald-500/85 rounded-t transition-all" style="height:${Math.max(it.thu > 0 ? 6 : 0, hThu)}%"></div>
                                <div title="Tháng ${it.m} Chi: ${HauCanService.formatMoney(it.chi)}" class="w-2.5 sm:w-3.5 bg-rose-500/85 rounded-t transition-all" style="height:${Math.max(it.chi > 0 ? 6 : 0, hChi)}%"></div>
                            </div>
                            <span class="text-[10px] font-bold text-slate-500 mt-1.5">T${it.m}</span>
                        </div>`;
                    }).join("")}
                </div>
            </div>

            <!-- 2 cột chi tiết: Cơ cấu chi & Tình trạng Kho/Tài sản -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div class="rounded-2xl border border-slate-200 p-4">
                    <h4 class="text-xs font-extrabold text-slate-700 uppercase mb-3">Cơ cấu khoản Chi</h4>
                    ${chiCats.length === 0
                        ? `<div class="text-xs text-slate-400 italic py-6 text-center">Chưa có dữ liệu phiếu chi trong kỳ này.</div>`
                        : `<div class="space-y-2.5">${chiCats.map(([cat, amt]) => {
                            const pct = totalChi > 0 ? Math.round((amt / totalChi) * 100) : 0;
                            return `
                            <div>
                                <div class="flex justify-between text-xs mb-1">
                                    <span class="font-bold text-slate-700">${HauCanApp.esc(cat)}</span>
                                    <span class="font-mono font-bold text-rose-600">${HauCanService.formatMoney(amt)} (${pct}%)</span>
                                </div>
                                <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div class="h-full bg-[#7C3AED] rounded-full" style="width:${pct}%"></div>
                                </div>
                            </div>`;
                        }).join("")}</div>`}
                </div>

                <div class="rounded-2xl border border-slate-200 p-4 space-y-3">
                    <h4 class="text-xs font-extrabold text-slate-700 uppercase">Tình trạng Kho vật tư & Mượn – Trả</h4>
                    <div class="grid grid-cols-2 gap-2.5 text-xs">
                        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
                            <div class="text-slate-500 font-semibold">Đầu mục vật tư kho</div>
                            <div class="text-lg font-black text-slate-800 mt-0.5">${inv.length}</div>
                        </div>
                        <div class="p-3 rounded-xl ${lowInv > 0 ? "bg-amber-50 border-amber-200" : "bg-slate-50 border-slate-200"} border">
                            <div class="text-amber-800 font-semibold">Sắp hết / Dưới định mức</div>
                            <div class="text-lg font-black text-amber-700 mt-0.5">${lowInv}</div>
                        </div>
                        <div class="p-3 rounded-xl bg-purple-50 border border-purple-200">
                            <div class="text-purple-800 font-semibold">Phiếu đang cho mượn</div>
                            <div class="text-lg font-black text-[#6D28D9] mt-0.5">${activeLoans.length}</div>
                        </div>
                        <div class="p-3 rounded-xl ${overdueLoans.length > 0 ? "bg-rose-50 border-rose-200" : "bg-emerald-50 border-emerald-200"} border">
                            <div class="${overdueLoans.length > 0 ? "text-rose-700" : "text-emerald-700"} font-semibold">Phiếu quá hạn trả</div>
                            <div class="text-lg font-black ${overdueLoans.length > 0 ? "text-rose-600" : "text-emerald-700"} mt-0.5">${overdueLoans.length}</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
    },

    exportSummaryWord() {
        const y = this.statsYear;
        const txs = (HauCanApp.transactions || []).filter(t => y === "all" || String(t.tx_date || "").startsWith(y));
        const totalThu = txs.filter(t => t.tx_type === "thu").reduce((s, t) => s + (Number(t.amount) || 0), 0);
        const totalChi = txs.filter(t => t.tx_type === "chi").reduce((s, t) => s + (Number(t.amount) || 0), 0);
        const today = new Date();

        const html = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="utf-8"><title>Báo cáo Hậu cần</title>
        <style>@page{size:A4;margin:2cm 1.5cm 2cm 2.5cm;} body{font-family:"Times New Roman",serif;font-size:13pt;line-height:1.45;}</style></head>
        <body>
            <div style="text-align:center;">
                <div><b>BCH ĐOÀN HỌC VIỆN AN NINH NHÂN DÂN</b></div>
                <div><i>Bộ phận Hậu cần – Tài chính</i></div>
                <h2 style="margin:14pt 0 6pt;">BÁO CÁO TỔNG HỢP CÔNG TÁC HẬU CẦN – TÀI CHÍNH ${y === "all" ? "" : `NĂM ${y}`}</h2>
                <div style="font-style:italic;">(Tính đến ngày ${today.getDate()}/${today.getMonth() + 1}/${today.getFullYear()})</div>
            </div>
            <h3>I. TÌNH HÌNH THU – CHI & TỒN QUỸ</h3>
            <ul>
                <li>Tổng Thu: <b>${HauCanService.formatMoney(totalThu)}</b></li>
                <li>Tổng Chi: <b>${HauCanService.formatMoney(totalChi)}</b></li>
                <li>Tồn quỹ thực tế: <b>${HauCanService.formatMoney(totalThu - totalChi)}</b></li>
                <li>Tổng số phiếu dự trù kinh phí sự kiện: <b>${(HauCanApp.budgets || []).length}</b> phiếu</li>
            </ul>
            <h3>II. TÌNH HÌNH KHO VẬT TƯ & BẢO ĐẢM SỰ KIỆN</h3>
            <ul>
                <li>Tổng danh mục vật tư, khánh tiết đang quản lý: <b>${(HauCanApp.inventory || []).length}</b> đầu mục</li>
                <li>Số phiếu đang cho Chi đoàn / CLB mượn: <b>${(HauCanApp.loans || []).filter(l => l.status === "Đang mượn").length}</b> phiếu</li>
                <li>Số sự kiện đã lập kế hoạch bảo đảm hậu cần: <b>${(HauCanApp.checklists || []).length}</b> sự kiện</li>
            </ul>
        </body></html>`;

        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["\uFEFF" + html], { type: "application/msword;charset=utf-8" }));
        a.download = `Bao_cao_Hau_can_${y}.doc`;
        a.click();
        HauCanApp.toast("Đã xuất Báo cáo tổng hợp Hậu cần (.doc)!", "success");
    }
};

document.addEventListener("DOMContentLoaded", () => HauCanStage3.install());
if (document.readyState !== "loading") HauCanStage3.install();