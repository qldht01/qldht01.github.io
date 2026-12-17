/* ==========================================================================
   NÂNG CẤP TOÀN DIỆN BỘ PHẬN TỔ CHỨC CÁN BỘ (GỘP 1 FILE DUY NHẤT)
   1. Tách riêng 2 sổ Phát triển Đảng (-NQ/ĐTN & -NX/ĐTN), độc lập với Tham mưu
   2. Luồng "Gửi dự thảo sang Tham mưu cấp số" cho văn bản chung (-QĐ/ĐTN...)
   3. Bố cục Header 2 hàng cân đối & phân tầng màu nút rõ ràng
   4. Tab 3 (Tổ chức & CLB):
      - Xóa từng dòng, Xóa nhiều (checkbox), Xóa toàn bộ đang lọc (lô 40 dòng)
      - Phân trang (20/50/100/Tất cả), lọc sâu Khóa/Hệ, Tình trạng QĐ & số liệu
      - Sắp xếp tự nhiên tiếng Việt (B2D53 < B10D53) & tăng cỡ chữ bảng cân đối
      - Ban hành 01 Quyết định kiện toàn chung theo lô (không trùng dòng Sổ Tham mưu)
      - Tích hợp 21 chỉ tiêu THỐNG KÊ SỐ LIỆU.xlsx (stats_detail JSONB) + kiểm tra lệch tổng
   5. Tab 5 (Thống kê): Bảng tổng hợp 21 chỉ tiêu + Cảnh báo lệch số + Xuất Phụ lục Excel
   6. Thùng rác: Nút Khôi phục tất cả & Dọn sạch Thùng rác (chống trùng nút)
   File: assets/js/to-chuc-ux-upgrade.js
   ========================================================================== */

const ToChucUxUpgrade = {
    // --- State Tab 1 (Phát triển Đảng) ---
    partyPage: 1,
    partyPageSize: 20,
    partyFilterUnit: "all",
    selectedPartyIds: new Set(),
    _lastPartyPageIds: [],
    _lastPartyFilteredIds: [],

    // --- State Tab 2 (Sổ Phát triển Đảng) ---
    decPage: 1,
    decPageSize: 20,
    decFilterUnit: "all",
    partyBookMode: "all", // all | -NQ/ĐTN | -NX/ĐTN
    selectedDecIds: new Set(),
    _lastDecPageIds: [],
    _lastDecFilteredIds: [],

    // --- State Tab 3 (Tổ chức & CLB) ---
    orgPage: 1,
    orgPageSize: 20,
    orgViewMode: "table", // table | card
    orgFilterType: "all", // all | lien-chi-doan | chi-doan-hv | chi-doan-cb | clb | expiring
    orgFilterCohort: "all",
    orgFilterKienToan: "all", // all | du-kien-toan | thieu-bi-thu | chua-co-qd | qd-chung | qd-rieng
    orgFilterStats: "all", // all | co-so-lieu | chua-co-so-lieu | lech-tong
    orgSort: "name_asc", // name_asc | name_desc | members_desc | members_asc | dec_desc | dec_asc | updated_desc
    orgSearch: "",
    selectedOrgIds: new Set(),
    _lastOrgPageIds: [],
    _lastOrgFilteredIds: [],
    _orgUnitsFallback: [],
    _nativeOrgActions: new Map(),
    _nativeToolbar: {},
    _batchTargetIds: [],
    _statsImportPreview: null,
    _statsTabCohort: "all",
    _activeStatsOrgId: null,
    _installed: false,

    // Định nghĩa 21 chỉ tiêu theo mẫu THỐNG KÊ SỐ LIỆU.xlsx (sheet TCCB)
    STATS_FIELDS: [
        { key: "tong",     col: 1,  group: "tong", label: "Tổng số đoàn viên" },
        { key: "nam",      col: 2,  group: "gt",   label: "Nam" },
        { key: "nu",       col: 3,  group: "gt",   label: "Nữ" },
        { key: "dtts",     col: 4,  group: "dt",   label: "Dân tộc thiểu số" },
        { key: "csnv",     col: 5,  group: "dt",   label: "Chiến sĩ nghĩa vụ" },
        { key: "cbdh",     col: 6,  group: "dt",   label: "Cán bộ đi học" },
        { key: "dangvien", col: 7,  group: "dt",   label: "Đảng viên SH Đoàn" },
        { key: "t16_20",   col: 8,  group: "age",  label: "16 - 20 tuổi" },
        { key: "t21_30",   col: 9,  group: "age",  label: "21 - 30 tuổi" },
        { key: "t31_35",   col: 10, group: "age",  label: "31 - 35 tuổi" },
        { key: "t35p",     col: 11, group: "age",  label: "Trên 35 tuổi" },
        { key: "ts",       col: 12, group: "edu",  label: "Tiến sĩ" },
        { key: "ths",      col: 13, group: "edu",  label: "Thạc sỹ" },
        { key: "dh",       col: 14, group: "edu",  label: "Đại học" },
        { key: "cd",       col: 15, group: "edu",  label: "Cao đẳng" },
        { key: "tc",       col: 16, group: "edu",  label: "Trung cấp" },
        { key: "chua_hv",  col: 17, group: "edu",  label: "Chưa qua đào tạo" },
        { key: "ll_cc",    col: 18, group: "pol",  label: "Cao cấp, cử nhân LLCT" },
        { key: "ll_tc",    col: 19, group: "pol",  label: "Trung cấp LLCT" },
        { key: "ll_sc",    col: 20, group: "pol",  label: "Sơ cấp LLCT" },
        { key: "ll_chua",  col: 21, group: "pol",  label: "Chưa / đang đào tạo LLCT" }
    ],

    ORG_TYPE_LABELS: {
        "lien-chi-doan": { label: "Liên chi đoàn", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
        "chi-doan-hv":   { label: "Chi đoàn Học viên", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
        "chi-doan-cb":   { label: "Chi đoàn Cán bộ", cls: "bg-sky-50 text-sky-700 border-sky-200" },
        "clb":           { label: "CLB trực thuộc", cls: "bg-amber-50 text-amber-800 border-amber-200" }
    },

    esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    _norm(str) {
        return String(str || "")
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d").replace(/Đ/g, "D")
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    },

    _compactKey(str) {
        return this._norm(str).replace(/[^a-z0-9]/g, "");
    },

    _num(v) {
        if (v === null || v === undefined || v === "") return 0;
        const n = Number(String(v).replace(/,/g, "").trim());
        return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
    },

    _formatDecisionNo(val) {
        const raw = String(val || "").trim();
        if (!raw) return "";
        if (/^\d+$/.test(raw)) return `${raw}-QĐ/ĐTN`;
        return raw;
    },

    _decisionSeqNum(val) {
        const m = String(val || "").trim().match(/^(\d+)/);
        return m ? parseInt(m[1], 10) : 0;
    },

    _detectCohort(u) {
        const name = String(u?.name || "").trim();
        if (u?.org_type === "lien-chi-doan") return "Liên chi đoàn";
        if (u?.org_type === "clb") return "CLB trực thuộc";
        if (/^Chi\s*đoàn\s*Khoa/i.test(name)) return "Khối Khoa (CB)";
        if (/^Chi\s*đoàn\s*(Phòng|Văn\s*phòng|Viện|QLNCKH)/i.test(name) || u?.org_type === "chi-doan-cb") return "Khối Phòng/Viện/VP";
        const m = name.match(/(D\d+|VBMK\d+|VB2K\d+|VB2?C\d+|LT\d+|LC\d+)$/i);
        if (m) {
            const tag = m[1].toUpperCase();
            return tag === "VBC24" ? "VB2C24" : tag;
        }
        return "Khác";
    },

    _getOrgUnits() {
        if (typeof ToChucStage2 !== "undefined" && Array.isArray(ToChucStage2.units)) {
            return ToChucStage2.units;
        }
        return this._orgUnitsFallback || [];
    },

    _getDeletedOrgUnits() {
        if (typeof ToChucStage2 !== "undefined" && Array.isArray(ToChucStage2.deletedUnits)) {
            return ToChucStage2.deletedUnits;
        }
        return [];
    },

    _getBoardHead(u) {
        const board = Array.isArray(u?.board_members) ? u.board_members : [];
        if (!board.length) return null;
        return board.find(m => /bí\s*thư|chủ\s*nhiệm/i.test(m.role || "") && !/phó/i.test(m.role || ""))
            || board[0]
            || null;
    },

    _hasMissingHead(u) {
        if (typeof ToChucStage2 !== "undefined" && typeof ToChucStage2.hasMissingHead === "function") {
            return ToChucStage2.hasMissingHead(u);
        }
        const h = this._getBoardHead(u);
        return !h || !String(h.fullName || "").trim();
    },

    _getTermAlert(u) {
        if (typeof ToChucStage2 !== "undefined" && typeof ToChucStage2.getTermAlert === "function") {
            return ToChucStage2.getTermAlert(u);
        }
        if (!u?.term_end_date) return null;
        const d = DataService.getDaysRemaining(u.term_end_date);
        if (d < 0) return { level: "overdue", label: `Quá hạn ${Math.abs(d)} ngày` };
        if (d <= 60) return { level: "soon", label: `Còn ${d} ngày` };
        return { level: "ok", label: `Còn ${d} ngày` };
    },

    _isOrgNeedingConsolidation(u) {
        const alert = this._getTermAlert(u);
        const termBad = alert && (alert.level === "soon" || alert.level === "overdue");
        return Boolean(termBad || this._hasMissingHead(u) || !String(u?.decision_no || "").trim());
    },

    // Kiểm tra độ khớp nội bộ của 21 chỉ tiêu thống kê
    checkStatsDiscrepancy(rawStats, fallbackTotal = 0) {
        const s = (rawStats && typeof rawStats === "object") ? rawStats : {};
        const hasDetail = Object.keys(s).length > 0;
        const n = k => this._num(s[k]);
        const tong = hasDetail && s.tong !== undefined && s.tong !== "" && s.tong !== null ? n("tong") : this._num(fallbackTotal);
        const gtSum = n("nam") + n("nu");
        const ageSum = n("t16_20") + n("t21_30") + n("t31_35") + n("t35p");
        const eduSum = n("ts") + n("ths") + n("dh") + n("cd") + n("tc") + n("chua_hv");
        const polSum = n("ll_cc") + n("ll_tc") + n("ll_sc") + n("ll_chua");
        const anyDetailNonZero = (gtSum + ageSum + eduSum + polSum + n("dtts") + n("csnv") + n("cbdh") + n("dangvien")) > 0;

        const issues = [];
        let severe = false;

        if (tong === 0 && anyDetailNonZero) {
            issues.push(`Thiếu Tổng ĐV (chi tiết có số liệu)`);
            severe = true;
        } else if (tong > 0 && hasDetail) {
            if (gtSum > 0 && gtSum !== tong) { issues.push(`Nam+Nữ=${gtSum}≠${tong}`); if (gtSum > tong) severe = true; }
            if (ageSum > 0 && ageSum !== tong) { issues.push(`Tuổi=${ageSum}≠${tong}`); if (ageSum > tong) severe = true; }
            if (eduSum > 0 && eduSum !== tong) { issues.push(`Học vấn=${eduSum}≠${tong}`); if (eduSum > tong) severe = true; }
            if (polSum > 0 && polSum !== tong) { issues.push(`LLCT=${polSum}≠${tong}`); if (polSum > tong) severe = true; }
        }

        return {
            hasDetail, tong, gtSum, ageSum, eduSum, polSum,
            issues, severe,
            isEmpty: tong === 0 && !anyDetailNonZero,
            hasIssue: issues.length > 0
        };
    },

    _isMissingColumnError(err) {
        const msg = String(err?.message || err || "");
        return /PGRST204|column .* does not exist|Could not find the '.*' column/i.test(msg);
    },

    _isPartyDecision(d) {
        if (!d) return false;
        if (d.doc_group && d.doc_group !== "phat-trien-dang") return false;
        return /-(NQ|NX)\/ĐTN/i.test(d.doc_symbol || "") || d.doc_group === "phat-trien-dang";
    },

    // =========================================================================
    // HÀM CHỌN / XÓA NHIỀU DÙNG CHUNG (KHÔNG NHÉT JSON.stringify VÀO HTML)
    // =========================================================================
    togglePageSelect(kind, checked) {
        const ids = kind === "party" ? this._lastPartyPageIds
            : kind === "dec" ? this._lastDecPageIds
            : this._lastOrgPageIds;
        const set = kind === "party" ? this.selectedPartyIds
            : kind === "dec" ? this.selectedDecIds
            : this.selectedOrgIds;
        ids.forEach(id => {
            if (checked) set.add(id);
            else set.delete(id);
        });
        ToChucApp.renderActiveContent();
    },

    toggleRowSelect(kind, id, checked) {
        const set = kind === "party" ? this.selectedPartyIds
            : kind === "dec" ? this.selectedDecIds
            : this.selectedOrgIds;
        if (checked) set.add(id);
        else set.delete(id);
        ToChucApp.renderActiveContent();
    },

    selectAllFiltered(kind) {
        const ids = kind === "party" ? this._lastPartyFilteredIds
            : kind === "dec" ? this._lastDecFilteredIds
            : this._lastOrgFilteredIds;
        const set = kind === "party" ? this.selectedPartyIds
            : kind === "dec" ? this.selectedDecIds
            : this.selectedOrgIds;
        ids.forEach(id => set.add(id));
        ToChucApp.renderActiveContent();
    },

    clearSelection(kind) {
        const set = kind === "party" ? this.selectedPartyIds
            : kind === "dec" ? this.selectedDecIds
            : this.selectedOrgIds;
        set.clear();
        ToChucApp.renderActiveContent();
    },

    bulkDeleteSelected(kind) {
        if (kind === "party") return this.bulkSoftDelete("tc_party_records", [...this.selectedPartyIds], "hồ sơ Phát triển Đảng đã chọn");
        if (kind === "dec")   return this.bulkSoftDelete("tc_decisions", [...this.selectedDecIds], "bản ghi Sổ Đảng đã chọn");
        if (kind === "org")   return this.bulkSoftDelete("tc_org_units", [...this.selectedOrgIds], "tổ chức / Chi đoàn / CLB đã chọn");
    },

    bulkDeleteFiltered(kind) {
        if (kind === "party") return this.bulkSoftDelete("tc_party_records", [...this._lastPartyFilteredIds], "hồ sơ Đảng đang lọc");
        if (kind === "dec")   return this.bulkSoftDelete("tc_decisions", [...this._lastDecFilteredIds], "Sổ Đảng đang lọc");
        if (kind === "org")   return this.bulkSoftDelete("tc_org_units", [...this._lastOrgFilteredIds], "tổ chức / Chi đoàn đang lọc");
    },

    async bulkSoftDelete(table, ids, label) {
        if (!ids || !ids.length) return;
        const extraNote = table === "tc_org_units"
            ? "\n(Lịch sử kiện toàn & số liệu 21 chỉ tiêu vẫn được giữ nguyên — có thể khôi phục trong tab Thùng rác)."
            : "\n(Bạn vẫn có thể khôi phục lại trong tab Thùng rác).";
        if (!confirm(`Chuyển ${ids.length} ${label} vào Thùng rác an toàn?${extraNote}`)) return;

        try {
            UI.toast(`Đang chuyển ${ids.length} mục vào Thùng rác...`, "info");
            const actor = ModuleApp.currentUser?.fullName || "Cán bộ Tổ chức";
            const nowIso = new Date().toISOString();
            for (let i = 0; i < ids.length; i += 40) {
                const chunk = ids.slice(i, i + 40);
                await ToChucService._request(`${table}?id=in.(${chunk.join(",")})`, {
                    method: "PATCH",
                    body: JSON.stringify({ deleted_at: nowIso, deleted_by: actor })
                });
            }
            if (table === "tc_party_records") this.selectedPartyIds.clear();
            if (table === "tc_decisions") this.selectedDecIds.clear();
            if (table === "tc_org_units") this.selectedOrgIds.clear();
            DataService.addLog(actor, `Xóa hàng loạt (${label})`, `${ids.length} mục`);
            UI.toast(`Đã chuyển ${ids.length} ${label} vào Thùng rác an toàn!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi xóa hàng loạt: " + err.message, "error");
        }
    },

    async softDeleteSingleOrg(id) {
        const u = this._getOrgUnits().find(x => x.id === id);
        const name = u ? u.name : "đơn vị này";
        if (!confirm(`Chuyển "${name}" vào Thùng rác an toàn?`)) return;
        try {
            const actor = ModuleApp.currentUser?.fullName || "Cán bộ Tổ chức";
            await ToChucService._request(`tc_org_units?id=eq.${id}`, {
                method: "PATCH",
                body: JSON.stringify({ deleted_at: new Date().toISOString(), deleted_by: actor })
            });
            this.selectedOrgIds.delete(id);
            DataService.addLog(actor, "Xóa mềm tổ chức / Chi đoàn", name);
            UI.toast(`Đã chuyển "${name}" vào Thùng rác.`, "info");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi xóa: " + err.message, "error");
        }
    },

    async _batchRestore(tableName, ids) {
        for (let i = 0; i < ids.length; i += 40) {
            const chunk = ids.slice(i, i + 40);
            await ToChucService._request(`${tableName}?id=in.(${chunk.join(",")})`, {
                method: "PATCH",
                body: JSON.stringify({ deleted_at: null, deleted_by: null })
            });
        }
    },

    async _batchHardDelete(tableName, ids) {
        for (let i = 0; i < ids.length; i += 40) {
            const chunk = ids.slice(i, i + 40);
            await ToChucService._request(`${tableName}?id=in.(${chunk.join(",")})`, {
                method: "DELETE"
            });
        }
    },

    async restoreAllTrashSafe() {
        const pIds = (ToChucApp.deletedRecords || []).map(x => x.id);
        const dIds = (ToChucApp.deletedDecisions || []).map(x => x.id);
        const oIds = this._getDeletedOrgUnits().map(x => x.id);
        const mIds = (typeof ToChucStage3 !== "undefined" && Array.isArray(ToChucStage3.deletedMoves) ? ToChucStage3.deletedMoves : []).map(x => x.id);
        const total = pIds.length + dIds.length + oIds.length + mIds.length;
        if (!total) return;
        if (!confirm(`Khôi phục TOÀN BỘ ${total} mục đang nằm trong Thùng rác?`)) return;
        try {
            UI.toast(`Đang khôi phục ${total} mục...`, "info");
            if (pIds.length) await this._batchRestore("tc_party_records", pIds);
            if (dIds.length) await this._batchRestore("tc_decisions", dIds);
            if (oIds.length) await this._batchRestore("tc_org_units", oIds);
            if (mIds.length) await this._batchRestore("tc_member_moves", mIds);
            DataService.addLog(ModuleApp.currentUser.fullName, "Khôi phục toàn bộ Thùng rác Tổ chức", `${total} mục`);
            UI.toast(`Đã khôi phục toàn bộ ${total} mục!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi khôi phục: " + err.message, "error");
        }
    },

    async emptyAllTrashSafe() {
        const pIds = (ToChucApp.deletedRecords || []).map(x => x.id);
        const dIds = (ToChucApp.deletedDecisions || []).map(x => x.id);
        const oIds = this._getDeletedOrgUnits().map(x => x.id);
        const mIds = (typeof ToChucStage3 !== "undefined" && Array.isArray(ToChucStage3.deletedMoves) ? ToChucStage3.deletedMoves : []).map(x => x.id);
        const total = pIds.length + dIds.length + oIds.length + mIds.length;
        if (!total) return;
        if (!confirm(`CẢNH BÁO: XÓA VĨNH VIỄN toàn bộ ${total} mục trong Thùng rác (kèm lịch sử kiện toàn)?\nThao tác này KHÔNG THỂ hoàn tác!`)) return;
        try {
            UI.toast(`Đang xóa vĩnh viễn ${total} mục...`, "info");
            if (pIds.length) await this._batchHardDelete("tc_party_records", pIds);
            if (dIds.length) await this._batchHardDelete("tc_decisions", dIds);
            if (oIds.length) await this._batchHardDelete("tc_org_units", oIds);
            if (mIds.length) await this._batchHardDelete("tc_member_moves", mIds);
            DataService.addLog(ModuleApp.currentUser.fullName, "Dọn sạch Thùng rác Tổ chức", `Xóa vĩnh viễn ${total} mục`);
            UI.toast(`Đã dọn sạch ${total} mục khỏi Thùng rác!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi dọn thùng rác: " + err.message, "error");
        }
    },

    renderPager(total, page, pageSize, onPageExpr, onSizeExpr) {
        if (total === 0) return "";
        const isAll = pageSize === "all" || Number(pageSize) <= 0;
        const sizeNum = isAll ? total : (Number(pageSize) || 20);
        const totalPages = isAll ? 1 : Math.max(1, Math.ceil(total / sizeNum));
        const cur = Math.min(Math.max(1, page), totalPages);
        const from = (cur - 1) * sizeNum + 1;
        const to = Math.min(total, cur * sizeNum);

        return `
        <div class="flex flex-wrap items-center justify-between gap-2 pt-3 text-xs text-slate-600">
            <div class="flex items-center gap-2">
                <span>Hiển thị <strong>${from}–${to}</strong> / <strong>${total}</strong> dòng</span>
                <select onchange="${onSizeExpr}" class="border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold bg-white">
                    ${[20, 50, 100, "all"].map(n => `<option value="${n}" ${String(pageSize) === String(n) ? "selected" : ""}>${n === "all" ? "Tất cả" : `${n} dòng/trang`}</option>`).join("")}
                </select>
            </div>
            <div class="flex items-center gap-1.5">
                <button ${cur <= 1 ? "disabled" : ""} onclick="${onPageExpr.replace("__P__", 1)}" class="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-bold">« Đầu</button>
                <button ${cur <= 1 ? "disabled" : ""} onclick="${onPageExpr.replace("__P__", cur - 1)}" class="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-bold">‹ Trước</button>
                <span class="px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-extrabold">Trang ${cur} / ${totalPages}</span>
                <button ${cur >= totalPages ? "disabled" : ""} onclick="${onPageExpr.replace("__P__", cur + 1)}" class="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-bold">Sau ›</button>
                <button ${cur >= totalPages ? "disabled" : ""} onclick="${onPageExpr.replace("__P__", totalPages)}" class="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-bold">Cuối »</button>
            </div>
        </div>`;
    },

    // =========================================================================
    // ĐỒNG BỘ SỔ ĐẢNG <-> TAB 1 PHÁT TRIỂN ĐẢNG
    // =========================================================================
    _buildCompleteChecklist(recordType) {
        const tpl = ToChucService.CHECKLIST_TEMPLATES[recordType] || ToChucService.CHECKLIST_TEMPLATES["ket-nap"];
        const obj = {};
        tpl.forEach(it => { obj[it.key] = true; });
        return obj;
    },

    _extractPersonName(title) {
        return String(title || "")
            .replace(/^(Nghị quyết giới thiệu.*?(?:cho\s*đ\/c|đ\/c)|Nhận xét.*?(?:cho\s*đ\/c|đ\/c))\s*/i, "")
            .trim() || String(title || "").trim();
    },

    async syncPartyFromDecisionRows(decisionRows, currentUser) {
        const targetRows = (decisionRows || []).filter(d => this._isPartyDecision(d) && /-(NQ|NX)\/ĐTN/i.test(d.doc_symbol || ""));
        if (!targetRows.length) return { synced: 0, skipped: 0 };

        const existingParty = (await ToChucService._request("tc_party_records?select=decision_no&deleted_at=is.null")) || [];
        const existSet = new Set(existingParty.map(r => (r.decision_no || "").trim().toUpperCase()).filter(Boolean));
        const actor = currentUser?.fullName || "Cán bộ Tổ chức";
        const toInsert = [];
        let skipped = 0;

        targetRows.forEach(d => {
            const sym = (d.doc_symbol || "").trim();
            const key = sym.toUpperCase();
            if (!key || existSet.has(key)) { skipped += 1; return; }
            existSet.add(key);
            const recordType = /-NX\/ĐTN/i.test(sym) ? "chuyen-chinh-thuc" : "ket-nap";
            toInsert.push({
                record_type: recordType,
                full_name: this._extractPersonName(d.title),
                unit_name: (d.related_unit || "").trim(),
                submit_date: d.issue_date || formatISO(new Date()),
                admission_date: null,
                checklist: this._buildCompleteChecklist(recordType),
                missing_note: "",
                paper_status: "Đã vào số & Trình ký",
                decision_no: sym,
                decision_date: d.issue_date || null,
                note: d.note || "Đồng bộ từ Sổ Phát triển Đảng",
                created_by: actor,
                updated_by: actor
            });
        });

        for (let i = 0; i < toInsert.length; i += 100) {
            await ToChucService._request("tc_party_records", {
                method: "POST",
                headers: { "Prefer": "return=minimal" },
                body: JSON.stringify(toInsert.slice(i, i + 100))
            });
        }
        return { synced: toInsert.length, skipped };
    },

    async handleSyncExistingToParty() {
        const partyDecs = (ToChucApp.decisions || []).filter(d => this._isPartyDecision(d) && /-(NQ|NX)\/ĐTN/i.test(d.doc_symbol || ""));
        if (!partyDecs.length) { UI.toast("Không có bản ghi -NQ/ĐTN hoặc -NX/ĐTN nào để đồng bộ.", "info"); return; }
        if (!confirm(`Đồng bộ ${partyDecs.length} bản ghi -NQ/ĐTN & -NX/ĐTN sang Tab 1 (Phát triển Đảng)?`)) return;
        try {
            const res = await this.syncPartyFromDecisionRows(partyDecs, ModuleApp.currentUser);
            DataService.addLog(ModuleApp.currentUser.fullName, "Đồng bộ Sổ Đảng sang Phát triển Đảng", `Thêm ${res.synced} hồ sơ`);
            UI.toast(`Đã đồng bộ ${res.synced} hồ sơ sang Tab 1${res.skipped ? ` (bỏ qua ${res.skipped} trùng số)` : ""}!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi đồng bộ: " + err.message, "error");
        }
    },

    // =========================================================================
    // LUỒNG GỬI DỰ THẢO SANG THAM MƯU CẤP SỐ (DÙNG CHUNG)
    // =========================================================================
    async _sendDraftToThamMuuCore({ docType, issueDate, title, note, file }) {
        const actor = ModuleApp.currentUser?.fullName || "Cán bộ Tổ chức";
        const { url, key } = ToChucService._getConfig();
        const headers = { "apikey": key, "Content-Type": "application/json", "Prefer": "return=representation" };
        if (key.startsWith("eyJ")) headers["Authorization"] = `Bearer ${key}`;

        const res = await fetch(`${url}/rest/v1/tm_documents`, {
            method: "POST",
            headers,
            body: JSON.stringify({
                category: "tham-muu",
                doc_code: "",
                doc_type: docType,
                title,
                issuer_or_receiver: "Bộ phận Tổ chức cán bộ",
                issue_date: issueDate,
                deadline: null,
                status: "Chờ cấp số",
                folder_tag: "Đề nghị cấp số - Tổ chức cán bộ",
                summary: note || `Dự thảo do ${actor} (Tổ chức cán bộ) gửi đề nghị Tham mưu cấp số.`,
                ocr_text: "",
                has_file: false,
                current_version: 0,
                created_by: actor,
                updated_by: actor
            })
        });
        if (!res.ok) throw new Error(`Gửi dự thảo thất bại (${res.status}): ${await res.text()}`);
        const [created] = await res.json();

        if (file && created?.id) {
            const safeName = file.name
                .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                .replace(/đ/g, "d").replace(/Đ/g, "D")
                .replace(/[^a-zA-Z0-9._-]+/g, "_");
            const storagePath = `${new Date().getFullYear()}/${created.id}/v1_${Date.now()}_${safeName}`;
            const upHeaders = { "apikey": key, "Content-Type": file.type || "application/octet-stream", "x-upsert": "true" };
            if (key.startsWith("eyJ")) upHeaders["Authorization"] = `Bearer ${key}`;

            const upRes = await fetch(`${url}/storage/v1/object/tham-muu-docs/${storagePath}`, {
                method: "POST", headers: upHeaders, body: file
            });
            if (upRes.ok) {
                const fileUrl = `${url}/storage/v1/object/public/tham-muu-docs/${storagePath}`;
                await fetch(`${url}/rest/v1/tm_doc_versions`, {
                    method: "POST", headers,
                    body: JSON.stringify({
                        document_id: created.id, version_no: 1, file_name: file.name,
                        file_url: fileUrl, file_type: file.type || "application/octet-stream",
                        file_size: file.size, storage_path: storagePath,
                        note: "Bản dự thảo do Tổ chức cán bộ gửi xin cấp số", uploaded_by: actor
                    })
                });
                await fetch(`${url}/rest/v1/tm_documents?id=eq.${created.id}`, {
                    method: "PATCH", headers,
                    body: JSON.stringify({
                        has_file: true, current_version: 1, file_name: file.name,
                        file_url: fileUrl, file_type: file.type || "application/octet-stream",
                        file_size: file.size, storage_path: storagePath
                    })
                });
            }
        }

        DataService.addNotification(
            "tham-muu", "info",
            "Đề nghị cấp số văn bản (Tổ chức cán bộ)",
            `${actor} gửi dự thảo ${docType}: "${title}" chờ Văn thư cấp số.`,
            actor
        );
        DataService.addLog(actor, "Gửi dự thảo sang Tham mưu cấp số", `${docType}: ${title}`);
        return created;
    },

    ensureSendDraftModal() {
        if (document.getElementById("tc-modal-send-draft")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <div id="tc-modal-send-draft" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#005BAA] to-[#0A3D7A] px-5 py-3.5 text-white flex items-center justify-between">
                    <div>
                        <h3 class="font-extrabold text-sm"><i class="fa-solid fa-paper-plane text-amber-300 mr-1.5"></i>Gửi dự thảo sang Tham mưu cấp số</h3>
                        <p class="text-[11px] text-blue-100 mt-0.5">Áp dụng cho Quyết định kiện toàn, CLB, Trưởng thành Đoàn, Công văn, Kế hoạch...</p>
                    </div>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-send-draft')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="ToChucUxUpgrade.handleSendDraftToThamMuu(event)" class="p-5 space-y-3">
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Loại văn bản *</label>
                            <select id="tc-sd-type" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-slate-50">
                                <option value="Quyết định">Quyết định (-QĐ/ĐTN)</option>
                                <option value="Kế hoạch">Kế hoạch (-KH/ĐTN)</option>
                                <option value="Công văn">Công văn (-CV/ĐTN)</option>
                                <option value="Tờ trình">Tờ trình (-TTr/ĐTN)</option>
                                <option value="Thông báo">Thông báo (-TB/ĐTN)</option>
                                <option value="Báo cáo">Báo cáo (-BC/ĐTN)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày dự kiến ban hành</label>
                            <input id="tc-sd-date" type="date" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Trích yếu nội dung văn bản *</label>
                        <input id="tc-sd-title" type="text" required placeholder="VD: Quyết định kiện toàn BCH các Chi đoàn trực thuộc năm học 2026 - 2027" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Đính kèm tệp dự thảo Word / PDF (không bắt buộc)</label>
                        <input id="tc-sd-file" type="file" accept=".doc,.docx,.pdf,.png,.jpg,.jpeg" class="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5">
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ghi chú gửi Văn thư Tham mưu</label>
                        <textarea id="tc-sd-note" rows="2" placeholder="VD: Đề nghị Tham mưu kiểm tra thể thức và cấp số..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"></textarea>
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-send-draft')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button id="tc-sd-submit" type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow">
                            <i class="fa-solid fa-paper-plane mr-1"></i>Gửi Tham mưu cấp số
                        </button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    openSendDraftModal(defaultTitle = "", defaultType = "Quyết định", defaultNote = "") {
        this.ensureSendDraftModal();
        document.getElementById("tc-sd-type").value = defaultType;
        document.getElementById("tc-sd-date").value = formatISO(new Date());
        document.getElementById("tc-sd-title").value = defaultTitle;
        document.getElementById("tc-sd-file").value = "";
        document.getElementById("tc-sd-note").value = defaultNote;
        document.getElementById("tc-modal-send-draft").classList.remove("hidden");
    },

    async handleSendDraftToThamMuu(e) {
        e.preventDefault();
        const btn = document.getElementById("tc-sd-submit");
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang gửi...`;
        try {
            await this._sendDraftToThamMuuCore({
                docType: document.getElementById("tc-sd-type").value,
                issueDate: document.getElementById("tc-sd-date").value || formatISO(new Date()),
                title: document.getElementById("tc-sd-title").value.trim(),
                note: document.getElementById("tc-sd-note").value.trim(),
                file: document.getElementById("tc-sd-file").files?.[0] || null
            });
            ToChucApp.closeModal("tc-modal-send-draft");
            UI.toast("Đã gửi dự thảo sang Bộ phận Tham mưu chờ cấp số!", "success");
        } catch (err) {
            UI.toast(err.message, "error");
        } finally {
            btn.disabled = false;
            btn.innerHTML = `<i class="fa-solid fa-paper-plane mr-1"></i>Gửi Tham mưu cấp số`;
        }
    },

    // =========================================================================
    // MODAL SỬA BẢN GHI TAB 2 (SỔ PHÁT TRIỂN ĐẢNG)
    // =========================================================================
    ensureEditDecisionModal() {
        if (document.getElementById("tc-modal-edit-decision")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <div id="tc-modal-edit-decision" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-pen-to-square text-amber-300 mr-1.5"></i>Chỉnh sửa thông tin Sổ Phát triển Đảng</h3>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-edit-decision')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ToChucUxUpgrade.handleSaveEditDecision(event)" class="p-5 space-y-3">
                    <input type="hidden" id="tc-ed-id">
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Số, ký hiệu *</label>
                            <input id="tc-ed-symbol" type="text" required class="w-full border border-blue-300 bg-blue-50/40 rounded-xl px-3 py-2 text-xs font-mono font-black text-[#005BAA]">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày ban hành *</label>
                            <input id="tc-ed-date" type="date" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Trích yếu nội dung / Họ tên *</label>
                        <input id="tc-ed-title" type="text" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Đơn vị / Chi đoàn</label>
                            <input id="tc-ed-unit" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Người ký</label>
                            <input id="tc-ed-signer" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ghi chú</label>
                        <input id="tc-ed-note" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-edit-decision')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow">Lưu thay đổi</button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    openEditDecisionModal(id) {
        this.ensureEditDecisionModal();
        const d = (ToChucApp.decisions || []).find(x => x.id === id);
        if (!d) return;
        document.getElementById("tc-ed-id").value = d.id;
        document.getElementById("tc-ed-symbol").value = d.doc_symbol || "";
        document.getElementById("tc-ed-date").value = d.issue_date || "";
        document.getElementById("tc-ed-title").value = d.title || "";
        document.getElementById("tc-ed-unit").value = d.related_unit || "";
        document.getElementById("tc-ed-signer").value = d.signer || "";
        document.getElementById("tc-ed-note").value = d.note || "";
        document.getElementById("tc-modal-edit-decision").classList.remove("hidden");
    },

    async handleSaveEditDecision(e) {
        e.preventDefault();
        const id = document.getElementById("tc-ed-id").value;
        const symbol = document.getElementById("tc-ed-symbol").value.trim();
        const issueDate = document.getElementById("tc-ed-date").value;
        const seqMatch = symbol.match(/^(\d+)/);
        const payload = {
            doc_symbol: symbol,
            seq_no: seqMatch ? parseInt(seqMatch[1], 10) : 0,
            year_num: issueDate ? (parseInt(issueDate.slice(0, 4), 10) || new Date().getFullYear()) : new Date().getFullYear(),
            issue_date: issueDate || null,
            title: document.getElementById("tc-ed-title").value.trim(),
            related_unit: document.getElementById("tc-ed-unit").value.trim(),
            signer: document.getElementById("tc-ed-signer").value.trim(),
            note: document.getElementById("tc-ed-note").value.trim()
        };
        try {
            await ToChucService.updateDecision(id, payload);
            DataService.addLog(ModuleApp.currentUser.fullName, "Sửa dữ liệu Sổ Phát triển Đảng", `${payload.doc_symbol} — ${payload.title}`);
            ToChucApp.closeModal("tc-modal-edit-decision");
            UI.toast("Đã cập nhật bản ghi thành công!", "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi cập nhật: " + err.message, "error");
        }
    },

    // =========================================================================
    // TAB 3: BAN HÀNH 01 QĐ KIỆN TOÀN CHUNG THEO LÔ + XUẤT PHỤ LỤC WORD
    // =========================================================================
    buildBatchAppendixWordBlob(units, info) {
        const decNo = this._formatDecisionNo(info.decision_no) || "...-QĐ/ĐTN";
        const issueDate = info.issue_date || formatISO(new Date());
        const [yyyy, mm, dd] = issueDate.split("-");
        const termLabel = info.term_label || "2026 - 2027";
        const signer = info.signer || "Bí thư Đoàn Học viện";
        const title = info.title || `Về việc chuẩn y, kiện toàn Ban Chấp hành các Chi đoàn trực thuộc nhiệm kỳ ${termLabel}`;

        const rowsHtml = units.map((u, idx) => {
            const board = Array.isArray(u.board_members) ? u.board_members : [];
            const boardTxt = board.length
                ? board.map(m => `<div><strong>${this.esc(m.role || "Ủy viên")}:</strong> ${this.esc(m.fullName || "")}</div>`).join("")
                : "<em>(Chưa cập nhật danh sách BCH)</em>";
            return `
                <tr>
                    <td style="border:1px solid #000; padding:5px; text-align:center; vertical-align:top;">${idx + 1}</td>
                    <td style="border:1px solid #000; padding:5px; vertical-align:top;"><strong>${this.esc(u.name)}</strong><br><span style="font-size:10.5pt;">${this.esc(this._detectCohort(u))}</span></td>
                    <td style="border:1px solid #000; padding:5px; vertical-align:top;">${boardTxt}</td>
                    <td style="border:1px solid #000; padding:5px; text-align:center; vertical-align:top;">${this.esc(termLabel)}</td>
                </tr>`;
        }).join("");

        const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><style>
@page { size: A4; margin: 2cm 1.5cm 2cm 2.5cm; }
body { font-family: "Times New Roman", Times, serif; font-size: 13pt; line-height: 1.4; color: #000; }
table { border-collapse: collapse; width: 100%; }
</style></head>
<body>
    <table style="margin-bottom:14px;">
        <tr>
            <td style="width:45%; text-align:center; vertical-align:top;">
                <div>ĐOÀN TNCS HỒ CHÍ MINH</div>
                <div><strong>BCH ĐOÀN HỌC VIỆN ANND</strong></div>
                <div>***</div>
                <div>Số: ${this.esc(decNo)}</div>
            </td>
            <td style="width:55%; text-align:center; vertical-align:top;">
                <div><strong>ĐOÀN TNCS HỒ CHÍ MINH</strong></div>
                <div style="font-style:italic; margin-top:6px;">Hà Nội, ngày ${dd || ".."} tháng ${mm || ".."} năm ${yyyy || "2026"}</div>
            </td>
        </tr>
    </table>
    <p style="text-align:center; font-weight:bold; font-size:14pt; margin:12px 0 4px;">QUYẾT ĐỊNH</p>
    <p style="text-align:center; font-weight:bold; margin:0 0 14px;">${this.esc(title)}</p>
    <p style="text-align:justify; margin:6px 0;"><strong>Điều 1.</strong> Chuẩn y, kiện toàn Ban Chấp hành / Ban Chủ nhiệm của <strong>${units.length}</strong> tổ chức Đoàn, Câu lạc bộ trực thuộc Đoàn Học viện An ninh nhân dân nhiệm kỳ ${this.esc(termLabel)} <em>(có Phụ lục danh sách kèm theo)</em>.</p>
    <p style="text-align:justify; margin:6px 0;"><strong>Điều 2.</strong> Quyết định này có hiệu lực kể từ ngày ký. Văn phòng Đoàn, Bộ phận Tổ chức cán bộ và các đơn vị có tên tại Điều 1 chịu trách nhiệm thi hành Quyết định này./.</p>
    <table style="margin-top:20px;">
        <tr>
            <td style="width:48%; vertical-align:top; font-size:11pt;"><strong><em>Nơi nhận:</em></strong><br>- Như Điều 2;<br>- Lưu VP Đoàn (TCCB).</td>
            <td style="width:52%; text-align:center; vertical-align:top;"><strong>TM. BAN THƯỜNG VỤ</strong><br><strong>${this.esc(signer.toUpperCase())}</strong><br><br><br><br><em>(Ký, ghi rõ họ tên)</em></td>
        </tr>
    </table>
    <br style="page-break-before:always; clear:both;">
    <p style="text-align:center; font-weight:bold; font-size:13.5pt; margin:6px 0;">PHỤ LỤC DANH SÁCH BAN CHẤP HÀNH / BAN CHỦ NHIỆM</p>
    <p style="text-align:center; font-style:italic; margin:0 0 12px;">(Kèm theo Quyết định số ${this.esc(decNo)} ngày ${dd || ".."}/${mm || ".."}/${yyyy || "2026"} — Tổng cộng: ${units.length} đơn vị)</p>
    <table>
        <thead>
            <tr style="background:#f1f5f9;">
                <th style="border:1px solid #000; padding:6px; width:40px;">STT</th>
                <th style="border:1px solid #000; padding:6px; width:170px;">Tên tổ chức / Chi đoàn</th>
                <th style="border:1px solid #000; padding:6px;">Danh sách Ban Chấp hành / Ban Chủ nhiệm</th>
                <th style="border:1px solid #000; padding:6px; width:100px;">Nhiệm kỳ</th>
            </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
    </table>
</body></html>`;
        return new Blob(["\uFEFF", html], { type: "application/msword;charset=utf-8" });
    },

    downloadWordBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    ensureBatchDecisionModal() {
        if (document.getElementById("tc-modal-batch-decision")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <div id="tc-modal-batch-decision" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200 my-auto">
                <div class="bg-gradient-to-r from-[#0F766E] to-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <div>
                        <h3 class="font-extrabold text-sm sm:text-base"><i class="fa-solid fa-layer-group text-amber-300 mr-1.5"></i>Ban hành 01 Quyết định kiện toàn chung theo lô</h3>
                        <p id="tc-bd-subtitle" class="text-[11px] text-teal-100 mt-0.5"></p>
                    </div>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-batch-decision')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="ToChucUxUpgrade.handleSubmitBatchDecision(event)" class="p-5 space-y-3.5">
                    <div class="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                        <button type="button" id="tc-bd-mode-apply" onclick="ToChucUxUpgrade.setBatchDecisionMode('apply')" class="py-2 rounded-lg text-xs font-extrabold bg-white text-[#005BAA] shadow-sm">
                            <i class="fa-solid fa-check-double mr-1"></i>Đã có số QĐ (Áp đồng loạt)
                        </button>
                        <button type="button" id="tc-bd-mode-draft" onclick="ToChucUxUpgrade.setBatchDecisionMode('draft')" class="py-2 rounded-lg text-xs font-extrabold text-slate-600">
                            <i class="fa-solid fa-paper-plane mr-1"></i>Chưa có số (Gửi 01 dự thảo)
                        </button>
                    </div>
                    <input type="hidden" id="tc-bd-mode" value="apply">

                    <div id="tc-bd-apply-fields" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Số, ký hiệu QĐ chung *</label>
                            <input id="tc-bd-no" type="text" placeholder="VD: 15-QĐ/ĐTN" class="w-full border-2 border-blue-300 bg-blue-50/40 rounded-xl px-3 py-2 text-sm font-mono font-black text-[#005BAA]">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày ban hành *</label>
                            <input id="tc-bd-date" type="date" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Nhiệm kỳ áp dụng</label>
                            <input id="tc-bd-term" type="text" value="2026 - 2027" placeholder="VD: 2026 - 2027" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Người ký</label>
                            <input id="tc-bd-signer" type="text" value="Bí thư Đoàn Học viện" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>

                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Trích yếu Quyết định chung</label>
                        <input id="tc-bd-title" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                    </div>

                    <div class="space-y-1.5 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                        <label id="tc-bd-hist-wrap" class="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                            <input id="tc-bd-save-hist" type="checkbox" checked class="w-4 h-4 accent-[#0F766E]">
                            <span>Lưu vết vào Lịch sử kiện toàn (<code>tc_org_history</code>) cho từng đơn vị</span>
                        </label>
                        <label class="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                            <input id="tc-bd-export-word" type="checkbox" checked class="w-4 h-4 accent-[#005BAA]">
                            <span>Tải xuống tệp Word (<code>.doc</code>) Quyết định + Phụ lục danh sách BCH</span>
                        </label>
                    </div>

                    <div id="tc-bd-note-box" class="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-[11px] text-teal-900">
                        <i class="fa-solid fa-circle-info mr-1"></i>Tất cả các Chi đoàn đã chọn sẽ dùng chung <strong>01 số hiệu duy nhất</strong> (không tạo thêm dòng trùng số bên Sổ tập trung của Tham mưu).
                    </div>

                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-batch-decision')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button id="tc-bd-submit" type="submit" class="px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] text-white text-xs font-extrabold shadow">
                            Áp dụng cho tất cả đơn vị đã chọn
                        </button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    setBatchDecisionMode(mode) {
        document.getElementById("tc-bd-mode").value = mode;
        const btnApply = document.getElementById("tc-bd-mode-apply");
        const btnDraft = document.getElementById("tc-bd-mode-draft");
        const applyFields = document.getElementById("tc-bd-apply-fields");
        const histWrap = document.getElementById("tc-bd-hist-wrap");
        const noteBox = document.getElementById("tc-bd-note-box");
        const subBtn = document.getElementById("tc-bd-submit");

        if (mode === "apply") {
            btnApply.className = "py-2 rounded-lg text-xs font-extrabold bg-white text-[#005BAA] shadow-sm";
            btnDraft.className = "py-2 rounded-lg text-xs font-extrabold text-slate-600";
            applyFields.classList.remove("hidden");
            histWrap.classList.remove("hidden");
            noteBox.innerHTML = `<i class="fa-solid fa-circle-info mr-1"></i>Tất cả các Chi đoàn đã chọn dùng chung <strong>01 số hiệu duy nhất</strong>. Hệ thống tự ghi 01 dòng vào Sổ vào số Tham mưu nếu số hiệu chưa có (không tạo dòng trùng).`;
            subBtn.innerHTML = `<i class="fa-solid fa-check-double mr-1"></i>Áp QĐ chung cho ${this._batchTargetIds.length} đơn vị`;
        } else {
            btnDraft.className = "py-2 rounded-lg text-xs font-extrabold bg-white text-amber-800 shadow-sm";
            btnApply.className = "py-2 rounded-lg text-xs font-extrabold text-slate-600";
            applyFields.classList.add("hidden");
            histWrap.classList.add("hidden");
            noteBox.innerHTML = `<i class="fa-solid fa-paper-plane mr-1"></i>Hệ thống sẽ gửi <strong>01 dự thảo duy nhất</strong> kèm tệp Word Phụ lục danh sách sang hàng chờ Văn thư bên <strong>Tham mưu, tổng hợp</strong>. Sau khi Tham mưu cấp số, đồng chí quay lại tab <em>Đã có số QĐ</em> để áp số đồng loạt.`;
            subBtn.innerHTML = `<i class="fa-solid fa-paper-plane mr-1"></i>Gửi 01 dự thảo sang Tham mưu`;
        }
    },

    openBatchDecisionModal(ids) {
        const all = this._getOrgUnits();
        const targets = (ids && ids.length) ? ids : ([...this.selectedOrgIds].length ? [...this.selectedOrgIds] : [...this._lastOrgFilteredIds]);
        const valid = targets.filter(id => all.some(u => u.id === id));
        if (!valid.length) {
            UI.toast("Hãy tick chọn ít nhất 01 tổ chức / Chi đoàn để ban hành QĐ chung.", "warning");
            return;
        }
        this._batchTargetIds = valid;
        this.ensureBatchDecisionModal();

        document.getElementById("tc-bd-subtitle").textContent = `Đang chọn ${valid.length} tổ chức / Chi đoàn áp dụng chung 01 số Quyết định`;
        document.getElementById("tc-bd-no").value = "";
        document.getElementById("tc-bd-date").value = formatISO(new Date());
        document.getElementById("tc-bd-term").value = "2026 - 2027";
        document.getElementById("tc-bd-signer").value = "Bí thư Đoàn Học viện";
        document.getElementById("tc-bd-title").value = `Về việc chuẩn y, kiện toàn Ban Chấp hành cho ${valid.length} Chi đoàn/CLB trực thuộc nhiệm kỳ 2026 - 2027`;
        document.getElementById("tc-bd-save-hist").checked = true;
        document.getElementById("tc-bd-export-word").checked = true;
        this.setBatchDecisionMode("apply");
        document.getElementById("tc-modal-batch-decision").classList.remove("hidden");
    },

    async handleSubmitBatchDecision(e) {
        e.preventDefault();
        const mode = document.getElementById("tc-bd-mode").value;
        const term_label = document.getElementById("tc-bd-term").value.trim() || "2026 - 2027";
        const signer = document.getElementById("tc-bd-signer").value.trim() || "Bí thư Đoàn Học viện";
        const title = document.getElementById("tc-bd-title").value.trim();
        const exportWord = document.getElementById("tc-bd-export-word").checked;
        const allUnits = this._getOrgUnits();
        const targetUnits = allUnits.filter(u => this._batchTargetIds.includes(u.id));
        if (!targetUnits.length) return;

        const btn = document.getElementById("tc-bd-submit");
        btn.disabled = true;

        try {
            if (mode === "draft") {
                const issueDate = formatISO(new Date());
                const wordBlob = this.buildBatchAppendixWordBlob(targetUnits, {
                    decision_no: "...-QĐ/ĐTN", issue_date: issueDate, term_label, signer, title
                });
                const fname = `PhuLuc_KienToan_${targetUnits.length}_DonVi_${issueDate}.doc`;
                const file = new File([wordBlob], fname, { type: "application/msword" });
                await this._sendDraftToThamMuuCore({
                    docType: "Quyết định",
                    issueDate,
                    title,
                    note: `Đề nghị cấp 01 số QĐ chung cho ${targetUnits.length} đơn vị: ${targetUnits.slice(0, 6).map(u => u.name).join(", ")}${targetUnits.length > 6 ? "..." : ""}.`,
                    file
                });
                if (exportWord) this.downloadWordBlob(wordBlob, fname);
                ToChucApp.closeModal("tc-modal-batch-decision");
                UI.toast(`Đã gửi 01 dự thảo kèm Phụ lục ${targetUnits.length} đơn vị sang Tham mưu cấp số!`, "success");
                return;
            }

            const decNoRaw = document.getElementById("tc-bd-no").value.trim();
            const issueDate = document.getElementById("tc-bd-date").value || formatISO(new Date());
            if (!decNoRaw) { UI.toast("Vui lòng nhập số, ký hiệu Quyết định chung!", "warning"); return; }
            const decNo = this._formatDecisionNo(decNoRaw);
            const saveHist = document.getElementById("tc-bd-save-hist").checked;
            const batchId = `batch-${Date.now()}`;
            const actor = ModuleApp.currentUser?.fullName || "Cán bộ Tổ chức";
            const nowIso = new Date().toISOString();
            const ids = targetUnits.map(u => u.id);

            let missingColsWarn = false;
            for (let i = 0; i < ids.length; i += 40) {
                const chunk = ids.slice(i, i + 40);
                try {
                    await ToChucService._request(`tc_org_units?id=in.(${chunk.join(",")})`, {
                        method: "PATCH",
                        body: JSON.stringify({
                            decision_no: decNo,
                            term_label,
                            decision_scope: "batch",
                            decision_batch_id: batchId,
                            updated_by: actor,
                            updated_at: nowIso
                        })
                    });
                } catch (patchErr) {
                    if (this._isMissingColumnError(patchErr)) {
                        missingColsWarn = true;
                        await ToChucService._request(`tc_org_units?id=in.(${chunk.join(",")})`, {
                            method: "PATCH",
                            body: JSON.stringify({
                                decision_no: decNo,
                                term_label,
                                updated_by: actor,
                                updated_at: nowIso
                            })
                        });
                    } else {
                        throw patchErr;
                    }
                }
            }

            if (saveHist) {
                const histRows = targetUnits.map(u => ({
                    org_id: u.id,
                    action_type: "kien-toan",
                    decision_no: decNo,
                    decision_date: issueDate,
                    signer,
                    summary: `[QĐ chung đợt] ${title}${u.decision_no && u.decision_no !== decNo ? ` (Trước đó: ${u.decision_no})` : ""}`,
                    board_snapshot: Array.isArray(u.board_members) ? u.board_members : [],
                    created_by: actor
                }));
                for (let i = 0; i < histRows.length; i += 50) {
                    await ToChucService._request("tc_org_history", {
                        method: "POST",
                        headers: { "Prefer": "return=minimal" },
                        body: JSON.stringify(histRows.slice(i, i + 50))
                    }).catch(() => {});
                }
            }

            // Tự động ghi đúng 01 dòng vào Sổ vào số tập trung (tc_decisions) nếu số hiệu này chưa có
            let addedToRegistry = false;
            let regErrorMsg = "";
            try {
                const yearNum = parseInt(issueDate.slice(0, 4), 10) || new Date().getFullYear();
                const seqNo = this._decisionSeqNum(decNo);
                const existDecs = (await ToChucService._request(`tc_decisions?select=id,doc_symbol,doc_group&year_num=eq.${yearNum}&deleted_at=is.null`)) || [];
                const alreadyInRegistry = existDecs.some(r =>
                    (r.doc_group || "") !== "phat-trien-dang" &&
                    String(r.doc_symbol || "").trim().toUpperCase() === decNo.toUpperCase()
                );
                if (!alreadyInRegistry) {
                    await ToChucService._request("tc_decisions", {
                        method: "POST",
                        headers: { "Prefer": "return=minimal" },
                        body: JSON.stringify({
                            year_num: yearNum,
                            seq_no: seqNo,
                            doc_symbol: decNo,
                            doc_group: "kien-toan",
                            title,
                            related_unit: `Tổ chức cán bộ (${targetUnits.length} đơn vị)`,
                            issue_date: issueDate,
                            signer,
                            note: `QĐ kiện toàn chung cho ${targetUnits.length} đơn vị: ${targetUnits.slice(0, 6).map(u => u.name).join(", ")}${targetUnits.length > 6 ? "..." : ""}`,
                            created_by: actor
                        })
                    });
                    addedToRegistry = true;
                }
            } catch (regErr) {
                regErrorMsg = regErr?.message || String(regErr);
                console.warn("Không tự ghi được sang Sổ vào số tập trung:", regErr);
            }


            if (exportWord) {
                const blob = this.buildBatchAppendixWordBlob(targetUnits, {
                    decision_no: decNo, issue_date: issueDate, term_label, signer, title
                });
                this.downloadWordBlob(blob, `QD_KienToan_${decNo.replace(/[^a-zA-Z0-9-]/g, "_")}_${targetUnits.length}_DonVi.doc`);
            }

            this.selectedOrgIds.clear();
            DataService.addLog(actor, "Ban hành QĐ kiện toàn chung theo lô", `${decNo} áp dụng cho ${targetUnits.length} đơn vị`);
            ToChucApp.closeModal("tc-modal-batch-decision");
            if (missingColsWarn) {
              UI.toast(`Đã áp số ${decNo} cho ${targetUnits.length} đơn vị! (Chưa lưu được nhãn QĐ chung vì Supabase chưa chạy SQL thêm 5 cột).`, "warning");
          } else if (regErrorMsg) {
              UI.toast(`Đã áp số ${decNo} cho ${targetUnits.length} đơn vị, nhưng chưa ghi được sang Sổ Tham mưu: ${regErrorMsg}`, "warning");
          } else {
              UI.toast(`Đã áp dụng số ${decNo} cho ${targetUnits.length} đơn vị${addedToRegistry ? " và ghi 01 dòng vào Sổ vào số Tham mưu" : " (số đã có sẵn trong Sổ Tham mưu)"}!`, "success");
          }
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi ban hành QĐ chung: " + err.message, "error");
        } finally {
            btn.disabled = false;
        }
    },

    // =========================================================================
    // TAB 3: XEM DANH SÁCH BCH & CHỈNH SỬA 21 CHỈ TIÊU THỐNG KÊ TỪNG ĐƠN VỊ
    // =========================================================================
    openBoardDetailModal(id) {
        const u = this._getOrgUnits().find(x => x.id === id);
        if (!u) return;
        const board = Array.isArray(u.board_members) ? u.board_members : [];
        if (!document.getElementById("tc-modal-board-view")) {
            const w = document.createElement("div");
            w.innerHTML = `
            <div id="tc-modal-board-view" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
                <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                    <div class="bg-[#0F766E] px-5 py-3.5 text-white flex items-center justify-between">
                        <h3 id="tc-bv-title" class="font-extrabold text-sm"></h3>
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-board-view')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                    <div id="tc-bv-body" class="p-4 max-h-[70vh] overflow-y-auto"></div>
                    <div class="px-4 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-board-view')" class="px-4 py-1.5 rounded-xl bg-slate-200 text-slate-700 text-xs font-bold">Đóng</button>
                    </div>
                </div>
            </div>`;
            document.body.appendChild(w);
        }
        document.getElementById("tc-bv-title").textContent = `Ban Chấp hành / BCN — ${u.name} (${board.length} đ/c)`;
        document.getElementById("tc-bv-body").innerHTML = board.length === 0
            ? `<div class="py-6 text-center text-xs text-slate-400 italic">Chưa nhập danh sách BCH / BCN cho đơn vị này.</div>`
            : `<table class="w-full text-left border-collapse text-xs">
                <thead><tr class="bg-slate-50 text-slate-500 uppercase text-[10.5px] border-b border-slate-200"><th class="py-2 px-2.5 text-center w-10">#</th><th class="py-2 px-2.5">Chức vụ</th><th class="py-2 px-2.5">Họ và tên</th><th class="py-2 px-2.5">Liên hệ</th></tr></thead>
                <tbody class="divide-y divide-slate-100">
                    ${board.map((m, i) => `<tr><td class="py-2 px-2.5 text-center text-slate-400">${i + 1}</td><td class="py-2 px-2.5 font-bold text-[#0F766E]">${this.esc(m.role || "Ủy viên")}</td><td class="py-2 px-2.5 font-extrabold text-slate-800">${this.esc(m.fullName || "")}</td><td class="py-2 px-2.5 text-slate-500">${this.esc(m.phone || m.contact || "—")}</td></tr>`).join("")}
                </tbody>
               </table>`;
        document.getElementById("tc-modal-board-view").classList.remove("hidden");
    },

    ensureOrgStatsModal() {
        if (document.getElementById("tc-modal-org-stats")) return;
        const fieldInput = (f) => `
            <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-0.5">${f.label}</label>
                <input id="tc-st-${f.key}" type="number" min="0" value="0" oninput="ToChucUxUpgrade.refreshStatsLiveCheck()" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800">
            </div>`;
        const grpHtml = (title, colorCls, gKey) => `
            <div class="border border-slate-200 rounded-xl p-3 bg-slate-50/60">
                <div class="text-[11px] font-extrabold uppercase tracking-wide ${colorCls} mb-2">${title}</div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">${this.STATS_FIELDS.filter(f => f.group === gKey).map(fieldInput).join("")}</div>
            </div>`;

        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <div id="tc-modal-org-stats" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 my-auto">
                <div class="bg-indigo-700 px-5 py-3.5 text-white flex items-center justify-between">
                    <div>
                        <h3 id="tc-st-modal-title" class="font-extrabold text-sm sm:text-base"><i class="fa-solid fa-chart-column text-amber-300 mr-1.5"></i>Số liệu 21 chỉ tiêu Đoàn viên</h3>
                        <p class="text-[11px] text-indigo-100 mt-0.5">Chuẩn theo Phụ lục THỐNG KÊ SỐ LIỆU.xlsx (tự động cập nhật Tổng quân số)</p>
                    </div>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-org-stats')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="ToChucUxUpgrade.handleSaveOrgStats(event)" class="p-4 sm:p-5 space-y-3 max-h-[82vh] overflow-y-auto">
                    <div id="tc-st-live-check" class="flex flex-wrap gap-1.5 text-[11px] font-bold"></div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-blue-50/70 border border-blue-200 rounded-xl p-3">
                        <div>
                            <label class="block text-[11px] font-extrabold text-[#005BAA] uppercase mb-1">1. Tổng số đoàn viên *</label>
                            <input id="tc-st-tong" type="number" min="0" value="0" oninput="ToChucUxUpgrade.refreshStatsLiveCheck()" class="w-full border-2 border-blue-300 bg-white rounded-xl px-3 py-1.5 text-sm font-black text-[#005BAA]">
                        </div>
                        <div>
                            <label class="block text-[11px] font-extrabold text-slate-600 uppercase mb-1">Kỳ thống kê</label>
                            <input id="tc-st-period" type="text" placeholder="VD: Quý IV/2026" class="w-full border border-slate-300 bg-white rounded-xl px-3 py-1.5 text-xs font-bold">
                        </div>
                    </div>
                    ${grpHtml("2. Giới tính", "text-emerald-700", "gt")}
                    ${grpHtml("3. Đối tượng đặc thù & Đảng viên", "text-rose-700", "dt")}
                    ${grpHtml("4. Phân bố Độ tuổi", "text-[#005BAA]", "age")}
                    ${grpHtml("5. Trình độ học vấn", "text-indigo-700", "edu")}
                    ${grpHtml("6. Trình độ Lý luận chính trị (LLCT)", "text-amber-700", "pol")}
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ToChucApp.closeModal('tc-modal-org-stats')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button id="tc-st-submit" type="submit" class="px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold shadow">
                            <i class="fa-solid fa-floppy-disk mr-1"></i>Lưu 21 chỉ tiêu
                        </button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    openOrgStatsModal(orgId) {
        const u = this._getOrgUnits().find(x => x.id === orgId);
        if (!u) return;
        this._activeStatsOrgId = orgId;
        this.ensureOrgStatsModal();

        document.getElementById("tc-st-modal-title").innerHTML = `<i class="fa-solid fa-chart-column text-amber-300 mr-1.5"></i>21 chỉ tiêu Đoàn viên — ${this.esc(u.name)}`;
        const detail = (u.stats_detail && typeof u.stats_detail === "object") ? u.stats_detail : {};
        this.STATS_FIELDS.forEach(f => {
            const el = document.getElementById(`tc-st-${f.key}`);
            if (!el) return;
            if (f.key === "tong") el.value = detail.tong !== undefined ? this._num(detail.tong) : this._num(u.member_count);
            else el.value = this._num(detail[f.key]);
        });
        document.getElementById("tc-st-period").value = u.stats_period || "Quý IV/2026";
        this.refreshStatsLiveCheck();
        document.getElementById("tc-modal-org-stats").classList.remove("hidden");
    },

    refreshStatsLiveCheck() {
        const s = {};
        this.STATS_FIELDS.forEach(f => {
            s[f.key] = this._num(document.getElementById(`tc-st-${f.key}`)?.value);
        });
        const c = this.checkStatsDiscrepancy(s, s.tong);
        const pill = (lbl, val) => {
            if (val === 0 && c.tong > 0) return `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">${lbl}: 0/${c.tong}</span>`;
            if (val === c.tong) return `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800"><i class="fa-solid fa-check mr-1"></i>${lbl}: ${val}/${c.tong}</span>`;
            if (val > c.tong) return `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800"><i class="fa-solid fa-triangle-exclamation mr-1"></i>${lbl}: ${val} lớn hơn ${c.tong}</span>`;
            return `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">${lbl}: ${val}/${c.tong} (Thiếu)</span>`;
        };
        const box = document.getElementById("tc-st-live-check");
        if (box) {
            box.innerHTML = pill("Nam+Nữ", c.gtSum) + pill("Độ tuổi", c.ageSum) + pill("Học vấn", c.eduSum) + pill("LLCT", c.polSum);
        }
    },

    async handleSaveOrgStats(e) {
        e.preventDefault();
        const id = this._activeStatsOrgId;
        if (!id) return;
        const stats = {};
        this.STATS_FIELDS.forEach(f => {
            stats[f.key] = this._num(document.getElementById(`tc-st-${f.key}`)?.value);
        });
        const period = document.getElementById("tc-st-period").value.trim() || "Quý IV/2026";
        const actor = ModuleApp.currentUser?.fullName || "Cán bộ Tổ chức";
        const btn = document.getElementById("tc-st-submit");
        btn.disabled = true;

        try {
            await ToChucService._request(`tc_org_units?id=eq.${id}`, {
                method: "PATCH",
                body: JSON.stringify({
                    member_count: stats.tong,
                    stats_detail: stats,
                    stats_period: period,
                    stats_updated_at: new Date().toISOString(),
                    updated_by: actor,
                    updated_at: new Date().toISOString()
                })
            });
            ToChucApp.closeModal("tc-modal-org-stats");
            DataService.addLog(actor, "Cập nhật 21 chỉ tiêu thống kê", `${this._getOrgUnits().find(x => x.id === id)?.name || id} (Tổng: ${stats.tong})`);
            UI.toast("Đã lưu đầy đủ 21 chỉ tiêu thống kê & cập nhật quân số!", "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            if (this._isMissingColumnError(err)) {
                UI.toast("Supabase chưa có cột stats_detail. Đồng chí chạy câu SQL ALTER TABLE thêm 5 cột trước khi lưu nhé!", "error");
            } else {
                UI.toast("Lỗi lưu số liệu: " + err.message, "error");
            }
        } finally {
            btn.disabled = false;
        }
    },

    // =========================================================================
    // NHẬP TỆP THỐNG KÊ SỐ LIỆU.xlsx (SHEET TCCB & KIỂM TRA LỆCH)
    // =========================================================================
    async _ensureXLSXLib() {
        if (typeof XLSX !== "undefined") return true;
        return new Promise((resolve, reject) => {
            const s = document.createElement("script");
            s.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
            s.onload = () => resolve(true);
            s.onerror = () => reject(new Error("Không tải được thư viện đọc Excel (SheetJS). Kiểm tra kết nối mạng!"));
            document.head.appendChild(s);
        });
    },

    ensureStatsImportModal() {
        if (document.getElementById("tc-modal-stats-import")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <div id="tc-modal-stats-import" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden border border-slate-200 my-auto">
                <div class="bg-gradient-to-r from-indigo-700 to-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <div>
                        <h3 class="font-extrabold text-sm sm:text-base"><i class="fa-solid fa-file-excel text-emerald-300 mr-1.5"></i>Nhập tệp THỐNG KÊ SỐ LIỆU.xlsx (21 chỉ tiêu)</h3>
                        <p class="text-[11px] text-indigo-100 mt-0.5">Tự đọc sheet TCCB, khớp 1-1 với danh sách Chi đoàn & cảnh báo các dòng trống/lệch tổng trước khi lưu.</p>
                    </div>
                    <button type="button" onclick="ToChucApp.closeModal('tc-modal-stats-import')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <div class="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                        <div class="sm:col-span-7">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Chọn tệp Excel thống kê (.xlsx / .xls) *</label>
                            <input id="tc-si-file" type="file" accept=".xlsx,.xls" onchange="ToChucUxUpgrade.handlePreviewStatsExcel(event)" class="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 cursor-pointer">
                        </div>
                        <div class="sm:col-span-5">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Kỳ thống kê lưu kèm</label>
                            <input id="tc-si-period" type="text" value="Quý IV/2026" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>
                    <div id="tc-si-preview" class="text-xs text-slate-500 border border-dashed border-slate-300 rounded-xl p-6 text-center bg-slate-50/50">
                        Chọn tệp <strong>THỐNG KÊ SỐ LIỆU.xlsx</strong> ở trên để hệ thống đọc thử và rà soát độ khớp dữ liệu.
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <label class="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                            <input id="tc-si-create-missing" type="checkbox" class="w-4 h-4 accent-indigo-700">
                            <span>Tự tạo thêm đơn vị mới nếu chưa có trong Tab 3</span>
                        </label>
                        <div class="flex gap-2">
                            <button type="button" onclick="ToChucApp.closeModal('tc-modal-stats-import')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Đóng</button>
                            <button id="tc-si-commit" disabled type="button" onclick="ToChucUxUpgrade.commitStatsExcelImport()" class="px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 disabled:opacity-40 text-white text-xs font-extrabold shadow">
                                <i class="fa-solid fa-cloud-arrow-up mr-1"></i>Lưu vào hệ thống
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    openStatsImportModal() {
        this.ensureStatsImportModal();
        this._statsImportPreview = null;
        document.getElementById("tc-si-file").value = "";
        document.getElementById("tc-si-commit").disabled = true;
        document.getElementById("tc-si-preview").innerHTML = `Chọn tệp <strong>THỐNG KÊ SỐ LIỆU.xlsx</strong> ở trên để hệ thống đọc thử và rà soát độ khớp dữ liệu.`;
        document.getElementById("tc-modal-stats-import").classList.remove("hidden");
    },

    async handlePreviewStatsExcel(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        const previewEl = document.getElementById("tc-si-preview");
        previewEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1.5 text-indigo-600"></i>Đang đọc và rà soát tệp Excel...`;

        try {
            await this._ensureXLSXLib();
            const buf = await file.arrayBuffer();
            const wb = XLSX.read(buf, { type: "array" });
            const sheetName = wb.SheetNames.includes("TCCB") ? "TCCB" : wb.SheetNames[0];
            const ws = wb.Sheets[sheetName];
            const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });

            const orgUnits = this._getOrgUnits();
            const exactMap = new Map();
            const compactMap = new Map();
            orgUnits.forEach(u => {
                exactMap.set(this._norm(u.name), u);
                compactMap.set(this._compactKey(u.name), u);
            });

            const parsed = [];
            let started = false;
            for (let i = 0; i < rows.length; i++) {
                const r = rows[i];
                const rawName = String(r?.[0] ?? "").trim();
                if (!started) {
                    if ((String(r?.[1]).trim() === "1" && String(r?.[2]).trim() === "2") || /^Chi\s*đoàn/i.test(rawName)) {
                        started = true;
                        if (String(r?.[1]).trim() === "1") continue;
                    } else {
                        continue;
                    }
                }
                if (!rawName) continue;
                if (/^tổng(\s+cộng)?$/i.test(rawName)) break;

                const stats = {};
                this.STATS_FIELDS.forEach(f => {
                    stats[f.key] = this._num(r?.[f.col]);
                });

                let matched = exactMap.get(this._norm(rawName)) || compactMap.get(this._compactKey(rawName)) || null;
                let fuzzyNote = "";
                if (!matched && /B1VBC24/i.test(rawName)) {
                    matched = exactMap.get(this._norm("B1VB2C24")) || compactMap.get(this._compactKey("B1VB2C24")) || null;
                    if (matched) fuzzyNote = `Ghép mềm với ${matched.name}`;
                }

                const check = this.checkStatsDiscrepancy(stats, stats.tong);
                parsed.push({ rawName, stats, matched, fuzzyNote, check });
            }

            if (!parsed.length) {
                previewEl.innerHTML = `<div class="text-rose-600 font-bold">Không tìm thấy dòng dữ liệu đơn vị nào trong sheet "${this.esc(sheetName)}".</div>`;
                document.getElementById("tc-si-commit").disabled = true;
                return;
            }

            const matchedCnt = parsed.filter(p => p.matched).length;
            const unmatched = parsed.filter(p => !p.matched);
            const missingTotal = parsed.filter(p => p.stats.tong === 0);
            const discrepant = parsed.filter(p => p.check.hasIssue);
            const totalMembers = parsed.reduce((acc, p) => acc + p.stats.tong, 0);

            this._statsImportPreview = { sheetName, parsed };
            document.getElementById("tc-si-commit").disabled = false;
            document.getElementById("tc-si-commit").innerHTML = `<i class="fa-solid fa-cloud-arrow-up mr-1"></i>Cập nhật ${matchedCnt} đơn vị khớp`;

            previewEl.innerHTML = `
            <div class="text-left space-y-3">
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div class="bg-blue-50 border border-blue-200 rounded-xl p-2.5"><div class="text-[10px] font-bold text-[#005BAA] uppercase">Đọc được (${this.esc(sheetName)})</div><div class="text-lg font-black text-[#005BAA]">${parsed.length} đơn vị</div><div class="text-[10.5px] text-slate-500">Tổng: <strong>${totalMembers.toLocaleString("vi-VN")}</strong> ĐV</div></div>
                    <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5"><div class="text-[10px] font-bold text-emerald-700 uppercase">Khớp sẵn Tab 3</div><div class="text-lg font-black text-emerald-700">${matchedCnt}</div><div class="text-[10.5px] text-slate-500">${unmatched.length ? `${unmatched.length} chưa có trên web` : "Khớp toàn bộ!"}</div></div>
                    <div class="bg-amber-50 border border-amber-200 rounded-xl p-2.5"><div class="text-[10px] font-bold text-amber-800 uppercase">Trống tổng ĐV</div><div class="text-lg font-black text-amber-700">${missingTotal.length}</div><div class="text-[10.5px] text-slate-500">Ô cột B đang trống / 0</div></div>
                    <div class="bg-rose-50 border border-rose-200 rounded-xl p-2.5"><div class="text-[10px] font-bold text-rose-700 uppercase">Lệch tổng thành phần</div><div class="text-lg font-black text-rose-700">${discrepant.length}</div><div class="text-[10.5px] text-slate-500">Cần nhắc đơn vị rà lại</div></div>
                </div>

                ${discrepant.length ? `
                <details class="bg-rose-50/70 border border-rose-200 rounded-xl p-3">
                    <summary class="cursor-pointer font-extrabold text-rose-800 text-xs">Xem chi tiết ${discrepant.length} dòng có số liệu lệch tổng (vẫn cho phép nạp để rà soát sau)</summary>
                    <div class="mt-2 max-h-40 overflow-y-auto space-y-1 text-[11px]">
                        ${discrepant.map(d => `<div class="flex justify-between gap-2 border-b border-rose-100 pb-1"><strong>${this.esc(d.rawName)}</strong><span class="text-rose-700">${this.esc(d.check.issues.join(" • "))}</span></div>`).join("")}
                    </div>
                </details>` : ""}

                ${unmatched.length ? `
                <div class="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-900">
                    <strong>${unmatched.length} đơn vị chưa có trong Tab 3:</strong> ${this.esc(unmatched.slice(0, 12).map(u => u.rawName).join(", "))}${unmatched.length > 12 ? "..." : ""}.
                </div>` : ""}

                <div class="max-h-52 overflow-y-auto border border-slate-200 rounded-xl bg-white">
                    <table class="w-full text-left border-collapse text-[11px]">
                        <thead class="bg-slate-50 sticky top-0 text-slate-500 uppercase font-extrabold border-b border-slate-200">
                            <tr><th class="px-2.5 py-2">Đơn vị (Excel)</th><th class="px-2.5 py-2 text-center">Tổng</th><th class="px-2.5 py-2 text-center">Nam/Nữ</th><th class="px-2.5 py-2 text-center">ĐV-Đ</th><th class="px-2.5 py-2">Trạng thái khớp</th></tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            ${parsed.slice(0, 130).map(p => `
                                <tr>
                                    <td class="px-2.5 py-1.5 font-bold text-slate-800">${this.esc(p.rawName)}</td>
                                    <td class="px-2.5 py-1.5 text-center font-black">${p.stats.tong || "—"}</td>
                                    <td class="px-2.5 py-1.5 text-center text-slate-600">${p.stats.nam}/${p.stats.nu}</td>
                                    <td class="px-2.5 py-1.5 text-center text-slate-600">${p.stats.dangvien}</td>
                                    <td class="px-2.5 py-1.5">
                                        ${p.matched ? `<span class="text-emerald-700 font-bold">✓ Khớp${p.fuzzyNote ? ` (${this.esc(p.fuzzyNote)})` : ""}</span>` : `<span class="text-amber-700 font-bold">Chưa có</span>`}
                                        ${p.check.hasIssue ? `<span class="ml-1 text-rose-600 font-bold">• Lệch</span>` : ""}
                                    </td>
                                </tr>`).join("")}
                        </tbody>
                    </table>
                </div>
            </div>`;
        } catch (err) {
            previewEl.innerHTML = `<div class="text-rose-600 font-bold">Lỗi đọc tệp Excel: ${this.esc(err.message)}</div>`;
            document.getElementById("tc-si-commit").disabled = true;
        }
    },

    async commitStatsExcelImport() {
        const preview = this._statsImportPreview;
        if (!preview || !preview.parsed?.length) return;
        const period = document.getElementById("tc-si-period").value.trim() || "Quý IV/2026";
        const createMissing = document.getElementById("tc-si-create-missing").checked;
        const actor = ModuleApp.currentUser?.fullName || "Cán bộ Tổ chức";
        const nowIso = new Date().toISOString();
        const btn = document.getElementById("tc-si-commit");
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang lưu lên Supabase...`;

        try {
            const matched = preview.parsed.filter(p => p.matched);
            const missing = preview.parsed.filter(p => !p.matched);
            let updatedCnt = 0;
            let createdCnt = 0;

            for (let i = 0; i < matched.length; i += 10) {
                const chunk = matched.slice(i, i + 10);
                await Promise.all(chunk.map(p =>
                    ToChucService._request(`tc_org_units?id=eq.${p.matched.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({
                            member_count: p.stats.tong,
                            stats_detail: p.stats,
                            stats_period: period,
                            stats_updated_at: nowIso,
                            updated_by: actor,
                            updated_at: nowIso
                        })
                    })
                ));
                updatedCnt += chunk.length;
            }

            if (createMissing && missing.length) {
                const newRows = missing.map(p => ({
                    org_type: /^Chi\s*đoàn/i.test(p.rawName) ? "chi-doan-cb" : "chi-doan-hv",
                    name: p.rawName,
                    parent_name: "",
                    status: "Đang hoạt động",
                    member_count: p.stats.tong,
                    stats_detail: p.stats,
                    stats_period: period,
                    stats_updated_at: nowIso,
                    board_members: [],
                    created_by: actor,
                    updated_by: actor
                }));
                for (let i = 0; i < newRows.length; i += 50) {
                    const chunk = newRows.slice(i, i + 50);
                    await ToChucService._request("tc_org_units", {
                        method: "POST",
                        headers: { "Prefer": "return=minimal" },
                        body: JSON.stringify(chunk)
                    });
                    createdCnt += chunk.length;
                }
            }

            ToChucApp.closeModal("tc-modal-stats-import");
            DataService.addLog(actor, "Nhập thống kê 21 chỉ tiêu Excel", `Cập nhật ${updatedCnt} đơn vị${createdCnt ? `, tạo mới ${createdCnt}` : ""} (${period})`);
            UI.toast(`Đã nhập 21 chỉ tiêu cho ${updatedCnt} đơn vị${createdCnt ? ` và thêm mới ${createdCnt} đơn vị` : ""}!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            if (this._isMissingColumnError(err)) {
                UI.toast("Supabase chưa có cột stats_detail. Đồng chí chạy câu SQL ALTER TABLE thêm 5 cột trước khi nạp file nhé!", "error");
            } else {
                UI.toast("Lỗi lưu thống kê: " + err.message, "error");
            }
        } finally {
            btn.disabled = false;
            btn.innerHTML = `<i class="fa-solid fa-cloud-arrow-up mr-1"></i>Lưu vào hệ thống`;
        }
    },

    // =========================================================================
    // TAB 3: TỰ ĐỘNG BẮT HÀNH ĐỘNG GỐC & RENDER BẢNG MỚI
    // =========================================================================
    _captureNativeOrgDom(body) {
        const actions = new Map();
        const uuidRe = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

        const btns = [...body.querySelectorAll("button")];
        const findBtn = (re) => btns.find(b => re.test((b.textContent || "").trim()));
        const btnImport = findBtn(/nhập\s*ds/i);
        const btnAdd = findBtn(/thêm\s*tổ\s*chức/i);
        const btnCard = findBtn(/^thẻ$/i);

        this._nativeToolbar = {
            importAttr: btnImport?.getAttribute("onclick") || null,
            importFn: btnImport?.onclick || null,
            addAttr: btnAdd?.getAttribute("onclick") || null,
            addFn: btnAdd?.onclick || null,
            cardAttr: btnCard?.getAttribute("onclick") || null,
            cardFn: btnCard?.onclick || null
        };

        body.querySelectorAll("tbody tr").forEach(tr => {
            const m = tr.innerHTML.match(uuidRe);
            if (!m) return;
            const id = m[0];
            const rowBtns = [...tr.querySelectorAll("button")];
            const map = {};
            rowBtns.forEach(b => {
                const txt = (b.textContent || "").trim();
                const ttl = (b.title || "").trim();
                const html = b.innerHTML || "";
                const entry = { attr: b.getAttribute("onclick") || null, fn: b.onclick || null };
                if (/ra\s*qđ/i.test(txt)) map.issue = entry;
                else if (/fa-file-word/i.test(html) || /word|xuất/i.test(ttl)) map.word = entry;
                else if (/fa-clock-rotate-left|fa-history/i.test(html) || /lịch\s*sử/i.test(ttl)) map.hist = entry;
                else if (/fa-pen/i.test(html) || /sửa/i.test(ttl)) map.edit = entry;
                else if (/fa-trash/i.test(html) || /xóa/i.test(ttl)) map.del = entry;
            });
            actions.set(id, map);
        });
        this._nativeOrgActions = actions;
    },

    runNativeToolbarAction(key) {
        const attr = this._nativeToolbar[`${key}Attr`];
        const fn = this._nativeToolbar[`${key}Fn`];
        if (attr) {
            try { (new Function(attr))(); return; } catch {}
        }
        if (typeof fn === "function") { fn(); return; }
        if (key === "import" && typeof ToChucStage2Import !== "undefined" && ToChucStage2Import.openModal) {
            ToChucStage2Import.openModal(); return;
        }
        if (key === "add" && typeof ToChucStage2 !== "undefined" && ToChucStage2.openOrgModal) {
            ToChucStage2.openOrgModal(); return;
        }
        UI.toast("Không tìm thấy hộp thoại gốc tương ứng.", "info");
    },

    runNativeRowAction(id, kind) {
        const entry = this._nativeOrgActions.get(id)?.[kind];
        if (entry?.attr) {
            try { (new Function(entry.attr))(); return; } catch {}
        }
        if (typeof entry?.fn === "function") { entry.fn(); return; }
        if (kind === "del") { this.softDeleteSingleOrg(id); return; }
        if (kind === "issue") { this.openBatchDecisionModal([id]); return; }
        if (kind === "word") {
            const u = this._getOrgUnits().find(x => x.id === id);
            if (u) this.downloadWordBlob(this.buildBatchAppendixWordBlob([u], { decision_no: u.decision_no || "", term_label: u.term_label || "2026 - 2027" }), `PhuLuc_${u.name}.doc`);
            return;
        }
        UI.toast("Hãy chuyển sang chế độ Thẻ để mở hộp thoại gốc hoặc gửi file to-chuc-stage2.js để gắn trực tiếp.", "info");
    },

    getFilteredOrgs() {
        const all = this._getOrgUnits();
        const q = this.orgSearch.trim().toLowerCase();

        const filtered = all.filter(u => {
            if (this.orgFilterType === "expiring") {
                if (!this._isOrgNeedingConsolidation(u)) return false;
            } else if (this.orgFilterType !== "all" && u.org_type !== this.orgFilterType) {
                return false;
            }

            if (this.orgFilterCohort !== "all" && this._detectCohort(u) !== this.orgFilterCohort) return false;

            const hasHead = !this._hasMissingHead(u);
            const hasDec = Boolean(String(u.decision_no || "").trim());
            if (this.orgFilterKienToan === "du-kien-toan" && !(hasHead && hasDec)) return false;
            if (this.orgFilterKienToan === "thieu-bi-thu" && hasHead) return false;
            if (this.orgFilterKienToan === "chua-co-qd" && hasDec) return false;
            if (this.orgFilterKienToan === "qd-chung" && u.decision_scope !== "batch") return false;
            if (this.orgFilterKienToan === "qd-rieng" && (!hasDec || u.decision_scope === "batch")) return false;

            const stCheck = this.checkStatsDiscrepancy(u.stats_detail, u.member_count);
            if (this.orgFilterStats === "co-so-lieu" && stCheck.tong <= 0) return false;
            if (this.orgFilterStats === "chua-co-so-lieu" && stCheck.tong > 0) return false;
            if (this.orgFilterStats === "lech-tong" && !stCheck.hasIssue) return false;

            if (q) {
                const boardTxt = (Array.isArray(u.board_members) ? u.board_members : []).map(m => `${m.role || ""} ${m.fullName || ""}`).join(" ");
                const hay = `${u.name || ""} ${u.parent_name || ""} ${u.decision_no || ""} ${u.term_label || ""} ${this._detectCohort(u)} ${boardTxt}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        filtered.sort((a, b) => {
            if (this.orgSort === "name_asc") return String(a.name || "").localeCompare(String(b.name || ""), "vi", { numeric: true, sensitivity: "base" });
            if (this.orgSort === "name_desc") return String(b.name || "").localeCompare(String(a.name || ""), "vi", { numeric: true, sensitivity: "base" });
            if (this.orgSort === "members_desc") return this._num(b.member_count) - this._num(a.member_count);
            if (this.orgSort === "members_asc") return this._num(a.member_count) - this._num(b.member_count);
            if (this.orgSort === "dec_desc") return this._decisionSeqNum(b.decision_no) - this._decisionSeqNum(a.decision_no);
            if (this.orgSort === "dec_asc") return this._decisionSeqNum(a.decision_no) - this._decisionSeqNum(b.decision_no);
            if (this.orgSort === "updated_desc") return String(b.updated_at || "").localeCompare(String(a.updated_at || ""));
            return 0;
        });

        return filtered;
    },

    resetOrgFilters() {
        this.orgFilterType = "all";
        this.orgFilterCohort = "all";
        this.orgFilterKienToan = "all";
        this.orgFilterStats = "all";
        this.orgSearch = "";
        this.orgSort = "name_asc";
        this.orgPage = 1;
        ToChucApp.renderActiveContent();
    },

    toggleOrgSortCol(field) {
        const cur = this.orgSort;
        if (field === "name") this.orgSort = cur === "name_asc" ? "name_desc" : "name_asc";
        else if (field === "members") this.orgSort = cur === "members_desc" ? "members_asc" : "members_desc";
        else if (field === "dec") this.orgSort = cur === "dec_desc" ? "dec_asc" : "dec_desc";
        ToChucApp.renderActiveContent();
    },

    _sortIcon(field) {
        if (field === "name") return this.orgSort === "name_asc" ? "↑" : this.orgSort === "name_desc" ? "↓" : "↕";
        if (field === "members") return this.orgSort === "members_desc" ? "↓" : this.orgSort === "members_asc" ? "↑" : "↕";
        if (field === "dec") return this.orgSort === "dec_desc" ? "↓" : this.orgSort === "dec_asc" ? "↑" : "↕";
        return "↕";
    },

    renderEnhancedOrgsTab(body) {
        const all = this._getOrgUnits();
        if (this.orgViewMode === "card") {
            const bar = document.createElement("div");
            bar.className = "mb-3 flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs";
            bar.innerHTML = `
                <span class="text-slate-600 font-semibold">Đang xem chế độ <strong>Thẻ</strong> gốc (${all.length} tổ chức).</span>
                <button type="button" onclick="ToChucUxUpgrade.orgViewMode='table'; ToChucApp.renderActiveContent()" class="px-3 py-1.5 rounded-lg bg-[#0F766E] text-white font-extrabold">
                    <i class="fa-solid fa-table-list mr-1"></i>Quay lại Bảng nâng cấp (Có lọc, phân trang & Xóa nhiều)
                </button>`;
            body.insertBefore(bar, body.firstChild);
            return;
        }

        const cohorts = [...new Set(all.map(u => this._detectCohort(u)))].sort((a, b) => a.localeCompare(b, "vi", { numeric: true }));
        const filtered = this.getFilteredOrgs();
        const isLead = ToChucApp.canLeadAction();

        const allIdSet = new Set(all.map(u => u.id));
        [...this.selectedOrgIds].forEach(id => { if (!allIdSet.has(id)) this.selectedOrgIds.delete(id); });

        const isAllSize = this.orgPageSize === "all" || Number(this.orgPageSize) <= 0;
        const sizeNum = isAllSize ? Math.max(1, filtered.length) : (Number(this.orgPageSize) || 20);
        const totalPages = isAllSize ? 1 : Math.max(1, Math.ceil(filtered.length / sizeNum));
        if (this.orgPage > totalPages) this.orgPage = totalPages;
        const start = (this.orgPage - 1) * sizeNum;
        const pageItems = filtered.slice(start, start + sizeNum);

        this._lastOrgPageIds = pageItems.map(u => u.id);
        this._lastOrgFilteredIds = filtered.map(u => u.id);
        const allPageChecked = pageItems.length > 0 && pageItems.every(u => this.selectedOrgIds.has(u.id));
        const selectedCount = this.selectedOrgIds.size;

        const totalBch = all.reduce((acc, u) => acc + (Array.isArray(u.board_members) ? u.board_members.length : 0), 0);
        const totalMembers = all.reduce((acc, u) => acc + this._num(u.member_count), 0);
        const needCount = all.filter(u => this._isOrgNeedingConsolidation(u)).length;
        const discrepantCount = all.filter(u => this.checkStatsDiscrepancy(u.stats_detail, u.member_count).hasIssue).length;

        const cntType = (t) => t === "all" ? all.length : t === "expiring" ? needCount : all.filter(u => u.org_type === t).length;
        const hasAnyFilter = this.orgFilterType !== "all" || this.orgFilterCohort !== "all" || this.orgFilterKienToan !== "all" || this.orgFilterStats !== "all" || this.orgSearch.trim() !== "";

        const rowsHtml = pageItems.length === 0
            ? `<tr><td colspan="7" class="py-12 text-center text-sm text-slate-400 italic">Không có tổ chức / Chi đoàn nào khớp điều kiện lọc hiện tại.</td></tr>`
            : pageItems.map((u, idx) => {
                const stt = start + idx + 1;
                const tInfo = this.ORG_TYPE_LABELS[u.org_type] || { label: "Chi đoàn", cls: "bg-slate-100 text-slate-700 border-slate-200" };
                const cohort = this._detectCohort(u);
                const head = this._getBoardHead(u);
                const board = Array.isArray(u.board_members) ? u.board_members : [];
                const decFormatted = this._formatDecisionNo(u.decision_no);
                const isBatch = u.decision_scope === "batch";
                const statsCheck = this.checkStatsDiscrepancy(u.stats_detail, u.member_count);
                const sd = (u.stats_detail && typeof u.stats_detail === "object") ? u.stats_detail : null;
                const isChecked = this.selectedOrgIds.has(u.id);

                return `
                <tr class="border-b border-slate-100 even:bg-slate-50/50 hover:bg-teal-50/35 transition ${isChecked ? "!bg-rose-50/50" : ""}">
                    <td class="py-3 px-2.5 text-center align-middle">
                        <div class="flex items-center justify-center gap-1.5">
                            ${isLead ? `<input type="checkbox" ${isChecked ? "checked" : ""} onchange="ToChucUxUpgrade.toggleRowSelect('org', '${u.id}', this.checked)" class="w-4 h-4 accent-rose-600 rounded cursor-pointer">` : ""}
                            <span class="text-xs font-bold text-slate-400">${stt}</span>
                        </div>
                    </td>
                    <td class="py-3 px-3 align-middle">
                        <div class="text-sm font-extrabold text-slate-900 leading-snug">${this.esc(u.name)}</div>
                        <div class="flex flex-wrap items-center gap-1.5 mt-1">
                            <span class="text-[11px] font-bold px-2 py-0.5 rounded-md border ${tInfo.cls}">${tInfo.label}</span>
                            ${cohort && cohort !== tInfo.label ? `<span class="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">${this.esc(cohort)}</span>` : ""}
                        </div>
                        ${u.parent_name ? `<div class="text-[11px] text-slate-500 mt-0.5 truncate"><i class="fa-solid fa-sitemap text-slate-400 mr-1"></i>${this.esc(u.parent_name)}</div>` : ""}
                    </td>
                    <td class="py-3 px-3 align-middle">
                        ${head && String(head.fullName || "").trim()
                            ? `<div class="text-sm font-semibold text-slate-800">${this.esc(head.fullName)}</div>
                               <div class="text-[11px] text-slate-500">${this.esc(head.role || "Bí thư")}${head.phone ? ` • ${this.esc(head.phone)}` : ""}</div>`
                            : `<span class="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg"><i class="fa-solid fa-triangle-exclamation"></i>Chưa có Bí thư</span>`}
                    </td>
                    <td class="py-3 px-3 align-middle">
                        ${board.length > 0
                            ? `<button type="button" onclick="ToChucUxUpgrade.openBoardDetailModal('${u.id}')" class="inline-flex items-center gap-1.5 text-xs font-bold text-[#005BAA] bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1.5 rounded-lg transition">
                                    <i class="fa-solid fa-users"></i>Xem đủ ${board.length} đ/c
                               </button>`
                            : `<span class="text-xs italic text-slate-400">Chưa nhập BCH</span>`}
                    </td>
                    <td class="py-3 px-3 align-middle">
                        ${decFormatted
                            ? `<div class="flex flex-wrap items-center gap-1">
                                   <span class="font-mono text-xs font-black text-[#005BAA] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">${this.esc(decFormatted)}</span>
                                   ${isBatch ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800">QĐ chung</span>` : ""}
                               </div>
                               ${u.term_label ? `<div class="text-[11px] text-slate-500 mt-1">NK: <strong>${this.esc(u.term_label)}</strong></div>` : ""}`
                            : `<span class="text-xs font-semibold text-slate-400">— Chưa có QĐ</span>`}
                    </td>
                    <td class="py-3 px-3 text-center align-middle">
                        <button type="button" onclick="ToChucUxUpgrade.openOrgStatsModal('${u.id}')" title="Bấm để xem / sửa 21 chỉ tiêu Đoàn viên" class="group inline-flex flex-col items-center">
                            <span class="text-base font-black ${statsCheck.tong > 0 ? "text-slate-900 group-hover:text-indigo-700" : "text-slate-400"}">${statsCheck.tong}</span>
                            ${sd && (this._num(sd.nam) + this._num(sd.nu) > 0)
                                ? `<span class="text-[10.5px] text-slate-500 whitespace-nowrap">${this._num(sd.nam)} nam • ${this._num(sd.nu)} nữ</span>`
                                : ""}
                            ${statsCheck.hasIssue
                                ? `<span class="text-[10px] font-bold text-rose-600 mt-0.5" title="${this.esc(statsCheck.issues.join(' | '))}"><i class="fa-solid fa-circle-exclamation mr-0.5"></i>Lệch tổng</span>`
                                : (sd && this._num(sd.dangvien) > 0 ? `<span class="text-[10.5px] text-teal-700 font-semibold">${this._num(sd.dangvien)} ĐV-Đ</span>` : "")}
                        </button>
                    </td>
                    <td class="py-3 px-2.5 text-right align-middle whitespace-nowrap">
                        <div class="inline-flex items-center justify-end gap-1">
                            ${isLead ? `<button type="button" onclick="ToChucUxUpgrade.runNativeRowAction('${u.id}', 'issue')" title="Ra QĐ riêng cho đơn vị này" class="px-2 py-1.5 rounded-lg bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-[11px] font-extrabold">Ra QĐ</button>` : ""}
                            <button type="button" onclick="ToChucUxUpgrade.openOrgStatsModal('${u.id}')" title="21 chỉ tiêu thống kê Đoàn viên" class="p-1.5 rounded-lg text-indigo-700 hover:bg-indigo-50 text-sm"><i class="fa-solid fa-chart-column"></i></button>
                            <button type="button" onclick="ToChucUxUpgrade.runNativeRowAction('${u.id}', 'word')" title="Xuất Word Phụ lục" class="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 text-sm"><i class="fa-solid fa-file-word"></i></button>
                            <button type="button" onclick="ToChucUxUpgrade.runNativeRowAction('${u.id}', 'hist')" title="Lịch sử kiện toàn" class="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 text-sm"><i class="fa-solid fa-clock-rotate-left"></i></button>
                            ${isLead ? `
                                <button type="button" onclick="ToChucUxUpgrade.runNativeRowAction('${u.id}', 'edit')" title="Sửa tổ chức / BCH" class="p-1.5 rounded-lg text-[#005BAA] hover:bg-blue-50 text-sm"><i class="fa-solid fa-pen-to-square"></i></button>
                                <button type="button" onclick="ToChucUxUpgrade.softDeleteSingleOrg('${u.id}')" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 text-sm"><i class="fa-solid fa-trash-can"></i></button>
                            ` : ""}
                        </div>
                    </td>
                </tr>`;
            }).join("");

        body.innerHTML = `
        <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span class="font-extrabold text-[#005BAA]">${all.length} tổ chức/CLB</span>
                    <span class="text-slate-300">|</span>
                    <span class="text-slate-600">BCH: <strong class="text-slate-800">${totalBch} đ/c</strong></span>
                    <span class="text-slate-300">|</span>
                    <span class="text-slate-600">Quân số: <strong class="text-emerald-700">${totalMembers.toLocaleString("vi-VN")} ĐV/TV</strong></span>
                    <span class="text-slate-300">|</span>
                    <span class="text-amber-700 font-bold">${needCount} cần kiện toàn</span>
                    ${discrepantCount > 0 ? `<span class="text-slate-300">|</span><button type="button" onclick="ToChucUxUpgrade.orgFilterStats='lech-tong'; ToChucUxUpgrade.orgPage=1; ToChucApp.renderActiveContent()" class="text-rose-600 font-bold hover:underline"><i class="fa-solid fa-triangle-exclamation mr-1"></i>${discrepantCount} lệch số liệu</button>` : ""}
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    <div class="inline-flex rounded-xl border border-slate-300 overflow-hidden bg-white">
                        <button type="button" class="px-2.5 py-1.5 text-xs font-extrabold bg-[#0F766E] text-white"><i class="fa-solid fa-table-list mr-1"></i>Bảng</button>
                        <button type="button" onclick="ToChucUxUpgrade.orgViewMode='card'; ToChucApp.renderActiveContent()" class="px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"><i class="fa-solid fa-grip mr-1"></i>Thẻ</button>
                    </div>
                    ${isLead ? `
                        <button type="button" onclick="ToChucUxUpgrade.openBatchDecisionModal()" class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-sm">
                            <i class="fa-solid fa-layer-group mr-1"></i>QĐ chung đợt
                        </button>` : ""}
                    <button type="button" onclick="ToChucUxUpgrade.openStatsImportModal()" class="px-3 py-1.5 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-extrabold">
                        <i class="fa-solid fa-file-excel mr-1"></i>Nhập Excel thống kê
                    </button>
                    <button type="button" onclick="ToChucUxUpgrade.runNativeToolbarAction('import')" class="px-3 py-1.5 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-extrabold">
                        <i class="fa-solid fa-file-import mr-1"></i>Nhập DS BCH
                    </button>
                    ${isLead ? `
                        <button type="button" onclick="ToChucUxUpgrade.runNativeToolbarAction('add')" class="px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] text-white text-xs font-extrabold shadow-sm">
                            <i class="fa-solid fa-plus mr-1"></i>Thêm tổ chức
                        </button>` : ""}
                </div>
            </div>

            <div class="flex flex-wrap items-center gap-1.5">
                ${[
                    { id: "all", label: "Tất cả" },
                    { id: "lien-chi-doan", label: "Liên chi đoàn" },
                    { id: "chi-doan-hv", label: "Chi đoàn Học viên" },
                    { id: "chi-doan-cb", label: "Chi đoàn Cán bộ" },
                    { id: "clb", label: "CLB trực thuộc" },
                    { id: "expiring", label: "Cần kiện toàn" }
                ].map(p => {
                    const active = this.orgFilterType === p.id;
                    return `<button type="button" onclick="ToChucUxUpgrade.orgFilterType='${p.id}'; ToChucUxUpgrade.orgPage=1; ToChucApp.renderActiveContent()"
                            class="px-3 py-1.5 rounded-xl text-xs font-bold transition ${active ? "bg-[#0F766E] text-white shadow-sm" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}">
                            ${p.label} <span class="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] ${active ? "bg-white/25 text-white" : "bg-white text-slate-600"}">${cntType(p.id)}</span>
                        </button>`;
                }).join("")}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 items-center">
                <select onchange="ToChucUxUpgrade.orgFilterCohort=this.value; ToChucUxUpgrade.orgPage=1; ToChucApp.renderActiveContent()" class="lg:col-span-2 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold bg-white">
                    <option value="all" ${this.orgFilterCohort === "all" ? "selected" : ""}>Tất cả Khóa / Hệ</option>
                    ${cohorts.map(c => `<option value="${this.esc(c)}" ${this.orgFilterCohort === c ? "selected" : ""}>${this.esc(c)}</option>`).join("")}
                </select>
                <select onchange="ToChucUxUpgrade.orgFilterKienToan=this.value; ToChucUxUpgrade.orgPage=1; ToChucApp.renderActiveContent()" class="lg:col-span-2 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold bg-white">
                    <option value="all" ${this.orgFilterKienToan === "all" ? "selected" : ""}>Mọi tình trạng QĐ</option>
                    <option value="du-kien-toan" ${this.orgFilterKienToan === "du-kien-toan" ? "selected" : ""}>Đủ Bí thư & Số QĐ</option>
                    <option value="thieu-bi-thu" ${this.orgFilterKienToan === "thieu-bi-thu" ? "selected" : ""}>Thiếu Bí thư</option>
                    <option value="chua-co-qd" ${this.orgFilterKienToan === "chua-co-qd" ? "selected" : ""}>Chưa có số QĐ</option>
                    <option value="qd-chung" ${this.orgFilterKienToan === "qd-chung" ? "selected" : ""}>QĐ chung đợt</option>
                    <option value="qd-rieng" ${this.orgFilterKienToan === "qd-rieng" ? "selected" : ""}>QĐ riêng lẻ</option>
                </select>
                <select onchange="ToChucUxUpgrade.orgFilterStats=this.value; ToChucUxUpgrade.orgPage=1; ToChucApp.renderActiveContent()" class="lg:col-span-2 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold bg-white">
                    <option value="all" ${this.orgFilterStats === "all" ? "selected" : ""}>Mọi tình trạng số liệu</option>
                    <option value="co-so-lieu" ${this.orgFilterStats === "co-so-lieu" ? "selected" : ""}>Đã có quân số</option>
                    <option value="chua-co-so-lieu" ${this.orgFilterStats === "chua-co-so-lieu" ? "selected" : ""}>Chưa có số liệu (0)</option>
                    <option value="lech-tong" ${this.orgFilterStats === "lech-tong" ? "selected" : ""}>Số liệu lệch tổng</option>
                </select>
                <select onchange="ToChucUxUpgrade.orgSort=this.value; ToChucApp.renderActiveContent()" class="lg:col-span-2 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold bg-white">
                    <option value="name_asc" ${this.orgSort === "name_asc" ? "selected" : ""}>Xếp: Tên A → Z</option>
                    <option value="name_desc" ${this.orgSort === "name_desc" ? "selected" : ""}>Xếp: Tên Z → A</option>
                    <option value="members_desc" ${this.orgSort === "members_desc" ? "selected" : ""}>Xếp: Quân số giảm dần</option>
                    <option value="members_asc" ${this.orgSort === "members_asc" ? "selected" : ""}>Xếp: Quân số tăng dần</option>
                    <option value="dec_desc" ${this.orgSort === "dec_desc" ? "selected" : ""}>Xếp: Số QĐ mới nhất</option>
                    <option value="updated_desc" ${this.orgSort === "updated_desc" ? "selected" : ""}>Xếp: Vừa cập nhật</option>
                </select>
                <div class="lg:col-span-4 flex items-center gap-1.5">
                    <input id="tc-org-search-inp" type="text" value="${this.esc(this.orgSearch)}"
                           oninput="ToChucUxUpgrade.orgSearch=this.value; ToChucUxUpgrade.orgPage=1; ToChucApp.renderActiveContent(); const el=document.getElementById('tc-org-search-inp'); if(el){el.focus(); el.setSelectionRange(el.value.length, el.value.length);}"
                           placeholder="Tìm Chi đoàn, Bí thư, số QĐ..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs bg-white">
                    ${hasAnyFilter ? `<button type="button" onclick="ToChucUxUpgrade.resetOrgFilters()" title="Xóa bộ lọc" class="shrink-0 px-2.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold"><i class="fa-solid fa-xmark"></i></button>` : ""}
                </div>
            </div>

            ${isLead && filtered.length > 0 ? `
            <div id="tc-bulk-bar-orgs" class="flex flex-wrap items-center justify-between gap-2 ${selectedCount > 0 ? "bg-rose-50 border-rose-300" : "bg-slate-50 border-slate-200"} border rounded-xl px-3.5 py-2 text-xs">
                <div class="flex flex-wrap items-center gap-2">
                    ${selectedCount > 0
                        ? `<span class="font-extrabold text-rose-800"><i class="fa-solid fa-check-double mr-1"></i>Đang chọn <strong>${selectedCount}</strong> tổ chức / Chi đoàn</span>
                           ${selectedCount < filtered.length ? `<button type="button" onclick="ToChucUxUpgrade.selectAllFiltered('org')" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold">Chọn hết đang lọc (${filtered.length})</button>` : ""}`
                        : `<span class="text-slate-600"><i class="fa-regular fa-square-check mr-1 text-slate-400"></i>Tick chọn từng dòng để <strong>xóa nhiều</strong> hoặc <strong>ra QĐ chung</strong>.</span>
                           <button type="button" onclick="ToChucUxUpgrade.selectAllFiltered('org')" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold">Chọn tất cả đang lọc (${filtered.length})</button>`}
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    ${selectedCount > 0 ? `
                        <button type="button" onclick="ToChucUxUpgrade.openBatchDecisionModal([...ToChucUxUpgrade.selectedOrgIds])" class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold shadow-sm">
                            <i class="fa-solid fa-layer-group mr-1"></i>Ban hành QĐ chung (${selectedCount})
                        </button>
                        <button type="button" onclick="ToChucUxUpgrade.bulkDeleteSelected('org')" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-extrabold shadow-sm">
                            <i class="fa-solid fa-trash-can mr-1"></i>Xóa ${selectedCount} đã chọn
                        </button>
                        <button type="button" onclick="ToChucUxUpgrade.clearSelection('org')" class="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-bold">Bỏ chọn</button>
                    ` : `
                        <button type="button" onclick="ToChucUxUpgrade.bulkDeleteFiltered('org')" class="px-3 py-1.5 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold transition">
                            <i class="fa-solid fa-trash-can mr-1"></i>Xóa toàn bộ đang lọc (${filtered.length})
                        </button>
                    `}
                </div>
            </div>` : ""}

            <div class="overflow-x-auto border border-slate-200 rounded-2xl bg-white shadow-xs">
                <table class="w-full min-w-[980px] table-fixed text-left border-collapse">
                    <thead class="bg-slate-100/90 text-[11px] font-extrabold text-slate-600 uppercase tracking-wide border-b border-slate-200">
                        <tr>
                            <th class="py-3 px-2.5 w-[7%] text-center">
                                <div class="flex items-center justify-center gap-1.5">
                                    ${isLead ? `<input type="checkbox" ${allPageChecked ? "checked" : ""} title="Chọn / bỏ chọn toàn bộ trang này" onchange="ToChucUxUpgrade.togglePageSelect('org', this.checked)" class="w-4 h-4 accent-rose-600 rounded cursor-pointer">` : ""}
                                    <span>STT</span>
                                </div>
                            </th>
                            <th class="py-3 px-3 w-[22%] cursor-pointer hover:text-[#0F766E] select-none" onclick="ToChucUxUpgrade.toggleOrgSortCol('name')">Tổ chức Đoàn / CLB ${this._sortIcon('name')}</th>
                            <th class="py-3 px-3 w-[17%]">Bí thư / Chủ nhiệm</th>
                            <th class="py-3 px-3 w-[14%]">Ban Chấp hành / BCN</th>
                            <th class="py-3 px-3 w-[16%] cursor-pointer hover:text-[#0F766E] select-none" onclick="ToChucUxUpgrade.toggleOrgSortCol('dec')">Số QĐ & Nhiệm kỳ ${this._sortIcon('dec')}</th>
                            <th class="py-3 px-3 w-[11%] text-center whitespace-nowrap cursor-pointer hover:text-[#0F766E] select-none" onclick="ToChucUxUpgrade.toggleOrgSortCol('members')">Quân số ${this._sortIcon('members')}</th>
                            <th class="py-3 px-2.5 w-[13%] text-right whitespace-nowrap">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>

            ${this.renderPager(
                filtered.length, this.orgPage, this.orgPageSize,
                "ToChucUxUpgrade.orgPage=__P__; ToChucApp.renderActiveContent()",
                "ToChucUxUpgrade.orgPageSize=this.value==='all'?'all':parseInt(this.value,10); ToChucUxUpgrade.orgPage=1; ToChucApp.renderActiveContent()"
            )}
        </div>`;
    },

    // =========================================================================
    // TAB 5 (THỐNG KÊ): BỔ SUNG BẢNG TỔNG HỢP 21 CHỈ TIÊU & CẢNH BÁO LỆCH SỐ
    // =========================================================================
    appendStats21Panel(body) {
        if (!body || document.getElementById("tc-stats-21-panel")) return;
        const all = this._getOrgUnits();
        if (!all.length) return;

        const cohorts = [...new Set(all.map(u => this._detectCohort(u)))].sort((a, b) => a.localeCompare(b, "vi", { numeric: true }));
        const scoped = all.filter(u => {
            if (this._statsTabCohort === "all") return true;
            if (this._statsTabCohort === "can-bo") return u.org_type === "chi-doan-cb";
            if (this._statsTabCohort === "hoc-vien") return u.org_type === "chi-doan-hv";
            return this._detectCohort(u) === this._statsTabCohort;
        });

        const sums = {};
        this.STATS_FIELDS.forEach(f => { sums[f.key] = 0; });
        const issueRows = [];
        let hasDetailCount = 0;

        scoped.forEach(u => {
            const sd = (u.stats_detail && typeof u.stats_detail === "object") ? u.stats_detail : {};
            const check = this.checkStatsDiscrepancy(sd, u.member_count);
            if (check.hasDetail) hasDetailCount += 1;
            sums.tong += check.tong;
            this.STATS_FIELDS.forEach(f => {
                if (f.key !== "tong") sums[f.key] += this._num(sd[f.key]);
            });
            if (check.hasIssue || check.isEmpty) {
                issueRows.push({ u, check });
            }
        });

        const panel = document.createElement("div");
        panel.id = "tc-stats-21-panel";
        panel.className = "mt-5 bg-white border border-indigo-200 rounded-2xl shadow-xs overflow-hidden";
        panel.innerHTML = `
            <div class="p-4 bg-gradient-to-r from-indigo-50 to-blue-50/50 border-b border-indigo-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h4 class="font-extrabold text-sm sm:text-base text-indigo-950 flex items-center gap-1.5">
                        <i class="fa-solid fa-chart-pie text-indigo-700"></i> Tổng hợp 21 chỉ tiêu Đoàn viên (Mẫu Phụ lục TCCB)
                    </h4>
                    <p class="text-xs text-slate-600 mt-0.5">Đã có chi tiết 21 chỉ tiêu cho <strong>${hasDetailCount}/${scoped.length}</strong> đơn vị trong phạm vi lọc.</p>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <select onchange="ToChucUxUpgrade._statsTabCohort=this.value; const el=document.getElementById('tc-stats-21-panel'); if(el) el.remove(); ToChucUxUpgrade.appendStats21Panel(document.getElementById('tc-tab-body'))" class="border border-indigo-200 rounded-xl px-3 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this._statsTabCohort === "all" ? "selected" : ""}>Toàn Học viện (${all.length})</option>
                        <option value="can-bo" ${this._statsTabCohort === "can-bo" ? "selected" : ""}>Khối Cán bộ</option>
                        <option value="hoc-vien" ${this._statsTabCohort === "hoc-vien" ? "selected" : ""}>Khối Học viên</option>
                        ${cohorts.map(c => `<option value="${this.esc(c)}" ${this._statsTabCohort === c ? "selected" : ""}>${this.esc(c)}</option>`).join("")}
                    </select>
                    <button type="button" onclick="ToChucUxUpgrade.openStatsImportModal()" class="px-3 py-1.5 rounded-xl border border-indigo-300 bg-white hover:bg-indigo-50 text-indigo-800 text-xs font-extrabold">
                        <i class="fa-solid fa-file-import mr-1"></i>Nhập Excel
                    </button>
                    <button type="button" onclick="ToChucUxUpgrade.exportStats21Excel()" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-file-excel mr-1"></i>Xuất Phụ lục 21 cột
                    </button>
                </div>
            </div>

            <div class="p-4 space-y-4">
                <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <div class="bg-blue-50 border border-blue-200 rounded-xl p-3"><div class="text-[11px] font-bold text-[#005BAA]">Tổng ĐV</div><div class="text-xl font-black text-[#005BAA]">${sums.tong.toLocaleString("vi-VN")}</div></div>
                    <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3"><div class="text-[11px] font-bold text-emerald-700">Nam / Nữ</div><div class="text-lg font-black text-emerald-800">${sums.nam.toLocaleString("vi-VN")} / ${sums.nu.toLocaleString("vi-VN")}</div></div>
                    <div class="bg-rose-50 border border-rose-200 rounded-xl p-3"><div class="text-[11px] font-bold text-rose-700">Đảng viên SHĐ</div><div class="text-xl font-black text-rose-700">${sums.dangvien.toLocaleString("vi-VN")}</div></div>
                    <div class="bg-amber-50 border border-amber-200 rounded-xl p-3"><div class="text-[11px] font-bold text-amber-800">DTTS</div><div class="text-xl font-black text-amber-700">${sums.dtts.toLocaleString("vi-VN")}</div></div>
                    <div class="bg-violet-50 border border-violet-200 rounded-xl p-3"><div class="text-[11px] font-bold text-violet-700">CSNV</div><div class="text-xl font-black text-violet-700">${sums.csnv.toLocaleString("vi-VN")}</div></div>
                    <div class="bg-slate-100 border border-slate-200 rounded-xl p-3"><div class="text-[11px] font-bold text-slate-600">CB đi học</div><div class="text-xl font-black text-slate-800">${sums.cbdh.toLocaleString("vi-VN")}</div></div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    ${[
                        { title: "Độ tuổi", keys: ["t16_20", "t21_30", "t31_35", "t35p"] },
                        { title: "Trình độ học vấn", keys: ["ts", "ths", "dh", "cd", "tc", "chua_hv"] },
                        { title: "Lý luận chính trị (LLCT)", keys: ["ll_cc", "ll_tc", "ll_sc", "ll_chua"] }
                    ].map(g => {
                        const gSum = g.keys.reduce((a, k) => a + sums[k], 0);
                        return `
                        <div class="border border-slate-200 rounded-xl overflow-hidden">
                            <div class="bg-slate-50 px-3 py-2 font-extrabold text-slate-700 border-b border-slate-200 flex justify-between">
                                <span>${g.title}</span>
                                <span class="${gSum === sums.tong || gSum === 0 ? "text-emerald-700" : "text-amber-700"}">Cộng: ${gSum.toLocaleString("vi-VN")}</span>
                            </div>
                            <div class="divide-y divide-slate-100">
                                ${g.keys.map(k => {
                                    const f = this.STATS_FIELDS.find(x => x.key === k);
                                    return `<div class="px-3 py-1.5 flex justify-between"><span class="text-slate-600">${f.label}</span><strong class="text-slate-900">${sums[k].toLocaleString("vi-VN")}</strong></div>`;
                                }).join("")}
                            </div>
                        </div>`;
                    }).join("")}
                </div>

                ${issueRows.length > 0 ? `
                <details class="bg-amber-50/70 border border-amber-300 rounded-xl p-3">
                    <summary class="cursor-pointer text-xs font-extrabold text-amber-900">
                        <i class="fa-solid fa-triangle-exclamation text-amber-600 mr-1.5"></i>
                        Kiểm soát chất lượng số liệu: ${issueRows.length} đơn vị đang trống tổng hoặc lệch tổng thành phần
                    </summary>
                    <div class="mt-2.5 max-h-56 overflow-y-auto divide-y divide-amber-200/70 text-xs">
                        ${issueRows.map(({ u, check }) => `
                        <div class="py-1.5 flex flex-wrap items-center justify-between gap-2">
                            <div><strong class="text-slate-800">${this.esc(u.name)}</strong> <span class="text-rose-700 font-semibold">${check.isEmpty ? "Chưa nhập số liệu (0)" : this.esc(check.issues.join(" • "))}</span></div>
                            <button type="button" onclick="ToChucUxUpgrade.openOrgStatsModal('${u.id}')" class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 text-[11px] font-bold">Sửa ngay</button>
                        </div>`).join("")}
                    </div>
                </details>` : ""}
            </div>`;
        body.appendChild(panel);
    },

    async exportStats21Excel() {
        const all = this._getOrgUnits();
        const header1 = ["Đơn vị / Chi đoàn", ...this.STATS_FIELDS.map(f => f.label)];
        const totalRow = ["TỔNG", ...this.STATS_FIELDS.map(f => all.reduce((a, u) => {
            const sd = (u.stats_detail && typeof u.stats_detail === "object") ? u.stats_detail : {};
            return a + (f.key === "tong" ? (sd.tong !== undefined ? this._num(sd.tong) : this._num(u.member_count)) : this._num(sd[f.key]));
        }, 0))];
        const dataRows = all.map(u => {
            const sd = (u.stats_detail && typeof u.stats_detail === "object") ? u.stats_detail : {};
            return [u.name, ...this.STATS_FIELDS.map(f => f.key === "tong" ? (sd.tong !== undefined ? this._num(sd.tong) : this._num(u.member_count)) : this._num(sd[f.key]))];
        });

        try {
            await this._ensureXLSXLib();
            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.aoa_to_sheet([header1, ...dataRows, totalRow]);
            XLSX.utils.book_append_sheet(wb, ws, "TCCB");
            XLSX.writeFile(wb, `PhuLuc_ThongKe_21ChiTieu_${formatISO(new Date())}.xlsx`);
            UI.toast(`Đã xuất tệp Excel Phụ lục 21 chỉ tiêu (${all.length} đơn vị)!`, "success");
        } catch {
            const escCell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
            const csv = "\uFEFF" + [header1, ...dataRows, totalRow].map(r => r.map(escCell).join(",")).join("\r\n");
            const a = document.createElement("a");
            a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
            a.download = `PhuLuc_ThongKe_21ChiTieu_${formatISO(new Date())}.csv`;
            a.click();
            UI.toast("Đã xuất CSV Phụ lục 21 chỉ tiêu!", "success");
        }
    },

    _renameTab2ToPartyBook() {
        // Bỏ hẳn nút Tab 2 khỏi DOM (không ẩn bằng CSS)
        const decTab = document.getElementById("tc-tab-decisions");
        if (decTab) decTab.remove();

        // Nếu trạng thái đang lỡ ở 'decisions' thì tự chuyển về Tab 1
        if (ToChucApp.activeTab === "decisions") {
            ToChucApp.activeTab = "party";
        }

        // Đánh lại số thứ tự liền mạch 2 -> 3 -> 4
        const orgTab = document.getElementById("tc-tab-orgs");
        if (orgTab) {
            const b = orgTab.querySelector("span")?.outerHTML || "";
            orgTab.innerHTML = `<i class="fa-solid fa-sitemap text-teal-600"></i>2. Tổ chức & CLB ${b}`;
        }
        const moveTab = document.getElementById("tc-tab-moves");
        if (moveTab) {
            const b = moveTab.querySelector("span")?.outerHTML || "";
            moveTab.innerHTML = `<i class="fa-solid fa-arrows-left-right text-amber-600"></i>3. Chuyển SH & Trưởng thành ${b}`;
        }
        const statsTab = document.getElementById("tc-tab-stats");
        if (statsTab) {
            statsTab.innerHTML = `<i class="fa-solid fa-chart-column text-indigo-600"></i>4. Thống kê`;
        }
    },

    _neutralizeDuplicateBulkDelete() {
        if (typeof ToChucBulkDelete === "undefined" || ToChucBulkDelete._uxDeduped) return;
        ToChucBulkDelete._uxDeduped = true;
        const origEnhance = ToChucBulkDelete.enhanceCurrentTab;
        ToChucBulkDelete.enhanceCurrentTab = function () {
            if (["party", "decisions", "orgs"].includes(ToChucApp.activeTab)) return;
            return origEnhance.call(this);
        };
    },

    _injectTrashFallbackBar(body) {
        if (!ToChucApp.canLeadAction() || document.getElementById("tc-trash-bulk-bar")) return;
        const totalTrash = (ToChucApp.deletedRecords?.length || 0)
            + (ToChucApp.deletedDecisions?.length || 0)
            + this._getDeletedOrgUnits().length
            + (typeof ToChucStage3 !== "undefined" && Array.isArray(ToChucStage3.deletedMoves) ? ToChucStage3.deletedMoves.length : 0);
        if (!totalTrash) return;

        const bar = document.createElement("div");
        bar.id = "tc-trash-bulk-bar";
        bar.className = "flex flex-wrap items-center justify-between gap-2 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 mb-3 text-xs";
        bar.innerHTML = `
            <span class="font-extrabold text-rose-800"><i class="fa-solid fa-trash-can mr-1.5"></i>Tổng cộng <strong>${totalTrash}</strong> mục đang nằm trong Thùng rác</span>
            <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="ToChucUxUpgrade.restoreAllTrashSafe()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm">
                    <i class="fa-solid fa-rotate-left mr-1"></i>Khôi phục tất cả (${totalTrash})
                </button>
                <button type="button" onclick="ToChucUxUpgrade.emptyAllTrashSafe()" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-sm">
                    <i class="fa-solid fa-fire mr-1"></i>Dọn sạch Thùng rác (Xóa hẳn)
                </button>
            </div>`;
        body.insertBefore(bar, body.firstChild);
    },

    // =========================================================================
    // CÀI ĐẶT TẤT CẢ MÓC NỐI VÀO ToChucService & ToChucApp
    // =========================================================================
    install() {
        if (this._installed || typeof ToChucService === "undefined" || typeof ToChucApp === "undefined") return;
        this._installed = true;

        // 1. Khóa bộ đếm 2 sổ Phát triển Đảng độc lập với Tham mưu
        ToChucService.getNextSymbol = async function (yearNum, suffixType = "NQ") {
            const cfg = this.DOC_SUFFIX_MAP[suffixType] || this.DOC_SUFFIX_MAP.NQ;
            const suffix = cfg.suffix;
            const isPartyBook = (suffixType === "NQ" || suffixType === "NX");
            const rows = (await this._request(`tc_decisions?select=seq_no,doc_symbol,doc_group,deleted_at&year_num=eq.${yearNum}`)) || [];
            let maxSeq = 0;
            rows.forEach(r => {
                if (isPartyBook && r.doc_group && r.doc_group !== "phat-trien-dang") return;
                if (!isPartyBook && r.doc_group === "phat-trien-dang") return;
                if ((r.doc_symbol || "").toUpperCase().endsWith(suffix.toUpperCase())) {
                    const n = parseInt(r.seq_no, 10) || 0;
                    if (n > maxSeq) maxSeq = n;
                }
            });
            const hasManualSeed = maxSeq > 0;
            const nextSeq = hasManualSeed ? maxSeq + 1 : 0;
            return {
                year_num: yearNum, maxSeq, hasManualSeed, suffix,
                seq_no: nextSeq,
                doc_symbol: hasManualSeed ? `${String(nextSeq).padStart(2, "0")}${suffix}` : "",
                doc_group: isPartyBook ? "phat-trien-dang" : "van-ban-chung"
            };
        };

        ToChucService.updateDecision = async function (id, payload) {
            const rows = await this._request(`tc_decisions?id=eq.${id}`, {
                method: "PATCH",
                headers: { "Prefer": "return=representation" },
                body: JSON.stringify(payload)
            });
            return rows?.[0] || null;
        };

        if (typeof ToChucService.batchCreateDecisions === "function") {
            const origBatch = ToChucService.batchCreateDecisions;
            ToChucService.batchCreateDecisions = async function (rows, currentUser) {
                const res = await origBatch.call(this, rows, currentUser);
                try {
                    const partySync = await ToChucUxUpgrade.syncPartyFromDecisionRows(rows, currentUser);
                    res.partySynced = partySync.synced;
                } catch (err) {
                    console.warn("Không đồng bộ được sang Phát triển Đảng:", err.message);
                }
                return res;
            };
        }

        // 2. Đổi nhãn Tab 2 + Bố cục Header 2 hàng căn phải gọn đẹp
        const origRenderTabBadges = ToChucApp.renderTabBadges;
        if (typeof origRenderTabBadges === "function") {
            ToChucApp.renderTabBadges = function () {
                origRenderTabBadges.call(this);
                ToChucUxUpgrade._renameTab2ToPartyBook();
            };
        }

        const origRenderShell = ToChucApp.renderShell;
        if (typeof origRenderShell === "function") {
            ToChucApp.renderShell = function (host) {
                origRenderShell.call(this, host);

                const h2 = host.querySelector("h2");
                if (h2) {
                    h2.textContent = "Phát triển Đảng & Tổ chức Đoàn";
                    h2.className = "text-lg sm:text-xl font-black tracking-tight leading-snug";
                    if (h2.parentElement) h2.parentElement.classList.add("min-w-0", "flex-1");
                    const descEl = h2.nextElementSibling;
                    if (descEl && descEl.tagName === "P") {
                        descEl.innerHTML = `Kiểm tra hồ sơ giấy • Cấp số riêng <strong class="text-amber-300">-NQ/ĐTN</strong>, <strong class="text-amber-300">-NX/ĐTN</strong> • Quản lý Chi đoàn & CLB`;
                    }
                }

                const btnGroup = host.querySelector(".flex.flex-wrap.items-center.gap-2");
                if (btnGroup) {
                    const headerRow = btnGroup.parentElement;
                    if (headerRow) {
                        headerRow.classList.remove("md:flex-row", "md:items-center");
                        headerRow.classList.add("lg:flex-row", "lg:items-center");
                    }

                    const existingBtns = [...btnGroup.querySelectorAll("button")].filter(b => b.id !== "tc-btn-send-draft-top");
                    const btnKetNap = existingBtns.find(b => /kết nạp/i.test(b.textContent));
                    const btnChuyen = existingBtns.find(b => /chuyển chính thức/i.test(b.textContent));
                    const btnImport = existingBtns.find(b => /nhập\s*sổ|file/i.test(b.textContent));
                    const btnReload = existingBtns.find(b => b.querySelector(".fa-rotate-right, .fa-rotate") || /tải lại/i.test(b.title || ""));

                    let btnSend = document.getElementById("tc-btn-send-draft-top");
                    if (!btnSend) {
                        btnSend = document.createElement("button");
                        btnSend.id = "tc-btn-send-draft-top";
                        btnSend.onclick = () => ToChucUxUpgrade.openSendDraftModal();
                    }

                    const baseCls = "whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold transition inline-flex items-center gap-1.5";
                    if (btnKetNap) { btnKetNap.className = `${baseCls} bg-amber-400 hover:bg-amber-300 text-slate-900 shadow`; btnKetNap.innerHTML = `<i class="fa-solid fa-plus"></i>Kết nạp Đảng`; }
                    if (btnChuyen) { btnChuyen.className = `${baseCls} bg-white/15 hover:bg-white/25 border border-white/30 text-white`; btnChuyen.innerHTML = `<i class="fa-solid fa-plus"></i>Chuyển chính thức`; }
                    if (btnSend)   { btnSend.className = `${baseCls} bg-white/10 hover:bg-white/20 border border-amber-300/60 text-amber-200`; btnSend.innerHTML = `<i class="fa-solid fa-paper-plane"></i>Gửi Tham mưu cấp số`; }
                    if (btnImport) { btnImport.className = `${baseCls} bg-sky-500/20 hover:bg-sky-500/35 border border-sky-300/45 text-sky-100`; btnImport.innerHTML = `<i class="fa-solid fa-file-import"></i>Nhập sổ giấy`; }
                    if (btnReload) { btnReload.className = "w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs transition inline-flex items-center justify-center shrink-0"; }

                    const used = new Set([btnKetNap, btnChuyen, btnSend, btnImport, btnReload].filter(Boolean));
                    const extras = existingBtns.filter(b => !used.has(b));

                    btnGroup.className = "flex flex-col items-start lg:items-end gap-2 shrink-0";
                    btnGroup.innerHTML = "";
                    const rowPrimary = document.createElement("div");
                    rowPrimary.className = "flex flex-wrap items-center lg:justify-end gap-2";
                    [btnKetNap, btnChuyen, btnReload].filter(Boolean).forEach(b => rowPrimary.appendChild(b));
                    const rowTools = document.createElement("div");
                    rowTools.className = "flex flex-wrap items-center lg:justify-end gap-2";
                    [btnSend, btnImport, ...extras].filter(Boolean).forEach(b => rowTools.appendChild(b));
                    btnGroup.appendChild(rowPrimary);
                    if (rowTools.children.length > 0) btnGroup.appendChild(rowTools);
                }
                ToChucUxUpgrade._renameTab2ToPartyBook();
            };
        }

        // 3. Hook Tab 3 (Tổ chức & CLB), Tab 5 (Thống kê 21 chỉ tiêu) & Thùng rác
        const origRenderActive = ToChucApp.renderActiveContent;
        if (typeof origRenderActive === "function") {
            ToChucApp.renderActiveContent = function () {
                ToChucUxUpgrade._neutralizeDuplicateBulkDelete();
                origRenderActive.call(this);
                if (this.loading) return;
                const body = document.getElementById("tc-tab-body");
                if (!body) return;

                if (this.activeTab === "orgs") {
                    ToChucUxUpgrade._captureNativeOrgDom(body);
                    ToChucUxUpgrade.renderEnhancedOrgsTab(body);
                } else if (this.activeTab === "stats") {
                    ToChucUxUpgrade.appendStats21Panel(body);
                } else if (this.activeTab === "trash") {
                    ToChucUxUpgrade._injectTrashFallbackBar(body);
                }
            };
        }

        // 4. Nâng cấp Tab 1 (Phát triển Đảng)
        ToChucApp._renderPartyTab = function (container) {
            const years = [...new Set([String(new Date().getFullYear()), ...this.records.map(r => (r.decision_date || r.submit_date || "").slice(0, 4)).filter(Boolean)])].sort((a, b) => b - a);
            const units = [...new Set(this.records.map(r => (r.unit_name || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi", { numeric: true }));
            const q = this.partySearch.trim().toLowerCase();

            const filtered = this.records.filter(r => {
                if (this.partyFilterType === "ket-nap" && r.record_type !== "ket-nap") return false;
                if (this.partyFilterType === "chuyen-chinh-thuc" && r.record_type !== "chuyen-chinh-thuc") return false;
                if (this.partyFilterType === "probation") {
                    const p = ToChucService.getProbationInfo(r.admission_date);
                    if (!p || (p.level !== "soon" && p.level !== "overdue")) return false;
                }
                if (ToChucUxUpgrade.partyFilterUnit !== "all" && (r.unit_name || "").trim() !== ToChucUxUpgrade.partyFilterUnit) return false;
                if (q) {
                    const hay = `${r.full_name} ${r.unit_name} ${r.decision_no} ${r.paper_status} ${r.missing_note}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                if (this.decisionFilterYear && this.decisionFilterYear !== "all") {
                    const rYear = (r.decision_date || r.submit_date || "").slice(0, 4);
                    if (rYear && rYear !== this.decisionFilterYear) return false;
                }
                return true;
            });

            const isAllSize = ToChucUxUpgrade.partyPageSize === "all" || Number(ToChucUxUpgrade.partyPageSize) <= 0;
            const sizeNum = isAllSize ? Math.max(1, filtered.length) : (Number(ToChucUxUpgrade.partyPageSize) || 20);
            const totalPages = isAllSize ? 1 : Math.max(1, Math.ceil(filtered.length / sizeNum));
            if (ToChucUxUpgrade.partyPage > totalPages) ToChucUxUpgrade.partyPage = totalPages;
            const start = (ToChucUxUpgrade.partyPage - 1) * sizeNum;
            const pageItems = filtered.slice(start, start + sizeNum);

            const isLead = this.canLeadAction();
            const unsyncedCount = (this.decisions || []).filter(d => {
                if (!ToChucUxUpgrade._isPartyDecision(d) || !/-(NQ|NX)\/ĐTN/i.test(d.doc_symbol || "")) return false;
                const sym = (d.doc_symbol || "").trim().toUpperCase();
                return !this.records.some(r => (r.decision_no || "").trim().toUpperCase() === sym);
            }).length;

            const statusColors = {
                "Mới tiếp nhận": "bg-slate-100 text-slate-700",
                "Đã trả bổ sung": "bg-amber-100 text-amber-800",
                "Đủ điều kiện (Chờ lấy số)": "bg-sky-100 text-sky-800",
                "Đã vào số & Trình ký": "bg-emerald-100 text-emerald-800",
                "Đã bàn giao": "bg-teal-700 text-white"
            };

            const pageIds = pageItems.map(r => r.id);
            ToChucUxUpgrade._lastPartyPageIds = pageIds;
            ToChucUxUpgrade._lastPartyFilteredIds = filtered.map(x => x.id);
            const allChecked = pageIds.length > 0 && pageIds.every(id => ToChucUxUpgrade.selectedPartyIds.has(id));
            const selectedCount = ToChucUxUpgrade.selectedPartyIds.size;

            const rowsHtml = pageItems.length === 0
                ? `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-400 italic">Chưa có hồ sơ Phát triển Đảng nào khớp bộ lọc.</td></tr>`
                : pageItems.map(r => {
                    const isChuyen = r.record_type === "chuyen-chinh-thuc";
                    const typeBadge = isChuyen
                        ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-[#005BAA] border border-blue-200">Chuyển chính thức</span>`
                        : `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">Kết nạp Đảng</span>`;
                    const chk = ToChucService.getChecklistSummary(r.record_type, r.checklist);
                    const chkHtml = chk.isComplete
                        ? `<span class="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200"><i class="fa-solid fa-circle-check"></i>Đủ ${chk.checked}/${chk.total}</span>`
                        : `<span class="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200"><i class="fa-solid fa-clock"></i>${chk.checked}/${chk.total}</span>`;
                    const decHtml = r.decision_no
                        ? `<span class="inline-block font-mono text-xs font-black text-[#005BAA] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-lg">${this.esc(r.decision_no)}</span>
                           ${r.decision_date ? `<div class="text-[10px] text-slate-400 mt-0.5">${UI.formatDateVN(r.decision_date)}</div>` : ""}`
                        : (isLead
                            ? `<button onclick="ToChucApp.openIssueNumberModal('${r.id}')" class="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#0B5A54] text-white text-[11px] font-extrabold"><i class="fa-solid fa-hashtag mr-1"></i>Lấy số ${isChuyen ? "NX" : "NQ"}</button>`
                            : `<span class="text-[11px] text-slate-400 italic">Chờ lấy số</span>`);

                    return `
                    <tr class="hover:bg-slate-50/80 border-b border-slate-100">
                        <td class="py-2.5 px-2 text-center align-top"><input type="checkbox" ${ToChucUxUpgrade.selectedPartyIds.has(r.id) ? "checked" : ""} onchange="ToChucUxUpgrade.toggleRowSelect('party', '${r.id}', this.checked)" class="w-4 h-4 accent-rose-600 rounded cursor-pointer"></td>
                        <td class="py-2.5 px-3 align-top">
                            <div class="font-bold text-[12.5px] leading-snug text-slate-800">${this.esc(r.full_name)}</div>
                            <div class="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <span class="text-xs text-slate-500 font-semibold">${this.esc(r.unit_name || "—")}</span>
                                ${typeBadge}
                            </div>
                        </td>
                        <td class="py-2.5 px-3 align-top">${chkHtml}</td>
                        <td class="py-2.5 px-3 align-top">
                            <select onchange="ToChucApp.quickChangeStatus('${r.id}', this.value)" class="text-xs font-bold rounded-lg px-2 py-1 border border-slate-200 cursor-pointer ${statusColors[r.paper_status] || "bg-slate-100"}">
                                ${ToChucService.PAPER_STATUSES.map(st => `<option value="${st}" ${r.paper_status === st ? "selected" : ""}>${st}</option>`).join("")}
                            </select>
                        </td>
                        <td class="py-2.5 px-3 align-top">${decHtml}</td>
                        <td class="py-2.5 px-3 align-top text-xs text-slate-500 max-w-[160px] truncate">${this.esc(r.missing_note || r.note || "—")}</td>
                        <td class="py-2.5 px-3 align-top text-right whitespace-nowrap">
                            <button onclick="ToChucApp.openPartyModal('${r.record_type}', '${r.id}')" title="Sửa hồ sơ" class="p-1.5 rounded-lg text-[#005BAA] hover:bg-blue-50"><i class="fa-solid fa-pen-to-square"></i></button>
                            ${!chk.isComplete ? `<button onclick="ToChucApp.pushReminderTask('${r.id}')" title="Tạo việc đôn đốc" class="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"><i class="fa-solid fa-bell"></i></button>` : ""}
                            <button onclick="ToChucApp.handleSoftDeleteParty('${r.id}')" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                        </td>
                    </tr>`;
                }).join("");

            container.innerHTML = `
            <div class="space-y-3">
                ${unsyncedCount > 0 ? `
                <div class="flex flex-wrap items-center justify-between gap-2 bg-amber-50 border border-amber-300 rounded-xl px-3.5 py-2.5 text-xs text-amber-900">
                    <span><i class="fa-solid fa-arrows-rotate text-amber-600 mr-1.5"></i>Phát hiện <strong>${unsyncedCount}</strong> bản ghi <code>-NQ/ĐTN</code> / <code>-NX/ĐTN</code> trong Sổ Đảng chưa đồng bộ sang Tab 1.</span>
                    <button onclick="ToChucUxUpgrade.handleSyncExistingToParty()" class="px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] text-white text-xs font-extrabold shadow-sm">Đồng bộ ${unsyncedCount} hồ sơ</button>
                </div>` : ""}

                <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                        ${[
                            { id: "all", label: "Tất cả" },
                            { id: "ket-nap", label: "Kết nạp Đảng" },
                            { id: "chuyen-chinh-thuc", label: "Chuyển Đảng chính thức" }
                        ].map(f => `<button onclick="ToChucUxUpgrade.partyPage=1; ToChucApp.setPartyFilter('${f.id}')" class="h-8 px-3 rounded-full text-xs font-bold transition ${this.partyFilterType === f.id ? "bg-[#0F766E] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">${f.label}</button>`).join("")}
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        <select onchange="ToChucApp.decisionFilterYear=this.value; ToChucUxUpgrade.partyPage=1; ToChucApp.renderActiveContent()" class="h-8 border border-slate-300 rounded-full px-3 text-xs font-bold bg-white">
                            <option value="all" ${this.decisionFilterYear === "all" ? "selected" : ""}>Tất cả năm</option>
                            ${years.map(y => `<option value="${y}" ${this.decisionFilterYear === y ? "selected" : ""}>Năm ${y}</option>`).join("")}
                        </select>
                        <select onchange="ToChucUxUpgrade.partyFilterUnit=this.value; ToChucUxUpgrade.partyPage=1; ToChucApp.renderActiveContent()" class="h-8 border border-slate-300 rounded-full px-3 text-xs font-bold bg-white max-w-[155px]">
                            <option value="all" ${ToChucUxUpgrade.partyFilterUnit === "all" ? "selected" : ""}>Tất cả Chi đoàn</option>
                            ${units.map(u => `<option value="${this.esc(u)}" ${ToChucUxUpgrade.partyFilterUnit === u ? "selected" : ""}>${this.esc(u)}</option>`).join("")}
                        </select>
                        <input id="tc-party-search-inp" type="text" value="${this.esc(this.partySearch)}" oninput="ToChucApp.partySearch=this.value; ToChucUxUpgrade.partyPage=1; ToChucApp.renderActiveContent(); const el=document.getElementById('tc-party-search-inp'); if(el){el.focus(); el.setSelectionRange(el.value.length, el.value.length);}" placeholder="Tìm họ tên, số NQ/NX..." class="h-8 border border-slate-300 rounded-full px-3 text-xs w-44">
                        <button type="button" onclick="ToChucApp.exportDecisionsCSV()" title="Xuất Excel Sổ Phát triển Đảng" class="h-8 px-3 rounded-full border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold whitespace-nowrap transition">
                            <i class="fa-solid fa-file-excel mr-1"></i>Xuất Excel
                        </button>
                        ${isLead && filtered.length > 0 && selectedCount === 0 ? `
                        <button type="button" onclick="ToChucUxUpgrade.bulkDeleteFiltered('party')" class="h-8 px-3 rounded-full border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 text-xs font-semibold whitespace-nowrap transition">
                            <i class="fa-regular fa-trash-can mr-1 text-[11px]"></i>Xóa tất cả (${filtered.length})
                        </button>` : ""}
                    </div>
                </div>

                ${selectedCount > 0 && isLead ? `
                <div class="flex flex-wrap items-center justify-between gap-2 bg-rose-50 border border-rose-300 rounded-xl px-3.5 py-2 text-xs">
                    <span class="font-extrabold text-rose-800"><i class="fa-solid fa-check-double mr-1"></i>Đang chọn <strong>${selectedCount}</strong> hồ sơ</span>
                    <div class="flex items-center gap-2">
                        <button onclick="ToChucUxUpgrade.bulkDeleteSelected('party')" class="px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold">Xóa đã chọn (${selectedCount})</button>
                        <button onclick="ToChucUxUpgrade.clearSelection('party')" class="px-3 py-1 rounded-full border border-slate-300 bg-white text-slate-700 font-bold">Bỏ chọn</button>
                    </div>
                </div>` : ""}

                <div class="overflow-x-auto border border-slate-200 rounded-xl">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-slate-50 text-[11px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                            <tr>
                                <th class="py-2.5 px-2 w-9 text-center"><input type="checkbox" ${allChecked ? "checked" : ""} onchange="ToChucUxUpgrade.togglePageSelect('party', this.checked)" class="w-4 h-4 accent-rose-600 rounded cursor-pointer"></th>
                                <th class="py-2.5 px-3">Quần chúng / Đảng viên & Chi đoàn</th>
                                <th class="py-2.5 px-3">Hồ sơ giấy</th>
                                <th class="py-2.5 px-3">Trạng thái</th>
                                <th class="py-2.5 px-3">Số NQ / NX</th>
                                <th class="py-2.5 px-3">Ghi chú</th>
                                <th class="py-2.5 px-3 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>

                ${ToChucUxUpgrade.renderPager(
                    filtered.length, ToChucUxUpgrade.partyPage, ToChucUxUpgrade.partyPageSize,
                    "ToChucUxUpgrade.partyPage=__P__; ToChucApp.renderActiveContent()",
                    "ToChucUxUpgrade.partyPageSize=this.value==='all'?'all':parseInt(this.value,10); ToChucUxUpgrade.partyPage=1; ToChucApp.renderActiveContent()"
                )}
            </div>`;
        };

        // 5. Nâng cấp Tab 2 (2 Sổ Phát triển Đảng riêng biệt)
        ToChucApp._renderDecisionsTab = function (container) {
            const partyDecisions = (this.decisions || []).filter(d => ToChucUxUpgrade._isPartyDecision(d));
            const nqCount = partyDecisions.filter(d => /-NQ\/ĐTN/i.test(d.doc_symbol || "")).length;
            const nxCount = partyDecisions.filter(d => /-NX\/ĐTN/i.test(d.doc_symbol || "")).length;

            const years = [...new Set([String(new Date().getFullYear()), ...partyDecisions.map(d => String(d.year_num))])].sort((a, b) => b - a);
            const units = [...new Set(partyDecisions.map(d => (d.related_unit || "").trim()).filter(Boolean))].sort();
            const q = this.decisionSearch.trim().toLowerCase();

            const filtered = partyDecisions.filter(d => {
                if (this.decisionFilterYear !== "all" && String(d.year_num) !== this.decisionFilterYear) return false;
                if (ToChucUxUpgrade.partyBookMode !== "all" && !(d.doc_symbol || "").toUpperCase().includes(ToChucUxUpgrade.partyBookMode.toUpperCase())) return false;
                if (ToChucUxUpgrade.decFilterUnit !== "all" && (d.related_unit || "").trim() !== ToChucUxUpgrade.decFilterUnit) return false;
                if (q) {
                    const hay = `${d.doc_symbol} ${d.title} ${d.related_unit} ${d.signer} ${d.note}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            });

            const isAllSize = ToChucUxUpgrade.decPageSize === "all" || Number(ToChucUxUpgrade.decPageSize) <= 0;
            const sizeNum = isAllSize ? Math.max(1, filtered.length) : (Number(ToChucUxUpgrade.decPageSize) || 20);
            const totalPages = isAllSize ? 1 : Math.max(1, Math.ceil(filtered.length / sizeNum));
            if (ToChucUxUpgrade.decPage > totalPages) ToChucUxUpgrade.decPage = totalPages;
            const start = (ToChucUxUpgrade.decPage - 1) * sizeNum;
            const pageItems = filtered.slice(start, start + sizeNum);

            const isLead = this.canLeadAction();
            const pageIds = pageItems.map(d => d.id);
            ToChucUxUpgrade._lastDecPageIds = pageIds;
            ToChucUxUpgrade._lastDecFilteredIds = filtered.map(x => x.id);
            const allChecked = pageIds.length > 0 && pageIds.every(id => ToChucUxUpgrade.selectedDecIds.has(id));
            const selectedCount = ToChucUxUpgrade.selectedDecIds.size;

            const rowsHtml = pageItems.length === 0
                ? `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-400 italic">Chưa có bản ghi nào trong sổ này khớp bộ lọc hiện tại.</td></tr>`
                : pageItems.map(d => `
                    <tr class="hover:bg-slate-50 border-b border-slate-100">
                        <td class="py-2.5 px-2 text-center"><input type="checkbox" ${ToChucUxUpgrade.selectedDecIds.has(d.id) ? "checked" : ""} onchange="ToChucUxUpgrade.toggleRowSelect('dec', '${d.id}', this.checked)" class="w-4 h-4 accent-rose-600 rounded cursor-pointer"></td>
                        <td class="py-2.5 px-3 font-mono font-black text-xs text-[#005BAA] whitespace-nowrap">${this.esc(d.doc_symbol)}</td>
                        <td class="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">${d.issue_date ? UI.formatDateVN(d.issue_date) : "—"}</td>
                        <td class="py-2.5 px-3 text-sm font-bold text-slate-800">${this.esc(d.title)}</td>
                        <td class="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">${this.esc(d.related_unit || "—")}</td>
                        <td class="py-2.5 px-3 text-xs text-slate-500">${this.esc(d.signer || "—")}<span class="text-[10.5px] text-slate-400 block">Vào sổ: ${this.esc(d.created_by)}</span></td>
                        <td class="py-2.5 px-3 text-right whitespace-nowrap">
                            ${isLead ? `
                                <button onclick="ToChucUxUpgrade.openEditDecisionModal('${d.id}')" title="Sửa dòng này" class="p-1.5 rounded-lg text-[#005BAA] hover:bg-blue-50"><i class="fa-solid fa-pen-to-square"></i></button>
                                <button onclick="ToChucApp.handleSoftDeleteDecision('${d.id}')" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                            ` : `<span class="text-[10px] text-slate-400">Chỉ xem</span>`}
                        </td>
                    </tr>`).join("");

            container.innerHTML = `
            <div class="space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2 bg-teal-50/70 border border-teal-200 rounded-xl p-3">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <button onclick="ToChucUxUpgrade.partyBookMode='all'; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()"
                                class="px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${ToChucUxUpgrade.partyBookMode === 'all' ? 'bg-[#0F766E] text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200'}">
                            Tất cả (${partyDecisions.length})
                        </button>
                        <button onclick="ToChucUxUpgrade.partyBookMode='-NQ/ĐTN'; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()"
                                class="px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${ToChucUxUpgrade.partyBookMode === '-NQ/ĐTN' ? 'bg-rose-700 text-white shadow-sm' : 'bg-white text-rose-700 border border-rose-200'}">
                            Sổ Nghị quyết Kết nạp ${nqCount}
                        </button>
                        <button onclick="ToChucUxUpgrade.partyBookMode='-NX/ĐTN'; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()"
                                class="px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${ToChucUxUpgrade.partyBookMode === '-NX/ĐTN' ? 'bg-[#005BAA] text-white shadow-sm' : 'bg-white text-[#005BAA] border border-blue-200'}">
                            Sổ Nhận xét Chuyển Đảng chính thức ${nxCount}
                        </button>
                    </div>
                    <button onclick="ToChucUxUpgrade.openSendDraftModal()" class="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-red-950 text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-paper-plane mr-1"></i>Gửi QĐ chung sang Tham mưu cấp số
                    </button>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <select onchange="ToChucApp.decisionFilterYear=this.value; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                            <option value="all" ${this.decisionFilterYear === "all" ? "selected" : ""}>Tất cả năm</option>
                            ${years.map(y => `<option value="${y}" ${this.decisionFilterYear === y ? "selected" : ""}>Năm ${y}</option>`).join("")}
                        </select>
                        <select onchange="ToChucUxUpgrade.decFilterUnit=this.value; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white max-w-[160px]">
                            <option value="all" ${ToChucUxUpgrade.decFilterUnit === "all" ? "selected" : ""}>Tất cả Chi đoàn</option>
                            ${units.map(u => `<option value="${this.esc(u)}" ${ToChucUxUpgrade.decFilterUnit === u ? "selected" : ""}>${this.esc(u)}</option>`).join("")}
                        </select>
                        <input id="tc-dec-search-inp" type="text" value="${this.esc(this.decisionSearch)}" oninput="ToChucApp.decisionSearch=this.value; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent(); const el=document.getElementById('tc-dec-search-inp'); if(el){el.focus(); el.setSelectionRange(el.value.length, el.value.length);}" placeholder="Tìm số hiệu, họ tên..." class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs w-44">
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        <button onclick="ToChucImport.openModal(ToChucUxUpgrade.partyBookMode === '-NX/ĐTN' ? 'NX' : 'NQ')" class="px-3 py-1.5 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-extrabold">
                            <i class="fa-solid fa-file-import mr-1"></i>Nhập từ File
                        </button>
                        <button onclick="ToChucApp.exportDecisionsCSV()" class="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                            <i class="fa-solid fa-file-excel mr-1"></i>Xuất Excel
                        </button>
                        ${isLead ? `<button onclick="ToChucApp.openManualDecisionModal()" class="px-3 py-1.5 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow-sm">
                            <i class="fa-solid fa-plus mr-1"></i>Vào số NQ/NX
                        </button>` : ""}
                    </div>
                </div>

                ${filtered.length > 0 && isLead ? `
                <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs">
                    <span class="text-slate-500">Tick vào ô đầu dòng để xóa nhiều, hoặc dùng nút bên phải để dọn nhanh bộ lọc hiện tại.</span>
                    <div class="flex items-center gap-2">
                        ${selectedCount > 0 ? `<button onclick="ToChucUxUpgrade.bulkDeleteSelected('dec')" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold">Xóa đã chọn (${selectedCount})</button>` : ""}
                        <button onclick="ToChucUxUpgrade.bulkDeleteFiltered('dec')" class="px-2.5 py-1 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa toàn bộ đang lọc (${filtered.length})</button>
                    </div>
                </div>` : ""}

                <div class="overflow-x-auto border border-slate-200 rounded-xl">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-slate-50 text-[11px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                            <tr>
                                <th class="py-2.5 px-2 w-9 text-center"><input type="checkbox" ${allChecked ? "checked" : ""} onchange="ToChucUxUpgrade.togglePageSelect('dec', this.checked)" class="w-4 h-4 accent-rose-600 rounded cursor-pointer"></th>
                                <th class="py-2.5 px-3">Số, ký hiệu</th>
                                <th class="py-2.5 px-3">Ngày ban hành</th>
                                <th class="py-2.5 px-3">Trích yếu / Họ tên</th>
                                <th class="py-2.5 px-3">Đơn vị / Chi đoàn</th>
                                <th class="py-2.5 px-3">Người ký / Vào sổ</th>
                                <th class="py-2.5 px-3 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>

                ${ToChucUxUpgrade.renderPager(
                    filtered.length, ToChucUxUpgrade.decPage, ToChucUxUpgrade.decPageSize,
                    "ToChucUxUpgrade.decPage=__P__; ToChucApp.renderActiveContent()",
                    "ToChucUxUpgrade.decPageSize=this.value==='all'?'all':parseInt(this.value,10); ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()"
                )}
            </div>`;
        };

        // Chặn trùng cột checkbox nếu tệp to-chuc-bulk-delete.js vẫn được nạp sau
        this._neutralizeDuplicateBulkDelete();
        setTimeout(() => this._neutralizeDuplicateBulkDelete(), 0);
        window.addEventListener("DOMContentLoaded", () => this._neutralizeDuplicateBulkDelete());
    }
};

ToChucUxUpgrade.install();
