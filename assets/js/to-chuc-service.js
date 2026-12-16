/* ==========================================================================
   LỚP DỊCH VỤ DỮ LIỆU - BỘ PHẬN TỔ CHỨC CÁN BỘ (CHẶNG 1)
   File: assets/js/to-chuc-service.js
   ========================================================================== */

const ToChucService = {
    CHECKLIST_TEMPLATES: {
        "ket-nap": [
            { key: "nq_gioi_thieu", label: "Nghị quyết giới thiệu đoàn viên ưu tú vào Đảng" },
            { key: "bc_de_nghi", label: "Báo cáo đề nghị giới thiệu đoàn viên ưu tú xét kết nạp Đảng" },
            { key: "bb_hoi_nghi_cd", label: "Biên bản Hội nghị chi đoàn xét giới thiệu đoàn viên ưu tú kết nạp vào Đảng Cộng sản Việt Nam" },
            { key: "ban_kiem_diem_dv", label: "Bản kiểm điểm Đoàn viên" },
            { key: "bb_kiem_phieu", label: "Biên bản kiểm phiếu tín nhiệm giới thiệu Đoàn viên ưu tú kết nạp Đảng" },
            { key: "thong_ke_ket_qua", label: "Thống kê kết quả công tác, học tập, rèn luyện của Đoàn viên ưu tú đề nghị kết nạp Đảng" }
        ],
        "chuyen-chinh-thuc": [
            { key: "nhan_xet_dvdb", label: "Nhận xét đối với Đoàn viên là đảng viên dự bị" },
            { key: "bb_hoi_nghi_chuyen_dang", label: "Biên bản Hội nghị chi đoàn xét giới thiệu đoàn viên là đảng viên dự bị đề nghị chuyển Đảng chính thức" },
            { key: "ban_kiem_diem_dvdb", label: "Bản kiểm điểm Đoàn viên là đảng viên dự bị" }
        ]
    },
    
    PAPER_STATUSES: [
        "Mới tiếp nhận",
        "Đã trả bổ sung",
        "Đủ điều kiện (Chờ lấy số)",
        "Đã vào số & Trình ký",
        "Đã bàn giao"
    ],

    DOC_SUFFIX_MAP: {
        "NQ": { suffix: "-NQ/ĐTN", label: "Nghị quyết giới thiệu Đảng", group: "phat-trien-dang" },
        "NX": { suffix: "-NX/ĐTN", label: "Nhận xét Chuyển Đảng chính thức", group: "phat-trien-dang" },
        "QD": { suffix: "-QĐ/ĐTN", label: "Quyết định (Kiện toàn / Trưởng thành...)", group: "kien-toan" }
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
    // 1. HỒ SƠ PHÁT TRIỂN ĐẢNG (tc_party_records)
    // =========================================================================
    async fetchPartyRecords(includeDeleted = false) {
        const filter = includeDeleted ? "" : "&deleted_at=is.null";
        return (await this._request(`tc_party_records?select=*${filter}&order=created_at.desc`)) || [];
    },

    async createPartyRecord(payload, currentUser) {
        const body = {
            record_type: payload.record_type || "ket-nap",
            full_name: (payload.full_name || "").trim(),
            unit_name: (payload.unit_name || "").trim(),
            submit_date: payload.submit_date || formatISO(new Date()),
            admission_date: payload.admission_date || null,
            checklist: payload.checklist || {},
            missing_note: (payload.missing_note || "").trim(),
            paper_status: payload.paper_status || "Mới tiếp nhận",
            decision_no: (payload.decision_no || "").trim(),
            decision_date: payload.decision_date || null,
            note: (payload.note || "").trim(),
            created_by: currentUser?.fullName || "Cán bộ Tổ chức",
            updated_by: currentUser?.fullName || "Cán bộ Tổ chức"
        };
        const rows = await this._request("tc_party_records", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async updatePartyRecord(id, payload, currentUser) {
        const body = {
            ...payload,
            updated_by: currentUser?.fullName || "Cán bộ Tổ chức",
            updated_at: new Date().toISOString()
        };
        const rows = await this._request(`tc_party_records?id=eq.${id}`, {
            method: "PATCH",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async softDeletePartyRecord(id, currentUser) {
        return await this._request(`tc_party_records?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({
                deleted_at: new Date().toISOString(),
                deleted_by: currentUser?.fullName || "Cán bộ Tổ chức"
            })
        });
    },

    async restorePartyRecord(id) {
        return await this._request(`tc_party_records?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({ deleted_at: null, deleted_by: null })
        });
    },

    async hardDeletePartyRecord(id) {
        return await this._request(`tc_party_records?id=eq.${id}`, { method: "DELETE" });
    },

    // =========================================================================
    // 2. SỔ VÀO SỐ QUYẾT ĐỊNH / NGHỊ QUYẾT / NHẬN XÉT (tc_decisions)
    // =========================================================================
    async fetchDecisions(includeDeleted = false) {
        const filter = includeDeleted ? "" : "&deleted_at=is.null";
        return (await this._request(`tc_decisions?select=*${filter}&order=year_num.desc,seq_no.desc,created_at.desc`)) || [];
    },

    async getNextSymbol(yearNum, suffixType = "NQ") {
        const cfg = this.DOC_SUFFIX_MAP[suffixType] || this.DOC_SUFFIX_MAP.NQ;
        const suffix = cfg.suffix;
        // Lấy toàn bộ bản ghi trong năm (kể cả đã xóa mềm) để tránh cấp trùng số cũ
        const rows = (await this._request(`tc_decisions?select=seq_no,doc_symbol&year_num=eq.${yearNum}`)) || [];
        let maxSeq = 0;
        rows.forEach(r => {
            if ((r.doc_symbol || "").toUpperCase().endsWith(suffix.toUpperCase())) {
                const n = parseInt(r.seq_no, 10) || 0;
                if (n > maxSeq) maxSeq = n;
            }
        });
        const nextSeq = maxSeq + 1;
        const padded = String(nextSeq).padStart(2, "0");
        return {
            year_num: yearNum,
            seq_no: nextSeq,
            doc_symbol: `${padded}${suffix}`,
            doc_group: cfg.group
        };
    },

    async createDecision(payload, currentUser) {
        const body = {
            year_num: parseInt(payload.year_num, 10) || new Date().getFullYear(),
            seq_no: parseInt(payload.seq_no, 10) || 1,
            doc_symbol: (payload.doc_symbol || "").trim(),
            doc_group: payload.doc_group || "phat-trien-dang",
            title: (payload.title || "").trim(),
            related_unit: (payload.related_unit || "").trim(),
            issue_date: payload.issue_date || formatISO(new Date()),
            signer: (payload.signer || "").trim(),
            note: (payload.note || "").trim(),
            created_by: currentUser?.fullName || "Cán bộ Tổ chức"
        };
        const rows = await this._request("tc_decisions", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async softDeleteDecision(id, currentUser) {
        return await this._request(`tc_decisions?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({
                deleted_at: new Date().toISOString(),
                deleted_by: currentUser?.fullName || "Cán bộ Tổ chức"
            })
        });
    },

    async restoreDecision(id) {
        return await this._request(`tc_decisions?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({ deleted_at: null, deleted_by: null })
        });
    },

    async hardDeleteDecision(id) {
        return await this._request(`tc_decisions?id=eq.${id}`, { method: "DELETE" });
    },

    // Cấp số tự động cho hồ sơ Đảng (01-NQ/ĐTN hoặc 01-NX/ĐTN) và ghi đồng bộ sang Sổ vào số
    async issueNumberForPartyRecord(record, issueDate, signer, currentUser) {
        const suffixType = record.record_type === "chuyen-chinh-thuc" ? "NX" : "NQ";
        const useDate = issueDate || formatISO(new Date());
        const yearNum = parseInt(useDate.slice(0, 4), 10) || new Date().getFullYear();
        const next = await this.getNextSymbol(yearNum, suffixType);

        const titlePrefix = record.record_type === "chuyen-chinh-thuc"
            ? "Nhận xét chuyển Đảng chính thức cho đ/c"
            : "Nghị quyết giới thiệu đoàn viên ưu tú kết nạp Đảng cho đ/c";

        const decision = await this.createDecision({
            year_num: next.year_num,
            seq_no: next.seq_no,
            doc_symbol: next.doc_symbol,
            doc_group: "phat-trien-dang",
            title: `${titlePrefix} ${record.full_name}`,
            related_unit: record.unit_name || "",
            issue_date: useDate,
            signer: signer || "",
            note: `Cấp tự động từ hồ sơ Phát triển Đảng (${record.record_type === "chuyen-chinh-thuc" ? "Chuyển chính thức" : "Kết nạp Đảng"}).`
        }, currentUser);

        const updatedRecord = await this.updatePartyRecord(record.id, {
            decision_no: next.doc_symbol,
            decision_date: useDate,
            paper_status: "Đã vào số & Trình ký"
        }, currentUser);

        return { decision, updatedRecord };
    },

    // =========================================================================
    // 3. TIỆN ÍCH TÍNH MỐC 12 THÁNG DỰ BỊ & CHECKLIST
    // =========================================================================
    getChecklistSummary(recordType, checklistObj = {}) {
        const tpl = this.CHECKLIST_TEMPLATES[recordType] || this.CHECKLIST_TEMPLATES["ket-nap"];
        const missing = [];
        let checkedCount = 0;
        tpl.forEach(item => {
            if (checklistObj && checklistObj[item.key]) checkedCount += 1;
            else missing.push(item.label);
        });
        return {
            total: tpl.length,
            checked: checkedCount,
            isComplete: checkedCount === tpl.length,
            missing
        };
    },

    getProbationInfo(admissionDateStr) {
        if (!admissionDateStr) return null;
        const start = new Date(admissionDateStr + "T00:00:00");
        if (isNaN(start.getTime())) return null;
        const target = new Date(start);
        target.setFullYear(target.getFullYear() + 1);

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const daysLeft = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
        const targetISO = formatISO(target);

        let level = "normal";
        let badge = `Còn ${daysLeft} ngày`;
        if (daysLeft < 0) {
            level = "overdue";
            badge = `Quá mốc ${Math.abs(daysLeft)} ngày`;
        } else if (daysLeft <= 30) {
            level = "soon";
            badge = daysLeft === 0 ? "Đến hạn hôm nay" : `Còn ${daysLeft} ngày (Làm hồ sơ)`;
        }
        return { targetISO, daysLeft, level, badge };
    }
};