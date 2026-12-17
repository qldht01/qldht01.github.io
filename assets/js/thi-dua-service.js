/* ==========================================================================
   LỚP DỊCH VỤ DỮ LIỆU - BỘ PHẬN THI ĐUA, KHEN THƯỞNG (CHẶNG 1)
   File: assets/js/thi-dua-service.js
   ========================================================================== */

const ThiDuaService = {
    CRITERIA_GROUPS: [
        "Tuyên truyền, giáo dục chính trị tư tưởng",
        "Phong trào hành động cách mạng & Cuộc thi",
        "Xây dựng tổ chức Đoàn & Phát triển Đảng",
        "Chế độ thông tin, báo cáo & Đoàn phí",
        "Điểm thưởng đột xuất / Kỷ luật điều lệnh"
    ],

    UNIT_GROUPS: [
        "Liên chi đoàn",
        "Chi đoàn Học viên",
        "Chi đoàn Cán bộ",
        "Câu lạc bộ",
        "Khác"
    ],

    ORG_TYPE_LABEL: {
        "lien-chi-doan": "Liên chi đoàn",
        "chi-doan-hv": "Chi đoàn Học viên",
        "chi-doan-cb": "Chi đoàn Cán bộ",
        "clb": "Câu lạc bộ"
    },

    PERIOD_TYPES: ["Tháng", "Học kỳ", "Năm học", "Đợt cao điểm"],

    CAMPAIGN_TYPES: ["Định kỳ", "Chuyên đề", "Đột xuất", "Tổng kết năm học"],

    AWARD_LEVELS: [
        "Đoàn Học viện",
        "Giám đốc Học viện",
        "Ban Thanh niên CAND / Bộ Công an",
        "Trung ương Đoàn",
        "Cấp khác"
    ],

    AWARD_FORMS: [
        "Giấy khen BCH Đoàn Học viện",
        "Giấy khen Giám đốc Học viện",
        "Bằng khen Bộ Công an",
        "Bằng khen Trung ương Đoàn",
        "Giấy chứng nhận Danh hiệu",
        "Biểu dương / Ghi sổ vàng"
    ],

    NOMINEE_STATUSES: ["Tiếp nhận", "Đủ điều kiện", "Đã duyệt", "Không đạt"],

    todayISO() {
        if (typeof formatISO === "function") return formatISO(new Date());
        const d = new Date();
        const pad = n => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    },

    _getConfig() {
        const url = (typeof DataService !== "undefined" && (DataService._sbUrl || DataService.sbUrl)) || "";
        const key = (typeof DataService !== "undefined" && (DataService._sbKey || DataService.sbKey)) || "";
        if (!url || !key) {
            throw new Error("Không tìm thấy cấu hình kết nối Supabase (_sbUrl / _sbKey) trong data-service.js.");
        }
        return { url: url.replace(/\/$/, ""), key };
    },

    async _request(path, options = {}) {
        const { url, key } = this._getConfig();
        const headers = {
            "apikey": key,
            "Authorization": `Bearer ${key}`,
            "Content-Type": "application/json",
            ...(options.headers || {})
        };
        const res = await fetch(`${url}/rest/v1/${path}`, { ...options, headers });
        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`Supabase (${res.status}): ${errText}`);
        }
        if (res.status === 204) return null;
        const text = await res.text();
        return text ? JSON.parse(text) : null;
    },

    // =========================================================================
    // 1. LIÊN THÔNG ĐƠN VỊ TỪ BỘ PHẬN TỔ CHỨC CÁN BỘ (tc_org_units)
    // =========================================================================
    async fetchOrgUnitsFromToChuc() {
        try {
            const rows = (await this._request("tc_org_units?select=id,org_type,name,parent_name,status,member_count&deleted_at=is.null&order=org_type.asc,name.asc")) || [];
            return rows.map(u => ({
                id: u.id,
                name: (u.name || "").trim(),
                unit_group: this.ORG_TYPE_LABEL[u.org_type] || "Khác",
                parent_name: u.parent_name || "",
                status: u.status || "Đang hoạt động",
                member_count: u.member_count || 0
            })).filter(u => u.name && u.status !== "Đã giải thể");
        } catch (err) {
            console.warn("Không kéo được danh sách đơn vị từ tc_org_units:", err.message);
            return [];
        }
    },

    // =========================================================================
    // 2. ĐỢT CHẤM ĐIỂM THI ĐUA & NHẬT KÝ CỘNG/TRỪ ĐIỂM
    // =========================================================================
    async fetchScorePeriods(includeDeleted = true) {
        const filter = includeDeleted ? "" : "&deleted_at=is.null";
        return (await this._request(`td_score_periods?select=*${filter}&order=created_at.desc`)) || [];
    },

    async createScorePeriod(payload, currentUser) {
        const body = {
            name: (payload.name || "").trim(),
            period_type: payload.period_type || "Tháng",
            base_score: Number(payload.base_score ?? 100),
            start_date: payload.start_date || null,
            end_date: payload.end_date || null,
            status: payload.status || "Đang chấm",
            note: (payload.note || "").trim(),
            created_by: currentUser?.fullName || "Cán bộ Thi đua"
        };
        const rows = await this._request("td_score_periods", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async updateScorePeriod(id, payload) {
        const rows = await this._request(`td_score_periods?id=eq.${id}`, {
            method: "PATCH",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify({ ...payload, updated_at: new Date().toISOString() })
        });
        return rows?.[0] || null;
    },

    async fetchScoreEntries(includeDeleted = true) {
        const filter = includeDeleted ? "" : "&deleted_at=is.null";
        return (await this._request(`td_score_entries?select=*${filter}&order=entry_date.desc,created_at.desc`)) || [];
    },

    async createScoreEntriesBatch(items, currentUser) {
        const actor = currentUser?.fullName || "Cán bộ Thi đua";
        const body = items.map(it => ({
            period_id: it.period_id,
            unit_name: (it.unit_name || "").trim(),
            unit_group: it.unit_group || "Chi đoàn Học viên",
            criteria_group: it.criteria_group || this.CRITERIA_GROUPS[1],
            entry_type: it.entry_type === "tru" ? "tru" : "cong",
            points: Math.abs(Number(it.points || 0)),
            reason: (it.reason || "").trim(),
            entry_date: it.entry_date || this.todayISO(),
            created_by: actor
        }));
        const rows = await this._request("td_score_entries", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows || [];
    },

    async updateScoreEntry(id, payload) {
        const body = {
            unit_name: (payload.unit_name || "").trim(),
            unit_group: payload.unit_group || "Chi đoàn Học viên",
            criteria_group: payload.criteria_group || this.CRITERIA_GROUPS[1],
            entry_type: payload.entry_type === "tru" ? "tru" : "cong",
            points: Math.abs(Number(payload.points || 0)),
            reason: (payload.reason || "").trim(),
            entry_date: payload.entry_date || this.todayISO()
        };
        const rows = await this._request(`td_score_entries?id=eq.${id}`, {
            method: "PATCH",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    // =========================================================================
    // 3. ĐỢT & HỒ SƠ KHEN THƯỞNG
    // =========================================================================
    async fetchAwardCampaigns(includeDeleted = true) {
        const filter = includeDeleted ? "" : "&deleted_at=is.null";
        return (await this._request(`td_award_campaigns?select=*${filter}&order=created_at.desc`)) || [];
    },

    async createAwardCampaign(payload, currentUser) {
        const body = {
            name: (payload.name || "").trim(),
            campaign_type: payload.campaign_type || "Định kỳ",
            award_level: payload.award_level || "Đoàn Học viện",
            award_date: payload.award_date || null,
            decision_no: (payload.decision_no || "").trim(),
            decision_date: payload.decision_date || null,
            signer: (payload.signer || "Bí thư Đoàn Học viện").trim(),
            status: payload.status || "Đang tiếp nhận",
            note: (payload.note || "").trim(),
            created_by: currentUser?.fullName || "Cán bộ Thi đua"
        };
        const rows = await this._request("td_award_campaigns", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async updateAwardCampaign(id, payload) {
        const rows = await this._request(`td_award_campaigns?id=eq.${id}`, {
            method: "PATCH",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify({ ...payload, updated_at: new Date().toISOString() })
        });
        return rows?.[0] || null;
    },

    async fetchAwardNominees(includeDeleted = true) {
        const filter = includeDeleted ? "" : "&deleted_at=is.null";
        return (await this._request(`td_award_nominees?select=*${filter}&order=created_at.desc`)) || [];
    },

    async createAwardNomineesBatch(items, currentUser) {
        const actor = currentUser?.fullName || "Cán bộ Thi đua";
        const body = items.map(it => ({
            campaign_id: it.campaign_id,
            target_type: it.target_type === "tap-the" ? "tap-the" : "ca-nhan",
            full_name: (it.full_name || "").trim(),
            unit_name: (it.unit_name || "").trim(),
            position_title: (it.position_title || "").trim(),
            award_form: (it.award_form || this.AWARD_FORMS[0]).trim(),
            award_level: (it.award_level || this.AWARD_LEVELS[0]).trim(),
            achievement: (it.achievement || "").trim(),
            status: it.status || "Tiếp nhận",
            decision_no: (it.decision_no || "").trim(),
            note: (it.note || "").trim(),
            created_by: actor
        }));
        const out = [];
        for (let i = 0; i < body.length; i += 50) {
            const chunk = body.slice(i, i + 50);
            const rows = await this._request("td_award_nominees", {
                method: "POST",
                headers: { "Prefer": "return=representation" },
                body: JSON.stringify(chunk)
            });
            if (rows) out.push(...rows);
        }
        return out;
    },

    async updateAwardNominee(id, payload) {
        const rows = await this._request(`td_award_nominees?id=eq.${id}`, {
            method: "PATCH",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify({ ...payload, updated_at: new Date().toISOString() })
        });
        return rows?.[0] || null;
    },

    async batchUpdateStatus(tableName, ids, status) {
        const nowIso = new Date().toISOString();
        for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            await this._request(`${tableName}?id=in.(${chunk.join(",")})`, {
                method: "PATCH",
                body: JSON.stringify({ status, updated_at: nowIso })
            });
        }
    },

    // =========================================================================
    // 4. XÓA MỀM / KHÔI PHỤC / XÓA VĨNH VIỄN HÀNG LOẠT
    // =========================================================================
    async batchSoftDelete(tableName, ids, currentUser) {
        const actor = currentUser?.fullName || "Cán bộ Thi đua";
        const nowIso = new Date().toISOString();
        for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            await this._request(`${tableName}?id=in.(${chunk.join(",")})`, {
                method: "PATCH",
                body: JSON.stringify({ deleted_at: nowIso, deleted_by: actor })
            });
        }
    },

    async batchRestore(tableName, ids) {
        for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            await this._request(`${tableName}?id=in.(${chunk.join(",")})`, {
                method: "PATCH",
                body: JSON.stringify({ deleted_at: null, deleted_by: null })
            });
        }
    },

    async batchHardDelete(tableName, ids) {
        for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            await this._request(`${tableName}?id=in.(${chunk.join(",")})`, {
                method: "DELETE"
            });
        }
    },

    // =========================================================================
    // 5. CẤP SỐ QUYẾT ĐỊNH NỐI TIẾP SỔ CHUNG (tc_decisions -QĐ/ĐTN)
    // =========================================================================
    async getNextDecisionSymbol(yearNum) {
        const suffix = "-QĐ/ĐTN";
        let rows = [];
        try {
            rows = (await this._request(`tc_decisions?select=seq_no,doc_symbol&year_num=eq.${yearNum}`)) || [];
        } catch (err) {
            console.warn("Không đọc được tc_decisions:", err.message);
            return { year_num: yearNum, hasManualSeed: false, maxSeq: 0, nextSeq: 0, suffix, doc_symbol: "" };
        }
        let maxSeq = 0;
        rows.forEach(r => {
            const sym = (r.doc_symbol || "").toUpperCase();
            if (sym.endsWith(suffix.toUpperCase()) || sym.includes("-QĐ/")) {
                const parsed = parseInt(r.seq_no, 10) || parseInt((r.doc_symbol || "").match(/\d+/)?.[0] || "0", 10);
                if (parsed > maxSeq) maxSeq = parsed;
            }
        });
        if (maxSeq === 0) {
            return { year_num: yearNum, hasManualSeed: false, maxSeq: 0, nextSeq: 0, suffix, doc_symbol: "" };
        }
        const nextSeq = maxSeq + 1;
        return {
            year_num: yearNum,
            hasManualSeed: true,
            maxSeq,
            nextSeq,
            suffix,
            doc_symbol: `${String(nextSeq).padStart(2, "0")}${suffix}`
        };
    },

    async issueDecisionForCampaign(campaign, approvedNominees, customSymbol, issueDate, signer, currentUser) {
        const sym = (customSymbol || "").trim();
        if (!sym) throw new Error("Vui lòng nhập Số Quyết định khớp với Sổ Quyết định chung.");
        const useDate = issueDate || this.todayISO();
        const yearNum = parseInt(useDate.slice(0, 4), 10) || new Date().getFullYear();
        const numMatch = sym.match(/\d+/);
        const seqNo = numMatch ? parseInt(numMatch[0], 10) : 1;

        // Kiểm tra trùng số trong tc_decisions cùng năm
        const existing = (await this._request(`tc_decisions?select=id,doc_symbol&year_num=eq.${yearNum}&deleted_at=is.null`)) || [];
        const isDup = existing.some(r => (r.doc_symbol || "").trim().toUpperCase() === sym.toUpperCase());
        if (isDup) {
            throw new Error(`Số Quyết định "${sym}" đã tồn tại trong Sổ Quyết định năm ${yearNum}. Vui lòng kiểm tra lại!`);
        }

        const tapTheCount = approvedNominees.filter(n => n.target_type === "tap-the").length;
        const caNhanCount = approvedNominees.filter(n => n.target_type === "ca-nhan").length;

        // 1. Ghi đồng bộ vào Sổ Quyết định chung tc_decisions
        await this._request("tc_decisions", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify({
                year_num: yearNum,
                seq_no: seqNo,
                doc_symbol: sym,
                doc_group: "khen-thuong",
                title: `Quyết định khen thưởng: ${campaign.name}`,
                related_unit: `${tapTheCount} tập thể, ${caNhanCount} cá nhân`,
                issue_date: useDate,
                signer: signer || "Bí thư Đoàn Học viện",
                note: `Cấp nối tiếp tự động từ Bộ phận Thi đua, khen thưởng (${campaign.award_level}).`,
                created_by: currentUser?.fullName || "Cán bộ Thi đua"
            })
        });

        // 2. Cập nhật Đợt khen thưởng
        await this.updateAwardCampaign(campaign.id, {
            decision_no: sym,
            decision_date: useDate,
            signer: signer || "Bí thư Đoàn Học viện",
            status: "Đã ban hành QĐ"
        });

        // 3. Gắn số QĐ cho toàn bộ hồ sơ đã duyệt / đủ điều kiện được chọn
        const nomineeIds = approvedNominees.map(n => n.id);
        const nowIso = new Date().toISOString();
        for (let i = 0; i < nomineeIds.length; i += 50) {
            const chunk = nomineeIds.slice(i, i + 50);
            await this._request(`td_award_nominees?id=in.(${chunk.join(",")})`, {
                method: "PATCH",
                body: JSON.stringify({
                    status: "Đã duyệt",
                    decision_no: sym,
                    updated_at: nowIso
                })
            });
        }

        return { doc_symbol: sym, issue_date: useDate, count: nomineeIds.length };
    },

    // =========================================================================
    // 6. TÍNH XẾP HẠNG THI ĐUA & PHÂN LOẠI
    // =========================================================================
    getRankClassification(totalScore, baseScore = 100) {
        const s = Number(totalScore || 0);
        if (Number(baseScore) <= 0) {
            if (s >= 80) return { label: "Xuất sắc", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" };
            if (s >= 50) return { label: "Tiên tiến", cls: "bg-blue-100 text-blue-800 border-blue-200" };
            if (s >= 20) return { label: "Hoàn thành", cls: "bg-amber-100 text-amber-800 border-amber-200" };
            return { label: "Cần cố gắng", cls: "bg-rose-100 text-rose-700 border-rose-200" };
        }
        if (s >= 95) return { label: "Xuất sắc", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" };
        if (s >= 85) return { label: "Tiên tiến", cls: "bg-blue-100 text-blue-800 border-blue-200" };
        if (s >= 70) return { label: "Hoàn thành", cls: "bg-amber-100 text-amber-800 border-amber-200" };
        return { label: "Chưa đạt", cls: "bg-rose-100 text-rose-700 border-rose-200" };
    },

    // =========================================================================
    // 7. ĐỌC DANH SÁCH KHEN THƯỞNG TỪ EXCEL / WORD / VĂN BẢN DÁN
    // =========================================================================
    async parseNomineesFile(file) {
        const name = (file.name || "").toLowerCase();
        if (name.endsWith(".xlsx") || name.endsWith(".xls") || name.endsWith(".csv")) {
            if (typeof XLSX === "undefined") throw new Error("Thiếu thư viện đọc Excel (SheetJS). Kiểm tra thẻ <script> trong thi-dua.html.");
            const buf = await file.arrayBuffer();
            const wb = XLSX.read(buf, { type: "array" });
            const sheet = wb.Sheets[wb.SheetNames[0]];
            const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
            return this.parseNomineeMatrix(matrix);
        }
        if (name.endsWith(".docx")) {
            if (typeof mammoth === "undefined") throw new Error("Thiếu thư viện đọc Word (mammoth.js).");
            const buf = await file.arrayBuffer();
            const res = await mammoth.convertToHtml({ arrayBuffer: buf });
            const div = document.createElement("div");
            div.innerHTML = res.value || "";
            const tables = [...div.querySelectorAll("table")];
            if (tables.length > 0) {
                const matrix = [];
                tables.forEach(tbl => {
                    [...tbl.querySelectorAll("tr")].forEach(tr => {
                        matrix.push([...tr.querySelectorAll("th,td")].map(td => td.textContent.replace(/\s+/g, " ").trim()));
                    });
                });
                return this.parseNomineeMatrix(matrix);
            }
            const lines = (div.textContent || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
            return this.parseNomineePastedText(lines.join("\n"));
        }
        throw new Error("Định dạng chưa hỗ trợ. Vui lòng dùng tệp .xlsx, .xls, .csv hoặc .docx (hoặc copy dán trực tiếp).");
    },

    parseNomineePastedText(rawText) {
        const lines = String(rawText || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const matrix = lines.map(line => line.includes("\t") ? line.split("\t").map(s => s.trim()) : line.split("|").map(s => s.trim()));
        return this.parseNomineeMatrix(matrix);
    },

    parseNomineeMatrix(matrix) {
        const cleanRows = (matrix || [])
            .map(row => (Array.isArray(row) ? row : []).map(c => String(c ?? "").trim()))
            .filter(row => row.some(c => c !== ""));

        if (!cleanRows.length) return [];

        // Tìm dòng tiêu đề
        let headerIdx = -1;
        for (let i = 0; i < Math.min(cleanRows.length, 8); i++) {
            const joined = cleanRows[i].join(" ").toLowerCase();
            if (joined.includes("họ") || joined.includes("tên") || joined.includes("tập thể") || joined.includes("đơn vị")) {
                headerIdx = i;
                break;
            }
        }

        const colMap = { name: -1, unit: -1, pos: -1, type: -1, form: -1, level: -1, ach: -1 };
        if (headerIdx >= 0) {
            cleanRows[headerIdx].forEach((h, idx) => {
                const s = h.toLowerCase();
                if (colMap.name === -1 && (s.includes("họ và tên") || s.includes("họ tên") || s.includes("cá nhân") || s.includes("tập thể") || s === "tên")) colMap.name = idx;
                else if (colMap.unit === -1 && (s.includes("đơn vị") || s.includes("chi đoàn") || s.includes("lớp") || s.includes("khóa"))) colMap.unit = idx;
                else if (colMap.pos === -1 && (s.includes("chức vụ") || s.includes("cấp bậc") || s.includes("vai trò"))) colMap.pos = idx;
                else if (colMap.type === -1 && (s.includes("đối tượng") || s.includes("loại"))) colMap.type = idx;
                else if (colMap.form === -1 && (s.includes("hình thức") || s.includes("khen thưởng") || s.includes("giấy khen"))) colMap.form = idx;
                else if (colMap.level === -1 && s.includes("cấp")) colMap.level = idx;
                else if (colMap.ach === -1 && (s.includes("thành tích") || s.includes("lý do") || s.includes("nội dung"))) colMap.ach = idx;
            });
        }

        const startIdx = headerIdx >= 0 ? headerIdx + 1 : 0;
        const result = [];
        for (let i = startIdx; i < cleanRows.length; i++) {
            const r = cleanRows[i];
            // Nếu không tìm thấy header, tự đoán: nếu cột 0 là số STT thì cột 1 là tên
            let nameIdx = colMap.name;
            let unitIdx = colMap.unit;
            let posIdx = colMap.pos;
            let formIdx = colMap.form;
            let achIdx = colMap.ach;

            if (nameIdx === -1) {
                const firstIsNum = /^\d+\.?$/.test(r[0] || "");
                nameIdx = firstIsNum ? 1 : 0;
                if (unitIdx === -1) unitIdx = nameIdx + 1;
                if (posIdx === -1) posIdx = nameIdx + 2;
                if (formIdx === -1) formIdx = nameIdx + 3;
                if (achIdx === -1) achIdx = nameIdx + 4;
            }

            const fullName = (r[nameIdx] || "").trim();
            if (!fullName || /^(stt|tt|i\.|ii\.|tổng)/i.test(fullName)) continue;

            const rawType = (colMap.type >= 0 ? (r[colMap.type] || "") : "").toLowerCase();
            const isGroup = rawType.includes("tập thể")
                || /^(chi đoàn|liên chi đoàn|câu lạc bộ|clb|đội|ban|tập thể)/i.test(fullName);

            result.push({
                target_type: isGroup ? "tap-the" : "ca-nhan",
                full_name: fullName,
                unit_name: (unitIdx >= 0 ? r[unitIdx] : "") || (isGroup ? fullName : ""),
                position_title: (posIdx >= 0 ? r[posIdx] : "") || "",
                award_form: (formIdx >= 0 && r[formIdx]) ? r[formIdx] : this.AWARD_FORMS[0],
                award_level: (colMap.level >= 0 && r[colMap.level]) ? r[colMap.level] : this.AWARD_LEVELS[0],
                achievement: (achIdx >= 0 ? r[achIdx] : "") || ""
            });
        }
        return result;
    },

    // =========================================================================
    // 8. XUẤT EXCEL (CSV UTF-8) & XUẤT WORD (.DOC) CHUẨN THỂ THỨC ĐOÀN HV ANND
    // =========================================================================
    exportCSV(headers, rows, filePrefix) {
        const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
        const csv = "\uFEFF" + [headers.map(esc).join(","), ...rows.map(r => r.map(esc).join(","))].join("\r\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${filePrefix}_${this.todayISO()}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    },

    exportAwardDecisionWord(campaign, nominees) {
        const dStr = campaign.decision_date || campaign.award_date || this.todayISO();
        const [y, m, d] = dStr.split("-");
        const sym = campaign.decision_no || ".....-QĐ/ĐTN";
        const groups = nominees.filter(n => n.target_type === "tap-the");
        const individuals = nominees.filter(n => n.target_type !== "tap-the");
        const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

        const renderRows = list => list.map((n, idx) => `
            <tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td><b>${esc(n.full_name)}</b>${n.position_title ? `<br/><i>(${esc(n.position_title)})</i>` : ""}</td>
                <td>${esc(n.unit_name || "—")}</td>
                <td>${esc(n.award_form || "")}</td>
                <td>${esc(n.achievement || campaign.name)}</td>
            </tr>`).join("");

        const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>Quyết định Khen thưởng</title>
<style>
  @page { size: A4; margin: 2cm 1.5cm 2cm 2.5cm; }
  body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.45; color: #000; }
  table.hdr { width: 100%; border-collapse: collapse; margin-bottom: 12pt; }
  table.hdr td { vertical-align: top; text-align: center; }
  table.list { width: 100%; border-collapse: collapse; margin-top: 8pt; font-size: 12pt; }
  table.list th, table.list td { border: 1px solid #000; padding: 5pt 6pt; vertical-align: top; }
  table.list th { background: #f2f2f2; text-align: center; font-weight: bold; }
  p { margin: 5pt 0; text-align: justify; }
  .indent { text-indent: 28pt; }
  .center { text-align: center; }
  .pb { page-break-before: always; }
</style></head>
<body>
<table class="hdr">
  <tr>
    <td style="width:46%;">
      <div style="font-size:12pt;">ĐOÀN TNCS HỒ CHÍ MINH</div>
      <div style="font-size:12pt;font-weight:bold;">BCH ĐOÀN HỌC VIỆN ANND</div>
      <div style="margin:2pt auto;width:90pt;border-bottom:1px solid #000;"></div>
      <div style="margin-top:6pt;font-size:12pt;">Số: ${esc(sym)}</div>
    </td>
    <td style="width:54%;">
      <div style="font-size:12pt;font-weight:bold;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
      <div style="font-size:13pt;font-weight:bold;">Độc lập - Tự do - Hạnh phúc</div>
      <div style="margin:2pt auto;width:130pt;border-bottom:1px solid #000;"></div>
      <div style="margin-top:6pt;font-style:italic;font-size:12pt;">Hà Nội, ngày ${d || "..."} tháng ${m || "..."} năm ${y || "...."}</div>
    </td>
  </tr>
</table>

<p class="center" style="font-size:14pt;font-weight:bold;margin-top:14pt;">QUYẾT ĐỊNH</p>
<p class="center" style="font-weight:bold;margin-bottom:10pt;">Về việc khen thưởng ${esc(campaign.name)}</p>
<div style="margin:0 auto 12pt auto;width:120pt;border-bottom:1px solid #000;"></div>

<p class="center" style="font-weight:bold;">BAN THƯỜNG VỤ ĐOÀN HỌC VIỆN AN NINH NHÂN DÂN</p>

<p class="indent"><i>Căn cứ Điều lệ Đoàn TNCS Hồ Chí Minh và Quy chế thi đua, khen thưởng của Đoàn Thanh niên Học viện An ninh nhân dân;</i></p>
<p class="indent"><i>Căn cứ kết quả thẩm định hồ sơ và đề nghị của Bộ phận Thi đua, khen thưởng Văn phòng Đoàn Học viện,</i></p>

<p class="center" style="font-weight:bold;margin:10pt 0;">QUYẾT ĐỊNH:</p>

<p class="indent"><b>Điều 1.</b> Khen thưởng cho <b>${groups.length} tập thể</b> và <b>${individuals.length} cá nhân</b> đã có thành tích xuất sắc trong ${esc(campaign.name)} <i>(có danh sách chi tiết kèm theo)</i>.</p>
<p class="indent"><b>Điều 2.</b> Các tập thể, cá nhân có tên tại Điều 1 được tặng Giấy khen của Ban Chấp hành Đoàn Học viện An ninh nhân dân và mức thưởng theo quy định hiện hành.</p>
<p class="indent"><b>Điều 3.</b> Văn phòng Đoàn Học viện, Ban Chấp hành các Liên chi đoàn, Chi đoàn, Câu lạc bộ trực thuộc và các tập thể, cá nhân có tên tại Điều 1 chịu trách nhiệm thi hành Quyết định này./.</p>

<table style="width:100%;margin-top:18pt;border-collapse:collapse;">
  <tr>
    <td style="width:50%;vertical-align:top;font-size:11pt;">
      <b><i>Nơi nhận:</i></b><br/>
      - Đảng ủy, Ban Giám đốc HV (để b/c);<br/>
      - Như Điều 3 (để t/h);<br/>
      - Lưu: VPĐ, TĐKT.
    </td>
    <td style="width:50%;vertical-align:top;text-align:center;">
      <b>TM. BAN THƯỜNG VỤ ĐOÀN HỌC VIỆN</b><br/>
      <b>${esc((campaign.signer || "BÍ THƯ").toUpperCase())}</b><br/><br/><br/><br/>
      <i>(Ký, ghi rõ họ tên và đóng dấu)</i>
    </td>
  </tr>
</table>

<div class="pb"></div>
<p class="center" style="font-weight:bold;font-size:13pt;">DANH SÁCH TẬP THỂ, CÁ NHÂN ĐƯỢC KHEN THƯỞNG</p>
<p class="center" style="font-style:italic;font-size:12pt;">(Kèm theo Quyết định số ${esc(sym)} ngày ${d || "..."}/${m || "..."}/${y || "...."} của BTV Đoàn Học viện ANND)</p>

${groups.length ? `
<p style="font-weight:bold;margin-top:10pt;">I. TẬP THỂ (${groups.length} tập thể)</p>
<table class="list">
  <thead><tr><th style="width:6%;">STT</th><th style="width:28%;">Tên tập thể</th><th style="width:18%;">Khối / Trực thuộc</th><th style="width:22%;">Hình thức khen</th><th style="width:26%;">Thành tích</th></tr></thead>
  <tbody>${renderRows(groups)}</tbody>
</table>` : ""}

${individuals.length ? `
<p style="font-weight:bold;margin-top:12pt;">${groups.length ? "II" : "I"}. CÁ NHÂN (${individuals.length} cá nhân)</p>
<table class="list">
  <thead><tr><th style="width:6%;">STT</th><th style="width:26%;">Họ và tên / Chức vụ</th><th style="width:18%;">Đơn vị / Chi đoàn</th><th style="width:22%;">Hình thức khen</th><th style="width:28%;">Thành tích</th></tr></thead>
  <tbody>${renderRows(individuals)}</tbody>
</table>` : ""}

<p style="margin-top:10pt;font-style:italic;">Tổng số danh sách gồm: ${groups.length} tập thể và ${individuals.length} cá nhân./.</p>
</body></html>`;

        const blob = new Blob(["\uFEFF", html], { type: "application/msword;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `QD_KhenThuong_${this.todayISO()}.doc`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    },

    exportRankingWord(period, rankings) {
        const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const dStr = this.todayISO();
        const [y, m, d] = dStr.split("-");
        const rowsHtml = rankings.map((r, idx) => `
            <tr>
                <td style="text-align:center;font-weight:bold;">${idx + 1}</td>
                <td><b>${esc(r.unit_name)}</b></td>
                <td>${esc(r.unit_group)}</td>
                <td style="text-align:center;">${r.base}</td>
                <td style="text-align:center;color:#047857;">+${r.bonus}</td>
                <td style="text-align:center;color:#be123c;">-${r.penalty}</td>
                <td style="text-align:center;font-weight:bold;">${r.total}</td>
                <td style="text-align:center;">${esc(r.rankInfo.label)}</td>
            </tr>`).join("");

        const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>Bảng xếp hạng Thi đua</title>
<style>
  @page { size: A4; margin: 2cm 1.5cm 2cm 2cm; }
  body { font-family: "Times New Roman", serif; font-size: 12.5pt; color: #000; }
  table.list { width: 100%; border-collapse: collapse; margin-top: 10pt; font-size: 11.5pt; }
  table.list th, table.list td { border: 1px solid #000; padding: 5pt; }
  table.list th { background: #fef3c7; text-align: center; }
</style></head>
<body>
  <div style="text-align:center;font-weight:bold;">ĐOÀN TNCS HỒ CHÍ MINH HỌC VIỆN AN NINH NHÂN DÂN</div>
  <div style="text-align:center;font-size:14pt;font-weight:bold;margin-top:8pt;">BẢNG TỔNG HỢP CHẤM ĐIỂM &amp; XẾP HẠNG THI ĐUA</div>
  <div style="text-align:center;font-style:italic;margin-bottom:10pt;">${esc(period.name)} (${esc(period.period_type)} — Ngày xuất: ${d}/${m}/${y})</div>
  <table class="list">
    <thead>
      <tr>
        <th style="width:6%;">Hạng</th>
        <th style="width:26%;">Đơn vị / Chi đoàn / CLB</th>
        <th style="width:16%;">Khối</th>
        <th style="width:9%;">Gốc</th>
        <th style="width:9%;">Cộng</th>
        <th style="width:9%;">Trừ</th>
        <th style="width:10%;">Tổng điểm</th>
        <th style="width:15%;">Xếp loại</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body></html>`;
        const blob = new Blob(["\uFEFF", html], { type: "application/msword;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `BangXepHang_ThiDua_${dStr}.doc`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    }
};
