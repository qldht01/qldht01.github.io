/* ==========================================================================
   DỊCH VỤ DỮ LIỆU & LƯU TRỮ TÀI LIỆU - BỘ PHẬN THAM MƯU, TỔNG HỢP
   File: assets/js/tham-muu-service.js
   ========================================================================== */

const ThamMuuService = {
    BUCKET: "tham-muu-docs",
    MAX_FILE_MB: 20,

    DOC_TYPES: [
        { name: "Kế hoạch", code: "KH" },
        { name: "Tờ trình", code: "TTr" },
        { name: "Công văn", code: "CV" },
        { name: "Báo cáo", code: "BC" },
        { name: "Thông báo", code: "TB" },
        { name: "Quyết định", code: "QĐ" },
        { name: "Giấy mời", code: "GM" },
        { name: "Nghị quyết", code: "NQ" },
        { name: "Biên bản", code: "BB" },
        { name: "Biểu mẫu / Khác", code: "VB" }
    ],

    STATUS_MAP: {
        "tham-muu": ["Dự thảo", "Trình duyệt", "Đã ban hành", "Lưu trữ"],
        "tong-hop": ["Mới tiếp nhận", "Đang xử lý", "Đã tổng hợp", "Lưu trữ"]
    },

    _cfg() {
        return {
            url: DataService._sbUrl,
            key: DataService._sbKey
        };
    },

    _headers(extra = {}) {
        const { key } = this._cfg();
        const h = { apikey: key, ...extra };
        if (key && key.startsWith("eyJ")) {
            h["Authorization"] = `Bearer ${key}`;
        }
        return h;
    },

    _sanitizeFileName(name) {
        const dotIdx = name.lastIndexOf(".");
        const base = dotIdx > 0 ? name.slice(0, dotIdx) : name;
        const ext = dotIdx > 0 ? name.slice(dotIdx).toLowerCase() : "";
        const cleanBase = base
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d")
            .replace(/Đ/g, "D")
            .replace(/[^a-zA-Z0-9_-]+/g, "_")
            .replace(/^_+|_+$/g, "")
            .slice(0, 60) || "tailieu";
        return `${cleanBase}${ext}`;
    },

    async fetchAll() {
        const { url } = this._cfg();
        const [docRes, verRes] = await Promise.all([
            fetch(`${url}/rest/v1/tm_documents?select=*&order=created_at.desc`, {
                headers: this._headers(),
                cache: "no-store"
            }),
            fetch(`${url}/rest/v1/tm_doc_versions?select=*&order=version_no.desc`, {
                headers: this._headers(),
                cache: "no-store"
            })
        ]);

        if (!docRes.ok) {
            throw new Error(`Không tải được dữ liệu văn bản (${docRes.status}): ${await docRes.text()}`);
        }
        const docs = await docRes.json();
        const versions = verRes.ok ? await verRes.json() : [];

        const verMap = new Map();
        versions.forEach(v => {
            if (!verMap.has(v.document_id)) verMap.set(v.document_id, []);
            verMap.get(v.document_id).push(v);
        });

        return docs.map(d => ({
            ...d,
            versions: verMap.get(d.id) || []
        }));
    },

    async uploadFile(file, docId, versionNo) {
        if (!file) return null;
        if (file.size > this.MAX_FILE_MB * 1024 * 1024) {
            throw new Error(`Tệp vượt quá giới hạn ${this.MAX_FILE_MB}MB.`);
        }

        const { url } = this._cfg();
        const year = new Date().getFullYear();
        const safeName = this._sanitizeFileName(file.name);
        const storagePath = `${year}/${docId}/v${versionNo}_${Date.now()}_${safeName}`;

        const res = await fetch(`${url}/storage/v1/object/${this.BUCKET}/${storagePath}`, {
            method: "POST",
            headers: this._headers({
                "Content-Type": file.type || "application/octet-stream",
                "x-upsert": "true"
            }),
            body: file
        });

        if (!res.ok) {
            throw new Error(`Tải tệp lên kho lưu trữ thất bại (${res.status}): ${await res.text()}`);
        }

        return {
            file_name: file.name,
            file_type: file.type || this.guessMimeFromName(file.name),
            file_size: file.size,
            storage_path: storagePath,
            file_url: `${url}/storage/v1/object/public/${this.BUCKET}/${storagePath}`
        };
    },

    guessMimeFromName(name = "") {
        const lower = name.toLowerCase();
        if (lower.endsWith(".pdf")) return "application/pdf";
        if (lower.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        if (lower.endsWith(".doc")) return "application/msword";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        return "application/octet-stream";
    },

    async createDocument(payload, file, currentUser, versionNote = "Bản tải lên đầu tiên") {
        const { url } = this._cfg();
        const insertBody = {
            category: payload.category,
            doc_code: payload.doc_code || "",
            doc_type: payload.doc_type || "Công văn",
            title: payload.title,
            issuer_or_receiver: payload.issuer_or_receiver || "",
            issue_date: payload.issue_date || null,
            deadline: payload.deadline || null,
            status: payload.status || this.STATUS_MAP[payload.category][0],
            folder_tag: payload.folder_tag || "",
            summary: payload.summary || "",
            ocr_text: payload.ocr_text || "",
            has_file: false,
            current_version: 0,
            created_by: currentUser.fullName,
            updated_by: currentUser.fullName
        };

        const res = await fetch(`${url}/rest/v1/tm_documents`, {
            method: "POST",
            headers: this._headers({
                "Content-Type": "application/json",
                "Prefer": "return=representation"
            }),
            body: JSON.stringify(insertBody)
        });
        if (!res.ok) throw new Error(`Lưu hồ sơ thất bại (${res.status}): ${await res.text()}`);
        const [created] = await res.json();

        if (file) {
            const uploaded = await this.uploadFile(file, created.id, 1);
            await this._recordVersion(created.id, 1, uploaded, versionNote, currentUser.fullName);
            const filePatch = {
                has_file: true,
                current_version: 1,
                file_name: uploaded.file_name,
                file_url: uploaded.file_url,
                file_type: uploaded.file_type,
                file_size: uploaded.file_size,
                storage_path: uploaded.storage_path,
                updated_at: new Date().toISOString()
            };
            await this._patchDoc(created.id, filePatch);
            Object.assign(created, filePatch);
        }

        DataService.addLog(
            currentUser.fullName,
            payload.category === "tham-muu" ? "Tạo hồ sơ Tham mưu" : "Tiếp nhận văn bản Tổng hợp",
            `${payload.doc_code ? `[${payload.doc_code}] ` : ""}${payload.title}${file ? ` (kèm tệp v1)` : " (nhập thủ công)"}`
        );
        return created;
    },

    async updateDocument(existingDoc, payload, newFile, versionNote, currentUser) {
        const patchBody = {
            category: payload.category,
            doc_code: payload.doc_code || "",
            doc_type: payload.doc_type || "Công văn",
            title: payload.title,
            issuer_or_receiver: payload.issuer_or_receiver || "",
            issue_date: payload.issue_date || null,
            deadline: payload.deadline || null,
            status: payload.status,
            folder_tag: payload.folder_tag || "",
            summary: payload.summary || "",
            updated_at: new Date().toISOString(),
            ocr_text: payload.ocr_text !== undefined ? payload.ocr_text : (existingDoc.ocr_text || ""),
            updated_by: currentUser.fullName,
        };

        if (newFile) {
            const nextVer = (existingDoc.current_version || 0) + 1;
            const uploaded = await this.uploadFile(newFile, existingDoc.id, nextVer);
            await this._recordVersion(
                existingDoc.id,
                nextVer,
                uploaded,
                versionNote || `Cập nhật phiên bản v${nextVer}`,
                currentUser.fullName
            );
            Object.assign(patchBody, {
                has_file: true,
                current_version: nextVer,
                file_name: uploaded.file_name,
                file_url: uploaded.file_url,
                file_type: uploaded.file_type,
                file_size: uploaded.file_size,
                storage_path: uploaded.storage_path
            });
        }

        await this._patchDoc(existingDoc.id, patchBody);
        DataService.addLog(
            currentUser.fullName,
            newFile ? `Cập nhật tệp v${patchBody.current_version}` : "Chỉnh sửa hồ sơ văn bản",
            `${payload.doc_code ? `[${payload.doc_code}] ` : ""}${payload.title}`
        );
    },

    async addNewVersionOnly(existingDoc, file, note, currentUser) {
        const nextVer = (existingDoc.current_version || 0) + 1;
        const uploaded = await this.uploadFile(file, existingDoc.id, nextVer);
        await this._recordVersion(
            existingDoc.id,
            nextVer,
            uploaded,
            note || `Bổ sung phiên bản v${nextVer}`,
            currentUser.fullName
        );
        await this._patchDoc(existingDoc.id, {
            has_file: true,
            current_version: nextVer,
            file_name: uploaded.file_name,
            file_url: uploaded.file_url,
            file_type: uploaded.file_type,
            file_size: uploaded.file_size,
            storage_path: uploaded.storage_path,
            updated_by: currentUser.fullName,
            updated_at: new Date().toISOString()
        });
        DataService.addLog(
            currentUser.fullName,
            `Tải lên phiên bản v${nextVer}`,
            `${existingDoc.title} (${file.name})`
        );
    },

    async softDelete(doc, currentUser) {
        await this._patchDoc(doc.id, {
            deleted_at: new Date().toISOString(),
            deleted_by: currentUser.fullName,
            updated_at: new Date().toISOString()
        });
        DataService.addLog(currentUser.fullName, "Chuyển hồ sơ vào thùng rác", doc.title);
    },

    async restoreDocument(doc, currentUser) {
        await this._patchDoc(doc.id, {
            deleted_at: null,
            deleted_by: null,
            updated_by: currentUser.fullName,
            updated_at: new Date().toISOString()
        });
        DataService.addLog(currentUser.fullName, "Khôi phục hồ sơ từ thùng rác", doc.title);
    },

    async hardDelete(doc, currentUser) {
        const { url } = this._cfg();
        // Xóa tất cả các phiên bản tệp khỏi Storage Bucket
        const paths = (doc.versions || []).map(v => v.storage_path).filter(Boolean);
        if (doc.storage_path && !paths.includes(doc.storage_path)) paths.push(doc.storage_path);

        for (const p of paths) {
            await fetch(`${url}/storage/v1/object/${this.BUCKET}/${p}`, {
                method: "DELETE",
                headers: this._headers()
            }).catch(() => {});
        }

        const res = await fetch(`${url}/rest/v1/tm_documents?id=eq.${doc.id}`, {
            method: "DELETE",
            headers: this._headers()
        });
        if (!res.ok) throw new Error(`Xóa vĩnh viễn thất bại (${res.status}): ${await res.text()}`);
        DataService.addLog(currentUser.fullName, "Xóa vĩnh viễn hồ sơ", doc.title);
    },

    async _recordVersion(documentId, versionNo, uploaded, note, uploadedBy) {
        const { url } = this._cfg();
        const res = await fetch(`${url}/rest/v1/tm_doc_versions`, {
            method: "POST",
            headers: this._headers({ "Content-Type": "application/json" }),
            body: JSON.stringify({
                document_id: documentId,
                version_no: versionNo,
                file_name: uploaded.file_name,
                file_url: uploaded.file_url,
                file_type: uploaded.file_type,
                file_size: uploaded.file_size,
                storage_path: uploaded.storage_path,
                note: note || "",
                uploaded_by: uploadedBy
            })
        });
        if (!res.ok) throw new Error(`Ghi lịch sử phiên bản thất bại: ${await res.text()}`);
    },

    async _patchDoc(id, body) {
        const { url } = this._cfg();
        const res = await fetch(`${url}/rest/v1/tm_documents?id=eq.${id}`, {
            method: "PATCH",
            headers: this._headers({ "Content-Type": "application/json" }),
            body: JSON.stringify(body)
        });
        if (!res.ok) throw new Error(`Cập nhật hồ sơ thất bại (${res.status}): ${await res.text()}`);
    },

    suggestNextCode(allDocs, docType) {
        const typeObj = this.DOC_TYPES.find(t => t.name === docType) || { code: "VB" };
        const year = String(new Date().getFullYear());
        const sameTypeCount = allDocs.filter(d =>
            d.category === "tham-muu" &&
            d.doc_type === docType &&
            (d.issue_date || d.created_at || "").startsWith(year)
        ).length;
        const nextNum = String(sameTypeCount + 1).padStart(2, "0");
        return `${nextNum}-${typeObj.code}/ĐTN`;
    },

    exportCSV(docs, filenamePrefix = "SoVanBan_ThamMuu") {
        const headers = [
            "STT", "Phân loại", "Số ký hiệu", "Loại văn bản", "Trích yếu nội dung",
            "Nơi ban hành / Nơi nhận", "Ngày ban hành", "Hạn xử lý", "Trạng thái",
            "Túi hồ sơ", "Phiên bản tệp", "Tên tệp gốc", "Người tạo"
        ];
        const escapeCell = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
        const rows = docs.map((d, i) => [
            i + 1,
            d.category === "tham-muu" ? "Tham mưu (Đi)" : "Tổng hợp (Đến)",
            d.doc_code,
            d.doc_type,
            d.title,
            d.issuer_or_receiver,
            d.issue_date || "",
            d.deadline || "",
            d.status,
            d.folder_tag,
            d.has_file ? `v${d.current_version}` : "Chưa có tệp",
            d.file_name || "",
            d.created_by || ""
        ].map(escapeCell).join(","));

        const csv = "\uFEFF" + [headers.map(escapeCell).join(","), ...rows].join("\r\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${filenamePrefix}_${formatISO(new Date())}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }
};