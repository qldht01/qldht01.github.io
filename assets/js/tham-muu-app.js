/* ==========================================================================
   KHÔNG GIAN CHUYÊN MÔN: THAM MƯU, TỔNG HỢP, OCR THÔNG MINH & KHO LƯU TRỮ SỐ
   File: assets/js/tham-muu-app.js
   ========================================================================== */

const ThamMuuApp = {
    docs: [],
    loading: false,
    mounted: false,
    subTab: "tham-muu", // tham-muu | tong-hop | archive | trash
    search: "",
    filterType: "ALL",
    filterStatus: "ALL",
    filterFile: "ALL",
    editingDocId: null,
    viewerDocId: null,
    viewerVersionNo: null,
    imgZoom: 1,
    imgRotate: 0,
    ocrTasks: [],
    isScanningOCR: false,

    isManager() {
        return ModuleApp.isSupervisor || (ModuleApp.currentAssignment && ModuleApp.currentAssignment.level === "lead");
    },

    canWrite() {
        return this.isManager() || ModuleApp.can("create_task") || ModuleApp.can("update_progress");
    },

    esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    formatBytes(bytes) {
        if (!bytes) return "0 KB";
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    },

    formatDateTimeVN(iso) {
        if (!iso) return "—";
        const d = new Date(iso);
        if (isNaN(d)) return iso;
        const pad = n => String(n).padStart(2, "0");
        return `${pad(d.getHours())}:${pad(d.getMinutes())} • ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
    },

    async mount() {
        const host = document.getElementById("view-specialty");
        if (!host) return;

        if (!this.mounted) {
            host.innerHTML = this.buildShellHTML();
            this.injectModals();
            this.mounted = true;
        }
        await this.reload();
    },

    buildShellHTML() {
        return `
        <div id="tm-workspace" class="space-y-5">
            <!-- Thanh tiêu đề & hành động nhanh -->
            <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                    <div class="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#005BAA] bg-blue-50 px-2.5 py-1 rounded-full border border-blue-200">
                        <i class="fa-solid fa-wand-magic-sparkles"></i> Không gian Văn thư • OCR Thông minh • Lưu trữ số
                    </div>
                    <h3 class="text-lg sm:text-xl font-black text-slate-800 mt-1.5">Quản lý Hồ sơ Tham mưu, Tổng hợp & Chống thất thoát</h3>
                    <p class="text-xs text-slate-500 mt-0.5">Tự động quét OCR điền trường và tách đầu việc tổng hợp từ PDF/Word/Ảnh, lưu đa phiên bản và tìm kiếm toàn văn.</p>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    ${this.canWrite() ? `
                    <button onclick="ThamMuuApp.openDocModal('tham-muu')" class="bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-bold px-3.5 py-2.5 rounded-xl shadow-sm transition flex items-center gap-1.5">
                        <i class="fa-solid fa-file-pen"></i> + Tạo hồ sơ Tham mưu
                    </button>
                    <button onclick="ThamMuuApp.openDocModal('tong-hop')" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl shadow-sm transition flex items-center gap-1.5">
                        <i class="fa-solid fa-inbox"></i> + Tiếp nhận Tổng hợp
                    </button>` : ""}
                    <button onclick="ThamMuuApp.exportCurrentExcel()" class="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-2.5 rounded-xl transition flex items-center gap-1.5">
                        <i class="fa-solid fa-file-excel text-emerald-700"></i> Xuất sổ CSV
                    </button>
                    <button onclick="ThamMuuApp.reload()" title="Tải lại từ máy chủ" class="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-2.5 rounded-xl transition">
                        <i class="fa-solid fa-rotate"></i>
                    </button>
                </div>
            </div>

            <!-- 4 Thẻ thống kê nhanh -->
            <div id="tm-kpi-bar" class="grid grid-cols-2 lg:grid-cols-4 gap-3"></div>

            <!-- Thanh 4 phân khu chức năng -->
            <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div class="border-b border-slate-200 px-3 sm:px-5 pt-3 flex flex-wrap gap-1.5 bg-slate-50/70" id="tm-subtabs"></div>

                <!-- Bộ lọc tìm kiếm (hỗ trợ tìm kiếm toàn văn trong nội dung OCR) -->
                <div class="p-3.5 sm:p-4 border-b border-slate-100 flex flex-wrap items-center gap-2.5 bg-white">
                    <div class="relative flex-1 min-w-[210px]">
                        <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                        <input id="tm-search-input" type="text" oninput="ThamMuuApp.onFilterChange()" placeholder="Tìm số hiệu, trích yếu, cơ quan hoặc từ khóa bên trong nội dung OCR..."
                               class="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:border-[#005BAA] outline-none">
                    </div>
                    <select id="tm-filter-type" onchange="ThamMuuApp.onFilterChange()" class="border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 bg-white outline-none">
                        <option value="ALL">Tất cả loại văn bản</option>
                        ${ThamMuuService.DOC_TYPES.map(t => `<option value="${t.name}">${t.name}</option>`).join("")}
                    </select>
                    <select id="tm-filter-status" onchange="ThamMuuApp.onFilterChange()" class="border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 bg-white outline-none">
                        <option value="ALL">Tất cả trạng thái</option>
                    </select>
                    <select id="tm-filter-file" onchange="ThamMuuApp.onFilterChange()" class="border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 bg-white outline-none">
                        <option value="ALL">Mọi tình trạng tệp</option>
                        <option value="HAS_FILE">Đã có tệp lưu trữ</option>
                        <option value="NO_FILE">Chưa có tệp (Nợ bản mềm)</option>
                    </select>
                </div>

                <!-- Bảng danh sách văn bản -->
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead>
                            <tr class="bg-slate-50 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                                <th class="px-4 py-3 w-12 text-center">#</th>
                                <th class="px-4 py-3 min-w-[270px]">Số hiệu & Trích yếu nội dung</th>
                                <th class="px-4 py-3 whitespace-nowrap">Cơ quan / Nơi nhận</th>
                                <th class="px-4 py-3 text-center whitespace-nowrap">Ngày / Hạn xử lý</th>
                                <th class="px-4 py-3 text-center whitespace-nowrap">Lưu trữ tệp</th>
                                <th class="px-4 py-3 text-center whitespace-nowrap">Trạng thái</th>
                                <th class="px-4 py-3 text-center whitespace-nowrap">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody id="tm-docs-tbody" class="divide-y divide-slate-100 text-sm"></tbody>
                    </table>
                </div>
            </div>
        </div>`;
    },

    injectModals() {
        if (document.getElementById("tm-modal-doc")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <!-- MODAL THÊM / SỬA HỒ SƠ VĂN BẢN + QUÉT OCR TỰ ĐIỀN -->
        <div id="tm-modal-doc" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden my-auto border border-slate-200">
                <div id="tm-modal-header" class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="tm-modal-title" class="font-extrabold text-sm sm:text-base flex items-center gap-2"></h3>
                    <button type="button" onclick="ThamMuuApp.closeDocModal()" class="text-white/80 hover:text-white text-lg"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <form id="tm-doc-form" onsubmit="ThamMuuApp.handleSaveDoc(event)" class="p-4 sm:p-5 space-y-3.5 max-h-[84vh] overflow-y-auto">
                    <input type="hidden" id="tm-f-id">

                    <!-- KHỐI 1 (LÊN ĐẦU FORM): TẢI TÀI LIỆU & QUÉT OCR TỰ ĐỘNG ĐIỀN TRƯỜNG -->
                    <div class="p-3.5 rounded-2xl border-2 border-dashed border-[#005BAA]/40 bg-gradient-to-br from-blue-50/80 to-indigo-50/40 space-y-2.5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span id="tm-file-box-title" class="text-xs font-extrabold text-[#005BAA] flex items-center gap-1.5">
                                <i class="fa-solid fa-wand-magic-sparkles"></i>
                                <span>Tải tệp văn bản lên để OCR tự điền thông tin (hoặc bỏ qua để nhập thủ công)</span>
                            </span>
                            <button type="button" id="tm-btn-rescan" onclick="ThamMuuApp.runOCROnSelectedFile(true)" class="hidden text-[11px] bg-white hover:bg-blue-100 text-[#005BAA] border border-blue-200 font-bold px-2.5 py-1 rounded-lg transition">
                                <i class="fa-solid fa-rotate-right mr-1"></i>Quét lại OCR
                            </button>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <div class="sm:col-span-7">
                                <input id="tm-f-file" type="file" onchange="ThamMuuApp.handleFileSelected(event)" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.xls,.xlsx"
                                       class="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-extrabold file:bg-[#005BAA] file:text-white hover:file:bg-[#0A3D7A] cursor-pointer">
                            </div>
                            <div class="sm:col-span-5">
                                <input id="tm-f-vernote" type="text" placeholder="Ghi chú phiên bản (VD: Bản scan đã đóng dấu...)"
                                       class="w-full border border-slate-200 bg-white rounded-xl px-3 py-2 text-xs">
                            </div>
                        </div>

                        <!-- Thanh trạng thái & tiến trình OCR -->
                        <div id="tm-ocr-status" class="hidden rounded-xl p-2.5 text-xs bg-white border border-blue-200 space-y-1.5">
                            <div class="flex items-center justify-between gap-2">
                                <span id="tm-ocr-msg" class="font-bold text-[#005BAA]"></span>
                                <span id="tm-ocr-pct" class="font-extrabold text-[11px] text-slate-500">0%</span>
                            </div>
                            <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div id="tm-ocr-bar" class="h-full bg-[#005BAA] transition-all duration-200" style="width: 0%"></div>
                            </div>
                        </div>

                        <!-- Xem/sửa nhanh chữ OCR thô (thu gọn mặc định) -->
                        <details id="tm-ocr-raw-wrap" class="hidden text-xs">
                            <summary class="cursor-pointer font-bold text-slate-600 hover:text-[#005BAA] select-none">
                                <i class="fa-regular fa-file-lines mr-1"></i>Xem nội dung văn bản OCR đã trích xuất (dùng cho tìm kiếm toàn văn)
                            </summary>
                            <textarea id="tm-f-ocrtext" rows="4" class="mt-1.5 w-full border border-slate-200 bg-white rounded-xl p-2.5 text-[11px] text-slate-700 font-mono leading-relaxed"></textarea>
                        </details>

                        <div class="text-[10.5px] text-amber-800 bg-amber-50/90 border border-amber-200 rounded-lg px-2.5 py-1.5">
                            <i class="fa-solid fa-shield-halved mr-1"></i><strong>An toàn thông tin:</strong> Hỗ trợ PDF, Word (.docx) và Ảnh scan (tối đa 20MB). Nghiêm cấm tải văn bản có đóng dấu độ Mật.
                        </div>
                    </div>

                    <!-- KHỐI 2: CÁC TRƯỜNG THÔNG TIN (TỰ ĐIỀN KHI OCR HOẶC NHẬP THỦ CÔNG) -->
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Phân luồng nghiệp vụ *</label>
                            <select id="tm-f-category" onchange="ThamMuuApp.syncFormByCategory()" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-slate-50">
                                <option value="tham-muu">Tham mưu (Văn bản đi)</option>
                                <option value="tong-hop">Tổng hợp (Văn bản đến)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Loại văn bản *</label>
                            <select id="tm-f-type" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                                ${ThamMuuService.DOC_TYPES.map(t => `<option value="${t.name}">${t.name}</option>`).join("")}
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1 flex items-center justify-between">
                                <span>Số, ký hiệu</span>
                                <button type="button" id="tm-btn-autocode" onclick="ThamMuuApp.fillAutoCode()" class="text-[10px] text-[#005BAA] hover:underline font-extrabold">Cấp số tự động</button>
                            </label>
                            <input id="tm-f-code" type="text" placeholder="VD: 12-KH/ĐTN" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold">
                        </div>
                    </div>

                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Trích yếu nội dung văn bản *</label>
                        <input id="tm-f-title" type="text" required placeholder="VD: Kế hoạch tổ chức Chiến dịch Thanh niên tình nguyện Hè 2026..."
                               class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold">
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label id="tm-lbl-org" class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Nơi nhận / Đơn vị phối hợp</label>
                            <input id="tm-f-org" type="text" placeholder="VD: Các Liên chi đoàn, Bộ phận Hậu cần..."
                                   class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Túi hồ sơ / Chuyên đề (Tag)</label>
                            <input id="tm-f-tag" type="text" placeholder="VD: Tháng Thanh niên 2026, Cuộc thi..."
                                   class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ngày ban hành / Tiếp nhận</label>
                            <input id="tm-f-issuedate" type="date" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Hạn xử lý / Tổng hợp</label>
                            <input id="tm-f-deadline" type="date" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Trạng thái xử lý</label>
                            <select id="tm-f-status" class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold"></select>
                        </div>
                    </div>

                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Ghi chú / Nội dung chỉ đạo tổng hợp</label>
                        <textarea id="tm-f-summary" rows="2" placeholder="Ghi rõ yêu cầu tổng hợp, đơn vị cần đôn đốc hoặc lưu ý khi trình ký..."
                                  class="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"></textarea>
                    </div>

                    <!-- KHỐI 3: ĐẦU VIỆC CẦN TỔNG HỢP PHÁT HIỆN TỰ ĐỘNG TỪ OCR -->
                    <div id="tm-ocr-tasks-box" class="hidden p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/50 space-y-2.5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <div class="text-xs font-extrabold text-emerald-800 flex items-center gap-1.5">
                                    <i class="fa-solid fa-list-check"></i>
                                    <span>Đầu việc cần tổng hợp phát hiện từ văn bản</span>
                                </div>
                                <p class="text-[11px] text-emerald-700/80">Tick chọn các dòng cần theo dõi — khi bấm Lưu hồ sơ sẽ tự tạo thành Nhiệm vụ cho bộ phận tương ứng.</p>
                            </div>
                            <button type="button" onclick="ThamMuuApp.addManualSuggestedTask()" class="text-[11px] bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold px-2.5 py-1 rounded-lg">
                                + Thêm đầu việc
                            </button>
                        </div>
                        <div id="tm-ocr-tasks-list" class="space-y-2"></div>
                    </div>

                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThamMuuApp.closeDocModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-50">Hủy</button>
                        <button id="tm-btn-submit" type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5">
                            <i class="fa-solid fa-floppy-disk"></i> Lưu hồ sơ
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <!-- MODAL XEM TÀI LIỆU TRỰC TIẾP (SPLIT-SCREEN VIEWER) -->
        <div id="tm-modal-viewer" class="hidden fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-6xl h-[92vh] flex flex-col overflow-hidden border border-slate-300">
                <div class="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0">
                    <div class="min-w-0">
                        <div id="tm-v-badges" class="flex flex-wrap items-center gap-1.5 mb-0.5"></div>
                        <h3 id="tm-v-title" class="font-extrabold text-sm sm:text-base truncate"></h3>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                        <a id="tm-v-download" href="#" target="_blank" download class="hidden bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg">
                            <i class="fa-solid fa-download mr-1"></i>Tải gốc
                        </a>
                        <button onclick="ThamMuuApp.closeViewer()" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                </div>

                <div class="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
                    <div id="tm-v-stage" class="lg:col-span-8 bg-slate-100 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col min-h-[45vh] overflow-hidden"></div>
                    <div id="tm-v-meta" class="lg:col-span-4 bg-white p-4 overflow-y-auto space-y-4"></div>
                </div>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    async reload() {
        const tbody = document.getElementById("tm-docs-tbody");
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Đang đồng bộ kho tài liệu từ Supabase...</td></tr>`;
        }
        try {
            this.docs = await ThamMuuService.fetchAll();
            this.renderAll();
        } catch (err) {
            console.error(err);
            if (tbody) {
                tbody.innerHTML = `<tr><td colspan="7" class="py-10 text-center text-xs text-rose-600 font-semibold"><i class="fa-solid fa-triangle-exclamation mr-1"></i>${this.esc(err.message)}</td></tr>`;
            }
            UI.toast("Chưa kết nối được bảng tm_documents trên Supabase.", "error");
        }
    },

    renderAll() {
        this.renderKPIs();
        this.renderSubTabs();
        this.refreshStatusFilterOptions();
        this.renderTable();
    },

    renderKPIs() {
        const activeDocs = this.docs.filter(d => !d.deleted_at);
        const thamMuuCnt = activeDocs.filter(d => d.category === "tham-muu").length;
        const tongHopCnt = activeDocs.filter(d => d.category === "tong-hop").length;
        const missingFileCnt = activeDocs.filter(d => !d.has_file).length;
        const overdueCnt = activeDocs.filter(d =>
            d.deadline &&
            !["Đã ban hành", "Đã tổng hợp", "Lưu trữ"].includes(d.status) &&
            DataService.getDaysRemaining(d.deadline) < 0
        ).length;

        const bar = document.getElementById("tm-kpi-bar");
        if (!bar) return;
        bar.innerHTML = `
            <div class="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
                <div class="text-[11px] font-bold text-slate-500 uppercase">Hồ sơ Tham mưu (Đi)</div>
                <div class="text-2xl font-black text-[#005BAA] mt-1">${thamMuuCnt}</div>
                <div class="text-[11px] text-slate-400 mt-0.5">Kế hoạch, tờ trình, công văn đi</div>
            </div>
            <div class="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
                <div class="text-[11px] font-bold text-slate-500 uppercase">Hồ sơ Tổng hợp (Đến)</div>
                <div class="text-2xl font-black text-emerald-700 mt-1">${tongHopCnt}</div>
                <div class="text-[11px] text-slate-400 mt-0.5">Văn bản đến & báo cáo cơ sở</div>
            </div>
            <div class="bg-white rounded-2xl border border-amber-200 bg-amber-50/40 p-3.5 shadow-sm">
                <div class="text-[11px] font-bold text-amber-800 uppercase">Nợ tệp đính kèm</div>
                <div class="text-2xl font-black text-amber-600 mt-1">${missingFileCnt}</div>
                <div class="text-[11px] text-amber-700/80 mt-0.5">Hồ sơ nhập thủ công cần bổ sung scan</div>
            </div>
            <div class="bg-white rounded-2xl border border-rose-200 bg-rose-50/40 p-3.5 shadow-sm">
                <div class="text-[11px] font-bold text-rose-800 uppercase">Quá hạn xử lý</div>
                <div class="text-2xl font-black text-rose-600 mt-1">${overdueCnt}</div>
                <div class="text-[11px] text-rose-700/80 mt-0.5">Cần đôn đốc tổng hợp ngay</div>
            </div>`;
    },

    renderSubTabs() {
        const activeDocs = this.docs.filter(d => !d.deleted_at);
        const trashDocs = this.docs.filter(d => !!d.deleted_at);
        const tabs = [
            { id: "tham-muu", icon: "fa-file-signature", label: "1. Công tác Tham mưu (Đi)", count: activeDocs.filter(d => d.category === "tham-muu").length },
            { id: "tong-hop", icon: "fa-layer-group", label: "2. Công tác Tổng hợp (Đến)", count: activeDocs.filter(d => d.category === "tong-hop").length },
            { id: "archive", icon: "fa-box-archive", label: "3. Kho Lưu trữ chung", count: activeDocs.length },
            { id: "trash", icon: "fa-trash-arrow-up", label: "4. Thùng rác an toàn", count: trashDocs.length }
        ];

        const box = document.getElementById("tm-subtabs");
        if (!box) return;
        box.innerHTML = tabs.map(t => {
            const active = this.subTab === t.id;
            return `
            <button onclick="ThamMuuApp.switchSubTab('${t.id}')"
                    class="px-3.5 py-2.5 text-xs font-extrabold rounded-t-xl border-b-2 transition flex items-center gap-2 ${active ? 'bg-white text-[#005BAA] border-[#005BAA]' : 'text-slate-500 border-transparent hover:text-slate-800 hover:bg-white/60'}">
                <i class="fa-solid ${t.icon}"></i>
                <span>${t.label}</span>
                <span class="px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-blue-100 text-[#005BAA]' : 'bg-slate-200/80 text-slate-600'}">${t.count}</span>
            </button>`;
        }).join("");
    },

    switchSubTab(tabId) {
        this.subTab = tabId;
        this.filterStatus = "ALL";
        this.renderSubTabs();
        this.refreshStatusFilterOptions();
        this.renderTable();
    },

    refreshStatusFilterOptions() {
        const sel = document.getElementById("tm-filter-status");
        if (!sel) return;
        const statuses = this.subTab === "tham-muu"
            ? ThamMuuService.STATUS_MAP["tham-muu"]
            : this.subTab === "tong-hop"
                ? ThamMuuService.STATUS_MAP["tong-hop"]
                : [...new Set([...ThamMuuService.STATUS_MAP["tham-muu"], ...ThamMuuService.STATUS_MAP["tong-hop"]])];

        sel.innerHTML = `<option value="ALL">Tất cả trạng thái</option>` +
            statuses.map(s => `<option value="${s}" ${this.filterStatus === s ? "selected" : ""}>${s}</option>`).join("");
    },

    onFilterChange() {
        this.search = (document.getElementById("tm-search-input")?.value || "").toLowerCase().trim();
        this.filterType = document.getElementById("tm-filter-type")?.value || "ALL";
        this.filterStatus = document.getElementById("tm-filter-status")?.value || "ALL";
        this.filterFile = document.getElementById("tm-filter-file")?.value || "ALL";
        this.renderTable();
    },

    getFilteredDocs() {
        return this.docs.filter(d => {
            if (this.subTab === "trash") {
                if (!d.deleted_at) return false;
            } else {
                if (d.deleted_at) return false;
                if (this.subTab === "tham-muu" && d.category !== "tham-muu") return false;
                if (this.subTab === "tong-hop" && d.category !== "tong-hop") return false;
            }

            if (this.filterType !== "ALL" && d.doc_type !== this.filterType) return false;
            if (this.filterStatus !== "ALL" && d.status !== this.filterStatus) return false;
            if (this.filterFile === "HAS_FILE" && !d.has_file) return false;
            if (this.filterFile === "NO_FILE" && d.has_file) return false;

            if (this.search) {
                const hay = [d.doc_code, d.title, d.issuer_or_receiver, d.folder_tag, d.summary, d.file_name, d.ocr_text]
                    .join(" ").toLowerCase();
                if (!hay.includes(this.search)) return false;
            }
            return true;
        });
    },

    getStatusBadge(status) {
        const map = {
            "Dự thảo": "bg-slate-100 text-slate-700",
            "Trình duyệt": "bg-purple-100 text-purple-800",
            "Đã ban hành": "bg-emerald-100 text-emerald-800",
            "Mới tiếp nhận": "bg-sky-100 text-sky-800",
            "Đang xử lý": "bg-amber-100 text-amber-800",
            "Đã tổng hợp": "bg-emerald-100 text-emerald-800",
            "Lưu trữ": "bg-blue-100 text-[#005BAA]"
        };
        return `<span class="inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold ${map[status] || "bg-slate-100 text-slate-700"}">${this.esc(status)}</span>`;
    },

    renderTable() {
        const tbody = document.getElementById("tm-docs-tbody");
        if (!tbody) return;
        const list = this.getFilteredDocs();

        if (list.length === 0) {
            tbody.innerHTML = `
                <tr><td colspan="7" class="py-12 text-center text-xs text-slate-400">
                    <i class="fa-regular fa-folder-open text-2xl mb-2 block text-slate-300"></i>
                    Chưa có hồ sơ tài liệu nào phù hợp bộ lọc ở phân khu này.
                </td></tr>`;
            return;
        }

        const isTrash = this.subTab === "trash";
        const canWrite = this.canWrite();
        const isMgr = this.isManager();

        tbody.innerHTML = list.map((d, idx) => {
            const isFinished = ["Đã ban hành", "Đã tổng hợp", "Lưu trữ"].includes(d.status);
            let deadlineHtml = `<span class="text-[11px] text-slate-400">—</span>`;
            if (d.deadline) {
                const days = DataService.getDaysRemaining(d.deadline);
                const badge = isFinished
                    ? `<span class="text-[10px] text-emerald-700 font-bold">Hoàn tất</span>`
                    : days < 0
                        ? `<span class="text-[10px] bg-rose-100 text-rose-700 font-bold px-1.5 py-0.5 rounded-full">Quá ${Math.abs(days)} ngày</span>`
                        : days <= 2
                            ? `<span class="text-[10px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded-full">Còn ${days} ngày</span>`
                            : `<span class="text-[10px] text-slate-500">Còn ${days} ngày</span>`;
                deadlineHtml = `<div class="text-xs font-bold text-slate-700">${UI.formatDateVN(d.deadline)}</div><div class="mt-0.5">${badge}</div>`;
            }

            const fileBadge = d.has_file
                ? `<button onclick="ThamMuuApp.openViewer('${d.id}')" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-[11px] font-bold transition">
                        <i class="fa-solid fa-eye"></i> Xem (v${d.current_version})
                   </button>`
                : `<span class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-[10.5px] font-bold">
                        <i class="fa-solid fa-triangle-exclamation"></i> Nợ tệp
                   </span>`;

            return `
            <tr class="hover:bg-blue-50/30 transition">
                <td class="px-4 py-3 text-center text-xs font-bold text-slate-400">${idx + 1}</td>
                <td class="px-4 py-3">
                    <div class="flex flex-wrap items-center gap-1.5 mb-1">
                        <span class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md ${d.category === 'tham-muu' ? 'bg-blue-100 text-[#005BAA]' : 'bg-emerald-100 text-emerald-800'}">
                            ${d.category === "tham-muu" ? "Tham mưu • Đi" : "Tổng hợp • Đến"}
                        </span>
                        <span class="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">${this.esc(d.doc_type)}</span>
                        ${d.doc_code ? `<code class="text-[11px] font-extrabold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded">${this.esc(d.doc_code)}</code>` : ""}
                        ${d.ocr_text ? `<span title="Đã lập chỉ mục tìm kiếm toàn văn OCR" class="text-[10px] font-bold bg-violet-50 text-violet-700 px-1.5 py-0.5 rounded"><i class="fa-solid fa-wand-magic-sparkles mr-0.5"></i>OCR</span>` : ""}
                        ${d.folder_tag ? `<span class="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full"><i class="fa-solid fa-folder mr-1"></i>${this.esc(d.folder_tag)}</span>` : ""}
                    </div>
                    <button onclick="ThamMuuApp.openViewer('${d.id}')" class="text-left font-bold text-slate-800 hover:text-[#005BAA] text-sm leading-snug">
                        ${this.esc(d.title)}
                    </button>
                    ${d.summary ? `<div class="text-xs text-slate-500 mt-0.5 line-clamp-2">${this.esc(d.summary)}</div>` : ""}
                    ${isTrash ? `<div class="text-[11px] text-rose-600 mt-1 font-semibold"><i class="fa-solid fa-clock-rotate-left mr-1"></i>Đã chuyển thùng rác bởi ${this.esc(d.deleted_by)} lúc ${this.formatDateTimeVN(d.deleted_at)}</div>` : ""}
                </td>
                <td class="px-4 py-3 text-xs text-slate-600 max-w-[190px]">
                    <div class="font-semibold text-slate-700">${this.esc(d.issuer_or_receiver || "—")}</div>
                    <div class="text-[10.5px] text-slate-400 mt-0.5">Nhập: ${this.esc(d.created_by || "—")}</div>
                </td>
                <td class="px-4 py-3 text-center whitespace-nowrap">
                    ${d.issue_date ? `<div class="text-[11px] text-slate-500 mb-0.5">BH: ${UI.formatDateVN(d.issue_date)}</div>` : ""}
                    ${deadlineHtml}
                </td>
                <td class="px-4 py-3 text-center whitespace-nowrap">${fileBadge}</td>
                <td class="px-4 py-3 text-center whitespace-nowrap">${this.getStatusBadge(d.status)}</td>
                <td class="px-4 py-3 text-center whitespace-nowrap">
                    ${isTrash ? (isMgr ? `
                        <button onclick="ThamMuuApp.handleRestore('${d.id}')" title="Khôi phục hồ sơ" class="text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-2.5 py-1.5 rounded-lg font-bold mr-1">
                            <i class="fa-solid fa-rotate-left mr-1"></i>Khôi phục
                        </button>
                        <button onclick="ThamMuuApp.handleHardDelete('${d.id}')" title="Xóa vĩnh viễn" class="text-xs bg-rose-50 hover:bg-rose-100 text-rose-700 px-2.5 py-1.5 rounded-lg font-bold">
                            <i class="fa-solid fa-trash"></i>
                        </button>` : `<span class="text-[11px] italic text-slate-400">Chỉ Phụ trách chính / Admin</span>`) : `
                        <button onclick="ThamMuuApp.openViewer('${d.id}')" title="Xem chi tiết & tài liệu" class="text-xs bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-[#005BAA] px-2.5 py-1.5 rounded-lg font-bold mr-1">
                            <i class="fa-solid fa-eye"></i>
                        </button>
                        ${canWrite ? `
                        <button onclick="ThamMuuApp.openEditModal('${d.id}')" title="Sửa / Tải phiên bản mới" class="text-xs bg-blue-50 hover:bg-blue-100 text-[#005BAA] px-2.5 py-1.5 rounded-lg font-bold mr-1">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button onclick="ThamMuuApp.pushToTask('${d.id}')" title="Đẩy sang danh sách Nhiệm vụ" class="text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-2.5 py-1.5 rounded-lg font-bold mr-1">
                            <i class="fa-solid fa-share-from-square"></i>
                        </button>
                        <button onclick="ThamMuuApp.handleSoftDelete('${d.id}')" title="Chuyển vào thùng rác an toàn" class="text-xs bg-rose-50 hover:bg-rose-100 text-rose-600 px-2.5 py-1.5 rounded-lg font-bold">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>` : ""}
                    `}
                </td>
            </tr>`;
        }).join("");
    },

    // =========================================================================
    // QUÉT OCR TỰ ĐỘNG ĐIỀN TRƯỜNG & ĐỀ XUẤT ĐẦU VIỆC CẦN TỔNG HỢP
    // =========================================================================
    handleFileSelected(event) {
        const file = event.target.files[0];
        const rescanBtn = document.getElementById("tm-btn-rescan");
        if (!file) {
            rescanBtn.classList.add("hidden");
            return;
        }
        rescanBtn.classList.remove("hidden");
        // Khi tạo mới -> tự động điền toàn bộ; khi đang sửa -> chỉ điền ô đang trống (trừ khi bấm Quét lại)
        this.runOCROnSelectedFile(!this.editingDocId);
    },

    async runOCROnSelectedFile(overwriteExisting = true) {
        const file = document.getElementById("tm-f-file")?.files[0];
        if (!file || typeof ThamMuuOCR === "undefined") return;

        const statusBox = document.getElementById("tm-ocr-status");
        const msgEl = document.getElementById("tm-ocr-msg");
        const pctEl = document.getElementById("tm-ocr-pct");
        const barEl = document.getElementById("tm-ocr-bar");
        const rawWrap = document.getElementById("tm-ocr-raw-wrap");
        const rawArea = document.getElementById("tm-f-ocrtext");

        statusBox.classList.remove("hidden");
        this.isScanningOCR = true;
        msgEl.className = "font-bold text-[#005BAA]";
        msgEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Đang đọc tài liệu...`;
        pctEl.textContent = "5%";
        barEl.style.width = "5%";

        try {
            const { text, method } = await ThamMuuOCR.extractText(file, (pct, label) => {
                msgEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1.5"></i>${this.esc(label)}`;
                pctEl.textContent = `${pct}%`;
                barEl.style.width = `${pct}%`;
            });

            rawArea.value = text;
            rawWrap.classList.remove("hidden");

            const category = document.getElementById("tm-f-category").value;
            const parsed = ThamMuuOCR.parseVietnameseDoc(text, file.name, category);

            const filledFields = [];
            const setField = (id, val, label) => {
                if (!val) return;
                const el = document.getElementById(id);
                if (!el) return;
                if (overwriteExisting || !el.value.trim()) {
                    el.value = val;
                    el.classList.add("ring-2", "ring-emerald-400", "bg-emerald-50/40");
                    setTimeout(() => el.classList.remove("ring-2", "ring-emerald-400", "bg-emerald-50/40"), 1800);
                    filledFields.push(label);
                }
            };

            setField("tm-f-type", parsed.doc_type, "Loại văn bản");
            setField("tm-f-code", parsed.doc_code, "Số ký hiệu");
            setField("tm-f-title", parsed.title, "Trích yếu");
            setField("tm-f-org", parsed.issuer_or_receiver, "Đơn vị");
            setField("tm-f-issuedate", parsed.issue_date, "Ngày ban hành");
            setField("tm-f-deadline", parsed.deadline, "Hạn xử lý");
            setField("tm-f-tag", parsed.folder_tag, "Túi hồ sơ");
            setField("tm-f-summary", parsed.summary, "Ghi chú");

            this.ocrTasks = parsed.suggestedTasks || [];
            this.renderSuggestedTasks();

            msgEl.className = "font-bold text-emerald-700";
            msgEl.innerHTML = `<i class="fa-solid fa-circle-check mr-1.5"></i>Quét thành công (${this.esc(method)}) — Đã tự điền ${filledFields.length} trường & gợi ý ${this.ocrTasks.length} đầu việc!`;
            pctEl.textContent = "100%";
            barEl.style.width = "100%";
            barEl.className = "h-full bg-emerald-500 transition-all duration-200";
            UI.toast(`OCR đã tự điền ${filledFields.length} trường thông tin. Đồng chí rà soát lại trước khi lưu nhé!`, "success");
        } catch (err) {
            console.error("OCR error:", err);
            msgEl.className = "font-bold text-amber-700";
            msgEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation mr-1.5"></i>${this.esc(err.message || "Không quét được tự động, đồng chí vui lòng nhập thủ công các trường bên dưới.")}`;
            barEl.className = "h-full bg-amber-400 transition-all duration-200";
            barEl.style.width = "100%";
        } finally {
            this.isScanningOCR = false;
        }
    },

    renderSuggestedTasks() {
        const box = document.getElementById("tm-ocr-tasks-box");
        const listEl = document.getElementById("tm-ocr-tasks-list");
        if (!box || !listEl) return;

        if (!this.ocrTasks || this.ocrTasks.length === 0) {
            box.classList.add("hidden");
            return;
        }

        const comms = DataService.getSubcommittees();
        box.classList.remove("hidden");
        listEl.innerHTML = this.ocrTasks.map((t, idx) => `
            <div class="bg-white rounded-xl border border-emerald-200 p-2.5 flex flex-col sm:flex-row items-start sm:items-center gap-2">
                <input type="checkbox" ${t.checked ? "checked" : ""} onchange="ThamMuuApp.ocrTasks[${idx}].checked = this.checked"
                       class="w-4 h-4 mt-1 sm:mt-0 accent-emerald-600 shrink-0 cursor-pointer">
                <input type="text" value="${this.esc(t.title)}" oninput="ThamMuuApp.ocrTasks[${idx}].title = this.value"
                       class="flex-1 w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800">
                <select onchange="ThamMuuApp.ocrTasks[${idx}].committeeId = this.value"
                        class="border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-bold text-slate-700 bg-slate-50">
                    ${comms.map(c => `<option value="${c.id}" ${t.committeeId === c.id ? "selected" : ""}>${c.shortName}</option>`).join("")}
                </select>
                <input type="date" value="${this.esc(t.deadline || "")}" onchange="ThamMuuApp.ocrTasks[${idx}].deadline = this.value"
                       title="Hạn hoàn thành đầu việc"
                       class="border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] text-slate-700">
                <button type="button" onclick="ThamMuuApp.removeSuggestedTask(${idx})" class="text-slate-400 hover:text-rose-600 px-1 text-xs">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>`).join("");
    },

    addManualSuggestedTask() {
        const dl = document.getElementById("tm-f-deadline")?.value || "";
        this.ocrTasks.push({
            checked: true,
            title: "",
            deadline: dl,
            committeeId: "tham-muu"
        });
        this.renderSuggestedTasks();
    },

    removeSuggestedTask(idx) {
        this.ocrTasks.splice(idx, 1);
        this.renderSuggestedTasks();
    },

    // =========================================================================
    // FORM TẠO / CHỈNH SỬA HỒ SƠ
    // =========================================================================
    syncFormByCategory(preserveStatus = null) {
        const cat = document.getElementById("tm-f-category").value;
        const lblOrg = document.getElementById("tm-lbl-org");
        const autoBtn = document.getElementById("tm-btn-autocode");
        const stSel = document.getElementById("tm-f-status");

        lblOrg.textContent = cat === "tham-muu" ? "Nơi nhận / Đơn vị phối hợp" : "Cơ quan ban hành / Đơn vị gửi";
        autoBtn.classList.toggle("hidden", cat !== "tham-muu");

        const list = ThamMuuService.STATUS_MAP[cat] || [];
        stSel.innerHTML = list.map(s => `<option value="${s}" ${preserveStatus === s ? "selected" : ""}>${s}</option>`).join("");
    },

    fillAutoCode() {
        const docType = document.getElementById("tm-f-type").value;
        document.getElementById("tm-f-code").value = ThamMuuService.suggestNextCode(this.docs, docType);
    },

    resetOCRUI() {
        this.ocrTasks = [];
        document.getElementById("tm-ocr-status").classList.add("hidden");
        document.getElementById("tm-ocr-raw-wrap").classList.add("hidden");
        document.getElementById("tm-ocr-tasks-box").classList.add("hidden");
        document.getElementById("tm-btn-rescan").classList.add("hidden");
        document.getElementById("tm-f-ocrtext").value = "";
        document.getElementById("tm-ocr-bar").className = "h-full bg-[#005BAA] transition-all duration-200";
    },

    openDocModal(defaultCategory = "tham-muu") {
        this.editingDocId = null;
        document.getElementById("tm-doc-form").reset();
        this.resetOCRUI();
        document.getElementById("tm-f-id").value = "";
        document.getElementById("tm-f-category").value = defaultCategory;
        document.getElementById("tm-f-issuedate").value = formatISO(new Date());
        document.getElementById("tm-modal-title").innerHTML = defaultCategory === "tham-muu"
            ? `<i class="fa-solid fa-file-pen text-amber-300"></i> Tạo hồ sơ Tham mưu (Văn bản đi)`
            : `<i class="fa-solid fa-inbox text-amber-300"></i> Tiếp nhận văn bản Tổng hợp (Đầu vào)`;
        document.getElementById("tm-modal-header").className = `${defaultCategory === "tham-muu" ? "bg-[#005BAA]" : "bg-emerald-700"} px-5 py-3.5 text-white flex items-center justify-between`;
        document.getElementById("tm-file-box-title").innerHTML = `<i class="fa-solid fa-wand-magic-sparkles"></i><span>Tải tệp văn bản lên để OCR tự điền thông tin (hoặc bỏ qua để nhập thủ công)</span>`;
        this.syncFormByCategory();
        document.getElementById("tm-modal-doc").classList.remove("hidden");
    },

    openEditModal(docId) {
        const d = this.docs.find(x => x.id === docId);
        if (!d) return;
        this.editingDocId = docId;
        document.getElementById("tm-doc-form").reset();
        this.resetOCRUI();
        document.getElementById("tm-f-id").value = d.id;
        document.getElementById("tm-f-category").value = d.category;
        document.getElementById("tm-f-type").value = d.doc_type;
        document.getElementById("tm-f-code").value = d.doc_code || "";
        document.getElementById("tm-f-title").value = d.title || "";
        document.getElementById("tm-f-org").value = d.issuer_or_receiver || "";
        document.getElementById("tm-f-tag").value = d.folder_tag || "";
        document.getElementById("tm-f-issuedate").value = d.issue_date || "";
        document.getElementById("tm-f-deadline").value = d.deadline || "";
        document.getElementById("tm-f-summary").value = d.summary || "";
        if (d.ocr_text) {
            document.getElementById("tm-f-ocrtext").value = d.ocr_text;
            document.getElementById("tm-ocr-raw-wrap").classList.remove("hidden");
        }
        this.syncFormByCategory(d.status);

        document.getElementById("tm-modal-title").innerHTML = `<i class="fa-solid fa-pen-to-square text-amber-300"></i> Chỉnh sửa hồ sơ & Cập nhật phiên bản`;
        document.getElementById("tm-modal-header").className = "bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between";
        document.getElementById("tm-file-box-title").innerHTML = `<i class="fa-solid fa-code-branch"></i><span>Tải lên phiên bản mới v${(d.current_version || 0) + 1} (tự động OCR bổ sung, bản cũ vẫn giữ nguyên)</span>`;
        document.getElementById("tm-modal-doc").classList.remove("hidden");
    },

    closeDocModal() {
        document.getElementById("tm-modal-doc").classList.add("hidden");
        this.editingDocId = null;
    },

    async handleSaveDoc(e) {
        e.preventDefault();
        if (this.isScanningOCR) {
            UI.toast("Hệ thống đang quét OCR, đồng chí chờ vài giây cho quét xong nhé!", "warning");
            return;
        }

        const btn = document.getElementById("tm-btn-submit");
        const payload = {
            category: document.getElementById("tm-f-category").value,
            doc_type: document.getElementById("tm-f-type").value,
            doc_code: document.getElementById("tm-f-code").value.trim(),
            title: document.getElementById("tm-f-title").value.trim(),
            issuer_or_receiver: document.getElementById("tm-f-org").value.trim(),
            folder_tag: document.getElementById("tm-f-tag").value.trim(),
            issue_date: document.getElementById("tm-f-issuedate").value || null,
            deadline: document.getElementById("tm-f-deadline").value || null,
            status: document.getElementById("tm-f-status").value,
            summary: document.getElementById("tm-f-summary").value.trim(),
            ocr_text: document.getElementById("tm-f-ocrtext").value.trim()
        };
        const file = document.getElementById("tm-f-file").files[0] || null;
        const verNote = document.getElementById("tm-f-vernote").value.trim();

        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu & tải tệp...`;

        try {
            let savedDoc = null;
            if (this.editingDocId) {
                const existing = this.docs.find(x => x.id === this.editingDocId);
                await ThamMuuService.updateDocument(existing, payload, file, verNote, ModuleApp.currentUser);
                savedDoc = existing;
            } else {
                savedDoc = await ThamMuuService.createDocument(payload, file, ModuleApp.currentUser, verNote || "Bản tải lên đầu tiên");
            }

            // Tự động tạo các Nhiệm vụ tổng hợp từ những dòng OCR đã được tick chọn + đính kèm tệp gốc + bắn thông báo
            const selectedTasks = (this.ocrTasks || []).filter(t => t.checked && t.title && t.title.trim());
            const commSummary = {};
            if (selectedTasks.length > 0) {
                const tasks = DataService.getTasks();
                const docUrl = savedDoc?.file_url || "";
                const docName = savedDoc?.file_name || "";

                selectedTasks.forEach((st, i) => {
                    const dl = st.deadline || payload.deadline || getTodayOffset(5);
                    const targetComm = st.committeeId || "tham-muu";
                    commSummary[targetComm] = (commSummary[targetComm] || 0) + 1;

                    tasks.unshift({
                        id: Date.now() + i,
                        title: `${payload.doc_code ? `[${payload.doc_code}] ` : ""}${st.title.trim()}`,
                        description: `Trích xuất tự động từ văn bản: "${payload.title}".`,
                        committeeId: targetComm,
                        deadline: dl,
                        status: "Đang thực hiện",
                        priority: DataService.getDaysRemaining(dl) <= 2 ? "Khẩn" : "Thường",
                        progress: 10,
                        assignedBy: `${ModuleApp.currentUser.fullName} (Tham mưu - Tổng hợp)`,
                        evidenceNote: docName ? `Văn bản gốc đính kèm: ${docName}` : "",
                        evidenceLink: docUrl,
                        directives: [],
                        urgedCount: 0
                    });
                });

                DataService.saveTasks(tasks);

                // Bắn 1 thông báo tổng hợp cho mỗi Bộ phận nhận việc
                Object.entries(commSummary).forEach(([cid, count]) => {
                    if (cid !== "tham-muu") {
                        DataService.addNotification(
                            cid,
                            "info",
                            "Nhiệm vụ mới từ Văn bản Tham mưu",
                            `Bộ phận Tham mưu đã chuyển ${count} đầu việc từ văn bản "${payload.title}".${docUrl ? " (Có đính kèm tệp gốc)" : ""}`,
                            ModuleApp.currentUser.fullName
                        );
                    }
                });

                DataService.addLog(ModuleApp.currentUser.fullName, `OCR tạo ${selectedTasks.length} đầu việc liên thông`, payload.title);
            }

            this.closeDocModal();
            await this.reload();

            if (selectedTasks.length > 0) {
                const detail = Object.entries(commSummary).map(([cid, cnt]) => {
                    const c = DataService.getSubcommitteeById(cid);
                    return `${c ? c.shortName : cid}: ${cnt}`;
                }).join(", ");
                UI.toast(`Đã lưu hồ sơ & giao ${selectedTasks.length} đầu việc (${detail})!`, "success");
            } else {
                UI.toast(file ? "Đã lưu hồ sơ & tệp lên kho lưu trữ thành công!" : "Đã lưu hồ sơ nhập thủ công thành công!", "success");
            }
            
        } catch (err) {
            console.error(err);
            UI.toast(err.message || "Có lỗi khi lưu hồ sơ!", "error");
        } finally {
            btn.disabled = false;
            btn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Lưu hồ sơ`;
        }
    },

    // =========================================================================
    // TRÌNH XEM TÀI LIỆU TRỰC TIẾP & QUẢN LÝ PHIÊN BẢN
    // =========================================================================
    openViewer(docId, versionNo = null) {
        const d = this.docs.find(x => x.id === docId);
        if (!d) return;
        this.viewerDocId = docId;
        this.imgZoom = 1;
        this.imgRotate = 0;

        const targetVer = versionNo
            ? (d.versions || []).find(v => v.version_no === versionNo)
            : (d.versions && d.versions.length > 0 ? d.versions[0] : null);
        this.viewerVersionNo = targetVer ? targetVer.version_no : null;

        document.getElementById("tm-v-badges").innerHTML = `
            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-600 text-white">${d.category === "tham-muu" ? "Tham mưu (Đi)" : "Tổng hợp (Đến)"}</span>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-white/15 text-amber-300">${this.esc(d.doc_type)}</span>
            ${d.doc_code ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-600 text-white">${this.esc(d.doc_code)}</span>` : ""}
            ${targetVer ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">Đang xem bản v${targetVer.version_no}</span>` : ""}`;
        document.getElementById("tm-v-title").textContent = d.title;

        const dlBtn = document.getElementById("tm-v-download");
        if (targetVer) {
            dlBtn.href = targetVer.file_url;
            dlBtn.setAttribute("download", targetVer.file_name);
            dlBtn.classList.remove("hidden");
        } else {
            dlBtn.classList.add("hidden");
        }

        this.renderViewerStage(targetVer);
        this.renderViewerMeta(d, targetVer);
        document.getElementById("tm-modal-viewer").classList.remove("hidden");
    },

    closeViewer() {
        document.getElementById("tm-modal-viewer").classList.add("hidden");
        this.viewerDocId = null;
    },

    async renderViewerStage(ver) {
        const stage = document.getElementById("tm-v-stage");
        if (!ver) {
            stage.innerHTML = `
                <div class="flex-1 flex flex-col items-center justify-center p-8 text-center">
                    <div class="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-2xl mb-3">
                        <i class="fa-solid fa-file-circle-question"></i>
                    </div>
                    <h4 class="font-extrabold text-slate-800 text-base">Hồ sơ chưa có tệp đính kèm</h4>
                    <p class="text-xs text-slate-500 mt-1 max-w-sm">Hồ sơ này đang ở chế độ nhập thủ công. Đồng chí có thể tải bản dự thảo hoặc bản scan đóng dấu lên ngay bên cột phải.</p>
                </div>`;
            return;
        }

        const nameLower = (ver.file_name || "").toLowerCase();
        const mime = (ver.file_type || "").toLowerCase();

        if (mime.includes("pdf") || nameLower.endsWith(".pdf")) {
            stage.innerHTML = `
                <div class="bg-slate-200/80 px-3 py-1.5 text-[11px] flex items-center justify-between border-b border-slate-300">
                    <span class="font-bold text-slate-700 truncate"><i class="fa-solid fa-file-pdf text-rose-600 mr-1"></i>${this.esc(ver.file_name)}</span>
                    <a href="${ver.file_url}" target="_blank" class="text-[#005BAA] font-bold hover:underline shrink-0 ml-2">Mở tab mới ↗</a>
                </div>
                <iframe src="${ver.file_url}" class="w-full flex-1 bg-white"></iframe>`;
            return;
        }

        if (mime.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/.test(nameLower)) {
            stage.innerHTML = `
                <div class="bg-slate-200/80 px-3 py-1.5 flex items-center justify-between gap-2 border-b border-slate-300">
                    <span class="text-[11px] font-bold text-slate-700 truncate"><i class="fa-regular fa-image text-blue-600 mr-1"></i>${this.esc(ver.file_name)}</span>
                    <div class="flex items-center gap-1 shrink-0">
                        <button onclick="ThamMuuApp.adjustImg(0.2, 0)" class="px-2 py-1 bg-white rounded text-xs font-bold hover:bg-blue-50" title="Phóng to"><i class="fa-solid fa-magnifying-glass-plus"></i></button>
                        <button onclick="ThamMuuApp.adjustImg(-0.2, 0)" class="px-2 py-1 bg-white rounded text-xs font-bold hover:bg-blue-50" title="Thu nhỏ"><i class="fa-solid fa-magnifying-glass-minus"></i></button>
                        <button onclick="ThamMuuApp.adjustImg(0, 90)" class="px-2 py-1 bg-white rounded text-xs font-bold hover:bg-blue-50" title="Xoay 90°"><i class="fa-solid fa-rotate-right"></i></button>
                        <button onclick="ThamMuuApp.resetImg()" class="px-2 py-1 bg-white rounded text-[11px] font-bold hover:bg-blue-50">100%</button>
                    </div>
                </div>
                <div class="flex-1 overflow-auto flex items-center justify-center p-4 bg-slate-800/90">
                    <img id="tm-v-img" src="${ver.file_url}" alt="${this.esc(ver.file_name)}" class="max-w-full max-h-full object-contain transition-transform duration-150 shadow-xl bg-white">
                </div>`;
            return;
        }

        if (nameLower.endsWith(".docx") && typeof mammoth !== "undefined") {
            stage.innerHTML = `<div class="flex-1 flex items-center justify-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Đang chuyển đổi tài liệu Word để xem trực tiếp...</div>`;
            try {
                const buf = await (await fetch(ver.file_url)).arrayBuffer();
                const result = await mammoth.convertToHtml({ arrayBuffer: buf });
                stage.innerHTML = `
                    <div class="bg-slate-200/80 px-3 py-1.5 text-[11px] flex items-center justify-between border-b border-slate-300">
                        <span class="font-bold text-slate-700 truncate"><i class="fa-solid fa-file-word text-blue-700 mr-1"></i>${this.esc(ver.file_name)} (Xem trước Word)</span>
                        <a href="${ver.file_url}" download class="text-[#005BAA] font-bold hover:underline shrink-0 ml-2">Tải bản gốc</a>
                    </div>
                    <div class="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-200/60">
                        <div class="bg-white max-w-3xl mx-auto p-6 sm:p-10 shadow-md rounded-lg prose prose-sm text-slate-800 leading-relaxed space-y-2">
                            ${result.value || "<p class='text-slate-400 italic'>Tệp Word không có nội dung văn bản.</p>"}
                        </div>
                    </div>`;
            } catch (err) {
                stage.innerHTML = this.buildFallbackPreviewHTML(ver, "Không đọc trực tiếp được cấu trúc tệp Word này.");
            }
            return;
        }

        stage.innerHTML = this.buildFallbackPreviewHTML(ver, "Định dạng tệp này cần tải về máy để xem đầy đủ bố cục gốc.");
    },

    buildFallbackPreviewHTML(ver, note) {
        return `
            <div class="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <div class="w-16 h-16 rounded-2xl bg-blue-100 text-[#005BAA] flex items-center justify-center text-2xl mb-3">
                    <i class="fa-solid fa-file-lines"></i>
                </div>
                <div class="font-extrabold text-slate-800 text-sm">${this.esc(ver.file_name)}</div>
                <p class="text-xs text-slate-500 mt-1 max-w-sm">${this.esc(note)}</p>
                <a href="${ver.file_url}" target="_blank" download class="mt-4 bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-sm">
                    <i class="fa-solid fa-download mr-1.5"></i>Tải xuống (${this.formatBytes(ver.file_size)})
                </a>
            </div>`;
    },

    adjustImg(deltaZoom, deltaRot) {
        this.imgZoom = Math.max(0.4, Math.min(3, this.imgZoom + deltaZoom));
        this.imgRotate = (this.imgRotate + deltaRot) % 360;
        const img = document.getElementById("tm-v-img");
        if (img) img.style.transform = `scale(${this.imgZoom}) rotate(${this.imgRotate}deg)`;
    },

    resetImg() {
        this.imgZoom = 1;
        this.imgRotate = 0;
        const img = document.getElementById("tm-v-img");
        if (img) img.style.transform = "scale(1) rotate(0deg)";
    },

    renderViewerMeta(d, activeVer) {
        const box = document.getElementById("tm-v-meta");
        const versions = d.versions || [];

        box.innerHTML = `
            <div class="space-y-2 text-xs">
                <div class="font-extrabold text-slate-800 uppercase tracking-wider text-[11px] flex items-center justify-between">
                    <span><i class="fa-solid fa-circle-info text-[#005BAA] mr-1"></i>Phiếu thông tin hồ sơ</span>
                    ${this.getStatusBadge(d.status)}
                </div>
                <div class="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-1.5">
                    <div><span class="text-slate-400">Số hiệu:</span> <strong class="text-slate-800">${this.esc(d.doc_code || "Chưa cấp số")}</strong></div>
                    <div><span class="text-slate-400">${d.category === "tham-muu" ? "Nơi nhận:" : "Cơ quan gửi:"}</span> <strong class="text-slate-800">${this.esc(d.issuer_or_receiver || "—")}</strong></div>
                    <div><span class="text-slate-400">Ngày ban hành:</span> <strong>${d.issue_date ? UI.formatDateVN(d.issue_date) : "—"}</strong></div>
                    <div><span class="text-slate-400">Hạn xử lý:</span> <strong class="text-rose-700">${d.deadline ? UI.formatDateVN(d.deadline) : "Không giới hạn"}</strong></div>
                    <div><span class="text-slate-400">Túi hồ sơ:</span> <strong>${this.esc(d.folder_tag || "Chưa gắn thẻ")}</strong></div>
                    <div><span class="text-slate-400">Tạo bởi:</span> ${this.esc(d.created_by)} (${this.formatDateTimeVN(d.created_at)})</div>
                    ${d.summary ? `<div class="pt-1.5 border-t border-slate-200 text-slate-700">${this.esc(d.summary)}</div>` : ""}
                </div>
            </div>

            ${d.ocr_text ? `
            <details class="text-xs bg-violet-50/60 border border-violet-200 rounded-xl p-2.5">
                <summary class="cursor-pointer font-extrabold text-violet-800 select-none">
                    <i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Nội dung chữ OCR đã trích xuất
                </summary>
                <pre class="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap text-[11px] text-slate-700 bg-white p-2 rounded-lg border border-violet-100 font-sans">${this.esc(d.ocr_text)}</pre>
            </details>` : ""}

            ${this.canWrite() && !d.deleted_at ? `
            <div class="flex flex-wrap gap-2">
                <button onclick="ThamMuuApp.pushToTask('${d.id}')" class="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2 px-3 rounded-xl transition">
                    <i class="fa-solid fa-share-from-square mr-1"></i>Đẩy thành Nhiệm vụ
                </button>
                <button onclick="ThamMuuApp.closeViewer(); ThamMuuApp.openEditModal('${d.id}')" class="bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-bold py-2 px-3 rounded-xl transition">
                    <i class="fa-solid fa-pen mr-1"></i>Sửa phiếu
                </button>
            </div>

            <form onsubmit="ThamMuuApp.handleQuickUploadVersion(event, '${d.id}')" class="p-3 rounded-xl bg-blue-50/60 border border-blue-200 space-y-2">
                <div class="text-[11px] font-extrabold text-[#005BAA] uppercase">
                    <i class="fa-solid fa-cloud-arrow-up mr-1"></i>Bổ sung phiên bản mới (v${(d.current_version || 0) + 1})
                </div>
                <input id="tm-qv-file" type="file" required accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.xls,.xlsx" class="block w-full text-[11px] text-slate-600">
                <input id="tm-qv-note" type="text" placeholder="VD: Bản scan đã ký đóng dấu..." class="w-full border border-slate-200 bg-white rounded-lg px-2.5 py-1.5 text-xs">
                <button id="tm-qv-btn" type="submit" class="w-full bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-bold py-1.5 rounded-lg">
                    Lưu phiên bản mới
                </button>
            </form>` : ""}

            <div class="space-y-2">
                <div class="font-extrabold text-slate-800 uppercase tracking-wider text-[11px]">
                    <i class="fa-solid fa-clock-rotate-left text-amber-600 mr-1"></i>Lịch sử phiên bản lưu trữ (${versions.length})
                </div>
                ${versions.length === 0
                    ? `<div class="text-xs italic text-slate-400">Chưa có tệp nào được tải lên.</div>`
                    : versions.map(v => {
                        const isCur = activeVer && activeVer.version_no === v.version_no;
                        return `
                        <div class="p-2.5 rounded-xl border ${isCur ? 'border-[#005BAA] bg-blue-50/50' : 'border-slate-200 hover:bg-slate-50'} transition">
                            <div class="flex items-center justify-between gap-2">
                                <button onclick="ThamMuuApp.openViewer('${d.id}', ${v.version_no})" class="text-left text-xs font-extrabold ${isCur ? 'text-[#005BAA]' : 'text-slate-700 hover:text-[#005BAA]'}">
                                    Phiên bản v${v.version_no} ${v.version_no === d.current_version ? "(Mới nhất)" : ""}
                                </button>
                                <a href="${v.file_url}" target="_blank" download class="text-[11px] text-emerald-700 hover:underline font-bold">Tải về</a>
                            </div>
                            <div class="text-[11px] text-slate-600 truncate mt-0.5">${this.esc(v.file_name)} (${this.formatBytes(v.file_size)})</div>
                            ${v.note ? `<div class="text-[11px] text-slate-500 italic mt-0.5">${this.esc(v.note)}</div>` : ""}
                            <div class="text-[10px] text-slate-400 mt-1">${this.esc(v.uploaded_by)} • ${this.formatDateTimeVN(v.created_at)}</div>
                        </div>`;
                    }).join("")}
            </div>`;
    },

    async handleQuickUploadVersion(e, docId) {
        e.preventDefault();
        const doc = this.docs.find(x => x.id === docId);
        const file = document.getElementById("tm-qv-file").files[0];
        const note = document.getElementById("tm-qv-note").value.trim();
        const btn = document.getElementById("tm-qv-btn");
        if (!doc || !file) return;

        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang tải lên...`;
        try {
            await ThamMuuService.addNewVersionOnly(doc, file, note, ModuleApp.currentUser);
            UI.toast(`Đã lưu thành công phiên bản v${(doc.current_version || 0) + 1}!`, "success");
            await this.reload();
            this.openViewer(docId);
        } catch (err) {
            UI.toast(err.message || "Tải phiên bản mới thất bại!", "error");
        }
    },

    // =========================================================================
    // LIÊN THÔNG NHIỆM VỤ & BẢO VỆ XÓA MỀM / KHÔI PHỤC
    // =========================================================================
    pushToTask(docId) {
        const d = this.docs.find(x => x.id === docId);
        if (!d) return;
        const ok = confirm(`Đẩy hồ sơ "${d.title}" thành một Nhiệm vụ trên bảng theo dõi của Bộ phận Tham mưu, tổng hợp?`);
        if (!ok) return;

        const tasks = DataService.getTasks();
        tasks.unshift({
            id: Date.now(),
            title: `${d.doc_code ? `[${d.doc_code}] ` : ""}${d.title}`,
            description: d.summary || `Tạo tự động từ hồ sơ ${d.category === "tham-muu" ? "Tham mưu" : "Tổng hợp"} (${d.doc_type}).`,
            committeeId: "tham-muu",
            deadline: d.deadline || getTodayOffset(5),
            status: "Đang thực hiện",
            priority: d.deadline && DataService.getDaysRemaining(d.deadline) <= 2 ? "Khẩn" : "Thường",
            progress: 10,
            assignedBy: `${ModuleApp.currentUser.fullName} (Từ Kho văn bản)`,
            evidenceNote: d.has_file ? `Tệp gốc v${d.current_version}: ${d.file_name}` : "",
            evidenceLink: d.file_url || "",
            directives: [],
            urgedCount: 0
        });
        DataService.saveTasks(tasks);
        DataService.addLog(ModuleApp.currentUser.fullName, "Chuyển văn bản thành nhiệm vụ", d.title);
        UI.toast("Đã tạo nhiệm vụ thành công trong tab Tổng quan nhiệm vụ!", "success");
    },

    async handleSoftDelete(docId) {
        const d = this.docs.find(x => x.id === docId);
        if (!d) return;
        if (!confirm(`Chuyển hồ sơ "${d.title}" vào Thùng rác an toàn?\n(Tệp gốc không bị mất và có thể khôi phục lại bất kỳ lúc nào)`)) return;
        try {
            await ThamMuuService.softDelete(d, ModuleApp.currentUser);
            UI.toast("Đã chuyển hồ sơ vào Thùng rác an toàn.", "info");
            await this.reload();
        } catch (err) {
            UI.toast(err.message, "error");
        }
    },

    async handleRestore(docId) {
        if (!this.isManager()) {
            UI.toast("Chỉ Phụ trách chính hoặc Admin mới được khôi phục tài liệu.", "warning");
            return;
        }
        const d = this.docs.find(x => x.id === docId);
        if (!d) return;
        try {
            await ThamMuuService.restoreDocument(d, ModuleApp.currentUser);
            UI.toast("Đã khôi phục hồ sơ về kho lưu trữ!", "success");
            await this.reload();
        } catch (err) {
            UI.toast(err.message, "error");
        }
    },

    async handleHardDelete(docId) {
        if (!this.isManager()) {
            UI.toast("Chỉ Phụ trách chính hoặc Admin mới có quyền xóa vĩnh viễn.", "error");
            return;
        }
        const d = this.docs.find(x => x.id === docId);
        if (!d) return;
        if (!confirm(`CẢNH BÁO: Xóa VĨNH VIỄN hồ sơ "${d.title}" cùng toàn bộ ${d.versions.length} phiên bản tệp đính kèm? Thao tác này không thể hoàn tác!`)) return;
        try {
            await ThamMuuService.hardDelete(d, ModuleApp.currentUser);
            UI.toast("Đã xóa vĩnh viễn hồ sơ khỏi hệ thống.", "warning");
            await this.reload();
        } catch (err) {
            UI.toast(err.message, "error");
        }
    },

    exportCurrentExcel() {
        const list = this.getFilteredDocs();
        if (list.length === 0) {
            UI.toast("Không có dữ liệu nào để xuất sổ.", "warning");
            return;
        }
        ThamMuuService.exportCSV(list, `SoVanBan_${this.subTab}`);
        UI.toast(`Đã xuất ${list.length} hồ sơ ra tệp CSV (mở trực tiếp bằng Excel).`, "success");
    }
};

// Tự động móc nối vào tab Chuyên môn của riêng modules/tham-muu.html mà không sửa module-app.js
if (typeof ModuleApp !== "undefined") {
    const _origRenderSpecialty = ModuleApp.renderSpecialtyPlaceholder.bind(ModuleApp);
    ModuleApp.renderSpecialtyPlaceholder = function () {
        if (this.committeeId === "tham-muu") {
            ThamMuuApp.mount();
        } else {
            _origRenderSpecialty();
        }
    };
}