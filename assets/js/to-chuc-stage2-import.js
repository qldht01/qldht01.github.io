/* ==========================================================================
   MỞ RỘNG CHẶNG 2: NHẬP THÔNG MINH (HỖ TRỢ GỘP Ô WORD) & BẢNG KHOA HỌC
   File: assets/js/to-chuc-stage2-import.js
   ========================================================================== */

const ToChucStage2Import = {
    previewRows: [],
    viewMode: "table", // 'table' (mặc định khoa học) | 'card'
    expandedOrgIds: new Set(),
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
            .normalize("NFC")
            .toLowerCase()
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d")
            .replace(/\s+/g, " ")
            .trim();
    },

    _parseDateOrNull(raw) {
        if (raw === null || raw === undefined || String(raw).trim() === "") return null;
        if (typeof raw === "number" && raw > 20000 && raw < 80000) {
            const d = new Date(Math.floor(raw - 25569) * 86400 * 1000);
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
        return null;
    },

    _detectOrgType(rawType, unitName, defaultType) {
        const t = this._normKey(rawType);
        const n = this._normKey(unitName);
        if (/clb|cau lac bo/.test(t) || /^(clb|cau lac bo)\b/.test(n)) return "clb";
        if (/lien chi|lcd/.test(t) || /^(lien chi|lcd)\b/.test(n)) return "lien-chi-doan";
        if (/can bo|giang vien|cdcb/.test(t) || /can bo|giang vien/.test(n)) return "chi-doan-cb";
        if (/hoc vien|chi doan|cdhv/.test(t) || /^chi doan\b/.test(n)) return "chi-doan-hv";
        return defaultType || "chi-doan-hv";
    },

    _formatUnitName(rawUnit, defaultType) {
        const clean = String(rawUnit || "").normalize("NFC").replace(/\s+/g, " ").trim();
        if (!clean) return "";
        const norm = this._normKey(clean);
        if (/^(chi doan|lien chi doan|lcd|clb|cau lac bo)\b/.test(norm)) return clean;
        if (defaultType === "chi-doan-hv" || defaultType === "chi-doan-cb") return `Chi đoàn ${clean}`;
        if (defaultType === "lien-chi-doan") return `Liên chi đoàn ${clean}`;
        if (defaultType === "clb") return `CLB ${clean}`;
        return clean;
    },

    // Bóc tách siêu dữ liệu đầu văn bản Word (Số QĐ, Nhiệm kỳ, Tên đợt)
    _extractDocMeta(fullText) {
        const text = String(fullText || "").normalize("NFC").replace(/\s+/g, " ");
        let decisionNo = "";
        const qdMatch = text.match(/Số\s*[:.]?\s*(\d{1,4})\s*[-/]\s*(QĐ|QD|NQ|NX)\s*\/\s*ĐTN/i);
        if (qdMatch) {
            const code = qdMatch[2].toUpperCase() === "QD" ? "QĐ" : qdMatch[2].toUpperCase();
            decisionNo = `${qdMatch[1]}-${code}/ĐTN`;
        }
        let termLabel = "";
        let termEndDate = null;
        const termMatch = text.match(/nhiệm\s*kỳ\s*[:.]?\s*(\d{4})\s*[-–]\s*(\d{4})/i);
        if (termMatch) {
            termLabel = `${termMatch[1]} - ${termMatch[2]}`;
            termEndDate = `${termMatch[2]}-10-15`;
        }
        return { decisionNo, termLabel, termEndDate };
    },

    // Đọc bảng HTML từ Word có xử lý đầy đủ gộp ô rowspan & colspan
    _htmlTableToMatrix(tableEl) {
        const matrix = [];
        const rows = [...tableEl.querySelectorAll("tr")];
        rows.forEach((tr, rIdx) => {
            if (!matrix[rIdx]) matrix[rIdx] = [];
            let cIdx = 0;
            [...tr.querySelectorAll("td, th")].forEach(cell => {
                while (matrix[rIdx][cIdx] !== undefined) cIdx++;
                const val = (cell.textContent || "").normalize("NFC").replace(/\s+/g, " ").trim();
                const rowspan = parseInt(cell.getAttribute("rowspan"), 10) || 1;
                const colspan = parseInt(cell.getAttribute("colspan"), 10) || 1;
                for (let dr = 0; dr < rowspan; dr++) {
                    if (!matrix[rIdx + dr]) matrix[rIdx + dr] = [];
                    for (let dc = 0; dc < colspan; dc++) {
                        matrix[rIdx + dr][cIdx + dc] = val;
                    }
                }
                cIdx += colspan;
            });
        });
        return matrix;
    },

    _parseBoardText(rawBoard, headName, headPhone, deputyName, orgType) {
        const members = [];
        const isClb = orgType === "clb";
        const headRole = isClb ? "Chủ nhiệm" : "Bí thư";
        const depRole = isClb ? "Phó Chủ nhiệm" : "Phó Bí thư";

        if ((headName || "").trim()) {
            members.push({ role: headRole, fullName: headName.trim(), unitOrClass: "", phone: (headPhone || "").trim() });
        }
        if ((deputyName || "").trim()) {
            members.push({ role: depRole, fullName: deputyName.trim(), unitOrClass: "", phone: "" });
        }
        if ((rawBoard || "").trim()) {
            String(rawBoard).split(/[;\n]+/).map(s => s.trim()).filter(Boolean).forEach(part => {
                const m = part.match(/^([^:–-]+)[:–-]\s*(.+)$/);
                if (m) {
                    const role = m[1].trim();
                    const rest = m[2].trim();
                    const phoneM = rest.match(/(0\d{8,10})/);
                    const phone = phoneM ? phoneM[1] : "";
                    const fullName = rest.replace(phone, "").replace(/[-–(),]+$/g, "").trim();
                    if (fullName) members.push({ role, fullName, unitOrClass: "", phone });
                } else {
                    members.push({ role: members.length === 0 ? headRole : "Ủy viên BCH", fullName: part, unitOrClass: "", phone: "" });
                }
            });
        }
        return members;
    },

    // Chuyển ma trận bảng thành danh sách đơn vị (tự phân biệt bảng BCH nhân sự vs bảng Tổ chức)
    matrixToUnits(matrix, defaultType, docMeta = {}) {
        if (!matrix || !matrix.length) return [];

        // 1. Tìm dòng tiêu đề trong 6 dòng đầu
        let headerIdx = -1;
        let normHeader = [];
        for (let r = 0; r < Math.min(matrix.length, 6); r++) {
            const cells = matrix[r].map(c => this._normKey(c));
            const joined = cells.join(" ");
            if (/ho va ten|ho ten/.test(joined) && /don vi|chi doan|chuc vu|lop/.test(joined)) {
                headerIdx = r;
                normHeader = cells;
                break;
            }
            if (/ten\s*(to chuc|don vi|chi doan|clb|lien chi)/.test(joined) || (/quan so|nhiem ky|bi thu|chu nhiem/.test(joined) && cells.filter(Boolean).length >= 2)) {
                headerIdx = r;
                normHeader = cells;
                break;
            }
        }

        // 2. KIỂU A: Bảng danh sách nhân sự BCH (Họ và tên | Đơn vị | Chức vụ) -> Tự gom nhóm theo Đơn vị!
        const hasPersonCol = normHeader.some(h => /^ho\s*(va\s*)?ten$/.test(h) || /ho va ten/.test(h));
        const hasRoleCol = normHeader.some(h => /chuc vu|vai tro/.test(h));
        if (headerIdx >= 0 && hasPersonCol && hasRoleCol) {
            const nameIdx = normHeader.findIndex(h => /ho\s*(va\s*)?ten/.test(h));
            const unitIdx = normHeader.findIndex(h => /don vi|chi doan|lien chi|clb|lop/.test(h));
            const roleIdx = normHeader.findIndex(h => /chuc vu|vai tro/.test(h));
            const phoneIdx = normHeader.findIndex(h => /sdt|dien thoai|lien he/.test(h));

            const groupedMap = new Map();
            let currentUnitRaw = "";

            for (let r = headerIdx + 1; r < matrix.length; r++) {
                const clean = matrix[r].map(c => String(c ?? "").normalize("NFC").replace(/\s+/g, " ").trim());
                if (!clean.some(Boolean)) continue;

                const personName = nameIdx >= 0 ? (clean[nameIdx] || "") : "";
                const rawUnit = unitIdx >= 0 ? (clean[unitIdx] || "") : "";
                const role = roleIdx >= 0 ? (clean[roleIdx] || "") : "";
                const phone = phoneIdx >= 0 ? (clean[phoneIdx] || "") : "";

                if (rawUnit) currentUnitRaw = rawUnit;
                if (!personName || !currentUnitRaw) continue;
                if (/^(ho va ten|stt|tong)$/i.test(this._normKey(personName))) continue;

                const unitDisplay = this._formatUnitName(currentUnitRaw, defaultType);
                const key = this._normKey(unitDisplay);
                if (!groupedMap.has(key)) {
                    groupedMap.set(key, {
                        org_type: this._detectOrgType("", unitDisplay, defaultType),
                        name: unitDisplay,
                        parent_name: "",
                        status: "Đang hoạt động",
                        member_count: 0,
                        term_label: docMeta.termLabel || "",
                        term_end_date: docMeta.termEndDate || null,
                        decision_no: docMeta.decisionNo || "",
                        board_members: [],
                        note: ""
                    });
                }
                groupedMap.get(key).board_members.push({
                    role: role || "Ủy viên",
                    fullName: personName,
                    unitOrClass: currentUnitRaw,
                    phone
                });
            }
            return [...groupedMap.values()];
        }

        // 3. KIỂU B: Bảng danh sách Tổ chức (mỗi dòng 1 đơn vị như Tệp mẫu)
        let colMap = null;
        if (headerIdx >= 0) {
            colMap = {};
            normHeader.forEach((h, i) => {
                if (!h) return;
                if (colMap.name === undefined && /ten|chi doan|don vi|to chuc|clb/.test(h) && !/truc thuoc|cap tren|pho|bi thu|chu nhiem/.test(h)) colMap.name = i;
                else if (colMap.type === undefined && /phan loai|loai|khoi/.test(h)) colMap.type = i;
                else if (colMap.parent === undefined && /truc thuoc|cap tren|lien chi doan/.test(h) && colMap.name !== i) colMap.parent = i;
                else if (colMap.count === undefined && /quan so|so luong|doan vien|thanh vien|tong so/.test(h)) colMap.count = i;
                else if (colMap.term === undefined && /nhiem ky/.test(h) && !/het|ngay|han/.test(h)) colMap.term = i;
                else if (colMap.termEnd === undefined && /het nhiem ky|ngay het|han dai hoi/.test(h)) colMap.termEnd = i;
                else if (colMap.decNo === undefined && /so qd|quyet dinh|so hieu/.test(h)) colMap.decNo = i;
                else if (colMap.head === undefined && /(bi thu|chu nhiem)/.test(h) && !/pho/.test(h)) colMap.head = i;
                else if (colMap.deputy === undefined && /pho\s*(bi thu|chu nhiem|cn|bt)/.test(h)) colMap.deputy = i;
                else if (colMap.phone === undefined && /sdt|dien thoai|lien he|phone/.test(h)) colMap.phone = i;
                else if (colMap.board === undefined && /bch|ban chap hanh|ban chu nhiem|nhan su/.test(h)) colMap.board = i;
                else if (colMap.note === undefined && /ghi chu/.test(h)) colMap.note = i;
            });
        }

        const out = [];
        const startRow = headerIdx >= 0 ? headerIdx + 1 : 0;
        for (let r = startRow; r < matrix.length; r++) {
            const clean = matrix[r].map(c => String(c ?? "").normalize("NFC").replace(/\s+/g, " ").trim());
            if (!clean.some(Boolean)) continue;

            let name = "", rawType = "", parent = "", countRaw = "", term = "", termEndRaw = "", decNo = "";
            let head = "", deputy = "", phone = "", boardRaw = "", note = "";

            if (colMap && colMap.name !== undefined) {
                name = clean[colMap.name] || "";
                rawType = colMap.type !== undefined ? clean[colMap.type] : "";
                parent = colMap.parent !== undefined ? clean[colMap.parent] : "";
                countRaw = colMap.count !== undefined ? clean[colMap.count] : "";
                term = colMap.term !== undefined ? clean[colMap.term] : "";
                termEndRaw = colMap.termEnd !== undefined ? clean[colMap.termEnd] : "";
                decNo = colMap.decNo !== undefined ? clean[colMap.decNo] : "";
                head = colMap.head !== undefined ? clean[colMap.head] : "";
                deputy = colMap.deputy !== undefined ? clean[colMap.deputy] : "";
                phone = colMap.phone !== undefined ? clean[colMap.phone] : "";
                boardRaw = colMap.board !== undefined ? clean[colMap.board] : "";
                note = colMap.note !== undefined ? clean[colMap.note] : "";
            } else {
                let idx = /^\d{1,4}$/.test(clean[0]) && clean.length >= 2 ? 1 : 0;
                name = clean[idx] || "";
                rawType = clean[idx + 1] || "";
                parent = clean[idx + 2] || "";
                countRaw = clean[idx + 3] || "";
                term = clean[idx + 4] || "";
                head = clean[idx + 5] || "";
                phone = clean[idx + 6] || "";
                decNo = clean[idx + 7] || "";
            }

            if (!name || /^(stt|tong|cong)$/i.test(this._normKey(name))) continue;
            const org_type = this._detectOrgType(rawType, name, defaultType);
            const member_count = parseInt(String(countRaw).replace(/[^\d]/g, ""), 10) || 0;
            const board_members = this._parseBoardText(boardRaw, head, phone, deputy, org_type);

            out.push({
                org_type,
                name,
                parent_name: parent,
                status: "Đang hoạt động",
                member_count,
                term_label: term || docMeta.termLabel || "",
                term_end_date: this._parseDateOrNull(termEndRaw) || docMeta.termEndDate || null,
                decision_no: decNo || docMeta.decisionNo || "",
                board_members,
                note
            });
        }
        return out;
    },

    async parseFile(file, defaultType) {
        const fname = (file.name || "").toLowerCase();

        if (fname.endsWith(".xlsx") || fname.endsWith(".xls") || fname.endsWith(".csv")) {
            if (typeof XLSX === "undefined") throw new Error("Thiếu thư viện đọc Excel (SheetJS).");
            const buf = await file.arrayBuffer();
            const wb = XLSX.read(buf, { type: "array" });
            const ws = wb.Sheets[wb.SheetNames[0]];
            const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "" });
            const fullText = matrix.slice(0, 6).map(r => r.join(" ")).join(" ");
            return this.matrixToUnits(matrix, defaultType, this._extractDocMeta(fullText));
        }

        if (fname.endsWith(".docx")) {
            if (typeof mammoth === "undefined") throw new Error("Thiếu thư viện đọc Word (Mammoth).");
            const buf = await file.arrayBuffer();
            const res = await mammoth.convertToHtml({ arrayBuffer: buf });
            const doc = new DOMParser().parseFromString(res.value, "text/html");
            const docMeta = this._extractDocMeta(doc.body.textContent || "");
            const tables = [...doc.querySelectorAll("table")];

            if (tables.length > 0) {
                // Chọn bảng dữ liệu chính (bỏ qua bảng quốc hiệu/tiêu ngữ 2x2 ở đầu văn bản)
                let bestMatrix = [];
                tables.forEach(tb => {
                    const m = this._htmlTableToMatrix(tb);
                    const hasHeader = m.slice(0, 3).some(r => /ho va ten|don vi|chuc vu|ten to chuc|quan so/.test(this._normKey(r.join(" "))));
                    if (hasHeader || m.length > bestMatrix.length) {
                        if (hasHeader || !bestMatrix.length) bestMatrix = m;
                    }
                });
                return this.matrixToUnits(bestMatrix, defaultType, docMeta);
            }
            const lines = [...doc.querySelectorAll("p, li")].map(el => el.textContent.trim()).filter(Boolean);
            return this.parsePlainLines(lines, defaultType, docMeta);
        }

        const text = await file.text();
        return this.parsePlainLines(text.split(/\r?\n/), defaultType, this._extractDocMeta(text));
    },

    parsePlainLines(lines, defaultType, docMeta = {}) {
        const matrix = [];
        lines.forEach(line => {
            const s = String(line || "").trim();
            if (!s) return;
            if (s.includes("\t")) matrix.push(s.split("\t"));
            else if (s.includes("|")) matrix.push(s.split("|"));
            else if (s.includes(";")) matrix.push(s.split(";"));
            else matrix.push([s]);
        });
        return this.matrixToUnits(matrix, defaultType, docMeta);
    },

    // =========================================================================
    // GIAO DIỆN MODAL NHẬP HÀNG LOẠT TỔ CHỨC & CLB
    // =========================================================================
    ensureModal() {
        if (document.getElementById("tc-modal-org-import")) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <div id="tc-modal-org-import" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#0F766E] to-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between shrink-0">
                    <div>
                        <h3 class="font-extrabold text-sm uppercase tracking-wide"><i class="fa-solid fa-file-import text-amber-300 mr-1.5"></i>Nhập hàng loạt Tổ chức Đoàn & BCH từ File</h3>
                        <p class="text-[11px] text-teal-100 mt-0.5">Tự động gom nhóm BCH theo từng Chi đoàn (hỗ trợ gộp ô Word .docx), nhận diện Số QĐ & Nhiệm kỳ</p>
                    </div>
                    <button type="button" onclick="ToChucStage2Import.closeModal()" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>

                <div class="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                        <div class="sm:col-span-4">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Khối mặc định</label>
                            <select id="tc-oi-default-type" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold bg-white">
                                <option value="chi-doan-hv">Chi đoàn Học viên</option>
                                <option value="lien-chi-doan">Liên chi đoàn</option>
                                <option value="chi-doan-cb">Chi đoàn Cán bộ, Giảng viên</option>
                                <option value="clb">Câu lạc bộ trực thuộc</option>
                            </select>
                        </div>
                        <div class="sm:col-span-3">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Khi trùng tên đơn vị</label>
                            <select id="tc-oi-dup-mode" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold bg-white">
                                <option value="update">Cập nhật BCH & QĐ mới</option>
                                <option value="skip">Bỏ qua (không tạo trùng)</option>
                            </select>
                        </div>
                        <div class="sm:col-span-5">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Chọn tệp Word / Excel / CSV *</label>
                            <div class="flex items-center gap-2">
                                <input id="tc-oi-file" type="file" accept=".xlsx,.xls,.csv,.docx,.txt" onchange="ToChucStage2Import.handleFileSelect(event)"
                                       class="flex-1 text-xs bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-teal-50 file:text-[#0F766E]">
                                <button type="button" onclick="ToChucStage2Import.downloadSampleCSV()" title="Tải tệp mẫu chuẩn" class="px-2.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold whitespace-nowrap">
                                    <i class="fa-solid fa-download mr-1"></i>Mẫu
                                </button>
                            </div>
                        </div>
                    </div>

                    <div id="tc-oi-summary" class="text-xs text-slate-500 italic">Chọn tệp Word Quyết định kèm danh sách BCH (như mẫu có cột STT | Họ và tên | Đơn vị | Chức vụ) hoặc tệp Excel danh sách tổ chức.</div>

                    <div id="tc-oi-table-wrap" class="hidden overflow-x-auto border border-slate-200 rounded-xl max-h-80">
                        <table class="w-full text-left border-collapse">
                            <thead class="bg-slate-100 text-[10px] font-extrabold text-slate-600 uppercase sticky top-0">
                                <tr>
                                    <th class="py-2 px-2 w-8 text-center">#</th>
                                    <th class="py-2 px-2 w-40">Tên tổ chức / Chi đoàn *</th>
                                    <th class="py-2 px-2 w-32">Phân loại</th>
                                    <th class="py-2 px-2 w-24">Nhiệm kỳ</th>
                                    <th class="py-2 px-2 w-28">Số QĐ</th>
                                    <th class="py-2 px-2">Danh sách BCH đã gom nhóm</th>
                                    <th class="py-2 px-2 w-10 text-center">Xóa</th>
                                </tr>
                            </thead>
                            <tbody id="tc-oi-tbody"></tbody>
                        </table>
                    </div>
                </div>

                <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
                    <span class="text-[11px] text-slate-500"><i class="fa-solid fa-wand-magic-sparkles text-[#0F766E] mr-1"></i>Tự động gom nhân sự BCH theo từng Chi đoàn và bóc tách Số QĐ, Nhiệm kỳ.</span>
                    <div class="flex items-center gap-2">
                        <button type="button" onclick="ToChucStage2Import.closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Đóng</button>
                        <button id="tc-oi-save-btn" type="button" disabled onclick="ToChucStage2Import.handleCommit()" class="px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] disabled:opacity-40 text-white text-xs font-extrabold shadow">
                            <i class="fa-solid fa-cloud-arrow-up mr-1.5"></i>Lưu danh sách lên hệ thống
                        </button>
                    </div>
                </div>
            </div>
        </div>`;
        document.body.appendChild(wrap);
    },

    openModal() {
        this.ensureModal();
        this.previewRows = [];
        document.getElementById("tc-oi-file").value = "";
        this.renderPreview();
        document.getElementById("tc-modal-org-import").classList.remove("hidden");
    },

    closeModal() {
        const el = document.getElementById("tc-modal-org-import");
        if (el) el.classList.add("hidden");
    },

    async handleFileSelect(event) {
        const file = event.target.files?.[0];
        if (!file) return;
        const defType = document.getElementById("tc-oi-default-type").value;
        const summary = document.getElementById("tc-oi-summary");
        summary.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-[#0F766E] mr-1.5"></i>Đang phân tích và gom nhóm BCH từ <strong>${this.esc(file.name)}</strong>...`;

        try {
            this.previewRows = await this.parseFile(file, defType);
            this.renderPreview(file.name);
        } catch (err) {
            summary.innerHTML = `<span class="text-rose-600 font-bold"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Lỗi đọc tệp: ${this.esc(err.message)}</span>`;
            this.previewRows = [];
            document.getElementById("tc-oi-table-wrap").classList.add("hidden");
            document.getElementById("tc-oi-save-btn").disabled = true;
        }
    },

    renderPreview(sourceLabel = "") {
        const summary = document.getElementById("tc-oi-summary");
        const wrap = document.getElementById("tc-oi-table-wrap");
        const tbody = document.getElementById("tc-oi-tbody");
        const btn = document.getElementById("tc-oi-save-btn");

        if (!this.previewRows.length) {
            summary.innerHTML = sourceLabel
                ? `<span class="text-amber-700 font-bold">Không tìm thấy dòng hợp lệ trong "${this.esc(sourceLabel)}".</span>`
                : `Chọn tệp Word Quyết định kèm danh sách BCH hoặc tệp Excel danh sách tổ chức.`;
            wrap.classList.add("hidden");
            btn.disabled = true;
            return;
        }

        const totalBch = this.previewRows.reduce((s, r) => s + (r.board_members?.length || 0), 0);
        summary.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-emerald-800">
                <span><i class="fa-solid fa-circle-check mr-1"></i>Đã gom chuẩn thành <strong>${this.previewRows.length} tổ chức/Chi đoàn</strong> với <strong>${totalBch} đồng chí BCH</strong> từ <strong>${this.esc(sourceLabel)}</strong>.</span>
                <span class="text-[11px]">Kiểm tra lại trước khi bấm Lưu.</span>
            </div>`;

        tbody.innerHTML = this.previewRows.map((r, i) => {
            const bchList = (r.board_members || []).map(m => `<span class="inline-block mr-2"><strong>${this.esc(m.role)}:</strong> ${this.esc(m.fullName)}</span>`).join("");
            return `
            <tr class="border-b border-slate-100 hover:bg-slate-50 align-top">
                <td class="py-2 px-2 text-center text-[11px] text-slate-400">${i + 1}</td>
                <td class="py-1.5 px-2"><input value="${this.esc(r.name)}" onchange="ToChucStage2Import.previewRows[${i}].name = this.value.trim()" class="w-full border border-slate-200 rounded-lg px-2 py-1 text-xs font-extrabold text-slate-800"></td>
                <td class="py-1.5 px-2">
                    <select onchange="ToChucStage2Import.previewRows[${i}].org_type = this.value" class="w-full border border-slate-200 rounded-lg px-1.5 py-1 text-[11px] font-bold bg-white">
                        <option value="lien-chi-doan" ${r.org_type === "lien-chi-doan" ? "selected" : ""}>Liên chi đoàn</option>
                        <option value="chi-doan-hv" ${r.org_type === "chi-doan-hv" ? "selected" : ""}>Chi đoàn HV</option>
                        <option value="chi-doan-cb" ${r.org_type === "chi-doan-cb" ? "selected" : ""}>Chi đoàn CB</option>
                        <option value="clb" ${r.org_type === "clb" ? "selected" : ""}>CLB trực thuộc</option>
                    </select>
                </td>
                <td class="py-1.5 px-2"><input value="${this.esc(r.term_label)}" onchange="ToChucStage2Import.previewRows[${i}].term_label = this.value.trim()" class="w-full border border-slate-200 rounded-lg px-1.5 py-1 text-xs"></td>
                <td class="py-1.5 px-2"><input value="${this.esc(r.decision_no)}" onchange="ToChucStage2Import.previewRows[${i}].decision_no = this.value.trim()" class="w-full border border-slate-200 rounded-lg px-1.5 py-1 text-[11px] font-mono font-bold text-[#005BAA]"></td>
                <td class="py-2 px-2 text-[11px] text-slate-600 leading-relaxed">
                    <span class="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 font-bold mr-1">${(r.board_members || []).length} đ/c</span>
                    ${bchList || "<span class='text-slate-400 italic'>Chưa có BCH</span>"}
                </td>
                <td class="py-1.5 px-2 text-center"><button type="button" onclick="ToChucStage2Import.previewRows.splice(${i},1); ToChucStage2Import.renderPreview('Danh sách đã lọc')" class="text-rose-500 hover:bg-rose-50 p-1 rounded"><i class="fa-solid fa-xmark"></i></button></td>
            </tr>`;
        }).join("");

        wrap.classList.remove("hidden");
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-cloud-arrow-up mr-1.5"></i>Lưu ${this.previewRows.length} đơn vị (${totalBch} đ/c BCH)`;
    },

    async handleCommit() {
        const valid = this.previewRows.filter(r => (r.name || "").trim());
        if (!valid.length) return;
        const dupMode = document.getElementById("tc-oi-dup-mode").value;
        const btn = document.getElementById("tc-oi-save-btn");
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Đang đồng bộ lên Supabase...`;

        try {
            const existingMap = new Map();
            (ToChucStage2.units || []).forEach(u => existingMap.set(this._normKey(u.name), u));

            const toInsert = [];
            let updated = 0, skipped = 0;
            const actor = ModuleApp.currentUser?.fullName || "Cán bộ Tổ chức";

            for (const r of valid) {
                const key = this._normKey(r.name);
                const found = existingMap.get(key);
                if (found) {
                    if (dupMode === "update") {
                        await ToChucStage2.updateOrgUnit(found.id, {
                            org_type: r.org_type,
                            parent_name: r.parent_name || found.parent_name,
                            member_count: r.member_count || found.member_count,
                            term_label: r.term_label || found.term_label,
                            term_end_date: r.term_end_date || found.term_end_date,
                            decision_no: r.decision_no || found.decision_no,
                            board_members: r.board_members.length ? r.board_members : found.board_members
                        }, ModuleApp.currentUser);
                        updated += 1;
                    } else {
                        skipped += 1;
                    }
                } else {
                    existingMap.set(key, r);
                    toInsert.push({ ...r, created_by: actor, updated_by: actor });
                }
            }

            if (toInsert.length > 0) {
                await ToChucService._request("tc_org_units", {
                    method: "POST",
                    headers: { "Prefer": "return=minimal" },
                    body: JSON.stringify(toInsert)
                });
            }

            DataService.addLog(actor, "Nhập hàng loạt Tổ chức/BCH từ File", `Thêm mới ${toInsert.length}, cập nhật ${updated}, bỏ qua ${skipped}`);
            this.closeModal();
            UI.toast(`Hoàn tất: Thêm mới ${toInsert.length} đơn vị${updated ? `, cập nhật ${updated}` : ""}${skipped ? `, bỏ qua ${skipped}` : ""}!`, "success");
            await ToChucApp.reloadAll();
        } catch (err) {
            UI.toast("Lỗi lưu danh sách: " + err.message, "error");
            btn.disabled = false;
        }
    },

    downloadSampleCSV() {
        const rows = [
            ["STT", "Họ và tên", "Đơn Vị", "Chức vụ"],
            ["1", "Nguyễn Văn An", "B1D55", "Bí thư"],
            ["2", "Trần Thị Bình", "B1D55", "Phó Bí thư"],
            ["3", "Lê Hoàng Cường", "B1D55", "Ủy viên"]
        ];
        const csv = "\uFEFF" + rows.map(r => r.map(v => `"${v}"`).join(",")).join("\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
        a.download = `Mau_Danh_Sach_BCH_Chi_Doan_${new Date().getFullYear()}.csv`;
        a.click();
    },

    // =========================================================================
    // TRÌNH BÀY KHOA HỌC DẠNG BẢNG (MẶC ĐỊNH) CHO TAB 3: TỔ CHỨC & CLB
    // =========================================================================
    toggleExpand(id) {
        if (this.expandedOrgIds.has(id)) this.expandedOrgIds.delete(id);
        else this.expandedOrgIds.add(id);
        ToChucApp.renderActiveContent();
    },

    setViewMode(mode) {
        this.viewMode = mode;
        ToChucApp.renderActiveContent();
    },

    renderScientificTable(container) {
        const q = ToChucStage2.searchQuery.trim().toLowerCase();
        const filtered = ToChucStage2.units.filter(u => {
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
        });

        const activeUnits = ToChucStage2.units.filter(u => u.status === "Đang hoạt động");
        const totalBch = activeUnits.reduce((s, u) => s + ((u.board_members || []).length), 0);
        const totalMembers = activeUnits.reduce((s, u) => s + (parseInt(u.member_count, 10) || 0), 0);
        const alertCount = ToChucStage2.units.filter(u => {
            const a = ToChucStage2.getTermAlert(u);
            return (a && (a.level === "soon" || a.level === "overdue")) || ToChucStage2.hasMissingHead(u);
        }).length;
        const isLead = ToChucApp.canLeadAction();

        const rowsHtml = filtered.length === 0
            ? `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-400 italic">Chưa có Tổ chức Đoàn hoặc CLB nào khớp bộ lọc. Bấm <strong>Nhập DS từ File</strong> hoặc <strong>+ Thêm tổ chức / CLB</strong>.</td></tr>`
            : filtered.map((u, idx) => {
                const meta = ToChucStage2.ORG_TYPES[u.org_type] || ToChucStage2.ORG_TYPES["chi-doan-hv"];
                const board = Array.isArray(u.board_members) ? u.board_members : [];
                const head = board.find(m => /bí thư|chủ nhiệm/i.test(m.role) && !/phó/i.test(m.role)) || board[0];
                const deputy = board.find(m => /phó/i.test(m.role));
                const othersCount = Math.max(0, board.length - (head ? 1 : 0) - (deputy ? 1 : 0));
                const isExpanded = this.expandedOrgIds.has(u.id);
                const alert = ToChucStage2.getTermAlert(u);

                return `
                <tr class="hover:bg-slate-50/90 border-b border-slate-100 transition align-top">
                    <td class="py-2.5 px-2.5 text-center text-xs font-bold text-slate-400">${idx + 1}</td>
                    <td class="py-2.5 px-3">
                        <div class="font-black text-xs text-slate-800">${this.esc(u.name)}</div>
                        <div class="flex flex-wrap items-center gap-1.5 mt-1">
                            <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${meta.badge}">${meta.label}</span>
                            ${u.parent_name ? `<span class="text-[10px] text-slate-500">${this.esc(u.parent_name)}</span>` : ""}
                        </div>
                    </td>
                    <td class="py-2.5 px-3">
                        ${head
                            ? `<div class="text-xs font-extrabold text-slate-800">${this.esc(head.fullName)}</div>
                               <div class="text-[10px] text-[#0F766E] font-semibold">${this.esc(head.role)}${head.phone ? ` • ${this.esc(head.phone)}` : ""}</div>`
                            : `<span class="text-[11px] text-amber-700 font-bold"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Chưa có ${meta.headRole}</span>`}
                    </td>
                    <td class="py-2.5 px-3">
                        ${board.length === 0
                            ? `<span class="text-[11px] text-slate-400 italic">Chưa nhập BCH</span>`
                            : `<div class="text-xs text-slate-700">
                                ${deputy ? `<div><span class="text-[10px] font-bold text-slate-500">${this.esc(deputy.role)}:</span> <span class="font-semibold">${this.esc(deputy.fullName)}</span></div>` : ""}
                                <button type="button" onclick="ToChucStage2Import.toggleExpand('${u.id}')" class="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#005BAA] hover:underline">
                                    <i class="fa-solid ${isExpanded ? "fa-chevron-up" : "fa-users"} text-[10px]"></i>
                                    ${isExpanded ? "Thu gọn" : `Xem đủ ${board.length} đ/c BCH${othersCount ? ` (+${othersCount} UV)` : ""}`}
                                </button>
                                ${isExpanded ? `
                                    <ul class="mt-1.5 p-2 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-[11px]">
                                        ${board.map((m, mi) => `<li><strong>${mi + 1}. ${this.esc(m.role)}:</strong> ${this.esc(m.fullName)}${m.phone ? ` <span class="text-slate-400">(${this.esc(m.phone)})</span>` : ""}</li>`).join("")}
                                    </ul>` : ""}
                               </div>`}
                    </td>
                    <td class="py-2.5 px-3 whitespace-nowrap">
                        ${u.decision_no ? `<span class="inline-block font-mono text-[11px] font-black text-[#005BAA] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">${this.esc(u.decision_no)}</span>` : `<span class="text-[11px] text-slate-300">—</span>`}
                        ${u.term_label ? `<div class="text-[10px] font-semibold text-slate-600 mt-0.5">NK: ${this.esc(u.term_label)}</div>` : ""}
                        ${(alert && (alert.level === "overdue" || alert.level === "soon")) ? `<div class="text-[10px] font-bold ${alert.level === "overdue" ? "text-rose-600" : "text-amber-600"} mt-0.5">${alert.text}</div>` : ""}
                    </td>
                    <td class="py-2.5 px-2.5 text-center font-mono text-xs font-bold text-slate-700">${u.member_count || 0}</td>
                    <td class="py-2.5 px-3 text-right whitespace-nowrap">
                        <div class="inline-flex items-center gap-1">
                            ${isLead ? `<button onclick="ToChucStage2.openDecisionModal('${u.id}', 'kien-toan')" title="Ban hành QĐ Kiện toàn" class="px-2 py-1 rounded-lg bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-[10px] font-extrabold">Ra QĐ</button>` : ""}
                            <button onclick="ToChucStage2.exportDecisionWord('${u.id}')" title="Xuất QĐ Word" class="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"><i class="fa-solid fa-file-word"></i></button>
                            <button onclick="ToChucStage2.openHistoryModal('${u.id}')" title="Lịch sử kiện toàn" class="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"><i class="fa-solid fa-clock-rotate-left"></i></button>
                            <button onclick="ToChucStage2.openOrgModal('${u.id}')" title="Sửa đơn vị & BCH" class="p-1.5 rounded-lg text-[#005BAA] hover:bg-blue-50"><i class="fa-solid fa-pen-to-square"></i></button>
                            <button onclick="ToChucStage2.handleSoftDeleteOrg('${u.id}')" title="Xóa vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                        </div>
                    </td>
                </tr>`;
            }).join("");

        container.innerHTML = `
        <div class="space-y-3.5">
            <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs">
                <div class="flex flex-wrap items-center gap-3">
                    <span><strong class="text-[#0F766E]">${activeUnits.length}</strong> tổ chức/CLB</span>
                    <span class="text-slate-300">|</span>
                    <span>Cán bộ BCH: <strong class="text-[#005BAA]">${totalBch}</strong> đ/c</span>
                    <span class="text-slate-300">|</span>
                    <span>Quân số: <strong class="text-slate-800">${totalMembers.toLocaleString("vi-VN")}</strong> ĐV/TV</span>
                    <span class="text-slate-300">|</span>
                    <span class="${alertCount > 0 ? "text-amber-700 font-bold" : "text-emerald-700 font-semibold"}">${alertCount} đơn vị cần kiện toàn</span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    <div class="inline-flex rounded-xl border border-slate-300 bg-white p-0.5 text-[11px] font-bold">
                        <button onclick="ToChucStage2Import.setViewMode('table')" class="px-2.5 py-1 rounded-lg bg-[#0F766E] text-white"><i class="fa-solid fa-table-list mr-1"></i>Bảng</button>
                        <button onclick="ToChucStage2Import.setViewMode('card')" class="px-2.5 py-1 rounded-lg text-slate-600 hover:bg-slate-100"><i class="fa-solid fa-grip mr-1"></i>Thẻ</button>
                    </div>
                    <button onclick="ToChucStage2Import.openModal()" class="px-3 py-1.5 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-extrabold">
                        <i class="fa-solid fa-file-import mr-1"></i>Nhập DS từ File
                    </button>
                    <button onclick="ToChucStage2.openOrgModal()" class="px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0B5A54] text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-plus mr-1"></i>Thêm tổ chức
                    </button>
                </div>
            </div>

            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                    ${[
                        { id: "all", label: `Tất cả (${ToChucStage2.units.length})` },
                        { id: "lien-chi-doan", label: "Liên chi đoàn" },
                        { id: "chi-doan-hv", label: "Chi đoàn Học viên" },
                        { id: "chi-doan-cb", label: "Chi đoàn Cán bộ" },
                        { id: "clb", label: "CLB trực thuộc" },
                        { id: "expiring", label: `Cần kiện toàn (${alertCount})` }
                    ].map(f => `
                        <button onclick="ToChucStage2.filterType = '${f.id}'; ToChucApp.renderActiveContent()"
                                class="px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${ToChucStage2.filterType === f.id ? "bg-[#0F766E] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">${f.label}</button>
                    `).join("")}
                </div>
                <div class="relative w-full sm:w-64">
                    <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-3 top-1/2 -translate-y-1/2"></i>
                    <input type="text" value="${this.esc(ToChucStage2.searchQuery)}" oninput="ToChucStage2.searchQuery = this.value; ToChucApp.renderActiveContent()" placeholder="Tìm Chi đoàn, Bí thư, số QĐ..." class="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#0F766E]/30">
                </div>
            </div>

            <div class="overflow-x-auto border border-slate-200 rounded-xl">
                <table class="w-full text-left border-collapse">
                    <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                        <tr>
                            <th class="py-2.5 px-2.5 w-10 text-center">STT</th>
                            <th class="py-2.5 px-3">Tổ chức Đoàn / CLB</th>
                            <th class="py-2.5 px-3">Bí thư / Chủ nhiệm</th>
                            <th class="py-2.5 px-3">Ban Chấp hành / BCN</th>
                            <th class="py-2.5 px-3">Số QĐ & Nhiệm kỳ</th>
                            <th class="py-2.5 px-2.5 text-center w-16">Quân số</th>
                            <th class="py-2.5 px-3 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        </div>`;
    },

    install() {
        if (this._installed || typeof ToChucStage2 === "undefined") return;
        this._installed = true;

        const origRenderOrgTab = ToChucStage2.renderOrgTab;
        ToChucStage2.renderOrgTab = function (container) {
            if (ToChucStage2Import.viewMode === "table") {
                ToChucStage2Import.renderScientificTable(container);
                return;
            }
            origRenderOrgTab.call(this, container);
            const addBtn = container.querySelector('button[onclick="ToChucStage2.openOrgModal()"]');
            if (addBtn && !document.getElementById("tc-btn-import-org")) {
                const wrap = document.createElement("div");
                wrap.className = "flex flex-wrap items-center gap-1.5";
                wrap.innerHTML = `
                    <div class="inline-flex rounded-xl border border-slate-300 bg-white p-0.5 text-[11px] font-bold">
                        <button onclick="ToChucStage2Import.setViewMode('table')" class="px-2.5 py-1 rounded-lg text-slate-600 hover:bg-slate-100"><i class="fa-solid fa-table-list mr-1"></i>Bảng</button>
                        <button onclick="ToChucStage2Import.setViewMode('card')" class="px-2.5 py-1 rounded-lg bg-[#0F766E] text-white"><i class="fa-solid fa-grip mr-1"></i>Thẻ</button>
                    </div>
                    <button id="tc-btn-import-org" onclick="ToChucStage2Import.openModal()" class="px-3 py-1.5 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-xs font-extrabold">
                        <i class="fa-solid fa-file-import mr-1"></i>Nhập DS từ File
                    </button>`;
                addBtn.parentNode.insertBefore(wrap, addBtn);
                wrap.appendChild(addBtn);
            }
        };
    }
};

ToChucStage2Import.install();