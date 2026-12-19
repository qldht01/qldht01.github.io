/* ==========================================================================
   BỘ PHẬN CUỘC THI - LỚP DỊCH VỤ DỮ LIỆU, ĐÁNH MÃ SỐ, NHẬP FILE & XUẤT WORD
   File: assets/js/cuoc-thi-service.js
   ========================================================================== */

const CuocThiService = {
    CONTEST_FORMATS: [
        "Thi viết tìm hiểu",
        "Sáng tác ca khúc / Nghệ thuật",
        "Video clip / Truyền thông",
        "Thi trực tuyến",
        "Học thuật / Sân khấu hóa",
        "Khác"
    ],

    CONTEST_SCOPES: [
        "Cấp Bộ (Tổ chức vòng Học viện)",
        "Cấp Trung ương (Tổ chức vòng Học viện)",
        "Cấp Học viện"
    ],

    CONTEST_STATUSES: [
        "Dự thảo kế hoạch",
        "Chờ cấp số",
        "Đang triển khai",
        "Đang sơ loại",
        "Đang chấm điểm",
        "Đã hoàn thành"
    ],

    SCREENING_STATUSES: [
        "Đạt vòng chấm",
        "Mới tiếp nhận",
        "Không đạt sơ loại",
        "Trùng lặp / Hình thức"
    ],

    AUTHOR_BLOCKS: [
        { id: "hoc-vien", label: "Khối Học viên" },
        { id: "can-bo-gv", label: "Cán bộ, giảng viên" },
        { id: "lien-quan", label: "Liên quân (CBGV + HV)" }
    ],

    DEFAULT_REPORT_CONFIG: {
        recipient: "Đ/c Thiếu tướng Trần Anh Vũ,\nPhó Giám đốc Học viện, Trưởng ban Tổ chức Cuộc thi",
        standing_signer_title: "THƯỜNG TRỰC BAN TỔ CHỨC",
        standing_signer_name: "Đại tá Chu Quang Thiện",
        standing_signer_sub: "",
        academy_signer_title: "KT. GIÁM ĐỐC\nPHÓ GIÁM ĐỐC",
        academy_signer_name: "Thiếu tướng Trần Anh Vũ",
        eval_strengths: "Đánh giá sơ bộ cho thấy, hầu hết các bài dự thi đều tuân thủ các quy định về thể lệ và quy định của Ban Tổ chức, trong đó có nhiều bài dự thi có chất lượng tốt, được đầu tư công phu, sáng tạo.",
        eval_weaknesses: "Tuy nhiên, số lượng các bài dự thi mang tính hình thức thuộc khối học viên còn nhiều, nội dung một số bài thi có sự trùng lặp do sao chép.",
        ministry_doc_no: ""
    },

    // =========================================================================
    // 1. KẾT NỐI SUPABASE (TƯƠNG THÍCH AUTH JWT + RLS)
    // =========================================================================
    _getConfig() {
        if (typeof DataService === "undefined" || !DataService._sbUrl || !DataService._sbKey) {
            throw new Error("Chưa cấu hình kết nối Supabase trong DataService.");
        }
        return { url: DataService._sbUrl, key: DataService._sbKey };
    },

    async _request(path, options = {}) {
        const { url, key } = this._getConfig();
        const headers = {
            "apikey": key,
            "Content-Type": "application/json",
            ...(options.headers || {})
        };
        const session = typeof DataService.getAuthSession === "function" ? DataService.getAuthSession() : null;
        if (session?.access_token && !headers["Authorization"]) {
            headers["Authorization"] = `Bearer ${session.access_token}`;
        }

        const res = await fetch(`${url}/rest/v1/${path}`, { ...options, headers });
        if (!res.ok) {
            const raw = await res.text();
            if (raw.includes("23505")) {
                if (raw.includes("idx_ct_contests_unique_code")) {
                    throw new Error("Ký hiệu mã cuộc thi này đã được cuộc thi khác sử dụng. Mỗi cuộc thi phải có ký hiệu riêng!");
                }
                if (raw.includes("idx_ct_entries_unique_code")) {
                    throw new Error("Mã số bài dự thi bị trùng trong cuộc thi này. Vui lòng đổi mã số khác!");
                }
            }
            if (res.status === 401 || res.status === 403 || raw.includes("42501")) {
                throw new Error("Phiên đăng nhập hết hạn hoặc chưa đủ quyền truy cập. Vui lòng đăng nhập lại.");
            }
            throw new Error(`Lỗi Supabase (${res.status}): ${raw || res.statusText}`);
        }
        if (res.status === 204) return null;
        const txt = await res.text();
        return txt ? JSON.parse(txt) : null;
    },

    async uploadFile(file, folder = "general") {
        if (!file) return null;
        const { url, key } = this._getConfig();
        const safeName = file.name
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d").replace(/Đ/g, "D")
            .replace(/[^a-zA-Z0-9._-]+/g, "_");
        const storagePath = `${new Date().getFullYear()}/${folder}/${Date.now()}_${safeName}`;
        const headers = {
            "apikey": key,
            "Content-Type": file.type || "application/octet-stream",
            "x-upsert": "true"
        };
        const session = typeof DataService.getAuthSession === "function" ? DataService.getAuthSession() : null;
        if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;

        const res = await fetch(`${url}/storage/v1/object/cuoc-thi-docs/${storagePath}`, {
            method: "POST",
            headers,
            body: file
        });
        if (!res.ok) throw new Error(`Không tải được tệp lên kho lưu trữ (${res.status}): ${await res.text()}`);
        return {
            file_name: file.name,
            file_url: `${url}/storage/v1/object/public/cuoc-thi-docs/${storagePath}`,
            storage_path: storagePath
        };
    },

    // =========================================================================
    // 2. CRUD CUỘC THI & BÀI DỰ THI
    // =========================================================================
    async listContests(includeDeleted = false) {
        const filter = includeDeleted ? "" : "&deleted_at=is.null";
        return (await this._request(`ct_contests?select=*${filter}&order=created_at.desc`)) || [];
    },

    async createContest(payload, actor) {
        const body = {
            ...payload,
            contest_code: String(payload.contest_code || "").trim().toUpperCase(),
            created_by: actor || "",
            updated_by: actor || "",
            updated_at: new Date().toISOString()
        };
        const rows = await this._request("ct_contests", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async updateContest(id, payload, actor) {
        const body = {
            ...payload,
            updated_by: actor || "",
            updated_at: new Date().toISOString()
        };
        if ("contest_code" in body) {
            body.contest_code = String(body.contest_code || "").trim().toUpperCase();
        }
        const rows = await this._request(`ct_contests?id=eq.${id}`, {
            method: "PATCH",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async softDeleteContest(id, actor) {
        return this._request(`ct_contests?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({ deleted_at: new Date().toISOString(), deleted_by: actor || "" })
        });
    },

    async restoreContest(id) {
        return this._request(`ct_contests?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({ deleted_at: null, deleted_by: null })
        });
    },

    async hardDeleteContest(id) {
        return this._request(`ct_contests?id=eq.${id}`, { method: "DELETE" });
    },

    async listEntries(contestId = null, includeDeleted = false) {
        const parts = ["select=*"];
        if (contestId) parts.push(`contest_id=eq.${contestId}`);
        if (!includeDeleted) parts.push("deleted_at=is.null");
        parts.push("order=entry_type.desc,seq_no.asc,created_at.asc");
        return (await this._request(`ct_entries?${parts.join("&")}`)) || [];
    },

    async listAllDeletedEntries() {
        return (await this._request("ct_entries?select=*&deleted_at=not.is.null&order=deleted_at.desc")) || [];
    },

    async createEntry(payload, actor) {
        const body = {
            ...payload,
            entry_code: String(payload.entry_code || "").trim().toUpperCase(),
            created_by: actor || "",
            updated_by: actor || "",
            updated_at: new Date().toISOString()
        };
        const rows = await this._request("ct_entries", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async batchCreateEntries(items, actor) {
        const now = new Date().toISOString();
        const rows = items.map(it => ({
            ...it,
            entry_code: String(it.entry_code || "").trim().toUpperCase(),
            created_by: actor || "",
            updated_by: actor || "",
            updated_at: now
        }));
        let inserted = 0;
        for (let i = 0; i < rows.length; i += 80) {
            const chunk = rows.slice(i, i + 80);
            await this._request("ct_entries", {
                method: "POST",
                headers: { "Prefer": "return=minimal" },
                body: JSON.stringify(chunk)
            });
            inserted += chunk.length;
        }
        return inserted;
    },

    async updateEntry(id, payload, actor) {
        const body = {
            ...payload,
            updated_by: actor || "",
            updated_at: new Date().toISOString()
        };
        if ("entry_code" in body) {
            body.entry_code = String(body.entry_code || "").trim().toUpperCase();
        }
        const rows = await this._request(`ct_entries?id=eq.${id}`, {
            method: "PATCH",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async batchUpdateEntries(ids, patch, actor) {
        if (!ids?.length) return 0;
        const body = { ...patch, updated_by: actor || "", updated_at: new Date().toISOString() };
        for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            await this._request(`ct_entries?id=in.(${chunk.join(",")})`, {
                method: "PATCH",
                body: JSON.stringify(body)
            });
        }
        return ids.length;
    },

    async softDeleteEntries(ids, actor) {
        if (!ids?.length) return;
        const now = new Date().toISOString();
        for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            await this._request(`ct_entries?id=in.(${chunk.join(",")})`, {
                method: "PATCH",
                body: JSON.stringify({ deleted_at: now, deleted_by: actor || "" })
            });
        }
    },

    async restoreEntries(ids) {
        if (!ids?.length) return;
        for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            await this._request(`ct_entries?id=in.(${chunk.join(",")})`, {
                method: "PATCH",
                body: JSON.stringify({ deleted_at: null, deleted_by: null })
            });
        }
    },

    async hardDeleteEntries(ids) {
        if (!ids?.length) return;
        for (let i = 0; i < ids.length; i += 50) {
            const chunk = ids.slice(i, i + 50);
            await this._request(`ct_entries?id=in.(${chunk.join(",")})`, { method: "DELETE" });
        }
    },

    // =========================================================================
    // 3. QUY TẮC ĐÁNH MÃ SỐ BÀI DỰ THI RIÊNG THEO TỪNG CUỘC THI
    // =========================================================================
    buildEntryCode(contest, entryType, seqNo) {
        const prefix = String(contest?.contest_code || "CT").trim().toUpperCase().replace(/\s+/g, "");
        const padLen = Math.max(2, Math.min(4, parseInt(contest?.code_pad_length, 10) || 2));
        const numStr = String(Math.max(1, parseInt(seqNo, 10) || 1)).padStart(padLen, "0");
        if (contest?.code_split_type !== false) {
            const typeTag = entryType === "ca-nhan" ? "CN" : "TT";
            return `${prefix}-${typeTag}-${numStr}`;
        }
        return `${prefix}-${numStr}`;
    },

    extractSeqFromCode(code) {
        const m = String(code || "").trim().match(/(\d+)$/);
        return m ? parseInt(m[1], 10) : 0;
    },

    getNextCodeInfo(contest, existingEntries, entryType = "tap-the") {
        const split = contest?.code_split_type !== false;
        const usedCodes = new Set(
            (existingEntries || []).map(e => String(e.entry_code || "").trim().toUpperCase()).filter(Boolean)
        );
        const scopeList = split
            ? (existingEntries || []).filter(e => e.entry_type === entryType)
            : (existingEntries || []);

        let maxSeq = 0;
        scopeList.forEach(e => {
            const n = Math.max(parseInt(e.seq_no, 10) || 0, this.extractSeqFromCode(e.entry_code));
            if (n > maxSeq) maxSeq = n;
        });

        let nextSeq = maxSeq + 1;
        let nextCode = this.buildEntryCode(contest, entryType, nextSeq);
        while (usedCodes.has(nextCode.toUpperCase())) {
            nextSeq += 1;
            nextCode = this.buildEntryCode(contest, entryType, nextSeq);
        }
        return { seq_no: nextSeq, entry_code: nextCode };
    },

    async assignMissingCodes(contest, entries, actor) {
        const missing = (entries || [])
            .filter(e => !String(e.entry_code || "").trim())
            .sort((a, b) => {
                if (a.entry_type !== b.entry_type) return a.entry_type === "tap-the" ? -1 : 1;
                return new Date(a.created_at) - new Date(b.created_at);
            });
        if (!missing.length) return 0;

        const working = entries.map(e => ({ ...e }));
        let count = 0;
        for (const item of missing) {
            const info = this.getNextCodeInfo(contest, working, item.entry_type);
            await this.updateEntry(item.id, { entry_code: info.entry_code, seq_no: info.seq_no }, actor);
            const target = working.find(w => w.id === item.id);
            if (target) {
                target.entry_code = info.entry_code;
                target.seq_no = info.seq_no;
            }
            count += 1;
        }
        return count;
    },

    // =========================================================================
    // 4. LIÊN THÔNG THAM MƯU (KÉO KẾ HOẠCH / GỬI XIN SỐ), TỔ CHỨC & LỊCH TUẦN
    // =========================================================================
    async fetchThamMuuPlans(onlyContestRelated = true) {
        const rows = (await this._request(
            "tm_documents?select=id,category,doc_code,doc_type,title,issuer_or_receiver,issue_date,deadline,status,folder_tag,file_url,file_name,summary&deleted_at=is.null&order=created_at.desc&limit=120"
        )) || [];
        if (!onlyContestRelated) return rows;
        const kw = /cuộc thi|cuoc thi|hội thi|hoi thi|tìm hiểu|tim hieu|sáng tác|sang tac|giải thưởng|liên hoan|phong trào/i;
        const matched = rows.filter(d => kw.test(`${d.title} ${d.folder_tag} ${d.summary} ${d.doc_type}`));
        return matched.length ? matched : rows.slice(0, 30);
    },

    async sendDraftToThamMuu({ docType, issueDate, title, note, file, contestId }, actor) {
        const createdRows = await this._request("tm_documents", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify({
                category: "tham-muu",
                doc_code: "",
                doc_type: docType || "Kế hoạch",
                title,
                issuer_or_receiver: "Bộ phận Cuộc thi",
                issue_date: issueDate || this._todayISO(),
                deadline: null,
                status: "Chờ cấp số",
                folder_tag: "Đề nghị cấp số - Bộ phận Cuộc thi",
                summary: note || `Dự thảo do ${actor} (Bộ phận Cuộc thi) gửi đề nghị Tham mưu cấp số.`,
                ocr_text: "",
                has_file: false,
                current_version: 0,
                created_by: actor || "",
                updated_by: actor || ""
            })
        });
        const created = createdRows?.[0];
        if (!created?.id) throw new Error("Không tạo được hồ sơ chờ cấp số bên Tham mưu.");

        if (file) {
            const { url, key } = this._getConfig();
            const safeName = file.name
                .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                .replace(/đ/g, "d").replace(/Đ/g, "D")
                .replace(/[^a-zA-Z0-9._-]+/g, "_");
            const storagePath = `${new Date().getFullYear()}/${created.id}/v1_${Date.now()}_${safeName}`;
            const upHeaders = {
                "apikey": key,
                "Content-Type": file.type || "application/octet-stream",
                "x-upsert": "true"
            };
            const session = typeof DataService.getAuthSession === "function" ? DataService.getAuthSession() : null;
            if (session?.access_token) upHeaders["Authorization"] = `Bearer ${session.access_token}`;

            const upRes = await fetch(`${url}/storage/v1/object/tham-muu-docs/${storagePath}`, {
                method: "POST",
                headers: upHeaders,
                body: file
            });
            if (upRes.ok) {
                const fileUrl = `${url}/storage/v1/object/public/tham-muu-docs/${storagePath}`;
                await this._request("tm_doc_versions", {
                    method: "POST",
                    body: JSON.stringify({
                        document_id: created.id,
                        version_no: 1,
                        file_name: file.name,
                        file_url: fileUrl,
                        file_type: file.type || "application/octet-stream",
                        file_size: file.size,
                        storage_path: storagePath,
                        note: "Bản dự thảo do Bộ phận Cuộc thi gửi xin cấp số",
                        uploaded_by: actor || ""
                    })
                });
                await this._request(`tm_documents?id=eq.${created.id}`, {
                    method: "PATCH",
                    body: JSON.stringify({
                        has_file: true,
                        current_version: 1,
                        file_name: file.name,
                        file_url: fileUrl,
                        file_type: file.type || "application/octet-stream",
                        file_size: file.size,
                        storage_path: storagePath
                    })
                });
            }
        }

        if (contestId) {
            await this.updateContest(contestId, {
                tm_doc_id: created.id,
                tm_doc_status: "Chờ cấp số",
                status: "Chờ cấp số"
            }, actor);
        }

        if (typeof DataService.addNotification === "function") {
            DataService.addNotification(
                "tham-muu",
                "info",
                "Đề nghị cấp số văn bản (Bộ phận Cuộc thi)",
                `${actor} gửi dự thảo ${docType}: "${title}" chờ Văn thư Tham mưu cấp số.`,
                actor
            );
        }
        return created;
    },

    async syncPlanNumberFromThamMuu(contest, actor) {
        if (!contest?.tm_doc_id) return { updated: false, message: "Cuộc thi này chưa liên kết văn bản bên Tham mưu." };
        const rows = await this._request(`tm_documents?id=eq.${contest.tm_doc_id}&select=doc_code,issue_date,status,file_url,file_name`);
        const doc = rows?.[0];
        if (!doc) return { updated: false, message: "Không tìm thấy văn bản tương ứng bên Tham mưu." };
        if (!doc.doc_code) {
            return { updated: false, message: `Văn bản hiện vẫn đang ở trạng thái "${doc.status || "Chờ cấp số"}" (chưa có số hiệu).` };
        }
        const patch = {
            plan_no_academy: doc.doc_code,
            tm_doc_status: "Đã cấp số"
        };
        if (doc.issue_date) patch.plan_date_academy = doc.issue_date;
        if (doc.file_url && !contest.rule_file_url) {
            patch.rule_file_url = doc.file_url;
            patch.rule_file_name = doc.file_name || "Ke_hoach_Cuoc_thi";
        }
        if (contest.status === "Chờ cấp số" || contest.status === "Dự thảo kế hoạch") {
            patch.status = "Đang triển khai";
        }
        await this.updateContest(contest.id, patch, actor);
        return { updated: true, doc_code: doc.doc_code };
    },

    async fetchOrgUnits() {
        try {
            const rows = (await this._request("tc_org_units?select=id,name,org_type,status&deleted_at=is.null&order=org_type.asc,name.asc")) || [];
            return rows.filter(u => !/giải thể|ngừng/i.test(String(u.status || "")));
        } catch {
            return [];
        }
    },

    pushMilestoneToSchedule({ title, date, time, location, host, note }, actor) {
        if (typeof DataService === "undefined") throw new Error("Không tìm thấy DataService.");
        const item = {
            id: "sch_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            date: date || this._todayISO(),
            time: time || "08:00",
            title: title,
            location: location || "Học viện ANND",
            host: host || "Ban Tổ chức Cuộc thi",
            committeeId: "cuoc-thi",
            note: note || `Đẩy từ Bộ phận Cuộc thi (${actor || ""})`,
            createdBy: actor || ""
        };
        if (typeof DataService.addSchedule === "function") {
            DataService.addSchedule(item);
        } else if (typeof DataService.getSchedules === "function" && typeof DataService.saveSchedules === "function") {
            const list = DataService.getSchedules() || [];
            list.push(item);
            DataService.saveSchedules(list);
        } else {
            throw new Error("Không hỗ trợ ghi trực tiếp vào Lịch tuần chung.");
        }
        if (typeof DataService.addLog === "function") {
            DataService.addLog(actor || "Bộ phận Cuộc thi", "Đẩy mốc Cuộc thi lên Lịch tuần", `${item.date} ${item.time} — ${item.title}`);
        }
        return item;
    },

    // =========================================================================
    // 5. NHẬN DIỆN KHỐI TÁC GIẢ & BỘ ĐỌC FILE NHẬP HÀNG LOẠT (WORD / EXCEL / DÁN)
    // =========================================================================
    detectAuthorBlock(authorsText, unitsText) {
        const hay = `${authorsText || ""}\n${unitsText || ""}`;
        const hasOfficerOrFaculty = /\b(Thiếu tướng|Đại tá|Thượng tá|Trung tá|Thiếu tá|Đại úy|Đại uý|Thượng úy|Thượng uý|Trung úy|Trung uý|Thiếu úy|Thiếu uý|Khoa\s|Phòng\s|P\.[A-ZĐ]|VPHV|CQUBKT|UBKTĐU|Viện\s|Trung tâm|CAX|Công an)/i.test(hay);
        const hasStudentClass = /\bB\d+\s*(?:D|VBMK|VB2|VBC|ĐT|LT)[A-Z0-9-]*/i.test(hay);
        if (hasOfficerOrFaculty && hasStudentClass) return "lien-quan";
        if (hasOfficerOrFaculty) return "can-bo-gv";
        return "hoc-vien";
    },

    extractPrimaryUnit(unitsText) {
        const lines = String(unitsText || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        if (!lines.length) return "";
        const first = lines[0].split(/\s{2,}/)[0].trim();
        return first.slice(0, 80);
    },

    inferEntryType(rawName, rawUnit = "", explicitType = null) {
        if (explicitType === "tap-the" || explicitType === "ca-nhan") return explicitType;
        const lines = String(rawName || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        if (lines.length >= 2) return "tap-the";
        const single = lines[0] || "";
        if (/^(Nhóm|Tập thể|Khoa|Phòng|Chi đoàn|Liên chi|Cơ quan|CLB|Câu lạc bộ|Đội|Ban|Viện|Trung tâm|Bộ môn|Chi bộ)/i.test(single)) {
            return "tap-the";
        }
        if (single.split(/[;,]/).map(s => s.trim()).filter(s => s.split(/\s+/).length >= 2).length >= 2) {
            return "tap-the";
        }
        const unitLines = String(rawUnit || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        if (unitLines.length >= 2) return "tap-the";
        return "ca-nhan";
    },

    splitGroupAndAuthors(rawNameCell, entryType) {
        const lines = String(rawNameCell || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        if (!lines.length) return { group_name: "", authors_text: "" };
        if (entryType === "ca-nhan") {
            return { group_name: "", authors_text: lines.join("\n") };
        }
        if (lines.length === 1) {
            const isOrgOrGroup = /^(Nhóm|Tập thể|Khoa|Phòng|Chi đoàn|Liên chi|Cơ quan|CLB|Đội|Ban|Viện|Trung tâm)/i.test(lines[0]);
            return { group_name: isOrgOrGroup ? lines[0] : "", authors_text: lines[0] };
        }
        const firstLine = lines[0];
        const looksLikeGroupHeader = /^(Nhóm|Tập thể|Khoa|Phòng|Chi đoàn|Liên chi|Cơ quan|CLB|Đội)/i.test(firstLine);
        if (looksLikeGroupHeader) {
            return { group_name: firstLine, authors_text: lines.slice(1).join("\n") };
        }
        return { group_name: "", authors_text: lines.join("\n") };
    },

    async parseImportFile(file) {
        const ext = (file.name.split(".").pop() || "").toLowerCase();
        if (ext === "docx") {
            if (typeof mammoth === "undefined") throw new Error("Thiếu thư viện đọc Word (mammoth).");
            const buf = await file.arrayBuffer();
            const res = await mammoth.convertToHtml({ arrayBuffer: buf });
            return this._parseHtmlTables(res.value || "");
        }
        if (ext === "xlsx" || ext === "xls" || ext === "csv") {
            if (typeof XLSX === "undefined") throw new Error("Thiếu thư viện đọc Excel (XLSX).");
            const buf = await file.arrayBuffer();
            const wb = XLSX.read(buf, { type: "array" });
            const ws = wb.Sheets[wb.SheetNames[0]];
            const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
            return this._parseRowsArray(aoa);
        }
        throw new Error("Chỉ hỗ trợ tệp Word (.docx) hoặc Excel/CSV (.xlsx, .xls, .csv).");
    },

    parsePastedText(text) {
        const lines = String(text || "").split(/\r?\n/).filter(l => l.trim());
        const aoa = lines.map(l => l.split("\t").map(c => c.trim()));
        return this._parseRowsArray(aoa);
    },

    _parseHtmlTables(html) {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const results = [];
        let sectionType = null; // Để null để tự phân tích nếu tệp không chia mục I / II

        const detectSection = (txt) => {
            if (/(?:^|\b)(?:II|2)[\.\)]\s*(?:bài dự thi\s*)?cá nhân|bài dự thi cá nhân|danh sách.*cá nhân/i.test(txt)) return "ca-nhan";
            if (/(?:^|\b)(?:I|1)[\.\)]\s*(?:bài dự thi\s*)?(?:tập thể|nhóm)|bài dự thi tập thể|tập thể,\s*nhóm/i.test(txt)) return "tap-the";
            return null;
        };

        doc.body.childNodes.forEach(node => {
            if (node.nodeType !== 1) return;
            if (node.tagName.toUpperCase() !== "TABLE") {
                const sec = detectSection(node.textContent || "");
                if (sec) sectionType = sec;
                return;
            }
            const rows = [...node.querySelectorAll("tr")];
            rows.forEach((tr, rIdx) => {
                const cells = [...tr.querySelectorAll("td, th")].map(td => {
                    const clone = td.cloneNode(true);
                    clone.querySelectorAll("p, br, li, div").forEach(el => {
                        if (el.tagName === "BR") el.replaceWith("\n");
                        else el.insertAdjacentText("afterend", "\n");
                    });
                    return (clone.textContent || "").replace(/\n{2,}/g, "\n").trim();
                });
                const nonEmpty = cells.filter(Boolean);
                if (!nonEmpty.length) return;

                // Bắt tiêu đề phân mục nếu nằm trong 1 dòng gộp của bảng
                if (nonEmpty.length <= 2) {
                    const sec = detectSection(nonEmpty.join(" "));
                    if (sec) sectionType = sec;
                    return;
                }
                if (cells.length < 3) return;

                const joined = cells.join(" ").toLowerCase();
                if (rIdx === 0 && (joined.includes("họ và tên") || joined.includes("tên tác giả") || joined.includes("mã số"))) {
                    return;
                }

                const hasSixCols = cells.length >= 5;
                const entryCode = hasSixCols ? cells[1] : "";
                const rawName = hasSixCols ? cells[2] : cells[1];
                const rawUnit = hasSixCols ? cells[3] : cells[2];
                const rawComp = hasSixCols ? cells[4] : (cells[3] || "");
                const rawNote = hasSixCols ? (cells[5] || "") : (cells[4] || "");

                if (!rawName || /^\*danh sách/i.test(rawName)) return;
                const entryType = this.inferEntryType(rawName, rawUnit, sectionType);
                const { group_name, authors_text } = this.splitGroupAndAuthors(rawName, entryType);
                const author_block = this.detectAuthorBlock(rawName, rawUnit);
                results.push({
                    entry_type: entryType,
                    entry_code: entryCode.trim().toUpperCase(),
                    group_name,
                    authors_text: authors_text || rawName,
                    units_text: rawUnit,
                    primary_unit: this.extractPrimaryUnit(rawUnit),
                    components_text: rawComp,
                    author_block,
                    screening_status: "Đạt vòng chấm",
                    note: rawNote
                });
            });
        });
        return results;
    },

    _parseRowsArray(aoa) {
        const results = [];
        let sectionType = null;
        let colMap = null;

        for (const rawRow of aoa) {
            const cells = rawRow.map(c => String(c ?? "").trim());
            const nonEmpty = cells.filter(Boolean);
            if (!nonEmpty.length) continue;

            const joined = nonEmpty.join(" ");
            if (/^\*?danh sách bài dự thi/i.test(joined)) continue;
            if (nonEmpty.length <= 2) {
                if (/(?:^|\b)(?:II|2)[\.\)]\s*(?:bài dự thi\s*)?cá nhân|bài dự thi cá nhân/i.test(joined)) {
                    sectionType = "ca-nhan";
                    continue;
                }
                if (/(?:^|\b)(?:I|1)[\.\)]\s*(?:bài dự thi\s*)?(?:tập thể|nhóm)|bài dự thi tập thể/i.test(joined)) {
                    sectionType = "tap-the";
                    continue;
                }
            }

            const low = joined.toLowerCase();
            if ((low.includes("họ và tên") || low.includes("tác giả")) && (low.includes("đơn vị") || low.includes("mã số"))) {
                colMap = {};
                cells.forEach((h, idx) => {
                    const hl = h.toLowerCase();
                    if (/loại|hình thức/.test(hl)) colMap.type = idx;
                    else if (/mã số|mã bài|phách/.test(hl)) colMap.code = idx;
                    else if (/nhóm|tập thể/.test(hl) && !/họ/.test(hl)) colMap.group = idx;
                    else if (/họ và tên|tác giả/.test(hl)) colMap.name = idx;
                    else if (/đơn vị|chi đoàn|khoa/.test(hl)) colMap.unit = idx;
                    else if (/thành phần|tác phẩm|hiện vật/.test(hl)) colMap.comp = idx;
                    else if (/khối|đối tượng/.test(hl)) colMap.block = idx;
                    else if (/ghi chú/.test(hl)) colMap.note = idx;
                });
                continue;
            }

            let explicitType = sectionType;
            let entryCode = "";
            let groupName = "";
            let rawName = "";
            let rawUnit = "";
            let rawComp = "";
            let rawBlock = "";
            let rawNote = "";

            if (colMap && colMap.name !== undefined) {
                if (colMap.type !== undefined && cells[colMap.type]) {
                    if (/cá nhân|cn/i.test(cells[colMap.type])) explicitType = "ca-nhan";
                    else if (/tập thể|nhóm|tt/i.test(cells[colMap.type])) explicitType = "tap-the";
                }
                entryCode = colMap.code !== undefined ? (cells[colMap.code] || "") : "";
                groupName = colMap.group !== undefined ? (cells[colMap.group] || "") : "";
                rawName = cells[colMap.name] || "";
                rawUnit = colMap.unit !== undefined ? (cells[colMap.unit] || "") : "";
                rawComp = colMap.comp !== undefined ? (cells[colMap.comp] || "") : "";
                rawBlock = colMap.block !== undefined ? (cells[colMap.block] || "") : "";
                rawNote = colMap.note !== undefined ? (cells[colMap.note] || "") : "";
            } else {
                const startsWithNum = /^\d+$/.test(cells[0]) || cells[0] === "";
                const offset = startsWithNum && cells.length >= 4 ? 1 : 0;
                entryCode = cells[offset] || "";
                rawName = cells[offset + 1] || "";
                rawUnit = cells[offset + 2] || "";
                rawComp = cells[offset + 3] || "";
                rawNote = cells[offset + 4] || "";
                if (!rawName && entryCode) {
                    rawName = entryCode;
                    entryCode = "";
                }
            }

            if (!rawName && !groupName) continue;
            const entryType = groupName ? "tap-the" : this.inferEntryType(rawName, rawUnit, explicitType);
            const split = groupName
                ? { group_name: groupName, authors_text: rawName || groupName }
                : this.splitGroupAndAuthors(rawName, entryType);

            let author_block = this.detectAuthorBlock(`${split.group_name}\n${split.authors_text}`, rawUnit);
            if (/liên quân/i.test(rawBlock)) author_block = "lien-quan";
            else if (/cán bộ|giảng viên|cbgv/i.test(rawBlock)) author_block = "can-bo-gv";
            else if (/học viên|hv/i.test(rawBlock)) author_block = "hoc-vien";

            results.push({
                entry_type: entryType,
                entry_code: entryCode.trim().toUpperCase(),
                group_name: split.group_name,
                authors_text: split.authors_text,
                units_text: rawUnit,
                primary_unit: this.extractPrimaryUnit(rawUnit),
                components_text: rawComp,
                author_block,
                screening_status: "Đạt vòng chấm",
                note: rawNote
            });
        }
        return results;
    },

    downloadImportTemplateCSV() {
        const rows = [
            ["Loại (Tập thể / Cá nhân)", "Mã số (để trống nếu cấp tự động)", "Tên nhóm (nếu có)", "Họ và tên tác giả (mỗi người 1 dòng)", "Đơn vị", "Thành phần tác phẩm", "Khối (Học viên / CBGV / Liên quân)", "Ghi chú"],
            ["Tập thể", "", "Nhóm Sao Vàng", "Trung tá Phạm Thị Minh Khuê\nNguyễn Khắc Hoàng Anh", "P.CT\nB10D54", "04 quyển nội dung\n01 quyển infographic\n01 hộp đựng", "Liên quân", ""],
            ["Tập thể", "", "Khoa NV1", "Phạm Như Hân\nNguyễn Huỳnh Khánh Duy\nLê Huy Hoàng", "Khoa NV1", "01 quyển nội dung\n03 phụ lục\n01 hộp đựng", "CBGV", ""],
            ["Cá nhân", "", "", "Trương Hải Đăng", "B10D56", "01 quyển nội dung\n01 hộp đựng", "Học viên", ""]
        ];
        const csv = "\uFEFF" + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
        this._triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8;" }), "Mau_Nhap_Bai_Du_Thi.csv");
    },

    // =========================================================================
    // 6. XUẤT VĂN BẢN WORD (.DOC) CHUẨN MẪU 01, MẪU 02 & EXCEL (.CSV)
    // =========================================================================
    _escHtml(s) {
        return String(s ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    },

    _nl2br(s) {
        return this._escHtml(s).replace(/\r?\n/g, "<br>");
    },

    _todayISO() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    },

    _formatDateParts(iso) {
        const d = iso ? new Date(iso) : new Date();
        if (isNaN(d.getTime())) {
            const now = new Date();
            return { day: String(now.getDate()).padStart(2, "0"), month: String(now.getMonth() + 1).padStart(2, "0"), year: String(now.getFullYear()) };
        }
        return {
            day: String(d.getDate()).padStart(2, "0"),
            month: String(d.getMonth() + 1).padStart(2, "0"),
            year: String(d.getFullYear())
        };
    },

    _formatDateVN(iso) {
        if (!iso) return ".../.../......";
        const p = this._formatDateParts(iso);
        return `${p.day}/${p.month}/${p.year}`;
    },

    _triggerDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            URL.revokeObjectURL(url);
            a.remove();
        }, 500);
    },

    _wrapWordDoc(innerHtml, landscape = false) {
        return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8">
<style>
  @page Section1 {
    size: ${landscape ? "29.7cm 21.0cm" : "21.0cm 29.7cm"};
    margin: 2.0cm 1.5cm 2.0cm 2.5cm;
  }
  div.Section1 { page: Section1; }
  body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.35; color: #000; }
  table.header-tbl { width: 100%; border-collapse: collapse; margin-bottom: 12pt; }
  table.header-tbl td { vertical-align: top; text-align: center; padding: 2pt; border: none; }
  table.data-tbl { width: 100%; border-collapse: collapse; margin-top: 6pt; margin-bottom: 6pt; font-size: 12pt; }
  table.data-tbl th, table.data-tbl td { border: 1px solid #000; padding: 4pt 5pt; vertical-align: top; }
  table.data-tbl th { text-align: center; font-weight: bold; background: #f3f4f6; }
  .center { text-align: center; }
  .right { text-align: right; }
  .bold { font-weight: bold; }
  .italic { font-style: italic; }
  .indent { text-indent: 1.0cm; text-align: justify; margin: 5pt 0; }
</style>
</head>
<body><div class="Section1">${innerHtml}</div></body></html>`;
    },

    // MẪU 01: THỐNG KÊ BÀI DỰ THI
    exportStatisticsWord(contest, entries, { onlyQualified = false, reportDate = null } = {}) {
        const dp = this._formatDateParts(reportDate);
        const list = onlyQualified
            ? (entries || []).filter(e => e.screening_status === "Đạt vòng chấm")
            : (entries || []);
        const teams = list.filter(e => e.entry_type === "tap-the");
        const indivs = list.filter(e => e.entry_type === "ca-nhan");
        const btcName = contest.btc_header_name || `BTC CUỘC THI “${(contest.short_name || contest.name || "").toUpperCase()}”`;

        const renderRows = (arr) => arr.length === 0
            ? `<tr><td colspan="6" class="center italic">(Chưa có bài dự thi)</td></tr>`
            : arr.map((e, i) => {
                const nameBlock = e.entry_type === "tap-the" && e.group_name
                    ? `<b>${this._escHtml(e.group_name)}</b>${e.authors_text && e.authors_text.trim() !== e.group_name.trim() ? "<br>" + this._nl2br(e.authors_text) : ""}`
                    : this._nl2br(e.authors_text || e.group_name || "");
                const titleNote = e.work_title ? `<i>Tác phẩm: ${this._escHtml(e.work_title)}</i><br>` : "";
                return `<tr>
                    <td class="center">${i + 1}</td>
                    <td class="center bold">${this._escHtml(e.entry_code || "")}</td>
                    <td>${nameBlock}</td>
                    <td class="center">${this._nl2br(e.units_text || e.primary_unit || "")}</td>
                    <td>${titleNote}${this._nl2br(e.components_text || "")}</td>
                    <td>${this._nl2br(e.note || "")}</td>
                </tr>`;
            }).join("");

        const html = `
        <table class="header-tbl">
            <tr>
                <td style="width:45%;">
                    <div style="font-size:12pt;">HỌC VIỆN AN NINH NHÂN DÂN</div>
                    <div style="font-size:11.5pt; font-weight:bold;">${this._escHtml(btcName)}</div>
                    <div style="width:110pt; border-bottom:1px solid #000; margin:3pt auto 0;"></div>
                </td>
                <td style="width:55%;">
                    <div style="font-size:12pt; font-weight:bold;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                    <div style="font-size:12.5pt; font-weight:bold;">Độc lập - Tự do - Hạnh phúc</div>
                    <div style="width:140pt; border-bottom:1px solid #000; margin:3pt auto 6pt;"></div>
                    <div style="font-size:12pt; font-style:italic;">Hà Nội, ngày ${dp.day} tháng ${dp.month} năm ${dp.year}</div>
                </td>
            </tr>
        </table>

        <div class="center bold" style="font-size:14pt; margin:10pt 0 12pt; text-transform:uppercase;">
            THỐNG KÊ BÀI DỰ THI ${this._escHtml(contest.name || "")}
        </div>

        <div class="bold" style="font-size:13pt; margin-top:8pt;">I. Bài dự thi tập thể, nhóm</div>
        <table class="data-tbl">
            <thead>
                <tr>
                    <th style="width:6%;">STT</th>
                    <th style="width:13%;">Mã số</th>
                    <th style="width:28%;">Họ và tên</th>
                    <th style="width:18%;">Đơn vị</th>
                    <th style="width:23%;">Thành phần</th>
                    <th style="width:12%;">Ghi chú</th>
                </tr>
            </thead>
            <tbody>${renderRows(teams)}</tbody>
        </table>
        <div class="italic" style="margin-bottom:12pt;">*Danh sách bài dự thi tập thể gồm ${teams.length} tập thể/ nhóm dự thi.</div>

        <div class="bold" style="font-size:13pt; margin-top:10pt;">II. Bài dự thi cá nhân</div>
        <table class="data-tbl">
            <thead>
                <tr>
                    <th style="width:6%;">STT</th>
                    <th style="width:13%;">Mã số</th>
                    <th style="width:28%;">Họ và tên</th>
                    <th style="width:18%;">Đơn vị</th>
                    <th style="width:23%;">Thành phần tác phẩm</th>
                    <th style="width:12%;">Ghi chú</th>
                </tr>
            </thead>
            <tbody>${renderRows(indivs)}</tbody>
        </table>
        <div class="italic">*Danh sách bài dự thi cá nhân gồm ${indivs.length} cá nhân dự thi.</div>`;

        const fname = `Thong_ke_bai_du_thi_${(contest.contest_code || "CuocThi").replace(/[^a-zA-Z0-9_-]/g, "")}.doc`;
        this._triggerDownload(new Blob(["\uFEFF" + this._wrapWordDoc(html, false)], { type: "application/msword;charset=utf-8" }), fname);
    },

    // MẪU 02: BÁO CÁO ĐỀ XUẤT ĐÁNH GIÁ BÀI DỰ THI
    exportEvaluationProposalWord(contest, entries, custom = {}) {
        const cfg = { ...this.DEFAULT_REPORT_CONFIG, ...(contest.report_config || {}), ...custom };
        const dp = this._formatDateParts(custom.reportDate);

        const allActive = entries || [];
        const qualified = allActive.filter(e => e.screening_status === "Đạt vòng chấm");
        const qTeams = qualified.filter(e => e.entry_type === "tap-the").length;
        const qIndiv = qualified.filter(e => e.entry_type === "ca-nhan").length;

        const autoCbgv = allActive.filter(e => e.author_block === "can-bo-gv" || e.author_block === "lien-quan").length;
        const autoHv = allActive.filter(e => e.author_block === "hoc-vien").length;

        const totalReceivedText = custom.totalReceivedText || (contest.total_received_raw > 0 ? String(contest.total_received_raw) : String(allActive.length));
        const cbgvCountText = custom.cbgvCountText || (contest.raw_cbgv_count > 0 ? String(contest.raw_cbgv_count) : String(autoCbgv));
        const hvCountText = custom.hvCountText || (contest.raw_hv_count > 0 ? String(contest.raw_hv_count) : String(autoHv));

        const btcName = contest.btc_header_name || `BTC CUỘC THI “${(contest.short_name || contest.name || "").toUpperCase()}”`;
        const judges = Array.isArray(contest.judges) ? contest.judges : [];
        const judgesHtml = judges.length
            ? judges.map((j, idx) => `<div class="indent" style="margin:2pt 0;">${idx + 1}. ${this._escHtml(j.full_name || "")}${j.title_unit ? ", " + this._escHtml(j.title_unit) : ""}${j.role ? " - " + this._escHtml(j.role) : ""}${idx === judges.length - 1 ? "." : ";"}</div>`).join("")
            : `<div class="indent italic">(Chưa nhập danh sách Ban Giám khảo trong hồ sơ cuộc thi)</div>`;

        const awards = Array.isArray(contest.award_structure) ? contest.award_structure : [];
        const totalAwardCount = awards.reduce((s, a) => s + (parseInt(a.total_count, 10) || ((parseInt(a.team_count, 10) || 0) + (parseInt(a.indiv_count, 10) || 0))), 0);
        const awardText = awards.length
            ? awards.map(a => {
                const tc = parseInt(a.team_count, 10) || 0;
                const ic = parseInt(a.indiv_count, 10) || 0;
                const tot = parseInt(a.total_count, 10) || (tc + ic);
                const detail = (tc > 0 || ic > 0) ? ` (${String(tc).padStart(2, "0")} tập thể, ${String(ic).padStart(2, "0")} cá nhân)` : "";
                return `${String(tot).padStart(2, "0")} ${a.label || a.tier}${detail}`;
            }).join("; ")
            : "theo cơ cấu Thể lệ Cuộc thi";

        const ministrySentence = (parseInt(contest.ministry_quota, 10) > 0)
            ? ` Trong đó, lựa chọn ${String(contest.ministry_quota).padStart(2, "0")} bài dự thi có chất lượng tốt nhất gửi tham dự vòng thi cấp Bộ Công an theo quy định.`
            : "";

        const html = `
        <table class="header-tbl">
            <tr>
                <td style="width:45%;">
                    <div style="font-size:12pt;">HỌC VIỆN AN NINH NHÂN DÂN</div>
                    <div style="font-size:11.5pt; font-weight:bold;">${this._escHtml(btcName)}</div>
                    <div style="width:110pt; border-bottom:1px solid #000; margin:3pt auto 0;"></div>
                </td>
                <td style="width:55%;">
                    <div style="font-size:12pt; font-weight:bold;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                    <div style="font-size:12.5pt; font-weight:bold;">Độc lập - Tự do - Hạnh phúc</div>
                    <div style="width:140pt; border-bottom:1px solid #000; margin:3pt auto 6pt;"></div>
                    <div style="font-size:12pt; font-style:italic;">Hà Nội, ngày ${dp.day} tháng ${dp.month} năm ${dp.year}</div>
                </td>
            </tr>
        </table>

        <div class="center bold" style="font-size:14pt; margin-top:8pt;">BÁO CÁO</div>
        <div class="center bold" style="font-size:13pt; margin-bottom:10pt;">
            Kết quả và phương án tổ chức đánh giá cấp Học viện bài dự thi<br>
            “${this._escHtml(contest.name || "")}”
        </div>

        <div class="center" style="margin-bottom:10pt;">
            <b>Kính gửi:</b> ${this._nl2br(cfg.recipient)}
        </div>

        <p class="indent">
            Thực hiện Kế hoạch số ${this._escHtml(contest.plan_no_academy || ".../KH-T01-CT")} ngày ${this._formatDateVN(contest.plan_date_academy)} về việc tổ chức Cuộc thi “${this._escHtml(contest.name || "")}” trong Học viện An ninh nhân dân, Ban Tổ chức đã xây dựng Kế hoạch và triển khai sâu rộng cuộc thi trong toàn Học viện và nhận được sự hưởng ứng của đông đảo cán bộ, giảng viên, công nhân viên và học viên trong Học viện. Sau thời gian triển khai, bộ phận Thường trực kính báo cáo Đồng chí Trưởng Ban Tổ chức về tình hình tham gia dự thi và phương án tổ chức đánh giá như sau:
        </p>

        <p class="indent"><b>1. Tình hình tiếp nhận các bài dự thi</b></p>
        <p class="indent">
            Sau quá trình triển khai, kết thúc thời hạn theo quy định, Ban Tổ chức đã nhận được ${this._escHtml(totalReceivedText)} bài dự thi của các tập thể, cá nhân thuộc Học viện. Trong đó có ${this._escHtml(cbgvCountText)} bài dự thi có sự tham gia của các đồng chí cán bộ, giảng viên và ${this._escHtml(hvCountText)} bài dự thi của khối học viên. ${this._escHtml(cfg.eval_strengths)} ${this._escHtml(cfg.eval_weaknesses)}
        </p>
        <p class="indent">
            Căn cứ các quy định của Thể lệ và đề cương định hướng, bộ phận thường trực đã lựa chọn ${qualified.length} bài dự thi có sự đầu tư và chất lượng, trong đó có ${qTeams} bài dự thi theo hình thức tập thể và ${qIndiv} bài dự thi theo hình thức cá nhân để Ban Giám khảo tổ chức đánh giá${parseInt(contest.ministry_quota, 10) > 0 ? ", lựa chọn các tác phẩm xuất sắc gửi dự thi cấp Bộ" : ""} và xếp hạng, trao giải cấp Học viện (Danh sách kèm theo).
        </p>

        <p class="indent"><b>2. Về phương án tổ chức đánh giá</b></p>
        <p class="indent">Căn cứ Kế hoạch tổ chức Cuộc thi, bộ phận thường trực đề xuất phương án tổ chức đánh giá các bài dự thi như sau:</p>
        <p class="indent">- Về thành phần Ban Giám khảo, căn cứ nội dung Cuộc thi, bộ phận thường trực đề xuất thành phần Ban Giám khảo như sau:</p>
        ${judgesHtml}
        <p class="indent">- Về hình thức đánh giá: ${this._escHtml(contest.judging_method || "Ban Giám khảo tổ chức họp và đánh giá trực tiếp.")}</p>
        <p class="indent">- Về tiêu chí đánh giá, thang điểm:</p>
        <p class="indent">+ ${this._escHtml(contest.score_breakdown_note || "Thang điểm chung: 100 điểm, trong đó 90 điểm đánh giá về nội dung và 10 điểm đánh giá về hình thức trình bày.")}</p>
        <p class="indent">+ Thang điểm cụ thể cho từng nội dung căn cứ theo Đề cương và thang điểm chi tiết do Ban Tổ chức ban hành. (Phiếu chấm điểm gửi kèm theo)</p>
        <p class="indent">- Về cách thức đánh giá và xếp hạng: Căn cứ Thể lệ Cuộc thi, trên cơ sở kết quả tổ chức đánh giá của Ban Giám khảo, Ban Tổ chức sẽ lựa chọn ${totalAwardCount || qualified.length} bài có chất lượng tốt nhất để trao giải cấp Học viện với cơ cấu như sau: ${this._escHtml(awardText)}.${this._escHtml(ministrySentence)}</p>

        <p class="indent">
            Trên đây là báo cáo đề xuất về việc tổ chức đánh giá cấp Học viện bài dự thi “${this._escHtml(contest.name || "")}”, bộ phận thường trực kính báo cáo đồng chí Trưởng Ban Tổ chức duyệt để triển khai thực hiện./.
        </p>

        <table class="header-tbl" style="margin-top:16pt;">
            <tr>
                <td style="width:48%;"></td>
                <td style="width:52%;">
                    <div class="bold">${this._nl2br(cfg.standing_signer_title)}</div>
                    <div style="height:55pt;"></div>
                    <div class="bold">${this._escHtml(cfg.standing_signer_name)}</div>
                    ${cfg.standing_signer_sub ? `<div class="bold">${this._escHtml(cfg.standing_signer_sub)}</div>` : ""}
                </td>
            </tr>
        </table>`;

        const fname = `Bao_cao_de_xuat_danh_gia_${(contest.contest_code || "CuocThi").replace(/[^a-zA-Z0-9_-]/g, "")}.doc`;
        this._triggerDownload(new Blob(["\uFEFF" + this._wrapWordDoc(html, false)], { type: "application/msword;charset=utf-8" }), fname);
    },

    exportEntriesCSV(contest, entries) {
        const headers = ["STT", "Mã số", "Loại hình", "Khối tác giả", "Tên nhóm / Tập thể", "Họ và tên tác giả", "Đơn vị", "Thành phần tác phẩm", "Trạng thái sơ loại", "Ngày nộp", "Ghi chú"];
        const blockMap = { "hoc-vien": "Khối Học viên", "can-bo-gv": "Cán bộ, giảng viên", "lien-quan": "Liên quân (CBGV + HV)" };
        const rows = (entries || []).map((e, i) => [
            i + 1,
            e.entry_code || "",
            e.entry_type === "tap-the" ? "Tập thể / Nhóm" : "Cá nhân",
            blockMap[e.author_block] || e.author_block,
            e.group_name || "",
            e.authors_text || "",
            e.units_text || e.primary_unit || "",
            e.components_text || "",
            e.screening_status || "",
            e.submit_date || "",
            e.note || ""
        ]);
        const csv = "\uFEFF" + [headers, ...rows].map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
        const fname = `Danh_sach_bai_du_thi_${(contest?.contest_code || "CuocThi").replace(/[^a-zA-Z0-9_-]/g, "")}.csv`;
        this._triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8;" }), fname);
    }
};
