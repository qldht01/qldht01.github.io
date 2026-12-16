/* ==========================================================================
   BỘ PHẬN TỔ CHỨC CÁN BỘ - CHẶNG 2: TỔ CHỨC ĐOÀN, CLB & XUẤT QUYẾT ĐỊNH WORD
   File: assets/js/to-chuc-stage2.js
   ========================================================================== */

const ToChucStage2 = {
    ORG_TYPES: {
        "lien-chi-doan": { label: "Liên chi đoàn", badge: "bg-blue-50 text-[#005BAA] border-blue-200", icon: "fa-sitemap", boardTitle: "Ban Chấp hành Liên chi đoàn", headRole: "Bí thư" },
        "chi-doan-hv":   { label: "Chi đoàn Học viên", badge: "bg-teal-50 text-[#0F766E] border-teal-200", icon: "fa-user-shield", boardTitle: "Ban Chấp hành Chi đoàn", headRole: "Bí thư" },
        "chi-doan-cb":   { label: "Chi đoàn Cán bộ", badge: "bg-indigo-50 text-indigo-700 border-indigo-200", icon: "fa-id-card-clip", boardTitle: "Ban Chấp hành Chi đoàn", headRole: "Bí thư" },
        "clb":           { label: "CLB trực thuộc", badge: "bg-amber-50 text-amber-800 border-amber-200", icon: "fa-icons", boardTitle: "Ban Chủ nhiệm Câu lạc bộ", headRole: "Chủ nhiệm" }
    },

    ACTION_LABELS: {
        "thanh-lap": "Thành lập mới",
        "kien-toan": "Kiện toàn nhân sự",
        "giai-the":  "Giải thể / Kết thúc hoạt động"
    },

    units: [],
    deletedUnits: [],
    filterType: "all",   // 'all' | 'lien-chi-doan' | 'chi-doan-hv' | 'chi-doan-cb' | 'clb' | 'expiring'
    searchQuery: "",
    _editingBoard: [],
    _installed: false,

    esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    // =========================================================================
    // 1. DỊCH VỤ SUPABASE CHO tc_org_units & tc_org_history
    // =========================================================================
    async fetchOrgUnits(includeDeleted = true) {
        const filter = includeDeleted ? "" : "&deleted_at=is.null";
        return (await ToChucService._request(`tc_org_units?select=*${filter}&order=org_type.asc,name.asc`)) || [];
    },

    async createOrgUnit(payload, currentUser) {
        const body = {
            org_type: payload.org_type || "chi-doan-hv",
            name: (payload.name || "").trim(),
            parent_name: (payload.parent_name || "").trim(),
            status: payload.status || "Đang hoạt động",
            member_count: parseInt(payload.member_count, 10) || 0,
            term_label: (payload.term_label || "").trim(),
            term_end_date: payload.term_end_date || null,
            established_date: payload.established_date || null,
            decision_no: (payload.decision_no || "").trim(),
            board_members: Array.isArray(payload.board_members) ? payload.board_members : [],
            note: (payload.note || "").trim(),
            created_by: currentUser?.fullName || "Cán bộ Tổ chức",
            updated_by: currentUser?.fullName || "Cán bộ Tổ chức"
        };
        const rows = await ToChucService._request("tc_org_units", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async updateOrgUnit(id, payload, currentUser) {
        const body = {
            ...payload,
            updated_by: currentUser?.fullName || "Cán bộ Tổ chức",
            updated_at: new Date().toISOString()
        };
        const rows = await ToChucService._request(`tc_org_units?id=eq.${id}`, {
            method: "PATCH",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async softDeleteOrgUnit(id, currentUser) {
        return await ToChucService._request(`tc_org_units?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({
                deleted_at: new Date().toISOString(),
                deleted_by: currentUser?.fullName || "Cán bộ Tổ chức"
            })
        });
    },

    async restoreOrgUnit(id) {
        return await ToChucService._request(`tc_org_units?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({ deleted_at: null, deleted_by: null })
        });
    },

    async hardDeleteOrgUnit(id) {
        return await ToChucService._request(`tc_org_units?id=eq.${id}`, { method: "DELETE" });
    },

    async fetchOrgHistory(orgId) {
        return (await ToChucService._request(`tc_org_history?select=*&org_id=eq.${orgId}&order=decision_date.desc,created_at.desc`)) || [];
    },

    async createOrgHistory(payload, currentUser) {
        const body = {
            org_id: payload.org_id,
            action_type: payload.action_type || "kien-toan",
            decision_no: (payload.decision_no || "").trim(),
            decision_date: payload.decision_date || formatISO(new Date()),
            signer: (payload.signer || "").trim(),
            summary: (payload.summary || "").trim(),
            board_snapshot: Array.isArray(payload.board_snapshot) ? payload.board_snapshot : [],
            created_by: currentUser?.fullName || "Cán bộ Tổ chức"
        };
        const rows = await ToChucService._request("tc_org_history", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    // =========================================================================
    // 2. CẢNH BÁO NHIỆM KỲ & NHÂN SỰ CHỦ CHỐT
    // =========================================================================
    getTermAlert(unit) {
        if (unit.status === "Đã giải thể") return null;
        if (!unit.term_end_date) return null;
        const end = new Date(unit.term_end_date + "T00:00:00");
        if (isNaN(end.getTime())) return null;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const daysLeft = Math.ceil((end - today) / (1000 * 60 * 60 * 24));
        if (daysLeft < 0) return { level: "overdue", daysLeft, text: `Quá hạn nhiệm kỳ ${Math.abs(daysLeft)} ngày` };
        if (daysLeft <= 60) return { level: "soon", daysLeft, text: `Còn ${daysLeft} ngày hết nhiệm kỳ` };
        return { level: "normal", daysLeft, text: `Hết nhiệm kỳ: ${UI.formatDateVN(unit.term_end_date)}` };
    },

    hasMissingHead(unit) {
        if (unit.status === "Đã giải thể") return false;
        const members = Array.isArray(unit.board_members) ? unit.board_members : [];
        if (members.length === 0) return true;
        const headKeyword = unit.org_type === "clb" ? "chủ nhiệm" : "bí thư";
        return !members.some(m => (m.role || "").toLowerCase().includes(headKeyword) && (m.fullName || "").trim());
    },

    // =========================================================================
    // 3. GIAO DIỆN TAB "3. TỔ CHỨC & CLB"
    // =========================================================================
    renderOrgTab(container) {
        const q = this.searchQuery.trim().toLowerCase();
        const filtered = this.units.filter(u => {
            if (this.filterType === "expiring") {
                const a = this.getTermAlert(u);
                if (!a || (a.level !== "soon" && a.level !== "overdue")) {
                    if (!this.hasMissingHead(u)) return false;
                }
            } else if (this.filterType !== "all" && u.org_type !== this.filterType) {
                return false;
            }
            if (q) {
                const boardText = (u.board_members || []).map(m => `${m.role} ${m.fullName}`).join(" ");
                const hay = `${u.name} ${u.parent_name} ${u.decision_no} ${u.term_label} ${boardText}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const totalMembers = this.units.filter(u => u.status === "Đang hoạt động").reduce((s, u) => s + (parseInt(u.member_count, 10) || 0), 0);
        const alertCount = this.units.filter(u => {
            const a = this.getTermAlert(u);
            return (a && (a.level === "soon" || a.level === "overdue")) || this.hasMissingHead(u);
        }).length;
        const isLead = ToChucApp.canLeadAction();

        const cardsHtml = filtered.length === 0
            ? `<div class="col-span-full py-12 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 text-xs text-slate-400">
                <i class="fa-solid fa-sitemap text-2xl text-slate-300 mb-2 block"></i>
                Chưa có Liên chi đoàn, Chi đoàn hoặc CLB nào khớp bộ lọc. Bấm <strong>+ Thêm tổ chức / CLB</strong> để khởi tạo.
               </div>`
            : filtered.map(u => {
                const meta = this.ORG_TYPES[u.org_type] || this.ORG_TYPES["chi-doan-hv"];
                const alert = this.getTermAlert(u);
                const missingHead = this.hasMissingHead(u);
                const board = Array.isArray(u.board_members) ? u.board_members : [];
                const isDissolved = u.status === "Đã giải thể";

                const statusBadge = u.status === "Đang hoạt động"
                    ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">Đang hoạt động</span>`
                    : u.status === "Đã giải thể"
                        ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600">Đã giải thể</span>`
                        : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">${this.esc(u.status)}</span>`;

                return `
                <div class="rounded-2xl border ${isDissolved ? "border-slate-200 bg-slate-50/70 opacity-80" : "border-slate-200 bg-white hover:border-[#0F766E]/40 hover:shadow-md"} p-4 flex flex-col justify-between transition">
                    <div class="space-y-2.5">
                        <div class="flex items-start justify-between gap-2">
                            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${meta.badge}">
                                <i class="fa-solid ${meta.icon}"></i>${meta.label}
                            </span>
                            ${statusBadge}
                        </div>

                        <div>
                            <h4 class="font-black text-sm text-slate-800 leading-snug">${this.esc(u.name)}</h4>
                            ${u.parent_name ? `<div class="text-[11px] text-slate-500 mt-0.5"><i class="fa-solid fa-turn-up rotate-90 text-slate-400 mr-1"></i>Trực thuộc: ${this.esc(u.parent_name)}</div>` : ""}
                        </div>

                        <div class="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                            <span class="bg-slate-100 px-2 py-0.5 rounded-lg font-bold"><i class="fa-solid fa-users text-[#005BAA] mr-1"></i>${u.member_count || 0} ĐV/TV</span>
                            ${u.term_label ? `<span class="bg-slate-100 px-2 py-0.5 rounded-lg font-semibold">NK: ${this.esc(u.term_label)}</span>` : ""}
                            ${u.decision_no ? `<span class="font-mono font-bold text-[#005BAA] bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-200">${this.esc(u.decision_no)}</span>` : ""}
                        </div>

                        ${(alert && (alert.level === "overdue" || alert.level === "soon")) ? `
                            <div class="text-[11px] font-bold px-2.5 py-1.5 rounded-xl ${alert.level === "overdue" ? "bg-rose-50 text-rose-700 border border-rose-200" : "bg-amber-50 text-amber-800 border border-amber-200"}">
                                <i class="fa-solid fa-clock-rotate-left mr-1"></i>${alert.text} — Cần tham mưu kiện toàn
                            </div>` : ""}

                        ${missingHead ? `
                            <div class="text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200">
                                <i class="fa-solid fa-user-xmark mr-1"></i>Chưa cập nhật ${meta.headRole} / Nhân sự chủ chốt
                            </div>` : ""}

                        <!-- Danh sách BCH / Ban Chủ nhiệm -->
                        <div class="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                            <div class="text-[10px] font-extrabold text-slate-500 uppercase mb-1.5">${meta.boardTitle} (${board.length})</div>
                            ${board.length === 0
                                ? `<div class="text-[11px] text-slate-400 italic">Chưa nhập danh sách nhân sự.</div>`
                                : `<ul class="space-y-1 text-[11px]">
                                    ${board.slice(0, 4).map(m => `
                                        <li class="flex items-center justify-between gap-2">
                                            <span class="truncate"><strong class="text-slate-700">${this.esc(m.role)}:</strong> ${this.esc(m.fullName)}</span>
                                            ${m.phone ? `<span class="text-[10px] text-slate-400 shrink-0">${this.esc(m.phone)}</span>` : ""}
                                        </li>`).join("")}
                                    ${board.length > 4 ? `<li class="text-[10px] text-[#005BAA] font-bold">+ ${board.length - 4} đồng chí khác...</li>` : ""}
                                   </ul>`}
                        </div>
                    </div>

                    <!-- Thanh nút tác nghiệp -->
                    <div class="pt-3 mt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5">
                        <div class="flex flex-wrap items-center gap-1">
                            ${isLead ? `<button onclick="ToChucStage2.openDecisionModal('${u.id}', 'kien-toan')" class="px-2.5 py-1 rounded-lg bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-[11px] font-extrabold transition" title="Ban hành Quyết định Thành lập / Kiện toàn / Giải thể">
                                <i class="fa-solid fa-gavel mr-1"></i>Ra QĐ
                            </button>` : ""}
                            <button onclick="ToChucStage2.exportDecisionWord('${u.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold transition" title="Xuất dự thảo Quyết định chuẩn thể thức ra file Word (.doc)">
                                <i class="fa-solid fa-file-word mr-1"></i>Xuất Word
                            </button>
                            <button onclick="ToChucStage2.openHistoryModal('${u.id}')" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition" title="Xem lịch sử các lần kiện toàn">
                                <i class="fa-solid fa-clock-rotate-left"></i>
                            </button>
                        </div>
                        <div class="flex items-center gap-1">
                            <button onclick="ToChucStage2.pushToSchedule('${u.id}')" title="Đưa lịch Đại hội / Kiện toàn lên Lịch tuần chung" class="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"><i class="fa-solid fa-calendar-plus"></i></button>
                            <button onclick="ToChucStage2.openOrgModal('${u.id}')" title="Sửa thông tin & BCH" class="p-1.5 rounded-lg text-[#005BAA] hover:bg-blue-50"><i class="fa-solid fa-pen-to-square"></i></button>
                            <button onclick="ToChucStage2.handleSoftDeleteOrg('${u.id}')" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                        </div>
                    </div>
                </div>`;
            }).join("");

        container.innerHTML = `
        <div class="space-y-4">
            <!-- Thanh tổng hợp nhanh -->
            <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs">
                <div class="flex flex-wrap items-center gap-3">
                    <span><strong class="text-[#0F766E]">${this.units.filter(u => u.status === "Đang hoạt động").length}</strong> tổ chức/CLB hoạt động</span>
                    <span class="text-slate-300">|</span>
                    <span>Tổng quân số: <strong class="text-[#005BAA]">${totalMembers.toLocaleString("vi-VN")}</strong> ĐV/TV</span>
                    <span class="text-slate-300">|</span>
                    <span class="${alertCount > 0 ? "text-rose-600 font-bold" : "text-emerald-700 font-semibold"}">
                        <i class="fa-solid ${alertCount > 0 ? "fa-bell" : "fa-circle-check"} mr-1"></i>${alertCount} đơn vị cần kiện toàn / thiếu nhân sự
                    </span>
                </div>
                <button onclick="ToChucStage2.openOrgModal()" class="px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] text-white text-xs font-extrabold shadow-sm">
                    <i class="fa-solid fa-plus mr-1"></i>Thêm tổ chức / CLB
                </button>
            </div>

            <!-- Bộ lọc khối & tìm kiếm -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div class="flex flex-wrap items-center gap-1.5">
                    ${[
                        { id: "all", label: "Tất cả" },
                        { id: "lien-chi-doan", label: "Liên chi đoàn" },
                        { id: "chi-doan-hv", label: "Chi đoàn Học viên" },
                        { id: "chi-doan-cb", label: "Chi đoàn Cán bộ" },
                        { id: "clb", label: "CLB trực thuộc" },
                        { id: "expiring", label: `Cần kiện toàn (${alertCount})` }
                    ].map(f => `
                        <button onclick="ToChucStage2.filterType = '${f.id}'; ToChucApp.renderActiveContent()"
                                class="px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${this.filterType === f.id ? "bg-[#0F766E] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">${f.label}</button>
                    `).join("")}
                </div>
                <div class="relative w-full sm:w-64">
                    <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-3 top-1/2 -translate-y-1/2"></i>
                    <input type="text" value="${this.esc(this.searchQuery)}" oninput="ToChucStage2.searchQuery = this.value; ToChucApp.renderActiveContent()" placeholder="Tìm tên đơn vị, Bí thư, số QĐ..." class="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#0F766E]/30">
                </div>
            </div>

            <!-- Lưới thẻ tổ chức -->
            <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">${cardsHtml}</div>
        </div>`;
    },

    // =========================================================================
    // 4. MODALS: THÊM/SỬA ĐƠN VỊ • BAN HÀNH QUYẾT ĐỊNH • LỊCH SỬ KIỆN TOÀN
    // =========================================================================
    ensureModals() {
        if (document.getElementById("tc-modal-org")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <!-- Modal Thêm / Sửa Tổ chức & BCH -->
        <div id="tc-modal-org" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto border border-slate-200">
                <div class="bg-gradient-to-r from-[#0F766E] to-[#123E30] px-5 py-3.5 text-white flex items-center justify-between sticky top-0 z-10">
                    <h3 id="tc-mo-title" class="font-extrabold text-sm uppercase">Thêm Tổ chức Đoàn / Câu lạc bộ</h3>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-org')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="ToChucStage2.handleSaveOrg(event)" class="p-5 space-y-4">
                    <input type="hidden" id="tc-mo-id">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Phân loại tổ chức *</label>
                            <select id="tc-mo-type" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-slate-50">
                                <option value="lien-chi-doan">Liên chi đoàn</option>
                                <option value="chi-doan-hv">Chi đoàn Học viên</option>
                                <option value="chi-doan-cb">Chi đoàn Cán bộ, Giảng viên</option>
                                <option value="clb">Câu lạc bộ trực thuộc</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Trạng thái hoạt động</label>
                            <select id="tc-mo-status" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                                <option value="Đang hoạt động">Đang hoạt động</option>
                                <option value="Tạm dừng">Tạm dừng</option>
                                <option value="Đã giải thể">Đã giải thể</option>
                            </select>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tên tổ chức / Câu lạc bộ *</label>
                            <input id="tc-mo-name" type="text" required placeholder="VD: Chi đoàn B1D55 / CLB Guitar C500" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Đơn vị cấp trên trực tiếp</label>
                            <input id="tc-mo-parent" type="text" placeholder="VD: Liên chi đoàn Khóa D55 / Đoàn Học viện" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Quân số (ĐV/TV)</label>
                            <input id="tc-mo-count" type="number" min="0" value="0" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Nhiệm kỳ</label>
                            <input id="tc-mo-term" type="text" placeholder="2025 - 2026" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày hết nhiệm kỳ</label>
                            <input id="tc-mo-term-end" type="date" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Số QĐ gần nhất</label>
                            <input id="tc-mo-decno" type="text" placeholder="VD: 12-QĐ/ĐTN" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-mono font-bold text-[#005BAA]">
                        </div>
                    </div>

                    <!-- Danh sách BCH / Ban Chủ nhiệm -->
                    <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
                        <div class="flex items-center justify-between">
                            <span class="text-xs font-extrabold text-slate-700"><i class="fa-solid fa-users-line text-[#0F766E] mr-1.5"></i>Danh sách BCH / Ban Chủ nhiệm hiện tại</span>
                            <button type="button" onclick="ToChucStage2.addBoardRow()" class="px-2.5 py-1 rounded-lg bg-[#005BAA] text-white text-[11px] font-bold">+ Thêm nhân sự</button>
                        </div>
                        <div id="tc-mo-board-list" class="space-y-2"></div>
                    </div>

                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ghi chú thêm</label>
                        <input id="tc-mo-note" type="text" placeholder="Đặc thù đơn vị, mốc ra trường của khóa..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                    </div>

                    <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-org')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] text-white text-xs font-extrabold shadow">Lưu thông tin</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal Ban hành Quyết định Thành lập / Kiện toàn / Giải thể -->
        <div id="tc-modal-org-dec" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-gavel text-amber-300 mr-1.5"></i>Ban hành Quyết định & Vào số -QĐ/ĐTN</h3>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-org-dec')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ToChucStage2.handleIssueOrgDecision(event)" class="p-5 space-y-3.5">
                    <input type="hidden" id="tc-mod-org-id">
                    <div id="tc-mod-unit-info" class="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-slate-800"></div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Loại Quyết định *</label>
                            <select id="tc-mod-action" onchange="ToChucStage2.syncOrgDecisionTitle()" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-slate-50">
                                <option value="kien-toan">Kiện toàn BCH / Ban Chủ nhiệm</option>
                                <option value="thanh-lap">Thành lập mới tổ chức / CLB</option>
                                <option value="giai-the">Giải thể / Kết thúc hoạt động</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày ban hành *</label>
                            <input id="tc-mod-date" type="date" required onchange="ToChucStage2.refreshOrgDecisionSymbol()" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>

                    <div id="tc-mod-seed-box" class="text-[11px]"></div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Số hiệu Quyết định *</label>
                            <input id="tc-mod-symbol" type="text" required placeholder="VD: 15-QĐ/ĐTN" class="w-full border-2 border-blue-300 rounded-xl px-3 py-2 text-sm font-mono font-black text-[#005BAA]">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Người ký</label>
                            <input id="tc-mod-signer" type="text" value="Bí thư Đoàn Học viện" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>

                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Trích yếu Quyết định *</label>
                        <input id="tc-mod-summary" type="text" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                    </div>

                    <label class="flex items-center gap-2 text-xs text-slate-700 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 cursor-pointer">
                        <input id="tc-mod-auto-word" type="checkbox" checked class="w-4 h-4 accent-emerald-600">
                        <span class="font-bold">Tự động tải xuống dự thảo Quyết định (.doc) ngay sau khi chốt số</span>
                    </label>

                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-org-dec')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow">Chốt số & Lưu lịch sử</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal Lịch sử kiện toàn -->
        <div id="tc-modal-org-hist" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-slate-800 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="tc-moh-title" class="font-extrabold text-sm">Lịch sử Thành lập & Kiện toàn</h3>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-org-hist')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div id="tc-moh-body" class="p-4 overflow-y-auto space-y-3 flex-1"></div>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    openOrgModal(orgId = null) {
        this.ensureModals();
        const u = orgId ? this.units.find(x => x.id === orgId) : null;
        document.getElementById("tc-mo-id").value = u ? u.id : "";
        document.getElementById("tc-mo-title").textContent = u ? `Cập nhật: ${u.name}` : "Thêm Tổ chức Đoàn / Câu lạc bộ";
        document.getElementById("tc-mo-type").value = u?.org_type || "chi-doan-hv";
        document.getElementById("tc-mo-status").value = u?.status || "Đang hoạt động";
        document.getElementById("tc-mo-name").value = u?.name || "";
        document.getElementById("tc-mo-parent").value = u?.parent_name || "";
        document.getElementById("tc-mo-count").value = u?.member_count ?? 0;
        document.getElementById("tc-mo-term").value = u?.term_label || "";
        document.getElementById("tc-mo-term-end").value = u?.term_end_date || "";
        document.getElementById("tc-mo-decno").value = u?.decision_no || "";
        document.getElementById("tc-mo-note").value = u?.note || "";

        this._editingBoard = Array.isArray(u?.board_members) && u.board_members.length
            ? u.board_members.map(m => ({ ...m }))
            : [{ role: "Bí thư", fullName: "", unitOrClass: "", phone: "" }];
        this.renderBoardRows();
        document.getElementById("tc-modal-org").classList.remove("hidden");
    },

    renderBoardRows() {
        const box = document.getElementById("tc-mo-board-list");
        if (!box) return;
        box.innerHTML = this._editingBoard.map((m, i) => `
            <div class="grid grid-cols-12 gap-1.5 items-center bg-white p-2 rounded-xl border border-slate-200">
                <input value="${this.esc(m.role)}" oninput="ToChucStage2._editingBoard[${i}].role = this.value" placeholder="Chức vụ (Bí thư...)" class="col-span-3 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold">
                <input value="${this.esc(m.fullName)}" oninput="ToChucStage2._editingBoard[${i}].fullName = this.value" placeholder="Họ và tên" class="col-span-4 border border-slate-200 rounded-lg px-2 py-1 text-xs">
                <input value="${this.esc(m.unitOrClass || "")}" oninput="ToChucStage2._editingBoard[${i}].unitOrClass = this.value" placeholder="Lớp / Đơn vị" class="col-span-2 border border-slate-200 rounded-lg px-2 py-1 text-xs">
                <input value="${this.esc(m.phone || "")}" oninput="ToChucStage2._editingBoard[${i}].phone = this.value" placeholder="SĐT" class="col-span-2 border border-slate-200 rounded-lg px-2 py-1 text-xs">
                <button type="button" onclick="ToChucStage2.removeBoardRow(${i})" class="col-span-1 text-center text-rose-500 hover:bg-rose-50 py-1 rounded"><i class="fa-solid fa-xmark"></i></button>
            </div>`).join("");
    },

    addBoardRow() {
        const isClb = document.getElementById("tc-mo-type")?.value === "clb";
        const defRole = this._editingBoard.length === 0 ? (isClb ? "Chủ nhiệm" : "Bí thư") : (isClb ? "Phó Chủ nhiệm" : "Phó Bí thư");
        this._editingBoard.push({ role: defRole, fullName: "", unitOrClass: "", phone: "" });
        this.renderBoardRows();
    },

    removeBoardRow(idx) {
        this._editingBoard.splice(idx, 1);
        this.renderBoardRows();
    },

    async handleSaveOrg(e) {
        e.preventDefault();
        const id = document.getElementById("tc-mo-id").value;
        const cleanBoard = this._editingBoard.filter(m => (m.fullName || "").trim() || (m.role || "").trim());
        const payload = {
            org_type: document.getElementById("tc-mo-type").value,
            status: document.getElementById("tc-mo-status").value,
            name: document.getElementById("tc-mo-name").value.trim(),
            parent_name: document.getElementById("tc-mo-parent").value.trim(),
            member_count: parseInt(document.getElementById("tc-mo-count").value, 10) || 0,
            term_label: document.getElementById("tc-mo-term").value.trim(),
            term_end_date: document.getElementById("tc-mo-term-end").value || null,
            decision_no: document.getElementById("tc-mo-decno").value.trim(),
            board_members: cleanBoard,
            note: document.getElementById("tc-mo-note").value.trim()
        };

        try {
            if (id) {
                await this.updateOrgUnit(id, payload, ModuleApp.currentUser);
                DataService.addLog(ModuleApp.currentUser.fullName, "Cập nhật tổ chức/CLB", payload.name);
                UI.toast("Đã cập nhật thông tin tổ chức & BCH!", "success");
            } else {
                await this.createOrgUnit(payload, ModuleApp.currentUser);
                DataService.addLog(ModuleApp.currentUser.fullName, "Thêm mới tổ chức/CLB", payload.name);
                UI.toast("Đã thêm tổ chức / CLB mới!", "success");
            }
            ToChucApp.closeModal("tc-modal-org");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi lưu tổ chức: " + err.message, "error");
        }
    },

    async openDecisionModal(orgId, defaultAction = "kien-toan") {
        this.ensureModals();
        const u = this.units.find(x => x.id === orgId);
        if (!u) return;
        document.getElementById("tc-mod-org-id").value = u.id;
        document.getElementById("tc-mod-action").value = defaultAction;
        document.getElementById("tc-mod-date").value = formatISO(new Date());
        document.getElementById("tc-mod-signer").value = "Bí thư Đoàn Học viện";
        document.getElementById("tc-mod-unit-info").innerHTML = `
            <div class="font-black text-slate-800">${this.esc(u.name)}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">Nhân sự BCH/BCN hiện tại: <strong>${(u.board_members || []).length}</strong> đồng chí • QĐ gần nhất: <strong>${this.esc(u.decision_no || "Chưa có")}</strong></div>`;
        this.syncOrgDecisionTitle();
        document.getElementById("tc-modal-org-dec").classList.remove("hidden");
        await this.refreshOrgDecisionSymbol();
    },

    syncOrgDecisionTitle() {
        const orgId = document.getElementById("tc-mod-org-id").value;
        const u = this.units.find(x => x.id === orgId);
        if (!u) return;
        const action = document.getElementById("tc-mod-action").value;
        const boardName = u.org_type === "clb" ? "Ban Chủ nhiệm" : "Ban Chấp hành";
        const map = {
            "thanh-lap": `Quyết định về việc thành lập ${u.name}`,
            "kien-toan": `Quyết định về việc kiện toàn ${boardName} ${u.name}`,
            "giai-the":  `Quyết định về việc giải thể ${u.name}`
        };
        document.getElementById("tc-mod-summary").value = map[action] || map["kien-toan"];
    },

    async refreshOrgDecisionSymbol() {
        const dateVal = document.getElementById("tc-mod-date").value || formatISO(new Date());
        const yearNum = parseInt(dateVal.slice(0, 4), 10) || new Date().getFullYear();
        const box = document.getElementById("tc-mod-seed-box");
        const symInput = document.getElementById("tc-mod-symbol");
        box.innerHTML = `<span class="text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang kiểm tra mốc sổ giấy -QĐ/ĐTN năm ${yearNum}...</span>`;

        try {
            const next = await ToChucService.getNextSymbol(yearNum, "QD");
            if (next.hasManualSeed) {
                symInput.value = next.doc_symbol;
                box.innerHTML = `<div class="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800"><i class="fa-solid fa-circle-check mr-1"></i>Đã có mốc sổ giấy năm ${yearNum} (số gần nhất: <strong>${String(next.maxSeq).padStart(2, "0")}-QĐ/ĐTN</strong>) → tự động điền số tiếp theo.</div>`;
            } else {
                symInput.value = "";
                box.innerHTML = `<div class="p-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Chưa có mốc sổ giấy <code>-QĐ/ĐTN</code> năm ${yearNum}. Hệ thống <strong>không tự nhảy từ 01</strong> — hãy nhập số chuẩn theo sổ giấy hiện có (VD: <code>15-QĐ/ĐTN</code>).</div>`;
            }
        } catch (err) {
            box.innerHTML = `<span class="text-rose-600">Lỗi kiểm tra số: ${this.esc(err.message)}</span>`;
        }
    },

    async handleIssueOrgDecision(e) {
        e.preventDefault();
        const orgId = document.getElementById("tc-mod-org-id").value;
        const u = this.units.find(x => x.id === orgId);
        if (!u) return;

        const actionType = document.getElementById("tc-mod-action").value;
        const issueDate = document.getElementById("tc-mod-date").value;
        const yearNum = parseInt(issueDate.slice(0, 4), 10) || new Date().getFullYear();
        const symbol = document.getElementById("tc-mod-symbol").value.trim();
        const signer = document.getElementById("tc-mod-signer").value.trim();
        const summary = document.getElementById("tc-mod-summary").value.trim();
        const autoWord = document.getElementById("tc-mod-auto-word").checked;

        const m = symbol.match(/^(\d+)/);
        if (!m) {
            UI.toast("Số hiệu Quyết định phải bắt đầu bằng chữ số (VD: 15-QĐ/ĐTN).", "error");
            return;
        }
        const seqNo = parseInt(m[1], 10);

        try {
            // Chống trùng số trong Sổ năm hiện tại
            const existing = (await ToChucService._request(`tc_decisions?select=id,doc_symbol&year_num=eq.${yearNum}&deleted_at=is.null`)) || [];
            if (existing.some(d => (d.doc_symbol || "").toUpperCase() === symbol.toUpperCase())) {
                throw new Error(`Số "${symbol}" đã tồn tại trong Sổ năm ${yearNum}!`);
            }

            // 1. Ghi vào Sổ vào số tập trung
            await ToChucService.createDecision({
                year_num: yearNum,
                seq_no: seqNo,
                doc_symbol: symbol,
                doc_group: "kien-toan",
                title: summary,
                related_unit: u.name,
                issue_date: issueDate,
                signer,
                note: `Quyết định ${this.ACTION_LABELS[actionType] || actionType} từ phân khu Tổ chức & CLB.`
            }, ModuleApp.currentUser);

            // 2. Ghi vào Lịch sử kiện toàn
            await this.createOrgHistory({
                org_id: u.id,
                action_type: actionType,
                decision_no: symbol,
                decision_date: issueDate,
                signer,
                summary,
                board_snapshot: u.board_members || []
            }, ModuleApp.currentUser);

            // 3. Cập nhật trạng thái & số QĐ mới nhất cho đơn vị
            const unitPatch = { decision_no: symbol };
            if (actionType === "giai-the") unitPatch.status = "Đã giải thể";
            else if (actionType === "thanh-lap") {
                unitPatch.status = "Đang hoạt động";
                unitPatch.established_date = issueDate;
            }
            await this.updateOrgUnit(u.id, unitPatch, ModuleApp.currentUser);

            DataService.addLog(ModuleApp.currentUser.fullName, `Ban hành ${symbol}`, summary);
            ToChucApp.closeModal("tc-modal-org-dec");
            UI.toast(`Đã chốt số ${symbol} và lưu lịch sử thành công!`, "success");
            await ToChucApp.reloadAll();

            if (autoWord) {
                this.exportDecisionWord(u.id, { actionType, decisionNo: symbol, issueDate, signer, summary });
            }
        } catch (err) {
            UI.toast(err.message, "error");
        }
    },

    async openHistoryModal(orgId) {
        this.ensureModals();
        const u = this.units.find(x => x.id === orgId);
        if (!u) return;
        document.getElementById("tc-moh-title").textContent = `Lịch sử kiện toàn — ${u.name}`;
        const body = document.getElementById("tc-moh-body");
        body.innerHTML = `<div class="py-8 text-center text-xs text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang tải lịch sử...</div>`;
        document.getElementById("tc-modal-org-hist").classList.remove("hidden");

        try {
            const list = await this.fetchOrgHistory(orgId);
            if (!list.length) {
                body.innerHTML = `<div class="py-8 text-center text-xs text-slate-400 italic">Chưa có Quyết định nào được ban hành cho đơn vị này trên hệ thống.</div>`;
                return;
            }
            body.innerHTML = list.map(h => `
                <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                        <span class="font-mono font-black text-xs text-[#005BAA] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">${this.esc(h.decision_no || "Chưa số")}</span>
                        <span class="text-[11px] font-bold text-slate-500">${h.decision_date ? UI.formatDateVN(h.decision_date) : "—"}</span>
                    </div>
                    <div class="text-xs font-extrabold text-slate-800">${this.esc(h.summary)}</div>
                    <div class="text-[11px] text-slate-500">Loại: <strong>${this.ACTION_LABELS[h.action_type] || h.action_type}</strong> • Người ký: ${this.esc(h.signer || "—")} • Lập bởi: ${this.esc(h.created_by || "—")}</div>
                    ${Array.isArray(h.board_snapshot) && h.board_snapshot.length ? `
                        <div class="text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-slate-200 mt-1">
                            <strong>Nhân sự kèm theo (${h.board_snapshot.length}):</strong> ${h.board_snapshot.map(m => `${this.esc(m.role)}: ${this.esc(m.fullName)}`).join("; ")}
                        </div>` : ""}
                </div>`).join("");
        } catch (err) {
            body.innerHTML = `<div class="text-xs text-rose-600">Lỗi tải lịch sử: ${this.esc(err.message)}</div>`;
        }
    },

    // =========================================================================
    // 5. XUẤT DỰ THẢO QUYẾT ĐỊNH RA FILE WORD (.DOC) CHUẨN THỂ THỨC ĐOÀN
    // =========================================================================
    exportDecisionWord(orgId, opts = {}) {
        const u = this.units.find(x => x.id === orgId);
        if (!u) return;

        const actionType = opts.actionType || (u.status === "Đã giải thể" ? "giai-the" : "kien-toan");
        const decNo = opts.decisionNo || u.decision_no || "...-QĐ/ĐTN";
        const issueDate = opts.issueDate || formatISO(new Date());
        const dObj = new Date(issueDate + "T00:00:00");
        const day = isNaN(dObj) ? "..." : String(dObj.getDate()).padStart(2, "0");
        const month = isNaN(dObj) ? "..." : String(dObj.getMonth() + 1).padStart(2, "0");
        const year = isNaN(dObj) ? new Date().getFullYear() : dObj.getFullYear();

        const meta = this.ORG_TYPES[u.org_type] || this.ORG_TYPES["chi-doan-hv"];
        const board = Array.isArray(u.board_members) ? u.board_members : [];
        const signerTitle = (opts.signer || "BÍ THƯ").toUpperCase();

        let titleSub = `Về việc kiện toàn ${meta.boardTitle} ${u.name}${u.term_label ? `, nhiệm kỳ ${u.term_label}` : ""}`;
        let dieu1 = `Kiện toàn ${meta.boardTitle} <b>${this.esc(u.name)}</b>${u.term_label ? ` nhiệm kỳ ${this.esc(u.term_label)}` : ""} gồm các đồng chí có tên trong danh sách dưới đây:`;
        if (actionType === "thanh-lap") {
            titleSub = `Về việc thành lập ${u.name}`;
            dieu1 = `Thành lập <b>${this.esc(u.name)}</b>${u.parent_name ? ` trực thuộc ${this.esc(u.parent_name)}` : ""} và chỉ định ${meta.boardTitle} lâm thời gồm các đồng chí có tên dưới đây:`;
        } else if (actionType === "giai-the") {
            titleSub = `Về việc giải thể ${u.name}`;
            dieu1 = `Giải thể <b>${this.esc(u.name)}</b> kể từ ngày ${day}/${month}/${year} do đã hoàn thành nhiệm vụ khóa học / kế hoạch công tác.`;
        }

        const boardTable = (actionType !== "giai-the" && board.length > 0) ? `
            <table style="width:100%; border-collapse:collapse; margin:8pt 0 10pt 0; font-size:13pt;">
                <thead>
                    <tr>
                        <th style="border:1px solid #000; padding:4pt; text-align:center; width:40pt;">STT</th>
                        <th style="border:1px solid #000; padding:4pt; text-align:left;">Họ và tên</th>
                        <th style="border:1px solid #000; padding:4pt; text-align:left;">Chức vụ đảm nhiệm</th>
                        <th style="border:1px solid #000; padding:4pt; text-align:left;">Đơn vị / Lớp</th>
                    </tr>
                </thead>
                <tbody>
                    ${board.map((m, idx) => `
                        <tr>
                            <td style="border:1px solid #000; padding:4pt; text-align:center;">${idx + 1}</td>
                            <td style="border:1px solid #000; padding:4pt;">${this.esc(m.fullName)}</td>
                            <td style="border:1px solid #000; padding:4pt;">${this.esc(m.role)}</td>
                            <td style="border:1px solid #000; padding:4pt;">${this.esc(m.unitOrClass || "")}</td>
                        </tr>`).join("")}
                </tbody>
            </table>` : "";

        const htmlDoc = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="utf-8"><title>Quyết định ${this.esc(decNo)}</title>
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
                <div style="font-size:14pt; font-weight:bold; margin-top:3pt;">${this.esc(titleSub)}</div>
                <div style="font-size:13pt; font-weight:bold; margin-top:8pt;">BAN CHẤP HÀNH ĐOÀN HỌC VIỆN AN NINH NHÂN DÂN</div>
            </div>

            <p class="indent"><i>Căn cứ Điều lệ Đoàn TNCS Hồ Chí Minh và Hướng dẫn thực hiện Điều lệ Đoàn TNCS Hồ Chí Minh;</i></p>
            <p class="indent"><i>Căn cứ chức năng, nhiệm vụ, quyền hạn của Ban Chấp hành Đoàn Học viện An ninh nhân dân;</i></p>
            <p class="indent"><i>Xét đề nghị của ${this.esc(u.parent_name || u.name)} và Bộ phận Tổ chức cán bộ Đoàn Học viện,</i></p>

            <div style="text-align:center; font-weight:bold; margin:10pt 0;">QUYẾT ĐỊNH:</div>

            <p class="indent"><b>Điều 1.</b> ${dieu1}</p>
            ${boardTable}
            <p class="indent"><b>Điều 2.</b> ${this.esc(u.name)} có trách nhiệm tổ chức triển khai thực hiện nhiệm vụ theo đúng Điều lệ Đoàn TNCS Hồ Chí Minh và quy định của Học viện An ninh nhân dân.</p>
            <p class="indent"><b>Điều 3.</b> Văn phòng Đoàn Học viện, Bộ phận Tổ chức cán bộ, ${this.esc(u.parent_name || "các đơn vị liên quan")} và các đồng chí có tên tại Điều 1 chịu trách nhiệm thi hành Quyết định này./.</p>

            <table style="width:100%; border-collapse:collapse; margin-top:18pt;">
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
                        <div style="height:55pt;"></div>
                        <div><i>(Ký, ghi rõ họ tên và đóng dấu)</i></div>
                    </td>
                </tr>
            </table>
        </body></html>`;

        const blob = new Blob(["\uFEFF" + htmlDoc], { type: "application/msword;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        const safeName = u.name.replace(/[^\p{L}\p{N}_-]+/gu, "_").slice(0, 40);
        a.download = `Quyet_dinh_${actionType}_${safeName}.doc`;
        a.click();
        UI.toast("Đã xuất dự thảo Quyết định ra tệp Word (.doc)!", "success");
    },

    // =========================================================================
    // 6. LIÊN THÔNG LỊCH TUẦN & XÓA MỀM
    // =========================================================================
    pushToSchedule(orgId) {
        const u = this.units.find(x => x.id === orgId);
        if (!u) return;
        const schedules = DataService.getSchedules();
        const targetDate = u.term_end_date || getTodayOffset(7);
        schedules.push({
            id: "sch-" + Date.now(),
            title: `Đại hội / Kiện toàn ${u.name}`,
            date: targetDate,
            session: "Chiều",
            timeRange: "14:00 - 16:30",
            location: "Hội trường / Phòng sinh hoạt đơn vị",
            leadPerson: ModuleApp.currentUser?.fullName || "Bộ phận Tổ chức cán bộ",
            category: "to-chuc",
            note: `Kiện toàn ${u.name}${u.term_label ? " (Nhiệm kỳ " + u.term_label + ")" : ""}`
        });
        DataService.saveSchedules(schedules);
        DataService.addLog(ModuleApp.currentUser.fullName, "Đưa lịch kiện toàn lên Lịch tuần", u.name);
        UI.toast(`Đã đưa lịch kiện toàn "${u.name}" lên Lịch tuần chung (${UI.formatDateVN(targetDate)})!`, "success");
    },

    async handleSoftDeleteOrg(id) {
        const u = this.units.find(x => x.id === id);
        if (!u || !confirm(`Chuyển "${u.name}" vào Thùng rác?`)) return;
        try {
            await this.softDeleteOrgUnit(id, ModuleApp.currentUser);
            UI.toast("Đã chuyển tổ chức vào Thùng rác.", "info");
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

        // 1. Gắn thêm tab "3. Tổ chức & CLB" vào thanh điều hướng
        const origRenderShell = ToChucApp.renderShell;
        ToChucApp.renderShell = function (host) {
            origRenderShell.call(this, host);
            const decTab = document.getElementById("tc-tab-decisions");
            if (decTab && !document.getElementById("tc-tab-orgs")) {
                const btn = document.createElement("button");
                btn.id = "tc-tab-orgs";
                btn.onclick = () => ToChucApp.switchTab("orgs");
                btn.innerHTML = `<i class="fa-solid fa-sitemap text-teal-600"></i>3. Tổ chức & CLB <span id="tc-badge-orgs" class="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-700">0</span>`;
                decTab.insertAdjacentElement("afterend", btn);
                this._updateTabStyles();
            }
        };

        // 2. Cập nhật highlight tab cho cả 4 tab
        ToChucApp._updateTabStyles = function () {
            ["party", "decisions", "orgs", "trash"].forEach(t => {
                const btn = document.getElementById(`tc-tab-${t}`);
                if (!btn) return;
                const ml = t === "trash" ? "ml-auto" : "";
                btn.className = t === this.activeTab
                    ? `px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition bg-[#0F766E] text-white shadow ${ml}`
                    : `px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition text-slate-600 hover:bg-slate-200/70 ${ml}`;
            });
        };

        // 3. Tải song song bảng tc_org_units mỗi khi reloadAll()
        const origReload = ToChucApp.reloadAll;
        ToChucApp.reloadAll = async function () {
            try {
                const allOrgs = await ToChucStage2.fetchOrgUnits(true);
                ToChucStage2.units = allOrgs.filter(u => !u.deleted_at);
                ToChucStage2.deletedUnits = allOrgs.filter(u => !!u.deleted_at);
            } catch (err) {
                console.warn("Chưa tải được tc_org_units:", err.message);
                ToChucStage2.units = [];
                ToChucStage2.deletedUnits = [];
            }
            await origReload.call(this);
        };

        // 4. Cập nhật bộ đếm badge trên tab Tổ chức & Thùng rác
        const origBadges = ToChucApp.renderTabBadges;
        ToChucApp.renderTabBadges = function () {
            origBadges.call(this);
            const bOrg = document.getElementById("tc-badge-orgs");
            if (bOrg) bOrg.textContent = ToChucStage2.units.length;
            const bTrash = document.getElementById("tc-badge-trash");
            if (bTrash) bTrash.textContent = this.deletedRecords.length + this.deletedDecisions.length + ToChucStage2.deletedUnits.length;
        };

        // 5. Render nội dung tab "orgs" và nối thêm tổ chức đã xóa vào tab "trash"
        const origRenderActive = ToChucApp.renderActiveContent;
        ToChucApp.renderActiveContent = function () {
            if (!this.loading && this.activeTab === "orgs") {
                const body = document.getElementById("tc-tab-body");
                if (body) ToChucStage2.renderOrgTab(body);
                return;
            }
            origRenderActive.call(this);
            if (!this.loading && this.activeTab === "trash" && ToChucStage2.deletedUnits.length > 0) {
                const body = document.getElementById("tc-tab-body");
                if (!body) return;
                const isLead = this.canLeadAction();
                if (this.deletedRecords.length === 0 && this.deletedDecisions.length === 0) body.innerHTML = "";
                const block = document.createElement("div");
                block.className = "mt-4";
                block.innerHTML = `
                    <h4 class="text-xs font-extrabold text-slate-700 uppercase mb-2">Tổ chức / CLB đã xóa (${ToChucStage2.deletedUnits.length})</h4>
                    <div class="space-y-2">
                        ${ToChucStage2.deletedUnits.map(u => `
                            <div class="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                                <div>
                                    <div class="text-xs font-extrabold text-slate-800">${ToChucStage2.esc(u.name)}</div>
                                    <div class="text-[10px] text-slate-500">Xóa bởi: ${ToChucStage2.esc(u.deleted_by || "—")}</div>
                                </div>
                                ${isLead ? `<div class="flex items-center gap-1.5">
                                    <button onclick="ToChucApp.restoreItem('org', '${u.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Khôi phục</button>
                                    <button onclick="ToChucApp.hardDeleteItem('org', '${u.id}')" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">Xóa hẳn</button>
                                </div>` : ""}
                            </div>`).join("")}
                    </div>`;
                body.appendChild(block);
            }
        };

        // 6. Nối khôi phục / xóa vĩnh viễn cho loại 'org'
        const origRestore = ToChucApp.restoreItem;
        ToChucApp.restoreItem = async function (kind, id) {
            if (kind === "org") {
                try {
                    await ToChucStage2.restoreOrgUnit(id);
                    UI.toast("Đã khôi phục tổ chức / CLB!", "success");
                    await this.reloadAll();
                } catch (err) { UI.toast("Lỗi khôi phục: " + err.message, "error"); }
                return;
            }
            return origRestore.call(this, kind, id);
        };

        const origHardDelete = ToChucApp.hardDeleteItem;
        ToChucApp.hardDeleteItem = async function (kind, id) {
            if (kind === "org") {
                if (!confirm("Xóa VĨNH VIỄN tổ chức/CLB này cùng lịch sử kiện toàn?")) return;
                try {
                    await ToChucStage2.hardDeleteOrgUnit(id);
                    UI.toast("Đã xóa vĩnh viễn.", "info");
                    await this.reloadAll();
                } catch (err) { UI.toast("Lỗi xóa: " + err.message, "error"); }
                return;
            }
            return origHardDelete.call(this, kind, id);
        };
    }
};

ToChucStage2.install();