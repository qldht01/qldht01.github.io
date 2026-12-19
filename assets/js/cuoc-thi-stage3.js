/* ==========================================================================
   BỘ PHẬN CUỘC THI - CHẶNG 3 (HOÀN THIỆN, CẮM RÚT ĐỘC LẬP):
   - MỤC 5: BÁO CÁO KẾT QUẢ CUỘC THI • CÔNG VĂN GỬI CẤP BỘ (+ PHỤ LỤC 4 CỘT)
            • THỐNG KÊ TỔNG HỢP TOÀN BỘ PHẬN
   - CHUẨN HÓA THANH 6 MỤC (MỤC 6: THÙNG RÁC)
   File: assets/js/cuoc-thi-stage3.js
   ========================================================================== */

const CuocThiStage3 = {
    subView: "result", // result | ministry | stats
    allEntriesLite: [],
    statsYear: "all",
    statsSearch: "",
    statsSortCol: "total_entries",
    statsSortDir: "desc",
    includeAwardAppendix: true,
    _installed: false,

    esc(s) { return CuocThiApp.esc(s); },
    toast(m, t) { CuocThiApp.toast(m, t); },
    actor() { return CuocThiApp.actor(); },

    // =========================================================================
    // 1. TẢI DỮ LIỆU TỔNG HỢP LIÊN CUỘC THI & TÍNH TOÁN CƠ CẤU GIẢI
    // =========================================================================
    async loadCrossContestEntries() {
        try {
            this.allEntriesLite = (await CuocThiService._request(
                "ct_entries?select=id,contest_id,entry_type,author_block,primary_unit,units_text,screening_status,award_tier,selected_for_ministry&deleted_at=is.null"
            )) || [];
        } catch (err) {
            console.error("CuocThiStage3 loadCrossContestEntries:", err);
            this.allEntriesLite = [];
        }
    },

    _getReportConfig(c) {
        const base = {
            ...CuocThiService.DEFAULT_REPORT_CONFIG,
            result_signer_title: "ỦY VIÊN THƯỜNG TRỰC",
            result_signer_name: "Đại tá Chu Quang Thiện",
            result_signer_sub: "TRƯỞNG PHÒNG CHÍNH TRỊ",
            result_date: CuocThiService._todayISO(),
            ministry_date: CuocThiService._todayISO(),
            ministry_doc_no: "",
            ministry_doc_suffix: "/T01-CT",
            ministry_plan_issuer: "Bộ Công an",
            ministry_places: "- Như trên;\n- Đ/c Giám đốc Học viện (để báo cáo);\n- Lưu: VT, CT."
        };
        return { ...base, ...(c?.report_config || {}) };
    },

    _getAwardedEntries() {
        if (typeof CuocThiStage2 !== "undefined" && typeof CuocThiStage2.getRankedQualifiedEntries === "function") {
            return CuocThiStage2.getRankedQualifiedEntries().filter(e => !!e.award_tier);
        }
        return (CuocThiApp.entries || []).filter(e => e.screening_status === "Đạt vòng chấm" && !!e.award_tier);
    },

    _getMinistryEntries() {
        const list = (CuocThiApp.entries || []).filter(e => !!e.selected_for_ministry);
        return list.sort((a, b) => {
            const oa = parseInt(a.ministry_order, 10) || 9999;
            const ob = parseInt(b.ministry_order, 10) || 9999;
            if (oa !== ob) return oa - ob;
            const sa = a.avg_score !== null && a.avg_score !== undefined ? parseFloat(a.avg_score) : -1;
            const sb = b.avg_score !== null && b.avg_score !== undefined ? parseFloat(b.avg_score) : -1;
            if (sb !== sa) return sb - sa;
            return String(a.entry_code || "").localeCompare(String(b.entry_code || ""), "vi");
        });
    },

    _buildAwardStructureSentence(c, awarded) {
        if (!awarded.length) return "theo cơ cấu Thể lệ Cuộc thi";
        const order = (Array.isArray(c?.award_structure) ? c.award_structure : []).map(a => a.label || a.tier).filter(Boolean);
        const map = new Map();
        order.forEach(t => map.set(t, 0));
        awarded.forEach(e => map.set(e.award_tier, (map.get(e.award_tier) || 0) + 1));

        const parts = [...map.entries()]
            .filter(([, cnt]) => cnt > 0)
            .map(([tier, cnt]) => `${String(cnt).padStart(2, "0")} ${tier}`);
        if (parts.length <= 1) return parts[0] || "";
        return parts.slice(0, -1).join("; ") + " và " + parts[parts.length - 1];
    },

    _getEntryCountStrings(c, cfg) {
        const all = CuocThiApp.entries || [];
        const autoCbgv = all.filter(e => e.author_block === "can-bo-gv" || e.author_block === "lien-quan").length;
        const autoHv = all.filter(e => e.author_block === "hoc-vien").length;
        return {
            total: cfg.totalReceivedText || (c?.total_received_raw > 0 ? String(c.total_received_raw) : String(all.length)),
            cbgv: cfg.cbgvCountText || (c?.raw_cbgv_count > 0 ? String(c.raw_cbgv_count) : String(autoCbgv)),
            hv: cfg.hvCountText || (c?.raw_hv_count > 0 ? String(c.raw_hv_count) : String(autoHv))
        };
    },

    // =========================================================================
    // 2. GIAO DIỆN CHÍNH MỤC 5: BÁO CÁO & CÔNG VĂN (3 PHÂN KHU CON)
    // =========================================================================
    renderReportsTab(container) {
        const c = CuocThiApp.getActiveContest();
        const awarded = this._getAwardedEntries();
        const ministry = this._getMinistryEntries();

        const subBtn = (id, icon, label, badge = null) => {
            const active = this.subView === id;
            return `
            <button type="button" onclick="CuocThiStage3.subView='${id}'; CuocThiApp.renderWorkspace();"
                class="px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${active ? "bg-[#C8102E] text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-[#C8102E]"}">
                <i class="fa-solid ${icon}"></i>
                <span>${label}</span>
                ${badge !== null ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] ${active ? "bg-white/25 text-white" : "bg-white text-slate-700"}">${badge}</span>` : ""}
            </button>`;
        };

        let bodyHtml = "";
        if (this.subView === "stats") bodyHtml = this._buildStatsHTML();
        else if (!c) bodyHtml = `<div class="py-10 text-center text-xs text-slate-500">Vui lòng chọn hoặc tạo cuộc thi ở mục <strong>1. Kế hoạch & Cuộc thi</strong>.</div>`;
        else if (this.subView === "result") bodyHtml = this._buildResultReportHTML(c, awarded, ministry);
        else bodyHtml = this._buildMinistryDispatchHTML(c, ministry);

        container.innerHTML = `
        <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 border border-slate-200 rounded-2xl p-2.5">
                <div class="flex flex-wrap items-center gap-2">
                    ${subBtn("result", "fa-file-signature", "Báo cáo kết quả Cuộc thi", awarded.length)}
                    ${subBtn("ministry", "fa-paper-plane", "Công văn gửi cấp Bộ & Phụ lục", ministry.length)}
                    ${subBtn("stats", "fa-chart-column", "Thống kê tổng hợp", CuocThiApp.contests.length)}
                </div>
                ${c ? `<div class="text-[11px] font-bold text-slate-500 px-2">Hồ sơ đang soạn: <span class="text-[#C8102E] font-extrabold">[${this.esc(c.contest_code || "—")}]</span> ${this.esc(c.short_name || c.name).slice(0, 60)}</div>` : ""}
            </div>
            ${bodyHtml}
        </div>`;
    },

    // --- PHÂN KHU 1: BÁO CÁO KẾT QUẢ CUỘC THI CẤP HỌC VIỆN ---
    _buildResultReportHTML(c, awarded, ministry) {
        const cfg = this._getReportConfig(c);
        const cnt = this._getEntryCountStrings(c, cfg);
        const awardSentence = this._buildAwardStructureSentence(c, awarded);
        const jDateStr = c.judging_date ? CuocThiService._formatDateVN(c.judging_date) : ".../.../......";

        return `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
            <form onsubmit="CuocThiStage3.handleSaveAndExportResult(event)" class="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div class="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 class="font-black text-slate-800 uppercase"><i class="fa-solid fa-sliders text-[#C8102E] mr-1.5"></i>Tùy chỉnh Báo cáo kết quả</h4>
                    <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-extrabold text-[10.5px]">${awarded.length} giải • ${ministry.length} gửi Bộ</span>
                </div>

                <div class="grid grid-cols-3 gap-2 bg-rose-50/50 border border-rose-200 rounded-xl p-2.5">
                    <div>
                        <label class="block text-[10.5px] font-bold text-slate-600 mb-1">Tổng bài nhận</label>
                        <input id="ct3-r-total" type="text" value="${this.esc(cnt.total)}" placeholder="hơn 100" class="w-full border border-slate-300 rounded-lg px-2 py-1.5 bg-white font-bold">
                    </div>
                    <div>
                        <label class="block text-[10.5px] font-bold text-slate-600 mb-1">Bài có CB/GV</label>
                        <input id="ct3-r-cbgv" type="text" value="${this.esc(cnt.cbgv)}" placeholder="10" class="w-full border border-slate-300 rounded-lg px-2 py-1.5 bg-white font-bold">
                    </div>
                    <div>
                        <label class="block text-[10.5px] font-bold text-slate-600 mb-1">Bài Học viên</label>
                        <input id="ct3-r-hv" type="text" value="${this.esc(cnt.hv)}" placeholder="hơn 90" class="w-full border border-slate-300 rounded-lg px-2 py-1.5 bg-white font-bold">
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Ngày báo cáo</label>
                        <input id="ct3-r-date" type="date" value="${this.esc(cfg.result_date || CuocThiService._todayISO())}" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold">
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Ngày họp Ban Giám khảo</label>
                        <input id="ct3-r-jdate" type="date" value="${this.esc(c.judging_date || "")}" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold">
                    </div>
                </div>

                <div>
                    <label class="block text-[11px] font-bold text-slate-600 mb-1">Kính gửi</label>
                    <textarea id="ct3-r-recipient" rows="2" class="w-full border border-slate-300 rounded-xl px-3 py-1.5">${this.esc(cfg.recipient)}</textarea>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                        <label class="block text-[10.5px] font-bold text-slate-600 mb-1">Chức danh ký (dòng 1)</label>
                        <input id="ct3-r-stitle" type="text" value="${this.esc(cfg.result_signer_title)}" class="w-full border border-slate-300 rounded-xl px-2 py-1.5 font-bold">
                    </div>
                    <div>
                        <label class="block text-[10.5px] font-bold text-slate-600 mb-1">Họ tên người ký</label>
                        <input id="ct3-r-sname" type="text" value="${this.esc(cfg.result_signer_name)}" class="w-full border border-slate-300 rounded-xl px-2 py-1.5 font-bold">
                    </div>
                    <div>
                        <label class="block text-[10.5px] font-bold text-slate-600 mb-1">Chức vụ dưới tên</label>
                        <input id="ct3-r-ssub" type="text" value="${this.esc(cfg.result_signer_sub)}" class="w-full border border-slate-300 rounded-xl px-2 py-1.5 font-bold">
                    </div>
                </div>

                <label class="flex items-center gap-2 font-bold text-slate-700 cursor-pointer pt-1">
                    <input id="ct3-r-appendix" type="checkbox" ${this.includeAwardAppendix ? "checked" : ""} onchange="CuocThiStage3.includeAwardAppendix=this.checked" class="w-4 h-4 accent-[#C8102E]">
                    Đính kèm Phụ lục Danh sách đạt giải cấp Học viện
                </label>

                <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                    <button type="submit" class="flex-1 px-3.5 py-2 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] text-white font-extrabold shadow-xs">
                        <i class="fa-solid fa-file-word mr-1"></i>Xuất Word (.doc)
                    </button>
                    <button type="button" onclick="CuocThiStage3.printResultPDF()" class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-extrabold">
                        <i class="fa-solid fa-print mr-1"></i>In / PDF
                    </button>
                </div>
            </form>

            <!-- Xem trước thể thức -->
            <div class="lg:col-span-7 bg-white border border-slate-300 rounded-2xl p-6 shadow-xs font-serif text-[13px] leading-relaxed text-slate-900 space-y-3">
                <div class="text-center border-b border-slate-200 pb-2.5">
                    <div class="font-sans text-[10.5px] font-bold uppercase tracking-wide text-slate-400">Xem trước nhanh — Xuất Word / In PDF đúng khổ A4 chuẩn thể thức</div>
                    <div class="font-bold text-base mt-1.5">BÁO CÁO</div>
                    <div class="font-bold">Kết quả đánh giá cấp Học viện Cuộc thi “${this.esc(c.name)}”</div>
                    <div class="italic text-xs mt-1">Kính gửi: ${this.esc(cfg.recipient).replace(/\n/g, " — ")}</div>
                </div>
                <p class="text-justify indent-7">
                    Thực hiện Kế hoạch số <b>${this.esc(c.plan_no_academy || ".../KH-T01-CT")}</b> ngày <b>${CuocThiService._formatDateVN(c.plan_date_academy)}</b> của Giám đốc Học viện về việc tổ chức Cuộc thi “${this.esc(c.name)}” trong Học viện An ninh nhân dân, Ban Tổ chức đã triển khai sâu rộng cuộc thi trong toàn Học viện và nhận được sự hưởng ứng của đông đảo cán bộ, giảng viên, công nhân viên và học viên trong Học viện. Sau quá trình triển khai, Ban Tổ chức đã nhận <b>${this.esc(cnt.total)}</b> bài dự thi của các tập thể, cá nhân thuộc Học viện, trong đó có <b>${this.esc(cnt.cbgv)}</b> bài dự thi có sự tham gia của các đồng chí cán bộ, giảng viên, <b>${this.esc(cnt.hv)}</b> bài dự thi của khối học viên.
                </p>
                <p class="text-justify indent-7">
                    Căn cứ Thể lệ Cuộc thi, ngày <b>${this.esc(jDateStr)}</b>, Ban Giám khảo đã tổ chức họp, đánh giá; trên cơ sở kết quả đánh giá của Ban Giám khảo, Ban Tổ chức đã lựa chọn <b>${awarded.length}</b> bài dự thi có chất lượng tốt nhất để trao giải cấp Học viện với cơ cấu như sau: <b>${this.esc(awardSentence)}</b>.${ministry.length > 0 ? ` Trong đó, lựa chọn <b>${ministry.length}</b> bài dự thi có chất lượng tốt nhất gửi tham dự vòng thi cấp Bộ Công an theo quy định.` : ""}
                </p>
                <p class="text-justify indent-7">
                    Trên cơ sở kết quả đánh giá của Ban Giám khảo và ý kiến của các thành viên Ban Tổ chức, bộ phận thường trực kính báo cáo Đồng chí Trưởng Ban Tổ chức ký duyệt thông báo kết quả Cuộc thi cấp Học viện để tiến hành các thủ tục khen thưởng theo quy định./.
                </p>
                <div class="flex justify-end pt-3">
                    <div class="text-center w-60 font-bold">
                        <div>${this.esc(cfg.result_signer_title)}</div>
                        <div class="h-10"></div>
                        <div>${this.esc(cfg.result_signer_name)}</div>
                        ${cfg.result_signer_sub ? `<div>${this.esc(cfg.result_signer_sub)}</div>` : ""}
                    </div>
                </div>
            </div>
        </div>`;
    },

    // --- PHÂN KHU 2: CÔNG VĂN GỬI ĐƠN VỊ CẤP BỘ & PHỤ LỤC 4 CỘT ---
    _buildMinistryDispatchHTML(c, ministry) {
        const cfg = this._getReportConfig(c);
        const cnt = this._getEntryCountStrings(c, cfg);
        const isAcademyOnly = /cấp học viện/i.test(c.level_scope || "") && (parseInt(c.ministry_quota, 10) || 0) === 0 && ministry.length === 0;

        return `
        <div class="space-y-4 text-xs">
            ${isAcademyOnly ? `
            <div class="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <span><i class="fa-solid fa-circle-info text-amber-600 mr-1.5"></i>Cuộc thi này đang cấu hình phạm vi <strong>Cấp Học viện</strong> và chưa chọn bài nào gửi cấp Bộ. Nếu có gửi bài lên Bộ, đồng chí tick chọn các bài ở mục <strong>4. Xét giải & Cấp Bộ</strong>.</span>
                <button type="button" onclick="CuocThiApp.switchTab('awards')" class="px-3 py-1 rounded-xl bg-amber-600 text-white font-bold text-[11px]">Mở mục 4 chọn bài</button>
            </div>` : ""}

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <form onsubmit="CuocThiStage3.handleSaveAndExportMinistry(event)" class="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div class="flex items-center justify-between border-b border-slate-100 pb-2">
                        <h4 class="font-black text-slate-800 uppercase"><i class="fa-solid fa-paper-plane text-[#005BAA] mr-1.5"></i>Thông tin Công văn gửi cấp Bộ</h4>
                        <span class="px-2 py-0.5 rounded-full bg-blue-50 text-[#005BAA] font-extrabold text-[10.5px]">${ministry.length}${c.ministry_quota > 0 ? `/${c.ministry_quota}` : ""} bài</span>
                    </div>

                    <div class="grid grid-cols-3 gap-2">
                        <div>
                            <label class="block text-[10.5px] font-bold text-slate-600 mb-1">Số công văn</label>
                            <input id="ct3-m-no" type="text" value="${this.esc(cfg.ministry_doc_no)}" placeholder="Để trống nếu chưa số" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 font-mono font-bold">
                        </div>
                        <div>
                            <label class="block text-[10.5px] font-bold text-slate-600 mb-1">Ký hiệu sau số</label>
                            <input id="ct3-m-suffix" type="text" value="${this.esc(cfg.ministry_doc_suffix || "/T01-CT")}" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 font-mono font-bold">
                        </div>
                        <div>
                            <label class="block text-[10.5px] font-bold text-slate-600 mb-1">Ngày công văn</label>
                            <input id="ct3-m-date" type="date" value="${this.esc(cfg.ministry_date || CuocThiService._todayISO())}" class="w-full border border-slate-300 rounded-xl px-2 py-1.5 font-bold">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Đơn vị nhận (Kính gửi)</label>
                            <input id="ct3-m-receiver" type="text" value="${this.esc(c.ministry_receiver || "Cục Công tác chính trị")}" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Cơ quan ban hành KH cấp Bộ</label>
                            <input id="ct3-m-issuer" type="text" value="${this.esc(cfg.ministry_plan_issuer || "Bộ Công an")}" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 font-semibold">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Số KH cấp Bộ</label>
                            <input id="ct3-m-planno" type="text" value="${this.esc(c.plan_no_ministry || "")}" placeholder="59/KH-BCA-X03" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Ngày KH cấp Bộ</label>
                            <input id="ct3-m-plandate" type="date" value="${this.esc(c.plan_date_ministry || "")}" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Chức danh ký (Học viện)</label>
                            <textarea id="ct3-m-stitle" rows="2" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold">${this.esc(cfg.academy_signer_title)}</textarea>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Họ tên lãnh đạo ký</label>
                            <input id="ct3-m-sname" type="text" value="${this.esc(cfg.academy_signer_name)}" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold">
                            <label class="block text-[10.5px] font-bold text-slate-500 mt-1.5 mb-0.5">Tổng bài tiếp nhận</label>
                            <input id="ct3-m-total" type="text" value="${this.esc(cnt.total)}" class="w-full border border-slate-300 rounded-lg px-2 py-1 font-bold">
                        </div>
                    </div>

                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Nơi nhận</label>
                        <textarea id="ct3-m-places" rows="3" class="w-full border border-slate-300 rounded-xl px-2.5 py-1.5">${this.esc(cfg.ministry_places)}</textarea>
                    </div>

                    <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                        <button type="submit" ${ministry.length === 0 ? "disabled" : ""} class="flex-1 px-3 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] disabled:opacity-40 text-white font-extrabold shadow-xs">
                            <i class="fa-solid fa-file-word mr-1"></i>Xuất Công văn + Phụ lục (.doc)
                        </button>
                        <button type="button" onclick="CuocThiStage3.printMinistryPDF()" ${ministry.length === 0 ? "disabled" : ""} class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white font-extrabold">
                            <i class="fa-solid fa-print mr-1"></i>In / PDF
                        </button>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="CuocThiStage3.sendMinistryDispatchToThamMuu()" ${ministry.length === 0 ? "disabled" : ""} class="flex-1 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 disabled:opacity-40 text-amber-900 font-extrabold text-[11px]">
                            <i class="fa-solid fa-share-from-square mr-1"></i>Gửi dự thảo sang Tham mưu xin số
                        </button>
                        <button type="button" onclick="CuocThiStage3.exportMinistryCSV()" ${ministry.length === 0 ? "disabled" : ""} class="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 font-bold text-[11px]">
                            <i class="fa-solid fa-file-excel text-emerald-600 mr-1"></i>Excel (.csv)
                        </button>
                    </div>
                </form>

                <!-- Bảng Phụ lục 4 cột danh sách bài gửi cấp Bộ -->
                <div class="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <h4 class="font-black text-slate-800 uppercase"><i class="fa-solid fa-list-ol text-[#C8102E] mr-1.5"></i>Phụ lục Danh sách bài gửi dự thi cấp Bộ (${ministry.length} bài)</h4>
                        <button type="button" onclick="CuocThiApp.switchTab('awards')" class="text-[11px] font-bold text-[#005BAA] hover:underline">Sửa danh sách chọn / thứ tự →</button>
                    </div>
                    <div class="overflow-x-auto border border-slate-200 rounded-xl max-h-[520px]">
                        <table class="w-full text-left border-collapse">
                            <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b sticky top-0">
                                <tr>
                                    <th class="py-2 px-2.5 text-center w-10">STT</th>
                                    <th class="py-2 px-2.5">Tên tác giả / Nhóm tác giả</th>
                                    <th class="py-2 px-2.5">Đơn vị</th>
                                    <th class="py-2 px-2.5">Thành phần tác phẩm</th>
                                    <th class="py-2 px-2 text-center w-14">Bỏ chọn</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${ministry.length === 0 ? `<tr><td colspan="5" class="py-10 text-center text-slate-400 italic">Chưa chọn bài nào gửi dự thi cấp Bộ. Vào mục <strong>4. Xét giải & Cấp Bộ</strong> để tick chọn.</td></tr>` : ministry.map((e, i) => `
                                <tr class="border-b border-slate-100 hover:bg-slate-50">
                                    <td class="py-2 px-2.5 text-center font-black text-slate-700 align-top">${i + 1}</td>
                                    <td class="py-2 px-2.5 align-top whitespace-pre-line leading-snug">
                                        ${e.group_name && e.group_name.trim().toLowerCase() !== String(e.authors_text || "").trim().toLowerCase() ? `<div class="font-extrabold text-slate-900">${this.esc(e.group_name)}</div>` : ""}
                                        <div class="font-semibold text-slate-800">${this.esc(e.authors_text)}</div>
                                        <div class="text-[10px] text-slate-400 font-mono mt-0.5">${this.esc(e.entry_code || "")}${e.award_tier ? ` • ${this.esc(e.award_tier)}` : ""}</div>
                                    </td>
                                    <td class="py-2 px-2.5 align-top whitespace-pre-line text-slate-700 leading-snug">${this.esc(e.units_text || e.primary_unit || "—")}</td>
                                    <td class="py-2 px-2.5 align-top whitespace-pre-line text-slate-600 leading-snug">${this.esc(e.components_text || "—")}</td>
                                    <td class="py-2 px-2 text-center align-top">
                                        <button type="button" onclick="CuocThiStage2.toggleMinistrySelect('${e.id}', false)" title="Gỡ khỏi danh sách gửi Bộ" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-xmark"></i></button>
                                    </td>
                                </tr>`).join("")}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>`;
    },

    // --- PHÂN KHU 3: THỐNG KÊ TỔNG HỢP TOÀN BỘ PHẬN ---
    _barRow(label, value, total, colorCls) {
        const pct = total > 0 ? Math.min(100, Math.round((value * 100) / total)) : 0;
        return `
        <div class="space-y-1">
            <div class="flex items-center justify-between text-[11.5px] gap-2">
                <span class="font-semibold text-slate-700 truncate">${this.esc(label)}</span>
                <span class="font-extrabold text-slate-800 shrink-0">${value} <span class="text-slate-400 font-semibold">(${pct}%)</span></span>
            </div>
            <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div class="h-full ${colorCls} rounded-full" style="width:${pct}%"></div>
            </div>
        </div>`;
    },

    toggleStatsSort(col) {
        if (this.statsSortCol === col) this.statsSortDir = this.statsSortDir === "asc" ? "desc" : "asc";
        else { this.statsSortCol = col; this.statsSortDir = col === "name" ? "asc" : "desc"; }
        CuocThiApp.renderWorkspace();
    },

    _statsSortIcon(col) {
        if (this.statsSortCol !== col) return `<i class="fa-solid fa-sort text-slate-300 ml-1"></i>`;
        return this.statsSortDir === "asc" ? `<i class="fa-solid fa-sort-up text-[#C8102E] ml-1"></i>` : `<i class="fa-solid fa-sort-down text-[#C8102E] ml-1"></i>`;
    },

    _buildStatsHTML() {
        const years = [...new Set(CuocThiApp.contests.map(c => c.school_year).filter(Boolean))].sort().reverse();
        const contestsInYear = CuocThiApp.contests.filter(c => this.statsYear === "all" || c.school_year === this.statsYear);
        const cIds = new Set(contestsInYear.map(c => c.id));
        const allEntries = (this.allEntriesLite.length ? this.allEntriesLite : CuocThiApp.entries).filter(e => cIds.has(e.contest_id));

        const totalEntries = allEntries.length;
        const teamCnt = allEntries.filter(e => e.entry_type === "tap-the").length;
        const indivCnt = allEntries.filter(e => e.entry_type === "ca-nhan").length;
        const hvCnt = allEntries.filter(e => e.author_block === "hoc-vien").length;
        const cbgvCnt = allEntries.filter(e => e.author_block === "can-bo-gv").length;
        const lqCnt = allEntries.filter(e => e.author_block === "lien-quan").length;
        const awardedCnt = allEntries.filter(e => !!e.award_tier).length;
        const ministryCnt = allEntries.filter(e => !!e.selected_for_ministry).length;

        // Top đơn vị tham gia nhiều bài nhất
        const unitMap = new Map();
        allEntries.forEach(e => {
            const units = [...new Set(String(e.units_text || e.primary_unit || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean))];
            units.forEach(u => unitMap.set(u, (unitMap.get(u) || 0) + 1));
        });
        const topUnits = [...unitMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
        const maxUnitVal = topUnits[0]?.[1] || 1;

        // Bảng tổng hợp từng cuộc thi
        const q = this.statsSearch.trim().toLowerCase();
        const rows = contestsInYear.map(c => {
            const es = allEntries.filter(e => e.contest_id === c.id);
            return {
                contest: c,
                name: c.name,
                total_entries: es.length,
                qualified: es.filter(e => e.screening_status === "Đạt vòng chấm").length,
                awarded: es.filter(e => !!e.award_tier).length,
                ministry: es.filter(e => !!e.selected_for_ministry).length
            };
        }).filter(r => !q || `${r.contest.contest_code} ${r.name} ${r.contest.status}`.toLowerCase().includes(q));

        const mul = this.statsSortDir === "asc" ? 1 : -1;
        rows.sort((a, b) => {
            if (this.statsSortCol === "name") return a.name.localeCompare(b.name, "vi") * mul;
            return ((a[this.statsSortCol] || 0) - (b[this.statsSortCol] || 0)) * mul;
        });

        return `
        <div class="space-y-4 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                    <select onchange="CuocThiStage3.statsYear=this.value; CuocThiApp.renderWorkspace()" class="border border-slate-300 rounded-xl px-3 py-1.5 font-extrabold text-[#C8102E] bg-rose-50/60">
                        <option value="all" ${this.statsYear === "all" ? "selected" : ""}>Tất cả năm học</option>
                        ${years.map(y => `<option value="${this.esc(y)}" ${this.statsYear === y ? "selected" : ""}>Năm học ${this.esc(y)}</option>`).join("")}
                    </select>
                    <input id="ct3-st-search" type="text" value="${this.esc(this.statsSearch)}" oninput="CuocThiStage3.statsSearch=this.value; CuocThiApp.renderWorkspace(); const el=document.getElementById('ct3-st-search'); if(el){el.focus(); el.setSelectionRange(el.value.length, el.value.length);}" placeholder="Tìm kiếm cuộc thi..." class="border border-slate-300 rounded-xl px-3 py-1.5 w-52">
                </div>
                <button type="button" onclick="CuocThiStage3.exportOverviewStatsCSV()" class="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-extrabold">
                    <i class="fa-solid fa-file-excel mr-1"></i>Xuất thống kê (.csv)
                </button>
            </div>

            <div class="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <div class="rounded-2xl border border-rose-200 bg-rose-50/60 p-3.5">
                    <div class="text-[10.5px] font-bold text-[#C8102E] uppercase">Số Cuộc thi</div>
                    <div class="text-2xl font-black text-[#C8102E] mt-1">${contestsInYear.length}</div>
                </div>
                <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <div class="text-[10.5px] font-bold text-slate-500 uppercase">Tổng bài dự thi</div>
                    <div class="text-2xl font-black text-slate-800 mt-1">${totalEntries}</div>
                </div>
                <div class="rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5">
                    <div class="text-[10.5px] font-bold text-[#005BAA] uppercase">Tập thể / Cá nhân</div>
                    <div class="text-2xl font-black text-[#005BAA] mt-1">${teamCnt} <span class="text-xs font-bold text-slate-500">/ ${indivCnt}</span></div>
                </div>
                <div class="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5">
                    <div class="text-[10.5px] font-bold text-amber-800 uppercase">Bài đạt giải HV</div>
                    <div class="text-2xl font-black text-amber-700 mt-1">${awardedCnt}</div>
                </div>
                <div class="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                    <div class="text-[10.5px] font-bold text-emerald-800 uppercase">Bài gửi cấp Bộ</div>
                    <div class="text-2xl font-black text-emerald-700 mt-1">${ministryCnt}</div>
                </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                    <h4 class="font-black text-slate-800 uppercase border-b border-slate-100 pb-2"><i class="fa-solid fa-layer-group text-[#C8102E] mr-1.5"></i>Cơ cấu đối tượng tham gia</h4>
                    ${totalEntries ? `
                        ${this._barRow("Bài dự thi Tập thể / Nhóm", teamCnt, totalEntries, "bg-[#C8102E]")}
                        ${this._barRow("Bài dự thi Cá nhân", indivCnt, totalEntries, "bg-[#005BAA]")}
                        <div class="pt-2 border-t border-slate-100 space-y-2">
                            ${this._barRow("Khối Học viên", hvCnt, totalEntries, "bg-sky-500")}
                            ${this._barRow("Cán bộ, giảng viên", cbgvCnt, totalEntries, "bg-amber-500")}
                            ${this._barRow("Liên quân (CBGV + Học viên)", lqCnt, totalEntries, "bg-purple-500")}
                        </div>` : `<div class="py-6 text-center text-slate-400 italic">Chưa có dữ liệu bài dự thi.</div>`}
                </div>

                <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                    <h4 class="font-black text-slate-800 uppercase border-b border-slate-100 pb-2"><i class="fa-solid fa-ranking-star text-amber-600 mr-1.5"></i>Đơn vị có nhiều bài dự thi nhất</h4>
                    ${topUnits.length
                        ? topUnits.map(([u, n], idx) => this._barRow(`${idx + 1}. ${u}`, n, maxUnitVal, idx < 3 ? "bg-[#C8102E]" : "bg-[#005BAA]")).join("")
                        : `<div class="py-6 text-center text-slate-400 italic">Chưa có thống kê theo đơn vị.</div>`}
                </div>
            </div>

            <div class="overflow-x-auto border border-slate-200 rounded-xl bg-white">
                <table class="w-full text-left border-collapse">
                    <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b select-none">
                        <tr>
                            <th class="py-2.5 px-3">Mã</th>
                            <th onclick="CuocThiStage3.toggleStatsSort('name')" class="py-2.5 px-3 cursor-pointer">Tên Cuộc thi ${this._statsSortIcon("name")}</th>
                            <th class="py-2.5 px-3">Năm học</th>
                            <th onclick="CuocThiStage3.toggleStatsSort('total_entries')" class="py-2.5 px-3 text-center cursor-pointer">Tổng bài ${this._statsSortIcon("total_entries")}</th>
                            <th onclick="CuocThiStage3.toggleStatsSort('qualified')" class="py-2.5 px-3 text-center cursor-pointer">Vào chấm ${this._statsSortIcon("qualified")}</th>
                            <th onclick="CuocThiStage3.toggleStatsSort('awarded')" class="py-2.5 px-3 text-center cursor-pointer">Đạt giải ${this._statsSortIcon("awarded")}</th>
                            <th onclick="CuocThiStage3.toggleStatsSort('ministry')" class="py-2.5 px-3 text-center cursor-pointer">Gửi cấp Bộ ${this._statsSortIcon("ministry")}</th>
                            <th class="py-2.5 px-3">Trạng thái</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows.length === 0 ? `<tr><td colspan="8" class="py-8 text-center text-slate-400 italic">Không có cuộc thi nào.</td></tr>` : rows.map(r => `
                        <tr class="border-b border-slate-100 hover:bg-slate-50">
                            <td class="py-2.5 px-3 font-mono font-black text-[#C8102E] whitespace-nowrap">${this.esc(r.contest.contest_code)}</td>
                            <td class="py-2.5 px-3 font-bold text-slate-800 cursor-pointer hover:text-[#C8102E]" onclick="CuocThiApp.selectContest('${r.contest.id}', false); CuocThiStage3.subView='result'; CuocThiApp.renderWorkspace();">${this.esc(r.name)}</td>
                            <td class="py-2.5 px-3 whitespace-nowrap text-slate-600">${this.esc(r.contest.school_year)}</td>
                            <td class="py-2.5 px-3 text-center font-black">${r.total_entries}</td>
                            <td class="py-2.5 px-3 text-center font-bold text-emerald-700">${r.qualified}</td>
                            <td class="py-2.5 px-3 text-center font-bold text-amber-700">${r.awarded}</td>
                            <td class="py-2.5 px-3 text-center font-bold text-[#005BAA]">${r.ministry}</td>
                            <td class="py-2.5 px-3 whitespace-nowrap text-[11px] font-bold text-slate-600">${this.esc(r.contest.status)}</td>
                        </tr>`).join("")}
                    </tbody>
                </table>
            </div>
        </div>`;
    },

    // =========================================================================
    // 3. SINH VĂN BẢN WORD (.DOC), IN PDF & GỬI THAM MƯU XIN SỐ
    // =========================================================================
    _buildResultWordInner(c, formVals) {
        const awarded = this._getAwardedEntries();
        const ministry = this._getMinistryEntries();
        const dp = CuocThiService._formatDateParts(formVals.result_date);
        const btcName = c.btc_header_name || `BTC CUỘC THI “${(c.short_name || c.name || "").toUpperCase()}”`;
        const awardSentence = this._buildAwardStructureSentence(c, awarded);
        const jDateStr = formVals.judging_date ? CuocThiService._formatDateVN(formVals.judging_date) : ".../.../......";

        let appendixHtml = "";
        if (this.includeAwardAppendix && awarded.length) {
            const rows = awarded.map((e, i) => `<tr>
                <td class="center">${i + 1}</td>
                <td class="center bold">${CuocThiService._escHtml(e.entry_code || "")}</td>
                <td>${e.group_name && e.group_name.trim().toLowerCase() !== String(e.authors_text || "").trim().toLowerCase() ? `<b>${CuocThiService._escHtml(e.group_name)}</b><br>` : ""}${CuocThiService._nl2br(e.authors_text)}</td>
                <td class="center">${CuocThiService._nl2br(e.units_text || e.primary_unit || "")}</td>
                <td class="center bold">${CuocThiService._escHtml(e.award_tier)}</td>
            </tr>`).join("");
            appendixHtml = `
            <br clear="all" style="page-break-before:always;" />
            <div class="center bold" style="font-size:13.5pt; margin-bottom:8pt; text-transform:uppercase;">
                DANH SÁCH CÁC BÀI DỰ THI ĐẠT GIẢI CẤP HỌC VIỆN<br>
                CUỘC THI “${CuocThiService._escHtml(c.name || "")}”
            </div>
            <table class="data-tbl">
                <thead><tr><th style="width:7%;">STT</th><th style="width:14%;">Mã số</th><th style="width:36%;">Tên tác giả / Nhóm tác giả</th><th style="width:23%;">Đơn vị</th><th style="width:20%;">Giải thưởng</th></tr></thead>
                <tbody>${rows}</tbody>
            </table>`;
        }

        return `
        <table class="header-tbl">
            <tr>
                <td style="width:45%;">
                    <div style="font-size:12pt;">HỌC VIỆN AN NINH NHÂN DÂN</div>
                    <div style="font-size:11pt; font-weight:bold;">${CuocThiService._escHtml(btcName)}</div>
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
            Kết quả đánh giá cấp Học viện Cuộc thi<br>
            “${CuocThiService._escHtml(c.name || "")}”
        </div>
        <div class="center" style="margin-bottom:10pt;">
            <b>Kính gửi:</b> ${CuocThiService._nl2br(formVals.recipient)}
        </div>
        <p class="indent">
            Thực hiện Kế hoạch số ${CuocThiService._escHtml(c.plan_no_academy || ".../KH-T01-CT")} ngày ${CuocThiService._formatDateVN(c.plan_date_academy)} của Giám đốc Học viện về việc tổ chức Cuộc thi “${CuocThiService._escHtml(c.name || "")}” trong Học viện An ninh nhân dân, Ban Tổ chức đã triển khai sâu rộng cuộc thi trong toàn Học viện và nhận được sự hưởng ứng của đông đảo cán bộ, giảng viên, công nhân viên và học viên trong Học viện. Sau quá trình triển khai, Ban Tổ chức đã nhận ${CuocThiService._escHtml(formVals.totalReceivedText)} bài dự thi của các tập thể, cá nhân thuộc Học viện, trong đó có ${CuocThiService._escHtml(formVals.cbgvCountText)} bài dự thi có sự tham gia của các đồng chí cán bộ, giảng viên, ${CuocThiService._escHtml(formVals.hvCountText)} bài dự thi của khối học viên.
        </p>
        <p class="indent">
            Căn cứ Thể lệ Cuộc thi, ngày ${CuocThiService._escHtml(jDateStr)}, Ban Giám khảo đã tổ chức họp, đánh giá; trên cơ sở kết quả đánh giá của Ban Giám khảo, Ban Tổ chức đã lựa chọn ${awarded.length} bài dự thi có chất lượng tốt nhất để trao giải cấp Học viện với cơ cấu như sau: ${CuocThiService._escHtml(awardSentence)}.${ministry.length > 0 ? ` Trong đó, lựa chọn ${ministry.length} bài dự thi có chất lượng tốt nhất gửi tham dự vòng thi cấp Bộ Công an theo quy định.` : ""}
        </p>
        <p class="indent">
            Trên cơ sở kết quả đánh giá của Ban Giám khảo và ý kiến của các thành viên Ban Tổ chức, bộ phận thường trực kính báo cáo Đồng chí Trưởng Ban Tổ chức ký duyệt thông báo kết quả Cuộc thi cấp Học viện để tiến hành các thủ tục khen thưởng theo quy định./.
        </p>
        <table class="header-tbl" style="margin-top:16pt;">
            <tr>
                <td style="width:48%;"></td>
                <td style="width:52%;">
                    <div class="bold">${CuocThiService._nl2br(formVals.result_signer_title)}</div>
                    <div style="height:52pt;"></div>
                    <div class="bold">${CuocThiService._escHtml(formVals.result_signer_name)}</div>
                    ${formVals.result_signer_sub ? `<div class="bold">${CuocThiService._escHtml(formVals.result_signer_sub)}</div>` : ""}
                </td>
            </tr>
        </table>
        ${appendixHtml}`;
    },

    _readResultForm() {
        return {
            totalReceivedText: document.getElementById("ct3-r-total")?.value.trim() || "",
            cbgvCountText: document.getElementById("ct3-r-cbgv")?.value.trim() || "",
            hvCountText: document.getElementById("ct3-r-hv")?.value.trim() || "",
            result_date: document.getElementById("ct3-r-date")?.value || CuocThiService._todayISO(),
            judging_date: document.getElementById("ct3-r-jdate")?.value || null,
            recipient: document.getElementById("ct3-r-recipient")?.value.trim() || "",
            result_signer_title: document.getElementById("ct3-r-stitle")?.value.trim() || "",
            result_signer_name: document.getElementById("ct3-r-sname")?.value.trim() || "",
            result_signer_sub: document.getElementById("ct3-r-ssub")?.value.trim() || ""
        };
    },

    async handleSaveAndExportResult(e) {
        e.preventDefault();
        const c = CuocThiApp.getActiveContest();
        if (!c) return;
        const v = this._readResultForm();
        const nextCfg = { ...(c.report_config || {}), ...v };
        try {
            const patch = { report_config: nextCfg };
            if (v.judging_date) patch.judging_date = v.judging_date;
            await CuocThiService.updateContest(c.id, patch, this.actor());
            c.report_config = nextCfg;
            if (v.judging_date) c.judging_date = v.judging_date;
        } catch {}

        const html = CuocThiService._wrapWordDoc(this._buildResultWordInner(c, v), false);
        const fname = `Bao_cao_ket_qua_${(c.contest_code || "CuocThi").replace(/[^a-zA-Z0-9_-]/g, "")}.doc`;
        CuocThiService._triggerDownload(new Blob(["\uFEFF" + html], { type: "application/msword;charset=utf-8" }), fname);
        this.toast("Đã lưu cấu hình & xuất Báo cáo kết quả Cuộc thi (.doc)!", "success");
    },

    printResultPDF() {
        const c = CuocThiApp.getActiveContest();
        if (!c) return;
        const html = CuocThiService._wrapWordDoc(this._buildResultWordInner(c, this._readResultForm()), false);
        this._openPrintWindow(html, `Báo cáo kết quả - ${c.name}`);
    },

    _readMinistryForm() {
        return {
            ministry_doc_no: document.getElementById("ct3-m-no")?.value.trim() || "",
            ministry_doc_suffix: document.getElementById("ct3-m-suffix")?.value.trim() || "/T01-CT",
            ministry_date: document.getElementById("ct3-m-date")?.value || CuocThiService._todayISO(),
            ministry_receiver: document.getElementById("ct3-m-receiver")?.value.trim() || "Cục Công tác chính trị",
            ministry_plan_issuer: document.getElementById("ct3-m-issuer")?.value.trim() || "Bộ Công an",
            plan_no_ministry: document.getElementById("ct3-m-planno")?.value.trim() || "",
            plan_date_ministry: document.getElementById("ct3-m-plandate")?.value || null,
            academy_signer_title: document.getElementById("ct3-m-stitle")?.value.trim() || "KT. GIÁM ĐỐC\nPHÓ GIÁM ĐỐC",
            academy_signer_name: document.getElementById("ct3-m-sname")?.value.trim() || "",
            totalReceivedText: document.getElementById("ct3-m-total")?.value.trim() || "",
            ministry_places: document.getElementById("ct3-m-places")?.value.trim() || ""
        };
    },

    _buildMinistryWordInner(c, v) {
        const ministry = this._getMinistryEntries();
        const dp = CuocThiService._formatDateParts(v.ministry_date);
        const docNoFull = `${v.ministry_doc_no ? CuocThiService._escHtml(v.ministry_doc_no) : "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"}${CuocThiService._escHtml(v.ministry_doc_suffix)}`;
        const dateHeader = `Hà Nội, ngày ${dp.day} tháng ${dp.month} năm ${dp.year}`;

        const rowsHtml = ministry.map((e, i) => {
            const hasGroup = e.group_name && e.group_name.trim().toLowerCase() !== String(e.authors_text || "").trim().toLowerCase();
            const authorCell = hasGroup
                ? `<b>${CuocThiService._escHtml(e.group_name)}</b><br>${CuocThiService._nl2br(e.authors_text)}`
                : CuocThiService._nl2br(e.authors_text);
            return `<tr>
                <td class="center">${i + 1}</td>
                <td>${authorCell}</td>
                <td class="center">${CuocThiService._nl2br(e.units_text || e.primary_unit || "")}</td>
                <td>${CuocThiService._nl2br(e.components_text || "")}</td>
            </tr>`;
        }).join("");

        return `
        <table class="header-tbl">
            <tr>
                <td style="width:44%;">
                    <div style="font-size:12pt;">BỘ CÔNG AN</div>
                    <div style="font-size:12pt; font-weight:bold;">HỌC VIỆN AN NINH NHÂN DÂN</div>
                    <div style="width:110pt; border-bottom:1px solid #000; margin:3pt auto 6pt;"></div>
                    <div style="font-size:12pt;">Số: ${docNoFull}</div>
                    <div style="font-size:11.5pt; margin-top:3pt;">V/v gửi bài dự thi cấp Bộ Cuộc thi “${CuocThiService._escHtml(c.name || "")}”</div>
                </td>
                <td style="width:56%;">
                    <div style="font-size:12pt; font-weight:bold;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                    <div style="font-size:12.5pt; font-weight:bold;">Độc lập - Tự do - Hạnh phúc</div>
                    <div style="width:140pt; border-bottom:1px solid #000; margin:3pt auto 6pt;"></div>
                    <div style="font-size:12pt; font-style:italic;">${dateHeader}</div>
                </td>
            </tr>
        </table>

        <div class="center" style="margin:12pt 0 10pt;">
            <b>Kính gửi:</b> ${CuocThiService._escHtml(v.ministry_receiver)}
        </div>

        <p class="indent">
            Thực hiện Kế hoạch số ${CuocThiService._escHtml(v.plan_no_ministry || ".../KH-BCA-X03")} ngày ${CuocThiService._formatDateVN(v.plan_date_ministry)} của ${CuocThiService._escHtml(v.ministry_plan_issuer)} về việc tổ chức Cuộc thi “${CuocThiService._escHtml(c.name || "")}”, Học viện ANND đã xây dựng Kế hoạch tổ chức Cuộc thi trong Học viện và nhận được sự hưởng ứng, tham gia của đông đảo cán bộ, giảng viên và học viên toàn Học viện. Sau thời gian triển khai, Ban Tổ chức Cuộc thi cấp Học viện đã tiếp nhận ${CuocThiService._escHtml(v.totalReceivedText)} bài dự thi, trong đó có nhiều công trình có chất lượng, được đầu tư công phu về cả nội dung và hình thức.
        </p>
        <p class="indent">
            Căn cứ Kế hoạch của ${CuocThiService._escHtml(v.ministry_plan_issuer)}, Ban Tổ chức Cuộc thi cấp Học viện đã tổ chức đánh giá và lựa chọn ${ministry.length} bài có chất lượng gửi tham dự Cuộc thi cấp Bộ (Danh sách cụ thể gửi kèm theo Công văn).
        </p>
        <p class="indent">
            Trên đây là kết quả triển khai Cuộc thi “${CuocThiService._escHtml(c.name || "")}” trong Học viện ANND và danh sách các bài gửi dự thi ở cấp Bộ, Học viện trao đổi để các đồng chí tập hợp./.
        </p>

        <table class="header-tbl" style="margin-top:16pt;">
            <tr>
                <td style="width:48%; text-align:left; font-size:11.5pt;">
                    <b><i>Nơi nhận:</i></b><br>
                    ${CuocThiService._nl2br(v.ministry_places)}
                </td>
                <td style="width:52%;">
                    <div class="bold">${CuocThiService._nl2br(v.academy_signer_title)}</div>
                    <div style="height:55pt;"></div>
                    <div class="bold">${CuocThiService._escHtml(v.academy_signer_name)}</div>
                </td>
            </tr>
        </table>

        <br clear="all" style="page-break-before:always;" />

        <table class="header-tbl">
            <tr>
                <td style="width:44%;">
                    <div style="font-size:12pt;">BỘ CÔNG AN</div>
                    <div style="font-size:12pt; font-weight:bold;">HỌC VIỆN AN NINH NHÂN DÂN</div>
                    <div style="width:110pt; border-bottom:1px solid #000; margin:3pt auto 0;"></div>
                </td>
                <td style="width:56%;">
                    <div style="font-size:12pt; font-weight:bold;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                    <div style="font-size:12.5pt; font-weight:bold;">Độc lập - Tự do - Hạnh phúc</div>
                    <div style="width:140pt; border-bottom:1px solid #000; margin:3pt auto 0;"></div>
                </td>
            </tr>
        </table>

        <div class="center bold" style="font-size:14pt; margin-top:10pt;">DANH SÁCH</div>
        <div class="center bold" style="font-size:13pt;">Các bài dự thi gửi tham gia cấp Bộ Cuộc thi “${CuocThiService._escHtml(c.name || "")}”</div>
        <div class="center italic" style="font-size:12pt; margin-bottom:10pt;">(Kèm theo Công văn số ${docNoFull} ngày ${dp.day}/${dp.month}/${dp.year})</div>

        <table class="data-tbl">
            <thead>
                <tr>
                    <th style="width:7%;">STT</th>
                    <th style="width:35%;">Tên tác giả/Nhóm tác giả</th>
                    <th style="width:24%;">Đơn vị</th>
                    <th style="width:34%;">Thành phần tác phẩm</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>`;
    },

    async handleSaveAndExportMinistry(e) {
        e.preventDefault();
        const c = CuocThiApp.getActiveContest();
        if (!c) return;
        const v = this._readMinistryForm();
        const nextCfg = { ...(c.report_config || {}), ...v };
        try {
            const patch = {
                ministry_receiver: v.ministry_receiver,
                plan_no_ministry: v.plan_no_ministry,
                plan_date_ministry: v.plan_date_ministry,
                report_config: nextCfg
            };
            await CuocThiService.updateContest(c.id, patch, this.actor());
            Object.assign(c, patch);
        } catch {}

        const html = CuocThiService._wrapWordDoc(this._buildMinistryWordInner(c, v), false);
        const fname = `Cong_van_gui_cap_Bo_${(c.contest_code || "CuocThi").replace(/[^a-zA-Z0-9_-]/g, "")}.doc`;
        CuocThiService._triggerDownload(new Blob(["\uFEFF" + html], { type: "application/msword;charset=utf-8" }), fname);
        this.toast("Đã xuất Công văn gửi cấp Bộ kèm Phụ lục 4 cột (.doc)!", "success");
    },

    printMinistryPDF() {
        const c = CuocThiApp.getActiveContest();
        if (!c) return;
        const html = CuocThiService._wrapWordDoc(this._buildMinistryWordInner(c, this._readMinistryForm()), false);
        this._openPrintWindow(html, `Công văn gửi cấp Bộ - ${c.name}`);
    },

    async sendMinistryDispatchToThamMuu() {
        const c = CuocThiApp.getActiveContest();
        const ministry = this._getMinistryEntries();
        if (!c || !ministry.length) return;
        const v = this._readMinistryForm();
        const html = CuocThiService._wrapWordDoc(this._buildMinistryWordInner(c, v), false);
        const fname = `DuThao_CongVan_GuiBo_${(c.contest_code || "CuocThi").replace(/[^a-zA-Z0-9_-]/g, "")}.doc`;
        const file = new File([new Blob(["\uFEFF" + html], { type: "application/msword;charset=utf-8" })], fname, { type: "application/msword" });
        try {
            await CuocThiService.sendDraftToThamMuu({
                docType: "Công văn",
                issueDate: v.ministry_date,
                title: `V/v gửi ${ministry.length} bài dự thi cấp Bộ Cuộc thi “${c.name}”`,
                note: `Kính gửi ${v.ministry_receiver}. Đính kèm dự thảo Công văn và Phụ lục ${ministry.length} bài dự thi.`,
                file,
                contestId: null
            }, this.actor());
            this.toast("Đã gửi dự thảo Công văn kèm Phụ lục sang Bộ phận Tham mưu xin số!", "success");
        } catch (err) { this.toast(err.message, "error"); }
    },

    exportMinistryCSV() {
        const c = CuocThiApp.getActiveContest();
        const ministry = this._getMinistryEntries();
        if (!ministry.length) return;
        const headers = ["STT", "Mã số", "Tên tác giả/Nhóm tác giả", "Đơn vị", "Thành phần tác phẩm", "Giải cấp Học viện"];
        const rows = ministry.map((e, i) => [
            i + 1,
            e.entry_code || "",
            e.group_name && e.group_name.trim().toLowerCase() !== String(e.authors_text || "").trim().toLowerCase()
                ? `${e.group_name}\n${e.authors_text}` : e.authors_text,
            e.units_text || e.primary_unit || "",
            e.components_text || "",
            e.award_tier || ""
        ]);
        const csv = "\uFEFF" + [headers, ...rows].map(r => r.map(x => `"${String(x ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
        CuocThiService._triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `DS_Gui_Cap_Bo_${(c?.contest_code || "CuocThi")}.csv`);
    },

    exportOverviewStatsCSV() {
        const contests = CuocThiApp.contests.filter(c => this.statsYear === "all" || c.school_year === this.statsYear);
        const all = this.allEntriesLite.length ? this.allEntriesLite : CuocThiApp.entries;
        const headers = ["Mã cuộc thi", "Tên cuộc thi", "Năm học", "Hình thức", "Số KH Học viện", "Tổng bài", "Vào chấm", "Đạt giải", "Gửi cấp Bộ", "Trạng thái"];
        const rows = contests.map(c => {
            const es = all.filter(e => e.contest_id === c.id);
            return [
                c.contest_code, c.name, c.school_year, c.contest_format, c.plan_no_academy || "",
                es.length, es.filter(e => e.screening_status === "Đạt vòng chấm").length,
                es.filter(e => !!e.award_tier).length, es.filter(e => !!e.selected_for_ministry).length, c.status
            ];
        });
        const csv = "\uFEFF" + [headers, ...rows].map(r => r.map(x => `"${String(x ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
        CuocThiService._triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `Thong_ke_Cuoc_thi_${this.statsYear === "all" ? "TongHop" : this.statsYear.replace(/\s+/g, "")}.csv`);
    },

    _openPrintWindow(htmlDoc, title) {
        const win = window.open("", "_blank");
        if (!win) return this.toast("Trình duyệt đang chặn cửa sổ bật lên — hãy cho phép để In/Lưu PDF.", "warning");
        win.document.write(htmlDoc.replace("<head>", `<head><title>${this.esc(title)}</title>`).replace("</body>", `<script>window.onload=()=>window.print();<\/script></body>`));
        win.document.close();
    },

    // =========================================================================
    // 4. HOOK CẮM RÚT ĐỘC LẬP (CHUẨN HÓA THANH 6 MỤC TRÊN 1 HÀNG NGANG)
    // =========================================================================
    install() {
        if (this._installed || typeof CuocThiApp === "undefined") return;
        this._installed = true;

        const origReloadAll = CuocThiApp.reloadAll.bind(CuocThiApp);
        CuocThiApp.reloadAll = async function () {
            await Promise.all([origReloadAll(), CuocThiStage3.loadCrossContestEntries()]);
            this.renderWorkspace();
        };

        CuocThiApp.renderTabBar = function () {
            const bar = document.getElementById("ct-tab-bar");
            if (!bar) return;
            const trashCount = this.deletedContests.length + this.deletedEntries.length;
            const qualCount = (this.entries || []).filter(e => e.screening_status === "Đạt vòng chấm").length;
            const awardedCount = (this.entries || []).filter(e => e.screening_status === "Đạt vòng chấm" && !!e.award_tier).length;
            const minCount = (this.entries || []).filter(e => !!e.selected_for_ministry).length;
            const tabs = [
                { id: "contests", icon: "fa-flag", label: "1. Kế hoạch & Cuộc thi", count: this.contests.length },
                { id: "entries", icon: "fa-inbox", label: "2. Thu bài & Mã số", count: this.entries.length },
                { id: "judging", icon: "fa-list-check", label: "3. Phiếu chấm & Điểm", count: qualCount },
                { id: "awards", icon: "fa-award", label: "4. Xét giải & Cấp Bộ", count: awardedCount },
                { id: "reports", icon: "fa-file-signature", label: "5. Báo cáo & Công văn", count: minCount },
                { id: "trash", icon: "fa-trash-can", label: "6. Thùng rác", count: trashCount }
            ];
            bar.innerHTML = tabs.map(t => {
                const active = this.activeTab === t.id;
                return `
                <button type="button" onclick="CuocThiApp.switchTab('${t.id}')"
                    class="whitespace-nowrap shrink-0 px-3 py-2.5 text-xs font-extrabold border-b-2 transition flex items-center gap-1.5 ${active ? "border-[#C8102E] text-[#C8102E] bg-rose-50/50" : "border-transparent text-slate-600 hover:text-[#C8102E] hover:bg-slate-100/70"}">
                    <i class="fa-solid ${t.icon}"></i>
                    <span>${t.label}</span>
                    <span class="px-1.5 py-0.5 rounded-full text-[10px] ${active ? "bg-rose-100 text-[#C8102E]" : "bg-slate-200/80 text-slate-600"}">${t.count}</span>
                </button>`;
            }).join("");
        };

        const origRenderWorkspace = CuocThiApp.renderWorkspace.bind(CuocThiApp);
        CuocThiApp.renderWorkspace = function () {
            if (this.activeTab === "reports") {
                this.renderSelectorBar();
                this.renderKPIs();
                this.renderTabBar();
                const body = document.getElementById("ct-tab-body");
                if (body) CuocThiStage3.renderReportsTab(body);
                return;
            }
            origRenderWorkspace();
        };

        if (document.getElementById("ct-workspace")) {
            this.loadCrossContestEntries().then(() => CuocThiApp.renderWorkspace());
        }
    }
};

document.addEventListener("DOMContentLoaded", () => CuocThiStage3.install());
if (document.readyState !== "loading") CuocThiStage3.install();
