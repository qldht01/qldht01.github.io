/* ==========================================================================
   NÂNG CẤP TỔ CHỨC CÁN BỘ:
   1. Tách riêng 2 sổ Phát triển Đảng (-NQ/ĐTN & -NX/ĐTN), không chung số với Tham mưu
   2. Luồng "Gửi dự thảo sang Tham mưu cấp số" cho các Quyết định chung (-QĐ/ĐTN)
   3. Đồng bộ 2 chiều Sổ Đảng <-> Tab 1 Phát triển Đảng
   4. Phân trang (20/50/100 dòng) + Lọc Chi đoàn + Sửa trực tiếp + Xóa hàng loạt
   File: assets/js/to-chuc-ux-upgrade.js
   ========================================================================== */

const ToChucUxUpgrade = {
    partyPage: 1,
    partyPageSize: 20,
    partyFilterUnit: "all",
    decPage: 1,
    decPageSize: 20,
    decFilterUnit: "all",
    partyBookMode: "all", // all | -NQ/ĐTN | -NX/ĐTN
    selectedPartyIds: new Set(),
    selectedDecIds: new Set(),
    _lastPartyPageIds: [],
    _lastPartyFilteredIds: [],
    _lastDecPageIds: [],
    _lastDecFilteredIds: [],
    _installed: false,

    esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    _isPartyDecision(d) {
        if (!d) return false;
        // Các bản ghi đã gắn rõ là văn bản chung (bên Tham mưu) -> không hiện ở Sổ Phát triển Đảng
        if (d.doc_group && d.doc_group !== "phat-trien-dang") return false;
        return /-(NQ|NX)\/ĐTN/i.test(d.doc_symbol || "") || d.doc_group === "phat-trien-dang";
    },

    togglePageSelect(kind, checked) {
        const ids = kind === "party" ? this._lastPartyPageIds : this._lastDecPageIds;
        const set = kind === "party" ? this.selectedPartyIds : this.selectedDecIds;
        ids.forEach(id => {
            if (checked) set.add(id);
            else set.delete(id);
        });
        ToChucApp.renderActiveContent();
    },

    toggleRowSelect(kind, id, checked) {
        const set = kind === "party" ? this.selectedPartyIds : this.selectedDecIds;
        if (checked) set.add(id);
        else set.delete(id);
        ToChucApp.renderActiveContent();
    },

    bulkDeleteFiltered(kind) {
        if (kind === "party") {
            this.bulkSoftDelete("tc_party_records", [...this._lastPartyFilteredIds], "Hồ sơ Đảng đang lọc");
        } else {
            this.bulkSoftDelete("tc_decisions", [...this._lastDecFilteredIds], "Sổ Đảng đang lọc");
        }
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
                note: d.note || "Đồng bộ từ Sổ Phát triển Đảng",
                created_by: actor,
                updated_by: actor
            });
        });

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
        const partyDecs = (ToChucApp.decisions || []).filter(d => this._isPartyDecision(d) && /-(NQ|NX)\/ĐTN/i.test(d.doc_symbol || ""));
        if (!partyDecs.length) {
            UI.toast("Không có bản ghi -NQ/ĐTN hoặc -NX/ĐTN nào trong Sổ Đảng để đồng bộ.", "info");
            return;
        }
        if (!confirm(`Đồng bộ toàn bộ ${partyDecs.length} bản ghi Nghị quyết (-NQ/ĐTN) & Nhận xét (-NX/ĐTN) hiện có sang Tab 1 (Phát triển Đảng)?\n(Các số đã tồn tại ở Tab 1 sẽ tự động được bỏ qua, không tạo trùng).`)) {
            return;
        }
        try {
            UI.toast("Đang đồng bộ dữ liệu sang Phát triển Đảng...", "info");
            const res = await this.syncPartyFromDecisionRows(partyDecs, ModuleApp.currentUser);
            DataService.addLog(ModuleApp.currentUser.fullName, "Đồng bộ Sổ Đảng sang Phát triển Đảng", `Thêm ${res.synced} hồ sơ (bỏ qua ${res.skipped} trùng số)`);
            UI.toast(`Đã đồng bộ ${res.synced} hồ sơ sang Tab 1 Phát triển Đảng${res.skipped ? ` (bỏ qua ${res.skipped} đã có)` : ""}!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi đồng bộ: " + err.message, "error");
        }
    },

    // =========================================================================
    // LUỒNG GỬI DỰ THẢO SANG BỘ PHẬN THAM MƯU (VĂN THƯ) CẤP SỐ
    // =========================================================================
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
                        <input id="tc-sd-title" type="text" required placeholder="VD: Quyết định kiện toàn BCH Chi đoàn B1D55 nhiệm kỳ 2026 - 2027" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Đính kèm tệp dự thảo Word / PDF (không bắt buộc)</label>
                        <input id="tc-sd-file" type="file" accept=".doc,.docx,.pdf,.png,.jpg,.jpeg" class="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5">
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ghi chú gửi Văn thư Tham mưu</label>
                        <textarea id="tc-sd-note" rows="2" placeholder="VD: Đề nghị Tham mưu kiểm tra thể thức và cấp số QĐ kiện toàn..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"></textarea>
                    </div>
                    <div class="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-[#005BAA]">
                        <i class="fa-solid fa-circle-info mr-1"></i>Văn bản sẽ tự chuyển sang mục <strong>3. Sổ vào số → Hồ sơ chờ cấp số</strong> bên Bộ phận Tham mưu kèm thông báo chuông. Khi cấp số xong, hệ thống sẽ tự báo số hiệu về đây.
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
        const docType = document.getElementById("tc-sd-type").value;
        const issueDate = document.getElementById("tc-sd-date").value || formatISO(new Date());
        const title = document.getElementById("tc-sd-title").value.trim();
        const note = document.getElementById("tc-sd-note").value.trim();
        const file = document.getElementById("tc-sd-file").files?.[0] || null;
        const actor = ModuleApp.currentUser?.fullName || "Cán bộ Tổ chức";
        const btn = document.getElementById("tc-sd-submit");

        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang gửi sang Tham mưu...`;

        try {
            const { url, key } = ToChucService._getConfig();
            const headers = { "apikey": key, "Content-Type": "application/json", "Prefer": "return=representation" };
            if (key.startsWith("eyJ")) headers["Authorization"] = `Bearer ${key}`;

            // 1. Tạo bản ghi chờ cấp số trong bảng tm_documents của Bộ phận Tham mưu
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

            // 2. Nếu có đính kèm tệp dự thảo -> tải lên bucket tham-muu-docs & ghi tm_doc_versions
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

            // 3. Bắn thông báo chuông sang Bộ phận Tham mưu, tổng hợp
            DataService.addNotification(
                "tham-muu",
                "info",
                "Đề nghị cấp số văn bản (Tổ chức cán bộ)",
                `${actor} gửi dự thảo ${docType}: "${title}" chờ Văn thư cấp số.`,
                actor
            );
            DataService.addLog(actor, "Gửi dự thảo sang Tham mưu cấp số", `${docType}: ${title}`);

            ToChucApp.closeModal("tc-modal-send-draft");
            UI.toast("Đã gửi dự thảo sang Bộ phận Tham mưu chờ cấp số thành công!", "success");
        } catch (err) {
            UI.toast(err.message, "error");
        } finally {
            btn.disabled = false;
            btn.innerHTML = `<i class="fa-solid fa-paper-plane mr-1"></i>Gửi Tham mưu cấp số`;
        }
    },

    // =========================================================================
    // PHÂN TRANG & XÓA NHIỀU / XÓA TOÀN BỘ ĐANG LỌC
    // =========================================================================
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

    async bulkSoftDelete(table, ids, label) {
        if (!ids || !ids.length) return;
        if (!confirm(`Chuyển ${ids.length} dòng (${label}) vào Thùng rác an toàn?`)) return;
        try {
            const actor = ModuleApp.currentUser?.fullName || "Cán bộ Tổ chức";
            const nowIso = new Date().toISOString();
            for (let i = 0; i < ids.length; i += 50) {
                const chunk = ids.slice(i, i + 50);
                await ToChucService._request(`${table}?id=in.(${chunk.join(",")})`, {
                    method: "PATCH",
                    body: JSON.stringify({ deleted_at: nowIso, deleted_by: actor })
                });
            }
            this.selectedPartyIds.clear();
            this.selectedDecIds.clear();
            DataService.addLog(actor, `Xóa hàng loạt (${label})`, `${ids.length} dòng`);
            UI.toast(`Đã chuyển ${ids.length} dòng vào Thùng rác an toàn!`, "info");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi xóa hàng loạt: " + err.message, "error");
        }
    },

    // =========================================================================
    // MODAL CHỈNH SỬA DỮ LIỆU TRONG TAB 2 (SỔ PHÁT TRIỂN ĐẢNG)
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

    _renameTab2ToPartyBook() {
        const btn = document.getElementById("tc-tab-decisions");
        if (!btn) return;
        const partyDecCount = (ToChucApp.decisions || []).filter(d => this._isPartyDecision(d)).length;
        const badge = document.getElementById("tc-badge-decisions");
        btn.innerHTML = `<i class="fa-solid fa-book-bookmark text-[#005BAA]"></i>2. Sổ Phát triển Đảng <span id="tc-badge-decisions" class="${badge ? badge.className : "px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-700"}">${partyDecCount}</span>`;
    },

    // =========================================================================
    // CÀI ĐẶT MÓC NỐI VÀO ToChucService & ToChucApp
    // =========================================================================
    install() {
        if (this._installed || typeof ToChucService === "undefined" || typeof ToChucApp === "undefined") return;
        this._installed = true;

        // 1. Khóa bộ đếm 2 sổ Phát triển Đảng độc lập hoàn toàn với Sổ tập trung bên Tham mưu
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

        // Tự động đồng bộ sang Tab 1 khi nhập File sổ giấy chứa -NQ/ĐTN hoặc -NX/ĐTN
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

        // 2. Đổi nhãn Tab 2 thành "2. Sổ Phát triển Đảng" và thêm nút "Gửi Tham mưu cấp số" trên Header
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

                // 1. Rút gọn tiêu đề (không rớt chữ "Đoàn") & bỏ dòng "Đảng viên dự bị"
                const h2 = host.querySelector("h2");
                if (h2) {
                    h2.textContent = "Phát triển Đảng & Tổ chức Đoàn";
                    h2.className = "text-lg sm:text-xl font-black tracking-tight leading-snug";
                    if (h2.parentElement) h2.parentElement.classList.add("min-w-0", "flex-1");
                    const descEl = h2.nextElementSibling;
                    if (descEl && descEl.tagName === "P") {
                        descEl.innerHTML = `Kiểm tra hồ sơ • Cấp số văn bản • Quản lý Chi đoàn & CLB`;
                    }
                }

                // 2. Gom cụm nút bên phải thành 2 hàng căn phải, phân tầng màu rõ ràng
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
                    if (btnKetNap) {
                        btnKetNap.className = `${baseCls} bg-amber-400 hover:bg-amber-300 text-slate-900 shadow`;
                        btnKetNap.innerHTML = `<i class="fa-solid fa-plus"></i>Kết nạp Đảng`;
                    }
                    if (btnChuyen) {
                        btnChuyen.className = `${baseCls} bg-white/15 hover:bg-white/25 border border-white/30 text-white`;
                        btnChuyen.innerHTML = `<i class="fa-solid fa-plus"></i>Chuyển chính thức`;
                    }
                    if (btnSend) {
                        btnSend.className = `${baseCls} bg-white/10 hover:bg-white/20 border border-amber-300/60 text-amber-200`;
                        btnSend.innerHTML = `<i class="fa-solid fa-paper-plane"></i>Gửi Tham mưu cấp số`;
                    }
                    if (btnImport) {
                        btnImport.className = `${baseCls} bg-sky-500/20 hover:bg-sky-500/35 border border-sky-300/45 text-sky-100`;
                        btnImport.innerHTML = `<i class="fa-solid fa-file-import"></i>Nhập sổ giấy`;
                    }
                    if (btnReload) {
                        btnReload.className = "w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs transition inline-flex items-center justify-center shrink-0";
                    }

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

        // 3. Nâng cấp Tab 1 (Phát triển Đảng): Phân trang + Lọc Chi đoàn + Chọn/Xóa nhiều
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
                        <td class="py-2 px-2 text-center align-top"><input type="checkbox" ${ToChucUxUpgrade.selectedPartyIds.has(r.id) ? "checked" : ""} onchange="ToChucUxUpgrade.toggleRowSelect('party', '${r.id}', this.checked)" class="w-3.5 h-3.5 accent-[#0F766E]"></td>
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
                        <td class="py-2 px-3 align-top text-[11px] text-slate-500 max-w-[150px] truncate">${this.esc(r.missing_note || r.note || "—")}</td>
                        <td class="py-2 px-3 align-top text-right whitespace-nowrap">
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

                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                        ${[
                            { id: "all", label: "Tất cả" },
                            { id: "ket-nap", label: "Kết nạp Đảng (-NQ/ĐTN)" },
                            { id: "chuyen-chinh-thuc", label: "Chuyển chính thức (-NX/ĐTN)" },
                            { id: "probation", label: "Sắp mốc 12 tháng" }
                        ].map(f => `<button onclick="ToChucUxUpgrade.partyPage=1; ToChucApp.setPartyFilter('${f.id}')" class="px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${this.partyFilterType === f.id ? "bg-[#0F766E] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">${f.label}</button>`).join("")}
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <select onchange="ToChucUxUpgrade.partyFilterUnit=this.value; ToChucUxUpgrade.partyPage=1; ToChucApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white max-w-[160px]">
                            <option value="all" ${ToChucUxUpgrade.partyFilterUnit === "all" ? "selected" : ""}>Tất cả Chi đoàn</option>
                            ${units.map(u => `<option value="${this.esc(u)}" ${ToChucUxUpgrade.partyFilterUnit === u ? "selected" : ""}>${this.esc(u)}</option>`).join("")}
                        </select>
                        <input id="tc-party-search-inp" type="text" value="${this.esc(this.partySearch)}" oninput="ToChucApp.partySearch=this.value; ToChucUxUpgrade.partyPage=1; ToChucApp.renderActiveContent(); const el=document.getElementById('tc-party-search-inp'); if(el){el.focus(); el.setSelectionRange(el.value.length, el.value.length);}" placeholder="Tìm họ tên, số NQ/NX..." class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs w-48">
                    </div>
                </div>

                ${filtered.length > 0 ? `
                <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-[11px]">
                    <span class="text-slate-500">Tick vào ô đầu dòng để xóa nhiều, hoặc dọn nhanh bộ lọc hiện tại.</span>
                    <div class="flex items-center gap-2">
                        ${selectedCount > 0 ? `<button onclick="ToChucUxUpgrade.bulkSoftDelete('tc_party_records', [...ToChucUxUpgrade.selectedPartyIds], 'Hồ sơ Đảng đã chọn')" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold">Xóa đã chọn (${selectedCount})</button>` : ""}
                        <button onclick="ToChucUxUpgrade.bulkDeleteFiltered('party')" class="px-2.5 py-1 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa toàn bộ đang lọc (${filtered.length})</button>
                    </div>
                </div>` : ""}

                <div class="overflow-x-auto border border-slate-200 rounded-xl">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                            <tr>
                                <th class="py-2 px-2 w-8 text-center"><input type="checkbox" ${allChecked ? "checked" : ""} onchange="ToChucUxUpgrade.togglePageSelect('party', this.checked)" class="w-3.5 h-3.5 accent-[#0F766E]"></th>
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
                    filtered.length, ToChucUxUpgrade.partyPage, ToChucUxUpgrade.partyPageSize,
                    "ToChucUxUpgrade.partyPage=__P__; ToChucApp.renderActiveContent()",
                    "ToChucUxUpgrade.partyPageSize=parseInt(this.value,10); ToChucUxUpgrade.partyPage=1; ToChucApp.renderActiveContent()"
                )}
            </div>`;
        };

        // 4. Nâng cấp Tab 2: Tách rõ 2 Sổ Phát triển Đảng riêng biệt (Nghị quyết -NQ/ĐTN & Nhận xét -NX/ĐTN)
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

            const totalPages = Math.max(1, Math.ceil(filtered.length / ToChucUxUpgrade.decPageSize));
            if (ToChucUxUpgrade.decPage > totalPages) ToChucUxUpgrade.decPage = totalPages;
            const start = (ToChucUxUpgrade.decPage - 1) * ToChucUxUpgrade.decPageSize;
            const pageItems = filtered.slice(start, start + ToChucUxUpgrade.decPageSize);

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
                        <td class="py-2 px-2 text-center"><input type="checkbox" ${ToChucUxUpgrade.selectedDecIds.has(d.id) ? "checked" : ""} onchange="ToChucUxUpgrade.toggleRowSelect('dec', '${d.id}', this.checked)" class="w-3.5 h-3.5 accent-[#0F766E]"></td>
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
                <div class="flex flex-wrap items-center justify-between gap-2 bg-teal-50/70 border border-teal-200 rounded-xl p-3">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <button onclick="ToChucUxUpgrade.partyBookMode='all'; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()"
                                class="px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${ToChucUxUpgrade.partyBookMode === 'all' ? 'bg-[#0F766E] text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200'}">
                            Cả 2 sổ Đảng (${partyDecisions.length})
                        </button>
                        <button onclick="ToChucUxUpgrade.partyBookMode='-NQ/ĐTN'; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()"
                                class="px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${ToChucUxUpgrade.partyBookMode === '-NQ/ĐTN' ? 'bg-rose-700 text-white shadow-sm' : 'bg-white text-rose-700 border border-rose-200'}">
                            Sổ 1: Nghị quyết Kết nạp (-NQ/ĐTN) • ${nqCount}
                        </button>
                        <button onclick="ToChucUxUpgrade.partyBookMode='-NX/ĐTN'; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()"
                                class="px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${ToChucUxUpgrade.partyBookMode === '-NX/ĐTN' ? 'bg-[#005BAA] text-white shadow-sm' : 'bg-white text-[#005BAA] border border-blue-200'}">
                            Sổ 2: Nhận xét Chuyển chính thức (-NX/ĐTN) • ${nxCount}
                        </button>
                    </div>
                    <button onclick="ToChucUxUpgrade.openSendDraftModal()" class="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-red-950 text-[11px] font-extrabold shadow-sm">
                        <i class="fa-solid fa-paper-plane mr-1"></i>Gửi QĐ chung sang Tham mưu cấp số
                    </button>
                </div>

                <div class="text-[11px] text-slate-500 px-1">
                    <i class="fa-solid fa-shield-check text-teal-600 mr-1"></i>Hai sổ <code>-NQ/ĐTN</code> và <code>-NX/ĐTN</code> chạy bộ đếm hoàn toàn độc lập, không chung số với Sổ vào số tập trung bên <strong>Bộ phận Tham mưu, tổng hợp</strong>.
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <select onchange="ToChucApp.decisionFilterYear=this.value; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                            <option value="all" ${this.decisionFilterYear === "all" ? "selected" : ""}>Tất cả năm</option>
                            ${years.map(y => `<option value="${y}" ${this.decisionFilterYear === y ? "selected" : ""}>Năm ${y}</option>`).join("")}
                        </select>
                        <select onchange="ToChucUxUpgrade.decFilterUnit=this.value; ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white max-w-[155px]">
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
                <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-[11px]">
                    <span class="text-slate-500">Tick vào ô đầu dòng để xóa nhiều, hoặc dùng nút bên phải để dọn nhanh bộ lọc hiện tại.</span>
                    <div class="flex items-center gap-2">
                        ${selectedCount > 0 ? `<button onclick="ToChucUxUpgrade.bulkSoftDelete('tc_decisions', [...ToChucUxUpgrade.selectedDecIds], 'Sổ Đảng đã chọn')" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold">Xóa đã chọn (${selectedCount})</button>` : ""}
                        <button onclick="ToChucUxUpgrade.bulkDeleteFiltered('dec')" class="px-2.5 py-1 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa toàn bộ đang lọc (${filtered.length})</button>
                    </div>
                </div>` : ""}

                <div class="overflow-x-auto border border-slate-200 rounded-xl">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                            <tr>
                                <th class="py-2 px-2 w-8 text-center"><input type="checkbox" ${allChecked ? "checked" : ""} onchange="ToChucUxUpgrade.togglePageSelect('dec', this.checked)" class="w-3.5 h-3.5 accent-[#0F766E]"></th>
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
                    filtered.length, ToChucUxUpgrade.decPage, ToChucUxUpgrade.decPageSize,
                    "ToChucUxUpgrade.decPage=__P__; ToChucApp.renderActiveContent()",
                    "ToChucUxUpgrade.decPageSize=parseInt(this.value,10); ToChucUxUpgrade.decPage=1; ToChucApp.renderActiveContent()"
                )}
            </div>`;
        };
    }
};

ToChucUxUpgrade.install();
