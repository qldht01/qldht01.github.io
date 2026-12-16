/* ==========================================================================
   LỚP DỊCH VỤ DỮ LIỆU - BỘ PHẬN HẬU CẦN (CHẶNG 1)
   File: assets/js/hau-can-service.js
   ========================================================================== */

const HauCanService = {
    STORAGE_BUCKET: "hau-can-docs",

    BUDGET_STATUSES: ["Dự thảo", "Trình duyệt", "Đã duyệt", "Đã quyết toán"],

    TX_CATEGORIES: {
        thu: ["Đoàn phí", "Kinh phí cấp trên", "Tài trợ / Xã hội hóa", "Hoàn ứng sự kiện", "Thu khác"],
        chi: ["Chi sự kiện", "Mua sắm vật tư / Khánh tiết", "In ấn / Truyền thông", "Quà tặng / Giải thưởng", "Nước uống / Tiếp khách", "Tạm ứng sự kiện", "Chi khác"]
    },

    _getConfig() {
        const url = (typeof DataService !== "undefined" && (DataService._sbUrl || DataService.sbUrl)) || "";
        const key = (typeof DataService !== "undefined" && (DataService._sbKey || DataService.sbKey)) || "";
        if (!url || !key) {
            throw new Error("Không tìm thấy cấu hình Supabase (_sbUrl / _sbKey) trong data-service.js.");
        }
        return { url: url.replace(/\/$/, ""), key };
    },

    _headers(extra = {}) {
        const { key } = this._getConfig();
        const h = { "apikey": key, ...extra };
        if (key.startsWith("eyJ")) {
            h["Authorization"] = `Bearer ${key}`;
        }
        return h;
    },

    async _request(path, options = {}) {
        const { url } = this._getConfig();
        const headers = this._headers({
            "Content-Type": "application/json",
            ...(options.headers || {})
        });
        const res = await fetch(`${url}/rest/v1/${path}`, { ...options, headers });
        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`Supabase (${res.status}): ${errText}`);
        }
        if (res.status === 204) return null;
        const text = await res.text();
        return text ? JSON.parse(text) : null;
    },

    formatMoney(amount) {
        const n = Math.round(Number(amount) || 0);
        return n.toLocaleString("vi-VN") + " đ";
    },

    // =========================================================================
    // 1. DỰ TRÙ & QUYẾT TOÁN KINH PHÍ (hc_budgets)
    // =========================================================================
    async fetchBudgets(includeDeleted = true) {
        const filter = includeDeleted ? "" : "&deleted_at=is.null";
        return (await this._request(`hc_budgets?select=*${filter}&order=event_date.desc,created_at.desc`)) || [];
    },

    calcBudgetTotals(items = []) {
        let totalEstimated = 0;
        let totalActual = 0;
        const normalized = (Array.isArray(items) ? items : []).map(it => {
            const qty = Number(it.qty) || 0;
            const unitPrice = Math.round(Number(it.unit_price) || 0);
            const est = Math.round(qty * unitPrice);
            const act = Math.round(Number(it.actual_amount) || 0);
            totalEstimated += est;
            totalActual += act;
            return {
                name: (it.name || "").trim(),
                unit: (it.unit || "").trim(),
                qty,
                unit_price: unitPrice,
                estimated_amount: est,
                actual_amount: act,
                note: (it.note || "").trim()
            };
        }).filter(it => it.name);
        return { items: normalized, totalEstimated, totalActual };
    },

    async createBudget(payload, currentUser) {
        const calc = this.calcBudgetTotals(payload.items);
        const body = {
            event_name: (payload.event_name || "").trim(),
            event_date: payload.event_date || (typeof formatISO === "function" ? formatISO(new Date()) : new Date().toISOString().slice(0, 10)),
            proposer: (payload.proposer || currentUser?.fullName || "").trim(),
            status: payload.status || "Dự thảo",
            items: calc.items,
            total_estimated: calc.totalEstimated,
            total_actual: calc.totalActual,
            note: (payload.note || "").trim(),
            created_by: currentUser?.fullName || "Cán bộ Hậu cần",
            updated_by: currentUser?.fullName || "Cán bộ Hậu cần"
        };
        const rows = await this._request("hc_budgets", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async updateBudget(id, payload, currentUser) {
        const body = { ...payload };
        if (Array.isArray(payload.items)) {
            const calc = this.calcBudgetTotals(payload.items);
            body.items = calc.items;
            body.total_estimated = calc.totalEstimated;
            body.total_actual = calc.totalActual;
        }
        body.updated_by = currentUser?.fullName || "Cán bộ Hậu cần";
        body.updated_at = new Date().toISOString();
        const rows = await this._request(`hc_budgets?id=eq.${id}`, {
            method: "PATCH",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async softDeleteBudget(id, currentUser) {
        return await this._request(`hc_budgets?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({
                deleted_at: new Date().toISOString(),
                deleted_by: currentUser?.fullName || "Cán bộ Hậu cần"
            })
        });
    },

    async restoreBudget(id) {
        return await this._request(`hc_budgets?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({ deleted_at: null, deleted_by: null })
        });
    },

    async hardDeleteBudget(id) {
        return await this._request(`hc_budgets?id=eq.${id}`, { method: "DELETE" });
    },

    // =========================================================================
    // 2. SỔ QUỸ THU - CHI & HÓA ĐƠN (hc_transactions)
    // =========================================================================
    async fetchTransactions(includeDeleted = true) {
        const filter = includeDeleted ? "" : "&deleted_at=is.null";
        return (await this._request(`hc_transactions?select=*${filter}&order=tx_date.desc,created_at.desc`)) || [];
    },

    async createTransaction(payload, currentUser) {
        const body = {
            tx_type: payload.tx_type === "thu" ? "thu" : "chi",
            tx_date: payload.tx_date || (typeof formatISO === "function" ? formatISO(new Date()) : new Date().toISOString().slice(0, 10)),
            category: (payload.category || "Chi sự kiện").trim(),
            amount: Math.max(0, Math.round(Number(payload.amount) || 0)),
            budget_id: payload.budget_id || null,
            budget_name: (payload.budget_name || "").trim(),
            counterparty: (payload.counterparty || "").trim(),
            description: (payload.description || "").trim(),
            receipt_url: (payload.receipt_url || "").trim(),
            receipt_name: (payload.receipt_name || "").trim(),
            created_by: currentUser?.fullName || "Cán bộ Hậu cần",
            updated_by: currentUser?.fullName || "Cán bộ Hậu cần"
        };
        const rows = await this._request("hc_transactions", {
            method: "POST",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async updateTransaction(id, payload, currentUser) {
        const body = {
            ...payload,
            updated_by: currentUser?.fullName || "Cán bộ Hậu cần",
            updated_at: new Date().toISOString()
        };
        if (body.amount !== undefined) body.amount = Math.max(0, Math.round(Number(body.amount) || 0));
        const rows = await this._request(`hc_transactions?id=eq.${id}`, {
            method: "PATCH",
            headers: { "Prefer": "return=representation" },
            body: JSON.stringify(body)
        });
        return rows?.[0] || null;
    },

    async softDeleteTransaction(id, currentUser) {
        return await this._request(`hc_transactions?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({
                deleted_at: new Date().toISOString(),
                deleted_by: currentUser?.fullName || "Cán bộ Hậu cần"
            })
        });
    },

    async restoreTransaction(id) {
        return await this._request(`hc_transactions?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({ deleted_at: null, deleted_by: null })
        });
    },

    async hardDeleteTransaction(id) {
        return await this._request(`hc_transactions?id=eq.${id}`, { method: "DELETE" });
    },

    // =========================================================================
    // 3. TẢI ẢNH / PDF HÓA ĐƠN CHỨNG TỪ LÊN SUPABASE STORAGE
    // =========================================================================
    async uploadReceipt(file) {
        if (!file) return null;
        if (file.size > 15 * 1024 * 1024) {
            throw new Error("Tệp chứng từ vượt quá giới hạn 15MB.");
        }
        const { url } = this._getConfig();
        const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
        const safeBase = file.name
            .replace(/\.[^/.]+$/, "")
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-zA-Z0-9_-]+/g, "_")
            .slice(0, 40) || "chung_tu";
        const storagePath = `receipts/${Date.now()}_${safeBase}.${ext}`;

        const res = await fetch(`${url}/storage/v1/object/${this.STORAGE_BUCKET}/${storagePath}`, {
            method: "POST",
            headers: this._headers({
                "Content-Type": file.type || "application/octet-stream",
                "x-upsert": "true"
            }),
            body: file
        });
        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`Lỗi tải tệp chứng từ (${res.status}): ${errText}`);
        }
        return {
            url: `${url}/storage/v1/object/public/${this.STORAGE_BUCKET}/${storagePath}`,
            name: file.name
        };
    }
};