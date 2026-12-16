/* ==========================================================================
   MỞ RỘNG TỔ CHỨC CÁN BỘ: CẤP SỐ THEO MỐC SỔ GIẤY & NHẬP DANH SÁCH TỪ FILE
   File: assets/js/to-chuc-import.js
   ========================================================================== */

const ToChucImport = {
    previewRows: [],
    _installed: false,

    esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    // Chuẩn hóa chuỗi ngày (dd/mm/yyyy, dd-mm-yyyy, yyyy-mm-dd, Excel serial) -> yyyy-mm-dd
    normalizeDate(raw, fallbackYear) {
        if (raw === null || raw === undefined || raw === "") return `${fallbackYear || new Date().getFullYear()}-01-01`;
        if (typeof raw === "number" && raw > 20000 && raw < 80000) {
            const utcDays = Math.floor(raw - 25569);
            const d = new Date(utcDays * 86400 * 1000);
            if (!isNaN(d.getTime())) return formatISO(d);
        }
        const s = String(raw).trim();
        let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
        if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;

        m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
        if (m) {
            const yyyy = m[3].length === 2 ? `20${m[3]}` : m[3];
            return `${yyyy}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
        }
        return `${fallbackYear || new Date().getFullYear()}-01-01`;
    },

    // Chuẩn hóa số ký hiệu (VD: "45" -> "45-NQ/ĐTN", "45-NQ/ĐTN" -> giữ nguyên)
    normalizeSymbol(rawSym, defaultSuffixType = "NQ") {
        const cfg = ToChucService.DOC_SUFFIX_MAP[defaultSuffixType] || ToChucService.DOC_SUFFIX_MAP.NQ;
        const s = String(rawSym || "").trim();
        if (!s) return { seq_no: 0, doc_symbol: "", doc_group: cfg.group };

        const numMatch = s.match(/(\d+)/);
        const seq_no = numMatch ? parseInt(numMatch[1], 10) : 0;
        const padded = seq_no > 0 ? String(seq_no).padStart(2, "0") : "";

        // Nếu đã có ký hiệu chuẩn (-NQ/ĐTN, -NX/ĐTN, -QĐ/ĐTN) thì giữ nguyên
        if (/-(NQ|NX|QĐ|QD)\/ĐTN/i.test(s)) {
            const upper = s.replace(/-qd\/đtn/i, "-QĐ/ĐTN").replace(/-nq\/đtn/i, "-NQ/ĐTN").replace(/-nx\/đtn/i, "-NX/ĐTN");
            const group = /-QĐ\/ĐTN/i.test(upper) ? "kien-toan" : "phat-trien-dang";
            return { seq_no, doc_symbol: upper, doc_group: group };
        }
        // Nếu chỉ nhập số thứ tự (VD: "45" hoặc "045") -> tự ghép hậu tố mặc định
        if (seq_no > 0 && /^\d+$/.test(s)) {
            return { seq_no, doc_symbol: `${padded}${cfg.suffix}`, doc_group: cfg.group };
        }
        return { seq_no, doc_symbol: s, doc_group: cfg.group };
    },

    // Biến mảng các dòng (mỗi dòng là mảng cột) thành danh sách bản ghi Sổ vào số
    rowsMatrixToRecords(matrix, defaultSuffixType, defaultYear) {
        const out = [];
        const headerRegex = /^(stt|số|số\s*hiệu|số\s*ký\s*hiệu|số\s*văn\s*bản|ngày|trích\s*yếu|nội\s*dung|họ\s*và\s*tên)/i;

        matrix.forEach(cols => {
            const clean = cols.map(c => String(c ?? "").replace(/\s+/g, " ").trim());
            const nonEmpty = clean.filter(Boolean);
            if (nonEmpty.length === 0) return;

            // Bỏ qua dòng tiêu đề bảng
            if (headerRegex.test(clean[0]) || (clean[1] && headerRegex.test(clean[1]) && /^(stt|tt|#)?$/i.test(clean[0]))) {
                return;
            }

            // Tự nhận diện cột: nếu cột 0 là STT (1,2,3...) và cột 1 là số ký hiệu (VD: 45-NQ/ĐTN hoặc số văn bản)
            let startIdx = 0;
            if (clean.length >= 3 && /^\d{1,4}$/.test(clean[0]) && /(NQ|NX|QĐ|QD|\/ĐTN)/i.test(clean[1])) {
                startIdx = 1;
            }

            const rawSym = clean[startIdx] || "";
            const col1 = clean[startIdx + 1] || "";
            const col2 = clean[startIdx + 2] || "";
            const col3 = clean[startIdx + 3] || "";
            const col4 = clean[startIdx + 4] || "";

            // Kiểm tra xem col1 có phải ngày không (nếu không phải ngày thì col1 là Trích yếu/Họ tên)
            const isCol1Date = /^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}$/.test(col1) || /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(col1);
            let issue_date, title, related_unit, signer;

            if (isCol1Date) {
                issue_date = this.normalizeDate(col1, defaultYear);
                title = col2;
                related_unit = col3;
                signer = col4;
            } else {
                // Nếu chỉ có 2-3 cột (VD: Số | Họ tên / Trích yếu | Đơn vị)
                title = col1;
                related_unit = col2;
                const isCol3Date = /^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}$/.test(col3) || /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(col3);
                issue_date = isCol3Date ? this.normalizeDate(col3, defaultYear) : `${defaultYear}-01-01`;
                signer = isCol3Date ? col4 : col3;
            }

            const sym = this.normalizeSymbol(rawSym, defaultSuffixType);
            if (!sym.doc_symbol && !title) return;

            out.push({
                year_num: parseInt(issue_date.slice(0, 4), 10) || defaultYear,
                seq_no: sym.seq_no,
                doc_symbol: sym.doc_symbol,
                doc_group: sym.doc_group,
                issue_date,
                title: title || `Văn bản số ${sym.doc_symbol}`,
                related_unit: related_unit || "",
                signer: signer || ""
            });
        });
        return out;
    },

    // Đọc danh sách từ các định dạng tệp phổ biến (.xlsx, .xls, .csv, .docx, .pdf, .txt)
    async parseFile(file, defaultSuffixType, defaultYear) {
        const name = (file.name || "").toLowerCase();

        // 1. Excel & CSV (SheetJS)
        if (name.endsWith(".xlsx") || name.endsWith(".xls") || name.endsWith(".csv")) {
            if (typeof XLSX === "undefined") {
                throw new Error("Thiếu thư viện đọc Excel (SheetJS). Hãy kiểm tra thẻ script xlsx trong modules/to-chuc.html.");
            }
            const buf = await file.arrayBuffer();
            const wb = XLSX.read(buf, { type: "array" });
            const firstSheet = wb.Sheets[wb.SheetNames[0]];
            const matrix = XLSX.utils.sheet_to_json(firstSheet, { header: 1, raw: false, defval: "" });
            return this.rowsMatrixToRecords(matrix, defaultSuffixType, defaultYear);
        }

        // 2. Word (.docx) — ưu tiên đọc bảng <table>, nếu không có bảng thì đọc từng dòng đoạn văn
        if (name.endsWith(".docx")) {
            if (typeof mammoth === "undefined") {
                throw new Error("Thiếu thư viện đọc Word (Mammoth). Hãy kiểm tra thẻ script mammoth trong modules/to-chuc.html.");
            }
            const buf = await file.arrayBuffer();
            const res = await mammoth.convertToHtml({ arrayBuffer: buf });
            const doc = new DOMParser().parseFromString(res.value, "text/html");
            const tables = doc.querySelectorAll("table");
            if (tables.length > 0) {
                const matrix = [];
                tables.forEach(tb => {
                    tb.querySelectorAll("tr").forEach(tr => {
                        const cells = [...tr.querySelectorAll("td, th")].map(td => td.textContent.trim());
                        if (cells.some(Boolean)) matrix.push(cells);
                    });
                });
                return this.rowsMatrixToRecords(matrix, defaultSuffixType, defaultYear);
            }
            const lines = [...doc.querySelectorAll("p, li")].map(el => el.textContent.trim()).filter(Boolean);
            return this.parsePlainLines(lines, defaultSuffixType, defaultYear);
        }

        // 3. PDF (.pdf)
        if (name.endsWith(".pdf")) {
            if (typeof pdfjsLib === "undefined") {
                throw new Error("Thiếu thư viện đọc PDF (PDF.js). Hãy dùng tệp Excel/Word/CSV hoặc dán danh sách trực tiếp.");
            }
            const buf = await file.arrayBuffer();
            const loadOpts = { data: buf };
            if (location.protocol === "file:") loadOpts.disableWorker = true;
            const pdf = await pdfjsLib.getDocument(loadOpts).promise;
            const lines = [];
            for (let p = 1; p <= pdf.numPages; p++) {
                const page = await pdf.getPage(p);
                const content = await page.getTextContent();
                let curY = null;
                let curLine = [];
                content.items.forEach(it => {
                    const y = Math.round(it.transform[5]);
                    if (curY !== null && Math.abs(y - curY) > 4) {
                        lines.push(curLine.join(" ").trim());
                        curLine = [];
                    }
                    curY = y;
                    if (it.str.trim()) curLine.push(it.str.trim());
                });
                if (curLine.length) lines.push(curLine.join(" ").trim());
            }
            return this.parsePlainLines(lines, defaultSuffixType, defaultYear);
        }

        // 4. Văn bản thuần (.txt hoặc file text bất kỳ)
        const text = await file.text();
        return this.parsePlainLines(text.split(/\r?\n/), defaultSuffixType, defaultYear);
    },

    parsePlainLines(lines, defaultSuffixType, defaultYear) {
        const matrix = [];
        lines.forEach(line => {
            const s = String(line || "").trim();
            if (!s) return;
            // Tách theo Tab, dấu |, dấu ; hoặc dấu - cách đều
            if (s.includes("\t")) {
                matrix.push(s.split("\t"));
            } else if (s.includes("|")) {
                matrix.push(s.split("|"));
            } else if (s.includes(";")) {
                matrix.push(s.split(";"));
            } else {
                // Thử tách mẫu: "45-NQ/ĐTN 12/05/2026 Nguyễn Văn A..."
                const m = s.match(/^(\d+(?:-[A-ZĐa-zđ]+\/[A-ZĐa-zđ]+)?)\s+(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})?\s*(.*)$/);
                if (m) {
                    matrix.push(m[2] ? [m[1], m[2], m[3]] : [m[1], m[3]]);
                }
            }
        });
        return this.rowsMatrixToRecords(matrix, defaultSuffixType, defaultYear);
    },

    // =========================================================================
    // GIAO DIỆN MODAL NHẬP DANH SÁCH TỪ FILE SỔ GIẤY
    // =========================================================================
    ensureImportModal() {
        if (document.getElementById("tc-modal-import")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <div id="tc-modal-import" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#005BAA] to-[#0F766E] px-5 py-3.5 text-white flex items-center justify-between shrink-0">
                    <div>
                        <h3 class="font-extrabold text-sm uppercase tracking-wide"><i class="fa-solid fa-file-import text-amber-300 mr-1.5"></i>Đọc & Lưu trữ danh sách từ Sổ giấy</h3>
                        <p class="text-[11px] text-blue-100 mt-0.5">Hỗ trợ đọc tệp Excel (.xlsx, .xls, .csv), Word (.docx), PDF, TXT hoặc dán trực tiếp để chuẩn hóa mốc cấp số</p>
                    </div>
                    <button type="button" onclick="ToChucImport.closeModal()" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>

                <div class="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
                    <!-- Cấu hình & Chọn file -->
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                        <div class="sm:col-span-4">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Loại ký hiệu mặc định</label>
                            <select id="tc-imp-suffix" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold bg-white">
                                <option value="NQ">Nghị quyết Đảng (-NQ/ĐTN)</option>
                                <option value="NX">Nhận xét chuyển chính thức (-NX/ĐTN)</option>
                                <option value="QD">Quyết định (-QĐ/ĐTN)</option>
                            </select>
                        </div>
                        <div class="sm:col-span-2">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Năm sổ giấy</label>
                            <input id="tc-imp-year" type="number" value="${new Date().getFullYear()}" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold bg-white">
                        </div>
                        <div class="sm:col-span-6">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Chọn tệp danh sách bất kỳ *</label>
                            <div class="flex items-center gap-2">
                                <input id="tc-imp-file" type="file" accept=".xlsx,.xls,.csv,.docx,.pdf,.txt" onchange="ToChucImport.handleFileSelect(event)"
                                       class="flex-1 text-xs bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-[#005BAA]">
                                <button type="button" onclick="ToChucImport.downloadSampleCSV()" title="Tải tệp mẫu chuẩn" class="px-2.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold whitespace-nowrap">
                                    <i class="fa-solid fa-download mr-1"></i>Mẫu
                                </button>
                            </div>
                        </div>

                        <div class="sm:col-span-12 pt-2 border-t border-slate-200">
                            <details class="text-xs">
                                <summary class="cursor-pointer font-bold text-[#005BAA] hover:underline">Hoặc dán nhanh danh sách copy từ Excel / Word vào đây</summary>
                                <div class="mt-2 space-y-2">
                                    <textarea id="tc-imp-paste" rows="3" placeholder="VD (cách nhau bằng Tab hoặc dấu |):&#10;44-NQ/ĐTN | 10/11/2026 | Nghị quyết giới thiệu đ/c Trần Văn B | Chi đoàn B1D54&#10;45-NQ/ĐTN | 15/11/2026 | Nghị quyết giới thiệu đ/c Lê Thị C | Chi đoàn B2D54"
                                              class="w-full border border-slate-300 rounded-xl p-2.5 text-xs bg-white font-mono"></textarea>
                                    <button type="button" onclick="ToChucImport.handleParsePasted()" class="px-3 py-1.5 rounded-lg bg-[#005BAA] text-white text-[11px] font-bold">Đọc dữ liệu vừa dán</button>
                                </div>
                            </details>
                        </div>
                    </div>

                    <!-- Trạng thái & Bảng xem trước -->
                    <div id="tc-imp-summary" class="text-xs text-slate-500 italic">Chưa chọn tệp. Hãy chọn tệp Excel, Word, PDF hoặc TXT chứa danh sách đánh từ sổ giấy để hệ thống đọc tự động.</div>
                    <div id="tc-imp-table-wrap" class="hidden overflow-x-auto border border-slate-200 rounded-xl max-h-72">
                        <table class="w-full text-left border-collapse">
                            <thead class="bg-slate-100 text-[10px] font-extrabold text-slate-600 uppercase sticky top-0">
                                <tr>
                                    <th class="py-2 px-2 w-8 text-center">#</th>
                                    <th class="py-2 px-2 w-32">Số ký hiệu *</th>
                                    <th class="py-2 px-2 w-32">Ngày ban hành</th>
                                    <th class="py-2 px-2">Trích yếu / Họ tên *</th>
                                    <th class="py-2 px-2 w-36">Đơn vị / Chi đoàn</th>
                                    <th class="py-2 px-2 w-28">Người ký</th>
                                    <th class="py-2 px-2 w-10 text-center">Xóa</th>
                                </tr>
                            </thead>
                            <tbody id="tc-imp-tbody"></tbody>
                        </table>
                    </div>
                </div>

                <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
                    <span class="text-[11px] text-slate-500"><i class="fa-solid fa-circle-info text-[#005BAA] mr-1"></i>Sau khi lưu, chức năng <strong>Lấy số tự động</strong> sẽ tự động nhảy tiếp từ số lớn nhất trong danh sách này.</span>
                    <div class="flex items-center gap-2">
                        <button type="button" onclick="ToChucImport.closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Đóng</button>
                        <button id="tc-imp-save-btn" type="button" disabled onclick="ToChucImport.handleCommitImport()" class="px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] disabled:opacity-40 text-white text-xs font-extrabold shadow">
                            <i class="fa-solid fa-cloud-arrow-up mr-1.5"></i>Lưu vào Sổ tập trung
                        </button>
                    </div>
                </div>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    openModal(defaultSuffix = "NQ") {
        this.ensureImportModal();
        this.previewRows = [];
        document.getElementById("tc-imp-suffix").value = defaultSuffix;
        document.getElementById("tc-imp-year").value = new Date().getFullYear();
        document.getElementById("tc-imp-file").value = "";
        document.getElementById("tc-imp-paste").value = "";
        this.renderPreview();
        document.getElementById("tc-modal-import").classList.remove("hidden");
    },

    closeModal() {
        const el = document.getElementById("tc-modal-import");
        if (el) el.classList.add("hidden");
    },

    async handleFileSelect(event) {
        const file = event.target.files?.[0];
        if (!file) return;
        const suffixType = document.getElementById("tc-imp-suffix").value;
        const yearNum = parseInt(document.getElementById("tc-imp-year").value, 10) || new Date().getFullYear();
        const summary = document.getElementById("tc-imp-summary");
        summary.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-[#005BAA] mr-1.5"></i>Đang đọc danh sách từ tệp <strong>${this.esc(file.name)}</strong>...`;

        try {
            const rows = await this.parseFile(file, suffixType, yearNum);
            this.previewRows = rows;
            this.renderPreview(file.name);
        } catch (err) {
            summary.innerHTML = `<span class="text-rose-600 font-bold"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Lỗi đọc tệp: ${this.esc(err.message)}</span>`;
            this.previewRows = [];
            document.getElementById("tc-imp-table-wrap").classList.add("hidden");
            document.getElementById("tc-imp-save-btn").disabled = true;
        }
    },

    handleParsePasted() {
        const text = document.getElementById("tc-imp-paste").value;
        const suffixType = document.getElementById("tc-imp-suffix").value;
        const yearNum = parseInt(document.getElementById("tc-imp-year").value, 10) || new Date().getFullYear();
        this.previewRows = this.parsePlainLines(text.split(/\r?\n/), suffixType, yearNum);
        this.renderPreview("Dữ liệu dán trực tiếp");
    },

    renderPreview(sourceLabel = "") {
        const summary = document.getElementById("tc-imp-summary");
        const wrap = document.getElementById("tc-imp-table-wrap");
        const tbody = document.getElementById("tc-imp-tbody");
        const btn = document.getElementById("tc-imp-save-btn");

        if (!this.previewRows.length) {
            summary.innerHTML = sourceLabel
                ? `<span class="text-amber-700 font-bold">Không tìm thấy dòng danh sách hợp lệ nào trong "${this.esc(sourceLabel)}". Hãy kiểm tra lại bố cục cột hoặc tải tệp Mẫu để tham khảo.</span>`
                : `Chưa chọn tệp. Hãy chọn tệp Excel, Word, PDF hoặc TXT chứa danh sách đánh từ sổ giấy để hệ thống đọc tự động.`;
            wrap.classList.add("hidden");
            btn.disabled = true;
            btn.innerHTML = `<i class="fa-solid fa-cloud-arrow-up mr-1.5"></i>Lưu vào Sổ tập trung`;
            return;
        }

        const maxRow = this.previewRows.reduce((acc, r) => (r.seq_no > (acc?.seq_no || 0) ? r : acc), null);
        summary.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-emerald-800">
                <span><i class="fa-solid fa-circle-check mr-1"></i>Đã đọc <strong>${this.previewRows.length}</strong> dòng từ <strong>${this.esc(sourceLabel || "tệp")}</strong> (có thể sửa trực tiếp từng ô trước khi lưu).</span>
                ${maxRow ? `<span class="font-mono font-black text-xs bg-white px-2 py-0.5 rounded border border-emerald-300">Số cao nhất: ${this.esc(maxRow.doc_symbol)}</span>` : ""}
            </div>`;

        tbody.innerHTML = this.previewRows.map((r, i) => `
            <tr class="border-b border-slate-100 hover:bg-slate-50">
                <td class="py-1.5 px-2 text-center text-[11px] text-slate-400">${i + 1}</td>
                <td class="py-1.5 px-2"><input value="${this.esc(r.doc_symbol)}" onchange="ToChucImport.updateCell(${i}, 'doc_symbol', this.value)" class="w-full border border-slate-200 rounded-lg px-2 py-1 text-xs font-mono font-bold text-[#005BAA]"></td>
                <td class="py-1.5 px-2"><input type="date" value="${this.esc(r.issue_date)}" onchange="ToChucImport.updateCell(${i}, 'issue_date', this.value)" class="w-full border border-slate-200 rounded-lg px-1.5 py-1 text-[11px]"></td>
                <td class="py-1.5 px-2"><input value="${this.esc(r.title)}" onchange="ToChucImport.updateCell(${i}, 'title', this.value)" class="w-full border border-slate-200 rounded-lg px-2 py-1 text-xs"></td>
                <td class="py-1.5 px-2"><input value="${this.esc(r.related_unit)}" onchange="ToChucImport.updateCell(${i}, 'related_unit', this.value)" class="w-full border border-slate-200 rounded-lg px-2 py-1 text-xs"></td>
                <td class="py-1.5 px-2"><input value="${this.esc(r.signer)}" onchange="ToChucImport.updateCell(${i}, 'signer', this.value)" class="w-full border border-slate-200 rounded-lg px-2 py-1 text-xs"></td>
                <td class="py-1.5 px-2 text-center"><button type="button" onclick="ToChucImport.removeRow(${i})" class="text-rose-500 hover:bg-rose-50 p-1 rounded"><i class="fa-solid fa-xmark"></i></button></td>
            </tr>`).join("");

        wrap.classList.remove("hidden");
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-cloud-arrow-up mr-1.5"></i>Lưu ${this.previewRows.length} dòng vào Sổ`;
    },

    updateCell(idx, field, val) {
        const r = this.previewRows[idx];
        if (!r) return;
        r[field] = val.trim();
        if (field === "doc_symbol") {
            const m = val.match(/(\d+)/);
            r.seq_no = m ? parseInt(m[1], 10) : 0;
        }
        if (field === "issue_date" && val.length >= 4) {
            r.year_num = parseInt(val.slice(0, 4), 10) || r.year_num;
        }
    },

    removeRow(idx) {
        this.previewRows.splice(idx, 1);
        this.renderPreview("Danh sách đã lọc");
    },

    async handleCommitImport() {
        const valid = this.previewRows.filter(r => r.doc_symbol && r.title);
        if (!valid.length) return;
        const btn = document.getElementById("tc-imp-save-btn");
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Đang lưu lên Supabase...`;

        try {
            const res = await ToChucService.batchCreateDecisions(valid, ModuleApp.currentUser);
            DataService.addLog(ModuleApp.currentUser.fullName, "Nhập danh sách sổ giấy Tổ chức", `Lưu mới ${res.inserted} dòng (bỏ qua ${res.skipped} dòng trùng số)`);
            this.closeModal();
            UI.toast(`Đã lưu ${res.inserted} dòng vào Sổ tập trung${res.skipped ? ` (bỏ qua ${res.skipped} số đã tồn tại)` : ""}!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi lưu danh sách: " + err.message, "error");
            btn.disabled = false;
            btn.innerHTML = `<i class="fa-solid fa-cloud-arrow-up mr-1.5"></i>Lưu ${this.previewRows.length} dòng vào Sổ`;
        }
    },

    downloadSampleCSV() {
        const rows = [
            ["Số ký hiệu", "Ngày ban hành", "Trích yếu nội dung", "Đơn vị / Chi đoàn", "Người ký"],
            ["44-NQ/ĐTN", "10/11/2026", "Nghị quyết giới thiệu đoàn viên ưu tú Trần Văn B", "Chi đoàn B1D54", "Bí thư Đoàn Học viện"],
            ["45-NQ/ĐTN", "15/11/2026", "Nghị quyết giới thiệu đoàn viên ưu tú Lê Thị C", "Chi đoàn B2D54", "Bí thư Đoàn Học viện"]
        ];
        const csv = "\uFEFF" + rows.map(r => r.map(v => `"${v}"`).join(",")).join("\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
        a.download = `Mau_Nhap_So_Giay_To_Chuc_${new Date().getFullYear()}.csv`;
        a.click();
    },

    // =========================================================================
    // NÂNG CẤP CẤP SỐ TỰ ĐỘNG THEO ĐIỀU KIỆN MỐC SỔ GIẤY & GẮN NÚT VÀO UI
    // =========================================================================
    install() {
        if (this._installed || typeof ToChucService === "undefined" || typeof ToChucApp === "undefined") return;
        this._installed = true;

        if (typeof pdfjsLib !== "undefined" && pdfjsLib.GlobalWorkerOptions) {
            pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        }

        // 1. Nâng cấp getNextSymbol: nhận diện đã có mốc số sổ giấy hay chưa (hasManualSeed)
        ToChucService.getNextSymbol = async function (yearNum, suffixType = "NQ") {
            const cfg = this.DOC_SUFFIX_MAP[suffixType] || this.DOC_SUFFIX_MAP.NQ;
            const suffix = cfg.suffix;
            const rows = (await this._request(`tc_decisions?select=seq_no,doc_symbol,deleted_at&year_num=eq.${yearNum}`)) || [];
            let maxSeq = 0;
            rows.forEach(r => {
                if ((r.doc_symbol || "").toUpperCase().endsWith(suffix.toUpperCase())) {
                    const n = parseInt(r.seq_no, 10) || 0;
                    if (n > maxSeq) maxSeq = n;
                }
            });
            const hasManualSeed = maxSeq > 0;
            const nextSeq = hasManualSeed ? maxSeq + 1 : 0;
            return {
                year_num: yearNum,
                maxSeq,
                hasManualSeed,
                suffix,
                seq_no: nextSeq,
                doc_symbol: hasManualSeed ? `${String(nextSeq).padStart(2, "0")}${suffix}` : "",
                doc_group: cfg.group
            };
        };

        // 2. Nâng cấp issueNumberForPartyRecord: nhận số hiệu chuẩn hóa (có kiểm tra trùng)
        ToChucService.issueNumberForPartyRecord = async function (record, issueDate, signer, currentUser, customSymbol = "") {
            const useDate = issueDate || formatISO(new Date());
            const yearNum = parseInt(useDate.slice(0, 4), 10) || new Date().getFullYear();
            const symbol = String(customSymbol || "").trim();
            if (!symbol) throw new Error("Vui lòng nhập số hiệu khớp sổ giấy hiện có!");

            const m = symbol.match(/^(\d+)/);
            if (!m) throw new Error("Số hiệu phải bắt đầu bằng chữ số (VD: 46-NQ/ĐTN).");
            const seqNo = parseInt(m[1], 10);

            // Kiểm tra trùng số hiệu trong năm (các bản ghi đang hoạt động)
            const existing = (await this._request(`tc_decisions?select=id,doc_symbol&year_num=eq.${yearNum}&deleted_at=is.null`)) || [];
            if (existing.some(d => (d.doc_symbol || "").toUpperCase() === symbol.toUpperCase())) {
                throw new Error(`Số hiệu "${symbol}" đã tồn tại trong Sổ năm ${yearNum}. Vui lòng kiểm tra lại!`);
            }

            const titlePrefix = record.record_type === "chuyen-chinh-thuc"
                ? "Nhận xét chuyển Đảng chính thức cho đ/c"
                : "Nghị quyết giới thiệu đoàn viên ưu tú kết nạp Đảng cho đ/c";

            const decision = await this.createDecision({
                year_num: yearNum,
                seq_no: seqNo,
                doc_symbol: symbol,
                doc_group: "phat-trien-dang",
                title: `${titlePrefix} ${record.full_name}`,
                related_unit: record.unit_name || "",
                issue_date: useDate,
                signer: signer || "",
                note: `Cấp từ hồ sơ Phát triển Đảng (${record.record_type === "chuyen-chinh-thuc" ? "Chuyển chính thức" : "Kết nạp Đảng"}).`
            }, currentUser);

            const updatedRecord = await this.updatePartyRecord(record.id, {
                decision_no: symbol,
                decision_date: useDate,
                paper_status: "Đã vào số & Trình ký"
            }, currentUser);

            return { decision, updatedRecord };
        };

        // 3. Bổ sung hàm lưu hàng loạt danh sách từ sổ giấy vào tc_decisions
        ToChucService.batchCreateDecisions = async function (rows, currentUser) {
            const existingAll = (await this._request(`tc_decisions?select=year_num,doc_symbol&deleted_at=is.null`)) || [];
            const existSet = new Set(existingAll.map(d => `${d.year_num}|${(d.doc_symbol || "").toUpperCase()}`));

            const toInsert = [];
            let skipped = 0;
            rows.forEach(r => {
                const key = `${r.year_num}|${(r.doc_symbol || "").toUpperCase()}`;
                if (existSet.has(key)) {
                    skipped += 1;
                    return;
                }
                existSet.add(key);
                toInsert.push({
                    year_num: r.year_num,
                    seq_no: r.seq_no || 0,
                    doc_symbol: r.doc_symbol,
                    doc_group: r.doc_group || "phat-trien-dang",
                    title: r.title,
                    related_unit: r.related_unit || "",
                    issue_date: r.issue_date || null,
                    signer: r.signer || "",
                    note: "Nhập từ danh sách sổ giấy",
                    created_by: currentUser?.fullName || "Cán bộ Tổ chức"
                });
            });

            if (toInsert.length > 0) {
                await this._request("tc_decisions", {
                    method: "POST",
                    headers: { "Prefer": "return=minimal" },
                    body: JSON.stringify(toInsert)
                });
            }
            return { inserted: toInsert.length, skipped };
        };

        // 4. Nâng cấp Modal Cấp số tự động (bắt buộc có mốc sổ giấy, không tự bắt đầu từ 01)
        ToChucApp._refreshIssuePreview = async function () {
            const recordId = document.getElementById("tc-mi-record-id").value;
            const rec = this.records.find(r => r.id === recordId);
            if (!rec) return;
            const suffixType = rec.record_type === "chuyen-chinh-thuc" ? "NX" : "NQ";
            const dateVal = document.getElementById("tc-mi-date").value || formatISO(new Date());
            const yearNum = parseInt(dateVal.slice(0, 4), 10) || new Date().getFullYear();
            const preview = document.getElementById("tc-mi-preview");
            preview.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang kiểm tra mốc số sổ giấy năm ${yearNum}...`;

            try {
                const next = await ToChucService.getNextSymbol(yearNum, suffixType);
                const chk = ToChucService.getChecklistSummary(rec.record_type, rec.checklist);

                const statusBox = next.hasManualSeed
                    ? `<div class="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px]">
                        <i class="fa-solid fa-circle-check mr-1"></i>Đã có mốc sổ giấy năm ${yearNum} (số gần nhất: <strong>${String(next.maxSeq).padStart(2, "0")}${next.suffix}</strong>). Hệ thống tự động nhảy số tiếp theo bên dưới:
                       </div>`
                    : `<div class="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] space-y-1.5">
                        <div><i class="fa-solid fa-triangle-exclamation mr-1 text-amber-600"></i><strong>Chưa có mốc số từ sổ giấy năm ${yearNum}</strong> cho loại <code>${next.suffix}</code>. Hệ thống <strong>không tự bắt đầu từ 01</strong>.</div>
                        <div>Đồng chí hãy nhập số tiếp theo khớp sổ giấy hiện có (VD: <code>46${next.suffix}</code>) vào ô bên dưới, hoặc <button type="button" onclick="ToChucApp.closeModal('tc-modal-issue'); ToChucImport.openModal('${suffixType}')" class="underline font-extrabold text-[#005BAA]">Nạp file danh sách sổ giấy</button> trước.</div>
                       </div>`;

                preview.innerHTML = `
                    <div class="font-bold text-slate-800">${this.esc(rec.full_name)} <span class="text-slate-500 font-normal">(${this.esc(rec.unit_name)})</span></div>
                    ${statusBox}
                    <div class="mt-2.5">
                        <label class="block text-[10px] font-bold text-slate-600 uppercase mb-1">Số hiệu cấp chính thức (chuẩn theo sổ giấy) *</label>
                        <input id="tc-mi-symbol" type="text" required value="${this.esc(next.doc_symbol)}" placeholder="VD: 46${next.suffix}"
                               class="w-full border-2 ${next.hasManualSeed ? "border-blue-300 bg-white" : "border-amber-400 bg-amber-50/40"} rounded-xl px-3 py-2 text-sm font-mono font-black text-[#005BAA] outline-none">
                    </div>
                    ${!chk.isComplete ? `<div class="mt-2 text-[11px] text-amber-700 font-bold"><i class="fa-solid fa-circle-info mr-1"></i>Hồ sơ mới tick ${chk.checked}/${chk.total} giấy tờ (vẫn có thể chốt cấp số nếu đã duyệt bản giấy).</div>` : ""}`;
            } catch (err) {
                preview.innerHTML = `<span class="text-rose-600">Lỗi kiểm tra mốc số: ${this.esc(err.message)}</span>`;
            }
        };

        ToChucApp.openIssueNumberModal = async function (recordId) {
            this._ensureModals();
            const rec = this.records.find(r => r.id === recordId);
            if (!rec) return;
            document.getElementById("tc-mi-record-id").value = rec.id;
            const dateInput = document.getElementById("tc-mi-date");
            dateInput.value = formatISO(new Date());
            dateInput.onchange = () => ToChucApp._refreshIssuePreview();
            document.getElementById("tc-mi-signer").value = "Bí thư Đoàn Học viện";
            document.getElementById("tc-modal-issue").classList.remove("hidden");
            await this._refreshIssuePreview();
        };

        ToChucApp.handleConfirmIssueNumber = async function (e) {
            e.preventDefault();
            const recordId = document.getElementById("tc-mi-record-id").value;
            const rec = this.records.find(r => r.id === recordId);
            if (!rec) return;

            const customSymbol = document.getElementById("tc-mi-symbol")?.value.trim() || "";
            const issueDate = document.getElementById("tc-mi-date").value;
            const signer = document.getElementById("tc-mi-signer").value.trim();

            try {
                const { decision } = await ToChucService.issueNumberForPartyRecord(rec, issueDate, signer, ModuleApp.currentUser, customSymbol);
                DataService.addLog(ModuleApp.currentUser.fullName, "Cấp số hồ sơ Đảng", `${decision.doc_symbol} — ${rec.full_name}`);
                this.closeModal("tc-modal-issue");
                UI.toast(`Đã cấp số ${decision.doc_symbol} và đồng bộ mốc vào Sổ tập trung!`, "success");
                await this.reloadAll();
            } catch (err) {
                UI.toast(err.message, "error");
            }
        };

        // 5. Gắn nút "Nhập sổ giấy (File)" lên Header và Tab 2 (Sổ vào số tập trung)
        const origRenderShell = ToChucApp.renderShell;
        ToChucApp.renderShell = function (host) {
            origRenderShell.call(this, host);
            const btnGroup = host.querySelector(".flex.flex-wrap.items-center.gap-2");
            if (btnGroup && !document.getElementById("tc-btn-import-top")) {
                const btn = document.createElement("button");
                btn.id = "tc-btn-import-top";
                btn.className = "px-3.5 py-2 rounded-xl bg-sky-500/90 hover:bg-sky-400 text-white text-xs font-extrabold shadow transition";
                btn.innerHTML = `<i class="fa-solid fa-file-import mr-1.5"></i>Nhập sổ giấy (File)`;
                btn.onclick = () => ToChucImport.openModal("NQ");
                btnGroup.insertBefore(btn, btnGroup.lastElementChild);
            }
        };

        const origRenderDecisions = ToChucApp._renderDecisionsTab;
        ToChucApp._renderDecisionsTab = function (container) {
            origRenderDecisions.call(this, container);
            const excelBtn = container.querySelector('button[onclick="ToChucApp.exportDecisionsCSV()"]');
            if (excelBtn && !document.getElementById("tc-btn-import-tab2")) {
                const btn = document.createElement("button");
                btn.id = "tc-btn-import-tab2";
                btn.className = "px-3 py-1.5 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-extrabold";
                btn.innerHTML = `<i class="fa-solid fa-file-import mr-1"></i>Nhập danh sách từ File`;
                btn.onclick = () => ToChucImport.openModal("NQ");
                excelBtn.insertAdjacentElement("beforebegin", btn);
            }
        };
    }
};

ToChucImport.install();