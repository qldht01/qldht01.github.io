/* ==========================================================================
   CHẶNG 3 + VĂN THƯ TẬP TRUNG - BỘ PHẬN THAM MƯU, TỔNG HỢP
   - Sổ vào số tập trung toàn Đoàn (tách biệt hoàn toàn với 2 sổ Đảng của Tổ chức)
   - Tiếp nhận "Hồ sơ chờ cấp số" từ các bộ phận -> Cấp số & Ban hành 1 chạm
   - Đợt tổng hợp & Đôn đốc Zalo, Túi hồ sơ & Biểu mẫu, Báo cáo tự động, Lịch tuần
   File: assets/js/tham-muu-stage3.js
   ========================================================================== */

const ThamMuuStage3 = {
    aggregations: [],
    centralDecisions: [],
    regYear: String(new Date().getFullYear()),
    regSuffix: "all",
    regSearch: "",
    regPage: 1,
    regPageSize: 20,
    selectedFolder: null,
    folderViewMode: "folders", // folders | templates
    reportPeriod: "week",
    reportFrom: "",
    reportTo: "",
    reportCode: "",
    reportTitle: "",
    editingAggId: null,
    scheduleDocId: null,
    issuingDocId: null,

    CENTRAL_SUFFIXES: [
        { code: "QD", suffix: "-QĐ/ĐTN", typeName: "Quyết định", label: "Quyết định (-QĐ/ĐTN)" },
        { code: "KH", suffix: "-KH/ĐTN", typeName: "Kế hoạch", label: "Kế hoạch (-KH/ĐTN)" },
        { code: "CV", suffix: "-CV/ĐTN", typeName: "Công văn", label: "Công văn (-CV/ĐTN)" },
        { code: "TTr", suffix: "-TTr/ĐTN", typeName: "Tờ trình", label: "Tờ trình (-TTr/ĐTN)" },
        { code: "BC", suffix: "-BC/ĐTN", typeName: "Báo cáo", label: "Báo cáo (-BC/ĐTN)" },
        { code: "TB", suffix: "-TB/ĐTN", typeName: "Thông báo", label: "Thông báo (-TB/ĐTN)" },
        { code: "GM", suffix: "-GM/ĐTN", typeName: "Giấy mời", label: "Giấy mời (-GM/ĐTN)" },
        { code: "NQ", suffix: "-NQ/ĐTN", typeName: "Nghị quyết", label: "Nghị quyết chung BCH/BTV (-NQ/ĐTN)" },
        { code: "BB", suffix: "-BB/ĐTN", typeName: "Biên bản", label: "Biên bản (-BB/ĐTN)" }
    ],

    esc(s) {
        return ThamMuuApp.esc(s);
    },

    // =========================================================================
    // 1. DỊCH VỤ API CHO tm_aggregations & SỔ VÀO SỐ TẬP TRUNG (tc_decisions)
    // =========================================================================
    async loadAggregations() {
        const { url } = ThamMuuService._cfg();
        try {
            const res = await fetch(`${url}/rest/v1/tm_aggregations?select=*&order=created_at.desc`, {
                headers: ThamMuuService._headers(),
                cache: "no-store"
            });
            if (!res.ok) throw new Error(await res.text());
            this.aggregations = await res.json();
        } catch (err) {
            console.warn("Chưa tải được tm_aggregations:", err);
            this.aggregations = [];
        }
    },

    async loadCentralDecisions() {
        const { url } = ThamMuuService._cfg();
        try {
            const res = await fetch(`${url}/rest/v1/tc_decisions?select=*&deleted_at=is.null&order=year_num.desc,seq_no.desc,created_at.desc`, {
                headers: ThamMuuService._headers(),
                cache: "no-store"
            });
            if (!res.ok) throw new Error(await res.text());
            const all = await res.json();
            // Tách biệt hoàn toàn: Sổ vào số tập trung KHÔNG lấy 2 sổ Phát triển Đảng (-NQ/-NX Đảng)
            this.centralDecisions = (all || []).filter(d => (d.doc_group || "") !== "phat-trien-dang");
        } catch (err) {
            console.warn("Chưa tải được Sổ vào số tập trung (tc_decisions):", err);
            this.centralDecisions = [];
        }
    },

    async getNextCentralSymbol(yearNum, suffixStr) {
        const { url } = ThamMuuService._cfg();
        const res = await fetch(`${url}/rest/v1/tc_decisions?select=seq_no,doc_symbol,doc_group&year_num=eq.${yearNum}`, {
            headers: ThamMuuService._headers(),
            cache: "no-store"
        });
        const rows = res.ok ? await res.json() : [];
        let maxSeq = 0;
        rows.forEach(r => {
            // Bỏ qua 2 sổ Phát triển Đảng để không lấy chung số với Nghị quyết chung
            if ((r.doc_group || "") === "phat-trien-dang") return;
            if ((r.doc_symbol || "").toUpperCase().endsWith(suffixStr.toUpperCase())) {
                const n = parseInt(r.seq_no, 10) || 0;
                if (n > maxSeq) maxSeq = n;
            }
        });
        const hasSeed = maxSeq > 0;
        const nextSeq = hasSeed ? maxSeq + 1 : 1;
        return {
            year_num: yearNum,
            maxSeq,
            hasSeed,
            seq_no: nextSeq,
            doc_symbol: `${String(nextSeq).padStart(2, "0")}${suffixStr}`
        };
    },

    async createCentralDecision(payload) {
        const { url } = ThamMuuService._cfg();
        // Kiểm tra trùng số hiệu trong Sổ tập trung cùng năm (không tính 2 sổ Đảng)
        const checkRes = await fetch(`${url}/rest/v1/tc_decisions?select=id,doc_symbol,doc_group&year_num=eq.${payload.year_num}&deleted_at=is.null`, {
            headers: ThamMuuService._headers(),
            cache: "no-store"
        });
        if (checkRes.ok) {
            const existing = await checkRes.json();
            const dup = existing.find(x =>
                (x.doc_group || "") !== "phat-trien-dang" &&
                (x.doc_symbol || "").toUpperCase() === payload.doc_symbol.toUpperCase()
            );
            if (dup) {
                throw new Error(`Số hiệu "${payload.doc_symbol}" đã tồn tại trong Sổ vào số năm ${payload.year_num}!`);
            }
        }

        const res = await fetch(`${url}/rest/v1/tc_decisions`, {
            method: "POST",
            headers: ThamMuuService._headers({
                "Content-Type": "application/json",
                "Prefer": "return=representation"
            }),
            body: JSON.stringify({
                ...payload,
                doc_group: payload.doc_group || "van-ban-chung",
                created_by: ModuleApp.currentUser.fullName
            })
        });
        if (!res.ok) throw new Error(`Ghi Sổ vào số thất bại (${res.status}): ${await res.text()}`);
        const [row] = await res.json();
        return row;
    },

    async updateCentralDecision(id, payload) {
        const { url } = ThamMuuService._cfg();
        const res = await fetch(`${url}/rest/v1/tc_decisions?id=eq.${id}`, {
            method: "PATCH",
            headers: ThamMuuService._headers({ "Content-Type": "application/json" }),
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error(`Cập nhật Sổ thất bại (${res.status}): ${await res.text()}`);
    },

    async softDeleteCentralDecision(id) {
        const { url } = ThamMuuService._cfg();
        const res = await fetch(`${url}/rest/v1/tc_decisions?id=eq.${id}`, {
            method: "PATCH",
            headers: ThamMuuService._headers({ "Content-Type": "application/json" }),
            body: JSON.stringify({
                deleted_at: new Date().toISOString(),
                deleted_by: ModuleApp.currentUser.fullName
            })
        });
        if (!res.ok) throw new Error(`Xóa bản ghi thất bại (${res.status}): ${await res.text()}`);
    },

    async createAggregation(payload) {
        const { url } = ThamMuuService._cfg();
        const res = await fetch(`${url}/rest/v1/tm_aggregations`, {
            method: "POST",
            headers: ThamMuuService._headers({
                "Content-Type": "application/json",
                "Prefer": "return=representation"
            }),
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error(`Tạo đợt tổng hợp thất bại (${res.status}): ${await res.text()}`);
        const [row] = await res.json();
        this.aggregations.unshift(row);
        DataService.addLog(ModuleApp.currentUser.fullName, "Tạo đợt tổng hợp báo cáo", payload.title);
        return row;
    },

    async patchAggregation(id, patchBody) {
        const { url } = ThamMuuService._cfg();
        const res = await fetch(`${url}/rest/v1/tm_aggregations?id=eq.${id}`, {
            method: "PATCH",
            headers: ThamMuuService._headers({ "Content-Type": "application/json" }),
            body: JSON.stringify({ ...patchBody, updated_at: new Date().toISOString() })
        });
        if (!res.ok) throw new Error(`Cập nhật đợt tổng hợp thất bại (${res.status}): ${await res.text()}`);
        const idx = this.aggregations.findIndex(a => a.id === id);
        if (idx !== -1) this.aggregations[idx] = { ...this.aggregations[idx], ...patchBody };
    },

    async deleteAggregation(id) {
        const { url } = ThamMuuService._cfg();
        const res = await fetch(`${url}/rest/v1/tm_aggregations?id=eq.${id}`, {
            method: "DELETE",
            headers: ThamMuuService._headers()
        });
        if (!res.ok) throw new Error(`Xóa đợt tổng hợp thất bại: ${await res.text()}`);
        this.aggregations = this.aggregations.filter(a => a.id !== id);
    },

    async uploadUnitFile(file, aggId) {
        if (file.size > ThamMuuService.MAX_FILE_MB * 1024 * 1024) {
            throw new Error(`Tệp vượt quá giới hạn ${ThamMuuService.MAX_FILE_MB}MB.`);
        }
        const { url } = ThamMuuService._cfg();
        const safeName = ThamMuuService._sanitizeFileName(file.name);
        const path = `aggregations/${aggId}/${Date.now()}_${safeName}`;
        const res = await fetch(`${url}/storage/v1/object/${ThamMuuService.BUCKET}/${path}`, {
            method: "POST",
            headers: ThamMuuService._headers({
                "Content-Type": file.type || "application/octet-stream",
                "x-upsert": "true"
            }),
            body: file
        });
        if (!res.ok) throw new Error(`Tải tệp nộp thất bại (${res.status}): ${await res.text()}`);
        return {
            fileName: file.name,
            fileUrl: `${url}/storage/v1/object/public/${ThamMuuService.BUCKET}/${path}`
        };
    },

    // =========================================================================
    // 2. MÓC NỐI VÀO GIAO DIỆN ThamMuuApp
    // =========================================================================
    ensureContainersAndModals() {
        const tabsEl = document.getElementById("tm-subtabs");
        if (tabsEl && tabsEl.parentElement) {
            const card = tabsEl.parentElement;
            if (card.children[1] && !card.children[1].id) card.children[1].id = "tm-filter-bar";
            if (card.children[2] && !card.children[2].id) card.children[2].id = "tm-table-wrap";
            if (!document.getElementById("tm-stage3-panel")) {
                const panel = document.createElement("div");
                panel.id = "tm-stage3-panel";
                panel.className = "hidden p-4 sm:p-5 bg-slate-50/40";
                card.appendChild(panel);
            }
        }

        const headerBtnWrap = document.querySelector("#tm-workspace .flex.flex-wrap.items-center.gap-2");
        if (headerBtnWrap && !document.getElementById("tm-s3-quick-report-btn")) {
            const btn = document.createElement("button");
            btn.id = "tm-s3-quick-report-btn";
            btn.className = "bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl shadow-sm transition flex items-center gap-1.5";
            btn.innerHTML = `<i class="fa-solid fa-file-word"></i> Báo cáo tự động`;
            btn.onclick = () => ThamMuuApp.switchSubTab("report");
            headerBtnWrap.insertBefore(btn, headerBtnWrap.lastElementChild);
        }

        if (document.getElementById("tm-s3-modal-agg")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <!-- MODAL TẠO ĐỢT TỔNG HỢP BÁO CÁO -->
        <div id="tm-s3-modal-agg" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden my-auto border border-slate-200">
                <div class="bg-emerald-700 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm sm:text-base flex items-center gap-2">
                        <i class="fa-solid fa-table-cells text-amber-300"></i> Tạo Đợt tổng hợp & Theo dõi đơn vị nộp
                    </h3>
                    <button type="button" onclick="ThamMuuStage3.closeAggModal()" class="text-white/80 hover:text-white text-lg"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form id="tm-s3-agg-form" onsubmit="ThamMuuStage3.handleCreateAgg(event)" class="p-4 sm:p-5 space-y-3.5 max-h-[82vh] overflow-y-auto">
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tên đợt tổng hợp / Báo cáo *</label>
                        <input id="tm-agg-title" type="text" required placeholder="VD: Tổng hợp báo cáo kết quả công tác Đoàn tuần 50 / Danh sách tham gia Cuộc thi..."
                               class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Loại đợt tổng hợp</label>
                            <select id="tm-agg-period" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-slate-50">
                                <option value="Định kỳ tuần">Báo cáo định kỳ tuần</option>
                                <option value="Định kỳ tháng">Báo cáo định kỳ tháng</option>
                                <option value="Chuyên đề" selected>Tổng hợp chuyên đề / Sự kiện</option>
                                <option value="Đột xuất">Yêu cầu đột xuất</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Hạn cuối nộp báo cáo *</label>
                            <input id="tm-agg-deadline" type="date" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Yêu cầu nội dung / Biểu mẫu kèm theo</label>
                        <textarea id="tm-agg-desc" rows="2" placeholder="VD: Các đơn vị gửi file Word + số liệu quân số tham gia trước 16h00..."
                                  class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"></textarea>
                    </div>
                    <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                        <div class="flex items-center justify-between">
                            <span class="text-xs font-extrabold text-slate-700">1. Chọn các Bộ phận chuyên môn cần nộp</span>
                            <button type="button" onclick="ThamMuuStage3.toggleAllAggComms()" class="text-[11px] text-[#005BAA] font-bold hover:underline">Chọn / Bỏ tất cả</button>
                        </div>
                        <div id="tm-agg-comm-checks" class="grid grid-cols-1 sm:grid-cols-2 gap-2"></div>
                        <div class="pt-2 border-t border-slate-200">
                            <div class="flex items-center justify-between mb-1">
                                <label class="text-xs font-extrabold text-slate-700">2. Thêm các Liên chi đoàn / Đơn vị cơ sở khác (mỗi đơn vị 1 dòng)</label>
                                <button type="button" onclick="ThamMuuStage3.fillSampleLCD()" class="text-[11px] text-emerald-700 font-bold hover:underline">+ Gợi ý mẫu LCĐ</button>
                            </div>
                            <textarea id="tm-agg-custom-units" rows="3" placeholder="VD:&#10;Liên chi đoàn Khóa D54&#10;Liên chi đoàn Khóa D55"
                                      class="w-full border border-slate-300 bg-white rounded-xl px-3 py-2 text-xs"></textarea>
                        </div>
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThamMuuStage3.closeAggModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button id="tm-agg-submit" type="submit" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm">
                            <i class="fa-solid fa-plus mr-1"></i>Tạo đợt tổng hợp
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <!-- MODAL ĐƯA VĂN BẢN LÊN LỊCH TUẦN CHUNG (1 CHẠM) -->
        <div id="tm-s3-modal-sched" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm sm:text-base flex items-center gap-2">
                        <i class="fa-solid fa-calendar-plus text-amber-300"></i> Đưa sự kiện từ văn bản lên Lịch tuần chung
                    </h3>
                    <button type="button" onclick="ThamMuuStage3.closeScheduleModal()" class="text-white/80 hover:text-white text-lg"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ThamMuuStage3.handleSaveSchedule(event)" class="p-4 sm:p-5 space-y-3">
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Nội dung / Tên sự kiện trên Lịch tuần *</label>
                        <input id="tm-sc-title" type="text" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày diễn ra *</label>
                            <input id="tm-sc-date" type="date" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Buổi</label>
                            <select id="tm-sc-session" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-slate-50">
                                <option value="Sáng">Sáng</option>
                                <option value="Chiều">Chiều</option>
                                <option value="Tối">Tối</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Giờ bắt đầu</label>
                            <input id="tm-sc-time" type="text" value="08:00" placeholder="08:00 - 11:00" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Địa điểm</label>
                            <input id="tm-sc-loc" type="text" placeholder="VD: Hội trường lớn / VP Đoàn" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Chủ trì / Phụ trách</label>
                            <input id="tm-sc-host" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Gắn Bộ phận phối hợp</label>
                        <select id="tm-sc-comm" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold bg-white"></select>
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThamMuuStage3.closeScheduleModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold">
                            <i class="fa-solid fa-calendar-check mr-1"></i>Đưa lên Lịch tuần
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <!-- MODAL COPY TIN NHẮN ZALO -->
        <div id="tm-s3-modal-zalo" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-sky-600 px-5 py-3 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm flex items-center gap-2"><i class="fa-solid fa-comment-dots"></i> Tin nhắn Đôn đốc Zalo (Sẵn sàng dán)</h3>
                    <button type="button" onclick="document.getElementById('tm-s3-modal-zalo').classList.add('hidden')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div class="p-4 space-y-3">
                    <textarea id="tm-zalo-preview" rows="10" class="w-full border border-slate-300 rounded-xl p-3 text-xs leading-relaxed bg-slate-50 font-sans"></textarea>
                    <div class="flex justify-end gap-2">
                        <button type="button" onclick="document.getElementById('tm-s3-modal-zalo').classList.add('hidden')" class="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Đóng</button>
                        <button type="button" onclick="ThamMuuStage3.copyZaloTextarea()" class="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold">
                            <i class="fa-regular fa-copy mr-1"></i>Sao chép tin nhắn
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- MODAL CẤP SỐ / SỬA SỐ TRONG SỔ VÀO SỐ TẬP TRUNG -->
        <div id="tm-s3-modal-reg" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="tm-reg-modal-title" class="font-extrabold text-sm flex items-center gap-2"><i class="fa-solid fa-hashtag text-amber-300"></i> Cấp số văn bản (Sổ tập trung)</h3>
                    <button type="button" onclick="document.getElementById('tm-s3-modal-reg').classList.add('hidden')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ThamMuuStage3.handleSaveRegistryEntry(event)" class="p-4 sm:p-5 space-y-3">
                    <input type="hidden" id="tm-reg-edit-id">
                    <input type="hidden" id="tm-reg-source-doc-id">
                    <div id="tm-reg-seed-hint" class="hidden rounded-xl px-3 py-2 text-[11px]"></div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Loại ký hiệu văn bản</label>
                            <select id="tm-reg-suffix-sel" onchange="ThamMuuStage3.refreshCentralNumberSuggestion()" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold bg-slate-50">
                                ${this.CENTRAL_SUFFIXES.map(s => `<option value="${s.suffix}">${s.label}</option>`).join("")}
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày ban hành *</label>
                            <input id="tm-reg-date" type="date" required onchange="ThamMuuStage3.refreshCentralNumberSuggestion()" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Số, ký hiệu cấp chính thức *</label>
                        <input id="tm-reg-symbol" type="text" required placeholder="VD: 15-QĐ/ĐTN" class="w-full border-2 border-blue-300 bg-blue-50/40 rounded-xl px-3 py-2 text-sm font-mono font-black text-[#005BAA]">
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Trích yếu nội dung văn bản *</label>
                        <input id="tm-reg-title" type="text" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Bộ phận soạn thảo / Đơn vị</label>
                            <input id="tm-reg-unit" type="text" placeholder="VD: Tổ chức cán bộ / LCĐ..." class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Người ký</label>
                            <input id="tm-reg-signer" type="text" value="Bí thư Đoàn Học viện" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ghi chú văn thư</label>
                        <input id="tm-reg-note" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="document.getElementById('tm-s3-modal-reg').classList.add('hidden')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button id="tm-reg-submit-btn" type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow">
                            <i class="fa-solid fa-check-double mr-1"></i>Xác nhận cấp số
                        </button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    injectCalendarButtons() {
        document.querySelectorAll('#tm-docs-tbody button[onclick^="ThamMuuApp.pushToTask("]').forEach(btn => {
            if (btn.dataset.s3CalAdded) return;
            const m = btn.getAttribute("onclick").match(/pushToTask\('([^']+)'\)/);
            if (!m) return;
            btn.dataset.s3CalAdded = "1";
            const calBtn = document.createElement("button");
            calBtn.className = "text-xs bg-amber-50 hover:bg-amber-100 text-amber-700 px-2.5 py-1.5 rounded-lg font-bold mr-1";
            calBtn.title = "Đưa sự kiện lên Lịch tuần chung";
            calBtn.innerHTML = `<i class="fa-solid fa-calendar-plus"></i>`;
            calBtn.onclick = () => ThamMuuStage3.openScheduleModal(m[1]);
            btn.insertAdjacentElement("afterend", calBtn);
        });

        const viewerTaskBtn = document.querySelector('#tm-v-meta button[onclick^="ThamMuuApp.pushToTask("]');
        if (viewerTaskBtn && !viewerTaskBtn.dataset.s3CalAdded) {
            const m = viewerTaskBtn.getAttribute("onclick").match(/pushToTask\('([^']+)'\)/);
            if (m) {
                viewerTaskBtn.dataset.s3CalAdded = "1";
                const calBtn = document.createElement("button");
                calBtn.className = "bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold py-2 px-3 rounded-xl transition";
                calBtn.innerHTML = `<i class="fa-solid fa-calendar-plus mr-1"></i>Lên Lịch tuần`;
                calBtn.onclick = () => ThamMuuStage3.openScheduleModal(m[1]);
                viewerTaskBtn.insertAdjacentElement("afterend", calBtn);
            }
        }
    },

    renderSubTabsExtended() {
        const activeDocs = ThamMuuApp.docs.filter(d => !d.deleted_at);
        const trashDocs = ThamMuuApp.docs.filter(d => !!d.deleted_at);
        const pendingNumberCount = activeDocs.filter(d => d.status === "Chờ cấp số").length;
        const activeAggs = this.aggregations.filter(a => a.status !== "Đã chốt sổ").length;
        const folderCount = new Set(activeDocs.map(d => (d.folder_tag || "").trim()).filter(Boolean)).size;

        const tabs = [
            { id: "tham-muu", icon: "fa-file-signature", label: "1. Tham mưu", count: activeDocs.filter(d => d.category === "tham-muu").length },
            { id: "tong-hop", icon: "fa-layer-group", label: "2. Tổng hợp", count: activeDocs.filter(d => d.category === "tong-hop").length },
            { id: "registry", icon: "fa-book-journal-whills", label: "3. Sổ vào số", count: this.centralDecisions.length, alertCount: pendingNumberCount },
            { id: "aggregations", icon: "fa-table-cells", label: "4. Đợt tổng hợp", count: activeAggs },
            { id: "folders", icon: "fa-folder-tree", label: "5. Túi hồ sơ & Mẫu", count: folderCount },
            { id: "report", icon: "fa-file-word", label: "6. Báo cáo tự động", count: null },
            { id: "archive", icon: "fa-box-archive", label: "7. Toàn bộ kho", count: activeDocs.length },
            { id: "trash", icon: "fa-trash-arrow-up", label: "Thùng rác", count: trashDocs.length }
        ];

        const box = document.getElementById("tm-subtabs");
        if (!box) return;
        box.className = "border-b border-slate-200 px-3 sm:px-4 pt-2.5 flex items-center gap-1 overflow-x-auto flex-nowrap bg-slate-50/70";
        box.innerHTML = tabs.map(t => {
            const active = ThamMuuApp.subTab === t.id;
            return `
            <button onclick="ThamMuuApp.switchSubTab('${t.id}')"
                    class="whitespace-nowrap shrink-0 px-3 py-2 text-xs font-extrabold rounded-t-xl border-b-2 transition flex items-center gap-1.5 ${active ? 'bg-white text-[#005BAA] border-[#005BAA]' : 'text-slate-500 border-transparent hover:text-slate-800 hover:bg-white/60'}">
                <i class="fa-solid ${t.icon}"></i>
                <span>${t.label}</span>
                ${t.alertCount > 0 ? `<span title="${t.alertCount} hồ sơ bộ phận gửi chờ cấp số" class="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-600 text-white font-black animate-pulse">${t.alertCount} chờ</span>` : ""}
                ${t.count !== null ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-blue-100 text-[#005BAA]' : 'bg-slate-200/80 text-slate-600'}">${t.count}</span>` : ""}
            </button>`;
        }).join("");
    },

    renderStage3Panel(tabId) {
        const panel = document.getElementById("tm-stage3-panel");
        if (!panel) return;
        if (tabId === "registry") this.renderCentralRegistryTab(panel);
        else if (tabId === "aggregations") this.renderAggregationsTab(panel);
        else if (tabId === "folders") this.renderFoldersAndTemplatesTab(panel);
        else if (tabId === "report") this.renderAutoReportTab(panel);
    },

    // =========================================================================
    // 2B. TAB 3: SỔ VÀO SỐ TẬP TRUNG & TIẾP NHẬN HỒ SƠ CHỜ CẤP SỐ TỪ CÁC BỘ PHẬN
    // =========================================================================
    renderCentralRegistryTab(panel) {
        const canWrite = ThamMuuApp.canWrite();
        const isMgr = ThamMuuApp.isManager();
        const pendingDocs = ThamMuuApp.docs.filter(d => !d.deleted_at && d.status === "Chờ cấp số");

        const years = [...new Set([String(new Date().getFullYear()), ...this.centralDecisions.map(d => String(d.year_num))])].sort((a, b) => b - a);
        const q = this.regSearch.trim().toLowerCase();

        const filtered = this.centralDecisions.filter(d => {
            if (this.regYear !== "all" && String(d.year_num) !== this.regYear) return false;
            if (this.regSuffix !== "all" && !(d.doc_symbol || "").toUpperCase().includes(this.regSuffix.toUpperCase())) return false;
            if (q) {
                const hay = `${d.doc_symbol} ${d.title} ${d.related_unit} ${d.signer} ${d.note}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const totalPages = Math.max(1, Math.ceil(filtered.length / this.regPageSize));
        if (this.regPage > totalPages) this.regPage = totalPages;
        const start = (this.regPage - 1) * this.regPageSize;
        const pageItems = filtered.slice(start, start + this.regPageSize);

        panel.innerHTML = `
        <div class="space-y-4">
            <!-- PHẦN A: HÀNG CHỜ VĂN THƯ (HỒ SƠ DỰ THẢO CÁC BỘ PHẬN GỬI SANG CHỜ CẤP SỐ) -->
            <div class="bg-white rounded-2xl border ${pendingDocs.length > 0 ? "border-amber-300 shadow-sm" : "border-slate-200"} overflow-hidden">
                <div class="px-4 py-3 ${pendingDocs.length > 0 ? "bg-amber-50/90 border-b border-amber-200" : "bg-slate-50 border-b border-slate-200"} flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h4 class="font-extrabold text-sm ${pendingDocs.length > 0 ? "text-amber-900" : "text-slate-700"} flex items-center gap-1.5">
                            <i class="fa-solid fa-stamp text-amber-600"></i>
                            Hồ sơ dự thảo chờ Văn thư cấp số (${pendingDocs.length})
                        </h4>
                        <p class="text-[11px] text-slate-500">Các Bộ phận chuyên môn (Tổ chức, Hậu cần, Thi đua, Cuộc thi...) gửi dự thảo sang để Tham mưu kiểm tra thể thức và cấp số chính thức.</p>
                    </div>
                </div>
                ${pendingDocs.length === 0
                    ? `<div class="p-4 text-xs text-slate-400 italic text-center">Hiện không có văn bản dự thảo nào đang chờ cấp số.</div>`
                    : `<div class="divide-y divide-slate-100">
                        ${pendingDocs.map(d => `
                        <div class="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-amber-50/30">
                            <div class="min-w-0 flex-1">
                                <div class="flex flex-wrap items-center gap-1.5 mb-1">
                                    <span class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900">Chờ cấp số</span>
                                    <span class="text-[10px] font-bold bg-blue-50 text-[#005BAA] px-2 py-0.5 rounded">${this.esc(d.doc_type)}</span>
                                    <span class="text-[11px] text-slate-500 font-semibold">Đơn vị gửi: <strong>${this.esc(d.issuer_or_receiver || d.created_by)}</strong></span>
                                </div>
                                <div class="font-extrabold text-slate-800 text-xs sm:text-sm">${this.esc(d.title)}</div>
                                ${d.summary ? `<div class="text-[11px] text-slate-500 mt-0.5">${this.esc(d.summary)}</div>` : ""}
                            </div>
                            <div class="flex items-center gap-2 shrink-0">
                                ${d.has_file ? `<button onclick="ThamMuuApp.openViewer('${d.id}')" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-[#005BAA] text-xs font-bold"><i class="fa-solid fa-eye mr-1"></i>Xem dự thảo</button>` : ""}
                                ${canWrite ? `<button onclick="ThamMuuStage3.openIssueForDraftModal('${d.id}')" class="px-3.5 py-1.5 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow-sm"><i class="fa-solid fa-hashtag mr-1"></i>Cấp số & Ban hành</button>` : ""}
                            </div>
                        </div>`).join("")}
                    </div>`}
            </div>

            <!-- PHẦN B: SỔ VÀO SỐ TẬP TRUNG TOÀN ĐOÀN -->
            <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div class="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-white to-blue-50/40">
                    <div>
                        <h4 class="font-extrabold text-slate-800 text-sm sm:text-base flex items-center gap-1.5">
                            <i class="fa-solid fa-book-journal-whills text-[#005BAA]"></i>
                            Sổ vào số Văn bản tập trung toàn Đoàn
                        </h4>
                        <p class="text-[11px] text-slate-500 mt-0.5">
                            Quản lý thống nhất Quyết định (<code>-QĐ/ĐTN</code>), Kế hoạch, Công văn, Tờ trình, Báo cáo, Nghị quyết chung.
                            <span class="text-[#0F766E] font-semibold">(2 sổ Nghị quyết & Nhận xét Phát triển Đảng chạy độc lập bên Tổ chức cán bộ)</span>
                        </p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <button onclick="ThamMuuStage3.exportCentralRegistryCSV()" class="px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                            <i class="fa-solid fa-file-excel mr-1"></i>Xuất Sổ Excel
                        </button>
                        ${canWrite ? `
                        <button onclick="ThamMuuStage3.openManualRegistryModal()" class="px-3.5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow-sm">
                            <i class="fa-solid fa-plus mr-1"></i>Cấp số mới
                        </button>` : ""}
                    </div>
                </div>

                <!-- Bộ lọc Sổ -->
                <div class="p-3.5 border-b border-slate-100 flex flex-wrap items-center gap-2 bg-slate-50/50">
                    <select onchange="ThamMuuStage3.regYear=this.value; ThamMuuStage3.regPage=1; ThamMuuStage3.renderStage3Panel('registry')" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.regYear === "all" ? "selected" : ""}>Tất cả năm</option>
                        ${years.map(y => `<option value="${y}" ${this.regYear === y ? "selected" : ""}>Năm ${y}</option>`).join("")}
                    </select>
                    <select onchange="ThamMuuStage3.regSuffix=this.value; ThamMuuStage3.regPage=1; ThamMuuStage3.renderStage3Panel('registry')" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.regSuffix === "all" ? "selected" : ""}>Tất cả ký hiệu</option>
                        ${this.CENTRAL_SUFFIXES.map(s => `<option value="${s.suffix}" ${this.regSuffix === s.suffix ? "selected" : ""}>${s.label}</option>`).join("")}
                    </select>
                    <input id="tm-reg-search-inp" type="text" value="${this.esc(this.regSearch)}"
                           oninput="ThamMuuStage3.regSearch=this.value; ThamMuuStage3.regPage=1; ThamMuuStage3.renderStage3Panel('registry'); const el=document.getElementById('tm-reg-search-inp'); if(el){el.focus(); el.setSelectionRange(el.value.length, el.value.length);}"
                           placeholder="Tìm số hiệu, trích yếu, bộ phận..." class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs flex-1 min-w-[200px] bg-white">
                </div>

                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead>
                            <tr class="bg-slate-50 text-[10.5px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                                <th class="px-4 py-2.5 whitespace-nowrap">Số, ký hiệu</th>
                                <th class="px-4 py-2.5 whitespace-nowrap">Ngày ban hành</th>
                                <th class="px-4 py-2.5">Trích yếu nội dung</th>
                                <th class="px-4 py-2.5 whitespace-nowrap">Bộ phận / Đơn vị</th>
                                <th class="px-4 py-2.5 whitespace-nowrap">Người ký / Văn thư</th>
                                <th class="px-4 py-2.5 text-right whitespace-nowrap">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 text-xs">
                            ${pageItems.length === 0
                                ? `<tr><td colspan="6" class="py-10 text-center text-slate-400 italic">Chưa có bản ghi nào trong Sổ vào số tập trung khớp bộ lọc hiện tại.</td></tr>`
                                : pageItems.map(d => `
                                <tr class="hover:bg-blue-50/30">
                                    <td class="px-4 py-2.5 font-mono font-black text-[#005BAA] whitespace-nowrap">${this.esc(d.doc_symbol)}</td>
                                    <td class="px-4 py-2.5 text-slate-600 whitespace-nowrap">${d.issue_date ? UI.formatDateVN(d.issue_date) : "—"}</td>
                                    <td class="px-4 py-2.5 font-bold text-slate-800">${this.esc(d.title)}${d.note ? `<div class="text-[10.5px] font-normal text-slate-400 mt-0.5">${this.esc(d.note)}</div>` : ""}</td>
                                    <td class="px-4 py-2.5 text-slate-600 whitespace-nowrap">${this.esc(d.related_unit || "—")}</td>
                                    <td class="px-4 py-2.5 text-[11px] text-slate-500">${this.esc(d.signer || "—")}<span class="block text-[10px] text-slate-400">Vào sổ: ${this.esc(d.created_by)}</span></td>
                                    <td class="px-4 py-2.5 text-right whitespace-nowrap">
                                        ${canWrite ? `<button onclick="ThamMuuStage3.openEditRegistryModal('${d.id}')" title="Sửa dòng sổ" class="p-1.5 rounded-lg text-[#005BAA] hover:bg-blue-50"><i class="fa-solid fa-pen-to-square"></i></button>` : ""}
                                        ${isMgr ? `<button onclick="ThamMuuStage3.handleDeleteRegistryEntry('${d.id}')" title="Xóa dòng sổ" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>` : ""}
                                    </td>
                                </tr>`).join("")}
                        </tbody>
                    </table>
                </div>

                ${filtered.length > 0 ? `
                <div class="px-4 py-2.5 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <div class="flex items-center gap-2">
                        <span>Hiển thị <strong>${start + 1}–${Math.min(filtered.length, start + this.regPageSize)}</strong> / <strong>${filtered.length}</strong> dòng</span>
                        <select onchange="ThamMuuStage3.regPageSize=parseInt(this.value,10); ThamMuuStage3.regPage=1; ThamMuuStage3.renderStage3Panel('registry')" class="border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold bg-white">
                            ${[20, 50, 100].map(n => `<option value="${n}" ${this.regPageSize === n ? "selected" : ""}>${n} dòng/trang</option>`).join("")}
                        </select>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <button ${this.regPage <= 1 ? "disabled" : ""} onclick="ThamMuuStage3.regPage--; ThamMuuStage3.renderStage3Panel('registry')" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white disabled:opacity-40 text-[11px] font-bold">‹ Trước</button>
                        <span class="px-2.5 py-1 rounded-lg bg-[#005BAA] text-white text-[11px] font-extrabold">Trang ${this.regPage}/${totalPages}</span>
                        <button ${this.regPage >= totalPages ? "disabled" : ""} onclick="ThamMuuStage3.regPage++; ThamMuuStage3.renderStage3Panel('registry')" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white disabled:opacity-40 text-[11px] font-bold">Sau ›</button>
                    </div>
                </div>` : ""}
            </div>
        </div>`;
    },

    async refreshCentralNumberSuggestion() {
        const editId = document.getElementById("tm-reg-edit-id").value;
        if (editId) return; // Đang sửa không tự ghi đè số cũ
        const suffix = document.getElementById("tm-reg-suffix-sel").value;
        const dateVal = document.getElementById("tm-reg-date").value || formatISO(new Date());
        const yearNum = parseInt(dateVal.slice(0, 4), 10) || new Date().getFullYear();
        const hint = document.getElementById("tm-reg-seed-hint");

        try {
            const next = await this.getNextCentralSymbol(yearNum, suffix);
            document.getElementById("tm-reg-symbol").value = next.doc_symbol;
            hint.classList.remove("hidden");
            if (next.hasSeed) {
                hint.className = "rounded-xl px-3 py-2 text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-800";
                hint.innerHTML = `<i class="fa-solid fa-circle-check mr-1"></i>Số gần nhất năm ${yearNum} cho <code>${suffix}</code> là <strong>${String(next.maxSeq).padStart(2, "0")}${suffix}</strong> → tự động gợi ý số tiếp theo <strong>${next.doc_symbol}</strong>.`;
            } else {
                hint.className = "rounded-xl px-3 py-2 text-[11px] bg-amber-50 border border-amber-200 text-amber-900";
                hint.innerHTML = `<i class="fa-solid fa-circle-info mr-1"></i>Chưa có số <code>${suffix}</code> nào trong Sổ tập trung năm ${yearNum}. Đồng chí có thể giữ <strong>${next.doc_symbol}</strong> hoặc sửa khớp theo sổ giấy hiện có.`;
            }
        } catch (err) {
            console.warn(err);
        }
    },

    async openManualRegistryModal() {
        document.getElementById("tm-reg-edit-id").value = "";
        document.getElementById("tm-reg-source-doc-id").value = "";
        document.getElementById("tm-reg-modal-title").innerHTML = `<i class="fa-solid fa-hashtag text-amber-300"></i> Cấp số mới (Sổ tập trung toàn Đoàn)`;
        document.getElementById("tm-reg-suffix-sel").value = "-QĐ/ĐTN";
        document.getElementById("tm-reg-date").value = formatISO(new Date());
        document.getElementById("tm-reg-title").value = "";
        document.getElementById("tm-reg-unit").value = "Tham mưu, tổng hợp";
        document.getElementById("tm-reg-signer").value = "Bí thư Đoàn Học viện";
        document.getElementById("tm-reg-note").value = "";
        document.getElementById("tm-s3-modal-reg").classList.remove("hidden");
        await this.refreshCentralNumberSuggestion();
    },

    async openIssueForDraftModal(docId) {
        const d = ThamMuuApp.docs.find(x => x.id === docId);
        if (!d) return;
        const matched = this.CENTRAL_SUFFIXES.find(s => s.typeName === d.doc_type) || this.CENTRAL_SUFFIXES[0];

        document.getElementById("tm-reg-edit-id").value = "";
        document.getElementById("tm-reg-source-doc-id").value = d.id;
        document.getElementById("tm-reg-modal-title").innerHTML = `<i class="fa-solid fa-stamp text-amber-300"></i> Cấp số & Ban hành cho dự thảo bộ phận`;
        document.getElementById("tm-reg-suffix-sel").value = matched.suffix;
        document.getElementById("tm-reg-date").value = d.issue_date || formatISO(new Date());
        document.getElementById("tm-reg-title").value = d.title || "";
        document.getElementById("tm-reg-unit").value = d.issuer_or_receiver || d.created_by || "";
        document.getElementById("tm-reg-signer").value = "Bí thư Đoàn Học viện";
        document.getElementById("tm-reg-note").value = d.summary || `Cấp số theo đề nghị của ${d.issuer_or_receiver || d.created_by}`;
        document.getElementById("tm-s3-modal-reg").classList.remove("hidden");
        await this.refreshCentralNumberSuggestion();
    },

    openEditRegistryModal(id) {
        const d = this.centralDecisions.find(x => x.id === id);
        if (!d) return;
        document.getElementById("tm-reg-edit-id").value = d.id;
        document.getElementById("tm-reg-source-doc-id").value = "";
        document.getElementById("tm-reg-modal-title").innerHTML = `<i class="fa-solid fa-pen-to-square text-amber-300"></i> Chỉnh sửa dòng Sổ vào số tập trung`;
        document.getElementById("tm-reg-seed-hint").classList.add("hidden");
        document.getElementById("tm-reg-date").value = d.issue_date || "";
        document.getElementById("tm-reg-symbol").value = d.doc_symbol || "";
        document.getElementById("tm-reg-title").value = d.title || "";
        document.getElementById("tm-reg-unit").value = d.related_unit || "";
        document.getElementById("tm-reg-signer").value = d.signer || "";
        document.getElementById("tm-reg-note").value = d.note || "";
        document.getElementById("tm-s3-modal-reg").classList.remove("hidden");
    },

    async handleSaveRegistryEntry(e) {
        e.preventDefault();
        const editId = document.getElementById("tm-reg-edit-id").value;
        const sourceDocId = document.getElementById("tm-reg-source-doc-id").value;
        const symbol = document.getElementById("tm-reg-symbol").value.trim();
        const issueDate = document.getElementById("tm-reg-date").value || formatISO(new Date());
        const title = document.getElementById("tm-reg-title").value.trim();
        const unit = document.getElementById("tm-reg-unit").value.trim();
        const signer = document.getElementById("tm-reg-signer").value.trim();
        const note = document.getElementById("tm-reg-note").value.trim();

        const seqMatch = symbol.match(/^(\d+)/);
        const seq_no = seqMatch ? parseInt(seqMatch[1], 10) : 0;
        const year_num = parseInt(issueDate.slice(0, 4), 10) || new Date().getFullYear();

        const btn = document.getElementById("tm-reg-submit-btn");
        btn.disabled = true;
        try {
            if (editId) {
                await this.updateCentralDecision(editId, {
                    year_num, seq_no, doc_symbol: symbol, issue_date: issueDate,
                    title, related_unit: unit, signer, note
                });
                DataService.addLog(ModuleApp.currentUser.fullName, "Sửa Sổ vào số tập trung", `${symbol} — ${title}`);
                UI.toast(`Đã cập nhật số ${symbol} trong Sổ tập trung!`, "success");
            } else {
                await this.createCentralDecision({
                    year_num, seq_no, doc_symbol: symbol, doc_group: "van-ban-chung",
                    issue_date: issueDate, title, related_unit: unit, signer, note
                });

                // Nếu cấp số cho dự thảo bộ phận gửi sang -> cập nhật lại tm_documents & bắn thông báo trả số
                if (sourceDocId) {
                    const srcDoc = ThamMuuApp.docs.find(x => x.id === sourceDocId);
                    await ThamMuuService._patchDoc(sourceDocId, {
                        doc_code: symbol,
                        issue_date: issueDate,
                        status: "Đã ban hành",
                        updated_by: ModuleApp.currentUser.fullName,
                        updated_at: new Date().toISOString()
                    });

                    // Bắn thông báo trả số về cho bộ phận đã gửi (nhận diện qua tag hoặc đơn vị)
                    const commMap = [
                        { id: "to-chuc", re: /tổ\s*chức|to-chuc/i },
                        { id: "hau-can", re: /hậu\s*cần|hau-can/i },
                        { id: "thi-dua", re: /thi\s*đua|thi-dua/i },
                        { id: "cuoc-thi", re: /cuộc\s*thi|cuoc-thi/i },
                        { id: "ky-thuat", re: /kỹ\s*thuật|ky-thuat/i }
                    ];
                    const hintStr = `${srcDoc?.folder_tag || ""} ${srcDoc?.issuer_or_receiver || ""} ${unit}`;
                    const hit = commMap.find(c => c.re.test(hintStr));
                    if (hit) {
                        DataService.addNotification(
                            hit.id,
                            "approve",
                            `Văn thư đã cấp số ${symbol}`,
                            `Bộ phận Tham mưu đã cấp số chính thức "${symbol}" (ngày ${UI.formatDateVN(issueDate)}) cho văn bản: "${title}".`,
                            ModuleApp.currentUser.fullName
                        );
                    }
                }

                DataService.addLog(ModuleApp.currentUser.fullName, "Cấp số Sổ tập trung", `${symbol} — ${title}`);
                UI.toast(`Đã cấp số chính thức ${symbol} và ghi vào Sổ tập trung!`, "success");
            }

            document.getElementById("tm-s3-modal-reg").classList.add("hidden");
            await ThamMuuApp.reload();
        } catch (err) {
            UI.toast(err.message, "error");
        } finally {
            btn.disabled = false;
        }
    },

    async handleDeleteRegistryEntry(id) {
        const d = this.centralDecisions.find(x => x.id === id);
        if (!d) return;
        if (!confirm(`Xóa bản ghi số "${d.doc_symbol}" khỏi Sổ vào số tập trung?`)) return;
        try {
            await this.softDeleteCentralDecision(id);
            DataService.addLog(ModuleApp.currentUser.fullName, "Xóa dòng Sổ vào số tập trung", `${d.doc_symbol} — ${d.title}`);
            UI.toast("Đã xóa dòng khỏi Sổ vào số tập trung.", "info");
            await ThamMuuApp.reload();
        } catch (err) {
            UI.toast(err.message, "error");
        }
    },

    exportCentralRegistryCSV() {
        const headers = ["STT", "Số ký hiệu", "Ngày ban hành", "Trích yếu nội dung", "Bộ phận / Đơn vị", "Người ký", "Văn thư vào sổ", "Ghi chú"];
        const escCell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
        const rows = this.centralDecisions.map((d, i) => [
            i + 1, d.doc_symbol, d.issue_date || "", d.title, d.related_unit || "", d.signer || "", d.created_by || "", d.note || ""
        ].map(escCell).join(","));
        const csv = "\uFEFF" + [headers.map(escCell).join(","), ...rows].join("\r\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
        a.download = `SoVaoSo_TapTrung_DoanHV_${formatISO(new Date())}.csv`;
        a.click();
        UI.toast(`Đã xuất ${this.centralDecisions.length} dòng Sổ vào số tập trung!`, "success");
    },

    // =========================================================================
    // 3. TAB 4: MA TRẬN ĐỢT TỔNG HỢP & ĐÔN ĐỐC ZALO 1 CHẠM
    // =========================================================================
    renderAggregationsTab(panel) {
        const canWrite = ThamMuuApp.canWrite();
        const isMgr = ThamMuuApp.isManager();

        panel.innerHTML = `
            <div class="space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
                    <div>
                        <h4 class="font-extrabold text-slate-800 text-sm sm:text-base"><i class="fa-solid fa-table-cells text-emerald-600 mr-1.5"></i>Ma trận theo dõi Đợt tổng hợp báo cáo & Số liệu</h4>
                        <p class="text-xs text-slate-500 mt-0.5">Theo dõi từng Bộ phận / Liên chi đoàn đã nộp hay quá hạn, đính kèm tệp nộp và tạo tin nhắn điểm danh Zalo 1 chạm.</p>
                    </div>
                    ${canWrite ? `
                    <button onclick="ThamMuuStage3.openAggModal()" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-sm transition">
                        <i class="fa-solid fa-plus mr-1"></i>Tạo đợt tổng hợp mới
                    </button>` : ""}
                </div>

                ${this.aggregations.length === 0 ? `
                    <div class="bg-white rounded-2xl border border-dashed border-slate-300 py-12 px-6 text-center">
                        <i class="fa-solid fa-clipboard-list text-3xl text-slate-300 mb-2"></i>
                        <div class="font-bold text-slate-600 text-sm">Chưa có đợt tổng hợp báo cáo nào</div>
                        <p class="text-xs text-slate-400 mt-1">Bấm "Tạo đợt tổng hợp mới" để theo dõi tiến độ nộp báo cáo của các Bộ phận và Liên chi đoàn.</p>
                    </div>
                ` : this.aggregations.map(agg => this.buildAggregationCardHTML(agg, canWrite, isMgr)).join("")}
            </div>`;
    },

    buildAggregationCardHTML(agg, canWrite, isMgr) {
        const items = Array.isArray(agg.items) ? agg.items : [];
        const total = items.length;
        const done = items.filter(x => x.status === "Đã nộp" || x.status === "Nộp muộn").length;
        const missing = total - done;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        const daysLeft = agg.deadline ? DataService.getDaysRemaining(agg.deadline) : null;
        const isClosed = agg.status === "Đã chốt sổ";

        const dlBadge = !agg.deadline ? ""
            : isClosed ? `<span class="text-[11px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">Đã chốt sổ</span>`
            : daysLeft < 0 ? `<span class="text-[11px] font-bold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full">Quá hạn ${Math.abs(daysLeft)} ngày</span>`
            : daysLeft <= 1 ? `<span class="text-[11px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">Sắp hạn (${UI.formatDateVN(agg.deadline)})</span>`
            : `<span class="text-[11px] font-bold bg-blue-50 text-[#005BAA] px-2 py-0.5 rounded-full">Hạn: ${UI.formatDateVN(agg.deadline)}</span>`;

        return `
        <div class="bg-white rounded-2xl border ${isClosed ? 'border-slate-200 opacity-90' : 'border-emerald-200'} shadow-sm overflow-hidden">
            <div class="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-gradient-to-r from-white to-slate-50">
                <div class="space-y-1">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <span class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">${this.esc(agg.period_type)}</span>
                        ${dlBadge}
                        <span class="text-[11px] font-bold text-slate-600">Tiến độ: <strong class="text-emerald-700">${done}/${total}</strong> đơn vị (${pct}%)</span>
                    </div>
                    <h5 class="font-extrabold text-slate-800 text-sm sm:text-base">${this.esc(agg.title)}</h5>
                    ${agg.description ? `<p class="text-xs text-slate-500">${this.esc(agg.description)}</p>` : ""}
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <button onclick="ThamMuuStage3.openZaloReminder('${agg.id}')" class="bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-3 py-2 rounded-xl shadow-sm transition flex items-center gap-1.5">
                        <i class="fa-solid fa-paper-plane"></i> Copy nhắc Zalo (${missing})
                    </button>
                    ${canWrite && missing > 0 && !isClosed ? `
                    <button onclick="ThamMuuStage3.notifyUnsubmittedUnits('${agg.id}')" class="bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3 py-2 rounded-xl shadow-sm transition flex items-center gap-1.5">
                        <i class="fa-solid fa-bell"></i> Bắn thông báo Web
                    </button>` : ""}
                    ${canWrite ? `
                    <button onclick="ThamMuuStage3.toggleCloseAgg('${agg.id}')" class="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-2 rounded-xl transition">
                        ${isClosed ? "Mở lại đợt" : "Chốt sổ"}
                    </button>` : ""}
                    ${isMgr ? `
                    <button onclick="ThamMuuStage3.handleDeleteAgg('${agg.id}')" title="Xóa đợt tổng hợp" class="bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold px-2.5 py-2 rounded-xl transition">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>` : ""}
                </div>
            </div>
            <div class="h-1.5 bg-slate-100 w-full">
                <div class="h-full ${pct === 100 ? 'bg-emerald-500' : 'bg-[#005BAA]'} transition-all duration-300" style="width:${pct}%"></div>
            </div>
            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-slate-50/80 text-[10.5px] font-extrabold text-slate-500 uppercase border-b border-slate-100">
                            <th class="px-4 py-2.5 w-10 text-center">#</th>
                            <th class="px-4 py-2.5">Đơn vị / Bộ phận cần nộp</th>
                            <th class="px-4 py-2.5 text-center">Trạng thái nộp</th>
                            <th class="px-4 py-2.5">Tệp báo cáo nộp về</th>
                            <th class="px-4 py-2.5">Ghi chú rà soát</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 text-xs">
                        ${items.map((item, idx) => {
                            const isDone = item.status === "Đã nộp" || item.status === "Nộp muộn";
                            const stCls = item.status === "Đã nộp" ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                                : item.status === "Nộp muộn" ? "bg-amber-100 text-amber-800 border-amber-200"
                                : "bg-rose-50 text-rose-700 border-rose-200";
                            return `
                            <tr class="hover:bg-slate-50/70">
                                <td class="px-4 py-2.5 text-center font-bold text-slate-400">${idx + 1}</td>
                                <td class="px-4 py-2.5 font-bold text-slate-800">
                                    ${this.esc(item.unitName)}
                                    ${item.isInternalCommittee ? `<span class="ml-1 text-[10px] font-semibold bg-blue-50 text-[#005BAA] px-1.5 py-0.5 rounded">Bộ phận</span>` : `<span class="ml-1 text-[10px] font-semibold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">Cơ sở</span>`}
                                    ${item.submittedAt ? `<div class="text-[10px] font-normal text-slate-400 mt-0.5">Cập nhật: ${ThamMuuApp.formatDateTimeVN(item.submittedAt)}</div>` : ""}
                                </td>
                                <td class="px-4 py-2.5 text-center whitespace-nowrap">
                                    ${canWrite && !isClosed ? `
                                    <button onclick="ThamMuuStage3.cycleUnitStatus('${agg.id}', ${idx})" title="Bấm để chuyển trạng thái nộp"
                                            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${stCls} transition hover:opacity-80">
                                        <i class="fa-solid ${isDone ? 'fa-circle-check' : 'fa-clock'}"></i>
                                        ${this.esc(item.status)}
                                    </button>` : `<span class="inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${stCls}">${this.esc(item.status)}</span>`}
                                </td>
                                <td class="px-4 py-2.5 whitespace-nowrap">
                                    ${item.fileUrl ? `
                                        <a href="${item.fileUrl}" target="_blank" class="inline-flex items-center gap-1 text-[#005BAA] font-bold hover:underline mr-2">
                                            <i class="fa-solid fa-paperclip"></i>${this.esc(item.fileName || "Xem tệp")}
                                        </a>` : `<span class="text-slate-400 italic text-[11px] mr-2">Chưa đính tệp</span>`}
                                    ${canWrite && !isClosed ? `
                                        <label class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-[#005BAA] text-[10.5px] font-bold cursor-pointer">
                                            <i class="fa-solid fa-upload"></i> ${item.fileUrl ? "Đổi tệp" : "Tải lên"}
                                            <input type="file" class="hidden" onchange="ThamMuuStage3.handleUnitFileUpload(event, '${agg.id}', ${idx})">
                                        </label>` : ""}
                                </td>
                                <td class="px-4 py-2.5">
                                    ${canWrite && !isClosed ? `
                                    <input type="text" value="${this.esc(item.note || "")}" placeholder="Nhập ghi chú..."
                                           onblur="ThamMuuStage3.saveUnitNote('${agg.id}', ${idx}, this.value)"
                                           class="w-full min-w-[140px] border border-slate-200 rounded-lg px-2 py-1 text-[11px] focus:border-[#005BAA] outline-none">`
                                    : `<span class="text-slate-600">${this.esc(item.note || "—")}</span>`}
                                </td>
                            </tr>`;
                        }).join("")}
                    </tbody>
                </table>
            </div>
        </div>`;
    },

    openAggModal() {
        document.getElementById("tm-s3-agg-form").reset();
        document.getElementById("tm-agg-deadline").value = getTodayOffset(3);
        const comms = DataService.getSubcommittees();
        document.getElementById("tm-agg-comm-checks").innerHTML = comms.map(c => `
            <label class="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input type="checkbox" class="tm-agg-cb w-4 h-4 accent-emerald-600" value="${c.id}" data-name="Bộ phận ${this.esc(c.name)}" checked>
                <span>Bộ phận ${this.esc(c.shortName)}</span>
            </label>`).join("");
        document.getElementById("tm-s3-modal-agg").classList.remove("hidden");
    },

    closeAggModal() {
        document.getElementById("tm-s3-modal-agg").classList.add("hidden");
    },

    toggleAllAggComms() {
        const cbs = [...document.querySelectorAll(".tm-agg-cb")];
        const allChecked = cbs.every(c => c.checked);
        cbs.forEach(c => c.checked = !allChecked);
    },

    fillSampleLCD() {
        const area = document.getElementById("tm-agg-custom-units");
        area.value = [
            "Liên chi đoàn Khóa D54",
            "Liên chi đoàn Khóa D55",
            "Liên chi đoàn Khóa D56",
            "Liên chi đoàn Khóa D57",
            "Liên chi đoàn Cán bộ - Giảng viên"
        ].join("\n");
    },

    async handleCreateAgg(e) {
        e.preventDefault();
        const title = document.getElementById("tm-agg-title").value.trim();
        const period_type = document.getElementById("tm-agg-period").value;
        const deadline = document.getElementById("tm-agg-deadline").value || null;
        const description = document.getElementById("tm-agg-desc").value.trim();

        const items = [];
        document.querySelectorAll(".tm-agg-cb:checked").forEach(cb => {
            items.push({
                unitId: cb.value, unitName: cb.dataset.name, isInternalCommittee: true,
                status: "Chưa nộp", submittedAt: null, note: "", fileName: "", fileUrl: ""
            });
        });

        const customLines = (document.getElementById("tm-agg-custom-units").value || "")
            .split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        customLines.forEach((name, idx) => {
            items.push({
                unitId: `ext-${Date.now()}-${idx}`, unitName: name, isInternalCommittee: false,
                status: "Chưa nộp", submittedAt: null, note: "", fileName: "", fileUrl: ""
            });
        });

        if (items.length === 0) {
            UI.toast("Vui lòng chọn ít nhất 01 Bộ phận hoặc nhập tên đơn vị cần tổng hợp!", "warning");
            return;
        }

        const btn = document.getElementById("tm-agg-submit");
        btn.disabled = true;
        try {
            await this.createAggregation({
                title, period_type, deadline, description,
                status: "Đang tổng hợp", items, created_by: ModuleApp.currentUser.fullName
            });
            this.closeAggModal();
            ThamMuuApp.renderSubTabs();
            this.renderStage3Panel("aggregations");
            UI.toast(`Đã tạo đợt tổng hợp theo dõi ${items.length} đơn vị!`, "success");
        } catch (err) {
            UI.toast(err.message, "error");
        } finally {
            btn.disabled = false;
        }
    },

    async cycleUnitStatus(aggId, idx) {
        const agg = this.aggregations.find(a => a.id === aggId);
        if (!agg) return;
        const items = [...agg.items];
        const cur = items[idx];
        const isPast = agg.deadline && DataService.getDaysRemaining(agg.deadline) < 0;

        if (cur.status === "Chưa nộp") {
            cur.status = isPast ? "Nộp muộn" : "Đã nộp";
            cur.submittedAt = new Date().toISOString();
        } else if (cur.status === "Đã nộp") {
            cur.status = "Nộp muộn";
        } else {
            cur.status = "Chưa nộp";
            cur.submittedAt = null;
        }

        try {
            await this.patchAggregation(aggId, { items });
            this.renderStage3Panel("aggregations");
        } catch (err) {
            UI.toast(err.message, "error");
        }
    },

    async saveUnitNote(aggId, idx, noteVal) {
        const agg = this.aggregations.find(a => a.id === aggId);
        if (!agg || agg.items[idx].note === noteVal.trim()) return;
        const items = [...agg.items];
        items[idx].note = noteVal.trim();
        try {
            await this.patchAggregation(aggId, { items });
            UI.toast("Đã lưu ghi chú đơn vị.", "success");
        } catch (err) {
            UI.toast(err.message, "error");
        }
    },

    async handleUnitFileUpload(event, aggId, idx) {
        const file = event.target.files[0];
        if (!file) return;
        const agg = this.aggregations.find(a => a.id === aggId);
        if (!agg) return;
        UI.toast("Đang tải tệp báo cáo của đơn vị lên kho lưu trữ...", "info");
        try {
            const uploaded = await this.uploadUnitFile(file, aggId);
            const items = [...agg.items];
            const isPast = agg.deadline && DataService.getDaysRemaining(agg.deadline) < 0;
            items[idx].fileName = uploaded.fileName;
            items[idx].fileUrl = uploaded.fileUrl;
            if (items[idx].status === "Chưa nộp") {
                items[idx].status = isPast ? "Nộp muộn" : "Đã nộp";
                items[idx].submittedAt = new Date().toISOString();
            }
            await this.patchAggregation(aggId, { items });
            this.renderStage3Panel("aggregations");
            UI.toast(`Đã lưu tệp nộp của ${items[idx].unitName}!`, "success");
        } catch (err) {
            UI.toast(err.message, "error");
        }
    },

    openZaloReminder(aggId) {
        const agg = this.aggregations.find(a => a.id === aggId);
        if (!agg) return;
        const items = agg.items || [];
        const done = items.filter(x => x.status === "Đã nộp" || x.status === "Nộp muộn");
        const pending = items.filter(x => x.status === "Chưa nộp");
        const dlText = agg.deadline ? UI.formatDateVN(agg.deadline) : "Sớm nhất";

        const msg = [
            `📢 [ĐÔN ĐỐC TỔNG HỢP BÁO CÁO - VĂN PHÒNG ĐOÀN]`,
            `📌 Nội dung: ${agg.title}`,
            `⏰ Hạn nộp: ${dlText}`,
            `📊 Tiến độ hiện tại: ${done.length}/${items.length} đơn vị đã nộp.`,
            ``,
            pending.length === 0
                ? `🎉 Xin cảm ơn 100% các đơn vị đã hoàn thành nộp báo cáo đầy đủ!`
                : `⏳ Các đơn vị CHƯA NỘP (${pending.length} đơn vị):\n` + pending.map((p, i) => `   ${i + 1}. ${p.unitName}`).join("\n"),
            done.length > 0 ? `\n✅ Đã tiếp nhận: ${done.map(d => d.unitName).join(", ")}.` : "",
            ``,
            pending.length > 0
                ? `Đề nghị các đơn vị chưa nộp khẩn trương hoàn thiện và gửi về Bộ phận Tham mưu, tổng hợp đúng tiến độ. Trân trọng!`
                : ``
        ].filter(line => line !== null).join("\n").trim();

        const box = document.getElementById("tm-zalo-preview");
        box.value = msg;
        document.getElementById("tm-s3-modal-zalo").classList.remove("hidden");

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(msg).then(() => {
                UI.toast("Đã tự động copy tin nhắn Zalo! Đồng chí chỉ việc bấm Ctrl+V vào nhóm Zalo.", "success");
            }).catch(() => {});
        }
    },

    copyZaloTextarea() {
        const box = document.getElementById("tm-zalo-preview");
        box.select();
        document.execCommand("copy");
        UI.toast("Đã sao chép tin nhắn đôn đốc Zalo!", "success");
    },

    notifyUnsubmittedUnits(aggId) {
        const agg = this.aggregations.find(a => a.id === aggId);
        if (!agg) return;
        const targets = (agg.items || []).filter(x => x.status === "Chưa nộp" && x.isInternalCommittee);
        if (targets.length === 0) {
            UI.toast("Không có Bộ phận nội bộ nào đang chưa nộp trong đợt này.", "info");
            return;
        }
        targets.forEach(t => {
            DataService.addNotification(
                t.unitId, "warning", "Đôn đốc nộp báo cáo tổng hợp",
                `Đề nghị ${t.unitName} hoàn thiện và gửi nội dung đợt "${agg.title}" (Hạn: ${agg.deadline ? UI.formatDateVN(agg.deadline) : "gấp"}).`,
                ModuleApp.currentUser.fullName
            );
        });
        DataService.addLog(ModuleApp.currentUser.fullName, "Gửi thông báo đôn đốc đợt tổng hợp", `${agg.title} (${targets.length} bộ phận)`);
        UI.toast(`Đã bắn thông báo đôn đốc trực tiếp tới ${targets.length} Bộ phận chưa nộp!`, "success");
    },

    async toggleCloseAgg(aggId) {
        const agg = this.aggregations.find(a => a.id === aggId);
        if (!agg) return;
        const nextStatus = agg.status === "Đã chốt sổ" ? "Đang tổng hợp" : "Đã chốt sổ";
        try {
            await this.patchAggregation(aggId, { status: nextStatus });
            ThamMuuApp.renderSubTabs();
            this.renderStage3Panel("aggregations");
            UI.toast(`Đã chuyển trạng thái đợt tổng hợp sang "${nextStatus}".`, "info");
        } catch (err) {
            UI.toast(err.message, "error");
        }
    },

    async handleDeleteAgg(aggId) {
        if (!confirm("Xóa đợt tổng hợp này khỏi hệ thống?")) return;
        try {
            await this.deleteAggregation(aggId);
            ThamMuuApp.renderSubTabs();
            this.renderStage3Panel("aggregations");
            UI.toast("Đã xóa đợt tổng hợp.", "warning");
        } catch (err) {
            UI.toast(err.message, "error");
        }
    },

    // =========================================================================
    // 4. TAB 5: TÚI HỒ SƠ SỰ KIỆN & KHO BIỂU MẪU CHUẨN
    // =========================================================================
    renderFoldersAndTemplatesTab(panel) {
        const activeDocs = ThamMuuApp.docs.filter(d => !d.deleted_at);
        const groups = new Map();
        activeDocs.forEach(d => {
            const tag = (d.folder_tag || "").trim() || "Hồ sơ chưa gắn thẻ chuyên đề";
            if (!groups.has(tag)) groups.set(tag, []);
            groups.get(tag).push(d);
        });

        const templateDocs = activeDocs.filter(d =>
            d.doc_type === "Biểu mẫu / Khác" || /biểu\s*mẫu|mẫu/i.test(d.folder_tag || "")
        );

        const folderCards = [...groups.entries()].sort((a, b) => b[1].length - a[1].length).map(([tag, list]) => {
            const đi = list.filter(x => x.category === "tham-muu").length;
            const đến = list.filter(x => x.category === "tong-hop").length;
            const isSelected = this.selectedFolder === tag;
            return `
            <div onclick="ThamMuuStage3.selectFolder('${this.esc(tag)}')"
                 class="cursor-pointer bg-white rounded-2xl border ${isSelected ? 'border-[#005BAA] ring-2 ring-blue-200' : 'border-slate-200 hover:border-blue-300'} p-4 shadow-sm transition">
                <div class="flex items-start justify-between gap-2">
                    <div class="w-10 h-10 rounded-xl ${isSelected ? 'bg-[#005BAA] text-white' : 'bg-indigo-50 text-indigo-700'} flex items-center justify-center text-lg">
                        <i class="fa-solid ${isSelected ? 'fa-folder-open' : 'fa-folder'}"></i>
                    </div>
                    <span class="text-xs font-extrabold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">${list.length} văn bản</span>
                </div>
                <div class="font-extrabold text-slate-800 text-sm mt-3 line-clamp-1">${this.esc(tag)}</div>
                <div class="flex items-center gap-3 text-[11px] text-slate-500 mt-1.5">
                    <span><strong class="text-[#005BAA]">${đi}</strong> Tham mưu</span>
                    <span>•</span>
                    <span><strong class="text-emerald-700">${đến}</strong> Tổng hợp</span>
                </div>
            </div>`;
        }).join("");

        const selectedList = this.selectedFolder ? (groups.get(this.selectedFolder) || []) : [];

        panel.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-wrap items-center justify-between gap-2 bg-white p-3.5 rounded-2xl border border-slate-200">
                    <div class="flex items-center gap-2">
                        <button onclick="ThamMuuStage3.setFolderMode('folders')" class="px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${this.folderViewMode === 'folders' ? 'bg-[#005BAA] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">
                            <i class="fa-solid fa-folder-tree mr-1"></i>Túi hồ sơ theo Chuyên đề (${groups.size})
                        </button>
                        <button onclick="ThamMuuStage3.setFolderMode('templates')" class="px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${this.folderViewMode === 'templates' ? 'bg-[#005BAA] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">
                            <i class="fa-solid fa-book-bookmark mr-1"></i>Kho Biểu mẫu chuẩn (${4 + templateDocs.length})
                        </button>
                    </div>
                    ${ThamMuuApp.canWrite() ? `
                    <button onclick="ThamMuuStage3.openUploadTemplateModal()" class="bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-bold px-3.5 py-2 rounded-xl transition">
                        <i class="fa-solid fa-cloud-arrow-up mr-1"></i>Tải biểu mẫu riêng lên kho
                    </button>` : ""}
                </div>

                ${this.folderViewMode === "folders" ? `
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        ${folderCards || `<div class="col-span-full bg-white rounded-2xl border border-dashed border-slate-300 py-10 text-center text-xs text-slate-400">Chưa có hồ sơ nào trong kho lưu trữ.</div>`}
                    </div>
                    ${this.selectedFolder ? `
                    <div class="bg-white rounded-2xl border border-[#005BAA]/40 shadow-sm overflow-hidden">
                        <div class="bg-blue-50/70 px-4 py-3 border-b border-blue-100 flex items-center justify-between gap-2">
                            <div class="text-xs font-extrabold text-[#005BAA]">
                                <i class="fa-solid fa-folder-open mr-1.5"></i>Túi hồ sơ: ${this.esc(this.selectedFolder)} (${selectedList.length} tài liệu)
                            </div>
                            ${ThamMuuApp.canWrite() && this.selectedFolder !== "Hồ sơ chưa gắn thẻ chuyên đề" ? `
                            <button onclick="ThamMuuStage3.openDocWithTag('${this.esc(this.selectedFolder)}')" class="bg-[#005BAA] text-white text-[11px] font-bold px-3 py-1.5 rounded-lg">
                                + Thêm văn bản vào túi này
                            </button>` : ""}
                        </div>
                        <div class="divide-y divide-slate-100">
                            ${selectedList.map(d => `
                            <div class="px-4 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50">
                                <div class="min-w-0 flex-1">
                                    <div class="flex items-center gap-1.5 mb-0.5">
                                        <span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded ${d.category === 'tham-muu' ? 'bg-blue-100 text-[#005BAA]' : 'bg-emerald-100 text-emerald-800'}">${d.category === 'tham-muu' ? 'Đi' : 'Đến'}</span>
                                        <span class="text-[10px] font-bold text-slate-500">${this.esc(d.doc_type)}</span>
                                        ${d.doc_code ? `<code class="text-[11px] font-bold text-rose-700">${this.esc(d.doc_code)}</code>` : ""}
                                    </div>
                                    <button onclick="ThamMuuApp.openViewer('${d.id}')" class="text-left text-xs sm:text-sm font-bold text-slate-800 hover:text-[#005BAA]">${this.esc(d.title)}</button>
                                </div>
                                <div class="flex items-center gap-2">
                                    ${ThamMuuApp.getStatusBadge(d.status)}
                                    <button onclick="ThamMuuApp.openViewer('${d.id}')" class="text-xs bg-blue-50 hover:bg-blue-100 text-[#005BAA] font-bold px-2.5 py-1.5 rounded-lg">
                                        <i class="fa-solid fa-eye mr-1"></i>Xem
                                    </button>
                                </div>
                            </div>`).join("")}
                        </div>
                    </div>` : ""}
                ` : `
                    <div class="space-y-4">
                        <div>
                            <div class="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2.5">Bộ 04 Biểu mẫu hành chính Đoàn chuẩn thể thức (Xuất ngay tệp Word .doc)</div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                ${[
                                    { key: "kh", icon: "fa-clipboard-check", color: "text-[#005BAA] bg-blue-50", title: "Mẫu Kế hoạch hoạt động", desc: "Chuẩn ký hiệu KH/ĐTN — đủ mục đích, nội dung, phân công" },
                                    { key: "ttr", icon: "fa-file-signature", color: "text-emerald-700 bg-emerald-50", title: "Mẫu Tờ trình xin chủ trương", desc: "Chuẩn ký hiệu TTr/ĐTN — trình Đảng ủy, Ban Giám đốc" },
                                    { key: "cv", icon: "fa-envelope-open-text", color: "text-amber-700 bg-amber-50", title: "Mẫu Công văn phối hợp", desc: "Chuẩn ký hiệu CV/ĐTN — gửi các đơn vị trong & ngoài HV" },
                                    { key: "bb", icon: "fa-users-rectangle", color: "text-violet-700 bg-violet-50", title: "Mẫu Biên bản họp BCH", desc: "Chuẩn ký hiệu BB/ĐTN — ghi nhận ý kiến & kết luận" }
                                ].map(tpl => `
                                <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between gap-3">
                                    <div>
                                        <div class="w-10 h-10 rounded-xl ${tpl.color} flex items-center justify-center text-lg mb-2.5">
                                            <i class="fa-solid ${tpl.icon}"></i>
                                        </div>
                                        <div class="font-extrabold text-slate-800 text-sm">${tpl.title}</div>
                                        <p class="text-[11px] text-slate-500 mt-1">${tpl.desc}</p>
                                    </div>
                                    <button onclick="ThamMuuStage3.downloadBuiltInTemplate('${tpl.key}')" class="w-full bg-slate-100 hover:bg-[#005BAA] text-slate-700 hover:text-white text-xs font-bold py-2 rounded-xl transition">
                                        <i class="fa-solid fa-file-word mr-1"></i>Tải mẫu Word (.doc)
                                    </button>
                                </div>`).join("")}
                            </div>
                        </div>
                        <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                            <div class="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-700">
                                Biểu mẫu nội bộ do Văn phòng Đoàn tải lên (${templateDocs.length})
                            </div>
                            ${templateDocs.length === 0
                                ? `<div class="p-6 text-center text-xs text-slate-400">Chưa có biểu mẫu tải lên riêng. Bấm "Tải biểu mẫu riêng lên kho" ở góc trên để lưu dùng chung.</div>`
                                : `<div class="divide-y divide-slate-100">${templateDocs.map(d => `
                                    <div class="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50">
                                        <div>
                                            <div class="font-bold text-slate-800 text-xs sm:text-sm">${this.esc(d.title)}</div>
                                            <div class="text-[11px] text-slate-400">${this.esc(d.file_name || "Chưa có tệp")} • Cập nhật bởi ${this.esc(d.updated_by || d.created_by)}</div>
                                        </div>
                                        <button onclick="ThamMuuApp.openViewer('${d.id}')" class="bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-bold px-3 py-1.5 rounded-lg">Xem / Tải về</button>
                                    </div>`).join("")}</div>`}
                        </div>
                    </div>
                `}
            </div>`;
    },

    setFolderMode(mode) { this.folderViewMode = mode; this.renderStage3Panel("folders"); },
    selectFolder(tag) { this.selectedFolder = this.selectedFolder === tag ? null : tag; this.renderStage3Panel("folders"); },
    openDocWithTag(tag) { ThamMuuApp.openDocModal("tham-muu"); document.getElementById("tm-f-tag").value = tag; },
    openUploadTemplateModal() {
        ThamMuuApp.openDocModal("tham-muu");
        document.getElementById("tm-f-type").value = "Biểu mẫu / Khác";
        document.getElementById("tm-f-tag").value = "Biểu mẫu chuẩn";
        document.getElementById("tm-f-status").value = "Lưu trữ";
    },

    downloadBuiltInTemplate(key) {
        const now = new Date();
        const d = String(now.getDate()).padStart(2, "0");
        const m = String(now.getMonth() + 1).padStart(2, "0");
        const y = now.getFullYear();

        const headerTable = (code) => `
            <table style="width:100%; border-collapse:collapse; margin-bottom:16px;">
                <tr>
                    <td style="width:45%; text-align:center; vertical-align:top; font-size:13pt;">
                        <div>ĐOÀN TNCS HỒ CHÍ MINH</div>
                        <div><strong>BCH ĐOÀN HỌC VIỆN ANND</strong></div>
                        <div style="margin:2px 0;">***</div>
                        <div>Số: ...-${code}/ĐTN</div>
                    </td>
                    <td style="width:55%; text-align:center; vertical-align:top; font-size:13pt;">
                        <div><strong>ĐOÀN TNCS HỒ CHÍ MINH</strong></div>
                        <div style="font-style:italic; margin-top:8px;">Hà Nội, ngày ${d} tháng ${m} năm ${y}</div>
                    </td>
                </tr>
            </table>`;

        const bodies = {
            kh: {
                file: `Mau_KeHoach_DoanHV_${y}.doc`,
                html: `${headerTable("KH")}<h2 style="text-align:center; font-size:14pt; margin:12px 0 4px;">KẾ HOẠCH</h2><p style="text-align:center; font-weight:bold; margin:0 0 16px;">Tổ chức [Tên hoạt động / Chương trình công tác Đoàn]</p><p>Thực hiện Chương trình công tác Đoàn và phong trào thanh niên năm học ${y} - ${y + 1}, Ban Chấp hành Đoàn Học viện An ninh nhân dân xây dựng Kế hoạch tổ chức hoạt động với các nội dung cụ thể như sau:</p><p><strong>I. MỤC ĐÍCH, YÊU CẦU</strong></p><p>1. Mục đích: ...</p><p>2. Yêu cầu: ...</p><p><strong>II. THỜI GIAN, ĐỊA ĐIỂM, THÀNH PHẦN</strong></p><p>- Thời gian: ...</p><p>- Địa điểm: ...</p><p><strong>III. NỘI DUNG, CHƯƠNG TRÌNH</strong></p><p>1. ...</p><p><strong>IV. TỔ CHỨC THỰC HIỆN</strong></p><p>1. Bộ phận Tham mưu, tổng hợp: ...</p>`
            },
            ttr: {
                file: `Mau_ToTrinh_DoanHV_${y}.doc`,
                html: `${headerTable("TTr")}<h2 style="text-align:center; font-size:14pt; margin:12px 0 4px;">TỜ TRÌNH</h2><p style="text-align:center; font-weight:bold; margin:0 0 14px;">Về việc [Xin chủ trương / Phê duyệt kinh phí tổ chức...]</p><p style="text-align:center;">Kính gửi: Đảng ủy, Ban Giám đốc Học viện An ninh nhân dân.</p><p>Căn cứ Chương trình công tác Đoàn năm học ${y} - ${y + 1}; Ban Thường vụ Đoàn Học viện kính trình Đảng ủy, Ban Giám đốc Học viện xem xét, phê duyệt:</p><p><strong>1. Sự cần thiết:</strong> ...</p><p><strong>2. Nội dung đề nghị phê duyệt:</strong> ...</p><p><strong>3. Dự trù kinh phí (nếu có):</strong> ...</p>`
            },
            cv: {
                file: `Mau_CongVan_DoanHV_${y}.doc`,
                html: `${headerTable("CV")}<p style="font-size:12pt; margin-bottom:12px;">V/v [Trích yếu nội dung công văn...]</p><p style="text-align:center; margin-bottom:14px;">Kính gửi: [Tên đơn vị nhận / Các Liên chi đoàn trực thuộc].</p><p>Thực hiện kế hoạch công tác năm học ${y} - ${y + 1}, Ban Thường vụ Đoàn Học viện An ninh nhân dân đề nghị quý đơn vị phối hợp triển khai:</p><p>1. ...</p><p>2. Thời hạn gửi về Văn phòng Đoàn: trước ngày .../.../${y}.</p>`
            },
            bb: {
                file: `Mau_BienBanHop_DoanHV_${y}.doc`,
                html: `${headerTable("BB")}<h2 style="text-align:center; font-size:14pt; margin:12px 0 4px;">BIÊN BẢN HỌP</h2><p style="text-align:center; font-weight:bold; margin:0 0 14px;">[Nội dung cuộc họp Ban Chấp hành / Giao ban Bộ phận]</p><p><strong>I. THỜI GIAN, ĐỊA ĐIỂM:</strong> Hồi ... giờ ... phút, ngày ${d}/${m}/${y} tại ...</p><p><strong>II. THÀNH PHẦN THAM DỰ:</strong> ...</p><p><strong>III. NỘI DUNG & KẾT LUẬN:</strong> ...</p>`
            }
        };

        const picked = bodies[key];
        if (!picked) return;
        const fullHtml = picked.html + `<table style="width:100%; border-collapse:collapse; margin-top:24px;"><tr><td style="width:50%; vertical-align:top; font-size:11pt;"><strong><em>Nơi nhận:</em></strong><br>- Như trên;<br>- Lưu VP Đoàn.</td><td style="width:50%; text-align:center; vertical-align:top; font-size:13pt;"><strong>TM. BAN THƯỜNG VỤ</strong><br><strong>BÍ THƯ</strong><br><br><br><br><em>(Ký, ghi rõ họ tên)</em></td></tr></table>`;
        this.downloadWordFromHTML(fullHtml, picked.file);
        UI.toast(`Đã tải xuống biểu mẫu chuẩn "${picked.file}"!`, "success");
    },

    // =========================================================================
    // 5. TAB 6: TRÌNH TỰ ĐỘNG TỔNG HỢP BÁO CÁO TUẦN / THÁNG
    // =========================================================================
    initReportDates(period = "week") {
        this.reportPeriod = period;
        const now = new Date();
        if (period === "week") {
            const mon = getCurrentMonday();
            const sun = new Date(mon);
            sun.setDate(mon.getDate() + 6);
            this.reportFrom = formatISO(mon);
            this.reportTo = formatISO(sun);
            this.reportTitle = `BÁO CÁO KẾT QUẢ CÔNG TÁC ĐOÀN VÀ PHONG TRÀO THANH NIÊN TUẦN (${UI.formatDateVN(this.reportFrom)} - ${UI.formatDateVN(this.reportTo)})`;
        } else if (period === "prev_week") {
            const mon = getCurrentMonday();
            mon.setDate(mon.getDate() - 7);
            const sun = new Date(mon);
            sun.setDate(mon.getDate() + 6);
            this.reportFrom = formatISO(mon);
            this.reportTo = formatISO(sun);
            this.reportTitle = `BÁO CÁO KẾT QUẢ CÔNG TÁC ĐOÀN TUẦN TRƯỚC (${UI.formatDateVN(this.reportFrom)} - ${UI.formatDateVN(this.reportTo)})`;
        } else if (period === "month") {
            const first = new Date(now.getFullYear(), now.getMonth(), 1);
            const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            this.reportFrom = formatISO(first);
            this.reportTo = formatISO(last);
            this.reportTitle = `BÁO CÁO KẾT QUẢ CÔNG TÁC ĐOÀN VÀ PHONG TRÀO THANH NIÊN THÁNG ${now.getMonth() + 1}/${now.getFullYear()}`;
        }
        this.reportCode = ThamMuuService.suggestNextCode(ThamMuuApp.docs, "Báo cáo");
    },

    renderAutoReportTab(panel) {
        if (!this.reportFrom) this.initReportDates("week");
        const reportHtml = this.buildAutoReportHTML();

        panel.innerHTML = `
            <div class="space-y-4">
                <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h4 class="font-extrabold text-slate-800 text-sm sm:text-base"><i class="fa-solid fa-wand-magic-sparkles text-indigo-600 mr-1.5"></i>Trình tự động tổng hợp Báo cáo định kỳ</h4>
                            <p class="text-xs text-slate-500">Tự động kéo dữ liệu Nhiệm vụ cả 6 Bộ phận, Lịch tuần, Kho văn bản & Đợt tổng hợp — chỉnh sửa trực tiếp trên trang A4 rồi xuất Word / Lưu kho.</p>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5">
                            <button onclick="ThamMuuStage3.setReportPeriod('week')" class="px-3 py-1.5 rounded-lg text-xs font-bold ${this.reportPeriod === 'week' ? 'bg-[#005BAA] text-white' : 'bg-slate-100 text-slate-600'}">Tuần này</button>
                            <button onclick="ThamMuuStage3.setReportPeriod('prev_week')" class="px-3 py-1.5 rounded-lg text-xs font-bold ${this.reportPeriod === 'prev_week' ? 'bg-[#005BAA] text-white' : 'bg-slate-100 text-slate-600'}">Tuần trước</button>
                            <button onclick="ThamMuuStage3.setReportPeriod('month')" class="px-3 py-1.5 rounded-lg text-xs font-bold ${this.reportPeriod === 'month' ? 'bg-[#005BAA] text-white' : 'bg-slate-100 text-slate-600'}">Tháng này</button>
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                        <div class="sm:col-span-2">
                            <label class="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">Từ ngày</label>
                            <input id="tm-rp-from" type="date" value="${this.reportFrom}" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold">
                        </div>
                        <div class="sm:col-span-2">
                            <label class="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">Đến ngày</label>
                            <input id="tm-rp-to" type="date" value="${this.reportTo}" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold">
                        </div>
                        <div class="sm:col-span-2">
                            <label class="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">Số báo cáo</label>
                            <input id="tm-rp-code" type="text" value="${this.esc(this.reportCode)}" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold">
                        </div>
                        <div class="sm:col-span-4">
                            <label class="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">Tiêu đề báo cáo</label>
                            <input id="tm-rp-title" type="text" value="${this.esc(this.reportTitle)}" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-semibold">
                        </div>
                        <div class="sm:col-span-2">
                            <button onclick="ThamMuuStage3.regenerateReport()" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold py-2 px-3 rounded-xl transition">
                                <i class="fa-solid fa-rotate mr-1"></i>Tổng hợp lại
                            </button>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                        <button onclick="ThamMuuStage3.exportReportWord()" class="bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold px-4 py-2 rounded-xl shadow-sm transition">
                            <i class="fa-solid fa-file-word mr-1.5"></i>Xuất tệp Word (.doc)
                        </button>
                        <button onclick="ThamMuuStage3.printReportPDF()" class="bg-slate-700 hover:bg-slate-800 text-white text-xs font-extrabold px-4 py-2 rounded-xl shadow-sm transition">
                            <i class="fa-solid fa-print mr-1.5"></i>In / Lưu PDF
                        </button>
                        ${ThamMuuApp.canWrite() ? `
                        <button id="tm-rp-archive-btn" onclick="ThamMuuStage3.archiveReportToVault()" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold px-4 py-2 rounded-xl shadow-sm transition">
                            <i class="fa-solid fa-vault mr-1.5"></i>Lưu thẳng vào Kho Tham mưu (v1)
                        </button>` : ""}
                        <span class="text-[11px] text-slate-400 ml-auto"><i class="fa-solid fa-pen mr-1"></i>Nhấn trực tiếp vào văn bản bên dưới để biên tập trước khi xuất</span>
                    </div>
                </div>
                <div class="bg-slate-200/80 p-3 sm:p-6 rounded-2xl border border-slate-300 overflow-x-auto">
                    <div id="tm-rp-canvas" contenteditable="true"
                         class="bg-white max-w-[820px] min-h-[700px] mx-auto p-6 sm:p-12 shadow-lg rounded-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-400"
                         style="font-family: 'Times New Roman', Times, serif; font-size: 13.5pt; line-height: 1.5;">
                        ${reportHtml}
                    </div>
                </div>
            </div>`;
    },

    setReportPeriod(period) { this.initReportDates(period); this.renderStage3Panel("report"); },

    regenerateReport() {
        this.reportPeriod = "custom";
        this.reportFrom = document.getElementById("tm-rp-from").value;
        this.reportTo = document.getElementById("tm-rp-to").value;
        this.reportCode = document.getElementById("tm-rp-code").value.trim();
        this.reportTitle = document.getElementById("tm-rp-title").value.trim();
        document.getElementById("tm-rp-canvas").innerHTML = this.buildAutoReportHTML();
        UI.toast("Đã kéo lại số liệu mới nhất vào dự thảo báo cáo!", "success");
    },

    buildAutoReportHTML() {
        const from = this.reportFrom;
        const to = this.reportTo;
        const allTasks = DataService.getTasks() || [];
        const allSchedules = DataService.getSchedules() || [];
        const comms = DataService.getSubcommittees() || [];
        const activeDocs = ThamMuuApp.docs.filter(d => !d.deleted_at);

        const inRange = (dStr) => !dStr || ((!from || dStr >= from) && (!to || dStr <= to));
        const periodTasks = allTasks.filter(t => inRange(t.deadline));
        const completedTasks = periodTasks.filter(t => DataService.getComputedStatus(t) === "Hoàn thành");
        const overdueTasks = allTasks.filter(t => DataService.getComputedStatus(t) === "Quá hạn");
        const periodDocs = activeDocs.filter(d => inRange(d.issue_date || (d.created_at || "").slice(0, 10)));
        const docsDi = periodDocs.filter(d => d.category === "tham-muu");
        const docsDen = periodDocs.filter(d => d.category === "tong-hop");
        const periodSchedules = allSchedules.filter(s => s.date && (!from || s.date >= from) && (!to || s.date <= to));
        const upcomingSchedules = allSchedules.filter(s => s.date && to && s.date > to).slice(0, 6);
        const upcomingTasks = allTasks.filter(t => t.deadline && to && t.deadline > to && DataService.getComputedStatus(t) !== "Hoàn thành").slice(0, 8);

        const now = new Date();
        const dStr = String(now.getDate()).padStart(2, "0");
        const mStr = String(now.getMonth() + 1).padStart(2, "0");
        const yStr = now.getFullYear();

        const commSections = comms.map((c, idx) => {
            const cTasks = periodTasks.filter(t => t.committeeId === c.id);
            const cDone = cTasks.filter(t => DataService.getComputedStatus(t) === "Hoàn thành");
            const cDoing = cTasks.filter(t => DataService.getComputedStatus(t) !== "Hoàn thành");
            const leadUser = typeof DataService.getCommitteeLead === "function" ? DataService.getCommitteeLead(c.id) : null;
            const leadTxt = leadUser ? ` (Phụ trách: ${leadUser.fullName})` : "";

            return `
                <p style="margin:8px 0 4px;"><strong>${idx + 1}. Bộ phận ${this.esc(c.name)}${this.esc(leadTxt)}:</strong></p>
                ${cTasks.length === 0
                    ? `<p style="margin:0 0 4px 18px; font-style:italic;">- Chưa ghi nhận nhiệm vụ phát sinh trong kỳ báo cáo.</p>`
                    : `<p style="margin:0 0 4px 18px;">- Hoàn thành: <strong>${cDone.length}/${cTasks.length}</strong> đầu việc.</p>` +
                      cDone.map(t => `<p style="margin:0 0 2px 24px;">+ [Hoàn thành] ${this.esc(t.title)}</p>`).join("") +
                      cDoing.map(t => `<p style="margin:0 0 2px 24px;">+ [${DataService.getComputedStatus(t)} - ${t.progress || 0}%] ${this.esc(t.title)} (Hạn: ${UI.formatDateVN(t.deadline)})</p>`).join("")
                }`;
        }).join("");

        return `
            <table style="width:100%; border-collapse:collapse; margin-bottom:14px;">
                <tr>
                    <td style="width:46%; text-align:center; vertical-align:top;">
                        <div>ĐOÀN TNCS HỒ CHÍ MINH</div>
                        <div><strong>BCH ĐOÀN HỌC VIỆN ANND</strong></div>
                        <div>***</div>
                        <div>Số: ${this.esc(this.reportCode || "...-BC/ĐTN")}</div>
                    </td>
                    <td style="width:54%; text-align:center; vertical-align:top;">
                        <div><strong>ĐOÀN TNCS HỒ CHÍ MINH</strong></div>
                        <div style="font-style:italic; margin-top:8px;">Hà Nội, ngày ${dStr} tháng ${mStr} năm ${yStr}</div>
                    </td>
                </tr>
            </table>
            <p style="text-align:center; font-weight:bold; font-size:14pt; margin:14px 0 4px;">BÁO CÁO</p>
            <p style="text-align:center; font-weight:bold; margin:0 0 16px;">${this.esc(this.reportTitle.replace(/^BÁO CÁO\s*/i, ""))}</p>
            <p style="margin:8px 0 4px;"><strong>I. TÌNH HÌNH CHUNG & SỐ LIỆU NỔI BẬT</strong></p>
            <p style="margin:0 0 4px 14px;">Trong giai đoạn từ ngày <strong>${UI.formatDateVN(from)}</strong> đến ngày <strong>${UI.formatDateVN(to)}</strong>, Văn phòng Đoàn và các Bộ phận chuyên môn đã triển khai đồng bộ các mặt công tác:</p>
            <p style="margin:0 0 3px 18px;">- Tổng số nhiệm vụ trong kỳ: <strong>${periodTasks.length}</strong> nhiệm vụ (Hoàn thành: <strong>${completedTasks.length}</strong>; Tỷ lệ: <strong>${periodTasks.length ? Math.round(completedTasks.length * 100 / periodTasks.length) : 0}%</strong>; Quá hạn toàn hệ thống: <strong>${overdueTasks.length}</strong>).</p>
            <p style="margin:0 0 3px 18px;">- Công tác văn thư, tham mưu: Ban hành/dự thảo <strong>${docsDi.length}</strong> văn bản đi; tiếp nhận và tổng hợp <strong>${docsDen.length}</strong> văn bản đến.</p>
            <p style="margin:0 0 8px 18px;">- Chương trình hoạt động & Lịch tuần: Tổ chức, tham dự <strong>${periodSchedules.length}</strong> hoạt động, hội nghị.</p>
            <p style="margin:10px 0 4px;"><strong>II. KẾT QUẢ TRIỂN KHAI THEO CÁC BỘ PHẬN CHUYÊN MÔN</strong></p>
            ${commSections}
            <p style="margin:10px 0 4px;"><strong>III. CÔNG TÁC VĂN BẢN THAM MƯU & ĐỢT TỔNG HỢP</strong></p>
            ${periodDocs.length === 0
                ? `<p style="margin:0 0 4px 18px; font-style:italic;">- Không có văn bản mới phát sinh trong kỳ.</p>`
                : periodDocs.slice(0, 12).map(d => `<p style="margin:0 0 3px 18px;">- [${d.category === "tham-muu" ? "Tham mưu" : "Tổng hợp"}] ${d.doc_code ? `Số ${this.esc(d.doc_code)}: ` : ""}${this.esc(d.title)} (${this.esc(d.status)}).</p>`).join("")}
            <p style="margin:10px 0 4px;"><strong>IV. TỒN TẠI, HẠN CHẾ & KIẾN NGHỊ</strong></p>
            ${overdueTasks.length === 0
                ? `<p style="margin:0 0 4px 18px;">- Các nhiệm vụ cơ bản bám sát tiến độ đề ra, chưa phát sinh đầu việc quá hạn.</p>`
                : overdueTasks.map(t => `<p style="margin:0 0 3px 18px;">- Nhiệm vụ quá hạn cần đôn đốc: ${this.esc(t.title)} (Hạn: ${UI.formatDateVN(t.deadline)}).</p>`).join("")}
            <p style="margin:10px 0 4px;"><strong>V. PHƯƠNG HƯỚNG, NHIỆM VỤ TRỌNG TÂM THỜI GIAN TỚI</strong></p>
            ${upcomingTasks.map(t => `<p style="margin:0 0 3px 18px;">- Tiếp tục triển khai: ${this.esc(t.title)} (Hạn: ${UI.formatDateVN(t.deadline)}).</p>`).join("")}
            ${upcomingSchedules.map(s => `<p style="margin:0 0 3px 18px;">- Lịch công tác ngày ${UI.formatDateVN(s.date)} (${this.esc(s.timeRange || s.session || "")}): ${this.esc(s.title || "")}${s.location ? ` tại ${this.esc(s.location)}` : ""}.</p>`).join("")}
            ${upcomingTasks.length === 0 && upcomingSchedules.length === 0 ? `<p style="margin:0 0 4px 18px;">- Tiếp tục bám sát chương trình công tác tháng và chỉ đạo của Đảng ủy, Ban Giám đốc Học viện.</p>` : ""}
            <table style="width:100%; border-collapse:collapse; margin-top:24px;">
                <tr>
                    <td style="width:48%; vertical-align:top; font-size:11.5pt;"><strong><em>Nơi nhận:</em></strong><br>- Ban Thường vụ Đoàn Học viện;<br>- Các Bộ phận chuyên môn;<br>- Lưu VP Đoàn.</td>
                    <td style="width:52%; text-align:center; vertical-align:top;"><strong>TM. BAN THƯỜNG VỤ ĐOÀN HỌC VIỆN</strong><br><strong>BÍ THƯ</strong><br><br><br><br><em>(Ký, ghi rõ họ tên)</em></td>
                </tr>
            </table>`;
    },

    buildWordDocBlob(innerHtml) {
        const docHtml = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><style>@page{size:A4;margin:2cm 1.5cm 2cm 3cm;}body{font-family:"Times New Roman",Times,serif;font-size:13.5pt;line-height:1.45;color:#000;}p{margin:4pt 0;text-align:justify;}</style></head><body>${innerHtml}</body></html>`;
        return new Blob(["\uFEFF", docHtml], { type: "application/msword;charset=utf-8" });
    },

    downloadWordFromHTML(innerHtml, filename) {
        const blob = this.buildWordDocBlob(innerHtml);
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    },

    exportReportWord() {
        const html = document.getElementById("tm-rp-canvas")?.innerHTML || "";
        const fname = `BaoCao_DoanHV_${this.reportFrom}_den_${this.reportTo}.doc`;
        this.downloadWordFromHTML(html, fname);
        DataService.addLog(ModuleApp.currentUser.fullName, "Xuất báo cáo tự động ra Word", fname);
        UI.toast(`Đã xuất tệp Word "${fname}" chuẩn khổ giấy A4!`, "success");
    },

    printReportPDF() {
        const html = document.getElementById("tm-rp-canvas")?.innerHTML || "";
        const win = window.open("", "_blank");
        if (!win) { UI.toast("Trình duyệt đang chặn cửa sổ in. Hãy cho phép Pop-up rồi thử lại!", "warning"); return; }
        win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>In Báo cáo Đoàn Học viện</title><style>@page{size:A4;margin:2cm 1.5cm 2cm 3cm;}body{font-family:"Times New Roman",serif;font-size:13.5pt;line-height:1.45;color:#000;}</style></head><body>${html}</body></html>`);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 300);
    },

    async archiveReportToVault() {
        const btn = document.getElementById("tm-rp-archive-btn");
        const canvas = document.getElementById("tm-rp-canvas");
        if (!canvas) return;

        const html = canvas.innerHTML;
        const plainText = canvas.innerText || "";
        const code = document.getElementById("tm-rp-code")?.value.trim() || this.reportCode;
        const title = document.getElementById("tm-rp-title")?.value.trim() || this.reportTitle;
        const fname = `BaoCao_${this.reportFrom}_${this.reportTo}.doc`;
        const file = new File([this.buildWordDocBlob(html)], fname, { type: "application/msword" });

        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang lưu vào kho...`;
        try {
            await ThamMuuService.createDocument({
                category: "tham-muu", doc_code: code, doc_type: "Báo cáo", title,
                issuer_or_receiver: "Ban Thường vụ Đoàn Học viện", issue_date: formatISO(new Date()),
                deadline: null, status: "Dự thảo", folder_tag: "Báo cáo định kỳ",
                summary: `Tổng hợp tự động giai đoạn ${UI.formatDateVN(this.reportFrom)} - ${UI.formatDateVN(this.reportTo)}.`,
                ocr_text: plainText.slice(0, 8000)
            }, file, ModuleApp.currentUser, "Bản dự thảo tạo tự động từ Trình tổng hợp báo cáo");

            await ThamMuuApp.reload();
            UI.toast("Đã lưu bản dự thảo Báo cáo kèm tệp Word v1 vào Kho Tham mưu!", "success");
        } catch (err) {
            UI.toast(err.message || "Lưu vào kho thất bại!", "error");
        } finally {
            btn.disabled = false;
            btn.innerHTML = `<i class="fa-solid fa-vault mr-1.5"></i>Lưu thẳng vào Kho Tham mưu (v1)`;
        }
    },

    // =========================================================================
    // 6. LIÊN THÔNG 1 CHẠM LÊN LỊCH TUẦN CHUNG & GIAO VIỆC LIÊN THÔNG
    // =========================================================================
    openScheduleModal(docId) {
        const d = ThamMuuApp.docs.find(x => x.id === docId);
        if (!d) return;
        this.scheduleDocId = docId;

        document.getElementById("tm-sc-title").value = `${d.doc_code ? `[${d.doc_code}] ` : ""}${d.title}`;
        document.getElementById("tm-sc-date").value = d.deadline || d.issue_date || formatISO(new Date());
        document.getElementById("tm-sc-session").value = "Sáng";
        document.getElementById("tm-sc-time").value = "08:00";
        document.getElementById("tm-sc-loc").value = "Văn phòng Đoàn / Hội trường Học viện";
        document.getElementById("tm-sc-host").value = ModuleApp.currentUser.fullName;

        const commSel = document.getElementById("tm-sc-comm");
        commSel.innerHTML = DataService.getSubcommittees().map(c =>
            `<option value="${c.id}" ${c.id === "tham-muu" ? "selected" : ""}>Bộ phận ${this.esc(c.shortName)}</option>`
        ).join("");

        document.getElementById("tm-s3-modal-sched").classList.remove("hidden");
    },

    closeScheduleModal() {
        document.getElementById("tm-s3-modal-sched").classList.add("hidden");
        this.scheduleDocId = null;
    },

    handleSaveSchedule(e) {
        e.preventDefault();
        const title = document.getElementById("tm-sc-title").value.trim();
        const date = document.getElementById("tm-sc-date").value;
        const session = document.getElementById("tm-sc-session").value;
        const timeRange = document.getElementById("tm-sc-time").value.trim() || "08:00";
        const location = document.getElementById("tm-sc-loc").value.trim() || "Văn phòng Đoàn";
        const leadPerson = document.getElementById("tm-sc-host").value.trim() || ModuleApp.currentUser.fullName;
        const category = document.getElementById("tm-sc-comm").value || "tham-muu";
        const commObj = DataService.getSubcommitteeById(category);

        const schedules = DataService.getSchedules() || [];
        schedules.push({
            id: "sch-" + Date.now(), title, date, session, timeRange, location, category,
            ownerLabel: commObj ? commObj.name : "Tham mưu, tổng hợp",
            leadPerson, participants: "", note: "Tạo từ Kho văn bản Tham mưu",
            createdBy: ModuleApp.currentUser.username, sourceDocId: this.scheduleDocId || null
        });
        DataService.saveSchedules(schedules);
        DataService.addLog(ModuleApp.currentUser.fullName, "Đưa văn bản lên Lịch tuần chung", `${title} (${UI.formatDateVN(date)})`);
        this.closeScheduleModal();
        UI.toast("Đã thêm sự kiện vào Lịch tuần chung thành công!", "success");
    },

    openPushTaskModal(docId) {
        const d = ThamMuuApp.docs.find(x => x.id === docId);
        if (!d) return;

        if (!document.getElementById("tm-s3-modal-pushtask")) {
            const m = document.createElement("div");
            m.id = "tm-s3-modal-pushtask";
            m.className = "hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3";
            m.innerHTML = `
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-emerald-700 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm flex items-center gap-2"><i class="fa-solid fa-share-from-square text-amber-300"></i> Giao nhiệm vụ liên thông từ Văn bản</h3>
                    <button type="button" onclick="document.getElementById('tm-s3-modal-pushtask').classList.add('hidden')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form onsubmit="ThamMuuStage3.handleConfirmPushTask(event)" class="p-4 sm:p-5 space-y-3">
                    <input type="hidden" id="tm-pt-docid">
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tên nhiệm vụ *</label>
                        <input id="tm-pt-title" type="text" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Chuyển tới Bộ phận chủ trì *</label>
                            <select id="tm-pt-comm" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-slate-50"></select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Hạn hoàn thành *</label>
                            <input id="tm-pt-deadline" type="date" required class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>
                    <label class="flex items-center gap-2 bg-blue-50/70 border border-blue-200 rounded-xl p-2.5 text-xs font-semibold text-[#005BAA] cursor-pointer">
                        <input id="tm-pt-track-tm" type="checkbox" checked class="w-4 h-4 accent-[#005BAA]">
                        <span>Đồng thời tạo 01 đầu việc "Theo dõi, đôn đốc tổng hợp" trên Dashboard Tham mưu</span>
                    </label>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="document.getElementById('tm-s3-modal-pushtask').classList.add('hidden')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">
                            <i class="fa-solid fa-paper-plane mr-1"></i>Giao việc & Gửi thông báo
                        </button>
                    </div>
                </form>
            </div>`;
            document.body.appendChild(m);
        }

        let autoComm = "tham-muu";
        const hay = `${d.title} ${d.folder_tag} ${d.summary}`;
        if (typeof ThamMuuOCR !== "undefined") {
            const hit = ThamMuuOCR.COMMITTEE_KEYWORDS.find(k => k.regex.test(hay));
            if (hit) autoComm = hit.id;
        }

        document.getElementById("tm-pt-docid").value = d.id;
        document.getElementById("tm-pt-title").value = `${d.doc_code ? `[${d.doc_code}] ` : ""}${d.title}`;
        document.getElementById("tm-pt-deadline").value = d.deadline || getTodayOffset(5);
        document.getElementById("tm-pt-comm").innerHTML = DataService.getSubcommittees().map(c =>
            `<option value="${c.id}" ${c.id === autoComm ? "selected" : ""}>Bộ phận ${this.esc(c.shortName)}</option>`
        ).join("");
        document.getElementById("tm-pt-track-tm").checked = (autoComm !== "tham-muu");
        document.getElementById("tm-s3-modal-pushtask").classList.remove("hidden");
    },

    handleConfirmPushTask(e) {
        e.preventDefault();
        const docId = document.getElementById("tm-pt-docid").value;
        const d = ThamMuuApp.docs.find(x => x.id === docId);
        if (!d) return;

        const title = document.getElementById("tm-pt-title").value.trim();
        const targetComm = document.getElementById("tm-pt-comm").value;
        const deadline = document.getElementById("tm-pt-deadline").value;
        const alsoTrackTM = document.getElementById("tm-pt-track-tm").checked;
        const tasks = DataService.getTasks();
        const priority = DataService.getDaysRemaining(deadline) <= 2 ? "Khẩn" : "Thường";

        tasks.unshift({
            id: Date.now(), title,
            description: d.summary || `Giao từ văn bản ${d.doc_type} (${d.issuer_or_receiver || "Văn phòng Đoàn"}).`,
            committeeId: targetComm, deadline, status: "Đang thực hiện", priority, progress: 10,
            assignedBy: `${ModuleApp.currentUser.fullName} (Tham mưu - Tổng hợp)`,
            evidenceNote: d.has_file ? `Văn bản gốc v${d.current_version}: ${d.file_name}` : "",
            evidenceLink: d.file_url || "", directives: [], urgedCount: 0
        });

        if (targetComm !== "tham-muu") {
            const cObj = DataService.getSubcommitteeById(targetComm);
            DataService.addNotification(
                targetComm, "info", "Nhiệm vụ mới từ Văn bản Tham mưu",
                `Tham mưu chuyển nhiệm vụ "${title}" (Hạn: ${UI.formatDateVN(deadline)}).${d.has_file ? " Có tệp PDF/Word gốc đính kèm." : ""}`,
                ModuleApp.currentUser.fullName
            );
            if (alsoTrackTM) {
                tasks.unshift({
                    id: Date.now() + 1, title: `[Theo dõi tổng hợp] ${title}`,
                    description: `Đôn đốc Bộ phận ${cObj ? cObj.shortName : targetComm} triển khai và tổng hợp báo cáo kết quả.`,
                    committeeId: "tham-muu", deadline, status: "Đang thực hiện", priority, progress: 10,
                    assignedBy: `${ModuleApp.currentUser.fullName} (Điều phối văn bản)`,
                    evidenceNote: d.has_file ? `Văn bản gốc v${d.current_version}: ${d.file_name}` : "",
                    evidenceLink: d.file_url || "", directives: [], urgedCount: 0
                });
            }
        }

        DataService.saveTasks(tasks);
        DataService.addLog(ModuleApp.currentUser.fullName, "Giao việc liên thông từ văn bản", `${title} → ${targetComm}`);
        document.getElementById("tm-s3-modal-pushtask").classList.add("hidden");
        UI.toast("Đã giao nhiệm vụ liên thông (kèm tệp gốc) thành công!", "success");
    },

    // =========================================================================
    // 7. GẮN KẾT MƯỢT VÀO VÒNG ĐỜI ThamMuuApp
    // =========================================================================
    installHooks() {
        if (typeof ThamMuuApp === "undefined" || this._hooked) return;
        this._hooked = true;

        // Bổ sung trạng thái "Chờ cấp số" vào danh sách trạng thái Tham mưu
        if (typeof ThamMuuService !== "undefined" && Array.isArray(ThamMuuService.STATUS_MAP["tham-muu"])) {
            if (!ThamMuuService.STATUS_MAP["tham-muu"].includes("Chờ cấp số")) {
                ThamMuuService.STATUS_MAP["tham-muu"].splice(2, 0, "Chờ cấp số");
            }
        }

        const origBadge = ThamMuuApp.getStatusBadge.bind(ThamMuuApp);
        ThamMuuApp.getStatusBadge = function (status) {
            if (status === "Chờ cấp số") {
                return `<span class="inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">Chờ cấp số</span>`;
            }
            return origBadge(status);
        };

        const origMount = ThamMuuApp.mount.bind(ThamMuuApp);
        const origReload = ThamMuuApp.reload.bind(ThamMuuApp);
        const origSwitch = ThamMuuApp.switchSubTab.bind(ThamMuuApp);
        const origRenderTable = ThamMuuApp.renderTable.bind(ThamMuuApp);
        const origRenderViewerMeta = ThamMuuApp.renderViewerMeta.bind(ThamMuuApp);

        ThamMuuApp.mount = async function () {
            await origMount();
            ThamMuuStage3.ensureContainersAndModals();
        };

        ThamMuuApp.reload = async function () {
            ThamMuuStage3.ensureContainersAndModals();
            await Promise.all([
                origReload(),
                ThamMuuStage3.loadAggregations(),
                ThamMuuStage3.loadCentralDecisions()
            ]);
            ThamMuuStage3.renderSubTabsExtended();
            if (["registry", "aggregations", "folders", "report"].includes(this.subTab)) {
                ThamMuuStage3.renderStage3Panel(this.subTab);
            }
        };

        ThamMuuApp.renderSubTabs = function () {
            ThamMuuStage3.ensureContainersAndModals();
            ThamMuuStage3.renderSubTabsExtended();
        };

        ThamMuuApp.switchSubTab = function (tabId) {
            ThamMuuStage3.ensureContainersAndModals();
            const filterBar = document.getElementById("tm-filter-bar");
            const tableWrap = document.getElementById("tm-table-wrap");
            const s3Panel = document.getElementById("tm-stage3-panel");

            if (["registry", "aggregations", "folders", "report"].includes(tabId)) {
                this.subTab = tabId;
                ThamMuuStage3.renderSubTabsExtended();
                if (filterBar) filterBar.classList.add("hidden");
                if (tableWrap) tableWrap.classList.add("hidden");
                if (s3Panel) {
                    s3Panel.classList.remove("hidden");
                    ThamMuuStage3.renderStage3Panel(tabId);
                }
            } else {
                if (filterBar) filterBar.classList.remove("hidden");
                if (tableWrap) tableWrap.classList.add("hidden");
                if (tableWrap) tableWrap.classList.remove("hidden");
                if (s3Panel) s3Panel.classList.add("hidden");
                origSwitch(tabId);
            }
        };

        ThamMuuApp.renderTable = function () {
            origRenderTable();
            ThamMuuStage3.injectCalendarButtons();
        };

        ThamMuuApp.renderViewerMeta = function (d, activeVer) {
            origRenderViewerMeta(d, activeVer);
            ThamMuuStage3.injectCalendarButtons();
        };

        ThamMuuApp.pushToTask = function (docId) {
            ThamMuuStage3.openPushTaskModal(docId);
        };
    }
};

ThamMuuStage3.installHooks();
