/* ==========================================================================
   BỘ PHẬN CUỘC THI - CHẶNG 2 (CẮM RÚT ĐỘC LẬP, ZERO-DOWNTIME):
   - MỤC 3: KIỂM TRA / DỰNG PHIẾU CHẤM 2 TẦNG (MẪU 03), NHẬP ĐIỂM BGK & XẾP HẠNG
   - MỤC 4: DỰ THẢO DANH SÁCH ĐẠT GIẢI, CHỌN BÀI CẤP BỘ & ĐẨY SANG THI ĐUA
   File: assets/js/cuoc-thi-stage2.js
   ========================================================================== */

const CuocThiStage2 = {
    scores: [],
    blindMode: false,

    // Lọc & phân trang Mục 3 (Phiếu chấm & Điểm)
    jSearch: "",
    jTypeFilter: "all",
    jStatusFilter: "all",
    jPage: 1,
    jPageSize: 20,

    // Lọc & phân trang Mục 4 (Xét giải & Cấp Bộ)
    aSearch: "",
    aTypeFilter: "all",
    aOnlyAwarded: false,
    aOnlyMinistry: false,
    aPage: 1,
    aPageSize: 20,

    // Biến tạm hộp thoại
    _draftRubric: [],
    _scoringEntryId: null,
    _scoringId: null,
    _tdCampaigns: [],
    _installed: false,

    // Khung phiếu mẫu chuẩn 100 điểm (90đ Nội dung + 10đ Hình thức) theo Mẫu 03
    DEFAULT_RUBRIC_TEMPLATE: [
        {
            id: "sec_1", type: "content", max_score: 30,
            title: "Câu 1: Kiến thức nền tảng, truyền thống và ý nghĩa lịch sử",
            criteria: [
                { id: "c_1_1", label: "Xác định mốc sự kiện và bối cảnh lịch sử", desc: "Nêu chính xác ngày, tháng, năm, văn bản quy định và hoàn cảnh lịch sử gắn liền.", max_score: 8 },
                { id: "c_1_2", label: "Phân tích ý nghĩa và giá trị giáo dục truyền thống", desc: "Làm rõ vai trò, giá trị giáo dục truyền thống và động lực thi đua.", max_score: 10 },
                { id: "c_1_3", label: "Liệt kê danh hiệu và phần thưởng cao quý", desc: "Nêu đầy đủ, chính xác các danh hiệu Anh hùng, Huân chương của Đảng, Nhà nước.", max_score: 12 }
            ]
        },
        {
            id: "sec_2", type: "content", max_score: 30,
            title: "Câu 2: Chiến công, thành tích tiêu biểu và cảm nhận cá nhân",
            criteria: [
                { id: "c_2_1", label: "Tóm tắt chiến công, thành tích qua các thời kỳ", desc: "Hệ thống hóa đầy đủ các dấu mốc, chuyên án, thành tích nổi bật.", max_score: 15 },
                { id: "c_2_2", label: "Cảm nhận sâu sắc về chiến công / gương điển hình", desc: "Phân tích tầm vóc, tính chân thực, lập luận chính trị vững vàng, rút ra bài học kinh nghiệm.", max_score: 15 }
            ]
        },
        {
            id: "sec_3", type: "content", max_score: 30,
            title: "Câu 3: Đề xuất, kiến nghị và liên hệ trách nhiệm bản thân",
            criteria: [
                { id: "c_3_1", label: "Phân tích trách nhiệm, nghĩa vụ và quyền lợi", desc: "Nêu đúng cơ sở lý luận và thực tiễn theo định hướng.", max_score: 10 },
                { id: "c_3_2", label: "Đề xuất, kiến nghị giải pháp khả thi", desc: "Gắn với chuyển đổi số, không gian mạng và thực tiễn công tác.", max_score: 10 },
                { id: "c_3_3", label: "Liên hệ trách nhiệm bản thân cụ thể", desc: "Định danh rõ vai trò CB/GV/HV tại Học viện ANND với hành động thiết thực.", max_score: 10 }
            ]
        },
        {
            id: "sec_fmt", type: "format", max_score: 10,
            title: "Điểm hình thức",
            desc: "Thể thức đóng quyển bìa cứng A4, phông chữ chuẩn; đủ thông tin định danh; ảnh minh họa có chú thích, có mục lục & tài liệu tham khảo; văn phong sắc bén, đầu tư công phu.",
            criteria: []
        }
    ],

    esc(s) { return CuocThiApp.esc(s); },
    toast(m, t) { CuocThiApp.toast(m, t); },
    actor() { return CuocThiApp.actor(); },

    // =========================================================================
    // 1. TẢI ĐIỂM CHẤM & TÍNH TOÁN XẾP HẠNG
    // =========================================================================
    async loadScores() {
        const c = CuocThiApp.getActiveContest();
        if (!c) { this.scores = []; return; }
        try {
            this.scores = (await CuocThiService._request(`ct_scores?contest_id=eq.${c.id}&select=*&order=scored_at.asc`)) || [];
        } catch (err) {
            console.error("CuocThiStage2 loadScores error:", err);
            this.scores = [];
        }
    },

    getQualifiedEntries() {
        return (CuocThiApp.entries || []).filter(e => e.screening_status === "Đạt vòng chấm");
    },

    getEntryScores(entryId) {
        return this.scores.filter(s => s.entry_id === entryId);
    },

    calcRubricTotals(rubric) {
        let content = 0, format = 0;
        (rubric || []).forEach(sec => {
            const sub = (sec.criteria && sec.criteria.length)
                ? sec.criteria.reduce((s, x) => s + (parseFloat(x.max_score) || 0), 0)
                : (parseFloat(sec.max_score) || 0);
            if (sec.type === "format") format += sub;
            else content += sub;
        });
        return {
            content: Math.round(content * 100) / 100,
            format: Math.round(format * 100) / 100,
            total: Math.round((content + format) * 100) / 100
        };
    },

    getRankedQualifiedEntries() {
        const list = this.getQualifiedEntries().map(e => {
            const sc = this.getEntryScores(e.id);
            const avg = e.avg_score !== null && e.avg_score !== undefined
                ? parseFloat(e.avg_score)
                : (sc.length ? Math.round((sc.reduce((s, x) => s + (parseFloat(x.total_score) || 0), 0) / sc.length) * 100) / 100 : null);
            return { ...e, _scores: sc, _avg: Number.isFinite(avg) ? avg : null };
        });
        list.sort((a, b) => {
            if (a._avg === null && b._avg === null) return String(a.entry_code || "").localeCompare(String(b.entry_code || ""), "vi");
            if (a._avg === null) return 1;
            if (b._avg === null) return -1;
            if (b._avg !== a._avg) return b._avg - a._avg;
            return String(a.entry_code || "").localeCompare(String(b.entry_code || ""), "vi");
        });
        let rank = 0, prev = null;
        list.forEach((item, idx) => {
            if (item._avg === null) { item._rank = null; return; }
            if (item._avg !== prev) { rank = idx + 1; prev = item._avg; }
            item._rank = rank;
        });
        return list;
    },

    _paginate(list, page, pageSize) {
        const total = list.length;
        const size = Number(pageSize) || 20;
        const totalPages = Math.max(1, Math.ceil(total / size));
        const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
        const start = (safePage - 1) * size;
        return {
            page: safePage,
            totalPages,
            from: total ? start + 1 : 0,
            to: Math.min(total, start + size),
            items: list.slice(start, start + size)
        };
    },

    _pagerHtml(pg, total, pageSize, pageVar, sizeVar) {
        if (!total) return "";
        return `
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-600">
            <div class="flex items-center gap-2">
                <span>Hiển thị <strong>${pg.from}–${pg.to}</strong> / <strong>${total}</strong> bài</span>
                <select onchange="CuocThiStage2.${sizeVar}=parseInt(this.value,10); CuocThiStage2.${pageVar}=1; CuocThiApp.renderWorkspace()" class="border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold bg-white">
                    ${[20, 50, 100].map(n => `<option value="${n}" ${pageSize === n ? "selected" : ""}>${n} dòng/trang</option>`).join("")}
                </select>
            </div>
            <div class="flex items-center gap-1.5">
                <button ${pg.page <= 1 ? "disabled" : ""} onclick="CuocThiStage2.${pageVar}=1; CuocThiApp.renderWorkspace()" class="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold">« Đầu</button>
                <button ${pg.page <= 1 ? "disabled" : ""} onclick="CuocThiStage2.${pageVar}=Math.max(1,${pg.page - 1}); CuocThiApp.renderWorkspace()" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold">‹ Trước</button>
                <span class="px-2.5 py-1 rounded-lg bg-[#C8102E] text-white text-[11px] font-extrabold">Trang ${pg.page} / ${pg.totalPages}</span>
                <button ${pg.page >= pg.totalPages ? "disabled" : ""} onclick="CuocThiStage2.${pageVar}=Math.min(${pg.totalPages},${pg.page + 1}); CuocThiApp.renderWorkspace()" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold">Sau ›</button>
                <button ${pg.page >= pg.totalPages ? "disabled" : ""} onclick="CuocThiStage2.${pageVar}=${pg.totalPages}; CuocThiApp.renderWorkspace()" class="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold">Cuối »</button>
            </div>
        </div>`;
    },

    // =========================================================================
    // 2. MỤC 3: PHIẾU CHẤM (MẪU 03) & CHẤM ĐIỂM BAN GIÁM KHẢO
    // =========================================================================
    renderJudgingTab(container) {
        const c = CuocThiApp.getActiveContest();
        if (!c) {
            container.innerHTML = `<div class="py-10 text-center text-xs text-slate-500">Vui lòng chọn hoặc tạo cuộc thi ở mục <strong>1. Kế hoạch & Cuộc thi</strong>.</div>`;
            return;
        }

        const rubric = Array.isArray(c.rubric_items) ? c.rubric_items : [];
        const rTotals = this.calcRubricTotals(rubric);
        const hasExt = !!c.has_external_rubric;
        const hasRubric = hasExt || rubric.length > 0;

        const ranked = this.getRankedQualifiedEntries();
        const scoredCount = ranked.filter(e => e._avg !== null).length;

        const q = this.jSearch.trim().toLowerCase();
        const filtered = ranked.filter(e => {
            if (this.jTypeFilter !== "all" && e.entry_type !== this.jTypeFilter) return false;
            if (this.jStatusFilter === "scored" && e._avg === null) return false;
            if (this.jStatusFilter === "unscored" && e._avg !== null) return false;
            if (q && !`${e.entry_code} ${e.group_name} ${e.authors_text} ${e.units_text}`.toLowerCase().includes(q)) return false;
            return true;
        });

        const pg = this._paginate(filtered, this.jPage, this.jPageSize);
        this.jPage = pg.page;

        container.innerHTML = `
        <div class="space-y-4">
            <!-- Kiểm tra & Xây dựng Phiếu chấm bài (Mẫu 03) -->
            <div class="rounded-2xl border ${hasRubric ? "border-emerald-200 bg-emerald-50/40" : "border-amber-300 bg-amber-50/60"} p-4">
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div class="space-y-1">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="px-2 py-0.5 rounded-full text-[10.5px] font-extrabold ${hasRubric ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"}">
                                ${hasRubric ? "✓ ĐÃ CÓ PHIẾU CHẤM" : "! CHƯA CÓ PHIẾU CHẤM"}
                            </span>
                            <h4 class="text-xs sm:text-sm font-extrabold text-slate-800">Kiểm tra & Xây dựng Phiếu chấm bài dự thi</h4>
                        </div>
                        <div class="text-xs text-slate-600">
                            ${hasExt
                                ? `Đang dùng <strong>Phiếu chấm có sẵn của cấp trên</strong>${c.rubric_file_url ? ` — <a href="${this.esc(c.rubric_file_url)}" target="_blank" class="text-[#005BAA] font-bold hover:underline"><i class="fa-solid fa-paperclip mr-1"></i>${this.esc(c.rubric_file_name || "Xem tệp phiếu chấm")}</a>` : " (chưa đính kèm tệp)."}`
                                : (rubric.length
                                    ? `Phiếu chấm 2 tầng gồm <strong>${rubric.length} phần</strong> • Nội dung: <strong>${rTotals.content}đ</strong> • Hình thức: <strong>${rTotals.format}đ</strong> • Tổng: <strong class="text-[#C8102E]">${rTotals.total} điểm</strong>.`
                                    : `Cuộc thi chưa có phiếu chấm. Tải tệp phiếu chấm có sẵn của cấp trên hoặc bấm <strong>Xây dựng Phiếu chấm</strong>.`)}
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button onclick="CuocThiStage2.openRubricModal()" class="px-3 py-1.5 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] text-white text-xs font-extrabold shadow-xs">
                            <i class="fa-solid fa-sliders mr-1"></i>${rubric.length ? "Sửa Phiếu chấm" : "Xây dựng Phiếu chấm"}
                        </button>
                        <button onclick="CuocThiStage2.openExternalRubricUpload()" class="px-3 py-1.5 rounded-xl border border-blue-300 bg-white hover:bg-blue-50 text-[#005BAA] text-xs font-extrabold">
                            <i class="fa-solid fa-upload mr-1"></i>Phiếu cấp trên
                        </button>
                        ${rubric.length ? `
                        <button onclick="CuocThiStage2.exportScoreSheetWord(false)" class="px-3 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-extrabold">
                            <i class="fa-solid fa-file-word mr-1"></i>Phiếu mẫu (.docx)
                        </button>
                        <button onclick="CuocThiStage2.exportScoreSheetWord(true)" ${ranked.length === 0 ? "disabled" : ""} class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-extrabold">
                            <i class="fa-solid fa-print mr-1"></i>In ${ranked.length} phiếu kèm Mã
                        </button>` : ""}
                    </div>
                </div>
            </div>

            <!-- Thanh lọc & chế độ chấm phách -->
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                    <select onchange="CuocThiStage2.jTypeFilter=this.value; CuocThiStage2.jPage=1; CuocThiApp.renderWorkspace()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.jTypeFilter === "all" ? "selected" : ""}>Tất cả loại hình</option>
                        <option value="tap-the" ${this.jTypeFilter === "tap-the" ? "selected" : ""}>I. Tập thể / Nhóm</option>
                        <option value="ca-nhan" ${this.jTypeFilter === "ca-nhan" ? "selected" : ""}>II. Cá nhân</option>
                    </select>
                    <select onchange="CuocThiStage2.jStatusFilter=this.value; CuocThiStage2.jPage=1; CuocThiApp.renderWorkspace()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.jStatusFilter === "all" ? "selected" : ""}>Tất cả (${ranked.length} bài đạt sơ loại)</option>
                        <option value="scored" ${this.jStatusFilter === "scored" ? "selected" : ""}>Đã có điểm (${scoredCount})</option>
                        <option value="unscored" ${this.jStatusFilter === "unscored" ? "selected" : ""}>Chưa chấm (${ranked.length - scoredCount})</option>
                    </select>
                    <input id="ct2-j-search" type="text" value="${this.esc(this.jSearch)}" oninput="CuocThiStage2.jSearch=this.value; CuocThiStage2.jPage=1; CuocThiApp.renderWorkspace(); const el=document.getElementById('ct2-j-search'); if(el){el.focus(); el.setSelectionRange(el.value.length, el.value.length);}" placeholder="Tìm mã số, tên, đơn vị..." class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs w-52">
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border ${this.blindMode ? "border-[#C8102E] bg-rose-50 text-[#C8102E]" : "border-slate-300 bg-white text-slate-700"} text-xs font-bold cursor-pointer">
                        <input type="checkbox" ${this.blindMode ? "checked" : ""} onchange="CuocThiStage2.blindMode=this.checked; CuocThiApp.renderWorkspace()" class="accent-[#C8102E]">
                        <i class="fa-solid fa-eye-slash"></i> Ẩn tên tác giả (Chấm phách)
                    </label>
                    <button onclick="CuocThiStage2.exportScoresCSV()" class="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold">
                        <i class="fa-solid fa-file-excel text-emerald-600 mr-1"></i>Bảng điểm (.csv)
                    </button>
                </div>
            </div>

            <!-- Bảng chấm điểm -->
            <div class="overflow-x-auto border border-slate-200 rounded-xl">
                <table class="w-full text-left border-collapse">
                    <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                        <tr>
                            <th class="py-2.5 px-3 text-center w-14">Hạng</th>
                            <th class="py-2.5 px-3 whitespace-nowrap">Mã số bài</th>
                            <th class="py-2.5 px-3">Loại</th>
                            <th class="py-2.5 px-3">${this.blindMode ? "Thông tin phách (Đang ẩn)" : "Tác giả / Nhóm & Đơn vị"}</th>
                            <th class="py-2.5 px-3">Phiếu điểm Giám khảo</th>
                            <th class="py-2.5 px-3 text-center whitespace-nowrap">Điểm TB</th>
                            <th class="py-2.5 px-3 text-right whitespace-nowrap">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${pg.items.length === 0 ? `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-400 italic">Chưa có bài dự thi "Đạt vòng chấm" khớp bộ lọc.</td></tr>` : pg.items.map(e => {
                            const medal = e._rank === 1 ? "🥇 1" : e._rank === 2 ? "🥈 2" : e._rank === 3 ? "🥉 3" : (e._rank || "—");
                            const pills = e._scores.length
                                ? e._scores.map(s => `<button type="button" onclick="CuocThiStage2.openScoreModal('${e.id}', '${s.id}')" title="Sửa phiếu của ${this.esc(s.judge_name)}" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[11px] font-bold text-[#005BAA] mr-1 mb-1">${this.esc(s.judge_name)}: <strong class="text-[#C8102E]">${s.total_score}</strong></button>`).join("")
                                : `<span class="text-[11px] text-slate-400 italic">Chưa có phiếu chấm</span>`;
                            return `
                            <tr class="border-b border-slate-100 hover:bg-slate-50/80">
                                <td class="py-2.5 px-3 text-center font-black text-xs text-slate-700">${medal}</td>
                                <td class="py-2.5 px-3 whitespace-nowrap">
                                    <span class="font-mono text-xs font-black text-[#C8102E] bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg">${this.esc(e.entry_code || "CHƯA MÃ")}</span>
                                </td>
                                <td class="py-2.5 px-3 whitespace-nowrap">
                                    <span class="px-1.5 py-0.5 rounded text-[10px] font-extrabold ${e.entry_type === "tap-the" ? "bg-rose-50 text-[#C8102E]" : "bg-blue-50 text-[#005BAA]"}">${e.entry_type === "tap-the" ? "Tập thể" : "Cá nhân"}</span>
                                </td>
                                <td class="py-2.5 px-3 text-xs">
                                    ${this.blindMode
                                        ? `<span class="text-slate-400 italic"><i class="fa-solid fa-lock mr-1"></i>Ẩn danh tính bài ${this.esc(e.entry_code || "")}</span>`
                                        : `<div class="font-bold text-slate-800">${this.esc(e.group_name || e.authors_text.split("\n")[0])}</div>
                                           <div class="text-[11px] text-slate-500">${this.esc(e.primary_unit || e.units_text.split("\n")[0] || "—")}</div>`}
                                </td>
                                <td class="py-2.5 px-3">${pills}</td>
                                <td class="py-2.5 px-3 text-center whitespace-nowrap">
                                    ${e._avg !== null
                                        ? `<span class="text-sm font-black text-emerald-700">${e._avg.toFixed(2).replace(/\.00$/, "")}</span>`
                                        : `<span class="text-xs text-slate-400">—</span>`}
                                </td>
                                <td class="py-2.5 px-3 text-right whitespace-nowrap">
                                    <button onclick="CuocThiStage2.openScoreModal('${e.id}')" class="px-3 py-1.5 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] text-white text-[11px] font-extrabold">
                                        <i class="fa-solid fa-pen-clip mr-1"></i>Nhập điểm
                                    </button>
                                </td>
                            </tr>`;
                        }).join("")}
                    </tbody>
                </table>
            </div>
            ${this._pagerHtml(pg, filtered.length, this.jPageSize, "jPage", "jPageSize")}
        </div>`;
    },

       // =========================================================================
    // 3. MỤC 4: DỰ THẢO ĐẠT GIẢI, CHỌN BÀI CẤP BỘ & ĐẨY SANG THI ĐUA
    // =========================================================================
    renderAwardsTab(container) {
        const c = CuocThiApp.getActiveContest();
        if (!c) {
            container.innerHTML = `<div class="py-10 text-center text-xs text-slate-500">Vui lòng chọn hoặc tạo cuộc thi trước.</div>`;
            return;
        }

        const ranked = this.getRankedQualifiedEntries();
        const awards = Array.isArray(c.award_structure) ? c.award_structure : [];
        const tierNames = awards.map(a => a.label || a.tier).filter(Boolean);
        const awardedList = ranked.filter(e => !!e.award_tier);
        const ministryList = ranked.filter(e => !!e.selected_for_ministry);
        const quota = parseInt(c.ministry_quota, 10) || 0;
        const unpushedCount = awardedList.filter(e => !e.pushed_to_award_at).length;

        const q = this.aSearch.trim().toLowerCase();
        const filtered = ranked.filter(e => {
            if (this.aTypeFilter !== "all" && e.entry_type !== this.aTypeFilter) return false;
            if (this.aOnlyAwarded && !e.award_tier) return false;
            if (this.aOnlyMinistry && !e.selected_for_ministry) return false;
            if (q && !`${e.entry_code} ${e.group_name} ${e.authors_text} ${e.units_text} ${e.award_tier}`.toLowerCase().includes(q)) return false;
            return true;
        });

        const pg = this._paginate(filtered, this.aPage, this.aPageSize);
        this.aPage = pg.page;

        const tierStatsHtml = awards.map(a => {
            const label = a.label || a.tier;
            const target = parseInt(a.total_count, 10) || ((parseInt(a.team_count, 10) || 0) + (parseInt(a.indiv_count, 10) || 0));
            const cur = awardedList.filter(e => e.award_tier === label).length;
            const cls = target > 0 && cur > target
                ? "bg-rose-50 border-rose-300 text-rose-700"
                : (target > 0 && cur === target ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-white border-slate-200 text-slate-700");
            return `<span class="px-2.5 py-1 rounded-xl border text-xs font-bold ${cls}">${this.esc(label)}: <strong>${cur}</strong>${target ? `/${target}` : ""}</span>`;
        }).join("");

        container.innerHTML = `
        <div class="space-y-4">
            <!-- Thanh đối chiếu cơ cấu giải & chỉ tiêu cấp Bộ -->
            <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-[11px] font-extrabold uppercase text-slate-500 mr-1">Cơ cấu đã gán:</span>
                    ${tierStatsHtml || `<span class="text-xs text-slate-400 italic">Chưa khai báo cơ cấu giải ở Mục 1</span>`}
                    ${quota > 0 ? `<span class="px-2.5 py-1 rounded-xl border text-xs font-extrabold ${ministryList.length > quota ? "bg-rose-100 border-rose-300 text-rose-800" : "bg-blue-50 border-blue-200 text-[#005BAA]"}"><i class="fa-solid fa-paper-plane mr-1"></i>Gửi cấp Bộ: ${ministryList.length}/${quota} bài</span>` : ""}
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    <button onclick="CuocThiStage2.autoAssignAwards()" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow-xs">
                        <i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Tự gợi ý gán giải
                    </button>
                    <button onclick="CuocThiStage2.exportAwardDraftWord()" ${awardedList.length === 0 ? "disabled" : ""} class="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 text-emerald-800 text-xs font-extrabold">
                        <i class="fa-solid fa-file-word mr-1"></i>DS Đạt giải (.doc)
                    </button>
                    <button onclick="CuocThiStage2.openPushToThiDuaModal()" ${awardedList.length === 0 ? "disabled" : ""} class="px-3 py-1.5 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] disabled:opacity-40 text-white text-xs font-extrabold shadow-xs">
                        <i class="fa-solid fa-award mr-1"></i>Đẩy sang Thi đua (${unpushedCount > 0 ? `${unpushedCount} mới` : awardedList.length})
                    </button>
                </div>
            </div>

            <!-- Thanh lọc -->
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                    <select onchange="CuocThiStage2.aTypeFilter=this.value; CuocThiStage2.aPage=1; CuocThiApp.renderWorkspace()" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                        <option value="all" ${this.aTypeFilter === "all" ? "selected" : ""}>Tất cả loại hình</option>
                        <option value="tap-the" ${this.aTypeFilter === "tap-the" ? "selected" : ""}>Tập thể / Nhóm</option>
                        <option value="ca-nhan" ${this.aTypeFilter === "ca-nhan" ? "selected" : ""}>Cá nhân</option>
                    </select>
                    <label class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                        <input type="checkbox" ${this.aOnlyAwarded ? "checked" : ""} onchange="CuocThiStage2.aOnlyAwarded=this.checked; CuocThiStage2.aPage=1; CuocThiApp.renderWorkspace()" class="accent-[#C8102E]"> Bài đạt giải (${awardedList.length})
                    </label>
                    <label class="inline-flex items-center gap-1.5 text-xs font-bold text-[#005BAA] cursor-pointer">
                        <input type="checkbox" ${this.aOnlyMinistry ? "checked" : ""} onchange="CuocThiStage2.aOnlyMinistry=this.checked; CuocThiStage2.aPage=1; CuocThiApp.renderWorkspace()" class="accent-[#005BAA]"> Bài gửi cấp Bộ (${ministryList.length})
                    </label>
                    <input id="ct2-a-search" type="text" value="${this.esc(this.aSearch)}" oninput="CuocThiStage2.aSearch=this.value; CuocThiStage2.aPage=1; CuocThiApp.renderWorkspace(); const el=document.getElementById('ct2-a-search'); if(el){el.focus(); el.setSelectionRange(el.value.length, el.value.length);}" placeholder="Tìm mã, tác giả, giải..." class="border border-slate-300 rounded-xl px-3 py-1.5 text-xs w-48">
                </div>
                <button onclick="CuocThiStage2.exportAwardDraftCSV()" class="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold">
                    <i class="fa-solid fa-file-excel text-emerald-600 mr-1"></i>Xuất Excel (.csv)
                </button>
            </div>

            <!-- Bảng xét giải & chọn gửi cấp Bộ -->
            <div class="overflow-x-auto border border-slate-200 rounded-xl">
                <table class="w-full text-left border-collapse">
                    <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                        <tr>
                            <th class="py-2.5 px-2.5 text-center w-12">Hạng</th>
                            <th class="py-2.5 px-2.5 whitespace-nowrap">Mã số</th>
                            <th class="py-2.5 px-2.5">Tác giả / Nhóm & Đơn vị</th>
                            <th class="py-2.5 px-2.5 text-center whitespace-nowrap">Điểm TB</th>
                            <th class="py-2.5 px-2.5 whitespace-nowrap">Xếp giải cấp Học viện</th>
                            <th class="py-2.5 px-2.5 text-center whitespace-nowrap">Gửi dự thi cấp Bộ</th>
                            <th class="py-2.5 px-2.5 text-center whitespace-nowrap">Thi đua KT</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${pg.items.length === 0 ? `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-400 italic">Không có bài dự thi nào khớp bộ lọc.</td></tr>` : pg.items.map(e => {
                            const tiers = [...new Set([...tierNames, e.award_tier].filter(Boolean))];
                            const showGroup = e.group_name && e.group_name.trim().toLowerCase() !== String(e.authors_text || "").trim().toLowerCase();
                            const unitFirst = e.primary_unit || String(e.units_text || "").split("\n")[0] || "—";
                            return `
                            <tr class="border-b border-slate-100 ${e.award_tier ? "bg-amber-50/25" : "hover:bg-slate-50"}">
                                <td class="py-2 px-2.5 text-center font-black text-xs text-slate-700">${e._rank || "—"}</td>
                                <td class="py-2 px-2.5 whitespace-nowrap">
                                    <div class="font-mono text-xs font-black text-[#C8102E]">${this.esc(e.entry_code || "—")}</div>
                                    <div class="text-[10px] font-bold ${e.entry_type === "tap-the" ? "text-rose-600" : "text-blue-600"}">${e.entry_type === "tap-the" ? "Tập thể" : "Cá nhân"}</div>
                                </td>
                                <td class="py-2 px-2.5 text-xs">
                                    ${showGroup ? `<div class="font-extrabold text-slate-900">${this.esc(e.group_name)}</div>` : ""}
                                    <div class="${showGroup ? "text-slate-600" : "font-bold text-slate-800"} whitespace-pre-line leading-snug">${this.esc(e.authors_text)}</div>
                                    <div class="text-[11px] text-slate-500 mt-0.5">${this.esc(unitFirst)}</div>
                                </td>
                                <td class="py-2 px-2.5 text-center font-black text-sm ${e._avg !== null ? "text-emerald-700" : "text-slate-300"}">${e._avg !== null ? e._avg.toFixed(2).replace(/\.00$/, "") : "—"}</td>
                                <td class="py-2 px-2.5 whitespace-nowrap">
                                    <select onchange="CuocThiStage2.setEntryAward('${e.id}', this.value)" class="border rounded-xl px-2.5 py-1.5 text-xs font-extrabold cursor-pointer ${e.award_tier ? "border-amber-400 bg-amber-50 text-amber-900" : "border-slate-300 bg-white text-slate-500"}">
                                        <option value="">-- Không đạt giải --</option>
                                        ${tiers.map(t => `<option value="${this.esc(t)}" ${e.award_tier === t ? "selected" : ""}>🏆 ${this.esc(t)}</option>`).join("")}
                                    </select>
                                </td>
                                <td class="py-2 px-2.5 text-center whitespace-nowrap">
                                    <div class="inline-flex items-center gap-1.5">
                                        <input type="checkbox" ${e.selected_for_ministry ? "checked" : ""} onchange="CuocThiStage2.toggleMinistrySelect('${e.id}', this.checked)" class="w-4 h-4 accent-[#005BAA] cursor-pointer">
                                        ${e.selected_for_ministry ? `<input type="number" min="1" value="${e.ministry_order || ""}" onchange="CuocThiStage2.setMinistryOrder('${e.id}', this.value)" placeholder="TT" title="Thứ tự trong phụ lục gửi Bộ" class="w-12 border border-blue-300 rounded-lg px-1.5 py-0.5 text-center text-xs font-bold text-[#005BAA]">` : ""}
                                    </div>
                                </td>
                                <td class="py-2 px-2.5 text-center whitespace-nowrap">
                                    ${e.pushed_to_award_at
                                        ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold"><i class="fa-solid fa-check mr-0.5"></i>Đã đẩy</span>`
                                        : `<span class="text-[11px] text-slate-400">—</span>`}
                                </td>
                            </tr>`;
                        }).join("")}
                    </tbody>
                </table>
            </div>
            ${this._pagerHtml(pg, filtered.length, this.aPageSize, "aPage", "aPageSize")}
        </div>`;
    },

    // =========================================================================
    // 4. HỆ THỐNG 4 HỘP THOẠI (MODALS) CHẶNG 2
    // =========================================================================
    closeModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add("hidden");
    },

    ensureModals() {
        if (document.getElementById("ct2-modals-root")) return;
        const root = document.createElement("div");
        root.id = "ct2-modals-root";
        root.innerHTML = `
        <!-- Modal A: Xây dựng Phiếu chấm 2 tầng (Mẫu 03) -->
        <div id="ct2-modal-rubric" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#C8102E] to-[#8C0B20] px-5 py-3.5 text-white flex items-center justify-between shrink-0">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-list-check text-amber-300 mr-1.5"></i>Xây dựng Phiếu chấm điểm</h3>
                    <button type="button" onclick="CuocThiStage2.closeModal('ct2-modal-rubric')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <div class="p-4 overflow-y-auto flex-1 space-y-3 text-xs">
                    <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                        <div id="ct2-rb-summary" class="font-extrabold text-slate-700"></div>
                        <div class="flex flex-wrap items-center gap-1.5">
                            <button type="button" onclick="CuocThiStage2.loadDefaultRubricTemplate()" class="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Nạp mẫu 100đ chuẩn</button>
                            <button type="button" onclick="CuocThiStage2.addRubricSection('content')" class="px-2.5 py-1.5 rounded-lg bg-[#005BAA] text-white font-bold">+ Thêm Câu / Phần ND</button>
                            <button type="button" onclick="CuocThiStage2.addRubricSection('format')" class="px-2.5 py-1.5 rounded-lg bg-slate-700 text-white font-bold">+ Thêm mục Hình thức</button>
                        </div>
                    </div>
                    <div id="ct2-rb-list" class="space-y-3"></div>
                </div>
                <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 shrink-0 text-xs">
                    <button type="button" onclick="CuocThiStage2.closeModal('ct2-modal-rubric')" class="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-600">Hủy</button>
                    <button type="button" onclick="CuocThiStage2.saveRubric()" class="px-5 py-2 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] text-white font-extrabold shadow-sm">Lưu Phiếu chấm</button>
                </div>
            </div>
        </div>

        <!-- Modal B: Đính kèm Phiếu chấm có sẵn của cấp trên -->
        <div id="ct2-modal-ext-rubric" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-paperclip text-amber-300 mr-1.5"></i>Phiếu chấm có sẵn của cấp trên</h3>
                    <button type="button" onclick="CuocThiStage2.closeModal('ct2-modal-ext-rubric')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="CuocThiStage2.handleSaveExternalRubric(event)" class="p-5 space-y-3 text-xs">
                    <label class="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                        <input id="ct2-er-flag" type="checkbox" checked class="accent-[#005BAA]"> Sử dụng Phiếu chấm do cấp trên ban hành
                    </label>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Tệp Phiếu chấm (PDF / Word / Ảnh)</label>
                        <input id="ct2-er-file" type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" class="w-full text-[11px] bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5">
                    </div>
                    <div id="ct2-er-cur" class="text-[11px] text-slate-500"></div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="CuocThiStage2.closeModal('ct2-modal-ext-rubric')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button id="ct2-er-submit" type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white font-extrabold shadow">Lưu xác nhận</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal C: Nhập điểm theo từng Giám khảo -->
        <div id="ct2-modal-score" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#C8102E] to-[#8C0B20] px-5 py-3.5 text-white flex items-center justify-between shrink-0">
                    <h3 id="ct2-ms-title" class="font-extrabold text-sm"><i class="fa-solid fa-pen-clip text-amber-300 mr-1.5"></i>Chấm điểm bài dự thi</h3>
                    <button type="button" onclick="CuocThiStage2.closeModal('ct2-modal-score')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="CuocThiStage2.handleSaveScore(event)" class="flex-1 flex flex-col min-h-0 text-xs">
                    <div class="p-5 overflow-y-auto flex-1 space-y-3">
                        <div id="ct2-ms-entry-banner" class="p-3 rounded-xl bg-rose-50/70 border border-rose-200 text-slate-700"></div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Chọn Giám khảo (từ danh sách BGK)</label>
                                <select id="ct2-ms-judge-sel" onchange="if(this.value) document.getElementById('ct2-ms-judge').value=this.value;" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 bg-slate-50 font-semibold"></select>
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-1">Tên Giám khảo / Hội đồng *</label>
                                <input id="ct2-ms-judge" type="text" required placeholder="VD: Đại tá Chu Quang Thiện hoặc BGK Thống nhất" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                            </div>
                        </div>

                        <div id="ct2-ms-criteria-box" class="space-y-2.5"></div>

                        <div class="grid grid-cols-3 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3">
                            <div>
                                <label class="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">Điểm Nội dung</label>
                                <input id="ct2-ms-content" type="number" step="0.25" min="0" oninput="CuocThiStage2.recalcManualScore()" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 font-black text-slate-800 bg-white text-center">
                            </div>
                            <div>
                                <label class="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">Điểm Hình thức</label>
                                <input id="ct2-ms-format" type="number" step="0.25" min="0" oninput="CuocThiStage2.recalcManualScore()" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 font-black text-slate-800 bg-white text-center">
                            </div>
                            <div>
                                <label class="block text-[10.5px] font-bold text-[#C8102E] uppercase mb-1">Tổng điểm</label>
                                <input id="ct2-ms-total" type="number" step="0.25" min="0" readonly class="w-full border border-rose-300 rounded-lg px-2.5 py-1.5 font-black text-[#C8102E] bg-rose-50 text-center text-sm">
                            </div>
                        </div>

                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Nhận xét của Giám khảo</label>
                            <textarea id="ct2-ms-comment" rows="2" placeholder="Đánh giá ngắn về chất lượng nội dung, hình thức trình bày..." class="w-full border border-slate-300 rounded-xl px-3 py-2"></textarea>
                        </div>
                    </div>
                    <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
                        <button id="ct2-ms-del" type="button" onclick="CuocThiStage2.handleDeleteScore()" class="hidden px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa phiếu này</button>
                        <div class="flex items-center gap-2 ml-auto">
                            <button type="button" onclick="CuocThiStage2.closeModal('ct2-modal-score')" class="px-4 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-600">Hủy</button>
                            <button id="ct2-ms-submit" type="submit" class="px-5 py-2 rounded-xl bg-[#C8102E] hover:bg-[#A50D25] text-white font-extrabold shadow">Lưu phiếu điểm</button>
                        </div>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal D: Đẩy danh sách đạt giải sang Bộ phận Thi đua, khen thưởng -->
        <div id="ct2-modal-thidua" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-amber-600 to-amber-700 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-award text-amber-200 mr-1.5"></i>Chuyển Danh sách đạt giải sang Thi đua, khen thưởng</h3>
                    <button type="button" onclick="CuocThiStage2.closeModal('ct2-modal-thidua')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="CuocThiStage2.handlePushToThiDua(event)" class="p-5 space-y-3 text-xs">
                    <div id="ct2-td-info" class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-semibold"></div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Đợt Khen thưởng đích bên Bộ phận Thi đua</label>
                        <select id="ct2-td-campaign" onchange="document.getElementById('ct2-td-newname-wrap').classList.toggle('hidden', this.value !== '__new__')" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold bg-white"></select>
                    </div>
                    <div id="ct2-td-newname-wrap">
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Tên Đợt khen thưởng mới *</label>
                        <input id="ct2-td-newname" type="text" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                    </div>
                    <div class="grid grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Cấp khen thưởng</label>
                            <select id="ct2-td-level" onchange="CuocThiStage2.syncAwardFormByLevel()" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold bg-slate-50">
                                <option value="Giám đốc Học viện">Giám đốc Học viện</option>
                                <option value="Đoàn Thanh niên Học viện">Đoàn Thanh niên Học viện</option>
                                <option value="Ban Thanh niên CAND">Ban Thanh niên CAND</option>
                                <option value="Bộ Công an">Bộ Công an</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-1">Hình thức khen thưởng</label>
                            <input id="ct2-td-form" type="text" value="Giấy khen Giám đốc Học viện" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-semibold">
                        </div>
                    </div>
                    <label class="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                        <input id="ct2-td-onlynew" type="checkbox" checked class="accent-amber-600"> Chỉ chuyển các bài chưa từng đẩy (tránh tạo trùng hồ sơ)
                    </label>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Cách ghi hồ sơ bài Tập thể / Nhóm</label>
                        <select id="ct2-td-groupmode" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold bg-white">
                            <option value="group">Giữ 01 hồ sơ Tập thể (liệt kê đầy đủ thành viên & đơn vị)</option>
                            <option value="split">Tách từng thành viên trong nhóm thành hồ sơ Cá nhân</option>
                        </select>
                    </div>

                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="CuocThiStage2.closeModal('ct2-modal-thidua')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button id="ct2-td-submit" type="submit" class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold shadow">Chuyển hồ sơ ngay</button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(root);
    },

    // =========================================================================
    // 5. XỬ LÝ XÂY DỰNG PHIẾU CHẤM 2 TẦNG & PHIẾU CẤP TRÊN
    // =========================================================================
    openRubricModal() {
        const c = CuocThiApp.getActiveContest();
        if (!c) return;
        this._draftRubric = Array.isArray(c.rubric_items) && c.rubric_items.length
            ? JSON.parse(JSON.stringify(c.rubric_items))
            : JSON.parse(JSON.stringify(this.DEFAULT_RUBRIC_TEMPLATE));
        this.renderDraftRubric();
        document.getElementById("ct2-modal-rubric").classList.remove("hidden");
    },

    loadDefaultRubricTemplate() {
        if (this._draftRubric.length && !confirm("Thay toàn bộ tiêu chí đang soạn bằng khung mẫu 100 điểm (90đ Nội dung + 10đ Hình thức)?")) return;
        this._draftRubric = JSON.parse(JSON.stringify(this.DEFAULT_RUBRIC_TEMPLATE));
        this.renderDraftRubric();
    },

    addRubricSection(type) {
        const idx = this._draftRubric.filter(s => s.type !== "format").length + 1;
        this._draftRubric.push({
            id: "sec_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
            type,
            title: type === "format" ? "Điểm hình thức" : `Câu ${idx}: `,
            desc: "",
            max_score: type === "format" ? 10 : 20,
            criteria: type === "format" ? [] : [{ id: "c_" + Date.now(), label: "Tiêu chí 1", desc: "", max_score: 10 }]
        });
        this.renderDraftRubric();
    },

    addRubricCriterion(sIdx) {
        const sec = this._draftRubric[sIdx];
        if (!sec) return;
        if (!Array.isArray(sec.criteria)) sec.criteria = [];
        sec.criteria.push({ id: "c_" + Date.now() + "_" + sec.criteria.length, label: "", desc: "", max_score: 5 });
        this.renderDraftRubric();
    },

    updateRubricSummaryUI() {
        const t = this.calcRubricTotals(this._draftRubric);
        const box = document.getElementById("ct2-rb-summary");
        if (box) {
            box.innerHTML = `Nội dung: <span class="text-[#005BAA]">${t.content}đ</span> • Hình thức: <span class="text-amber-700">${t.format}đ</span> • Tổng thang điểm: <span class="text-sm text-[#C8102E]">${t.total} điểm</span>`;
        }
    },

    renderDraftRubric() {
        const box = document.getElementById("ct2-rb-list");
        if (!box) return;
        if (!this._draftRubric.length) {
            box.innerHTML = `<div class="py-6 text-center text-slate-400 italic">Chưa có phần tiêu chí nào. Bấm "Nạp mẫu 100đ chuẩn" hoặc "+ Thêm Câu / Phần ND".</div>`;
            this.updateRubricSummaryUI();
            return;
        }
        box.innerHTML = this._draftRubric.map((sec, sIdx) => {
            const hasSub = Array.isArray(sec.criteria) && sec.criteria.length > 0;
            const secScore = hasSub ? sec.criteria.reduce((s, x) => s + (parseFloat(x.max_score) || 0), 0) : (parseFloat(sec.max_score) || 0);
            return `
            <div class="rounded-xl border ${sec.type === "format" ? "border-amber-200 bg-amber-50/30" : "border-slate-200 bg-white"} p-3 space-y-2">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="px-2 py-0.5 rounded text-[10px] font-extrabold ${sec.type === "format" ? "bg-amber-600 text-white" : "bg-[#005BAA] text-white"}">${sec.type === "format" ? "HÌNH THỨC" : "NỘI DUNG"}</span>
                    <input type="text" value="${this.esc(sec.title)}" oninput="CuocThiStage2._draftRubric[${sIdx}].title=this.value" placeholder="Tiêu đề câu hỏi / phần lớn..." class="flex-1 min-w-[200px] border border-slate-300 rounded-lg px-2.5 py-1.5 font-extrabold text-slate-800 bg-white">
                    <div class="flex items-center gap-1">
                        <span class="text-[11px] font-bold text-slate-500">Điểm:</span>
                        <input type="number" step="0.5" min="0" ${hasSub ? "readonly" : ""} value="${secScore}" oninput="CuocThiStage2._draftRubric[${sIdx}].max_score=parseFloat(this.value)||0; CuocThiStage2.updateRubricSummaryUI()" class="w-16 border border-slate-300 rounded-lg px-2 py-1 text-center font-black ${hasSub ? "bg-slate-100 text-slate-600" : "bg-white text-[#C8102E]"}">
                    </div>
                    ${sec.type !== "format" ? `<button type="button" onclick="CuocThiStage2.addRubricCriterion(${sIdx})" class="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#005BAA] font-bold text-[11px]">+ Tiêu chí con</button>` : ""}
                    <button type="button" onclick="CuocThiStage2._draftRubric.splice(${sIdx},1); CuocThiStage2.renderDraftRubric()" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                </div>
                ${!hasSub ? `
                    <textarea rows="2" oninput="CuocThiStage2._draftRubric[${sIdx}].desc=this.value" placeholder="Mô tả yêu cầu chi tiết cho mục này..." class="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11.5px] bg-white">${this.esc(sec.desc || "")}</textarea>` : `
                    <div class="pl-3 border-l-2 border-blue-200 space-y-1.5">
                        ${sec.criteria.map((cr, cIdx) => `
                        <div class="grid grid-cols-12 gap-1.5 items-start bg-slate-50/70 p-2 rounded-lg">
                            <div class="col-span-12 sm:col-span-4">
                                <input type="text" value="${this.esc(cr.label)}" oninput="CuocThiStage2._draftRubric[${sIdx}].criteria[${cIdx}].label=this.value" placeholder="Tên tiêu chí ${cIdx + 1}" class="w-full border border-slate-300 rounded-lg px-2 py-1 font-bold bg-white">
                            </div>
                            <div class="col-span-9 sm:col-span-6">
                                <textarea rows="2" oninput="CuocThiStage2._draftRubric[${sIdx}].criteria[${cIdx}].desc=this.value" placeholder="Yêu cầu nội dung cần đạt..." class="w-full border border-slate-300 rounded-lg px-2 py-1 text-[11px] bg-white">${this.esc(cr.desc || "")}</textarea>
                            </div>
                            <div class="col-span-3 sm:col-span-2 flex items-center gap-1">
                                <input type="number" step="0.5" min="0" value="${cr.max_score ?? 0}" oninput="CuocThiStage2._draftRubric[${sIdx}].criteria[${cIdx}].max_score=parseFloat(this.value)||0; CuocThiStage2.renderDraftRubric()" class="w-full border border-rose-300 rounded-lg px-1.5 py-1 text-center font-black text-[#C8102E] bg-white">
                                <button type="button" onclick="CuocThiStage2._draftRubric[${sIdx}].criteria.splice(${cIdx},1); CuocThiStage2.renderDraftRubric()" class="text-rose-500 p-1"><i class="fa-solid fa-xmark"></i></button>
                            </div>
                        </div>`).join("")}
                    </div>`}
            </div>`;
        }).join("");
        this.updateRubricSummaryUI();
    },

    async saveRubric() {
        const c = CuocThiApp.getActiveContest();
        if (!c) return;
        const cleaned = this._draftRubric.map(sec => {
            const subs = (sec.criteria || []).filter(cr => (cr.label || cr.desc || "").trim());
            const score = subs.length ? subs.reduce((s, x) => s + (parseFloat(x.max_score) || 0), 0) : (parseFloat(sec.max_score) || 0);
            return { ...sec, max_score: score, criteria: subs };
        });
        const totals = this.calcRubricTotals(cleaned);
        try {
            await CuocThiService.updateContest(c.id, {
                rubric_items: cleaned,
                has_external_rubric: false,
                max_score: totals.total || 100,
                score_breakdown_note: `Thang điểm chung: ${totals.total} điểm, trong đó ${totals.content} điểm đánh giá về nội dung và ${totals.format} điểm đánh giá về hình thức trình bày.`
            }, this.actor());
            c.rubric_items = cleaned;
            c.has_external_rubric = false;
            c.max_score = totals.total || 100;
            this.closeModal("ct2-modal-rubric");
            this.toast(`Đã lưu Phiếu chấm (${totals.total} điểm)!`, "success");
            CuocThiApp.renderWorkspace();
        } catch (err) { this.toast(err.message, "error"); }
    },

    openExternalRubricUpload() {
        const c = CuocThiApp.getActiveContest();
        if (!c) return;
        document.getElementById("ct2-er-flag").checked = true;
        document.getElementById("ct2-er-file").value = "";
        document.getElementById("ct2-er-cur").innerHTML = c.rubric_file_url
            ? `Tệp hiện tại: <a href="${this.esc(c.rubric_file_url)}" target="_blank" class="text-[#005BAA] font-bold hover:underline">${this.esc(c.rubric_file_name || "Xem tệp")}</a>`
            : "Chưa có tệp đính kèm.";
        document.getElementById("ct2-modal-ext-rubric").classList.remove("hidden");
    },

    async handleSaveExternalRubric(e) {
        e.preventDefault();
        const c = CuocThiApp.getActiveContest();
        if (!c) return;
        const btn = document.getElementById("ct2-er-submit");
        btn.disabled = true; btn.textContent = "Đang lưu...";
        try {
            const file = document.getElementById("ct2-er-file").files?.[0] || null;
            const patch = { has_external_rubric: document.getElementById("ct2-er-flag").checked };
            if (file) {
                const up = await CuocThiService.uploadFile(file, `rubrics/${c.contest_code || c.id}`);
                patch.rubric_file_url = up.file_url;
                patch.rubric_file_name = up.file_name;
            }
            await CuocThiService.updateContest(c.id, patch, this.actor());
            Object.assign(c, patch);
            this.closeModal("ct2-modal-ext-rubric");
            this.toast("Đã cập nhật thông tin Phiếu chấm cấp trên!", "success");
            CuocThiApp.renderWorkspace();
        } catch (err) { this.toast(err.message, "error"); }
        finally { btn.disabled = false; btn.textContent = "Lưu xác nhận"; }
    },

    // =========================================================================
    // 6. NHẬP ĐIỂM GIÁM KHẢO & TỰ TÍNH ĐIỂM TRUNG BÌNH
    // =========================================================================
    openScoreModal(entryId, scoreId = null) {
        const c = CuocThiApp.getActiveContest();
        const e = (CuocThiApp.entries || []).find(x => x.id === entryId);
        if (!c || !e) return;

        this._scoringEntryId = entryId;
        this._scoringId = scoreId;
        const sc = scoreId ? this.scores.find(s => s.id === scoreId) : null;
        const rubric = Array.isArray(c.rubric_items) ? c.rubric_items : [];

        document.getElementById("ct2-ms-title").innerHTML = `<i class="fa-solid fa-pen-clip text-amber-300 mr-1.5"></i>${sc ? "Cập nhật" : "Nhập"} Phiếu điểm — Mã bài ${this.esc(e.entry_code || "CHƯA MÃ")}`;
        document.getElementById("ct2-ms-entry-banner").innerHTML = this.blindMode
            ? `Mã số bài: <strong class="font-mono text-[#C8102E]">${this.esc(e.entry_code || "—")}</strong> • <em>Đang bật chế độ Chấm phách (ẩn tên tác giả)</em>`
            : `Mã số: <strong class="font-mono text-[#C8102E]">${this.esc(e.entry_code || "—")}</strong> • <strong>${this.esc(e.group_name || e.authors_text.split("\n")[0])}</strong> (${this.esc(e.primary_unit || "—")})`;

        const judges = Array.isArray(c.judges) ? c.judges : [];
        const sel = document.getElementById("ct2-ms-judge-sel");
        sel.innerHTML = `<option value="">-- Chọn từ Ban Giám khảo --</option>` +
            `<option value="Điểm thống nhất BGK">Điểm thống nhất Ban Giám khảo</option>` +
            judges.map(j => `<option value="${this.esc(j.full_name)}" ${sc?.judge_name === j.full_name ? "selected" : ""}>${this.esc(j.full_name)}${j.role ? ` (${this.esc(j.role)})` : ""}</option>`).join("");

        document.getElementById("ct2-ms-judge").value = sc?.judge_name || (judges[0]?.full_name || "Điểm thống nhất BGK");
        document.getElementById("ct2-ms-comment").value = sc?.comment || "";
        document.getElementById("ct2-ms-del").classList.toggle("hidden", !sc);

        const critBox = document.getElementById("ct2-ms-criteria-box");
        const contentInp = document.getElementById("ct2-ms-content");
        const formatInp = document.getElementById("ct2-ms-format");

        if (rubric.length && !c.has_external_rubric) {
            const detail = sc?.scores_detail || {};
            critBox.innerHTML = rubric.map(sec => {
                const hasSub = sec.criteria && sec.criteria.length;
                if (!hasSub) {
                    const val = detail[sec.id] ?? "";
                    return `
                    <div class="p-2.5 rounded-xl border border-amber-200 bg-amber-50/40 flex items-center justify-between gap-2">
                        <div>
                            <div class="font-extrabold text-slate-800">${this.esc(sec.title)} <span class="text-amber-700">(Tối đa ${sec.max_score}đ)</span></div>
                            ${sec.desc ? `<div class="text-[10.5px] text-slate-500">${this.esc(sec.desc)}</div>` : ""}
                        </div>
                        <input type="number" step="0.25" min="0" max="${sec.max_score}" data-rb-id="${this.esc(sec.id)}" data-rb-type="${sec.type}" value="${val}" oninput="CuocThiStage2.recalcFromRubric()" class="ct2-rb-inp w-20 border border-amber-400 rounded-lg px-2 py-1.5 text-center font-black bg-white">
                    </div>`;
                }
                return `
                <div class="p-2.5 rounded-xl border border-slate-200 bg-white space-y-1.5">
                    <div class="font-extrabold text-[#005BAA]">${this.esc(sec.title)} <span class="text-slate-500">(${sec.max_score}đ)</span></div>
                    ${sec.criteria.map((cr, idx) => {
                        const val = detail[cr.id] ?? "";
                        return `
                        <div class="flex items-center justify-between gap-2 pl-2 py-1 border-t border-slate-100">
                            <div class="text-[11.5px] text-slate-700"><strong>${idx + 1}.</strong> ${this.esc(cr.label)} <span class="text-slate-400">(Tối đa ${cr.max_score}đ)</span></div>
                            <input type="number" step="0.25" min="0" max="${cr.max_score}" data-rb-id="${this.esc(cr.id)}" data-rb-type="${sec.type}" value="${val}" oninput="CuocThiStage2.recalcFromRubric()" class="ct2-rb-inp w-20 border border-slate-300 rounded-lg px-2 py-1 text-center font-black bg-slate-50">
                        </div>`;
                    }).join("")}
                </div>`;
            }).join("");
            contentInp.readOnly = true;
            formatInp.readOnly = true;
            if (sc) {
                contentInp.value = sc.content_score ?? 0;
                formatInp.value = sc.format_score ?? 0;
                document.getElementById("ct2-ms-total").value = sc.total_score ?? 0;
            } else {
                this.recalcFromRubric();
            }
        } else {
            critBox.innerHTML = `<div class="text-[11px] text-slate-500 italic bg-blue-50 border border-blue-200 rounded-xl p-2.5">Cuộc thi dùng phiếu chấm cấp trên (hoặc chưa dựng tiêu chí chi tiết). Nhập trực tiếp Điểm Nội dung và Điểm Hình thức bên dưới.</div>`;
            contentInp.readOnly = false;
            formatInp.readOnly = false;
            contentInp.value = sc?.content_score ?? "";
            formatInp.value = sc?.format_score ?? "";
            this.recalcManualScore();
        }
        document.getElementById("ct2-modal-score").classList.remove("hidden");
    },

    recalcFromRubric() {
        let content = 0, format = 0;
        document.querySelectorAll("#ct2-ms-criteria-box .ct2-rb-inp").forEach(inp => {
            const max = parseFloat(inp.max);
            let v = parseFloat(inp.value) || 0;
            if (Number.isFinite(max) && v > max) { v = max; inp.value = max; }
            if (v < 0) { v = 0; inp.value = 0; }
            if (inp.dataset.rbType === "format") format += v;
            else content += v;
        });
        content = Math.round(content * 100) / 100;
        format = Math.round(format * 100) / 100;
        document.getElementById("ct2-ms-content").value = content;
        document.getElementById("ct2-ms-format").value = format;
        document.getElementById("ct2-ms-total").value = Math.round((content + format) * 100) / 100;
    },

    recalcManualScore() {
        const c = parseFloat(document.getElementById("ct2-ms-content").value) || 0;
        const f = parseFloat(document.getElementById("ct2-ms-format").value) || 0;
        document.getElementById("ct2-ms-total").value = Math.round((c + f) * 100) / 100;
    },

    async _syncEntryAvgScore(entryId) {
        const list = this.scores.filter(s => s.entry_id === entryId);
        const avg = list.length
            ? Math.round((list.reduce((s, x) => s + (parseFloat(x.total_score) || 0), 0) / list.length) * 100) / 100
            : null;
        await CuocThiService.updateEntry(entryId, { avg_score: avg }, this.actor());
        const target = (CuocThiApp.entries || []).find(e => e.id === entryId);
        if (target) target.avg_score = avg;
    },

    async handleSaveScore(e) {
        e.preventDefault();
        const c = CuocThiApp.getActiveContest();
        if (!c || !this._scoringEntryId) return;
        const btn = document.getElementById("ct2-ms-submit");
        btn.disabled = true; btn.textContent = "Đang lưu...";
        try {
            const detail = {};
            document.querySelectorAll("#ct2-ms-criteria-box .ct2-rb-inp").forEach(inp => {
                detail[inp.dataset.rbId] = parseFloat(inp.value) || 0;
            });
            const payload = {
                contest_id: c.id,
                entry_id: this._scoringEntryId,
                judge_name: document.getElementById("ct2-ms-judge").value.trim(),
                scores_detail: detail,
                content_score: parseFloat(document.getElementById("ct2-ms-content").value) || 0,
                format_score: parseFloat(document.getElementById("ct2-ms-format").value) || 0,
                total_score: parseFloat(document.getElementById("ct2-ms-total").value) || 0,
                comment: document.getElementById("ct2-ms-comment").value.trim(),
                scored_at: new Date().toISOString(),
                updated_by: this.actor()
            };

            if (this._scoringId) {
                await CuocThiService._request(`ct_scores?id=eq.${this._scoringId}`, { method: "PATCH", body: JSON.stringify(payload) });
            } else {
                await CuocThiService._request("ct_scores", { method: "POST", body: JSON.stringify(payload) });
            }
            await this.loadScores();
            await this._syncEntryAvgScore(this._scoringEntryId);
            this.closeModal("ct2-modal-score");
            this.toast("Đã lưu phiếu điểm & cập nhật điểm trung bình!", "success");
            CuocThiApp.renderWorkspace();
        } catch (err) { this.toast(err.message, "error"); }
        finally { btn.disabled = false; btn.textContent = "Lưu phiếu điểm"; }
    },

    async handleDeleteScore() {
        if (!this._scoringId || !confirm("Xóa phiếu chấm điểm này?")) return;
        try {
            await CuocThiService._request(`ct_scores?id=eq.${this._scoringId}`, { method: "DELETE" });
            await this.loadScores();
            await this._syncEntryAvgScore(this._scoringEntryId);
            this.closeModal("ct2-modal-score");
            this.toast("Đã xóa phiếu chấm điểm.", "info");
            CuocThiApp.renderWorkspace();
        } catch (err) { this.toast(err.message, "error"); }
    },

    // =========================================================================
    // 7. XÉT GIẢI, CHỌN BÀI CẤP BỘ & ĐẨY SANG BỘ PHẬN THI ĐUA, KHEN THƯỞNG
    // =========================================================================
    async setEntryAward(entryId, tier) {
        try {
            await CuocThiService.updateEntry(entryId, { award_tier: tier || "" }, this.actor());
            const item = CuocThiApp.entries.find(e => e.id === entryId);
            if (item) item.award_tier = tier || "";
            CuocThiApp.renderWorkspace();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async toggleMinistrySelect(entryId, checked) {
        const c = CuocThiApp.getActiveContest();
        const quota = parseInt(c?.ministry_quota, 10) || 0;
        const current = CuocThiApp.entries.filter(e => e.selected_for_ministry);
        if (checked && quota > 0 && current.length >= quota) {
            if (!confirm(`Đã đủ chỉ tiêu gửi cấp Bộ (${quota} bài). Vẫn muốn chọn thêm bài này?`)) {
                CuocThiApp.renderWorkspace();
                return;
            }
        }
        const maxOrder = current.reduce((m, x) => Math.max(m, parseInt(x.ministry_order, 10) || 0), 0);
        const patch = { selected_for_ministry: !!checked, ministry_order: checked ? (maxOrder + 1) : null };
        try {
            await CuocThiService.updateEntry(entryId, patch, this.actor());
            const item = CuocThiApp.entries.find(e => e.id === entryId);
            if (item) Object.assign(item, patch);
            CuocThiApp.renderWorkspace();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async setMinistryOrder(entryId, raw) {
        const ord = parseInt(raw, 10) || null;
        try {
            await CuocThiService.updateEntry(entryId, { ministry_order: ord }, this.actor());
            const item = CuocThiApp.entries.find(e => e.id === entryId);
            if (item) item.ministry_order = ord;
        } catch (err) { this.toast(err.message, "error"); }
    },

    async autoAssignAwards() {
        const c = CuocThiApp.getActiveContest();
        const awards = Array.isArray(c?.award_structure) ? c.award_structure : [];
        if (!awards.length) return this.toast("Chưa khai báo cơ cấu giải thưởng trong Mục 1.", "warning");
        const ranked = this.getRankedQualifiedEntries().filter(e => e._avg !== null);
        if (!ranked.length) return this.toast("Chưa có bài dự thi nào được chấm điểm để gợi ý xếp giải.", "warning");

        if (!confirm("Hệ thống sẽ tự động gợi ý gán giải theo điểm trung bình từ cao xuống thấp khớp với Cơ cấu giải đã khai báo (ghi đè giải dự thảo hiện tại). Tiếp tục?")) return;

        const assignments = new Map();
        const hasSplit = awards.some(a => (parseInt(a.team_count, 10) || 0) > 0 || (parseInt(a.indiv_count, 10) || 0) > 0);
        if (hasSplit) {
            const teams = ranked.filter(e => e.entry_type === "tap-the");
            const indivs = ranked.filter(e => e.entry_type === "ca-nhan");
            let tIdx = 0, iIdx = 0;
            awards.forEach(a => {
                const label = a.label || a.tier;
                const tc = parseInt(a.team_count, 10) || 0;
                const ic = parseInt(a.indiv_count, 10) || 0;
                for (let k = 0; k < tc && tIdx < teams.length; k++, tIdx++) assignments.set(teams[tIdx].id, label);
                for (let k = 0; k < ic && iIdx < indivs.length; k++, iIdx++) assignments.set(indivs[iIdx].id, label);
            });
        } else {
            let idx = 0;
            awards.forEach(a => {
                const label = a.label || a.tier;
                const tot = parseInt(a.total_count, 10) || 0;
                for (let k = 0; k < tot && idx < ranked.length; k++, idx++) assignments.set(ranked[idx].id, label);
            });
        }

        try {
            const allQual = this.getQualifiedEntries();
            for (const e of allQual) {
                const nextTier = assignments.get(e.id) || "";
                if ((e.award_tier || "") !== nextTier) {
                    await CuocThiService.updateEntry(e.id, { award_tier: nextTier }, this.actor());
                    e.award_tier = nextTier;
                }
            }
            this.toast(`Đã tự động gợi ý gán giải cho ${assignments.size} bài dự thi!`, "success");
            CuocThiApp.renderWorkspace();
        } catch (err) { this.toast(err.message, "error"); }
    },

    syncAwardFormByLevel() {
        const lv = document.getElementById("ct2-td-level").value;
        const map = {
            "Giám đốc Học viện": "Giấy khen Giám đốc Học viện",
            "Đoàn Thanh niên Học viện": "Giấy khen BCH Đoàn Học viện",
            "Ban Thanh niên CAND": "Giấy khen Ban Thanh niên CAND",
            "Bộ Công an": "Bằng khen Bộ trưởng Bộ Công an"
        };
        document.getElementById("ct2-td-form").value = map[lv] || "Giấy khen";
    },

    async openPushToThiDuaModal() {
        const c = CuocThiApp.getActiveContest();
        const awarded = this.getRankedQualifiedEntries().filter(e => !!e.award_tier);
        if (!c || !awarded.length) return this.toast("Chưa có bài đạt giải nào để đẩy sang Thi đua.", "warning");

        const unpushed = awarded.filter(e => !e.pushed_to_award_at).length;
        document.getElementById("ct2-td-info").innerHTML = `Cuộc thi <strong>${this.esc(c.name)}</strong> hiện có <strong>${awarded.length}</strong> tập thể/cá nhân đạt giải (${unpushed} chưa đẩy sang Thi đua).`;
        document.getElementById("ct2-td-newname").value = `Khen thưởng Cuộc thi “${c.name}”`;
        document.getElementById("ct2-td-onlynew").checked = unpushed > 0;

        const sel = document.getElementById("ct2-td-campaign");
        sel.innerHTML = `<option value="__new__">+ Tạo mới Đợt Khen thưởng bên Thi đua</option>`;
        try {
            const camps = (await CuocThiService._request("td_award_campaigns?deleted_at=is.null&order=created_at.desc&limit=40")) || [];
            this._tdCampaigns = camps;
            sel.innerHTML += camps.map(x => `<option value="${x.id}">[Đợt có sẵn] ${this.esc(x.name)} (${this.esc(x.school_year || "")})</option>`).join("");
        } catch { this._tdCampaigns = []; }

        document.getElementById("ct2-td-newname-wrap").classList.remove("hidden");
        document.getElementById("ct2-modal-thidua").classList.remove("hidden");
    },

    async _safeInsert(table, payload) {
        const body = Array.isArray(payload) ? payload.map(r => ({ ...r })) : { ...payload };
        for (let attempt = 0; attempt < 5; attempt++) {
            try {
                return await CuocThiService._request(table, {
                    method: "POST",
                    headers: { "Prefer": "return=representation" },
                    body: JSON.stringify(body)
                });
            } catch (err) {
                const m = String(err.message || "").match(/Could not find the '([^']+)' column|column "([^"]+)" of relation/i);
                const badCol = m ? (m[1] || m[2]) : null;
                if (!badCol) throw err;
                if (Array.isArray(body)) body.forEach(r => delete r[badCol]);
                else delete body[badCol];
            }
        }
        throw new Error(`Không thể ghi dữ liệu vào bảng ${table}.`);
    },

    async handlePushToThiDua(e) {
        e.preventDefault();
        const c = CuocThiApp.getActiveContest();
        if (!c) return;
        const onlyNew = document.getElementById("ct2-td-onlynew").checked;
        const targets = this.getRankedQualifiedEntries().filter(x => !!x.award_tier && (!onlyNew || !x.pushed_to_award_at));
        if (!targets.length) return this.toast("Không có hồ sơ đạt giải mới cần chuyển.", "info");

        const btn = document.getElementById("ct2-td-submit");
        btn.disabled = true; btn.textContent = "Đang chuyển...";
        try {
            let campId = document.getElementById("ct2-td-campaign").value;
            const awardLevel = document.getElementById("ct2-td-level").value;
            const awardForm = document.getElementById("ct2-td-form").value.trim() || "Giấy khen";

            if (campId === "__new__") {
                const name = document.getElementById("ct2-td-newname").value.trim() || `Khen thưởng Cuộc thi “${c.name}”`;
                const created = await this._safeInsert("td_award_campaigns", {
                    name,
                    school_year: c.school_year || "2025 - 2026",
                    award_level: awardLevel,
                    status: "Đang tiếp nhận",
                    note: `Chuyển tự động từ Bộ phận Cuộc thi [${c.contest_code}]`,
                    created_by: this.actor(),
                    updated_by: this.actor()
                });
                campId = created?.[0]?.id;
            }
            if (!campId) throw new Error("Không xác định được Đợt Khen thưởng đích.");

                        const groupMode = document.getElementById("ct2-td-groupmode")?.value || "group";
            const expandUnits = (rawUnits, memberCount) => {
                const lines = String(rawUnits || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
                if (lines.length === memberCount || lines.length <= 1) return lines;
                const expanded = [];
                lines.forEach(line => {
                    if (/^(B\d+[A-Z0-9Đ-]+)(\s+B\d+[A-Z0-9Đ-]+)+$/i.test(line)) {
                        expanded.push(...line.split(/\s+/));
                    } else {
                        expanded.push(line);
                    }
                });
                return expanded.length === memberCount ? expanded : lines;
            };

            const rows = [];

            targets.forEach(t => {
                const members = String(t.authors_text || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
                const unitLines = expandUnits(t.units_text || t.primary_unit || "", members.length);
                const uniqueUnits = [...new Set(unitLines)];
                const isMultiUnit = uniqueUnits.length > 1;
                const baseAchieve = /^đạt\s/i.test(String(t.award_tier || "").trim())
                    ? String(t.award_tier).trim()
                    : `Đạt ${String(t.award_tier || "").trim()}`;

                if (t.entry_type === "tap-the") {
                    if (groupMode === "split" && members.length >= 2) {
                        members.forEach((memberName, idx) => {
                            const memberUnit = unitLines[idx] || (!isMultiUnit ? (uniqueUnits[0] || t.primary_unit || "") : "");
                            rows.push({
                                campaign_id: campId,
                                target_type: "ca-nhan",
                                full_name: memberName,
                                unit_name: memberUnit,
                                position_title: "",
                                award_form: awardForm,
                                award_level: awardLevel,
                                achievement: baseAchieve,
                                status: "Đề nghị",
                                created_by: this.actor(),
                                updated_by: this.actor()
                            });
                        });
                    } else {
                        const hasDistinctGroup = t.group_name && t.group_name.trim().toLowerCase() !== String(t.authors_text || "").trim().toLowerCase();
                        let fullNameVal;
                        let unitNameVal;

                        if (members.length >= 2) {
                            fullNameVal = hasDistinctGroup
                                ? [t.group_name.trim(), ...members].join("\n")
                                : members.join("\n");
                            if (isMultiUnit) {
                                const alignedUnits = members.map((_, idx) => unitLines[idx] || "");
                                unitNameVal = (hasDistinctGroup ? ["", ...alignedUnits] : alignedUnits).join("\n");
                            } else {
                                unitNameVal = uniqueUnits[0] || t.primary_unit || "";
                            }
                        } else {
                            fullNameVal = t.group_name || members[0] || "Tập thể dự thi";
                            unitNameVal = uniqueUnits[0] || t.primary_unit || "";
                        }

                        rows.push({
                            campaign_id: campId,
                            target_type: "tap-the",
                            full_name: fullNameVal,
                            unit_name: unitNameVal,
                            position_title: "",
                            award_form: awardForm,
                            award_level: awardLevel,
                            achievement: baseAchieve,
                            status: "Đề nghị",
                            created_by: this.actor(),
                            updated_by: this.actor()
                        });
                    }
                } else {
                    rows.push({
                        campaign_id: campId,
                        target_type: "ca-nhan",
                        full_name: members[0] || "",
                        unit_name: uniqueUnits[0] || t.primary_unit || "",
                        position_title: "",
                        award_form: awardForm,
                        award_level: awardLevel,
                        achievement: baseAchieve,
                        status: "Đề nghị",
                        created_by: this.actor(),
                        updated_by: this.actor()
                    });
                }
            });

            await this._safeInsert("td_award_nominees", rows);
            const nowIso = new Date().toISOString();
            await CuocThiService.batchUpdateEntries(targets.map(t => t.id), { pushed_to_award_at: nowIso }, this.actor());
            targets.forEach(t => {
                const orig = CuocThiApp.entries.find(x => x.id === t.id);
                if (orig) orig.pushed_to_award_at = nowIso;
            });

            DataService?.addNotification?.("thi-dua", "info", "Danh sách đạt giải từ Bộ phận Cuộc thi", `${this.actor()} đã chuyển ${rows.length} hồ sơ khen thưởng Cuộc thi “${c.name}” sang Đợt Khen thưởng.`, this.actor());
            DataService?.addLog?.(this.actor(), "Chuyển DS đạt giải sang Thi đua", `[${c.contest_code}] ${rows.length} hồ sơ`);
            this.closeModal("ct2-modal-thidua");
            this.toast(`Đã chuyển ${rows.length} hồ sơ đạt giải sang Bộ phận Thi đua, khen thưởng!`, "success");
            CuocThiApp.renderWorkspace();
        } catch (err) { this.toast(err.message, "error"); }
        finally { btn.disabled = false; btn.textContent = "Chuyển hồ sơ ngay"; }
    },

    // =========================================================================
    // 8. XUẤT PHIẾU CHẤM MẪU 03 (.DOC), DỰ THẢO ĐẠT GIẢI (.DOC/.CSV) & BẢNG ĐIỂM
    // =========================================================================
    exportScoreSheetWord(batchByEntries = false) {
        const c = CuocThiApp.getActiveContest();
        const rubric = Array.isArray(c?.rubric_items) ? c.rubric_items : [];
        if (!c || !rubric.length) return this.toast("Chưa có cấu trúc Phiếu chấm để xuất Word.", "warning");

        const totals = this.calcRubricTotals(rubric);
        const btcName = c.btc_header_name || `BTC CUỘC THI “${(c.short_name || c.name || "").toUpperCase()}”`;
        const codes = batchByEntries ? this.getRankedQualifiedEntries().map(e => e.entry_code || "") : [""];
        if (!codes.length) return this.toast("Không có bài đạt sơ loại nào để in phiếu.", "warning");

        const buildOneSheet = (code, isLast) => {
            const rowsHtml = rubric.map(sec => {
                const hasSub = sec.criteria && sec.criteria.length;
                if (sec.type === "format" || !hasSub) {
                    return `<tr>
                        <td colspan="2"><b>${CuocThiService._escHtml(sec.title)}</b>${sec.desc ? `<br>${CuocThiService._nl2br(sec.desc)}` : ""}</td>
                        <td class="center bold">${sec.max_score}</td>
                        <td></td>
                    </tr>`;
                }
                const headerRow = `<tr>
                    <td colspan="2" class="bold">${CuocThiService._escHtml(sec.title)}</td>
                    <td class="center bold">${sec.max_score}</td>
                    <td></td>
                </tr>`;
                const subRows = sec.criteria.map((cr, idx) => `<tr>
                    <td class="center">${idx + 1}</td>
                    <td><b>${CuocThiService._escHtml(cr.label)}</b>${cr.desc ? `<br>${CuocThiService._nl2br(cr.desc)}` : ""}</td>
                    <td class="center">${cr.max_score}</td>
                    <td></td>
                </tr>`).join("");
                return headerRow + subRows;
            }).join("");

            return `
            <div style="${isLast ? "" : "page-break-after: always;"}">
                <table class="header-tbl">
                    <tr>
                        <td style="width:46%;">
                            <div style="font-size:12pt;">HỌC VIỆN AN NINH NHÂN DÂN</div>
                            <div style="font-size:11pt; font-weight:bold;">${CuocThiService._escHtml(btcName)}</div>
                            <div>***</div>
                        </td>
                        <td style="width:54%;">
                            <div style="font-size:12pt; font-weight:bold;">CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                            <div style="font-size:12.5pt; font-weight:bold;">Độc lập - Tự do - Hạnh phúc</div>
                            <div style="width:140pt; border-bottom:1px solid #000; margin:3pt auto 0;"></div>
                        </td>
                    </tr>
                </table>
                <div class="center bold" style="font-size:14pt; margin-top:6pt;">PHIẾU ĐÁNH GIÁ</div>
                <div class="center bold" style="font-size:12.5pt; text-transform:uppercase; margin-bottom:8pt;">BÀI DỰ THI ${CuocThiService._escHtml(c.name || "")}</div>
                <div style="margin-bottom:6pt; font-weight:bold;">Mã số bài dự thi: <span style="font-size:13.5pt;">${CuocThiService._escHtml(code || "................................................")}</span></div>
                <table class="data-tbl">
                    <thead>
                        <tr>
                            <th style="width:7%;">STT</th>
                            <th style="width:65%;">Tiêu chí chấm điểm</th>
                            <th style="width:13%;">Thang điểm</th>
                            <th style="width:15%;">Điểm của Giám khảo</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                        <tr>
                            <td colspan="2" class="center bold">Tổng điểm</td>
                            <td class="center bold">${totals.total}</td>
                            <td></td>
                        </tr>
                    </tbody>
                </table>
                <table class="header-tbl" style="margin-top:8pt;">
                    <tr>
                        <td style="width:58%; text-align:left;"><b>Nhận xét của giám khảo:</b><div style="height:55pt;"></div></td>
                        <td style="width:42%;"><b>XÁC NHẬN CỦA GIÁM KHẢO</b><div style="height:55pt;"></div></td>
                    </tr>
                </table>
            </div>`;
        };

        const inner = codes.map((code, i) => buildOneSheet(code, i === codes.length - 1)).join("");
        const fname = `${batchByEntries ? "Bo_Phieu_Cham_Kem_Ma" : "Phieu_Cham_Mau"}_${(c.contest_code || "CuocThi").replace(/[^a-zA-Z0-9_-]/g, "")}.doc`;
        CuocThiService._triggerDownload(new Blob(["\uFEFF" + CuocThiService._wrapWordDoc(inner, false)], { type: "application/msword;charset=utf-8" }), fname);
        this.toast(batchByEntries ? `Đã xuất ${codes.length} Phiếu đánh giá kèm Mã số!` : "Đã xuất Phiếu đánh giá mẫu!", "success");
    },

    exportAwardDraftWord() {
        const c = CuocThiApp.getActiveContest();
        const awards = Array.isArray(c?.award_structure) ? c.award_structure : [];
        const tierOrder = awards.map(a => a.label || a.tier);
        const list = this.getRankedQualifiedEntries().filter(e => !!e.award_tier);
        if (!c || !list.length) return this.toast("Chưa có bài nào được xếp giải.", "warning");

        const sortTier = (a, b) => {
            const ia = tierOrder.indexOf(a.award_tier), ib = tierOrder.indexOf(b.award_tier);
            if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
            return (b._avg ?? -1) - (a._avg ?? -1);
        };
        const teams = list.filter(e => e.entry_type === "tap-the").sort(sortTier);
        const indivs = list.filter(e => e.entry_type === "ca-nhan").sort(sortTier);
        const dp = CuocThiService._formatDateParts();
        const btcName = c.btc_header_name || `BTC CUỘC THI “${(c.short_name || c.name || "").toUpperCase()}”`;

        const renderRows = arr => arr.length === 0
            ? `<tr><td colspan="6" class="center italic">(Không có)</td></tr>`
            : arr.map((e, i) => `<tr>
                <td class="center">${i + 1}</td>
                <td class="center bold">${CuocThiService._escHtml(e.entry_code || "")}</td>
                <td>${e.group_name ? `<b>${CuocThiService._escHtml(e.group_name)}</b><br>` : ""}${CuocThiService._nl2br(e.authors_text)}</td>
                <td class="center">${CuocThiService._nl2br(e.units_text || e.primary_unit || "")}</td>
                <td class="center bold">${e._avg !== null ? e._avg.toFixed(2).replace(/\.00$/, "") : ""}</td>
                <td class="center bold">${CuocThiService._escHtml(e.award_tier)}${e.selected_for_ministry ? "<br><i>(Chọn gửi cấp Bộ)</i>" : ""}</td>
            </tr>`).join("");

        const html = `
        <table class="header-tbl">
            <tr>
                <td style="width:45%;"><div>HỌC VIỆN AN NINH NHÂN DÂN</div><div class="bold">${CuocThiService._escHtml(btcName)}</div></td>
                <td style="width:55%;"><div class="bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div><div class="bold">Độc lập - Tự do - Hạnh phúc</div><div class="italic" style="margin-top:4pt;">Hà Nội, ngày ${dp.day} tháng ${dp.month} năm ${dp.year}</div></td>
            </tr>
        </table>
        <div class="center bold" style="font-size:14pt; margin:10pt 0 12pt; text-transform:uppercase;">DỰ THẢO DANH SÁCH ĐẠT GIẢI CẤP HỌC VIỆN<br>CUỘC THI “${CuocThiService._escHtml(c.name || "")}”</div>
        <div class="bold" style="margin-top:8pt;">I. Giải Tập thể / Nhóm (${teams.length} giải)</div>
        <table class="data-tbl"><thead><tr><th style="width:6%;">STT</th><th style="width:13%;">Mã số</th><th style="width:32%;">Tên tác giả / Nhóm tác giả</th><th style="width:18%;">Đơn vị</th><th style="width:11%;">Điểm TB</th><th style="width:20%;">Giải thưởng</th></tr></thead><tbody>${renderRows(teams)}</tbody></table>
        <div class="bold" style="margin-top:10pt;">II. Giải Cá nhân (${indivs.length} giải)</div>
        <table class="data-tbl"><thead><tr><th style="width:6%;">STT</th><th style="width:13%;">Mã số</th><th style="width:32%;">Họ và tên tác giả</th><th style="width:18%;">Đơn vị</th><th style="width:11%;">Điểm TB</th><th style="width:20%;">Giải thưởng</th></tr></thead><tbody>${renderRows(indivs)}</tbody></table>`;

        const fname = `Du_thao_DS_Dat_giai_${(c.contest_code || "CuocThi").replace(/[^a-zA-Z0-9_-]/g, "")}.doc`;
        CuocThiService._triggerDownload(new Blob(["\uFEFF" + CuocThiService._wrapWordDoc(html, false)], { type: "application/msword;charset=utf-8" }), fname);
        this.toast("Đã xuất Dự thảo Danh sách đạt giải (.doc)!", "success");
    },

    exportScoresCSV() {
        const c = CuocThiApp.getActiveContest();
        const ranked = this.getRankedQualifiedEntries();
        const headers = ["Hạng", "Mã số", "Loại hình", "Nhóm / Tập thể", "Họ và tên", "Đơn vị", "Số phiếu BGK", "Điểm TB", "Chi tiết phiếu chấm"];
        const rows = ranked.map(e => [
            e._rank || "", e.entry_code || "", e.entry_type === "tap-the" ? "Tập thể" : "Cá nhân",
            e.group_name || "", e.authors_text || "", e.units_text || "",
            e._scores.length, e._avg !== null ? e._avg : "",
            e._scores.map(s => `${s.judge_name}: ${s.total_score}đ`).join(" | ")
        ]);
        const csv = "\uFEFF" + [headers, ...rows].map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
        CuocThiService._triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `Bang_diem_${(c?.contest_code || "CuocThi")}.csv`);
    },

    exportAwardDraftCSV() {
        const c = CuocThiApp.getActiveContest();
        const list = this.getRankedQualifiedEntries().filter(e => !!e.award_tier || e.selected_for_ministry);
        const headers = ["Hạng", "Mã số", "Loại hình", "Nhóm / Tác giả", "Đơn vị", "Điểm TB", "Giải cấp Học viện", "Chọn gửi cấp Bộ", "Thứ tự gửi Bộ"];
        const rows = list.map(e => [
            e._rank || "", e.entry_code || "", e.entry_type === "tap-the" ? "Tập thể" : "Cá nhân",
            e.group_name ? `${e.group_name}\n${e.authors_text}` : e.authors_text,
            e.units_text || "", e._avg !== null ? e._avg : "",
            e.award_tier || "", e.selected_for_ministry ? "Có" : "", e.ministry_order || ""
        ]);
        const csv = "\uFEFF" + [headers, ...rows].map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
        CuocThiService._triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `Du_thao_Dat_giai_${(c?.contest_code || "CuocThi")}.csv`);
    },

    // =========================================================================
    // 9. HOOK CẮM RÚT ĐỘC LẬP VÀO CuocThiApp (5 MỤC GỌN 1 HÀNG NGANG)
    // =========================================================================
    install() {
        if (this._installed || typeof CuocThiApp === "undefined") return;
        this._installed = true;

        const origEnsure = CuocThiApp.ensureModals.bind(CuocThiApp);
        CuocThiApp.ensureModals = function () {
            origEnsure();
            CuocThiStage2.ensureModals();
        };

        const origLoadEntries = CuocThiApp.loadActiveContestEntries.bind(CuocThiApp);
        CuocThiApp.loadActiveContestEntries = async function () {
            await origLoadEntries();
            await CuocThiStage2.loadScores();
        };

        CuocThiApp.renderTabBar = function () {
            const bar = document.getElementById("ct-tab-bar");
            if (!bar) return;
            const trashCount = this.deletedContests.length + this.deletedEntries.length;
            const qualCount = CuocThiStage2.getQualifiedEntries().length;
            const awardedCount = (this.entries || []).filter(e => e.screening_status === "Đạt vòng chấm" && !!e.award_tier).length;
            const tabs = [
                { id: "contests", icon: "fa-flag", label: "1. Kế hoạch & Cuộc thi", count: this.contests.length },
                { id: "entries", icon: "fa-inbox", label: "2. Thu bài & Mã số", count: this.entries.length },
                { id: "judging", icon: "fa-list-check", label: "3. Phiếu chấm & Điểm", count: qualCount },
                { id: "awards", icon: "fa-award", label: "4. Xét giải & Cấp Bộ", count: awardedCount },
                { id: "trash", icon: "fa-trash-can", label: "5. Thùng rác", count: trashCount }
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
            if (this.activeTab === "judging" || this.activeTab === "awards") {
                this.renderSelectorBar();
                this.renderKPIs();
                this.renderTabBar();
                const body = document.getElementById("ct-tab-body");
                if (!body) return;
                if (this.activeTab === "judging") CuocThiStage2.renderJudgingTab(body);
                else CuocThiStage2.renderAwardsTab(body);
                return;
            }
            origRenderWorkspace();
        };

        if (document.getElementById("ct-workspace")) {
            this.ensureModals();
            this.loadScores().then(() => CuocThiApp.renderWorkspace());
        }
    }
};

document.addEventListener("DOMContentLoaded", () => CuocThiStage2.install());
if (document.readyState !== "loading") CuocThiStage2.install();
