/* ==========================================================================
   NÂNG CẤP TRẢI NGHIỆM TỔ CHỨC CÁN BỘ:
   1. Đồng bộ 2 chiều Sổ (-NQ/-NX) <-> Tab 1 Phát triển Đảng
   2. Phân trang (20/50/100 dòng) + Lọc Chi đoàn chống rối bảng
   3. Nút Sửa dữ liệu trực tiếp trong Tab 2 (Sổ vào số tập trung)
   File: assets/js/to-chuc-ux-upgrade.js
   ========================================================================== */

const ToChucUxUpgrade = {
    partyPage: 1,
    partyPageSize: 20,
    partyFilterUnit: "all",
    decPage: 1,
    decPageSize: 20,
    decFilterUnit: "all",
    _installed: false,

    esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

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

    // Chuyển các dòng -NQ/ĐTN và -NX/ĐTN sang bảng tc_party_records (chống trùng theo số hiệu)
    async syncPartyFromDecisionRows(decisionRows, currentUser) {
        const targetRows = (decisionRows || []).filter(d => /-(NQ|NX)\/ĐTN/i.test(d.doc_symbol || ""));
        if (!targetRows.length) return { synced: 0, skipped: 0 };

        const existingParty = (await ToChucService._request("tc_party_records?select=decision_no&deleted_at=is.null")) || [];
        const existSet = new Set(existingParty.map(r => (r.decision_no || "").trim().toUpperCase()).filter(Boolean));

        const actor = currentUser?.fullName || "Cán bộ Tổ chức";
        const toInsert = [];
        let skipped = 0;

        targetRows.forEach(d => {
            const sym = (d.doc_symbol || "").trim();
            const key = sym.toUpperCase();
            if (!key || existSet.has(key)) {
                skipped += 1;
                return;
            }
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
                note: d.note || "Đồng bộ từ Sổ cấp số",
                created_by: actor,
                updated_by: actor
            });
        });

        // Chia lô 100 dòng/lần để gửi lên Supabase ổn định
        for (let i = 0; i < toInsert.length; i += 100) {
            const chunk = toInsert.slice(i, i + 100);
            await ToChucService._request("tc_party_records", {
                method: "POST",
                headers: { "Prefer": "return=minimal" },
                body: JSON.stringify(chunk)
            });
        }
        return { synced: toInsert.length, skipped };
    },

    async handleSyncExistingToParty() {
        const partyDecs = (ToChucApp.decisions || []).filter(d => /-(NQ|NX)\/ĐTN/i.test(d.doc_symbol || ""));
        if (!partyDecs.length) {
            UI.toast("Không có bản ghi -NQ/ĐTN hoặc -NX/ĐTN nào trong Sổ để đồng bộ.", "info");
            return;
        }
        if (!confirm(`Đồng bộ toàn bộ ${partyDecs.length} bản ghi Nghị quyết (-NQ/ĐTN) & Nhận xét (-NX/ĐTN) hiện có sang Tab 1 (Phát triển Đảng)?\n(Các số đã tồn tại ở Tab 1 sẽ tự động được bỏ qua, không tạo trùng).`)) {
            return;
        }
        try {
            UI.toast("Đang đồng bộ dữ liệu sang Phát triển Đảng...", "info");
            const res = await this.syncPartyFromDecisionRows(partyDecs, ModuleApp.currentUser);
            DataService.addLog(ModuleApp.currentUser.fullName, "Đồng bộ Sổ sang Phát triển Đảng", `Thêm ${res.synced} hồ sơ (bỏ qua ${res.skipped} trùng số)`);
            UI.toast(`Đã đồng bộ ${res.synced} hồ sơ sang Tab 1 Phát triển Đảng${res.skipped ? ` (bỏ qua ${res.skipped} đã có)` : ""}!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi đồng bộ: " + err.message, "error");
        }
    },

    // Thanh phân trang gọn gàng
    renderPager(total, page, pageSize, onPageExpr, onSizeExpr) {
        if (total === 0) return "";
        const totalPages = Math.max(1, Math.ceil(total / pageSize));
        const cur = Math.min(Math.max(1, page), totalPages);
        const from = (cur - 1) * pageSize + 1;
        const to = Math.min(total, cur * pageSize);

        return `
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 text-xs text-slate-600">
            <div class="flex items-center gap-2">
                <span>Hiển thị <strong>${from}–${to}</strong> / <strong>${total}</strong> dòng</span>
                <select onchange="${onSizeExpr}" class="border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold bg-white">
                    ${[20, 50, 100].map(n => `<option value="${n}" ${pageSize === n ? "selected" : ""}>${n} dòng/trang</option>`).join("")}
                </select>
            </div>
            <div class="flex items-center gap-1.5">
                <button ${cur <= 1 ? "disabled" : ""} onclick="${onPageExpr.replace("__P__", 1)}" class="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold">« Đầu</button>
                <button ${cur <= 1 ? "disabled" : ""} onclick="${onPageExpr.replace("__P__", cur - 1)}" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold">‹ Trước</button>
                <span class="px-2.5 py-1 rounded-lg bg-[#0F766E] text-white text-[11px] font-extrabold">Trang ${cur} / ${totalPages}</span>
                <button ${cur >= totalPages ? "disabled" : ""} onclick="${onPageExpr.replace("__P__", cur + 1)}" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold">Sau ›</button>
                <button ${cur >= totalPages ? "disabled" : ""} onclick="${onPageExpr.replace("__P__", totalPages)}" class="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold">Cuối »</button>
            </div>
        </div>`;
    },

    // =========================================================================
    // MODAL CHỈNH SỬA DỮ LIỆU TRONG TAB 2 (SỔ VÀO SỐ TẬP TRUNG)
    // =========================================================================
    ensureEditDecisionModal() {
        if (document.getElementById("tc-modal-edit-decision")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <div id="tc-modal-edit-decision" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-pen-to-square text-amber-300 mr-1.5"></i>Chỉnh sửa thông tin trong Sổ vào số</h3>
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
            DataService.addLog(ModuleApp.currentUser.fullName, "Sửa dữ liệu Sổ vào số", `${payload.doc_symbol} — ${payload.title}`);
            ToChucApp.closeModal("tc-modal-edit-decision");
            UI.toast("Đã cập nhật bản ghi thành công!", "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi cập nhật: " + err.message, "error");
        }
    },

    // =========================================================================
    // CÀI ĐẶT MÓC NỐI VÀO ToChucService & ToChucApp
    // =========================================================================
    install() {
        if (this._installed || typeof ToChucService === "undefined" || typeof ToChucApp === "undefined") return;
        this._installed = true;

        // 1. Bổ sung hàm updateDecision vào ToChucService
        ToChucService.updateDecision = async function (id, payload) {
            const rows = await this._request(`tc_decisions?id=eq.${id}`, {
                method: "PATCH",
                headers: { "Prefer": "return=representation" },
                body: JSON.stringify(payload)
            });
            return rows?.[0] || null;
        };

        // 2. Tự động đồng bộ sang Tab 1 mỗi khi nhập File sổ giấy chứa -NQ/ĐTN hoặc -NX/ĐTN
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

        // 3. Nâng cấp Tab 1 (Phát triển Đảng): Phân trang + Lọc Chi đoàn + Nút Đồng bộ từ Sổ
        ToChucApp._renderPartyTab = function (container) {
            const units = [...new Set(this.records.map(r => (r.unit_name || "").trim()).filter(Boolean))].sort();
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
                return true;
            });

            const totalPages = Math.max(1, Math.ceil(filtered.length / ToChucUxUpgrade.partyPageSize));
            if (ToChucUxUpgrade.partyPage > totalPages) ToChucUxUpgrade.partyPage = totalPages;
            const start = (ToChucUxUpgrade.partyPage - 1) * ToChucUxUpgrade.partyPageSize;
            const pageItems = filtered.slice(start, start + ToChucUxUpgrade.partyPageSize);

            const isLead = this.canLeadAction();
            const unsyncedCount = (this.decisions || []).filter(d => {
                if (!/-(NQ|NX)\/ĐTN/i.test(d.doc_symbol || "")) return false;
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

            const rowsHtml = pageItems.length === 0
                ? `<tr><td colspan="6" class="py-10 text-center text-xs text-slate-400 italic">Chưa có hồ sơ Phát triển Đảng nào khớp bộ lọc.${unsyncedCount > 0 ? ` Có <strong>${unsyncedCount}</strong> bản ghi -NQ/-NX bên Sổ tập trung — bấm nút <strong>Đồng bộ từ Sổ</strong> ở trên để kéo sang ngay.` : ""}</td></tr>`
                : pageItems.map(r => {
                    const isChuyen = r.record_type === "chuyen-chinh-thuc";
                    const typeBadge = isChuyen
                        ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-[#005BAA] border border-blue-200">Chuyển chính thức</span>`
                        : `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">Kết nạp Đảng</span>`;

                    const chk = ToChucService.getChecklistSummary(r.record_type, r.checklist);
                    const chkHtml = chk.isComplete
                        ? `<span class="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200"><i class="fa-solid fa-circle-check"></i>Đủ ${chk.checked}/${chk.total}</span>`
                        : `<span class="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200" title="${this.esc(chk.missing.join('; '))}"><i class="fa-solid fa-clock"></i>${chk.checked}/${chk.total} (Thiếu ${chk.total - chk.checked})</span>`;

                    const prob = ToChucService.getProbationInfo(r.admission_date);
                    const probHtml = prob
                        ? `<div class="mt-0.5 text-[10px] font-bold ${prob.level === "overdue" ? "text-rose-600" : prob.level === "soon" ? "text-amber-600" : "text-slate-500"}">Mốc 12T: ${UI.formatDateVN(prob.targetISO)} (${prob.badge})</div>`
                        : "";

                    const decHtml = r.decision_no
                        ? `<span class="inline-block font-mono text-xs font-black text-[#005BAA] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-lg">${this.esc(r.decision_no)}</span>
                           ${r.decision_date ? `<div class="text-[10px] text-slate-400 mt-0.5">${UI.formatDateVN(r.decision_date)}</div>` : ""}`
                        : (isLead
                            ? `<button onclick="ToChucApp.openIssueNumberModal('${r.id}')" class="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#0B5A54] text-white text-[11px] font-extrabold"><i class="fa-solid fa-hashtag mr-1"></i>Lấy số ${isChuyen ? "NX" : "NQ"}</button>`
                            : `<span class="text-[11px] text-slate-400 italic">Chờ lấy số</span>`);

                    return `
                    <tr class="hover:bg-slate-50/80 border-b border-slate-100">
                        <td class="py-2 px-3 align-top">
                            <div class="font-extrabold text-xs text-slate-800">${this.esc(r.full_name)}</div>
                            <div class="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <span class="text-[11px] text-slate-500 font-semibold">${this.esc(r.unit_name || "—")}</span>
                                ${typeBadge}
                            </div>
                            ${probHtml}
                        </td>
                        <td class="py-2 px-3 align-top">${chkHtml}</td>
                        <td class="py-2 px-3 align-top">
                            <select onchange="ToChucApp.quickChangeStatus('${r.id}', this.value)" class="text-[11px] font-bold rounded-lg px-2 py-1 border border-slate-200 cursor-pointer ${statusColors[r.paper_status] || "bg-slate-100"}">
                                ${ToChucService.PAPER_STATUSES.map(st => `<option value="${st}" ${r.paper_status === st ? "selected" : ""}>${st}</option>`).join("")}
                            </select>
                        </td>
                        <td class="py-2 px-3 align-top">${decHtml}</td>
                        <td class="py-2 px-3 align-top text-[11px] text-slate-500 max-w-[160px] truncate" title="${this.esc((r.missing_note || "") + " " + (r.note || ""))}">${this.esc(r.missing_note || r.note || "—")}</td>
                        <td class="py-2 px-3 align-top text-right whitespace-nowrap">
                            <button onclick="ToChucApp.openPartyModal('${r.record_type}', '${r.id}')" title="Kiểm tra / Sửa hồ sơ" class="p-1.5 rounded-lg text-[#005BAA] hover:bg-blue-50"><i class="fa-solid fa-pen-to-square"></i></button>
                            ${!chk.isComplete ? `<button onclick="ToChucApp.pushReminderTask('${r.id}')" title="Tạo việc đôn đốc" class="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"><i class="fa-solid fa-bell"></i></button>` : ""}
                            <button onclick="ToChucApp.handleSoftDeleteParty('${r.id}')" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                        </td>
                    </tr>`;
                }).join("");

            container.innerHTML = `
            <div class="space-y-3">
                ${unsyncedCount > 0 ? `
                <div class="flex flex-wrap items-center justify-between gap-2 bg-amber-50 border border-amber-300 rounded-xl px-3.5 py-2.5 text-xs text-amber-900">
                    <span><i class="fa-solid fa-arrows-rotate text-amber-600 mr-1.5"></i>Phát hiện <strong>${unsyncedCount}</strong> bản ghi <code>-NQ/ĐTN</code> / <code>-NX/ĐTN</code> trong Sổ vào số chưa có ở mục Phát triển Đảng.</span>
                    <button onclick="ToChucUxUpgrade.handleSyncExistingToParty()" class="px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-rotate mr-1"></i>Đồng bộ ${unsyncedCount} hồ sơ sang đây
                    </button>
                </div>` : ""}

                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                        ${[
                            { id: "all", label: "Tất cả" },
                            { id: "ket-nap", label: "Kết nạp Đảng" },
                            { id: "chuyen-chinh-thuc", label: "Chuyển chính thức" },
                        ].map(f => `
                            <button onclick="ToChucUxUpgrade.partyPage=1; ToChucApp.setPartyFilter('${f.id}')" class="px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${this.partyFilterType === f.id ? "bg-[#0F766E] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">${f.label}</button>
                        `).join("")}
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <select onchange="ToChucUxUpgrade.partyFilterUnit=this.value; ToChucUxUpgrade.partyPage=1; ToChucApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white max-w-[160px]">
                            <option value="all" ${ToChucUxUpgrade.partyFilterUnit === "all" ? "selected" : ""}>Tất cả Chi đoàn</option>
                            ${units.map(u => `<option value="${this.esc(u)}" ${ToChucUxUpgrade.partyFilterUnit === u ? "selected" : ""}>${this.esc(u)}</option>`).join("")}
                        </select>
                        <input id="tc-party-search-inp" type="text" value="${this.esc(this.partySearch)}" oninput="ToChucApp.partySearch=this.value; ToChucUxUpgrade.partyPage=1; ToChucApp.renderActiveContent(); const el=document.getElementById('tc-party-search-inp'); if(el){el.focus(); el.setSelectionRange(el.value.length, el.value.length);}" placeholder="Tìm họ tên, số NQ/NX..." class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs w-52">
                    </div>
                </div>

                <div class="overflow-x-auto border border-slate-200 rounded-xl">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                            <tr>
                                <th class="py-2 px-3">Quần chúng / Đảng viên & Chi đoàn</th>
                                <th class="py-2 px-3">Hồ sơ giấy</th>
                                <th class="py-2 px-3">Trạng thái</th>
                                <th class="py-2 px-3">Số NQ / NX</th>
                                <th class="py-2 px-3">Ghi chú</th>
                                <th class="py-2 px-3 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>

                ${ToChucUxUpgrade.renderPager(
                    filtered.length,
                    ToChucUxUpgrade.partyPage,
                    ToChucUxUpgrade.partyPageSize,
                    "ToChucUxUpgrade.partyPage=__P__; ToChucApp.renderActiveContent()",
                    "ToChucUxUpgrade.partyPageSize=parseInt(this.value,10); ToChucUxUpgrade.partyPage=1; ToChucApp.renderActiveContent()"
                )}
            </div>`;
        };

        // 4. Nâng cấp Tab 2 (Sổ vào số tập trung): Phân trang + Lọc Chi đoàn + Nút Sửa từng dòng
        ToChucApp._renderDecisionsTab = function (container) {
            const years = [...new Set([String(new Date().getFullYear()), ...this.decisions.map(d => String(d.year_num))])].sort((a, b) => b - a);
            const units = [...new Set(this.decisions.map(d => (d.related_unit || "").trim()).filter(Boolean))].sort();
            const q = this.decisionSearch.trim().toLowerCase();

            const filtered = this.decisions.filter(d => {
                if (this.decisionFilterYear !== "all" && String(d.year_num) !== this.decisionFilterYear) return false;
                if (this.decisionFilterSuffix !== "all" && !(d.doc_symbol || "").toUpperCase().includes(this.decisionFilterSuffix.toUpperCase())) return false;
                if (ToChucUxUpgrade.decFilterUnit !== "all" && (d.related_unit || "").trim() !== ToChucUxUpgrade.decFilterUnit) return false;
                if (q) {
                    const hay = `${d.doc_symbol} ${d.title} ${d.related_unit} ${d.signer} ${d.note}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            });

            const totalPages = Math.max(1, Math.ceil(filtered.length / ToChucUxUpgrade.decPageSize));
            if (ToChucUxUpgrade.decPage > totalPages) ToChucUxUpgrade.decPage = totalPages;
            const start = (ToChucUxUpgrade.decPage - 1) * ToChucUxUpgrade.decPageSize;
            const pageItems = filtered.slice(start, start + ToChucUxUpgrade.decPageSize);

            const isLead = this.canLeadAction();
            const rowsHtml = pageItems.length === 0
                ? `<tr><td colspan="6" class="py-10 text-center text-xs text-slate-400 italic">Chưa có số văn bản nào khớp bộ lọc hiện tại.</td></tr>`
                : pageItems.map(d => `
                    <tr class="hover:bg-slate-50 border-b border-slate-100">
                        <td class="py-2 px-3 font-mono font-black text-xs text-[#005BAA] whitespace-nowrap">${this.esc(d.doc_symbol)}</td>
                        <td class="py-2 px-3 text-xs text-slate-600 whitespace-nowrap">${d.issue_date ? UI.formatDateVN(d.issue_date) : "—"}</td>
                        <td class="py-2 px-3 text-xs font-bold text-slate-800">${this.esc(d.title)}</td>
                        <td class="py-2 px-3 text-xs text-slate-600 whitespace-nowrap">${this.esc(d.related_unit || "—")}</td>
                        <td class="py-2 px-3 text-[11px] text-slate-500">${this.esc(d.signer || "—")}<span class="text-[10px] text-slate-400 block">Vào sổ: ${this.esc(d.created_by)}</span></td>
                        <td class="py-2 px-3 text-right whitespace-nowrap">
                            ${isLead ? `
                                <button onclick="ToChucUxUpgrade.openEditDecisionModal('${d.id}')" title="Sửa dòng này" class="p-1.5 rounded-lg text-[#005BAA] hover:bg-blue-50"><i class="fa-solid fa-pen-to-square"></i></button>
                                <button onclick="ToChucApp.handleSoftDeleteDecision('${d.id}')" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                            ` : `<span class="text-[10px] text-slate-400">Chỉ xem</span>`}
                        </td>
                    </tr>`).join("");

            container.innerHTML = `
            <div class="space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <select onchange="ToChucApp.decisionFilterYear=this.value; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                            <option value="all" ${this.decisionFilterYear === "all" ? "selected" : ""}>Tất cả năm</option>
                            ${years.map(y => `<option value="${y}" ${this.decisionFilterYear === y ? "selected" : ""}>Năm ${y}</option>`).join("")}
                        </select>
                        <select onchange="ToChucApp.decisionFilterSuffix=this.value; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                            <option value="all" ${this.decisionFilterSuffix === "all" ? "selected" : ""}>Tất cả ký hiệu</option>
                            <option value="-NQ/ĐTN" ${this.decisionFilterSuffix === "-NQ/ĐTN" ? "selected" : ""}>Nghị quyết Đảng (-NQ/ĐTN)</option>
                            <option value="-NX/ĐTN" ${this.decisionFilterSuffix === "-NX/ĐTN" ? "selected" : ""}>Nhận xét chuyển chính thức (-NX/ĐTN)</option>
                            <option value="-QĐ/ĐTN" ${this.decisionFilterSuffix === "-QĐ/ĐTN" ? "selected" : ""}>Quyết định (-QĐ/ĐTN)</option>
                        </select>
                        <select onchange="ToChucUxUpgrade.decFilterUnit=this.value; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white max-w-[155px]">
                            <option value="all" ${ToChucUxUpgrade.decFilterUnit === "all" ? "selected" : ""}>Tất cả Chi đoàn</option>
                            ${units.map(u => `<option value="${this.esc(u)}" ${ToChucUxUpgrade.decFilterUnit === u ? "selected" : ""}>${this.esc(u)}</option>`).join("")}
                        </select>
                        <input id="tc-dec-search-inp" type="text" value="${this.esc(this.decisionSearch)}" oninput="ToChucApp.decisionSearch=this.value; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent(); const el=document.getElementById('tc-dec-search-inp'); if(el){el.focus(); el.setSelectionRange(el.value.length, el.value.length);}" placeholder="Tìm số hiệu, họ tên..." class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs w-44">
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        <button onclick="ToChucImport.openModal('NQ')" class="px-3 py-1.5 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-extrabold">
                            <i class="fa-solid fa-file-import mr-1"></i>Nhập từ File
                        </button>
                        <button onclick="ToChucApp.exportDecisionsCSV()" class="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                            <i class="fa-solid fa-file-excel mr-1"></i>Xuất Excel
                        </button>
                        ${isLead ? `<button onclick="ToChucApp.openManualDecisionModal()" class="px-3 py-1.5 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow-sm">
                            <i class="fa-solid fa-plus mr-1"></i>Cấp số mới
                        </button>` : ""}
                    </div>
                </div>

                <div class="overflow-x-auto border border-slate-200 rounded-xl">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                            <tr>
                                <th class="py-2 px-3">Số, ký hiệu</th>
                                <th class="py-2 px-3">Ngày ban hành</th>
                                <th class="py-2 px-3">Trích yếu / Họ tên</th>
                                <th class="py-2 px-3">Đơn vị / Chi đoàn</th>
                                <th class="py-2 px-3">Người ký / Vào sổ</th>
                                <th class="py-2 px-3 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>

                ${ToChucUxUpgrade.renderPager(
                    filtered.length,
                    ToChucUxUpgrade.decPage,
                    ToChucUxUpgrade.decPageSize,
                    "ToChucUxUpgrade.decPage=__P__; ToChucApp.renderActiveContent()",
                    "ToChucUxUpgrade.decPageSize=parseInt(this.value,10); ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()"
                )}
            </div>`;
        };
    }
};

ToChucUxUpgrade.install();

/* ==========================================================================
   XÓA NHIỀU, XÓA TOÀN BỘ THEO BỘ LỌC & DỌN THÙNG RÁC (GỘP CHUNG)
   ========================================================================== */

const ToChucBulkDelete = {
    selected: {
        party: new Set(),
        decisions: new Set(),
        orgs: new Set()
    },
    _installed: false,

    TABLE_MAP: {
        party:     { table: "tc_party_records", label: "hồ sơ Phát triển Đảng", regex: /handleSoftDeleteParty\('([^']+)'\)/ },
        decisions: { table: "tc_decisions",     label: "dòng trong Sổ vào số",  regex: /handleSoftDeleteDecision\('([^']+)'\)/ },
        orgs:      { table: "tc_org_units",     label: "tổ chức / CLB",         regex: /handleSoftDeleteOrg\('([^']+)'\)/ },
        moves:     { table: "tc_member_moves",  label: "hồ sơ biến động ĐV",    regex: /handleSoftDeleteMove\('([^']+)'\)/ }
    },

    getFilteredIds(tab) {
        if (tab === "party") {
            const q = (ToChucApp.partySearch || "").trim().toLowerCase();
            const unitF = typeof ToChucUxUpgrade !== "undefined" ? ToChucUxUpgrade.partyFilterUnit : "all";
            return (ToChucApp.records || []).filter(r => {
                if (ToChucApp.partyFilterType === "ket-nap" && r.record_type !== "ket-nap") return false;
                if (ToChucApp.partyFilterType === "chuyen-chinh-thuc" && r.record_type !== "chuyen-chinh-thuc") return false;
                if (ToChucApp.partyFilterType === "probation") {
                    const p = ToChucService.getProbationInfo(r.admission_date);
                    if (!p || (p.level !== "soon" && p.level !== "overdue")) return false;
                }
                if (unitF !== "all" && (r.unit_name || "").trim() !== unitF) return false;
                if (q && !`${r.full_name} ${r.unit_name} ${r.decision_no} ${r.paper_status} ${r.missing_note}`.toLowerCase().includes(q)) return false;
                return true;
            }).map(r => r.id);
        }

        if (tab === "decisions") {
            const q = (ToChucApp.decisionSearch || "").trim().toLowerCase();
            const unitF = typeof ToChucUxUpgrade !== "undefined" ? ToChucUxUpgrade.decFilterUnit : "all";
            return (ToChucApp.decisions || []).filter(d => {
                if (ToChucApp.decisionFilterYear !== "all" && String(d.year_num) !== ToChucApp.decisionFilterYear) return false;
                if (ToChucApp.decisionFilterSuffix !== "all" && !(d.doc_symbol || "").toUpperCase().includes(ToChucApp.decisionFilterSuffix.toUpperCase())) return false;
                if (unitF !== "all" && (d.related_unit || "").trim() !== unitF) return false;
                if (q && !`${d.doc_symbol} ${d.title} ${d.related_unit} ${d.signer} ${d.note}`.toLowerCase().includes(q)) return false;
                return true;
            }).map(d => d.id);
        }

        if (tab === "orgs" && typeof ToChucStage2 !== "undefined") {
            const q = (ToChucStage2.searchQuery || "").trim().toLowerCase();
            return (ToChucStage2.units || []).filter(u => {
                if (ToChucStage2.filterType === "expiring") {
                    const a = ToChucStage2.getTermAlert(u);
                    if ((!a || (a.level !== "soon" && a.level !== "overdue")) && !ToChucStage2.hasMissingHead(u)) return false;
                } else if (ToChucStage2.filterType !== "all" && u.org_type !== ToChucStage2.filterType) {
                    return false;
                }
                if (q) {
                    const boardText = (u.board_members || []).map(m => `${m.role} ${m.fullName}`).join(" ");
                    if (!`${u.name} ${u.parent_name} ${u.decision_no} ${u.term_label} ${boardText}`.toLowerCase().includes(q)) return false;
                }
                return true;
            }).map(u => u.id);
        }

        if (tab === "moves" && typeof ToChucStage3 !== "undefined") {
            const curYear = new Date().getFullYear();
            const q = (ToChucStage3.searchQuery || "").trim().toLowerCase();
            return (ToChucStage3.moves || []).filter(m => {
                if (ToChucStage3.filterType === "overage") {
                    const age = m.birth_year ? (curYear - m.birth_year) : 0;
                    if (age < 30 && m.move_type !== "truong-thanh") return false;
                } else if (ToChucStage3.filterType !== "all" && m.move_type !== ToChucStage3.filterType) {
                    return false;
                }
                if (ToChucStage3.filterBatch !== "all" && (m.batch_name || "") !== ToChucStage3.filterBatch) return false;
                if (q && !`${m.full_name} ${m.unit_name} ${m.external_unit} ${m.batch_name} ${m.decision_no} ${m.book_status}`.toLowerCase().includes(q)) return false;
                return true;
            }).map(m => m.id);
        }

        return [];
    },

    async _batchSoftDelete(tableName, ids) {
        const actor = ModuleApp.currentUser?.fullName || "Cán bộ Tổ chức";
        const nowIso = new Date().toISOString();
        for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            await ToChucService._request(`${tableName}?id=in.(${chunk.join(",")})`, {
                method: "PATCH",
                body: JSON.stringify({ deleted_at: nowIso, deleted_by: actor })
            });
        }
    },

    async _batchRestore(tableName, ids) {
        for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            await ToChucService._request(`${tableName}?id=in.(${chunk.join(",")})`, {
                method: "PATCH",
                body: JSON.stringify({ deleted_at: null, deleted_by: null })
            });
        }
    },

    async _batchHardDelete(tableName, ids) {
        for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            await ToChucService._request(`${tableName}?id=in.(${chunk.join(",")})`, {
                method: "DELETE"
            });
        }
    },

    toggleRow(tab, id, checked) {
        const set = this.selected[tab];
        if (!set) return;
        if (checked) set.add(id);
        else set.delete(id);
        ToChucApp.renderActiveContent();
    },

    togglePage(tab, pageIds, checked) {
        const set = this.selected[tab];
        if (!set) return;
        pageIds.forEach(id => {
            if (checked) set.add(id);
            else set.delete(id);
        });
        ToChucApp.renderActiveContent();
    },

    clearSelection(tab) {
        if (tab === "moves" && typeof ToChucStage3 !== "undefined") {
            ToChucStage3.selectedIds.clear();
        } else if (this.selected[tab]) {
            this.selected[tab].clear();
        }
        ToChucApp.renderActiveContent();
    },

    async deleteSelected(tab) {
        const cfg = this.TABLE_MAP[tab];
        if (!cfg) return;
        const ids = tab === "moves" && typeof ToChucStage3 !== "undefined"
            ? [...ToChucStage3.selectedIds]
            : [...(this.selected[tab] || [])];
        if (!ids.length) return;

        if (!confirm(`Chuyển ${ids.length} ${cfg.label} đã chọn vào Thùng rác?\n(Bạn vẫn có thể khôi phục lại trong Thùng rác nếu cần).`)) return;

        try {
            UI.toast(`Đang chuyển ${ids.length} mục vào Thùng rác...`, "info");
            await this._batchSoftDelete(cfg.table, ids);
            this.clearSelection(tab);
            DataService.addLog(ModuleApp.currentUser.fullName, `Xóa nhiều (${cfg.label})`, `Chuyển ${ids.length} mục vào Thùng rác`);
            UI.toast(`Đã chuyển ${ids.length} ${cfg.label} vào Thùng rác!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi xóa nhiều: " + err.message, "error");
        }
    },

    async deleteAllFiltered(tab) {
        const cfg = this.TABLE_MAP[tab];
        if (!cfg) return;
        const ids = this.getFilteredIds(tab);
        if (!ids.length) {
            UI.toast("Không có dữ liệu nào đang hiển thị để xóa.", "info");
            return;
        }

        if (!confirm(`CẢNH BÁO: Chuyển TOÀN BỘ ${ids.length} ${cfg.label} đang khớp bộ lọc hiện tại vào Thùng rác?\n(Có thể khôi phục trong Thùng rác nếu cần).`)) return;

        try {
            UI.toast(`Đang chuyển toàn bộ ${ids.length} mục vào Thùng rác...`, "info");
            await this._batchSoftDelete(cfg.table, ids);
            this.clearSelection(tab);
            DataService.addLog(ModuleApp.currentUser.fullName, `Xóa toàn bộ (${cfg.label})`, `Chuyển ${ids.length} mục vào Thùng rác`);
            UI.toast(`Đã chuyển toàn bộ ${ids.length} ${cfg.label} vào Thùng rác!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi xóa toàn bộ: " + err.message, "error");
        }
    },

    async restoreAllTrash() {
        const pIds = (ToChucApp.deletedRecords || []).map(x => x.id);
        const dIds = (ToChucApp.deletedDecisions || []).map(x => x.id);
        const oIds = (typeof ToChucStage2 !== "undefined" ? ToChucStage2.deletedUnits : []).map(x => x.id);
        const mIds = (typeof ToChucStage3 !== "undefined" ? ToChucStage3.deletedMoves : []).map(x => x.id);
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
            UI.toast(`Đã khôi phục toàn bộ ${total} mục thành công!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi khôi phục: " + err.message, "error");
        }
    },

    async emptyAllTrash() {
        const pIds = (ToChucApp.deletedRecords || []).map(x => x.id);
        const dIds = (ToChucApp.deletedDecisions || []).map(x => x.id);
        const oIds = (typeof ToChucStage2 !== "undefined" ? ToChucStage2.deletedUnits : []).map(x => x.id);
        const mIds = (typeof ToChucStage3 !== "undefined" ? ToChucStage3.deletedMoves : []).map(x => x.id);
        const total = pIds.length + dIds.length + oIds.length + mIds.length;
        if (!total) return;

        if (!confirm(`XÓA VĨNH VIỄN toàn bộ ${total} mục trong Thùng rác?\nThao tác này KHÔNG THỂ hoàn tác!`)) return;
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

    enhanceCurrentTab() {
        if (ToChucApp.loading || !ToChucApp.canLeadAction()) return;
        const body = document.getElementById("tc-tab-body");
        if (!body) return;

        const tab = ToChucApp.activeTab;

        if (tab === "trash") {
            const totalTrash = (ToChucApp.deletedRecords?.length || 0)
                + (ToChucApp.deletedDecisions?.length || 0)
                + (typeof ToChucStage2 !== "undefined" ? ToChucStage2.deletedUnits.length : 0)
                + (typeof ToChucStage3 !== "undefined" ? ToChucStage3.deletedMoves.length : 0);
            if (totalTrash === 0 || document.getElementById("tc-trash-bulk-bar")) return;

            const bar = document.createElement("div");
            bar.id = "tc-trash-bulk-bar";
            bar.className = "flex flex-wrap items-center justify-between gap-2 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 mb-3 text-xs";
            bar.innerHTML = `
                <span class="font-extrabold text-rose-800"><i class="fa-solid fa-trash-can mr-1.5"></i>Tổng cộng <strong>${totalTrash}</strong> mục đang nằm trong Thùng rác</span>
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="ToChucBulkDelete.restoreAllTrash()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-rotate-left mr-1"></i>Khôi phục tất cả (${totalTrash})
                    </button>
                    <button type="button" onclick="ToChucBulkDelete.emptyAllTrash()" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-fire mr-1"></i>Dọn sạch Thùng rác (Xóa hẳn)
                    </button>
                </div>`;
            body.insertBefore(bar, body.firstChild);
            return;
        }

        if (tab === "moves" && typeof ToChucStage3 !== "undefined") {
            const filteredIds = this.getFilteredIds("moves");
            const selCount = ToChucStage3.selectedIds.size;

            const amberBtnGroup = body.querySelector(".bg-amber-50.border-amber-300 .flex.flex-wrap.items-center.gap-2");
            if (amberBtnGroup && selCount > 0 && !document.getElementById("tc-moves-del-sel")) {
                const delBtn = document.createElement("button");
                delBtn.id = "tc-moves-del-sel";
                delBtn.type = "button";
                delBtn.onclick = () => ToChucBulkDelete.deleteSelected("moves");
                delBtn.className = "px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-sm";
                delBtn.innerHTML = `<i class="fa-solid fa-trash-can mr-1"></i>Xóa đã chọn (${selCount})`;
                amberBtnGroup.insertBefore(delBtn, amberBtnGroup.lastElementChild);
            }

            const topBtns = body.querySelector(".bg-slate-50.border-slate-200 .flex.flex-wrap.items-center.gap-1\\.5");
            if (topBtns && filteredIds.length > 0 && !document.getElementById("tc-moves-del-all")) {
                const allBtn = document.createElement("button");
                allBtn.id = "tc-moves-del-all";
                allBtn.type = "button";
                allBtn.onclick = () => ToChucBulkDelete.deleteAllFiltered("moves");
                allBtn.className = "px-3 py-1.5 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold";
                allBtn.innerHTML = `<i class="fa-solid fa-trash-can mr-1"></i>Xóa tất cả (${filteredIds.length})`;
                topBtns.insertBefore(allBtn, topBtns.firstChild);
            }
            return;
        }

        const cfg = this.TABLE_MAP[tab];
        if (!cfg) return;

        const filteredIds = this.getFilteredIds(tab);
        const filteredSet = new Set(filteredIds);
        const selSet = this.selected[tab];
        [...selSet].forEach(id => { if (!filteredSet.has(id)) selSet.delete(id); });

        const tableWrap = body.querySelector(".overflow-x-auto");
        const pageIds = [];

        if (tableWrap) {
            const table = tableWrap.querySelector("table");
            const headRow = table?.querySelector("thead tr");
            const bodyRows = [...(table?.querySelectorAll("tbody tr") || [])];

            bodyRows.forEach(tr => {
                const match = tr.innerHTML.match(cfg.regex);
                if (match) {
                    const id = match[1];
                    pageIds.push(id);
                    const isChecked = selSet.has(id);
                    if (isChecked) tr.classList.add("bg-rose-50/40");
                    const td = document.createElement("td");
                    td.className = "py-2 px-2.5 w-8 text-center align-top";
                    td.innerHTML = `<input type="checkbox" ${isChecked ? "checked" : ""} onchange="ToChucBulkDelete.toggleRow('${tab}', '${id}', this.checked)" class="w-4 h-4 accent-rose-600 rounded cursor-pointer">`;
                    tr.insertBefore(td, tr.firstChild);
                } else {
                    const emptyTd = tr.querySelector("td[colspan]");
                    if (emptyTd) {
                        const cs = parseInt(emptyTd.getAttribute("colspan"), 10) || 6;
                        emptyTd.setAttribute("colspan", String(cs + 1));
                    }
                }
            });

            if (headRow) {
                const allPageChecked = pageIds.length > 0 && pageIds.every(id => selSet.has(id));
                const th = document.createElement("th");
                th.className = "py-2 px-2.5 w-8 text-center";
                const cb = document.createElement("input");
                cb.type = "checkbox";
                cb.checked = allPageChecked;
                cb.title = "Chọn / Bỏ chọn tất cả dòng trên trang này";
                cb.className = "w-4 h-4 accent-rose-600 rounded cursor-pointer";
                cb.onchange = () => ToChucBulkDelete.togglePage(tab, pageIds, cb.checked);
                th.appendChild(cb);
                headRow.insertBefore(th, headRow.firstChild);
            }
        }

        if (filteredIds.length > 0 && !document.getElementById(`tc-bulk-bar-${tab}`)) {
            const bar = document.createElement("div");
            bar.id = `tc-bulk-bar-${tab}`;
            bar.className = selSet.size > 0
                ? "flex flex-wrap items-center justify-between gap-2 bg-rose-50 border border-rose-300 rounded-xl px-3.5 py-2 text-xs"
                : "flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 border border-slate-200 rounded-xl px-3.5 py-1.5 text-xs";

            bar.innerHTML = selSet.size > 0
                ? `<span class="font-extrabold text-rose-800"><i class="fa-solid fa-check-double mr-1.5"></i>Đang chọn <strong>${selSet.size}</strong> ${cfg.label}</span>
                   <div class="flex flex-wrap items-center gap-2">
                       <button type="button" onclick="ToChucBulkDelete.deleteSelected('${tab}')" class="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold shadow-sm">
                           <i class="fa-solid fa-trash-can mr-1"></i>Xóa ${selSet.size} mục đã chọn
                       </button>
                       <button type="button" onclick="ToChucBulkDelete.clearSelection('${tab}')" class="px-2.5 py-1 rounded-lg border border-rose-300 bg-white text-rose-700 text-[11px] font-bold">Bỏ chọn</button>
                   </div>`
                : `<span class="text-[11px] text-slate-500"><i class="fa-regular fa-square-check mr-1 text-slate-400"></i>Tick vào ô đầu dòng để xóa nhiều, hoặc dùng nút bên phải để dọn nhanh bộ lọc hiện tại.</span>
                   <button type="button" onclick="ToChucBulkDelete.deleteAllFiltered('${tab}')" class="px-2.5 py-1 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-extrabold transition">
                       <i class="fa-solid fa-trash-can mr-1"></i>Xóa toàn bộ đang lọc (${filteredIds.length})
                   </button>`;

            if (tableWrap) tableWrap.parentNode.insertBefore(bar, tableWrap);
            else body.firstElementChild?.prepend(bar);
        }
    },

    install() {
        if (this._installed || typeof ToChucApp === "undefined") return;
        this._installed = true;

        const origRenderActive = ToChucApp.renderActiveContent;
        ToChucApp.renderActiveContent = function () {
            origRenderActive.call(this);
            ToChucBulkDelete.enhanceCurrentTab();
        };
    }
};

ToChucBulkDelete.install();

/* ==========================================================================
   BỎ MỐC 12 THÁNG & THÊM SẮP XẾP THEO CỘT CHO TẤT CẢ CÁC BẢNG
   ========================================================================== */

const ToChucSortAndClean = {
    sortState: {
        party:     { key: "decision_no", dir: "desc" },
        decisions: { key: "doc_symbol",  dir: "desc" },
        orgs:      { key: "name",        dir: "asc"  },
        moves:     { key: "move_date",   dir: "desc" }
    },
    _installed: false,

    // Tách Tên chính (từ cuối) để sắp xếp họ tên tiếng Việt chuẩn hành chính (A-Z theo Tên)
    _vnNameKey(fullName) {
        const s = String(fullName || "").trim().replace(/\s+/g, " ");
        if (!s) return "";
        const parts = s.split(" ");
        const last = parts.pop();
        return `${last} ${parts.join(" ")}`.trim();
    },

    _extractNum(sym) {
        const m = String(sym || "").match(/(\d+)/);
        return m ? parseInt(m[1], 10) : -1;
    },

    _cmpStr(a, b) {
        return String(a || "").localeCompare(String(b || ""), "vi", { numeric: true, sensitivity: "base" });
    },

    applySort(tab) {
        const st = this.sortState[tab];
        if (!st || !st.key) return;
        const mul = st.dir === "asc" ? 1 : -1;

        if (tab === "party" && Array.isArray(ToChucApp.records)) {
            ToChucApp.records.sort((a, b) => {
                if (st.key === "full_name") return this._cmpStr(this._vnNameKey(a.full_name), this._vnNameKey(b.full_name)) * mul;
                if (st.key === "checklist") {
                    const ca = ToChucService.getChecklistSummary(a.record_type, a.checklist).checked;
                    const cb = ToChucService.getChecklistSummary(b.record_type, b.checklist).checked;
                    return (ca - cb) * mul;
                }
                if (st.key === "paper_status") return this._cmpStr(a.paper_status, b.paper_status) * mul;
                if (st.key === "decision_no") {
                    const na = this._extractNum(a.decision_no);
                    const nb = this._extractNum(b.decision_no);
                    if (na !== nb) return (na - nb) * mul;
                    return this._cmpStr(a.decision_date, b.decision_date) * mul;
                }
                if (st.key === "note") return this._cmpStr(a.missing_note || a.note, b.missing_note || b.note) * mul;
                return 0;
            });
        }

        if (tab === "decisions" && Array.isArray(ToChucApp.decisions)) {
            ToChucApp.decisions.sort((a, b) => {
                if (st.key === "doc_symbol") {
                    const na = this._extractNum(a.doc_symbol);
                    const nb = this._extractNum(b.doc_symbol);
                    if (na !== nb) return (na - nb) * mul;
                    return this._cmpStr(a.doc_symbol, b.doc_symbol) * mul;
                }
                if (st.key === "issue_date") return this._cmpStr(a.issue_date, b.issue_date) * mul;
                if (st.key === "title") return this._cmpStr(this._vnNameKey(a.title), this._vnNameKey(b.title)) * mul;
                if (st.key === "related_unit") return this._cmpStr(a.related_unit, b.related_unit) * mul;
                if (st.key === "signer") return this._cmpStr(a.signer || a.created_by, b.signer || b.created_by) * mul;
                return 0;
            });
        }

        if (tab === "orgs" && typeof ToChucStage2 !== "undefined" && Array.isArray(ToChucStage2.units)) {
            ToChucStage2.units.sort((a, b) => {
                if (st.key === "name") return this._cmpStr(a.name, b.name) * mul;
                if (st.key === "head") {
                    const ha = (a.board_members || [])[0]?.fullName || "";
                    const hb = (b.board_members || [])[0]?.fullName || "";
                    return this._cmpStr(this._vnNameKey(ha), this._vnNameKey(hb)) * mul;
                }
                if (st.key === "board_count") return ((a.board_members?.length || 0) - (b.board_members?.length || 0)) * mul;
                if (st.key === "decision_no") {
                    const na = this._extractNum(a.decision_no);
                    const nb = this._extractNum(b.decision_no);
                    if (na !== nb) return (na - nb) * mul;
                    return this._cmpStr(a.term_label, b.term_label) * mul;
                }
                if (st.key === "member_count") return ((parseInt(a.member_count, 10) || 0) - (parseInt(b.member_count, 10) || 0)) * mul;
                return 0;
            });
        }

        if (tab === "moves" && typeof ToChucStage3 !== "undefined" && Array.isArray(ToChucStage3.moves)) {
            ToChucStage3.moves.sort((a, b) => {
                if (st.key === "full_name") return this._cmpStr(this._vnNameKey(a.full_name), this._vnNameKey(b.full_name)) * mul;
                if (st.key === "move_type") return this._cmpStr(a.move_type, b.move_type) * mul;
                if (st.key === "book_status") return this._cmpStr(a.book_status, b.book_status) * mul;
                if (st.key === "decision_no") return (this._extractNum(a.decision_no) - this._extractNum(b.decision_no)) * mul;
                if (st.key === "move_date") return this._cmpStr(a.move_date, b.move_date) * mul;
                return 0;
            });
        }
    },

    toggleSort(tab, key) {
        const cur = this.sortState[tab] || { key: "", dir: "asc" };
        if (cur.key === key) {
            cur.dir = cur.dir === "asc" ? "desc" : "asc";
        } else {
            cur.key = key;
            cur.dir = (key === "decision_no" || key === "doc_symbol" || key === "issue_date" || key === "member_count") ? "desc" : "asc";
        }
        this.sortState[tab] = cur;
        if (tab === "party" && typeof ToChucUxUpgrade !== "undefined") ToChucUxUpgrade.partyPage = 1;
        if (tab === "decisions" && typeof ToChucUxUpgrade !== "undefined") ToChucUxUpgrade.decPage = 1;
        ToChucApp.renderActiveContent();
    },

    _getSortKeyForHeader(tab, labelText) {
        const t = String(labelText || "").toLowerCase().trim();
        if (!t || t === "stt" || t === "thao tác") return null;

        if (tab === "party") {
            if (t.includes("quần chúng") || t.includes("đảng viên")) return "full_name";
            if (t.includes("hồ sơ")) return "checklist";
            if (t.includes("trạng thái")) return "paper_status";
            if (t.includes("số nq")) return "decision_no";
            if (t.includes("ghi chú")) return "note";
        }
        if (tab === "decisions") {
            if (t.includes("số")) return "doc_symbol";
            if (t.includes("ngày")) return "issue_date";
            if (t.includes("trích yếu") || t.includes("họ tên")) return "title";
            if (t.includes("đơn vị") || t.includes("chi đoàn")) return "related_unit";
            if (t.includes("người ký")) return "signer";
        }
        if (tab === "orgs") {
            if (t.includes("tổ chức")) return "name";
            if (t.includes("bí thư")) return "head";
            if (t.includes("ban chấp hành")) return "board_count";
            if (t.includes("số qđ") || t.includes("nhiệm kỳ")) return "decision_no";
            if (t.includes("quân số")) return "member_count";
        }
        if (tab === "moves") {
            if (t.includes("đoàn viên")) return "full_name";
            if (t.includes("biến động")) return "move_type";
            if (t.includes("tình trạng sổ")) return "book_status";
            if (t.includes("số qđ")) return "decision_no";
        }
        return null;
    },

    enhanceAfterRender() {
        if (ToChucApp.loading) return;
        const body = document.getElementById("tc-tab-body");
        if (!body) return;
        const tab = ToChucApp.activeTab;

        // 1. Gỡ nút lọc "Sắp mốc 12 tháng" & dòng hiển thị mốc 12T ở Tab 1
        if (tab === "party") {
            body.querySelectorAll('button[onclick*="probation"]').forEach(b => b.remove());
            body.querySelectorAll("div").forEach(div => {
                if (div.children.length === 0 && /^Mốc 12T:/i.test(div.textContent.trim())) {
                    div.remove();
                }
            });
        }

        // 2. Biến các tiêu đề cột bảng thành nút sắp xếp tăng/giảm
        const st = this.sortState[tab];
        if (!st) return;
        body.querySelectorAll("table thead th").forEach(th => {
            if (th.querySelector("input[type='checkbox']")) return;
            const rawText = th.textContent.trim();
            const sortKey = this._getSortKeyForHeader(tab, rawText);
            if (!sortKey) return;

            const isActive = st.key === sortKey;
            const iconClass = isActive
                ? (st.dir === "asc" ? "fa-sort-up text-[#0F766E]" : "fa-sort-down text-[#0F766E]")
                : "fa-sort text-slate-300";

            th.classList.add("cursor-pointer", "select-none", "hover:bg-slate-100", "transition");
            th.title = "Bấm để sắp xếp tăng / giảm";
            th.innerHTML = `<span class="inline-flex items-center gap-1 ${isActive ? "text-[#0F766E]" : ""}">${rawText}<i class="fa-solid ${iconClass} text-[10px]"></i></span>`;
            th.onclick = () => ToChucSortAndClean.toggleSort(tab, sortKey);
        });
    },

    install() {
        if (this._installed || typeof ToChucApp === "undefined") return;
        this._installed = true;

        // 1. Gỡ dòng chữ "Nhắc mốc 12 tháng dự bị" trên Banner đầu trang
        const origRenderShell = ToChucApp.renderShell;
        ToChucApp.renderShell = function (host) {
            origRenderShell.call(this, host);
            host.querySelectorAll("p").forEach(p => {
                if (p.innerHTML.includes("12 tháng dự bị")) {
                    p.innerHTML = p.innerHTML.replace(/\s*•\s*Nhắc mốc 12 tháng dự bị/g, "");
                }
            });
        };

        // 2. Thay thẻ KPI thứ 4 ("Cảnh báo mốc 12 tháng") thành "Đã cấp số (-NQ / -NX)"
        ToChucApp.renderStats = function () {
            const el = document.getElementById("tc-stats-grid");
            if (!el) return;
            const ketNapCount = this.records.filter(r => r.record_type === "ket-nap").length;
            const chuyenCount = this.records.filter(r => r.record_type === "chuyen-chinh-thuc").length;
            const incompleteCount = this.records.filter(r => !ToChucService.getChecklistSummary(r.record_type, r.checklist).isComplete).length;
            const issuedCount = this.records.filter(r => !!(r.decision_no || "").trim()).length;

            el.innerHTML = `
            <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div class="text-[11px] font-bold text-slate-500 uppercase">Hồ sơ Kết nạp (-NQ/ĐTN)</div>
                <div class="mt-1.5 flex items-baseline justify-between">
                    <span class="text-2xl font-black text-[#0F766E]">${ketNapCount}</span>
                    <span class="text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">Giới thiệu Đảng</span>
                </div>
            </div>
            <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div class="text-[11px] font-bold text-slate-500 uppercase">Chuyển chính thức (-NX/ĐTN)</div>
                <div class="mt-1.5 flex items-baseline justify-between">
                    <span class="text-2xl font-black text-[#005BAA]">${chuyenCount}</span>
                    <span class="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">Nhận xét ĐV dự bị</span>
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
                <div class="text-[11px] font-bold text-slate-500 uppercase">Đã cấp số (-NQ / -NX)</div>
                <div class="mt-1.5 flex items-baseline justify-between">
                    <span class="text-2xl font-black text-emerald-700">${issuedCount}</span>
                    <span class="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">Trên ${this.records.length} hồ sơ</span>
                </div>
            </div>`;
        };

        // 3. Ẩn ô "Ngày kết nạp Đảng (12 tháng dự bị)" trong hộp thoại tiếp nhận hồ sơ
        const origOpenParty = ToChucApp.openPartyModal;
        ToChucApp.openPartyModal = function () {
            origOpenParty.apply(this, arguments);
            const admInput = document.getElementById("tc-mp-admission-date");
            if (admInput && admInput.parentElement) {
                admInput.parentElement.classList.add("hidden");
                const grid = admInput.parentElement.parentElement;
                if (grid) grid.classList.remove("sm:grid-cols-2");
            }
        };

        // 4. Sắp xếp trước khi render & gắn nút sort lên tiêu đề cột sau khi render
        const origRenderActive = ToChucApp.renderActiveContent;
        ToChucApp.renderActiveContent = function () {
            if (this.partyFilterType === "probation") this.partyFilterType = "all";
            if (!this.loading) ToChucSortAndClean.applySort(this.activeTab);
            origRenderActive.call(this);
            ToChucSortAndClean.enhanceAfterRender();
        };
    }
};

ToChucSortAndClean.install();