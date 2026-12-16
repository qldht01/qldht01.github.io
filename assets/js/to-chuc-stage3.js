/* ==========================================================================
   BỘ PHẬN TỔ CHỨC CÁN BỘ - CHẶNG 3: CHUYỂN SH ĐOÀN, TRƯỞNG THÀNH ĐOÀN & THỐNG KÊ
   File: assets/js/to-chuc-stage3.js
   ========================================================================== */

const ToChucStage3 = {
    MOVE_TYPES: {
        "chuyen-den":   { label: "Chuyển sinh hoạt ĐẾN", short: "Chuyển đến", badge: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: "fa-right-to-bracket" },
        "chuyen-di":    { label: "Chuyển sinh hoạt ĐI",  short: "Chuyển đi",  badge: "bg-sky-50 text-sky-700 border-sky-200", icon: "fa-right-from-bracket" },
        "truong-thanh": { label: "Trưởng thành Đoàn",    short: "Trưởng thành", badge: "bg-amber-50 text-amber-800 border-amber-200", icon: "fa-graduation-cap" }
    },

    BOOK_STATUSES: [
        "Chưa nộp sổ",
        "Đã nộp sổ (Đang lưu VP)",
        "Đã ký giấy giới thiệu",
        "Đã trả sổ",
        "Đã trao QĐ Trưởng thành"
    ],

    moves: [],
    deletedMoves: [],
    filterType: "all",       // 'all' | 'chuyen-den' | 'chuyen-di' | 'truong-thanh' | 'overage'
    filterBatch: "all",
    searchQuery: "",
    selectedIds: new Set(),  // Tick chọn nhiều đoàn viên để gom đợt ra QĐ Trưởng thành Đoàn
    importPreview: [],
    _installed: false,

    esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    _normKey(str) {
        return String(str || "")
            .toLowerCase()
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d")
            .replace(/\s+/g, " ")
            .trim();
    },

    // =========================================================================
    // 1. DỊCH VỤ SUPABASE CHO tc_member_moves
    // =========================================================================
    async fetchMoves(includeDeleted = true) {
        const filter = includeDeleted ? "" : "&deleted_at=is.null";
        return (await ToChucService._request(`tc_member_moves?select=*${filter}&order=created_at.desc`)) || [];
    },

    async createMove(payload, currentUser) {
        const body = {
            move_type: payload.move_type || "chuyen-den",
            batch_name: (payload.batch_name || "").trim(),
            full_name: (payload.full_name || "").trim(),
            birth_year: payload.birth_year ? parseInt(payload.birth_year, 10) : null,
            unit_name: (payload.unit_name || "").trim(),
            external_unit: (payload.external_unit || "").trim(),
            move_date: payload.move_date || formatISO(new Date()),
            book_status: payload.book_status || "Chưa nộp sổ",
            decision_no: (payload.decision_no || "").trim(),
            decision_date: payload.decision_date || null,
            note: (payload.note || "").trim(),
            created_by: currentUser?.fullName || "Cán bộ Tổ chức",
            updated_by: currentUser?.fullName || "Cán bộ Tổ chức"
        };
        const rows = await ToChucService._request("tc_member_moves", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async updateMove(id, payload, currentUser) {
        const body = {
            ...payload,
            updated_by: currentUser?.fullName || "Cán bộ Tổ chức",
            updated_at: new Date().toISOString()
        };
        const rows = await ToChucService._request(`tc_member_moves?id=eq.${id}`, {
            method: "PATCH",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async softDeleteMove(id, currentUser) {
        return await ToChucService._request(`tc_member_moves?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({
                deleted_at: new Date().toISOString(),
                deleted_by: currentUser?.fullName || "Cán bộ Tổ chức"
            })
        });
    },

    async restoreMove(id) {
        return await ToChucService._request(`tc_member_moves?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({ deleted_at: null, deleted_by: null })
        });
    },

    async hardDeleteMove(id) {
        return await ToChucService._request(`tc_member_moves?id=eq.${id}`, { method: "DELETE" });
    },

    // =========================================================================
    // 2. TAB 4: CHUYỂN SINH HOẠT ĐOÀN & TRƯỞNG THÀNH ĐOÀN
    // =========================================================================
    renderMovesTab(container) {
        const curYear = new Date().getFullYear();
        const batches = [...new Set(this.moves.map(m => (m.batch_name || "").trim()).filter(Boolean))].sort();
        const q = this.searchQuery.trim().toLowerCase();

        const filtered = this.moves.filter(m => {
            if (this.filterType === "overage") {
                const age = m.birth_year ? (curYear - m.birth_year) : 0;
                if (age < 30 && m.move_type !== "truong-thanh") return false;
            } else if (this.filterType !== "all" && m.move_type !== this.filterType) {
                return false;
            }
            if (this.filterBatch !== "all" && (m.batch_name || "") !== this.filterBatch) return false;
            if (q) {
                const hay = `${m.full_name} ${m.unit_name} ${m.external_unit} ${m.batch_name} ${m.decision_no} ${m.book_status}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const isLead = ToChucApp.canLeadAction();
        const selectedList = this.moves.filter(m => this.selectedIds.has(m.id));
        const inCount = this.moves.filter(m => m.move_type === "chuyen-den").length;
        const outCount = this.moves.filter(m => m.move_type === "chuyen-di").length;
        const gradCount = this.moves.filter(m => m.move_type === "truong-thanh").length;
        const bookPending = this.moves.filter(m => m.book_status === "Chưa nộp sổ" || m.book_status === "Đã nộp sổ (Đang lưu VP)").length;

        const bookColors = {
            "Chưa nộp sổ": "bg-rose-50 text-rose-700 border-rose-200",
            "Đã nộp sổ (Đang lưu VP)": "bg-amber-50 text-amber-800 border-amber-200",
            "Đã ký giấy giới thiệu": "bg-sky-50 text-sky-700 border-sky-200",
            "Đã trả sổ": "bg-emerald-50 text-emerald-700 border-emerald-200",
            "Đã trao QĐ Trưởng thành": "bg-teal-700 text-white border-teal-700"
        };

        const rowsHtml = filtered.length === 0
            ? `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-400 italic">Chưa có hồ sơ biến động đoàn viên nào khớp bộ lọc. Bấm <strong>+ Thêm lẻ</strong> hoặc <strong>Nhập Excel/Word</strong> cho cả khóa.</td></tr>`
            : filtered.map(m => {
                const meta = this.MOVE_TYPES[m.move_type] || this.MOVE_TYPES["chuyen-den"];
                const age = m.birth_year ? (curYear - m.birth_year) : null;
                const checked = this.selectedIds.has(m.id);

                return `
                <tr class="hover:bg-slate-50/80 border-b border-slate-100 ${checked ? "bg-amber-50/40" : ""}">
                    <td class="py-2.5 px-2.5 text-center align-top">
                        <input type="checkbox" ${checked ? "checked" : ""} onchange="ToChucStage3.toggleSelect('${m.id}', this.checked)" class="w-4 h-4 accent-[#0F766E] rounded cursor-pointer">
                    </td>
                    <td class="py-2.5 px-3 align-top">
                        <div class="font-extrabold text-xs text-slate-800">${this.esc(m.full_name)} ${m.birth_year ? `<span class="text-[10px] font-semibold text-slate-400">(${m.birth_year}${age ? ` • ${age}t` : ""})</span>` : ""}</div>
                        <div class="text-[11px] text-slate-500 mt-0.5"><i class="fa-solid fa-users text-slate-400 mr-1"></i>${this.esc(m.unit_name || "Chưa ghi Chi đoàn")}</div>
                        ${m.batch_name ? `<div class="text-[10px] text-[#005BAA] font-semibold mt-0.5"><i class="fa-solid fa-layer-group mr-1"></i>${this.esc(m.batch_name)}</div>` : ""}
                    </td>
                    <td class="py-2.5 px-3 align-top">
                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${meta.badge}">
                            <i class="fa-solid ${meta.icon}"></i>${meta.short}
                        </span>
                        ${m.external_unit ? `<div class="text-[10px] text-slate-500 mt-1">${m.move_type === "chuyen-den" ? "Từ:" : "Đến:"} ${this.esc(m.external_unit)}</div>` : ""}
                    </td>
                    <td class="py-2.5 px-3 align-top">
                        <select onchange="ToChucStage3.quickBookStatus('${m.id}', this.value)" class="text-[11px] font-bold rounded-lg px-2 py-1 border cursor-pointer ${bookColors[m.book_status] || "bg-slate-100"}">
                            ${this.BOOK_STATUSES.map(st => `<option value="${st}" ${m.book_status === st ? "selected" : ""}>${st}</option>`).join("")}
                        </select>
                        <div class="text-[10px] text-slate-400 mt-1">Ngày: ${m.move_date ? UI.formatDateVN(m.move_date) : "—"}</div>
                    </td>
                    <td class="py-2.5 px-3 align-top">
                        ${m.decision_no
                            ? `<span class="inline-block font-mono text-xs font-black text-[#005BAA] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-lg">${this.esc(m.decision_no)}</span>
                               ${m.decision_date ? `<div class="text-[10px] text-slate-400 mt-0.5">${UI.formatDateVN(m.decision_date)}</div>` : ""}`
                            : `<span class="text-[11px] text-slate-300 italic">Chưa cấp số</span>`}
                    </td>
                    <td class="py-2.5 px-3 align-top text-[11px] text-slate-500 max-w-[160px]">${this.esc(m.note || "—")}</td>
                    <td class="py-2.5 px-3 align-top text-right whitespace-nowrap">
                        <button onclick="ToChucStage3.openMoveModal('${m.move_type}', '${m.id}')" title="Sửa hồ sơ" class="p-1.5 rounded-lg text-[#005BAA] hover:bg-blue-50"><i class="fa-solid fa-pen-to-square"></i></button>
                        <button onclick="ToChucStage3.handleSoftDeleteMove('${m.id}')" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>`;
            }).join("");

        container.innerHTML = `
        <div class="space-y-3.5">
            <!-- Thanh tổng hợp & Nút tác nghiệp -->
            <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs">
                <div class="flex flex-wrap items-center gap-3">
                    <span>Chuyển đến: <strong class="text-emerald-700">${inCount}</strong></span>
                    <span class="text-slate-300">|</span>
                    <span>Chuyển đi: <strong class="text-sky-700">${outCount}</strong></span>
                    <span class="text-slate-300">|</span>
                    <span>Trưởng thành Đoàn: <strong class="text-amber-700">${gradCount}</strong></span>
                    <span class="text-slate-300">|</span>
                    <span>Sổ chưa trả: <strong class="${bookPending > 0 ? "text-rose-600" : "text-slate-700"}">${bookPending}</strong></span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    <button onclick="ToChucStage3.openImportModal()" class="px-3 py-1.5 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-extrabold">
                        <i class="fa-solid fa-file-import mr-1"></i>Nhập DS từ File
                    </button>
                    <button onclick="ToChucStage3.exportMovesCSV()" class="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                        <i class="fa-solid fa-file-excel mr-1"></i>Xuất Excel
                    </button>
                    <button onclick="ToChucStage3.openMoveModal('chuyen-den')" class="px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-plus mr-1"></i>Thêm lẻ
                    </button>
                </div>
            </div>

            <!-- Thanh thao tác hàng loạt khi có tick chọn -->
            ${selectedList.length > 0 ? `
            <div class="flex flex-wrap items-center justify-between gap-2 bg-amber-50 border border-amber-300 rounded-xl px-4 py-2.5 text-xs">
                <span class="font-extrabold text-amber-900"><i class="fa-solid fa-check-double mr-1.5"></i>Đang chọn <strong>${selectedList.length}</strong> đoàn viên</span>
                <div class="flex flex-wrap items-center gap-2">
                    ${isLead ? `<button onclick="ToChucStage3.openGradBatchModal()" class="px-3.5 py-1.5 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-graduation-cap mr-1"></i>Ra QĐ Trưởng thành Đoàn (-QĐ/ĐTN) + Xuất Word
                    </button>` : ""}
                    <button onclick="ToChucStage3.batchMarkBookStatus('Đã trả sổ')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
                        <i class="fa-solid fa-book-open mr-1"></i>Đánh dấu "Đã trả sổ"
                    </button>
                    <button onclick="ToChucStage3.clearSelection()" class="px-2.5 py-1.5 rounded-xl border border-amber-400 text-amber-900 text-xs font-bold">Bỏ chọn</button>
                </div>
            </div>` : ""}

            <!-- Bộ lọc -->
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                    ${[
                        { id: "all", label: "Tất cả" },
                        { id: "chuyen-den", label: "Chuyển đến" },
                        { id: "chuyen-di", label: "Chuyển đi" },
                        { id: "truong-thanh", label: "Trưởng thành Đoàn" },
                        { id: "overage", label: "≥ 30 tuổi (Hết tuổi Đoàn)" }
                    ].map(f => `
                        <button onclick="ToChucStage3.filterType = '${f.id}'; ToChucApp.renderActiveContent()"
                                class="px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${this.filterType === f.id ? "bg-[#0F766E] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">${f.label}</button>
                    `).join("")}
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <select onchange="ToChucStage3.filterBatch = this.value; ToChucApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white max-w-[200px]">
                        <option value="all" ${this.filterBatch === "all" ? "selected" : ""}>Tất cả đợt / khóa</option>
                        ${batches.map(b => `<option value="${this.esc(b)}" ${this.filterBatch === b ? "selected" : ""}>${this.esc(b)}</option>`).join("")}
                    </select>
                    <input type="text" value="${this.esc(this.searchQuery)}" oninput="ToChucStage3.searchQuery = this.value; ToChucApp.renderActiveContent()" placeholder="Tìm họ tên, Chi đoàn, số QĐ..." class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs w-52">
                </div>
            </div>

            <!-- Bảng dữ liệu -->
            <div class="overflow-x-auto border border-slate-200 rounded-xl">
                <table class="w-full text-left border-collapse">
                    <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                        <tr>
                            <th class="py-2.5 px-2.5 w-8 text-center">
                                <input type="checkbox" onchange="ToChucStage3.toggleSelectVisible(this.checked)" title="Chọn tất cả đang hiển thị" class="w-4 h-4 accent-[#0F766E] rounded cursor-pointer">
                            </th>
                            <th class="py-2.5 px-3">Đoàn viên & Đợt / Chi đoàn</th>
                            <th class="py-2.5 px-3">Biến động</th>
                            <th class="py-2.5 px-3">Tình trạng Sổ đoàn viên</th>
                            <th class="py-2.5 px-3">Số QĐ / Giấy GT</th>
                            <th class="py-2.5 px-3">Ghi chú</th>
                            <th class="py-2.5 px-3 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        </div>`;
    },

    toggleSelect(id, checked) {
        if (checked) this.selectedIds.add(id);
        else this.selectedIds.delete(id);
        ToChucApp.renderActiveContent();
    },

    toggleSelectVisible(checked) {
        const curYear = new Date().getFullYear();
        const q = this.searchQuery.trim().toLowerCase();
        this.moves.forEach(m => {
            if (this.filterType === "overage") {
                const age = m.birth_year ? (curYear - m.birth_year) : 0;
                if (age < 30 && m.move_type !== "truong-thanh") return;
            } else if (this.filterType !== "all" && m.move_type !== this.filterType) return;
            if (this.filterBatch !== "all" && (m.batch_name || "") !== this.filterBatch) return;
            if (q && !`${m.full_name} ${m.unit_name} ${m.external_unit} ${m.batch_name} ${m.decision_no} ${m.book_status}`.toLowerCase().includes(q)) return;

            if (checked) this.selectedIds.add(m.id);
            else this.selectedIds.delete(m.id);
        });
        ToChucApp.renderActiveContent();
    },

    clearSelection() {
        this.selectedIds.clear();
        ToChucApp.renderActiveContent();
    },

    async quickBookStatus(id, newStatus) {
        try {
            await this.updateMove(id, { book_status: newStatus }, ModuleApp.currentUser);
            const m = this.moves.find(x => x.id === id);
            if (m) m.book_status = newStatus;
            UI.toast(`Đã cập nhật sổ → ${newStatus}`, "success");
            ToChucApp.renderActiveContent();
        } catch (err) {
            UI.toast("Lỗi cập nhật: " + err.message, "error");
        }
    },

    async batchMarkBookStatus(statusVal) {
        const ids = [...this.selectedIds];
        if (!ids.length) return;
        try {
            await Promise.all(ids.map(id => this.updateMove(id, { book_status: statusVal }, ModuleApp.currentUser)));
            this.selectedIds.clear();
            UI.toast(`Đã cập nhật "${statusVal}" cho ${ids.length} đoàn viên!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi cập nhật hàng loạt: " + err.message, "error");
        }
    },

    // =========================================================================
    // 3. TAB 5: BẢNG THỐNG KÊ TỔNG HỢP CÔNG TÁC TỔ CHỨC CÁN BỘ
    // =========================================================================
    renderStatsTab(container) {
        const curYear = new Date().getFullYear();
        const orgs = (typeof ToChucStage2 !== "undefined" ? ToChucStage2.units : []) || [];
        const activeOrgs = orgs.filter(u => u.status === "Đang hoạt động");

        const orgCounts = {
            "lien-chi-doan": activeOrgs.filter(u => u.org_type === "lien-chi-doan"),
            "chi-doan-hv":   activeOrgs.filter(u => u.org_type === "chi-doan-hv"),
            "chi-doan-cb":   activeOrgs.filter(u => u.org_type === "chi-doan-cb"),
            "clb":           activeOrgs.filter(u => u.org_type === "clb")
        };
        const totalMembers = activeOrgs.reduce((s, u) => s + (parseInt(u.member_count, 10) || 0), 0);

        const partyKetNap = ToChucApp.records.filter(r => r.record_type === "ket-nap");
        const partyChuyen = ToChucApp.records.filter(r => r.record_type === "chuyen-chinh-thuc");
        const decYear = ToChucApp.decisions.filter(d => String(d.year_num) === String(curYear));
        const nqCount = decYear.filter(d => /-NQ\/ĐTN/i.test(d.doc_symbol)).length;
        const nxCount = decYear.filter(d => /-NX\/ĐTN/i.test(d.doc_symbol)).length;
        const qdCount = decYear.filter(d => /-QĐ\/ĐTN/i.test(d.doc_symbol)).length;

        const mvDen = this.moves.filter(m => m.move_type === "chuyen-den").length;
        const mvDi = this.moves.filter(m => m.move_type === "chuyen-di").length;
        const mvTT = this.moves.filter(m => m.move_type === "truong-thanh").length;
        const mvTTDone = this.moves.filter(m => m.move_type === "truong-thanh" && m.decision_no).length;

        container.innerHTML = `
        <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 class="text-sm font-black text-slate-800 uppercase">Báo cáo tổng hợp số liệu Bộ phận Tổ chức cán bộ - Năm ${curYear}</h3>
                    <p class="text-xs text-slate-500">Số liệu tự động tổng hợp thời gian thực từ toàn bộ 4 phân khu nghiệp vụ.</p>
                </div>
                <button onclick="ToChucStage3.exportSummaryReportCSV()" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm">
                    <i class="fa-solid fa-file-excel mr-1.5"></i>Xuất Báo cáo Thống kê (.csv)
                </button>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <!-- Khối 1: Tổ chức & Quân số -->
                <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
                    <h4 class="text-xs font-black text-[#0F766E] uppercase flex items-center gap-1.5"><i class="fa-solid fa-sitemap"></i>1. Hệ thống Tổ chức Đoàn & CLB trực thuộc</h4>
                    <table class="w-full text-xs bg-white rounded-xl overflow-hidden border border-slate-200">
                        <thead class="bg-slate-100 text-[10px] text-slate-500 uppercase">
                            <tr><th class="py-2 px-3 text-left">Khối tổ chức</th><th class="py-2 px-3 text-center">Số đơn vị</th><th class="py-2 px-3 text-right">Quân số ĐV/TV</th></tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            ${Object.entries(orgCounts).map(([k, arr]) => {
                                const mem = arr.reduce((s, x) => s + (parseInt(x.member_count, 10) || 0), 0);
                                const lbl = ToChucStage2.ORG_TYPES[k]?.label || k;
                                return `<tr><td class="py-2 px-3 font-semibold">${lbl}</td><td class="py-2 px-3 text-center font-bold">${arr.length}</td><td class="py-2 px-3 text-right font-mono font-bold text-[#005BAA]">${mem.toLocaleString("vi-VN")}</td></tr>`;
                            }).join("")}
                            <tr class="bg-teal-50/70 font-black">
                                <td class="py-2 px-3 text-[#0F766E]">Tổng cộng đang hoạt động</td>
                                <td class="py-2 px-3 text-center text-[#0F766E]">${activeOrgs.length}</td>
                                <td class="py-2 px-3 text-right text-[#0F766E]">${totalMembers.toLocaleString("vi-VN")}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Khối 2: Phát triển Đảng & Sổ cấp số -->
                <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
                    <h4 class="text-xs font-black text-[#005BAA] uppercase flex items-center gap-1.5"><i class="fa-solid fa-star text-rose-600"></i>2. Công tác Phát triển Đảng & Ban hành Văn bản (${curYear})</h4>
                    <div class="grid grid-cols-2 gap-2.5 text-xs">
                        <div class="bg-white p-3 rounded-xl border border-slate-200">
                            <div class="text-[10px] text-slate-500 font-bold uppercase">Hồ sơ Kết nạp Đảng</div>
                            <div class="text-xl font-black text-rose-700 mt-1">${partyKetNap.length} <span class="text-[11px] font-semibold text-slate-400">(${partyKetNap.filter(r => r.decision_no).length} đã cấp số)</span></div>
                        </div>
                        <div class="bg-white p-3 rounded-xl border border-slate-200">
                            <div class="text-[10px] text-slate-500 font-bold uppercase">Chuyển Đảng chính thức</div>
                            <div class="text-xl font-black text-[#005BAA] mt-1">${partyChuyen.length} <span class="text-[11px] font-semibold text-slate-400">(${partyChuyen.filter(r => r.decision_no).length} đã cấp số)</span></div>
                        </div>
                        <div class="bg-white p-3 rounded-xl border border-slate-200 col-span-2 flex flex-wrap items-center justify-between gap-2">
                            <div><span class="text-[10px] text-slate-500 font-bold uppercase block">Số đã cấp năm ${curYear}</span></div>
                            <div class="flex flex-wrap items-center gap-2 font-mono text-xs font-black">
                                <span class="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">${nqCount} -NQ/ĐTN</span>
                                <span class="px-2 py-1 rounded-lg bg-blue-50 text-[#005BAA] border border-blue-200">${nxCount} -NX/ĐTN</span>
                                <span class="px-2 py-1 rounded-lg bg-teal-50 text-[#0F766E] border border-teal-200">${qdCount} -QĐ/ĐTN</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Khối 3: Biến động Đoàn viên & Trưởng thành Đoàn -->
                <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 md:col-span-2">
                    <h4 class="text-xs font-black text-amber-800 uppercase flex items-center gap-1.5 mb-2.5"><i class="fa-solid fa-arrows-left-right"></i>3. Biến động Đoàn viên (Chuyển sinh hoạt & Trưởng thành Đoàn)</h4>
                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div class="bg-white p-3 rounded-xl border border-slate-200">
                            <div class="text-[10px] font-bold text-slate-500 uppercase">Tiếp nhận chuyển đến</div>
                            <div class="text-2xl font-black text-emerald-700 mt-1">${mvDen}</div>
                        </div>
                        <div class="bg-white p-3 rounded-xl border border-slate-200">
                            <div class="text-[10px] font-bold text-slate-500 uppercase">Giới thiệu chuyển đi</div>
                            <div class="text-2xl font-black text-sky-700 mt-1">${mvDi}</div>
                        </div>
                        <div class="bg-white p-3 rounded-xl border border-slate-200">
                            <div class="text-[10px] font-bold text-slate-500 uppercase">Hồ sơ Trưởng thành Đoàn</div>
                            <div class="text-2xl font-black text-amber-700 mt-1">${mvTT} <span class="text-[11px] font-semibold text-slate-400">(${mvTTDone} đã ra QĐ)</span></div>
                        </div>
                        <div class="bg-white p-3 rounded-xl border border-slate-200">
                            <div class="text-[10px] font-bold text-slate-500 uppercase">Sổ ĐV đang lưu tại VP</div>
                            <div class="text-2xl font-black text-rose-600 mt-1">${this.moves.filter(m => m.book_status === "Đã nộp sổ (Đang lưu VP)").length}</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
    },

    // =========================================================================
    // 4. MODALS: THÊM/SỬA LẺ • RA QĐ TRƯỞNG THÀNH ĐOÀN HÀNG LOẠT • NHẬP FILE
    // =========================================================================
    ensureModals() {
        if (document.getElementById("tc-modal-move")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <!-- Modal Thêm / Sửa Chuyển SH hoặc Trưởng thành Đoàn -->
        <div id="tc-modal-move" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#0F766E] to-[#123E30] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="tc-mm-title" class="font-extrabold text-sm uppercase">Thêm hồ sơ Chuyển SH / Trưởng thành Đoàn</h3>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-move')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="ToChucStage3.handleSaveMove(event)" class="p-5 space-y-3">
                    <input type="hidden" id="tc-mm-id">
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Loại nghiệp vụ *</label>
                            <select id="tc-mm-type" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-slate-50">
                                <option value="chuyen-den">Chuyển sinh hoạt ĐẾN</option>
                                <option value="chuyen-di">Chuyển sinh hoạt ĐI</option>
                                <option value="truong-thanh">Trưởng thành Đoàn</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tên đợt / Khóa học</label>
                            <input id="tc-mm-batch" type="text" placeholder="VD: Đợt nhập học D58 / Đợt TTĐ 2026" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>

                    <div class="grid grid-cols-12 gap-3">
                        <div class="col-span-8">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Họ và tên đoàn viên *</label>
                            <input id="tc-mm-name" type="text" required placeholder="Nguyễn Văn A" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                        </div>
                        <div class="col-span-4">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Năm sinh</label>
                            <input id="tc-mm-birth" type="number" min="1980" max="2015" placeholder="2005" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Chi đoàn / LCĐ tại Học viện *</label>
                            <input id="tc-mm-unit" type="text" required placeholder="VD: Chi đoàn B1D55" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Đơn vị ngoài (Chuyển từ / đến)</label>
                            <input id="tc-mm-ext" type="text" placeholder="VD: Đoàn xã... / Công an tỉnh..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tình trạng Sổ đoàn viên</label>
                            <select id="tc-mm-book" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                                ${this.BOOK_STATUSES.map(st => `<option value="${st}">${st}</option>`).join("")}
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày thực hiện</label>
                            <input id="tc-mm-date" type="date" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Số QĐ / Giấy giới thiệu (nếu có)</label>
                            <input id="tc-mm-decno" type="text" placeholder="VD: 20-QĐ/ĐTN" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#005BAA]">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ghi chú</label>
                            <input id="tc-mm-note" type="text" placeholder="Số thẻ ĐV, lý do..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>

                    <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-move')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] text-white text-xs font-extrabold shadow">Lưu hồ sơ</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal Ban hành Quyết định Trưởng thành Đoàn hàng loạt -->
        <div id="tc-modal-grad-batch" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-graduation-cap text-amber-300 mr-1.5"></i>Ban hành QĐ Trưởng thành Đoàn (-QĐ/ĐTN)</h3>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-grad-batch')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ToChucStage3.handleIssueGradBatch(event)" class="p-5 space-y-3.5">
                    <div id="tc-mgb-info" class="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-slate-800"></div>
                    <div id="tc-mgb-seed" class="text-[11px]"></div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Số hiệu Quyết định *</label>
                            <input id="tc-mgb-symbol" type="text" required placeholder="VD: 25-QĐ/ĐTN" class="w-full border-2 border-blue-300 rounded-xl px-3 py-2 text-sm font-mono font-black text-[#005BAA]">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày ban hành *</label>
                            <input id="tc-mgb-date" type="date" required onchange="ToChucStage3.refreshGradSymbol()" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tên đợt Trưởng thành *</label>
                            <input id="tc-mgb-batch" type="text" required placeholder="VD: Đợt 26/3/2026" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Người ký</label>
                            <input id="tc-mgb-signer" type="text" value="Bí thư Đoàn Học viện" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>

                    <label class="flex items-center gap-2 text-xs text-slate-700 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 cursor-pointer">
                        <input id="tc-mgb-word" type="checkbox" checked class="w-4 h-4 accent-emerald-600">
                        <span class="font-bold">Tự động xuất dự thảo QĐ Trưởng thành Đoàn + Danh sách kèm theo (.doc)</span>
                    </label>

                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-grad-batch')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow">Chốt QĐ & Cấp số</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal Nhập hàng loạt từ File (Excel / Word / CSV / Dán) -->
        <div id="tc-modal-move-import" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#0F766E] to-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between shrink-0">
                    <div>
                        <h3 class="font-extrabold text-sm uppercase"><i class="fa-solid fa-file-import text-amber-300 mr-1.5"></i>Nhập hàng loạt danh sách Chuyển SH / Trưởng thành Đoàn</h3>
                        <p class="text-[11px] text-teal-100 mt-0.5">Hỗ trợ nhập cả khóa tân học viên, khóa tốt nghiệp hoặc danh sách hết tuổi Đoàn từ Excel, Word (.docx), CSV</p>
                    </div>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-move-import')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>

                <div class="p-4 sm:p-5 overflow-y-auto space-y-3.5 flex-1">
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                        <div class="sm:col-span-3">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Loại danh sách *</label>
                            <select id="tc-mi3-type" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold bg-white">
                                <option value="chuyen-den">Chuyển sinh hoạt ĐẾN</option>
                                <option value="chuyen-di">Chuyển sinh hoạt ĐI</option>
                                <option value="truong-thanh">Trưởng thành Đoàn</option>
                            </select>
                        </div>
                        <div class="sm:col-span-4">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tên đợt / Khóa (gom nhóm) *</label>
                            <input id="tc-mi3-batch" type="text" placeholder="VD: Khóa D58 nhập học 2026" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-semibold bg-white">
                        </div>
                        <div class="sm:col-span-5">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Chọn tệp Excel / Word / CSV *</label>
                            <div class="flex items-center gap-2">
                                <input id="tc-mi3-file" type="file" accept=".xlsx,.xls,.csv,.docx,.txt" onchange="ToChucStage3.handleImportFile(event)"
                                       class="flex-1 text-xs bg-white border border-slate-300 rounded-xl px-2 py-1.5 file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-teal-50 file:text-[#0F766E]">
                                <button type="button" onclick="ToChucStage3.downloadSampleMoveCSV()" class="px-2.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-[11px] font-bold whitespace-nowrap">
                                    <i class="fa-solid fa-download mr-1"></i>Mẫu
                                </button>
                            </div>
                        </div>
                    </div>

                    <div id="tc-mi3-summary" class="text-xs text-slate-500 italic">Chọn tệp danh sách đoàn viên để xem trước (cột chuẩn: Họ tên | Năm sinh | Chi đoàn | Đơn vị ngoài | Tình trạng sổ | Ghi chú).</div>
                    <div id="tc-mi3-wrap" class="hidden overflow-x-auto border border-slate-200 rounded-xl max-h-72">
                        <table class="w-full text-left border-collapse">
                            <thead class="bg-slate-100 text-[10px] font-extrabold text-slate-600 uppercase sticky top-0">
                                <tr>
                                    <th class="py-2 px-2 w-8 text-center">#</th>
                                    <th class="py-2 px-2">Họ và tên *</th>
                                    <th class="py-2 px-2 w-20">Năm sinh</th>
                                    <th class="py-2 px-2 w-36">Chi đoàn / LCĐ</th>
                                    <th class="py-2 px-2 w-40">Đơn vị chuyển từ/đến</th>
                                    <th class="py-2 px-2 w-36">Tình trạng sổ</th>
                                    <th class="py-2 px-2 w-10 text-center">Xóa</th>
                                </tr>
                            </thead>
                            <tbody id="tc-mi3-tbody"></tbody>
                        </table>
                    </div>
                </div>

                <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-move-import')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Đóng</button>
                    <button id="tc-mi3-save-btn" type="button" disabled onclick="ToChucStage3.handleCommitImport()" class="px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] disabled:opacity-40 text-white text-xs font-extrabold shadow">
                        <i class="fa-solid fa-cloud-arrow-up mr-1.5"></i>Lưu danh sách lên hệ thống
                    </button>
                </div>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    openMoveModal(defaultType = "chuyen-den", id = null) {
        this.ensureModals();
        const m = id ? this.moves.find(x => x.id === id) : null;
        document.getElementById("tc-mm-id").value = m ? m.id : "";
        document.getElementById("tc-mm-title").textContent = m ? `Sửa hồ sơ: ${m.full_name}` : "Thêm hồ sơ Chuyển SH / Trưởng thành Đoàn";
        document.getElementById("tc-mm-type").value = m?.move_type || defaultType;
        document.getElementById("tc-mm-batch").value = m?.batch_name || "";
        document.getElementById("tc-mm-name").value = m?.full_name || "";
        document.getElementById("tc-mm-birth").value = m?.birth_year || "";
        document.getElementById("tc-mm-unit").value = m?.unit_name || "";
        document.getElementById("tc-mm-ext").value = m?.external_unit || "";
        document.getElementById("tc-mm-book").value = m?.book_status || (defaultType === "truong-thanh" ? "Đã nộp sổ (Đang lưu VP)" : "Chưa nộp sổ");
        document.getElementById("tc-mm-date").value = m?.move_date || formatISO(new Date());
        document.getElementById("tc-mm-decno").value = m?.decision_no || "";
        document.getElementById("tc-mm-note").value = m?.note || "";
        document.getElementById("tc-modal-move").classList.remove("hidden");
    },

    async handleSaveMove(e) {
        e.preventDefault();
        const id = document.getElementById("tc-mm-id").value;
        const payload = {
            move_type: document.getElementById("tc-mm-type").value,
            batch_name: document.getElementById("tc-mm-batch").value.trim(),
            full_name: document.getElementById("tc-mm-name").value.trim(),
            birth_year: document.getElementById("tc-mm-birth").value ? parseInt(document.getElementById("tc-mm-birth").value, 10) : null,
            unit_name: document.getElementById("tc-mm-unit").value.trim(),
            external_unit: document.getElementById("tc-mm-ext").value.trim(),
            book_status: document.getElementById("tc-mm-book").value,
            move_date: document.getElementById("tc-mm-date").value || formatISO(new Date()),
            decision_no: document.getElementById("tc-mm-decno").value.trim(),
            note: document.getElementById("tc-mm-note").value.trim()
        };
        try {
            if (id) {
                await this.updateMove(id, payload, ModuleApp.currentUser);
                UI.toast("Đã cập nhật hồ sơ đoàn viên!", "success");
            } else {
                await this.createMove(payload, ModuleApp.currentUser);
                UI.toast("Đã thêm hồ sơ mới!", "success");
            }
            ToChucApp.closeModal("tc-modal-move");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi lưu hồ sơ: " + err.message, "error");
        }
    },

    // =========================================================================
    // 5. BAN HÀNH QUYẾT ĐỊNH TRƯỞNG THÀNH ĐOÀN HÀNG LOẠT & XUẤT WORD
    // =========================================================================
    async openGradBatchModal() {
        this.ensureModals();
        const list = this.moves.filter(m => this.selectedIds.has(m.id));
        if (!list.length) return;
        document.getElementById("tc-mgb-date").value = formatISO(new Date());
        document.getElementById("tc-mgb-batch").value = list[0]?.batch_name || `Đợt tháng ${new Date().getMonth() + 1}/${new Date().getFullYear()}`;
        document.getElementById("tc-mgb-signer").value = "Bí thư Đoàn Học viện";
        document.getElementById("tc-mgb-info").innerHTML = `
            <div class="font-black text-slate-800">Số lượng đoàn viên trong Quyết định: <span class="text-[#005BAA]">${list.length} đồng chí</span></div>
            <div class="text-[11px] text-slate-500 mt-1 line-clamp-2">${list.slice(0, 6).map(x => this.esc(x.full_name)).join(", ")}${list.length > 6 ? "..." : ""}</div>`;
        document.getElementById("tc-modal-grad-batch").classList.remove("hidden");
        await this.refreshGradSymbol();
    },

    async refreshGradSymbol() {
        const dateVal = document.getElementById("tc-mgb-date").value || formatISO(new Date());
        const yearNum = parseInt(dateVal.slice(0, 4), 10) || new Date().getFullYear();
        const box = document.getElementById("tc-mgb-seed");
        const symInput = document.getElementById("tc-mgb-symbol");
        box.innerHTML = `<span class="text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang kiểm tra mốc sổ giấy -QĐ/ĐTN...</span>`;

        try {
            const next = await ToChucService.getNextSymbol(yearNum, "QD");
            if (next.hasManualSeed) {
                symInput.value = next.doc_symbol;
                box.innerHTML = `<div class="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800"><i class="fa-solid fa-circle-check mr-1"></i>Đã có mốc sổ giấy năm ${yearNum} (số gần nhất: <strong>${String(next.maxSeq).padStart(2, "0")}-QĐ/ĐTN</strong>) → tự động điền số tiếp theo.</div>`;
            } else {
                symInput.value = "";
                box.innerHTML = `<div class="p-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Chưa có mốc sổ giấy <code>-QĐ/ĐTN</code> năm ${yearNum}. Hệ thống <strong>không tự bắt đầu từ 01</strong> — nhập số khớp sổ giấy hiện có.</div>`;
            }
        } catch (err) {
            box.innerHTML = `<span class="text-rose-600">Lỗi kiểm tra số: ${this.esc(err.message)}</span>`;
        }
    },

    async handleIssueGradBatch(e) {
        e.preventDefault();
        const list = this.moves.filter(m => this.selectedIds.has(m.id));
        if (!list.length) return;

        const symbol = document.getElementById("tc-mgb-symbol").value.trim();
        const issueDate = document.getElementById("tc-mgb-date").value;
        const yearNum = parseInt(issueDate.slice(0, 4), 10) || new Date().getFullYear();
        const batchTitle = document.getElementById("tc-mgb-batch").value.trim();
        const signer = document.getElementById("tc-mgb-signer").value.trim();
        const autoWord = document.getElementById("tc-mgb-word").checked;

        const m = symbol.match(/^(\d+)/);
        if (!m) {
            UI.toast("Số hiệu Quyết định phải bắt đầu bằng chữ số (VD: 25-QĐ/ĐTN).", "error");
            return;
        }
        const seqNo = parseInt(m[1], 10);

        try {
            const existing = (await ToChucService._request(`tc_decisions?select=id,doc_symbol&year_num=eq.${yearNum}&deleted_at=is.null`)) || [];
            if (existing.some(d => (d.doc_symbol || "").toUpperCase() === symbol.toUpperCase())) {
                throw new Error(`Số "${symbol}" đã tồn tại trong Sổ năm ${yearNum}!`);
            }

            const summary = `Quyết định công nhận trưởng thành Đoàn (${batchTitle}) cho ${list.length} đồng chí`;
            await ToChucService.createDecision({
                year_num: yearNum,
                seq_no: seqNo,
                doc_symbol: symbol,
                doc_group: "truong-thanh-doan",
                title: summary,
                related_unit: `${list.length} đoàn viên (${batchTitle})`,
                issue_date: issueDate,
                signer,
                note: `Ban hành hàng loạt từ phân khu Trưởng thành Đoàn.`
            }, ModuleApp.currentUser);

            await Promise.all(list.map(item => this.updateMove(item.id, {
                move_type: "truong-thanh",
                batch_name: batchTitle,
                decision_no: symbol,
                decision_date: issueDate,
                book_status: "Đã trao QĐ Trưởng thành"
            }, ModuleApp.currentUser)));

            DataService.addLog(ModuleApp.currentUser.fullName, `Ban hành QĐ Trưởng thành Đoàn ${symbol}`, summary);
            this.selectedIds.clear();
            ToChucApp.closeModal("tc-modal-grad-batch");
            UI.toast(`Đã chốt số ${symbol} cho ${list.length} đồng chí và ghi vào Sổ tập trung!`, "success");
            await ToChucApp.reloadAll();

            if (autoWord) {
                this.exportGraduationWord(list, { decisionNo: symbol, issueDate, batchTitle, signer });
            }
        } catch (err) {
            UI.toast(err.message, "error");
        }
    },

    exportGraduationWord(members, opts = {}) {
        const decNo = opts.decisionNo || "...-QĐ/ĐTN";
        const issueDate = opts.issueDate || formatISO(new Date());
        const dObj = new Date(issueDate + "T00:00:00");
        const day = isNaN(dObj) ? "..." : String(dObj.getDate()).padStart(2, "0");
        const month = isNaN(dObj) ? "..." : String(dObj.getMonth() + 1).padStart(2, "0");
        const year = isNaN(dObj) ? new Date().getFullYear() : dObj.getFullYear();
        const signerTitle = (opts.signer || "BÍ THƯ").toUpperCase();

        const rowsHtml = members.map((m, idx) => `
            <tr>
                <td style="border:1px solid #000; padding:4pt; text-align:center;">${idx + 1}</td>
                <td style="border:1px solid #000; padding:4pt;">${this.esc(m.full_name)}</td>
                <td style="border:1px solid #000; padding:4pt; text-align:center;">${m.birth_year || ""}</td>
                <td style="border:1px solid #000; padding:4pt;">${this.esc(m.unit_name || "")}</td>
                <td style="border:1px solid #000; padding:4pt;">${this.esc(m.note || "")}</td>
            </tr>`).join("");

        const htmlDoc = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="utf-8"><title>Quyết định Trưởng thành Đoàn ${this.esc(decNo)}</title>
        <style>
            @page { size: A4; margin: 2cm 2cm 2cm 3cm; }
            body { font-family: "Times New Roman", serif; font-size: 14pt; line-height: 1.4; color: #000; }
            p { margin: 4pt 0; text-align: justify; }
            .indent { text-indent: 28pt; }
        </style></head>
        <body>
            <table style="width:100%; border-collapse:collapse; margin-bottom:12pt;">
                <tr>
                    <td style="width:45%; text-align:center; vertical-align:top; font-size:13pt;">
                        <div>ĐOÀN TNCS HỒ CHÍ MINH</div>
                        <div><b>BCH ĐOÀN HỌC VIỆN ANND</b></div>
                        <div style="margin-top:4pt;">Số: ${this.esc(decNo)}</div>
                    </td>
                    <td style="width:55%; text-align:center; vertical-align:top; font-size:13pt;">
                        <div><b>ĐOÀN TNCS HỒ CHÍ MINH</b></div>
                        <div style="font-style:italic; margin-top:10pt;">Hà Nội, ngày ${day} tháng ${month} năm ${year}</div>
                    </td>
                </tr>
            </table>

            <div style="text-align:center; margin:12pt 0 10pt 0;">
                <div style="font-size:15pt; font-weight:bold;">QUYẾT ĐỊNH</div>
                <div style="font-size:14pt; font-weight:bold; margin-top:3pt;">Về việc công nhận trưởng thành Đoàn (${this.esc(opts.batchTitle || "")})</div>
                <div style="font-size:13pt; font-weight:bold; margin-top:8pt;">BAN CHẤP HÀNH ĐOÀN HỌC VIỆN AN NINH NHÂN DÂN</div>
            </div>

            <p class="indent"><i>Căn cứ Điều lệ Đoàn TNCS Hồ Chí Minh và Hướng dẫn thực hiện Điều lệ Đoàn TNCS Hồ Chí Minh về công tác tổ chức Lễ trưởng thành Đoàn;</i></p>
            <p class="indent"><i>Xét đề nghị của các Liên chi đoàn, Chi đoàn trực thuộc và Bộ phận Tổ chức cán bộ Đoàn Học viện,</i></p>

            <div style="text-align:center; font-weight:bold; margin:10pt 0;">QUYẾT ĐỊNH:</div>

            <p class="indent"><b>Điều 1.</b> Công nhận trưởng thành Đoàn cho <b>${members.length} đồng chí</b> đoàn viên (có danh sách chi tiết kèm theo).</p>
            <p class="indent"><b>Điều 2.</b> Các đồng chí có tên trong danh sách thôi tham gia sinh hoạt Đoàn kể từ ngày ký Quyết định này; tiếp tục phát huy tinh thần xung kích, gương mẫu trên cương vị công tác, học tập và rèn luyện tại đơn vị.</p>
            <p class="indent"><b>Điều 3.</b> Văn phòng Đoàn Học viện, Bộ phận Tổ chức cán bộ, Ban Chấp hành các Liên chi đoàn, Chi đoàn trực thuộc và các đồng chí có tên tại Điều 1 chịu trách nhiệm thi hành Quyết định này./.</p>

            <table style="width:100%; border-collapse:collapse; margin-top:16pt; margin-bottom:24pt;">
                <tr>
                    <td style="width:50%; vertical-align:top; font-size:12pt;">
                        <div><b><i>Nơi nhận:</i></b></div>
                        <div>- Như Điều 3 (để t/h);</div>
                        <div>- BTV Đoàn Học viện (để b/c);</div>
                        <div>- Lưu: VP Đoàn, TCCB.</div>
                    </td>
                    <td style="width:50%; text-align:center; vertical-align:top; font-size:13pt;">
                        <div><b>TM. BAN CHẤP HÀNH</b></div>
                        <div><b>${this.esc(signerTitle)}</b></div>
                        <div style="height:50pt;"></div>
                        <div><i>(Ký, ghi rõ họ tên và đóng dấu)</i></div>
                    </td>
                </tr>
            </table>

            <br clear="all" style="page-break-before:always" />
            <div style="text-align:center; margin-bottom:10pt;">
                <div style="font-size:14pt; font-weight:bold;">DANH SÁCH ĐOÀN VIÊN ĐƯỢC CÔNG NHẬN TRƯỞNG THÀNH ĐOÀN</div>
                <div style="font-size:12pt; font-style:italic;">(Kèm theo Quyết định số ${this.esc(decNo)} ngày ${day}/${month}/${year} của BCH Đoàn Học viện ANND)</div>
            </div>

            <table style="width:100%; border-collapse:collapse; font-size:13pt;">
                <thead>
                    <tr>
                        <th style="border:1px solid #000; padding:4pt; text-align:center; width:36pt;">STT</th>
                        <th style="border:1px solid #000; padding:4pt; text-align:left;">Họ và tên</th>
                        <th style="border:1px solid #000; padding:4pt; text-align:center; width:60pt;">Năm sinh</th>
                        <th style="border:1px solid #000; padding:4pt; text-align:left;">Chi đoàn / Đơn vị</th>
                        <th style="border:1px solid #000; padding:4pt; text-align:left;">Ghi chú</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            <p style="margin-top:8pt; font-style:italic; font-size:12pt;">Danh sách này gồm ${members.length} đồng chí./.</p>
        </body></html>`;

        const blob = new Blob(["\uFEFF" + htmlDoc], { type: "application/msword;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `Quyet_dinh_Truong_thanh_Doan_${decNo.replace(/[^\w-]+/g, "_")}.doc`;
        a.click();
        UI.toast("Đã xuất QĐ Trưởng thành Đoàn + Danh sách kèm theo (.doc)!", "success");
    },

    // =========================================================================
    // 6. NHẬP / XUẤT EXCEL HÀNG LOẠT CHO CHUYỂN SH & TRƯỞNG THÀNH ĐOÀN
    // =========================================================================
    openImportModal() {
        this.ensureModals();
        this.importPreview = [];
        document.getElementById("tc-mi3-file").value = "";
        document.getElementById("tc-mi3-batch").value = `Đợt tháng ${new Date().getMonth() + 1}/${new Date().getFullYear()}`;
        this.renderImportPreview();
        document.getElementById("tc-modal-move-import").classList.remove("hidden");
    },

    async handleImportFile(event) {
        const file = event.target.files?.[0];
        if (!file) return;
        const summary = document.getElementById("tc-mi3-summary");
        summary.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-[#0F766E] mr-1"></i>Đang đọc danh sách từ <strong>${this.esc(file.name)}</strong>...`;

        try {
            let matrix = [];
            const fname = (file.name || "").toLowerCase();
            if (fname.endsWith(".xlsx") || fname.endsWith(".xls") || fname.endsWith(".csv")) {
                const buf = await file.arrayBuffer();
                const wb = XLSX.read(buf, { type: "array" });
                matrix = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" });
            } else if (fname.endsWith(".docx")) {
                const buf = await file.arrayBuffer();
                const res = await mammoth.convertToHtml({ arrayBuffer: buf });
                const doc = new DOMParser().parseFromString(res.value, "text/html");
                doc.querySelectorAll("table tr").forEach(tr => {
                    const cells = [...tr.querySelectorAll("td, th")].map(td => td.textContent.trim());
                    if (cells.some(Boolean)) matrix.push(cells);
                });
            } else {
                const txt = await file.text();
                txt.split(/\r?\n/).forEach(l => {
                    if (l.trim()) matrix.push(l.split(/\t|\||;/));
                });
            }

            const out = [];
            const headerRe = /^(stt|tt|họ\s*và\s*tên|họ\s*tên|chi\s*đoàn)/i;
            matrix.forEach(cols => {
                const c = cols.map(x => String(x ?? "").replace(/\s+/g, " ").trim());
                if (!c.some(Boolean)) return;
                if (headerRe.test(c[0]) || (c[1] && headerRe.test(c[1]) && /^\d{0,3}$/.test(c[0]))) return;

                let idx = /^\d{1,4}$/.test(c[0]) && c.length >= 2 ? 1 : 0;
                const full_name = c[idx] || "";
                if (!full_name) return;

                let birth_year = null, unit_name = "", external_unit = "", book_status = "Chưa nộp sổ", note = "";
                const c1 = c[idx + 1] || "";
                if (/^(19|20)\d{2}$/.test(c1)) {
                    birth_year = parseInt(c1, 10);
                    unit_name = c[idx + 2] || "";
                    external_unit = c[idx + 3] || "";
                    book_status = c[idx + 4] || "Chưa nộp sổ";
                    note = c[idx + 5] || "";
                } else {
                    unit_name = c1;
                    external_unit = c[idx + 2] || "";
                    book_status = c[idx + 3] || "Chưa nộp sổ";
                    note = c[idx + 4] || "";
                }
                if (!this.BOOK_STATUSES.includes(book_status)) book_status = "Chưa nộp sổ";
                out.push({ full_name, birth_year, unit_name, external_unit, book_status, note });
            });

            this.importPreview = out;
            this.renderImportPreview(file.name);
        } catch (err) {
            summary.innerHTML = `<span class="text-rose-600 font-bold">Lỗi đọc tệp: ${this.esc(err.message)}</span>`;
            this.importPreview = [];
            document.getElementById("tc-mi3-wrap").classList.add("hidden");
            document.getElementById("tc-mi3-save-btn").disabled = true;
        }
    },

    renderImportPreview(sourceLabel = "") {
        const summary = document.getElementById("tc-mi3-summary");
        const wrap = document.getElementById("tc-mi3-wrap");
        const tbody = document.getElementById("tc-mi3-tbody");
        const btn = document.getElementById("tc-mi3-save-btn");

        if (!this.importPreview.length) {
            summary.innerHTML = sourceLabel
                ? `<span class="text-amber-700 font-bold">Không tìm thấy dòng đoàn viên hợp lệ trong "${this.esc(sourceLabel)}".</span>`
                : `Chọn tệp danh sách đoàn viên để xem trước (cột chuẩn: Họ tên | Năm sinh | Chi đoàn | Đơn vị ngoài | Tình trạng sổ | Ghi chú).`;
            wrap.classList.add("hidden");
            btn.disabled = true;
            return;
        }

        summary.innerHTML = `<div class="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-emerald-800"><i class="fa-solid fa-circle-check mr-1"></i>Đã đọc <strong>${this.importPreview.length}</strong> đoàn viên từ <strong>${this.esc(sourceLabel)}</strong>.</div>`;
        tbody.innerHTML = this.importPreview.map((r, i) => `
            <tr class="border-b border-slate-100">
                <td class="py-1.5 px-2 text-center text-[11px] text-slate-400">${i + 1}</td>
                <td class="py-1.5 px-2"><input value="${this.esc(r.full_name)}" onchange="ToChucStage3.importPreview[${i}].full_name = this.value.trim()" class="w-full border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold"></td>
                <td class="py-1.5 px-2"><input type="number" value="${r.birth_year || ""}" onchange="ToChucStage3.importPreview[${i}].birth_year = parseInt(this.value,10)||null" class="w-full border border-slate-200 rounded-lg px-1.5 py-1 text-xs text-center"></td>
                <td class="py-1.5 px-2"><input value="${this.esc(r.unit_name)}" onchange="ToChucStage3.importPreview[${i}].unit_name = this.value.trim()" class="w-full border border-slate-200 rounded-lg px-2 py-1 text-xs"></td>
                <td class="py-1.5 px-2"><input value="${this.esc(r.external_unit)}" onchange="ToChucStage3.importPreview[${i}].external_unit = this.value.trim()" class="w-full border border-slate-200 rounded-lg px-2 py-1 text-xs"></td>
                <td class="py-1.5 px-2 text-[11px]">${this.esc(r.book_status)}</td>
                <td class="py-1.5 px-2 text-center"><button type="button" onclick="ToChucStage3.importPreview.splice(${i},1); ToChucStage3.renderImportPreview('Danh sách đã lọc')" class="text-rose-500 p-1"><i class="fa-solid fa-xmark"></i></button></td>
            </tr>`).join("");

        wrap.classList.remove("hidden");
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-cloud-arrow-up mr-1.5"></i>Lưu ${this.importPreview.length} đoàn viên lên hệ thống`;
    },

    async handleCommitImport() {
        const valid = this.importPreview.filter(r => r.full_name);
        if (!valid.length) return;
        const move_type = document.getElementById("tc-mi3-type").value;
        const batch_name = document.getElementById("tc-mi3-batch").value.trim();
        const actor = ModuleApp.currentUser?.fullName || "Cán bộ Tổ chức";
        const today = formatISO(new Date());

        const btn = document.getElementById("tc-mi3-save-btn");
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Đang lưu...`;

        try {
            const rows = valid.map(r => ({
                move_type,
                batch_name,
                full_name: r.full_name,
                birth_year: r.birth_year || null,
                unit_name: r.unit_name || "",
                external_unit: r.external_unit || "",
                move_date: today,
                book_status: r.book_status || "Chưa nộp sổ",
                note: r.note || "",
                created_by: actor,
                updated_by: actor
            }));
            await ToChucService._request("tc_member_moves", {
                method: "POST",
                headers: { "Prefer": "return=minimal" },
                body: JSON.stringify(rows)
            });
            DataService.addLog(actor, "Nhập DS Chuyển SH / Trưởng thành Đoàn", `${rows.length} đoàn viên (${batch_name})`);
            ToChucApp.closeModal("tc-modal-move-import");
            UI.toast(`Đã nhập thành công ${rows.length} đoàn viên vào đợt "${batch_name}"!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi lưu danh sách: " + err.message, "error");
            btn.disabled = false;
        }
    },

    downloadSampleMoveCSV() {
        const rows = [
            ["STT", "Họ và tên", "Năm sinh", "Chi đoàn / LCĐ", "Đơn vị chuyển từ/đến", "Tình trạng sổ", "Ghi chú"],
            ["1", "Nguyễn Minh Quân", "2006", "Chi đoàn B1D58", "Đoàn trường THPT Chu Văn An", "Đã nộp sổ (Đang lưu VP)", "Tân học viên"],
            ["2", "Trần Thu Trang", "1996", "Chi đoàn Cán bộ Phòng QLHV", "", "Đã nộp sổ (Đang lưu VP)", "Đề nghị Trưởng thành Đoàn"]
        ];
        const csv = "\uFEFF" + rows.map(r => r.map(v => `"${v}"`).join(",")).join("\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
        a.download = `Mau_ChuyenSH_TruongThanhDoan_${new Date().getFullYear()}.csv`;
        a.click();
    },

    exportMovesCSV() {
        const header = ["Loại", "Đợt / Khóa", "Họ và tên", "Năm sinh", "Chi đoàn", "Đơn vị ngoài", "Ngày", "Tình trạng sổ", "Số QĐ / Giấy GT", "Ghi chú"];
        const lines = [header.join(",")];
        this.moves.forEach(m => {
            const row = [
                this.MOVE_TYPES[m.move_type]?.label || m.move_type,
                m.batch_name || "", m.full_name, m.birth_year || "", m.unit_name || "",
                m.external_unit || "", m.move_date || "", m.book_status || "", m.decision_no || "", m.note || ""
            ].map(v => `"${String(v).replace(/"/g, '""')}"`);
            lines.push(row.join(","));
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" }));
        a.download = `Danh_Sach_Bien_Dong_Doan_Vien_${new Date().getFullYear()}.csv`;
        a.click();
        UI.toast("Đã xuất danh sách ra tệp Excel (.csv)!", "success");
    },

    exportSummaryReportCSV() {
        const curYear = new Date().getFullYear();
        const orgs = (typeof ToChucStage2 !== "undefined" ? ToChucStage2.units : []) || [];
        const activeOrgs = orgs.filter(u => u.status === "Đang hoạt động");
        const rows = [
            ["CHỈ TIÊU THỐNG KÊ CÔNG TÁC TỔ CHỨC CÁN BỘ", `NĂM ${curYear}`],
            ["Tổng số tổ chức Đoàn & CLB đang hoạt động", activeOrgs.length],
            ["Tổng quân số Đoàn viên / Thành viên", activeOrgs.reduce((s, u) => s + (parseInt(u.member_count, 10) || 0), 0)],
            ["Hồ sơ Kết nạp Đảng đang theo dõi", ToChucApp.records.filter(r => r.record_type === "ket-nap").length],
            ["Hồ sơ Chuyển Đảng chính thức đang theo dõi", ToChucApp.records.filter(r => r.record_type === "chuyen-chinh-thuc").length],
            ["Số Nghị quyết Đảng (-NQ/ĐTN) đã cấp trong năm", ToChucApp.decisions.filter(d => String(d.year_num) === String(curYear) && /-NQ\/ĐTN/i.test(d.doc_symbol)).length],
            ["Số Nhận xét chuyển chính thức (-NX/ĐTN) đã cấp trong năm", ToChucApp.decisions.filter(d => String(d.year_num) === String(curYear) && /-NX\/ĐTN/i.test(d.doc_symbol)).length],
            ["Số Quyết định (-QĐ/ĐTN) đã cấp trong năm", ToChucApp.decisions.filter(d => String(d.year_num) === String(curYear) && /-QĐ\/ĐTN/i.test(d.doc_symbol)).length],
            ["Đoàn viên tiếp nhận chuyển sinh hoạt ĐẾN", this.moves.filter(m => m.move_type === "chuyen-den").length],
            ["Đoàn viên giới thiệu chuyển sinh hoạt ĐI", this.moves.filter(m => m.move_type === "chuyen-di").length],
            ["Đoàn viên Trưởng thành Đoàn", this.moves.filter(m => m.move_type === "truong-thanh").length]
        ];
        const csv = "\uFEFF" + rows.map(r => r.map(v => `"${v}"`).join(",")).join("\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
        a.download = `Bao_Cao_Thong_Ke_To_Chuc_${curYear}.csv`;
        a.click();
        UI.toast("Đã xuất Báo cáo Thống kê tổng hợp (.csv)!", "success");
    },

    async handleSoftDeleteMove(id) {
        const m = this.moves.find(x => x.id === id);
        if (!m || !confirm(`Chuyển hồ sơ của "${m.full_name}" vào Thùng rác?`)) return;
        try {
            await this.softDeleteMove(id, ModuleApp.currentUser);
            this.selectedIds.delete(id);
            UI.toast("Đã chuyển hồ sơ vào Thùng rác.", "info");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi xóa: " + err.message, "error");
        }
    },

    // =========================================================================
    // 7. MÓC NỐI VÀO ToChucApp (ZERO-DOWNTIME)
    // =========================================================================
    install() {
        if (this._installed || typeof ToChucApp === "undefined" || typeof ToChucService === "undefined") return;
        this._installed = true;

        // 1. Gắn thêm Tab 4 (Chuyển SH & Trưởng thành) và Tab 5 (Thống kê)
        const origRenderShell = ToChucApp.renderShell;
        ToChucApp.renderShell = function (host) {
            origRenderShell.call(this, host);
            const anchor = document.getElementById("tc-tab-orgs") || document.getElementById("tc-tab-decisions");
            if (anchor && !document.getElementById("tc-tab-moves")) {
                const btn4 = document.createElement("button");
                btn4.id = "tc-tab-moves";
                btn4.onclick = () => ToChucApp.switchTab("moves");
                btn4.innerHTML = `<i class="fa-solid fa-arrows-left-right text-amber-600"></i>4. Chuyển SH & Trưởng thành <span id="tc-badge-moves" class="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-700">0</span>`;

                const btn5 = document.createElement("button");
                btn5.id = "tc-tab-stats";
                btn5.onclick = () => ToChucApp.switchTab("stats");
                btn5.innerHTML = `<i class="fa-solid fa-chart-column text-indigo-600"></i>5. Thống kê`;

                anchor.insertAdjacentElement("afterend", btn4);
                btn4.insertAdjacentElement("afterend", btn5);
                this._updateTabStyles();
            }
        };

        // 2. Highlight đủ 6 tab
        ToChucApp._updateTabStyles = function () {
            ["party", "decisions", "orgs", "moves", "stats", "trash"].forEach(t => {
                const btn = document.getElementById(`tc-tab-${t}`);
                if (!btn) return;
                const ml = t === "trash" ? "ml-auto" : "";
                btn.className = t === this.activeTab
                    ? `px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition bg-[#0F766E] text-white shadow ${ml}`
                    : `px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition text-slate-600 hover:bg-slate-200/70 ${ml}`;
            });
        };

        // 3. Tải song song bảng tc_member_moves
        const origReload = ToChucApp.reloadAll;
        ToChucApp.reloadAll = async function () {
            try {
                const allMoves = await ToChucStage3.fetchMoves(true);
                ToChucStage3.moves = allMoves.filter(m => !m.deleted_at);
                ToChucStage3.deletedMoves = allMoves.filter(m => !!m.deleted_at);
            } catch (err) {
                console.warn("Chưa tải được tc_member_moves:", err.message);
                ToChucStage3.moves = [];
                ToChucStage3.deletedMoves = [];
            }
            await origReload.call(this);
        };

        // 4. Cập nhật badge
        const origBadges = ToChucApp.renderTabBadges;
        ToChucApp.renderTabBadges = function () {
            origBadges.call(this);
            const b4 = document.getElementById("tc-badge-moves");
            if (b4) b4.textContent = ToChucStage3.moves.length;
            const bTrash = document.getElementById("tc-badge-trash");
            if (bTrash) {
                const orgDel = (typeof ToChucStage2 !== "undefined" ? ToChucStage2.deletedUnits.length : 0);
                bTrash.textContent = this.deletedRecords.length + this.deletedDecisions.length + orgDel + ToChucStage3.deletedMoves.length;
            }
        };

        // 5. Render nội dung Tab 4, Tab 5 và nối Thùng rác
        const origRenderActive = ToChucApp.renderActiveContent;
        ToChucApp.renderActiveContent = function () {
            if (!this.loading && this.activeTab === "moves") {
                const body = document.getElementById("tc-tab-body");
                if (body) ToChucStage3.renderMovesTab(body);
                return;
            }
            if (!this.loading && this.activeTab === "stats") {
                const body = document.getElementById("tc-tab-body");
                if (body) ToChucStage3.renderStatsTab(body);
                return;
            }
            origRenderActive.call(this);

            if (!this.loading && this.activeTab === "trash" && ToChucStage3.deletedMoves.length > 0) {
                const body = document.getElementById("tc-tab-body");
                if (!body) return;
                const isLead = this.canLeadAction();
                const orgDel = (typeof ToChucStage2 !== "undefined" ? ToChucStage2.deletedUnits.length : 0);
                if (this.deletedRecords.length === 0 && this.deletedDecisions.length === 0 && orgDel === 0) body.innerHTML = "";
                const block = document.createElement("div");
                block.className = "mt-4";
                block.innerHTML = `
                    <h4 class="text-xs font-extrabold text-slate-700 uppercase mb-2">Hồ sơ Chuyển SH / Trưởng thành Đoàn đã xóa (${ToChucStage3.deletedMoves.length})</h4>
                    <div class="space-y-2">
                        ${ToChucStage3.deletedMoves.map(m => `
                            <div class="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                                <div>
                                    <div class="text-xs font-extrabold text-slate-800">${ToChucStage3.esc(m.full_name)} <span class="text-slate-400 font-normal">(${ToChucStage3.esc(m.unit_name || "—")})</span></div>
                                    <div class="text-[10px] text-slate-500">Xóa bởi: ${ToChucStage3.esc(m.deleted_by || "—")}</div>
                                </div>
                                ${isLead ? `<div class="flex items-center gap-1.5">
                                    <button onclick="ToChucApp.restoreItem('move', '${m.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Khôi phục</button>
                                    <button onclick="ToChucApp.hardDeleteItem('move', '${m.id}')" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">Xóa hẳn</button>
                                </div>` : ""}
                            </div>`).join("")}
                    </div>`;
                body.appendChild(block);
            }
        };

        // 6. Nối khôi phục / xóa vĩnh viễn cho loại 'move'
        const origRestore = ToChucApp.restoreItem;
        ToChucApp.restoreItem = async function (kind, id) {
            if (kind === "move") {
                try {
                    await ToChucStage3.restoreMove(id);
                    UI.toast("Đã khôi phục hồ sơ đoàn viên!", "success");
                    await this.reloadAll();
                } catch (err) { UI.toast("Lỗi khôi phục: " + err.message, "error"); }
                return;
            }
            return origRestore.call(this, kind, id);
        };

        const origHardDelete = ToChucApp.hardDeleteItem;
        ToChucApp.hardDeleteItem = async function (kind, id) {
            if (kind === "move") {
                if (!confirm("Xóa VĨNH VIỄN hồ sơ đoàn viên này?")) return;
                try {
                    await ToChucStage3.hardDeleteMove(id);
                    UI.toast("Đã xóa vĩnh viễn.", "info");
                    await this.reloadAll();
                } catch (err) { UI.toast("Lỗi xóa: " + err.message, "error"); }
                return;
            }
            return origHardDelete.call(this, kind, id);
        };
    }
};

ToChucStage3.install();