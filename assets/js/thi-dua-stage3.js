/* ==========================================================================
   BỘ PHẬN THI ĐUA, KHEN THƯỞNG - CHẶNG 3 (HOÀN THIỆN):
   - MỤC 5: THỐNG KÊ ĐA CHIỀU • SỔ THEO DÕI KHEN THƯỞNG & RÀ SOÁT TRÙNG • BÁO CÁO TỔNG KẾT
   - CHUẨN HÓA THANH 6 MỤC (MỤC 6: THÙNG RÁC AN TOÀN)
   File: assets/js/thi-dua-stage3.js
   ========================================================================== */

const ThiDuaStage3 = {
    subView: "overview",          // 'overview' | 'golden' | 'report'
    yearFilter: "all",            // 'all' | '2025 - 2026' | ...
    selectedPeriodId: "auto",     // 'auto' | period.id

    // Bộ lọc, sắp xếp & phân trang Sổ theo dõi Khen thưởng
    gbSearch: "",
    gbSource: "all",              // 'all' | 'nominee' | 'title'
    gbTarget: "all",              // 'all' | 'tap-the' | 'ca-nhan'
    gbLevel: "all",
    gbUnit: "all",
    gbScope: "valid",             // 'valid' (loại Không/Chưa đạt) | 'approved' (chỉ đã duyệt/đạt) | 'all'
    gbDupOnly: false,
    gbSort: { key: "name", dir: "asc" },
    gbPage: 1,
    gbPageSize: 20,
    selectedGbKeys: new Set(),

    // Lọc, sắp xếp & phân trang bảng Xếp hạng thi đua tổng hợp
    rankSearch: "",
    rankSort: { key: "rank", dir: "asc" },
    rankPage: 1,
    rankPageSize: 10,

    // Nội dung nhận xét tùy chỉnh trong Báo cáo tổng kết
    reportNotes: {
        evaluation: "Trong năm học vừa qua, công tác thi đua, khen thưởng của Đoàn Học viện được triển khai nghiêm túc, đúng quy trình và kịp thời ghi nhận các tập thể, cá nhân có thành tích xuất sắc trong học tập, rèn luyện và phong trào thanh niên.",
        limitation: "Một số đơn vị còn gửi hồ sơ, minh chứng sát hạn hoặc chưa đầy đủ theo yêu cầu; cần tăng cường đôn đốc, rà soát sớm trước mỗi đợt tổng kết.",
        direction: "Tiếp tục bám sát tiêu chí thi đua năm học mới; đẩy mạnh phát hiện, bồi dưỡng nhân tố điển hình Sinh viên 5 tốt, Sao Tháng Giêng, Nhà giáo trẻ tiêu biểu; chuẩn hóa hồ sơ lưu trữ điện tử phục vụ bình xét minh bạch, chính xác."
    },
    reportIncludeRanking: true,
    reportIncludeGolden: true,

    _installed: false,
    _isSyncing: false,
    _observer: null,

    // =========================================================================
    // 1. TIỆN ÍCH CHUNG & TRUY CẬP DỮ LIỆU AN TOÀN
    // =========================================================================
    esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    toast(msg, type = "info") {
        if (typeof ThiDuaApp !== "undefined" && typeof ThiDuaApp.toast === "function") {
            ThiDuaApp.toast(msg, type);
        } else if (typeof UI !== "undefined" && typeof UI.toast === "function") {
            UI.toast(msg, type);
        } else {
            alert(msg);
        }
    },

    canLeadAction() {
        if (typeof ThiDuaApp !== "undefined" && typeof ThiDuaApp.canLeadAction === "function") {
            return ThiDuaApp.canLeadAction();
        }
        const u = typeof ModuleApp !== "undefined" ? ModuleApp.currentUser : null;
        return !u || u.role === "admin" || u.position === "Phụ trách chính" || u.isAdmin;
    },

    actorName() {
        return (typeof ModuleApp !== "undefined" && ModuleApp.currentUser?.fullName) || "Cán bộ Thi đua";
    },

    _norm(str) {
        return String(str || "")
            .toLowerCase()
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d")
            .replace(/\s+/g, " ")
            .trim();
    },

    _vnNameKey(fullName) {
        const s = String(fullName || "").trim().replace(/\s+/g, " ");
        if (!s) return "";
        const parts = s.split(" ");
        const last = parts.pop();
        return `${last} ${parts.join(" ")}`.trim();
    },

    _cmpStr(a, b) {
        return String(a || "").localeCompare(String(b || ""), "vi", { numeric: true, sensitivity: "base" });
    },

    _extractYear(dateOrText) {
        const s = String(dateOrText || "");
        const mRange = s.match(/(20\d{2})\s*-\s*(20\d{2})/);
        if (mRange) return `${mRange[1]} - ${mRange[2]}`;
        const mYear = s.match(/(20\d{2})/);
        if (mYear) {
            const y = parseInt(mYear[1], 10);
            const mMonth = s.match(/20\d{2}-(\d{2})/);
            if (mMonth) {
                const mo = parseInt(mMonth[1], 10);
                return mo >= 9 ? `${y} - ${y + 1}` : `${y - 1} - ${y}`;
            }
            return `${y - 1} - ${y}`;
        }
        return "";
    },

    async _req(path, opts = {}) {
        if (typeof ThiDuaStage2 !== "undefined" && typeof ThiDuaStage2._req === "function") {
            return await ThiDuaStage2._req(path, opts);
        }
        if (typeof ThiDuaService !== "undefined" && typeof ThiDuaService._request === "function") {
            return await ThiDuaService._request(path, opts);
        }
        const base = (typeof DataService !== "undefined" && DataService._sbUrl) || "";
        const key = (typeof DataService !== "undefined" && DataService._sbKey) || "";
        if (!base || !key) throw new Error("Thiếu cấu hình kết nối Supabase.");
        const res = await fetch(`${base}/rest/v1/${path}`, {
            ...opts,
            headers: {
                "apikey": key,
                "Authorization": `Bearer ${key}`,
                "Content-Type": "application/json",
                ...(opts.headers || {})
            }
        });
        if (!res.ok) throw new Error(`Supabase (${res.status}): ${await res.text()}`);
        const text = await res.text();
        return text ? JSON.parse(text) : null;
    },

    _sortIcon(state, key) {
        if (state.key !== key) return `<i class="fa-solid fa-sort text-slate-300 text-[10px] ml-1"></i>`;
        return state.dir === "asc"
            ? `<i class="fa-solid fa-sort-up text-amber-600 text-[10px] ml-1"></i>`
            : `<i class="fa-solid fa-sort-down text-amber-600 text-[10px] ml-1"></i>`;
    },

    _paginate(list, page, pageSize) {
        const total = list.length;
        if (pageSize === "all" || Number(pageSize) <= 0) {
            return { page: 1, totalPages: 1, startIdx: total ? 1 : 0, endIdx: total, items: list };
        }
        const size = Number(pageSize) || 20;
        const totalPages = Math.max(1, Math.ceil(total / size));
        const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
        const start = (safePage - 1) * size;
        const items = list.slice(start, start + size);
        return {
            page: safePage,
            totalPages,
            startIdx: total ? start + 1 : 0,
            endIdx: Math.min(total, start + items.length),
            items
        };
    },

    _renderPaginationBar({ total, startIdx, endIdx, page, totalPages, pageSize, unitLabel, onPageChangeFn, onSizeChangeFn, compact = false }) {
        const sizes = compact ? [10, 20, 50, "all"] : [10, 20, 50, 100, "all"];
        return `
        <div class="flex flex-wrap items-center justify-between gap-2 ${compact ? "px-2 py-2" : "px-3 py-2.5"} bg-slate-50 border-t border-slate-200 text-xs">
            <div class="flex flex-wrap items-center gap-2 text-slate-600">
                <span>Hiển thị <strong>${startIdx}–${endIdx}</strong> / <strong>${total}</strong> ${unitLabel}</span>
                <select onchange="${onSizeChangeFn}(this.value)" class="border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold bg-white text-slate-700">
                    ${sizes.map(sz => `<option value="${sz}" ${String(pageSize) === String(sz) ? "selected" : ""}>${sz === "all" ? "Xem tất cả" : `${sz} / trang`}</option>`).join("")}
                </select>
            </div>
            <div class="flex items-center gap-1.5">
                <button type="button" ${page <= 1 ? "disabled" : ""} onclick="${onPageChangeFn}(1)" title="Trang đầu"
                        class="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold text-slate-700">«</button>
                <button type="button" ${page <= 1 ? "disabled" : ""} onclick="${onPageChangeFn}(${page - 1})"
                        class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold text-slate-700">← Trước</button>
                <span class="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-extrabold text-[11px]">Trang ${page} / ${totalPages}</span>
                <button type="button" ${page >= totalPages ? "disabled" : ""} onclick="${onPageChangeFn}(${page + 1})"
                        class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold text-slate-700">Sau →</button>
                <button type="button" ${page >= totalPages ? "disabled" : ""} onclick="${onPageChangeFn}(${totalPages})" title="Trang cuối"
                        class="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold text-slate-700">»</button>
            </div>
        </div>`;
    },

    // =========================================================================
    // 2. TỔNG HỢP DỮ LIỆU TỪ CẢ 4 PHÂN KHU (KHÔNG CẦN SQL MỚI)
    // =========================================================================
    _getAppData() {
        const periods = (typeof ThiDuaApp !== "undefined" && Array.isArray(ThiDuaApp.periods)) ? ThiDuaApp.periods : [];
        const entries = (typeof ThiDuaApp !== "undefined" && Array.isArray(ThiDuaApp.entries)) ? ThiDuaApp.entries : [];
        const campaigns = (typeof ThiDuaApp !== "undefined" && Array.isArray(ThiDuaApp.campaigns)) ? ThiDuaApp.campaigns : [];
        const nominees = (typeof ThiDuaApp !== "undefined" && Array.isArray(ThiDuaApp.nominees)) ? ThiDuaApp.nominees : [];
        const classifications = (typeof ThiDuaStage2 !== "undefined" && Array.isArray(ThiDuaStage2.classifications)) ? ThiDuaStage2.classifications : [];
        const titles = (typeof ThiDuaStage2 !== "undefined" && Array.isArray(ThiDuaStage2.nominations)) ? ThiDuaStage2.nominations : [];
        const orgUnits = (typeof ThiDuaApp !== "undefined" && Array.isArray(ThiDuaApp.orgUnits)) ? ThiDuaApp.orgUnits : [];
        return { periods, entries, campaigns, nominees, classifications, titles, orgUnits };
    },

    _getAvailableYears() {
        const d = this._getAppData();
        const set = new Set(["2025 - 2026", "2026 - 2027"]);
        d.classifications.forEach(c => { if (c.school_year) set.add(c.school_year); });
        d.titles.forEach(t => { if (t.school_year) set.add(t.school_year); });
        d.campaigns.forEach(c => {
            const y = this._extractYear(c.name || c.decision_date || c.created_at);
            if (y) set.add(y);
        });
        return [...set].sort().reverse();
    },

    _getRankingsForPeriod(period) {
        if (!period) return [];
        if (typeof ThiDuaApp !== "undefined" && typeof ThiDuaApp.computeRankings === "function") {
            try { return ThiDuaApp.computeRankings(period) || []; } catch { /* fallback bên dưới */ }
        }
        const d = this._getAppData();
        const pEntries = d.entries.filter(e => e.period_id === period.id);
        const map = {};
        pEntries.forEach(e => {
            const name = e.unit_name || "Đơn vị";
            if (!map[name]) {
                map[name] = {
                    unit_name: name,
                    unit_group: e.unit_group || "Chi đoàn",
                    base: Number(period.base_score ?? 100),
                    bonus: 0,
                    penalty: 0,
                    entries: []
                };
            }
            const delta = Number(e.points ?? e.score_delta ?? 0);
            if (delta >= 0) map[name].bonus += delta;
            else map[name].penalty += Math.abs(delta);
            map[name].entries.push(e);
        });
        const list = Object.values(map).map(item => {
            const total = item.base + item.bonus - item.penalty;
            let label = "Hoàn thành";
            if (total >= 110) label = "Xuất sắc";
            else if (total >= 95) label = "Tiên tiến";
            else if (total < 80) label = "Chưa hoàn thành";
            return { ...item, total, rankInfo: { label } };
        }).sort((a, b) => b.total - a.total);
        list.forEach((it, idx) => { it.rank = idx + 1; });
        return list;
    },

    // Xây dựng dữ liệu Sổ theo dõi Khen thưởng hợp nhất (Khen thưởng + Danh hiệu) & phát hiện trùng lặp
    buildGoldenLedger() {
        const d = this._getAppData();
        const campMap = {};
        d.campaigns.forEach(c => { campMap[c.id] = c; });
        const catMetaMap = (typeof ThiDuaStage2 !== "undefined" && ThiDuaStage2.TITLE_CATEGORIES) || {};

        const records = [];

        // Nguồn 1: Hồ sơ Đợt Khen thưởng (td_award_nominees)
        d.nominees.forEach(n => {
            const camp = campMap[n.campaign_id] || {};
            const yearLabel = camp.school_year || this._extractYear(n.decision_date || camp.decision_date || camp.name || n.created_at) || "Chưa phân năm";
            const status = n.status || "Tiếp nhận";
            const decNo = n.decision_no || camp.decision_no || "";
            const isApproved = !!decNo || /duyệt|ban hành|đã trao|hoàn thành/i.test(status);
            const isRejected = /không đạt|từ chối|hủy/i.test(status);

            records.push({
                key: `nom:${n.id}`,
                id: n.id,
                sourceType: "nominee",
                table: "td_award_nominees",
                campaign_id: n.campaign_id,
                target_type: n.target_type === "tap-the" ? "tap-the" : "ca-nhan",
                full_name: n.full_name || "",
                unit_name: n.unit_name || "",
                position_title: n.position_title || "",
                award_title: n.award_form || "Giấy khen",
                award_level: n.award_level || "Đoàn Học viện",
                batch_label: camp.name || "Đợt khen thưởng",
                school_year: yearLabel,
                decision_no: decNo,
                achievement: n.achievement || "",
                status,
                isApproved,
                isRejected,
                date: n.decision_date || camp.decision_date || n.created_at || ""
            });
        });

        // Nguồn 2: Danh hiệu Tiêu biểu (td_title_nominations)
        d.titles.forEach(t => {
            const meta = catMetaMap[t.category_key] || { name: t.category_key || "Danh hiệu", short: "DH" };
            const status = t.status || "Tiếp nhận";
            const isApproved = status === "Đạt danh hiệu";
            const isRejected = status === "Chưa đạt";

            records.push({
                key: `title:${t.id}`,
                id: t.id,
                sourceType: "title",
                table: "td_title_nominations",
                category_key: t.category_key,
                target_type: t.category_key === "sv5t-tap-the" ? "tap-the" : "ca-nhan",
                full_name: t.full_name || "",
                unit_name: t.unit_name || "",
                position_title: t.position_title || "",
                award_title: `Danh hiệu ${meta.name}`,
                award_level: t.level_target || "Cấp Học viện",
                batch_label: `${meta.name} (${t.school_year || ""})`,
                school_year: t.school_year || "Chưa phân năm",
                decision_no: "",
                achievement: t.review_note || `GPA/NS: ${t.gpa || "—"} • RL/NN: ${t.training_score || "—"}`,
                status,
                isApproved,
                isRejected,
                date: t.updated_at || t.created_at || ""
            });
        });

        // Phát hiện trùng lặp theo (Họ tên chuẩn hóa + Năm học) trên các hồ sơ hợp lệ
        const groupMap = {};
        records.forEach(r => {
            if (r.isRejected) return;
            const nameKey = this._norm(r.full_name);
            if (!nameKey) return;
            const dupKey = `${nameKey}__${r.school_year}`;
            if (!groupMap[dupKey]) groupMap[dupKey] = [];
            groupMap[dupKey].push(r);
        });

        const yearSpreadMap = {};
        records.forEach(r => {
            if (r.isRejected) return;
            const nameKey = this._norm(r.full_name);
            if (!nameKey) return;
            if (!yearSpreadMap[nameKey]) yearSpreadMap[nameKey] = new Set();
            yearSpreadMap[nameKey].add(r.school_year);
        });

        records.forEach(r => {
            const nameKey = this._norm(r.full_name);
            const grp = groupMap[`${nameKey}__${r.school_year}`] || [];
            r.dupCount = (!r.isRejected && grp.length > 1) ? grp.length : 0;
            r.isDup = r.dupCount > 1;
            if (r.isDup) {
                const sources = [...new Set(grp.map(x => x.sourceType === "title" ? "Danh hiệu" : "Đợt khen"))];
                r.dupReason = sources.length > 1
                    ? `Trùng ${r.dupCount} lượt trong năm (${sources.join(" + ")})`
                    : `Đề nghị ${r.dupCount} lần trong cùng năm (${sources[0]})`;
            } else {
                r.dupReason = "";
            }
            r.multiYearCount = (!r.isRejected && yearSpreadMap[nameKey]) ? yearSpreadMap[nameKey].size : 1;
        });

        return records;
    },

    getFilteredGoldenLedger() {
        const all = this.buildGoldenLedger();
        const q = this._norm(this.gbSearch);
        let list = all.filter(r => {
            if (this.yearFilter !== "all" && r.school_year !== this.yearFilter) return false;
            if (this.gbSource !== "all" && r.sourceType !== this.gbSource) return false;
            if (this.gbTarget !== "all" && r.target_type !== this.gbTarget) return false;
            if (this.gbLevel !== "all" && (r.award_level || "") !== this.gbLevel) return false;
            if (this.gbUnit !== "all" && (r.unit_name || "").trim() !== this.gbUnit) return false;
            if (this.gbScope === "valid" && r.isRejected) return false;
            if (this.gbScope === "approved" && !r.isApproved) return false;
            if (this.gbDupOnly && !r.isDup) return false;
            if (q) {
                const hay = this._norm(`${r.full_name} ${r.unit_name} ${r.award_title} ${r.award_level} ${r.batch_label} ${r.decision_no} ${r.achievement}`);
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const { key, dir } = this.gbSort;
        const mul = dir === "asc" ? 1 : -1;
        list.sort((a, b) => {
            if (key === "name") return this._cmpStr(this._vnNameKey(a.full_name), this._vnNameKey(b.full_name)) * mul;
            if (key === "unit") return this._cmpStr(a.unit_name, b.unit_name) * mul;
            if (key === "source") return this._cmpStr(a.sourceType, b.sourceType) * mul;
            if (key === "title") return this._cmpStr(a.award_title, b.award_title) * mul;
            if (key === "level") return this._cmpStr(a.award_level, b.award_level) * mul;
            if (key === "decision") return this._cmpStr(a.decision_no, b.decision_no) * mul;
            if (key === "year") return this._cmpStr(a.school_year, b.school_year) * mul;
            if (key === "status") return this._cmpStr(a.status, b.status) * mul;
            return 0;
        });
        return list;
    },

    _computeDashboardStats() {
        const d = this._getAppData();
        const yr = this.yearFilter;

        // 1. Thi đua
        let activePeriod = null;
        if (this.selectedPeriodId && this.selectedPeriodId !== "auto") {
            activePeriod = d.periods.find(p => p.id === this.selectedPeriodId) || null;
        }
        if (!activePeriod) {
            activePeriod = d.periods.find(p => p.id === ThiDuaApp?.selectedPeriodId) || d.periods[0] || null;
        }
        const rankings = this._getRankingsForPeriod(activePeriod);

        // 2. Khen thưởng theo năm lọc
        const goldenAll = this.buildGoldenLedger();
        const awardNominees = goldenAll.filter(r => r.sourceType === "nominee" && !r.isRejected && (yr === "all" || r.school_year === yr));
        const awardApproved = awardNominees.filter(r => r.isApproved);
        const awardCollectives = awardNominees.filter(r => r.target_type === "tap-the").length;
        const awardIndividuals = awardNominees.filter(r => r.target_type === "ca-nhan").length;
        const levelCounts = {};
        awardNominees.forEach(r => {
            const lv = r.award_level || "Khác";
            levelCounts[lv] = (levelCounts[lv] || 0) + 1;
        });
        const uniqueDecs = new Set(awardNominees.map(r => r.decision_no).filter(Boolean));

        // 3. Phân loại cuối năm
        const classList = d.classifications.filter(c => yr === "all" || c.school_year === yr);
        const sumMem = classList.reduce((s, r) => s + (r.total_members || 0), 0);
        const sumXS = classList.reduce((s, r) => s + (r.count_xs || 0), 0);
        const sumKha = classList.reduce((s, r) => s + (r.count_kha || 0), 0);
        const sumTB = classList.reduce((s, r) => s + (r.count_tb || 0), 0);
        const sumYeu = classList.reduce((s, r) => s + (r.count_yeu || 0), 0);
        const orgRatingCounts = {
            "Hoàn thành xuất sắc nhiệm vụ": 0,
            "Hoàn thành tốt nhiệm vụ": 0,
            "Hoàn thành nhiệm vụ": 0,
            "Không hoàn thành nhiệm vụ": 0
        };
        classList.forEach(c => {
            const rt = c.org_rating || "Hoàn thành tốt nhiệm vụ";
            orgRatingCounts[rt] = (orgRatingCounts[rt] || 0) + 1;
        });

        // 4. Danh hiệu tiêu biểu
        const titleList = d.titles.filter(t => yr === "all" || t.school_year === yr);
        const catMetaMap = (typeof ThiDuaStage2 !== "undefined" && ThiDuaStage2.TITLE_CATEGORIES) || {};
        const titleSummary = ["sv5t", "sv5t-tap-the", "sao-thang-gieng", "nha-giao-tre"].map(k => {
            const sub = titleList.filter(t => t.category_key === k);
            const meta = catMetaMap[k] || { name: k, maxQuota: null };
            const full = sub.filter(t => typeof ThiDuaStage2 !== "undefined" && ThiDuaStage2.getCriteriaProgress(t).isFull).length;
            const achieved = sub.filter(t => t.status === "Đạt danh hiệu").length;
            return { key: k, name: meta.name, maxQuota: meta.maxQuota || null, total: sub.length, full, achieved };
        });

        // 5. Trùng lặp
        const dupRecords = goldenAll.filter(r => r.isDup && (yr === "all" || r.school_year === yr));
        const dupPeopleCount = new Set(dupRecords.map(r => this._norm(r.full_name))).size;

        return {
            periods: d.periods,
            entriesCount: d.entries.length,
            activePeriod,
            rankings,
            campaignsCount: d.campaigns.length,
            awardNominees,
            awardApproved,
            awardCollectives,
            awardIndividuals,
            levelCounts,
            uniqueDecs: [...uniqueDecs],
            classList,
            sumMem, sumXS, sumKha, sumTB, sumYeu, orgRatingCounts,
            titleList, titleSummary,
            dupRecords, dupPeopleCount,
            goldenTotalValid: goldenAll.filter(r => !r.isRejected && (yr === "all" || r.school_year === yr)).length
        };
    },

    // =========================================================================
    // 3. GIAO DIỆN MỤC 5: THỐNG KÊ & BÁO CÁO
    // =========================================================================
    renderStatsTab(container) {
        const st = this._computeDashboardStats();
        const years = this._getAvailableYears();

        const subBtn = (id, icon, label, badge = null, badgeAlert = false) => {
            const active = this.subView === id;
            return `
            <button type="button" onclick="ThiDuaStage3.subView='${id}'; ThiDuaStage3.renderActiveTab();"
                    class="px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${active ? "bg-amber-600 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-700"}">
                <i class="fa-solid ${icon}"></i>
                <span>${label}</span>
                ${badge !== null ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] ${active ? "bg-white/25 text-white" : (badgeAlert ? "bg-rose-100 text-rose-700" : "bg-white text-slate-700")}">${badge}</span>` : ""}
            </button>`;
        };

        let contentHtml = "";
        if (this.subView === "overview") contentHtml = this._buildOverviewHTML(st);
        else if (this.subView === "golden") contentHtml = this._buildGoldenHTML(st);
        else contentHtml = this._buildReportHTML(st);

        container.innerHTML = `
        <div class="space-y-4">
            <!-- Thanh điều hướng 3 phân khu con & bộ lọc Năm học -->
            <div class="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl p-3">
                <div class="flex flex-wrap items-center gap-2">
                    ${subBtn("overview", "fa-chart-column", "Tổng quan & Biểu đồ")}
                    ${subBtn("golden", "fa-book-bookmark", "Sổ theo dõi Khen thưởng", st.dupPeopleCount > 0 ? `${st.goldenTotalValid} • ${st.dupPeopleCount} trùng` : st.goldenTotalValid, st.dupPeopleCount > 0)}
                    ${subBtn("report", "fa-file-word", "Báo cáo tổng kết")}
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <select onchange="ThiDuaStage3.yearFilter=this.value; ThiDuaStage3.selectedGbKeys.clear(); ThiDuaStage3.renderActiveTab();"
                            class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-amber-800 bg-amber-50">
                        <option value="all" ${this.yearFilter === "all" ? "selected" : ""}>Tất cả năm học</option>
                        ${years.map(y => `<option value="${this.esc(y)}" ${this.yearFilter === y ? "selected" : ""}>Năm học ${this.esc(y)}</option>`).join("")}
                    </select>
                    <button type="button" onclick="ThiDuaStage3.exportSummaryCSV()" class="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold">
                        <i class="fa-solid fa-file-excel mr-1"></i>Xuất Excel
                    </button>
                    <button type="button" onclick="ThiDuaStage3.exportReportWord()" class="px-3 py-1.5 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-xs font-extrabold shadow-sm">
                        <i class="fa-solid fa-file-word mr-1"></i>Xuất Báo cáo (.doc)
                    </button>
                </div>
            </div>
            ${contentHtml}
        </div>`;
    },

    _barRow(label, value, total, colorClass, rightNote = "") {
        const pct = total > 0 ? Math.min(100, Math.round((value * 100) / total)) : 0;
        return `
        <div class="space-y-1">
            <div class="flex items-center justify-between text-[11.5px] gap-2">
                <span class="font-semibold text-slate-700 truncate">${this.esc(label)}</span>
                <span class="font-extrabold text-slate-800 shrink-0">${value.toLocaleString("vi-VN")} <span class="text-slate-400 font-semibold">(${pct}%${rightNote ? ` • ${rightNote}` : ""})</span></span>
            </div>
            <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div class="h-full ${colorClass} rounded-full transition-all duration-300" style="width:${pct}%"></div>
            </div>
        </div>`;
    },

    _buildOverviewHTML(st) {
        const pctXS = st.sumMem > 0 ? ((st.sumXS * 100) / st.sumMem).toFixed(1) : "0.0";
        const totalTitlesAchieved = st.titleSummary.reduce((s, x) => s + x.achieved, 0);

        // Lọc & sắp xếp bảng xếp hạng thi đua
        const rkQ = this._norm(this.rankSearch);
        const rkList = [...st.rankings].filter(r => !rkQ || this._norm(`${r.unit_name} ${r.unit_group || ""}`).includes(rkQ));
        const { key: rKey, dir: rDir } = this.rankSort;
        const rMul = rDir === "asc" ? 1 : -1;
        rkList.sort((a, b) => {
            if (rKey === "rank") return ((a.rank || 0) - (b.rank || 0)) * rMul;
            if (rKey === "unit_name") return this._cmpStr(a.unit_name, b.unit_name) * rMul;
            if (rKey === "bonus") return ((a.bonus || 0) - (b.bonus || 0)) * rMul;
            if (rKey === "penalty") return ((a.penalty || 0) - (b.penalty || 0)) * rMul;
            if (rKey === "total") return ((a.total || 0) - (b.total || 0)) * rMul;
            return 0;
        });
        const rkPg = this._paginate(rkList, this.rankPage, this.rankPageSize);
        this.rankPage = rkPg.page;

        const levelEntries = Object.entries(st.levelCounts).sort((a, b) => b[1] - a[1]);

        return `
        <div class="space-y-4">
            <!-- Hàng KPI tổng hợp toàn bộ 4 phân khu -->
            <div class="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <div class="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5">
                    <div class="text-[10.5px] font-bold text-amber-800 uppercase">Đợt / Bút toán Thi đua</div>
                    <div class="text-2xl font-black text-amber-700 mt-1">${st.periods.length} <span class="text-xs font-semibold text-slate-500">/ ${st.entriesCount} lượt</span></div>
                </div>
                <div class="bg-teal-50/70 border border-teal-200 rounded-2xl p-3.5">
                    <div class="text-[10.5px] font-bold text-teal-800 uppercase">Phân loại cuối năm</div>
                    <div class="text-2xl font-black text-teal-700 mt-1">${st.classList.length} <span class="text-xs font-semibold text-emerald-700">(${pctXS}% XS)</span></div>
                </div>
                <div class="bg-blue-50/70 border border-blue-200 rounded-2xl p-3.5">
                    <div class="text-[10.5px] font-bold text-[#005BAA] uppercase">Hồ sơ Khen thưởng</div>
                    <div class="text-2xl font-black text-[#005BAA] mt-1">${st.awardNominees.length} <span class="text-xs font-semibold text-slate-500">(${st.awardApproved.length} đã duyệt)</span></div>
                </div>
                <div class="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3.5">
                    <div class="text-[10.5px] font-bold text-emerald-800 uppercase">Danh hiệu Tiêu biểu</div>
                    <div class="text-2xl font-black text-emerald-700 mt-1">${totalTitlesAchieved} <span class="text-xs font-semibold text-slate-500">/ ${st.titleList.length} HS</span></div>
                </div>
                <div class="${st.dupPeopleCount > 0 ? "bg-rose-50 border-rose-300" : "bg-slate-50 border-slate-200"} border rounded-2xl p-3.5 cursor-pointer hover:shadow-xs transition"
                     onclick="ThiDuaStage3.subView='golden'; ThiDuaStage3.gbDupOnly=${st.dupPeopleCount > 0 ? "true" : "false"}; ThiDuaStage3.renderActiveTab();">
                    <div class="text-[10.5px] font-bold ${st.dupPeopleCount > 0 ? "text-rose-700" : "text-slate-500"} uppercase">QĐ đã cấp • Cảnh báo trùng</div>
                    <div class="text-2xl font-black ${st.dupPeopleCount > 0 ? "text-rose-600" : "text-slate-800"} mt-1">${st.uniqueDecs.length} <span class="text-xs font-bold">${st.dupPeopleCount > 0 ? `• ${st.dupPeopleCount} trùng!` : "• 0 trùng"}</span></div>
                </div>
            </div>

            <!-- Lưới 2x2 biểu đồ thanh ngang trực quan (không phụ thuộc CDN) -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <!-- Khối 1: Cơ cấu Khen thưởng theo cấp -->
                <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div class="flex items-center justify-between border-b border-slate-100 pb-2">
                        <h4 class="text-xs font-black text-slate-800 uppercase"><i class="fa-solid fa-medal text-amber-600 mr-1.5"></i>Cơ cấu Khen thưởng theo Cấp khen</h4>
                        <span class="text-[11px] font-bold text-slate-500">Tập thể: ${st.awardCollectives} • Cá nhân: ${st.awardIndividuals}</span>
                    </div>
                    <div class="space-y-2.5">
                        ${levelEntries.length
                            ? levelEntries.map(([lv, cnt], i) => this._barRow(lv, cnt, st.awardNominees.length, ["bg-amber-500", "bg-[#005BAA]", "bg-emerald-500", "bg-indigo-500", "bg-rose-500"][i % 5])).join("")
                            : `<div class="py-6 text-center text-xs text-slate-400 italic">Chưa có hồ sơ khen thưởng trong giai đoạn đang lọc.</div>`}
                    </div>
                </div>

                <!-- Khối 2: Phân loại Đoàn viên & Xếp loại Chi đoàn -->
                <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div class="flex items-center justify-between border-b border-slate-100 pb-2">
                        <h4 class="text-xs font-black text-slate-800 uppercase"><i class="fa-solid fa-clipboard-check text-teal-600 mr-1.5"></i>Phân loại Rèn luyện & Xếp loại Chi đoàn</h4>
                        <span class="text-[11px] font-bold text-slate-500">${st.sumMem.toLocaleString("vi-VN")} ĐV</span>
                    </div>
                    <div class="space-y-2">
                        ${st.sumMem > 0 ? `
                            ${this._barRow("Đoàn viên Xuất sắc", st.sumXS, st.sumMem, "bg-emerald-500")}
                            ${this._barRow("Đoàn viên Khá", st.sumKha, st.sumMem, "bg-blue-500")}
                            ${this._barRow("Đoàn viên Trung bình", st.sumTB, st.sumMem, "bg-amber-500")}
                            ${this._barRow("Đoàn viên Yếu / Kém", st.sumYeu, st.sumMem, "bg-rose-500")}
                            <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5 text-[10.5px]">
                                ${Object.entries(st.orgRatingCounts).map(([rt, cnt]) => `<span class="px-2 py-0.5 rounded-full bg-slate-100 font-bold text-slate-700">${this.esc(rt)}: <strong>${cnt}</strong></span>`).join("")}
                            </div>
                        ` : `<div class="py-6 text-center text-xs text-slate-400 italic">Chưa có dữ liệu phân loại cuối năm trong năm học đang lọc.</div>`}
                    </div>
                </div>

                <!-- Khối 3: Tổng hợp 4 Danh hiệu Tiêu biểu -->
                <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div class="flex items-center justify-between border-b border-slate-100 pb-2">
                        <h4 class="text-xs font-black text-slate-800 uppercase"><i class="fa-solid fa-star text-amber-500 mr-1.5"></i>Kết quả xét duyệt Danh hiệu Tiêu biểu</h4>
                        <span class="text-[11px] font-bold text-slate-500">${st.titleList.length} hồ sơ</span>
                    </div>
                    <div class="space-y-2.5">
                        ${st.titleSummary.map((t, i) => {
                            const over = t.maxQuota && t.achieved > t.maxQuota;
                            const right = t.maxQuota ? `Đạt ${t.achieved}/${t.maxQuota}` : `Đạt ${t.achieved}`;
                            return this._barRow(t.name, t.total, Math.max(st.titleList.length, 1), over ? "bg-rose-500" : ["bg-amber-500", "bg-teal-500", "bg-rose-500", "bg-indigo-500"][i], right);
                        }).join("")}
                    </div>
                </div>

                <!-- Khối 4: Bảng xếp hạng Thi đua tổng hợp theo đợt (có lọc & phân trang) -->
                <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <h4 class="text-xs font-black text-slate-800 uppercase"><i class="fa-solid fa-ranking-star text-orange-600 mr-1.5"></i>Bảng Xếp hạng Thi đua</h4>
                        <div class="flex flex-wrap items-center gap-1.5">
                            ${st.rankings.length ? `<input value="${this.esc(this.rankSearch)}" oninput="ThiDuaStage3.rankSearch=this.value; ThiDuaStage3.rankPage=1; ThiDuaStage3.renderActiveTab();" placeholder="Lọc đơn vị..." class="border border-slate-300 rounded-lg px-2 py-1 text-[11px] w-28 outline-none focus:border-amber-500">` : ""}
                            ${st.periods.length ? `
                            <select onchange="ThiDuaStage3.selectedPeriodId=this.value; ThiDuaStage3.rankPage=1; ThiDuaStage3.renderActiveTab();"
                                    class="border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold bg-amber-50 text-amber-900">
                                ${st.periods.map(p => `<option value="${p.id}" ${(st.activePeriod && st.activePeriod.id === p.id) ? "selected" : ""}>${this.esc(p.name)}</option>`).join("")}
                            </select>` : ""}
                        </div>
                    </div>
                    ${rkList.length ? `
                    <div class="border border-slate-100 rounded-xl overflow-hidden">
                        <div class="overflow-x-auto max-h-60">
                            <table class="w-full text-left border-collapse text-[11.5px]">
                                <thead class="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase sticky top-0 select-none">
                                    <tr>
                                        <th onclick="ThiDuaStage3.toggleRankSort('rank')" class="py-1.5 px-2 cursor-pointer">Hạng ${this._sortIcon(this.rankSort, 'rank')}</th>
                                        <th onclick="ThiDuaStage3.toggleRankSort('unit_name')" class="py-1.5 px-2 cursor-pointer">Đơn vị ${this._sortIcon(this.rankSort, 'unit_name')}</th>
                                        <th onclick="ThiDuaStage3.toggleRankSort('bonus')" class="py-1.5 px-2 text-center cursor-pointer text-emerald-700">Cộng ${this._sortIcon(this.rankSort, 'bonus')}</th>
                                        <th onclick="ThiDuaStage3.toggleRankSort('penalty')" class="py-1.5 px-2 text-center cursor-pointer text-rose-600">Trừ ${this._sortIcon(this.rankSort, 'penalty')}</th>
                                        <th onclick="ThiDuaStage3.toggleRankSort('total')" class="py-1.5 px-2 text-right cursor-pointer">Tổng ${this._sortIcon(this.rankSort, 'total')}</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-slate-100">
                                    ${rkPg.items.map(r => `
                                    <tr class="hover:bg-amber-50/40">
                                        <td class="py-1.5 px-2 font-black">${r.rank === 1 ? "🥇 1" : r.rank === 2 ? "🥈 2" : r.rank === 3 ? "🥉 3" : r.rank}</td>
                                        <td class="py-1.5 px-2 font-bold text-slate-800">${this.esc(r.unit_name)}</td>
                                        <td class="py-1.5 px-2 text-center text-emerald-700 font-bold">+${r.bonus}</td>
                                        <td class="py-1.5 px-2 text-center text-rose-600 font-bold">-${r.penalty}</td>
                                        <td class="py-1.5 px-2 text-right font-black text-[#005BAA]">${r.total}</td>
                                    </tr>`).join("")}
                                </tbody>
                            </table>
                        </div>
                        ${this._renderPaginationBar({
                            total: rkList.length,
                            startIdx: rkPg.startIdx,
                            endIdx: rkPg.endIdx,
                            page: rkPg.page,
                            totalPages: rkPg.totalPages,
                            pageSize: this.rankPageSize,
                            unitLabel: "đơn vị",
                            onPageChangeFn: "ThiDuaStage3.setRankPage",
                            onSizeChangeFn: "ThiDuaStage3.setRankPageSize",
                            compact: true
                        })}
                    </div>` : `<div class="py-6 text-center text-xs text-slate-400 italic">Chưa có đơn vị nào trong đợt thi đua khớp bộ lọc.</div>`}
                </div>
            </div>
        </div>`;
    },

    toggleRankSort(key) {
        if (this.rankSort.key === key) this.rankSort.dir = this.rankSort.dir === "asc" ? "desc" : "asc";
        else this.rankSort = { key, dir: key === "rank" || key === "unit_name" ? "asc" : "desc" };
        this.rankPage = 1;
        this.renderActiveTab();
    },

    setRankPage(p) {
        this.rankPage = p;
        this.renderActiveTab();
    },

    setRankPageSize(sz) {
        this.rankPageSize = sz === "all" ? "all" : (parseInt(sz, 10) || 10);
        this.rankPage = 1;
        this.renderActiveTab();
    },

    // --- Phân khu con 2: Sổ theo dõi Khen thưởng & Kiểm tra trùng lặp (có lọc & phân trang) ---
    _buildGoldenHTML(st) {
        const allLedger = this.buildGoldenLedger().filter(r => this.yearFilter === "all" || r.school_year === this.yearFilter);
        const levelOptions = [...new Set(allLedger.map(r => (r.award_level || "").trim()).filter(Boolean))].sort((a, b) => this._cmpStr(a, b));
        const unitOptions = [...new Set(allLedger.map(r => (r.unit_name || "").trim()).filter(Boolean))].sort((a, b) => this._cmpStr(a, b));

        const list = this.getFilteredGoldenLedger();
        const pg = this._paginate(list, this.gbPage, this.gbPageSize);
        this.gbPage = pg.page;

        const hasActiveFilter = this.gbSource !== "all" || this.gbTarget !== "all" || this.gbLevel !== "all" || this.gbUnit !== "all" || this.gbScope !== "valid" || this.gbDupOnly || !!this.gbSearch.trim();
        const allPageSelected = pg.items.length > 0 && pg.items.every(r => this.selectedGbKeys.has(r.key));
        const selectedCount = [...this.selectedGbKeys].filter(k => list.some(r => r.key === k)).length;

        const rowsHtml = pg.items.length === 0
            ? `<tr><td colspan="9" class="py-10 text-center text-xs text-slate-400 italic">
                Không có bản ghi nào trong Sổ theo dõi Khen thưởng khớp bộ lọc hiện tại.
                ${hasActiveFilter ? `<button onclick="ThiDuaStage3.resetGbFilters()" class="underline font-bold text-[#005BAA] ml-1">Xóa bộ lọc</button>` : ""}
               </td></tr>`
            : pg.items.map(r => {
                const checked = this.selectedGbKeys.has(r.key);
                return `
                <tr class="border-b border-slate-100 hover:bg-amber-50/40 transition ${r.isDup ? "bg-amber-50/40" : ""} ${checked ? "bg-amber-100/40" : ""}">
                    <td class="py-2.5 px-2.5 text-center">
                        <input type="checkbox" ${checked ? "checked" : ""} onchange="ThiDuaStage3.toggleGbSelect('${this.esc(r.key)}', this.checked)" class="w-3.5 h-3.5 accent-amber-600 cursor-pointer">
                    </td>
                    <td class="py-2.5 px-2.5">
                        <div class="font-extrabold text-xs text-slate-800">${this.esc(r.full_name).replace(/\r?\n/g, "<br>")}</div>
                        <div class="flex flex-wrap items-center gap-1 mt-0.5">
                            <span class="text-[10px] text-slate-500">${r.target_type === "tap-the" ? "Tập thể" : "Cá nhân"}${r.position_title ? ` • ${this.esc(r.position_title)}` : ""}</span>
                            ${r.isDup ? `<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9.5px] font-black" title="${this.esc(r.dupReason)}"><i class="fa-solid fa-clone mr-0.5"></i>Trùng ${r.dupCount}x</span>` : ""}
                            ${r.multiYearCount > 1 ? `<span class="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[9.5px] font-bold">${r.multiYearCount} năm</span>` : ""}
                        </div>
                    </td>
                    <td class="py-2.5 px-2 text-xs text-slate-700 font-semibold">${this.esc(r.unit_name || "—").replace(/\r?\n/g, "<br>")}</td>
                    <td class="py-2.5 px-2">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${r.sourceType === "title" ? "bg-amber-50 text-amber-800 border border-amber-200" : "bg-blue-50 text-[#005BAA] border border-blue-200"}">
                            ${r.sourceType === "title" ? "Danh hiệu" : "Khen thưởng"}
                        </span>
                    </td>
                    <td class="py-2.5 px-2 text-xs">
                        <div class="font-bold text-slate-800">${this.esc(r.award_title)}</div>
                        <div class="text-[10.5px] text-slate-500 truncate max-w-[180px]" title="${this.esc(r.batch_label)}">${this.esc(r.batch_label)}</div>
                    </td>
                    <td class="py-2.5 px-2 text-[11px] font-bold text-slate-600">${this.esc(r.award_level)}</td>
                    <td class="py-2.5 px-2 text-[11px] font-mono font-bold text-[#005BAA]">${this.esc(r.decision_no || "—")}</td>
                    <td class="py-2.5 px-2">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${r.isApproved ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : r.isRejected ? "bg-rose-50 text-rose-700 border border-rose-200" : "bg-slate-100 text-slate-600"}">${this.esc(r.status)}</span>
                    </td>
                    <td class="py-2.5 px-2 text-right whitespace-nowrap">
                        <button onclick="ThiDuaStage3.editGoldenRow('${this.esc(r.key)}')" title="Mở chỉnh sửa hồ sơ gốc" class="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"><i class="fa-solid fa-pen-to-square"></i></button>
                        <button onclick="ThiDuaStage3.softDeleteGoldenKeys(['${this.esc(r.key)}'])" title="Chuyển hồ sơ gốc vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>`;
            }).join("");

        return `
        <div class="space-y-3">
            ${st.dupPeopleCount > 0 ? `
            <div class="bg-amber-50 border border-amber-300 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
                <div><i class="fa-solid fa-triangle-exclamation text-amber-600 mr-1.5"></i>Phát hiện <strong>${st.dupPeopleCount}</strong> đối tượng có từ 2 lượt đề nghị/khen thưởng trở lên trong cùng năm học. Đồng chí nên rà soát để tránh khen trùng thành tích.</div>
                <button onclick="ThiDuaStage3.gbDupOnly=!ThiDuaStage3.gbDupOnly; ThiDuaStage3.gbPage=1; ThiDuaStage3.renderActiveTab();" class="px-3 py-1 rounded-xl ${this.gbDupOnly ? "bg-amber-700 text-white" : "bg-white border border-amber-400 text-amber-900"} font-extrabold text-[11px]">
                    ${this.gbDupOnly ? "Hiện lại tất cả" : "Chỉ xem các mục trùng lặp"}
                </button>
            </div>` : ""}

            <div class="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl p-3">
                <div class="flex flex-wrap items-center gap-2">
                    <div class="relative">
                        <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-2.5 top-1/2 -translate-y-1/2"></i>
                        <input value="${this.esc(this.gbSearch)}" oninput="ThiDuaStage3.gbSearch=this.value; ThiDuaStage3.gbPage=1; ThiDuaStage3.renderActiveTab();"
                               placeholder="Tra cứu tên, đơn vị, số QĐ..." class="pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs w-48 outline-none focus:border-amber-500">
                    </div>
                    <select onchange="ThiDuaStage3.gbSource=this.value; ThiDuaStage3.gbPage=1; ThiDuaStage3.renderActiveTab();" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50">
                        <option value="all" ${this.gbSource === "all" ? "selected" : ""}>Tất cả nguồn</option>
                        <option value="nominee" ${this.gbSource === "nominee" ? "selected" : ""}>Đợt Khen thưởng</option>
                        <option value="title" ${this.gbSource === "title" ? "selected" : ""}>Danh hiệu Tiêu biểu</option>
                    </select>
                    <select onchange="ThiDuaStage3.gbTarget=this.value; ThiDuaStage3.gbPage=1; ThiDuaStage3.renderActiveTab();" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50">
                        <option value="all" ${this.gbTarget === "all" ? "selected" : ""}>Tập thể & Cá nhân</option>
                        <option value="tap-the" ${this.gbTarget === "tap-the" ? "selected" : ""}>Chỉ Tập thể</option>
                        <option value="ca-nhan" ${this.gbTarget === "ca-nhan" ? "selected" : ""}>Chỉ Cá nhân</option>
                    </select>
                    ${levelOptions.length ? `
                    <select onchange="ThiDuaStage3.gbLevel=this.value; ThiDuaStage3.gbPage=1; ThiDuaStage3.renderActiveTab();" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50 max-w-[160px]">
                        <option value="all">Mọi cấp khen</option>
                        ${levelOptions.map(lv => `<option value="${this.esc(lv)}" ${this.gbLevel === lv ? "selected" : ""}>${this.esc(lv)}</option>`).join("")}
                    </select>` : ""}
                    ${unitOptions.length ? `
                    <select onchange="ThiDuaStage3.gbUnit=this.value; ThiDuaStage3.gbPage=1; ThiDuaStage3.renderActiveTab();" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50 max-w-[160px]">
                        <option value="all">Mọi đơn vị (${unitOptions.length})</option>
                        ${unitOptions.map(u => `<option value="${this.esc(u)}" ${this.gbUnit === u ? "selected" : ""}>${this.esc(u)}</option>`).join("")}
                    </select>` : ""}
                    <select onchange="ThiDuaStage3.gbScope=this.value; ThiDuaStage3.gbPage=1; ThiDuaStage3.renderActiveTab();" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50">
                        <option value="valid" ${this.gbScope === "valid" ? "selected" : ""}>Hợp lệ (ẩn Không/Chưa đạt)</option>
                        <option value="approved" ${this.gbScope === "approved" ? "selected" : ""}>Chỉ đã duyệt / Đạt danh hiệu</option>
                        <option value="all" ${this.gbScope === "all" ? "selected" : ""}>Toàn bộ hồ sơ</option>
                    </select>
                    ${hasActiveFilter ? `<button onclick="ThiDuaStage3.resetGbFilters()" class="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold"><i class="fa-solid fa-filter-circle-xmark mr-1"></i>Xóa lọc</button>` : ""}
                </div>
                <button onclick="ThiDuaStage3.exportGoldenCSV()" class="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold">
                    <i class="fa-solid fa-file-excel mr-1"></i>Xuất Sổ theo dõi (.csv)
                </button>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
                <div class="text-slate-500">Tổng <strong>${list.length}</strong> bản ghi (đang xem <strong>${pg.startIdx}–${pg.endIdx}</strong>) • Bấm tiêu đề cột để sắp xếp tăng/giảm.</div>
                <div class="flex items-center gap-2">
                    ${selectedCount > 0 ? `<button onclick="ThiDuaStage3.bulkDeleteGbSelected()" class="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold"><i class="fa-solid fa-trash mr-1"></i>Xóa ${selectedCount} mục đã chọn</button>` : ""}
                    ${list.length > 0 ? `<button onclick="ThiDuaStage3.bulkDeleteGbFiltered()" class="px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa toàn bộ đang lọc (${list.length})</button>` : ""}
                </div>
            </div>

            <div class="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-slate-50 border-b border-slate-200 text-[10.5px] font-extrabold text-slate-600 uppercase select-none">
                            <tr>
                                <th class="py-2.5 px-2.5 w-9 text-center">
                                    <input type="checkbox" ${allPageSelected ? "checked" : ""} title="Chọn / Bỏ chọn tất cả dòng trên trang này" onchange="ThiDuaStage3.toggleGbSelectAll(this.checked)" class="w-3.5 h-3.5 accent-amber-600 cursor-pointer">
                                </th>
                                <th onclick="ThiDuaStage3.toggleGbSort('name')" class="py-2.5 px-2.5 cursor-pointer hover:bg-slate-100">Họ tên / Tập thể ${this._sortIcon(this.gbSort, 'name')}</th>
                                <th onclick="ThiDuaStage3.toggleGbSort('unit')" class="py-2.5 px-2 cursor-pointer hover:bg-slate-100">Đơn vị ${this._sortIcon(this.gbSort, 'unit')}</th>
                                <th onclick="ThiDuaStage3.toggleGbSort('source')" class="py-2.5 px-2 cursor-pointer hover:bg-slate-100">Nguồn ${this._sortIcon(this.gbSort, 'source')}</th>
                                <th onclick="ThiDuaStage3.toggleGbSort('title')" class="py-2.5 px-2 cursor-pointer hover:bg-slate-100">Hình thức / Danh hiệu ${this._sortIcon(this.gbSort, 'title')}</th>
                                <th onclick="ThiDuaStage3.toggleGbSort('level')" class="py-2.5 px-2 cursor-pointer hover:bg-slate-100">Cấp khen ${this._sortIcon(this.gbSort, 'level')}</th>
                                <th onclick="ThiDuaStage3.toggleGbSort('decision')" class="py-2.5 px-2 cursor-pointer hover:bg-slate-100">Số QĐ ${this._sortIcon(this.gbSort, 'decision')}</th>
                                <th onclick="ThiDuaStage3.toggleGbSort('status')" class="py-2.5 px-2 cursor-pointer hover:bg-slate-100">Trạng thái ${this._sortIcon(this.gbSort, 'status')}</th>
                                <th class="py-2.5 px-2 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
                ${this._renderPaginationBar({
                    total: list.length,
                    startIdx: pg.startIdx,
                    endIdx: pg.endIdx,
                    page: pg.page,
                    totalPages: pg.totalPages,
                    pageSize: this.gbPageSize,
                    unitLabel: "bản ghi",
                    onPageChangeFn: "ThiDuaStage3.setGbPage",
                    onSizeChangeFn: "ThiDuaStage3.setGbPageSize"
                })}
            </div>
        </div>`;
    },

    toggleGbSort(key) {
        if (this.gbSort.key === key) this.gbSort.dir = this.gbSort.dir === "asc" ? "desc" : "asc";
        else this.gbSort = { key, dir: "asc" };
        this.gbPage = 1;
        this.renderActiveTab();
    },

    setGbPage(p) {
        this.gbPage = p;
        this.renderActiveTab();
    },

    setGbPageSize(sz) {
        this.gbPageSize = sz === "all" ? "all" : (parseInt(sz, 10) || 20);
        this.gbPage = 1;
        this.renderActiveTab();
    },

    resetGbFilters() {
        this.gbSearch = "";
        this.gbSource = "all";
        this.gbTarget = "all";
        this.gbLevel = "all";
        this.gbUnit = "all";
        this.gbScope = "valid";
        this.gbDupOnly = false;
        this.gbPage = 1;
        this.renderActiveTab();
    },

    toggleGbSelect(key, checked) {
        if (checked) this.selectedGbKeys.add(key);
        else this.selectedGbKeys.delete(key);
        this.renderActiveTab();
    },

    toggleGbSelectAll(checked) {
        const pg = this._paginate(this.getFilteredGoldenLedger(), this.gbPage, this.gbPageSize);
        if (checked) pg.items.forEach(r => this.selectedGbKeys.add(r.key));
        else pg.items.forEach(r => this.selectedGbKeys.delete(r.key));
        this.renderActiveTab();
    },

    editGoldenRow(rowKey) {
        const row = this.buildGoldenLedger().find(r => r.key === rowKey);
        if (!row) return;
        if (row.sourceType === "title" && typeof ThiDuaStage2 !== "undefined" && typeof ThiDuaStage2.openTitleModal === "function") {
            ThiDuaStage2.openTitleModal(row.id);
            return;
        }
        if (row.sourceType === "nominee" && typeof ThiDuaApp !== "undefined") {
            ThiDuaApp.selectedCampaignId = row.campaign_id;
            if (typeof ThiDuaApp.openNomineeModal === "function") {
                ThiDuaApp.openNomineeModal(row.id);
            } else {
                const bar = this._findTabBar();
                const tab2Btn = bar ? [...bar.querySelectorAll("button")].find(b => /Đợt\s*&\s*Hồ sơ/i.test(b.textContent)) : null;
                if (tab2Btn) tab2Btn.click();
                this.toast(`Đã mở đợt "${row.batch_label}" để đồng chí sửa hồ sơ ${row.full_name}.`, "info");
            }
        }
    },

    async softDeleteGoldenKeys(keys) {
        if (!keys.length) return;
        if (!confirm(`Chuyển ${keys.length} hồ sơ đã chọn vào Thùng rác an toàn?`)) return;
        const nomIds = [];
        const titleIds = [];
        keys.forEach(k => {
            if (k.startsWith("nom:")) nomIds.push(k.slice(4));
            else if (k.startsWith("title:")) titleIds.push(k.slice(6));
        });
        const patchBody = JSON.stringify({ deleted_at: new Date().toISOString(), deleted_by: this.actorName() });
        try {
            if (nomIds.length) {
                const inList = nomIds.map(id => `"${id}"`).join(",");
                await this._req(`td_award_nominees?id=in.(${inList})`, { method: "PATCH", body: patchBody });
            }
            if (titleIds.length) {
                const inList = titleIds.map(id => `"${id}"`).join(",");
                await this._req(`td_title_nominations?id=in.(${inList})`, { method: "PATCH", body: patchBody });
            }
            keys.forEach(k => this.selectedGbKeys.delete(k));
            this.toast(`Đã chuyển ${keys.length} hồ sơ vào Thùng rác an toàn.`, "info");
            await this.reloadAllWrapper();
        } catch (err) { this.toast("Lỗi xóa hồ sơ: " + err.message, "error"); }
    },

    bulkDeleteGbSelected() {
        const visible = new Set(this.getFilteredGoldenLedger().map(r => r.key));
        this.softDeleteGoldenKeys([...this.selectedGbKeys].filter(k => visible.has(k)));
    },

    bulkDeleteGbFiltered() {
        this.softDeleteGoldenKeys(this.getFilteredGoldenLedger().map(r => r.key));
    },

    // --- Phân khu con 3: Trình xuất Báo cáo tổng kết ---
    _buildReportHTML(st) {
        const yrText = this.yearFilter === "all" ? "TỔNG HỢP TOÀN BỘ NĂM HỌC" : `NĂM HỌC ${this.yearFilter}`;
        return `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div class="lg:col-span-5 space-y-3">
                <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 text-xs">
                    <h4 class="font-black text-slate-800 uppercase"><i class="fa-solid fa-sliders text-amber-600 mr-1.5"></i>Tùy chỉnh nội dung Báo cáo</h4>
                    <div>
                        <label class="block font-bold text-slate-600 mb-1">1. Đánh giá chung</label>
                        <textarea rows="3" oninput="ThiDuaStage3.reportNotes.evaluation=this.value;" class="w-full border border-slate-300 rounded-xl p-2">${this.esc(this.reportNotes.evaluation)}</textarea>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-600 mb-1">2. Hạn chế, tồn tại</label>
                        <textarea rows="2" oninput="ThiDuaStage3.reportNotes.limitation=this.value;" class="w-full border border-slate-300 rounded-xl p-2">${this.esc(this.reportNotes.limitation)}</textarea>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-600 mb-1">3. Phương hướng nhiệm vụ tiếp theo</label>
                        <textarea rows="3" oninput="ThiDuaStage3.reportNotes.direction=this.value;" class="w-full border border-slate-300 rounded-xl p-2">${this.esc(this.reportNotes.direction)}</textarea>
                    </div>
                    <div class="space-y-1.5 pt-1">
                        <label class="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                            <input type="checkbox" ${this.reportIncludeRanking ? "checked" : ""} onchange="ThiDuaStage3.reportIncludeRanking=this.checked; ThiDuaStage3.renderActiveTab();" class="w-4 h-4 accent-amber-600">
                            Đính kèm Phụ lục Bảng xếp hạng Thi đua
                        </label>
                        <label class="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                            <input type="checkbox" ${this.reportIncludeGolden ? "checked" : ""} onchange="ThiDuaStage3.reportIncludeGolden=this.checked; ThiDuaStage3.renderActiveTab();" class="w-4 h-4 accent-amber-600">
                            Đính kèm Phụ lục Danh sách Khen thưởng & Danh hiệu
                        </label>
                    </div>
                    <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                        <button onclick="ThiDuaStage3.exportReportWord()" class="flex-1 px-3 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white font-extrabold"><i class="fa-solid fa-file-word mr-1"></i>Xuất Word (.doc)</button>
                        <button onclick="ThiDuaStage3.printReportPDF()" class="flex-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-extrabold"><i class="fa-solid fa-print mr-1"></i>In / Lưu PDF</button>
                    </div>
                </div>
            </div>

            <div class="lg:col-span-7 bg-white border border-slate-300 rounded-2xl p-6 shadow-xs text-[13px] font-serif leading-relaxed text-slate-900 space-y-3">
                <div class="text-center border-b border-slate-200 pb-3">
                    <div class="font-bold text-xs uppercase tracking-wide text-slate-600">Bản xem trước nhanh (Thể thức chuẩn A4 khi xuất Word / In PDF)</div>
                    <div class="text-base font-bold mt-2">BÁO CÁO TỔNG KẾT CÔNG TÁC THI ĐUA, KHEN THƯỞNG</div>
                    <div class="font-semibold italic text-xs">${this.esc(yrText)}</div>
                </div>
                <div><b>I. Kết quả chấm điểm thi đua:</b> Theo dõi <b>${st.periods.length}</b> đợt thi đua với <b>${st.entriesCount}</b> lượt cộng/trừ điểm.${st.activePeriod ? ` Đợt hiển thị: <i>${this.esc(st.activePeriod.name)}</i> (${st.rankings.length} đơn vị).` : ""}</div>
                <div><b>II. Kết quả phân loại rèn luyện & xếp loại Chi đoàn:</b> Đã tổng hợp <b>${st.classList.length}</b> đơn vị (<b>${st.sumMem.toLocaleString("vi-VN")}</b> đoàn viên: Xuất sắc ${st.sumXS}, Khá ${st.sumKha}, TB ${st.sumTB}, Yếu ${st.sumYeu}; <b>${st.orgRatingCounts["Hoàn thành xuất sắc nhiệm vụ"] || 0}</b> tập thể HTXSNV).</div>
                <div><b>III. Công tác khen thưởng:</b> Tổng hợp <b>${st.awardNominees.length}</b> hồ sơ hợp lệ (Tập thể: ${st.awardCollectives}, Cá nhân: ${st.awardIndividuals}); đã ban hành <b>${st.uniqueDecs.length}</b> Quyết định khen thưởng.</div>
                <div><b>IV. Bình xét các danh hiệu tiêu biểu:</b> ${st.titleSummary.map(t => `${this.esc(t.name)}: ${t.achieved}/${t.total}`).join("; ")}.</div>
                <div><b>V. Đánh giá & phương hướng:</b> ${this.esc(this.reportNotes.evaluation)}</div>
            </div>
        </div>`;
    },

    // =========================================================================
    // 4. XUẤT WORD (.DOC), IN / LƯU PDF & XUẤT EXCEL (.CSV)
    // =========================================================================
    _buildPrintableReportBody() {
        const st = this._computeDashboardStats();
        const now = new Date();
        const yrText = this.yearFilter === "all" ? "TỔNG HỢP" : `NĂM HỌC ${this.yearFilter}`;
        const golden = this.buildGoldenLedger().filter(r => !r.isRejected && (this.yearFilter === "all" || r.school_year === this.yearFilter));

        const rankingAppendix = this.reportIncludeRanking && st.rankings.length ? `
            <br clear="all" style="page-break-before:always" />
            <div style="text-align:center;font-weight:bold;font-size:13pt;margin-bottom:8pt;">PHỤ LỤC 1: BẢNG XẾP HẠNG THI ĐUA (${this.esc(st.activePeriod?.name || "")})</div>
            <table>
                <thead><tr><th>Hạng</th><th>Đơn vị / Chi đoàn / CLB</th><th>Gốc</th><th>Cộng</th><th>Trừ</th><th>Tổng điểm</th><th>Xếp loại</th></tr></thead>
                <tbody>${st.rankings.map(r => `<tr><td style="text-align:center;">${r.rank}</td><td>${this.esc(r.unit_name)}</td><td style="text-align:center;">${r.base}</td><td style="text-align:center;">+${r.bonus}</td><td style="text-align:center;">-${r.penalty}</td><td style="text-align:center;"><b>${r.total}</b></td><td>${this.esc(r.rankInfo?.label || "")}</td></tr>`).join("")}</tbody>
            </table>` : "";

        const goldenAppendix = this.reportIncludeGolden && golden.length ? `
            <br clear="all" style="page-break-before:always" />
            <div style="text-align:center;font-weight:bold;font-size:13pt;margin-bottom:8pt;">PHỤ LỤC ${this.reportIncludeRanking && st.rankings.length ? "2" : "1"}: DANH SÁCH KHEN THƯỞNG & DANH HIỆU</div>
            <table>
                <thead><tr><th>STT</th><th>Họ tên / Tập thể</th><th>Đơn vị</th><th>Hình thức / Danh hiệu</th><th>Cấp khen</th><th>Số QĐ</th><th>Trạng thái</th></tr></thead>
                <tbody>${golden.map((g, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${this.esc(g.full_name).replace(/\r?\n/g, "<br>")}</td><td>${this.esc(g.unit_name).replace(/\r?\n/g, "<br>")}</td><td>${this.esc(g.award_title)}</td><td>${this.esc(g.award_level)}</td><td style="text-align:center;">${this.esc(g.decision_no || "—")}</td><td>${this.esc(g.status)}</td></tr>`).join("")}</tbody>
            </table>` : "";

        return `
            <table class="no-border" style="margin-bottom:10pt;">
                <tr>
                    <td style="width:45%;text-align:center;vertical-align:top;">ĐOÀN TNCS HỒ CHÍ MINH<br><b>BCH ĐOÀN HỌC VIỆN ANND</b><br>***</td>
                    <td style="width:55%;text-align:center;vertical-align:top;"><b>ĐOÀN TNCS HỒ CHÍ MINH</b><br><i>Hà Nội, ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}</i></td>
                </tr>
            </table>
            <div style="text-align:center;margin:12pt 0;">
                <div style="font-size:15pt;font-weight:bold;">BÁO CÁO</div>
                <div style="font-size:14pt;font-weight:bold;">Tổng kết công tác Thi đua, khen thưởng — ${this.esc(yrText)}</div>
            </div>
            <p class="indent"><b>I. KẾT QUẢ CHẤM ĐIỂM THI ĐUA</b></p>
            <p class="indent">Bộ phận Thi đua, khen thưởng đã theo dõi <b>${st.periods.length}</b> đợt thi đua với tổng số <b>${st.entriesCount}</b> lượt ghi nhận cộng, trừ điểm đối với các Liên chi đoàn, Chi đoàn và Câu lạc bộ trực thuộc.${st.activePeriod ? ` Đợt gần nhất: <i>${this.esc(st.activePeriod.name)}</i> (${st.rankings.length} đơn vị được xếp hạng).` : ""}</p>
            <p class="indent"><b>II. KẾT QUẢ PHÂN LOẠI RÈN LUYỆN ĐOÀN VIÊN & XẾP LOẠI CHI ĐOÀN</b></p>
            <p class="indent">Tổng số đơn vị đã phân loại: <b>${st.classList.length}</b> đơn vị (Hoàn thành xuất sắc nhiệm vụ: <b>${st.orgRatingCounts["Hoàn thành xuất sắc nhiệm vụ"] || 0}</b>; Hoàn thành tốt nhiệm vụ: <b>${st.orgRatingCounts["Hoàn thành tốt nhiệm vụ"] || 0}</b>; Hoàn thành nhiệm vụ: <b>${st.orgRatingCounts["Hoàn thành nhiệm vụ"] || 0}</b>; Không hoàn thành nhiệm vụ: <b>${st.orgRatingCounts["Không hoàn thành nhiệm vụ"] || 0}</b>).</p>
            <p class="indent">Tổng số đoàn viên được phân loại: <b>${st.sumMem.toLocaleString("vi-VN")}</b> đồng chí (Xuất sắc: <b>${st.sumXS}</b>; Khá: <b>${st.sumKha}</b>; Trung bình: <b>${st.sumTB}</b>; Yếu/Kém: <b>${st.sumYeu}</b>).</p>
            <p class="indent"><b>III. CÔNG TÁC KHEN THƯỞNG</b></p>
            <p class="indent">Tổng hợp <b>${st.awardNominees.length}</b> hồ sơ khen thưởng hợp lệ (trong đó Tập thể: <b>${st.awardCollectives}</b>, Cá nhân: <b>${st.awardIndividuals}</b>; đã duyệt/ban hành: <b>${st.awardApproved.length}</b> hồ sơ; số Quyết định khen thưởng đã cấp: <b>${st.uniqueDecs.length}</b>).</p>
            <p class="indent"><b>IV. KẾT QUẢ XÉT CHỌN CÁC DANH HIỆU TIÊU BIỂU</b></p>
            <table>
                <thead><tr><th>STT</th><th>Danh hiệu xét chọn</th><th>Tổng hồ sơ</th><th>Đủ tiêu chuẩn</th><th>Đã công nhận Đạt</th></tr></thead>
                <tbody>${st.titleSummary.map((t, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${this.esc(t.name)}</td><td style="text-align:center;">${t.total}</td><td style="text-align:center;">${t.full}</td><td style="text-align:center;"><b>${t.achieved}</b></td></tr>`).join("")}</tbody>
            </table>
            <p class="indent" style="margin-top:8pt;"><b>V. ĐÁNH GIÁ CHUNG VÀ PHƯƠNG HƯỚNG NHIỆM VỤ</b></p>
            <p class="indent"><b>1. Đánh giá chung:</b> ${this.esc(this.reportNotes.evaluation)}</p>
            <p class="indent"><b>2. Tồn tại, hạn chế:</b> ${this.esc(this.reportNotes.limitation)}</p>
            <p class="indent"><b>3. Phương hướng nhiệm vụ:</b> ${this.esc(this.reportNotes.direction)}</p>
            <table class="no-border" style="margin-top:18pt;">
                <tr>
                    <td style="width:50%;vertical-align:top;font-size:12pt;"><b><i>Nơi nhận:</i></b><br>- BTV Đoàn Học viện (để b/c);<br>- Lưu: VP Đoàn, TĐKT.</td>
                    <td style="width:50%;text-align:center;vertical-align:top;"><b>TM. BAN CHẤP HÀNH</b><br><b>PHỤ TRÁCH BỘ PHẬN TĐKT</b><br><br><br><i>(Ký, ghi rõ họ tên)</i></td>
                </tr>
            </table>
            ${rankingAppendix}
            ${goldenAppendix}`;
    },

    exportReportWord() {
        const body = this._buildPrintableReportBody();
        const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="utf-8"><style>
            @page { size: A4; margin: 2cm 2cm 2cm 3cm; }
            body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.4; color: #000; }
            p { margin: 4pt 0; text-align: justify; }
            .indent { text-indent: 24pt; }
            table { border-collapse: collapse; width: 100%; font-size: 12pt; }
            th, td { border: 1px solid #000; padding: 4pt; }
            .no-border td { border: none; }
        </style></head><body>${body}</body></html>`;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["\uFEFF" + doc], { type: "application/msword;charset=utf-8" }));
        a.download = `BaoCao_TongKet_ThiDua_KhenThuong_${this.yearFilter === "all" ? "TongHop" : this.yearFilter.replace(/\s+/g, "")}.doc`;
        a.click();
        this.toast("Đã xuất Báo cáo tổng kết Thi đua, khen thưởng (.doc)!", "success");
    },

    printReportPDF() {
        const body = this._buildPrintableReportBody();
        const win = window.open("", "_blank");
        if (!win) { this.toast("Trình duyệt đang chặn cửa sổ bật lên — vui lòng cho phép để In/Lưu PDF!", "warning"); return; }
        win.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Báo cáo Tổng kết TĐKT</title>
        <style>
            @page { size: A4; margin: 2cm 2cm 2cm 2.5cm; }
            body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.4; color: #000; }
            p { margin: 4pt 0; text-align: justify; }
            .indent { text-indent: 24pt; }
            table { border-collapse: collapse; width: 100%; font-size: 12pt; }
            th, td { border: 1px solid #000; padding: 4pt; }
            .no-border td { border: none; }
        </style></head><body>${body}<script>window.onload=()=>window.print();<\/script></body></html>`);
        win.document.close();
    },

    _downloadCSV(header, rows, filename) {
        const escCsv = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
        const csv = "\uFEFF" + [header, ...rows].map(r => r.map(escCsv).join(",")).join("\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
        a.download = filename;
        a.click();
    },

    exportSummaryCSV() {
        const st = this._computeDashboardStats();
        const rows = [
            ["Số đợt thi đua", st.periods.length],
            ["Tổng lượt cộng/trừ điểm thi đua", st.entriesCount],
            ["Số đơn vị đã phân loại cuối năm", st.classList.length],
            ["Tổng đoàn viên được phân loại", st.sumMem],
            ["Đoàn viên Xuất sắc", st.sumXS],
            ["Đoàn viên Khá", st.sumKha],
            ["Đoàn viên Trung bình", st.sumTB],
            ["Đoàn viên Yếu/Kém", st.sumYeu],
            ["Chi đoàn HTXSNV", st.orgRatingCounts["Hoàn thành xuất sắc nhiệm vụ"] || 0],
            ["Hồ sơ khen thưởng hợp lệ", st.awardNominees.length],
            ["Tập thể được đề nghị khen", st.awardCollectives],
            ["Cá nhân được đề nghị khen", st.awardIndividuals],
            ["Số Quyết định khen thưởng đã cấp", st.uniqueDecs.length],
            ...st.titleSummary.map(t => [`Danh hiệu ${t.name} (Đạt / Tổng HS)`, `${t.achieved} / ${t.total}`]),
            ["Số đối tượng cảnh báo trùng lặp trong năm", st.dupPeopleCount]
        ];
        this._downloadCSV(["CHỈ TIÊU TỔNG HỢP TĐKT", this.yearFilter === "all" ? "TẤT CẢ NĂM HỌC" : this.yearFilter], rows, "BaoCao_SoLieu_ThiDua_KhenThuong.csv");
        this.toast("Đã xuất báo cáo số liệu tổng hợp (.csv)!", "success");
    },

    exportGoldenCSV() {
        const list = this.getFilteredGoldenLedger();
        if (!list.length) { this.toast("Không có dữ liệu Sổ theo dõi Khen thưởng để xuất!", "warning"); return; }
        const header = ["STT", "Năm học", "Nguồn", "Đối tượng", "Họ tên / Tập thể", "Đơn vị", "Chức vụ", "Hình thức / Danh hiệu", "Đợt", "Cấp khen", "Số QĐ", "Trạng thái", "Cảnh báo trùng"];
        const rows = list.map((r, i) => [
            i + 1, r.school_year, r.sourceType === "title" ? "Danh hiệu" : "Khen thưởng",
            r.target_type === "tap-the" ? "Tập thể" : "Cá nhân",
            r.full_name, r.unit_name, r.position_title, r.award_title, r.batch_label,
            r.award_level, r.decision_no, r.status, r.dupReason
        ]);
        this._downloadCSV(header, rows, "SoTheoDoi_KhenThuong_DanhHieu.csv");
        this.toast("Đã xuất Sổ theo dõi Khen thưởng ra Excel (.csv)!", "success");
    },

    // =========================================================================
    // 5. HOOK CẮM RÚT ĐỘC LẬP (GIỮ VỮNG 6 MỤC TRÊN 1 HÀNG NGANG)
    // =========================================================================
    _tabProp() {
        if (typeof ThiDuaStage2 !== "undefined" && typeof ThiDuaStage2._tabProp === "function") return ThiDuaStage2._tabProp();
        if (typeof ThiDuaApp === "undefined") return "activeTab";
        for (const k of ["activeTab", "subTab", "currentTab", "tab"]) {
            if (k in ThiDuaApp) return k;
        }
        return "activeTab";
    },

    _getCurrentTab() {
        return typeof ThiDuaApp !== "undefined" ? (ThiDuaApp[this._tabProp()] || "") : "";
    },

    _findTabBar() {
        if (typeof ThiDuaStage2 !== "undefined" && typeof ThiDuaStage2._findTabBar === "function") {
            const b = ThiDuaStage2._findTabBar();
            if (b) return b;
        }
        const ws = document.getElementById("td-workspace");
        if (!ws) return null;
        const trashBtn = [...ws.querySelectorAll("button")].find(b => /Thùng rác/i.test(b.textContent));
        return trashBtn ? trashBtn.parentElement : null;
    },

    _findBodyContainer() {
        if (typeof ThiDuaStage2 !== "undefined" && typeof ThiDuaStage2._findBodyContainer === "function") {
            const el = ThiDuaStage2._findBodyContainer();
            if (el) return el;
        }
        const bar = this._findTabBar();
        return (bar && bar.nextElementSibling) ? bar.nextElementSibling : null;
    },

    _compactTabLabel(btn, shortText, fullTitle) {
        if (!btn) return;
        btn.title = fullTitle;
        btn.classList.add("whitespace-nowrap", "shrink-0");
        // Giảm padding vừa vặn để 6 mục nằm trọn trên 1 hàng ngang không bị cắt chữ
        btn.classList.remove("px-4", "px-3.5", "text-xs");
        btn.classList.add("px-2.5", "py-2", "text-[11.5px]");

        const iconEl = btn.querySelector("i");
        const iconHtml = iconEl ? iconEl.outerHTML : "";
        const spans = [...btn.querySelectorAll("span")];
        const badgeEl = spans.length ? spans[spans.length - 1] : null;
        const badgeHtml = (badgeEl && /^\d+$/.test(badgeEl.textContent.trim())) ? badgeEl.outerHTML : "";
        btn.innerHTML = `${iconHtml}<span>${shortText}</span>${badgeHtml}`;
    },

    syncTabsUI() {
        if (this._isSyncing) return;
        const bar = this._findTabBar();
        if (!bar) return;

        this._isSyncing = true;
        try {
            bar.classList.remove("flex-wrap");
            bar.classList.add("flex-nowrap", "overflow-x-auto", "gap-0.5");

            bar.querySelectorAll("[data-td3-tab]").forEach(b => b.remove());

            const allBtns = [...bar.querySelectorAll("button")];
            const trashBtn = allBtns.find(b => /Thùng rác/i.test(b.textContent));
            const curTab = this._getCurrentTab();

            // Rút gọn nhãn các mục 1, 2, 3, 4, 6 + gắn tooltip đầy đủ
            allBtns.forEach(b => {
                const txt = b.textContent || "";
                if (/Chấm điểm/i.test(txt)) {
                    this._compactTabLabel(b, "1. Chấm điểm", "1. Chấm điểm Thi đua & Xếp hạng");
                } else if (/Khen thưởng/i.test(txt)) {
                    this._compactTabLabel(b, "2. Khen thưởng", "2. Đợt & Hồ sơ Khen thưởng");
                } else if (/Phân loại/i.test(txt)) {
                    this._compactTabLabel(b, "3. Phân loại", "3. Phân loại rèn luyện ĐV & Xếp loại Chi đoàn");
                } else if (/SV5T|Danh hiệu/i.test(txt)) {
                    this._compactTabLabel(b, "4. Danh hiệu", "4. Sinh viên 5 tốt • Tập thể SV5T • Sao Tháng Giêng • Nhà giáo trẻ tiêu biểu");
                } else if (/Thùng rác/i.test(txt)) {
                    this._compactTabLabel(b, "6. Thùng rác", "6. Thùng rác an toàn");
                }
            });

            const goldenCount = this.buildGoldenLedger().filter(r => !r.isRejected).length;
            const active = curTab === "stats";
            const btn5 = document.createElement("button");
            btn5.type = "button";
            btn5.dataset.td3Tab = "stats";
            btn5.title = "5. Thống kê & Báo cáo (Sổ theo dõi Khen thưởng)";
            btn5.onclick = () => this.switchTab("stats");
            btn5.className = active
                ? "whitespace-nowrap shrink-0 px-2.5 py-2 text-[11.5px] font-extrabold border-b-2 border-amber-600 text-amber-700 bg-amber-50/40 transition flex items-center gap-1.5"
                : "whitespace-nowrap shrink-0 px-2.5 py-2 text-[11.5px] font-extrabold border-b-2 border-transparent text-slate-600 hover:text-amber-700 hover:bg-slate-50 transition flex items-center gap-1.5";
            btn5.innerHTML = `
                <i class="fa-solid fa-chart-column"></i>
                <span>5. Thống kê</span>
                <span class="px-1.5 py-0.5 rounded-full text-[10px] ${active ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}">${goldenCount}</span>`;

            if (trashBtn) bar.insertBefore(btn5, trashBtn);
            else bar.appendChild(btn5);

            // Khi đang ở mục 5 thì gỡ highlight các nút 1, 2, 3, 4, 6
            if (active) {
                allBtns.forEach(b => {
                    b.classList.remove("bg-amber-600", "text-white", "shadow-sm", "border-amber-600", "border-amber-500", "text-amber-700", "text-amber-600", "bg-amber-50", "bg-amber-50/40");
                    b.classList.add("border-transparent", "text-slate-600");
                });
            }
        } finally {
            this._isSyncing = false;
        }
    },

    switchTab(key) {
        if (typeof ThiDuaApp !== "undefined") ThiDuaApp[this._tabProp()] = key;
        this.syncTabsUI();
        this.renderActiveTab();
    },

    renderActiveTab() {
        if (this._getCurrentTab() !== "stats") return;
        const body = this._findBodyContainer();
        if (body) this.renderStatsTab(body);
        this.syncTabsUI();
    },

    async reloadAllWrapper() {
        if (typeof ThiDuaApp !== "undefined" && typeof ThiDuaApp.reloadAll === "function") {
            await ThiDuaApp.reloadAll();
        } else if (typeof ThiDuaStage2 !== "undefined" && typeof ThiDuaStage2.loadStage2Data === "function") {
            await ThiDuaStage2.loadStage2Data();
            this.renderActiveTab();
        }
    },

    attachObserver() {
        const ws = document.getElementById("td-workspace");
        if (!ws || typeof MutationObserver === "undefined") return;
        if (this._observer) {
            this._observer.disconnect();
            this._observer = null;
        }
        this._observer = new MutationObserver(() => {
            if (this._isSyncing || (typeof ThiDuaUXPatch !== "undefined" && ThiDuaUXPatch._isPatching)) return;
            const bar = this._findTabBar();
            if (!bar) return;
            const missingTab5 = bar.querySelectorAll("[data-td3-tab]").length < 1;
            const trashBtn = [...bar.querySelectorAll("button")].find(b => /Thùng rác/i.test(b.textContent));
            const wrongTrashNum = trashBtn && /[35]\.\s*Thùng rác/i.test(trashBtn.textContent);
            const hasLongTab = [...bar.querySelectorAll("button")].some(b => /Chấm điểm Thi đua|Đợt & Hồ sơ|SV5T • Sao TG/i.test(b.textContent));
            if (missingTab5 || wrongTrashNum || hasLongTab) {
                this.syncTabsUI();
                if (this._observer) this._observer.takeRecords();
            }
            if (typeof ThiDuaUXPatch !== "undefined" && ThiDuaUXPatch.needsEnhance()) {
                ThiDuaUXPatch.scheduleEnhance();
            }
        });
        this._observer.observe(ws, { childList: true, subtree: true });
    },

    install() {
        if (this._installed || typeof ThiDuaApp === "undefined") return;
        this._installed = true;

        // 1. Móc sau ThiDuaStage2.syncTabsUI & switchStage2Tab để giữ đồng bộ 6 mục
        if (typeof ThiDuaStage2 !== "undefined") {
            if (typeof ThiDuaStage2.syncTabsUI === "function") {
                const origS2Sync = ThiDuaStage2.syncTabsUI;
                ThiDuaStage2.syncTabsUI = function () {
                    const out = origS2Sync.apply(this, arguments);
                    if (!ThiDuaStage3._isSyncing) ThiDuaStage3.syncTabsUI();
                    return out;
                };
            }
            if (typeof ThiDuaStage2.switchStage2Tab === "function") {
                const origS2Switch = ThiDuaStage2.switchStage2Tab;
                ThiDuaStage2.switchStage2Tab = function () {
                    const out = origS2Switch.apply(this, arguments);
                    ThiDuaStage3.syncTabsUI();
                    return out;
                };
            }
        }

        // 2. Móc vào mount / renderShell / reloadAll
        ["mount", "renderShell"].forEach(fn => {
            if (typeof ThiDuaApp[fn] !== "function") return;
            const orig = ThiDuaApp[fn];
            ThiDuaApp[fn] = function () {
                const out = orig.apply(this, arguments);
                ThiDuaStage3.attachObserver();
                ThiDuaStage3.syncTabsUI();
                return out;
            };
        });

        if (typeof ThiDuaApp.reloadAll === "function") {
            const origReload = ThiDuaApp.reloadAll;
            ThiDuaApp.reloadAll = async function () {
                const res = await origReload.apply(this, arguments);
                ThiDuaStage3.attachObserver();
                ThiDuaStage3.syncTabsUI();
                if (ThiDuaStage3._getCurrentTab() === "stats") {
                    ThiDuaStage3.renderActiveTab();
                }
                return res;
            };
        }

        // 3. Móc vào chuyển tab & render của ThiDuaApp
        ["switchTab", "switchSubTab", "setTab", "selectTab", "changeTab"].forEach(fn => {
            if (typeof ThiDuaApp[fn] !== "function") return;
            const orig = ThiDuaApp[fn];
            ThiDuaApp[fn] = function (tabArg) {
                if (tabArg === "stats") {
                    ThiDuaStage3.switchTab("stats");
                    return;
                }
                const out = orig.apply(this, arguments);
                ThiDuaStage3.syncTabsUI();
                return out;
            };
        });

        ["render", "renderAll", "renderWorkspace", "renderActiveContent", "renderActiveTab", "renderBody", "renderContent", "renderTabs", "renderSubTabs", "renderTabBar", "renderTrash"].forEach(fn => {
            if (typeof ThiDuaApp[fn] !== "function") return;
            const orig = ThiDuaApp[fn];
            ThiDuaApp[fn] = function () {
                const cur = ThiDuaStage3._getCurrentTab();
                const isTabOnly = /Tabs|TabBar|All|Workspace|^render$/i.test(fn);
                if (cur === "stats" && !isTabOnly) {
                    ThiDuaStage3.renderActiveTab();
                    return;
                }
                const out = orig.apply(this, arguments);
                ThiDuaStage3.syncTabsUI();
                if (cur === "stats") ThiDuaStage3.renderActiveTab();
                return out;
            };
        });

        if (document.getElementById("td-workspace")) {
            this.attachObserver();
            this.syncTabsUI();
        }
    }
};

document.addEventListener("DOMContentLoaded", () => ThiDuaStage3.install());
if (document.readyState !== "loading") ThiDuaStage3.install();
/* ==========================================================================
   NÂNG CẤP NGHIỆP VỤ & GIAO DIỆN MỤC 2 (KHEN THƯỞNG) — ZERO-DOWNTIME PATCH
   1. Tách 2 luồng thẩm quyền:
      - Cấp Đoàn Học viện: Ra QĐ (-QĐ/ĐTN) nối tiếp Sổ chung + Xuất dự thảo QĐ
      - Cấp trên (GĐ Học viện / BTN CAND / Bộ CA / TW Đoàn): Xuất Tờ trình (-TTr/ĐTN)
        + Cập nhật số QĐ cấp trên (không ghi đè chuỗi -QĐ/ĐTN của Đoàn)
   2. Đồng bộ Hình thức khen <-> Cấp khen, cảnh báo & sửa nhanh hồ sơ lệch cấp
   3. Trạng thái Đợt tự động phản ánh tiến độ duyệt hồ sơ
   4. Căn thẳng cột Tập thể / Cá nhân + hiển thị rõ ngày dd/mm/yyyy ở các hộp thoại
   ========================================================================== */

const ThiDuaUXPatch = {
    _installed: false,
    _isPatching: false,
    _rafId: null,

    // Bảng quy chuẩn Hình thức khen <-> Cấp khen
    LEVEL_DEFAULTS: [
        {
            match: /đoàn học viện|bch đoàn học viện/i,
            level: "Đoàn Học viện",
            defaultForm: "Giấy khen BCH Đoàn Học viện",
            signer: "Bí thư Đoàn Học viện",
            recipient: "Ban Chấp hành Đoàn Học viện An ninh nhân dân",
            symbolPlaceholder: "VD: 271-QĐ/ĐTN",
            isDoan: true
        },
        {
            match: /giám đốc học viện|học viện annd|t01/i,
            level: "Giám đốc Học viện",
            defaultForm: "Giấy khen Giám đốc Học viện",
            signer: "Giám đốc Học viện An ninh nhân dân",
            recipient: "Đồng chí Giám đốc Học viện An ninh nhân dân",
            symbolPlaceholder: "VD: 125/QĐ-T01",
            isDoan: false
        },
        {
            match: /ban thanh niên|btnca|thanh niên cand/i,
            level: "Ban Thanh niên CAND",
            defaultForm: "Bằng khen Ban Thanh niên CAND",
            signer: "Trưởng Ban Thanh niên CAND",
            recipient: "Ban Thanh niên Công an nhân dân",
            symbolPlaceholder: "VD: 88/QĐ-BTNCA",
            isDoan: false
        },
        {
            match: /bộ công an|cấp bộ|bca/i,
            level: "Bộ Công an",
            defaultForm: "Bằng khen Bộ Công an",
            signer: "Bộ trưởng Bộ Công an",
            recipient: "Lãnh đạo Bộ Công an (qua Ban Thanh niên CAND)",
            symbolPlaceholder: "VD: 1024/QĐ-BCA",
            isDoan: false
        },
        {
            match: /trung ương đoàn|tw đoàn|cấp trung ương/i,
            level: "Trung ương Đoàn",
            defaultForm: "Bằng khen Trung ương Đoàn",
            signer: "Bí thư BCH Trung ương Đoàn",
            recipient: "Ban Chấp hành Trung ương Đoàn TNCS Hồ Chí Minh",
            symbolPlaceholder: "VD: 312/QĐKT-TWĐTN",
            isDoan: false
        }
    ],

    esc(str) {
        return ThiDuaStage3.esc(str);
    },

    toast(msg, type = "info") {
        ThiDuaStage3.toast(msg, type);
    },

    formatDateVN(iso) {
        if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
        const [y, m, d] = iso.slice(0, 10).split("-");
        return `${d}/${m}/${y}`;
    },

    todayISO() {
        const d = new Date();
        const pad = n => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    },

    getActiveCampaign() {
        if (typeof ThiDuaApp === "undefined" || !Array.isArray(ThiDuaApp.campaigns)) return null;
        return ThiDuaApp.campaigns.find(c => c.id === ThiDuaApp.selectedCampaignId) || null;
    },

    getCampaignLevel(camp) {
        if (!camp) return "Đoàn Học viện";
        const direct = (camp.award_level || camp.level || "").trim();
        if (direct) return direct;
        const m = String(camp.name || "").match(/\(([^)]+)\)/);
        if (m) return m[1].trim();
        return "Đoàn Học viện";
    },

    getLevelRule(text) {
        const s = String(text || "").trim();
        for (const r of this.LEVEL_DEFAULTS) {
            if (r.match.test(s)) return r;
        }
        if (!s) return this.LEVEL_DEFAULTS[0];
        return {
            level: s,
            defaultForm: `Giấy khen ${s}`,
            signer: s,
            recipient: s,
            symbolPlaceholder: "VD: 125/QĐ-...",
            isDoan: false
        };
    },

    isDoanCampaign(camp) {
        return this.getLevelRule(this.getCampaignLevel(camp)).isDoan;
    },

    inferLevelFromForm(formText) {
        const s = String(formText || "").trim();
        if (!s) return null;
        for (const r of this.LEVEL_DEFAULTS) {
            if (r.match.test(s)) return r.level;
        }
        return null;
    },

    isNomineeMismatched(nom, campLevel) {
        const campRule = this.getLevelRule(campLevel);
        const nomLevelRule = this.getLevelRule(nom.award_level || campLevel);
        const formInferred = this.inferLevelFromForm(nom.award_form);
        const formRule = formInferred ? this.getLevelRule(formInferred) : null;

        // 1. Hình thức khen tự mâu thuẫn với Cấp khen trên chính hồ sơ
        if (formRule && formRule.level !== nomLevelRule.level) {
            return {
                mismatch: true,
                reason: `"${nom.award_form}" thuộc thẩm quyền ${formRule.level}, không khớp cấp "${nom.award_level}"`
            };
        }
        // 2. Hồ sơ khác thẩm quyền với Đợt đang mở
        if (nomLevelRule.level !== campRule.level) {
            return {
                mismatch: true,
                reason: `Hồ sơ thuộc cấp "${nomLevelRule.level}", khác cấp đợt "${campRule.level}"`
            };
        }
        return { mismatch: false, reason: "" };
    },

    async _directPatch(table, filterQuery, payload) {
        const base = (typeof DataService !== "undefined" && DataService._sbUrl)
            || (typeof ThiDuaService !== "undefined" && (ThiDuaService._sbUrl || ThiDuaService._url || ThiDuaService.url))
            || "";
        const key = (typeof DataService !== "undefined" && DataService._sbKey)
            || (typeof ThiDuaService !== "undefined" && (ThiDuaService._sbKey || ThiDuaService._key || ThiDuaService.key))
            || "";
        if (!base || !key) {
            return await ThiDuaStage3._req(`${table}?${filterQuery}`, {
                method: "PATCH",
                headers: { "Prefer": "return=representation" },
                body: JSON.stringify(payload)
            });
        }
        const res = await fetch(`${base}/rest/v1/${table}?${filterQuery}`, {
            method: "PATCH",
            headers: {
                "apikey": key,
                "Authorization": `Bearer ${key}`,
                "Content-Type": "application/json",
                "Prefer": "return=representation"
            },
            body: JSON.stringify(payload)
        });
        const text = await res.text();
        if (!res.ok) {
            throw new Error(`Supabase (${res.status}): ${text || res.statusText}`);
        }
        return text ? JSON.parse(text) : [];
    },

    _computeAwardTabSig(camp, campNoms, mismatchedNoms) {
        const campLevel = this.getCampaignLevel(camp);
        const approvedCount = campNoms.filter(n => !/không đạt|từ chối|hủy/i.test(n.status || "") && (/đã duyệt|ban hành|đạt/i.test(n.status || "") || !!n.decision_no)).length;
        return [
            camp.id,
            campLevel,
            camp.decision_no || "",
            camp.status || "",
            campNoms.length,
            approvedCount,
            mismatchedNoms.map(n => `${n.id}:${n.award_form}:${n.award_level}`).join(",")
        ].join("|");
    },

    needsEnhance() {
        if (this._isPatching || typeof ThiDuaApp === "undefined") return false;
        const cur = ThiDuaStage3._getCurrentTab();
        if (cur === "scores" || cur === "ranking" || cur === "classify" || cur === "titles" || cur === "stats" || cur === "trash") return false;
        const body = ThiDuaStage3._findBodyContainer();
        if (!body) return false;
        if (!/Cấp khen:/i.test(body.textContent || "")) {
            const t1 = body.querySelector("table");
            if (t1 && !document.getElementById("td-ux-tab1-pager") && !/Trang\s+\d+\s*\/\s*\d+/i.test(body.textContent || "")) return true;
            return false;
        }
        const camp = this.getActiveCampaign();
        if (!camp) return false;
        const campLevel = this.getCampaignLevel(camp);
        const campNoms = (ThiDuaApp.nominees || []).filter(n => n.campaign_id === camp.id);
        const validNoms = campNoms.filter(n => !/không đạt|từ chối|hủy/i.test(n.status || ""));
        const mismatchedNoms = validNoms.filter(n => this.isNomineeMismatched(n, campLevel).mismatch);
        const expectedSig = this._computeAwardTabSig(camp, campNoms, mismatchedNoms);
        const tableEl = body.querySelector("table");
        if (!tableEl) return body.dataset.tdUxSig !== expectedSig;
        if (tableEl.dataset.tdUxSig !== expectedSig) return true;
        if (mismatchedNoms.length > 0 && !document.getElementById("td-ux-mismatch-banner")) return true;
        if (mismatchedNoms.length === 0 && document.getElementById("td-ux-mismatch-banner")) return true;
        return false;
    },

    _tab1State: { search: "", group: "all", rank: "all", page: 1, pageSize: 20 },

    scheduleEnhance() {
        if (this._rafId) cancelAnimationFrame(this._rafId);
        this._rafId = requestAnimationFrame(() => {
            this._rafId = null;
            this.enhanceAwardTabUI();
            this.enhanceTab1TableUI();
            this.enhanceIssueModalDateVN();
        });
    },

    enhanceTab1TableUI() {
        if (this._isPatching || typeof ThiDuaApp === "undefined") return;
        const cur = ThiDuaStage3._getCurrentTab();
        if (cur === "awards" || cur === "campaigns" || cur === "classify" || cur === "titles" || cur === "stats" || cur === "trash") return;
        const body = ThiDuaStage3._findBodyContainer();
        if (!body || /Cấp khen:/i.test(body.textContent || "")) return;
        const table = body.querySelector("table");
        if (!table) return;
        const tbody = table.querySelector("tbody");
        if (!tbody) return;
        const allRows = [...tbody.querySelectorAll("tr")].filter(tr => !tr.querySelector("td[colspan]"));
        if (allRows.length === 0) return;

        const hasNativePager = /Trang\s+\d+\s*\/\s*\d+/i.test(body.textContent || "") && !document.getElementById("td-ux-tab1-pager");
        if (hasNativePager) return;

        const rowSig = `${allRows.length}|${allRows[0]?.textContent?.slice(0, 40) || ""}|${this._tab1State.search}|${this._tab1State.group}|${this._tab1State.rank}|${this._tab1State.page}|${this._tab1State.pageSize}`;
        if (table.dataset.tdTab1Sig === rowSig && document.getElementById("td-ux-tab1-pager")) return;

        this._isPatching = true;
        try {
            const st = this._tab1State;
            const q = ThiDuaStage3._norm(st.search);
            const matchedRows = [];
            allRows.forEach(tr => {
                const txt = ThiDuaStage3._norm(tr.textContent || "");
                let ok = true;
                if (st.group !== "all" && !txt.includes(ThiDuaStage3._norm(st.group))) ok = false;
                if (st.rank !== "all" && !txt.includes(ThiDuaStage3._norm(st.rank))) ok = false;
                if (q && !txt.includes(q)) ok = false;
                if (ok) matchedRows.push(tr);
            });

            const total = matchedRows.length;
            const size = st.pageSize === "all" ? Math.max(total, 1) : (Number(st.pageSize) || 20);
            const totalPages = Math.max(1, Math.ceil(total / size));
            if (st.page > totalPages) st.page = totalPages;
            if (st.page < 1) st.page = 1;
            const start = (st.page - 1) * size;
            const end = start + size;
            const visibleSet = new Set(matchedRows.slice(start, end));

            allRows.forEach(tr => {
                tr.style.display = visibleSet.has(tr) ? "" : "none";
            });

            const tableWrap = table.closest("div.overflow-x-auto") || table.parentElement;

            let filterBar = document.getElementById("td-ux-tab1-filters");
            if (!filterBar) {
                filterBar = document.createElement("div");
                filterBar.id = "td-ux-tab1-filters";
                filterBar.className = "mb-2.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs";
                filterBar.innerHTML = `
                    <div class="flex flex-wrap items-center gap-2">
                        <div class="relative">
                            <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-2.5 top-1/2 -translate-y-1/2"></i>
                            <input id="td-ux-t1-search" value="${this.esc(st.search)}" placeholder="Lọc tên Chi đoàn, LCĐ, CLB..." class="pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs bg-white w-48 outline-none focus:border-amber-500">
                        </div>
                        <select id="td-ux-t1-group" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                            <option value="all">Tất cả khối đơn vị</option>
                            <option value="Liên chi đoàn">Liên chi đoàn</option>
                            <option value="Chi đoàn Học viên">Chi đoàn Học viên</option>
                            <option value="Chi đoàn Cán bộ">Chi đoàn Cán bộ</option>
                            <option value="CLB">CLB trực thuộc</option>
                        </select>
                        <select id="td-ux-t1-rank" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-white">
                            <option value="all">Mọi mức xếp loại</option>
                            <option value="Xuất sắc">Xuất sắc</option>
                            <option value="Tiên tiến">Tiên tiến</option>
                            <option value="Hoàn thành">Hoàn thành</option>
                            <option value="Chưa hoàn thành">Chưa hoàn thành</option>
                        </select>
                        <button id="td-ux-t1-reset" type="button" class="hidden px-2.5 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-600 text-[11px] font-bold">Xóa lọc</button>
                    </div>
                    <div id="td-ux-t1-count" class="text-[11px] font-bold text-slate-500"></div>`;
                tableWrap.parentElement.insertBefore(filterBar, tableWrap);

                filterBar.querySelector("#td-ux-t1-search").addEventListener("input", (e) => {
                    this._tab1State.search = e.target.value;
                    this._tab1State.page = 1;
                    this.enhanceTab1TableUI();
                });
                filterBar.querySelector("#td-ux-t1-group").addEventListener("change", (e) => {
                    this._tab1State.group = e.target.value;
                    this._tab1State.page = 1;
                    this.enhanceTab1TableUI();
                });
                filterBar.querySelector("#td-ux-t1-rank").addEventListener("change", (e) => {
                    this._tab1State.rank = e.target.value;
                    this._tab1State.page = 1;
                    this.enhanceTab1TableUI();
                });
                filterBar.querySelector("#td-ux-t1-reset").addEventListener("click", () => {
                    this._tab1State.search = "";
                    this._tab1State.group = "all";
                    this._tab1State.rank = "all";
                    this._tab1State.page = 1;
                    filterBar.querySelector("#td-ux-t1-search").value = "";
                    filterBar.querySelector("#td-ux-t1-group").value = "all";
                    filterBar.querySelector("#td-ux-t1-rank").value = "all";
                    this.enhanceTab1TableUI();
                });
            }

            const hasFilter = st.group !== "all" || st.rank !== "all" || !!st.search.trim();
            const resetBtn = filterBar.querySelector("#td-ux-t1-reset");
            if (resetBtn) resetBtn.classList.toggle("hidden", !hasFilter);
            const cntEl = filterBar.querySelector("#td-ux-t1-count");
            if (cntEl) cntEl.textContent = `Khớp ${total} / ${allRows.length} đơn vị`;

            let pager = document.getElementById("td-ux-tab1-pager");
            if (!pager) {
                pager = document.createElement("div");
                pager.id = "td-ux-tab1-pager";
                tableWrap.insertAdjacentElement("afterend", pager);
            }
            const startIdx = total ? start + 1 : 0;
            const endIdx = Math.min(total, start + visibleSet.size);
            pager.innerHTML = ThiDuaStage3._renderPaginationBar({
                total,
                startIdx,
                endIdx,
                page: st.page,
                totalPages,
                pageSize: st.pageSize,
                unitLabel: "đơn vị",
                onPageChangeFn: "ThiDuaUXPatch.setTab1Page",
                onSizeChangeFn: "ThiDuaUXPatch.setTab1PageSize"
            });

            table.dataset.tdTab1Sig = rowSig;
        } finally {
            if (typeof ThiDuaStage3 !== "undefined" && ThiDuaStage3._observer) ThiDuaStage3._observer.takeRecords();
            if (typeof ThiDuaStage2 !== "undefined" && ThiDuaStage2._observer) ThiDuaStage2._observer.takeRecords();
            this._isPatching = false;
        }
    },

    setTab1Page(p) {
        this._tab1State.page = p;
        this.enhanceTab1TableUI();
    },

    setTab1PageSize(sz) {
        this._tab1State.pageSize = sz === "all" ? "all" : (parseInt(sz, 10) || 20);
        this._tab1State.page = 1;
        this.enhanceTab1TableUI();
    },

    // =========================================================================
    // 1. NÂNG CẤP GIAO DIỆN MỤC 2 (KHEN THƯỞNG) — IDEMPOTENT, KHÔNG NHÁY DOM
    // =========================================================================
    enhanceAwardTabUI() {
        if (this._isPatching || typeof ThiDuaApp === "undefined") return;
        const cur = ThiDuaStage3._getCurrentTab();
        if (cur === "scores" || cur === "ranking" || cur === "classify" || cur === "titles" || cur === "stats" || cur === "trash") return;

        const body = ThiDuaStage3._findBodyContainer();
        if (!body) return;
        const camp = this.getActiveCampaign();
        if (!camp) return;
        if (!/Cấp khen:/i.test(body.textContent || "")) return;

        const campLevel = this.getCampaignLevel(camp);
        const rule = this.getLevelRule(campLevel);
        const isDoan = rule.isDoan;
        const campNoms = (ThiDuaApp.nominees || []).filter(n => n.campaign_id === camp.id);
        const validNoms = campNoms.filter(n => !/không đạt|từ chối|hủy/i.test(n.status || ""));
        const approvedNoms = validNoms.filter(n => /đã duyệt|ban hành|đạt/i.test(n.status || "") || !!n.decision_no);
        const mismatchedNoms = validNoms.filter(n => this.isNomineeMismatched(n, campLevel).mismatch);

        const sig = this._computeAwardTabSig(camp, campNoms, mismatchedNoms);
        const tableEl = body.querySelector("table");

        // Nếu DOM hiện tại đã được nâng cấp khớp đúng chữ ký dữ liệu → bỏ qua để không hủy nút đang bấm
        if (tableEl && tableEl.dataset.tdUxSig === sig) {
            const hasBanner = !!document.getElementById("td-ux-mismatch-banner");
            if ((mismatchedNoms.length > 0) === hasBanner) return;
        }

        this._isPatching = true;
        try {
            // A. Tự động cập nhật nhãn Trạng thái Đợt theo hồ sơ bên dưới
            const statusSpan = [...body.querySelectorAll("span, div")].find(el =>
                el.children.length === 0 && /^Trạng thái:/i.test(el.textContent.trim())
            );
            if (statusSpan) {
                let stText = camp.status || "Đang tiếp nhận";
                let cls = "bg-amber-50 text-amber-800 border-amber-200";
                if (camp.decision_no) {
                    stText = `Đã ban hành QĐ (${camp.decision_no})`;
                    cls = "bg-emerald-50 text-emerald-800 border-emerald-200";
                } else if (validNoms.length > 0 && approvedNoms.length === validNoms.length) {
                    stText = isDoan
                        ? `Đã duyệt (${approvedNoms.length}/${validNoms.length}) — Chờ ra QĐ`
                        : `Đã duyệt (${approvedNoms.length}/${validNoms.length}) — Chờ trình cấp trên`;
                    cls = "bg-teal-50 text-teal-800 border-teal-200";
                } else if (approvedNoms.length > 0) {
                    stText = `Đang thẩm định (${approvedNoms.length}/${validNoms.length} đã duyệt)`;
                    cls = "bg-blue-50 text-[#005BAA] border-blue-200";
                }
                const targetText = `Trạng thái: ${stText}`;
                if (statusSpan.textContent !== targetText) statusSpan.textContent = targetText;
                statusSpan.className = `inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${cls}`;
            }

            // B. Tách 2 luồng nút bấm theo đúng thẩm quyền Cấp khen
            const allBtns = [...body.querySelectorAll("button")];
            const issueBtn = allBtns.find(b => /Ra QĐ|Cập nhật số QĐ cấp trên/i.test(b.textContent));
            const wordBtn = allBtns.find(b => /Xuất QĐ Word|Xuất dự thảo QĐ|Xuất Tờ trình/i.test(b.textContent));

            if (issueBtn) {
                const modeTag = isDoan ? "doan" : `higher:${campLevel}`;
                if (issueBtn.dataset.uxMode !== modeTag) {
                    issueBtn.dataset.uxMode = modeTag;
                    if (isDoan) {
                        issueBtn.innerHTML = `<i class="fa-solid fa-stamp mr-1.5"></i>Ra QĐ (-QĐ/ĐTN)`;
                        issueBtn.title = "Ban hành Quyết định của BCH Đoàn Học viện và chốt số nối tiếp vào Sổ Quyết định chung";
                        issueBtn.className = "px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-sm transition cursor-pointer";
                        issueBtn.onclick = (ev) => {
                            ev.preventDefault();
                            ThiDuaUXPatch.handleClickIssueDoan();
                        };
                    } else {
                        issueBtn.innerHTML = `<i class="fa-solid fa-file-signature mr-1.5"></i>Cập nhật số QĐ cấp trên`;
                        issueBtn.title = `Nhập số Quyết định do ${campLevel} ban hành (không ghi vào chuỗi -QĐ/ĐTN của Đoàn)`;
                        issueBtn.className = "px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-sm transition cursor-pointer";
                        issueBtn.onclick = (ev) => {
                            ev.preventDefault();
                            ThiDuaUXPatch.openHigherDecisionModal();
                        };
                    }
                }
            }

            if (wordBtn) {
                const modeTag = isDoan ? "doan" : `higher:${campLevel}`;
                if (wordBtn.dataset.uxMode !== modeTag) {
                    wordBtn.dataset.uxMode = modeTag;
                    if (isDoan) {
                        wordBtn.innerHTML = `<i class="fa-solid fa-file-word mr-1"></i>Xuất dự thảo QĐ (.doc)`;
                        wordBtn.title = "Xuất nhanh bản dự thảo Quyết định + Phụ lục Danh sách (chưa chốt số vào Sổ chung)";
                        wordBtn.onclick = (ev) => {
                            ev.preventDefault();
                            if (typeof ThiDuaApp.exportCurrentCampaignWord === "function") {
                                ThiDuaApp.exportCurrentCampaignWord();
                            }
                        };
                    } else {
                        wordBtn.innerHTML = `<i class="fa-solid fa-file-word mr-1"></i>Xuất Tờ trình (.doc)`;
                        wordBtn.title = `Xuất Tờ trình đề nghị khen thưởng (-TTr/ĐTN) + Phụ lục danh sách gửi ${campLevel}`;
                        wordBtn.onclick = (ev) => {
                            ev.preventDefault();
                            ThiDuaUXPatch.openProposalWordModal();
                        };
                    }
                }
            }

            // C. Thanh cảnh báo & nút đồng bộ 1 chạm (chỉ tạo/cập nhật khi dữ liệu đổi — KHÔNG xóa rồi dựng lại liên tục)
            const oldWarn = document.getElementById("td-ux-mismatch-banner");
            if (mismatchedNoms.length === 0) {
                if (oldWarn) oldWarn.remove();
            } else if (tableEl) {
                const bannerSig = `${camp.id}|${mismatchedNoms.length}|${rule.defaultForm}|${mismatchedNoms[0].full_name}`;
                if (!oldWarn || oldWarn.dataset.bannerSig !== bannerSig) {
                    if (oldWarn) oldWarn.remove();
                    const banner = document.createElement("div");
                    banner.id = "td-ux-mismatch-banner";
                    banner.dataset.bannerSig = bannerSig;
                    banner.className = "mb-2.5 bg-amber-50 border border-amber-300 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950";
                    banner.innerHTML = `
                        <div>
                            <i class="fa-solid fa-triangle-exclamation text-amber-600 mr-1.5"></i>
                            Phát hiện <strong>${mismatchedNoms.length}</strong> hồ sơ có <strong>Hình thức khen / Cấp khen</strong> chưa khớp với đợt <strong>${this.esc(campLevel)}</strong>
                            (VD: <em>${this.esc(mismatchedNoms[0].full_name)}</em> — ${this.esc(mismatchedNoms[0].award_form)}).
                        </div>
                        <button id="td-ux-sync-btn" type="button"
                                class="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold shadow-xs transition cursor-pointer">
                            <i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Đồng bộ ${mismatchedNoms.length} hồ sơ theo đợt (${this.esc(rule.defaultForm)})
                        </button>`;
                    const syncBtn = banner.querySelector("#td-ux-sync-btn");
                    if (syncBtn) {
                        syncBtn.addEventListener("click", (ev) => {
                            ev.preventDefault();
                            ev.stopPropagation();
                            ThiDuaUXPatch.syncMismatchedNomineesToCampaign(syncBtn);
                        });
                    }
                    const tableWrap = tableEl.closest("div.overflow-x-auto") || tableEl.parentElement;
                    tableWrap.parentElement.insertBefore(banner, tableWrap);
                }
            }

            // D. Căn đều cột Tập thể / Cá nhân, tách thẳng hàng nhóm nhiều thành viên & gắn nhãn lệch cấp
            if (tableEl) {
                const normSpace = s => String(s || "").replace(/\s+/g, " ").trim();
                const rows = [...tableEl.querySelectorAll("tbody tr")];
                rows.forEach(tr => {
                    const cells = tr.querySelectorAll("td");
                    if (cells.length < 5) return;

                    const nameCell = cells[1];
                    const unitCell = cells[2];
                    if (nameCell && !nameCell.dataset.tdAligned) {
                        const badge = [...nameCell.querySelectorAll("span")].find(s => /^(Cá nhân|Tập thể)$/i.test(s.textContent.trim()));
                        if (badge) {
                            badge.classList.add("block", "w-fit", "mb-1");
                            nameCell.dataset.tdAligned = "1";
                        }
                    }

                    const nameTxt = normSpace((nameCell?.textContent || "").replace(/^(Cá nhân|Tập thể)/i, ""));
                    const matchedNom = campNoms.find(n => {
                        const fn = normSpace(n.full_name);
                        return fn && nameTxt.includes(fn);
                    });

                    // Hiển thị từng thành viên trên 1 dòng khớp ngang từng đơn vị trên bảng Web
                    if (matchedNom && !tr.dataset.tdMultilineFormatted && (/\r?\n/.test(matchedNom.full_name || "") || /\r?\n/.test(matchedNom.unit_name || ""))) {
                        const nameLines = String(matchedNom.full_name || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
                        const unitLines = String(matchedNom.unit_name || "").split(/\r?\n/).map(s => s.trim());
                        const badge = [...nameCell.querySelectorAll("span")].find(s => /^(Cá nhân|Tập thể)$/i.test(s.textContent.trim()));
                        const badgeHtml = badge ? badge.outerHTML : "";
                        const posHtml = matchedNom.position_title
                            ? `<div class="text-[11px] text-slate-400 mt-0.5">${this.esc(matchedNom.position_title)}</div>`
                            : "";

                        nameCell.classList.add("align-top");
                        nameCell.innerHTML = `${badgeHtml}<div class="font-bold text-slate-800 space-y-0.5 leading-snug">${nameLines.map(l => `<div>${this.esc(l)}</div>`).join("\n")}</div>${posHtml}`;
                        if (unitCell) {
                            unitCell.classList.add("align-top");
                            const padTop = badge && unitLines.length === nameLines.length ? "pt-5 " : "";
                            unitCell.innerHTML = `<div class="${padTop}space-y-0.5 leading-snug text-slate-700">${unitLines.map(u => `<div>${u ? this.esc(u) : "&nbsp;"}</div>`).join("\n")}</div>`;
                        }
                        tr.dataset.tdMultilineFormatted = "1";
                    }

                    const formCell = cells[3];
                    if (formCell) {
                        const oldTag = formCell.querySelector("[data-td-mismatch-tag]");
                        const check = matchedNom ? this.isNomineeMismatched(matchedNom, campLevel) : { mismatch: false };
                        if (check.mismatch) {
                            if (!oldTag) {
                                const tag = document.createElement("span");
                                tag.dataset.tdMismatchTag = "1";
                                tag.title = check.reason;
                                tag.className = "inline-block mt-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9.5px] font-black";
                                tag.innerHTML = `<i class="fa-solid fa-circle-exclamation mr-0.5"></i>Lệch cấp khen`;
                                formCell.appendChild(tag);
                            }
                        } else if (oldTag) {
                            oldTag.remove();
                        }
                    }
                });
                tableEl.dataset.tdUxSig = sig;
            }
            body.dataset.tdUxSig = sig;
        } finally {
            // Xóa hàng đợi mutation do chính enhanceAwardTabUI tạo ra để tránh lặp vô hạn
            if (typeof ThiDuaStage3 !== "undefined" && ThiDuaStage3._observer) {
                ThiDuaStage3._observer.takeRecords();
            }
            if (typeof ThiDuaStage2 !== "undefined" && ThiDuaStage2._observer) {
                ThiDuaStage2._observer.takeRecords();
            }
            this._isPatching = false;
        }
    },

    // =========================================================================
    // 2. ĐỒNG BỘ HÌNH THỨC KHEN <-> CẤP KHEN (BẢNG & HỘP THOẠI NHẬP HỒ SƠ)
    // =========================================================================
    async syncMismatchedNomineesToCampaign(triggerBtn = null) {
        const camp = this.getActiveCampaign();
        if (!camp) {
            this.toast("Không xác định được Đợt khen thưởng đang mở.", "warning");
            return;
        }
        const campLevel = this.getCampaignLevel(camp);
        const rule = this.getLevelRule(campLevel);
        const campNoms = (ThiDuaApp.nominees || []).filter(n => n.campaign_id === camp.id && !/không đạt|từ chối/i.test(n.status || ""));
        const mismatched = campNoms.filter(n => this.isNomineeMismatched(n, campLevel).mismatch);
        if (!mismatched.length) {
            this.toast("Tất cả hồ sơ trong đợt đã khớp Cấp khen!", "info");
            return;
        }
        if (!confirm(`Cập nhật ${mismatched.length} hồ sơ bị lệch về đúng chuẩn của đợt:\n• Hình thức khen: ${rule.defaultForm}\n• Cấp khen: ${rule.level}\n\nTiếp tục?`)) {
            return;
        }

        const btn = triggerBtn || document.getElementById("td-ux-sync-btn");
        const origHtml = btn ? btn.innerHTML : "";
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang đồng bộ...`;
        }

        try {
            let updatedTotal = 0;
            for (const nom of mismatched) {
                // Chỉ gửi đúng các cột thực tế đang có trên bảng td_award_nominees (tránh lỗi 400 thiếu cột updated_by)
                const patch = {};
                if ("award_form" in nom) patch.award_form = rule.defaultForm;
                if ("award_level" in nom) patch.award_level = rule.level;
                if ("updated_by" in nom) patch.updated_by = ThiDuaStage3.actorName();
                if ("updated_at" in nom) patch.updated_at = new Date().toISOString();

                const rows = await this._directPatch(
                    "td_award_nominees",
                    `id=eq.${encodeURIComponent(nom.id)}`,
                    patch
                );
                if (Array.isArray(rows) && rows.length > 0) {
                    updatedTotal += rows.length;
                } else {
                    // Fallback nếu bản ghi không trả về body nhưng HTTP 200/204
                    updatedTotal += 1;
                }
            }

            if (typeof DataService !== "undefined" && typeof DataService.addLog === "function") {
                DataService.addLog(ThiDuaStage3.actorName(), "Đồng bộ cấp khen theo đợt", `${camp.name}: ${updatedTotal} hồ sơ → ${rule.defaultForm}`);
            }

            this.toast(`Đã đồng bộ ${updatedTotal} hồ sơ về đúng chuẩn ${rule.defaultForm} (${rule.level})!`, "success");
            await ThiDuaStage3.reloadAllWrapper();
            this.scheduleEnhance();
        } catch (err) {
            console.error("Lỗi đồng bộ hồ sơ theo đợt:", err);
            this.toast("Lỗi đồng bộ hồ sơ: " + err.message, "error");
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    },

    _findNomineeModalFields(modalRoot) {
        if (!modalRoot) return { formEl: null, levelEl: null };
        const selects = [...modalRoot.querySelectorAll("select")];
        const inputs = [...modalRoot.querySelectorAll("input[type='text'], input:not([type])")];

        const levelEl = selects.find(s =>
            /award.?level|level/i.test(s.id || "") ||
            [...s.options].some(o => /Giám đốc Học viện|Đoàn Học viện/i.test(o.textContent))
        );
        const formEl = selects.find(s =>
            s !== levelEl && (/award.?form|form/i.test(s.id || "") || [...s.options].some(o => /Giấy khen|Bằng khen/i.test(o.textContent)))
        ) || inputs.find(inp => /award.?form|form/i.test(inp.id || "") || /Giấy khen|Bằng khen/i.test(inp.placeholder || ""));

        return { formEl, levelEl };
    },

    installFormLevelSync() {
        document.addEventListener("change", (ev) => {
            const el = ev.target;
            if (!el || (el.tagName !== "SELECT" && el.tagName !== "INPUT")) return;
            const modal = el.closest("form")?.closest("div[id*='modal']") || el.closest("form");
            if (!modal || modal.id === "td2-modal-title" || modal.id === "td-ux-higher-modal") return;

            const { formEl, levelEl } = this._findNomineeModalFields(modal);
            if (!formEl || !levelEl) return;

            if (el === formEl) {
                const inferred = this.inferLevelFromForm(formEl.value);
                if (inferred) {
                    const opt = [...levelEl.options].find(o => o.value === inferred || o.textContent.trim() === inferred);
                    if (opt) levelEl.value = opt.value;
                }
            } else if (el === levelEl) {
                const rule = this.getLevelRule(levelEl.value);
                if (formEl.tagName === "SELECT") {
                    const opt = [...formEl.options].find(o => this.getLevelRule(o.value || o.textContent).level === rule.level);
                    if (opt) formEl.value = opt.value;
                } else if (!formEl.value.trim() || this.inferLevelFromForm(formEl.value) !== rule.level) {
                    formEl.value = rule.defaultForm;
                }
            }
        }, true);
    },

    // =========================================================================
    // 3. HIỂN THỊ NGÀY KIỂU VIỆT NAM (dd/mm/yyyy) CẠNH INPUT DATE
    // =========================================================================
    _attachVNDateBadge(inputId) {
        const inp = document.getElementById(inputId);
        if (!inp) return;
        const badgeId = `${inputId}-vn-badge`;
        let badge = document.getElementById(badgeId);
        if (!badge) {
            const label = inp.parentElement?.querySelector("label");
            if (label) {
                badge = document.createElement("span");
                badge.id = badgeId;
                badge.className = "ml-1.5 px-1.5 py-0.5 rounded bg-blue-50 text-[#005BAA] font-mono text-[10px] font-extrabold normal-case";
                label.appendChild(badge);
            }
            inp.addEventListener("input", () => this._updateVNDateBadge(inputId));
            inp.addEventListener("change", () => this._updateVNDateBadge(inputId));
        }
        this._updateVNDateBadge(inputId);
    },

    _updateVNDateBadge(inputId) {
        const inp = document.getElementById(inputId);
        const badge = document.getElementById(`${inputId}-vn-badge`);
        if (inp && badge) {
            badge.textContent = this.formatDateVN(inp.value) || "chưa chọn";
        }
    },

    enhanceIssueModalDateVN() {
        const modal = document.getElementById("td-modal-issue");
        if (modal && !modal.classList.contains("hidden")) {
            this._attachVNDateBadge("td-mi-date");
        }
    },

    // =========================================================================
    // 4. LUỒNG A: RA QĐ CẤP ĐOÀN HỌC VIỆN (-QĐ/ĐTN) — KIỂM TRA LỆCH CẤP
    // =========================================================================
    handleClickIssueDoan() {
        const camp = this.getActiveCampaign();
        if (!camp) return;
        const campLevel = this.getCampaignLevel(camp);
        const valid = (ThiDuaApp.nominees || []).filter(n => n.campaign_id === camp.id && !/không đạt|từ chối/i.test(n.status || ""));
        if (!valid.length) {
            this.toast("Đợt này chưa có hồ sơ hợp lệ để ban hành Quyết định!", "warning");
            return;
        }
        const mismatched = valid.filter(n => this.isNomineeMismatched(n, campLevel).mismatch);
        if (mismatched.length > 0) {
            const names = mismatched.map(n => `• ${n.full_name} (${n.award_form} / ${n.award_level})`).join("\n");
            if (!confirm(`Cảnh báo: Có ${mismatched.length} hồ sơ ghi hình thức/cấp khen khác thẩm quyền Đoàn Học viện:\n${names}\n\nĐồng chí nên bấm "Đồng bộ hồ sơ theo đợt" trước khi ban hành QĐ.\nVẫn muốn mở hộp thoại chốt số -QĐ/ĐTN ngay?`)) {
                return;
            }
        }
        if (typeof ThiDuaApp.openIssueModal === "function") {
            ThiDuaApp.openIssueModal();
        } else {
            const modal = document.getElementById("td-modal-issue");
            if (modal) modal.classList.remove("hidden");
            if (typeof ThiDuaApp.refreshDecisionPreview === "function") ThiDuaApp.refreshDecisionPreview();
        }
        setTimeout(() => this._attachVNDateBadge("td-mi-date"), 50);
    },

    // =========================================================================
    // 5. LUỒNG B: CẤP TRÊN (CẬP NHẬT SỐ QĐ CẤP TRÊN + XUẤT TỜ TRÌNH -TTr/ĐTN)
    // =========================================================================
    ensureModals() {
        if (document.getElementById("td-ux-modals-root")) return;
        const div = document.createElement("div");
        div.id = "td-ux-modals-root";
        div.innerHTML = `
        <!-- Modal A: Cập nhật số QĐ cấp trên (không ghi vào chuỗi -QĐ/ĐTN của Đoàn) -->
        <div id="td-ux-higher-modal" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-indigo-600 to-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-file-signature mr-1.5"></i>Cập nhật số Quyết định Khen thưởng cấp trên</h3>
                    <button type="button" onclick="ThiDuaUXPatch.closeModal('td-ux-higher-modal')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="ThiDuaUXPatch.saveHigherDecision(event)" class="p-5 space-y-3.5 text-xs">
                    <div id="td-ux-hd-summary" class="p-3 rounded-xl bg-slate-50 border border-slate-200"></div>
                    <div class="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[#005BAA] text-[11px]">
                        <i class="fa-solid fa-circle-info mr-1"></i>Đợt này thuộc thẩm quyền khen thưởng của cấp trên. Số Quyết định lưu tại đây chỉ phục vụ theo dõi & tổng hợp báo cáo, <strong>không ghi đè</strong> vào chuỗi số <code>-QĐ/ĐTN</code> trong Sổ chung của Đoàn.
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Ngày ký QĐ *</label>
                            <input id="td-ux-hd-date" type="date" required class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Người ký / Cấp ban hành *</label>
                            <input id="td-ux-hd-signer" required class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                        </div>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Số Quyết định do cấp trên ban hành *</label>
                        <input id="td-ux-hd-symbol" required class="w-full border-2 border-indigo-300 rounded-xl px-3 py-2 text-sm font-mono font-black text-indigo-700 outline-none focus:border-indigo-500">
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThiDuaUXPatch.closeModal('td-ux-higher-modal')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button id="td-ux-hd-submit" type="submit" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold shadow">Lưu số QĐ cấp trên</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal B: Xuất Tờ trình đề nghị khen thưởng (-TTr/ĐTN) gửi cấp trên -->
        <div id="td-ux-proposal-modal" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#005BAA] to-teal-600 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 class="font-extrabold text-sm"><i class="fa-solid fa-file-word mr-1.5"></i>Xuất Tờ trình đề nghị khen thưởng (-TTr/ĐTN)</h3>
                    <button type="button" onclick="ThiDuaUXPatch.closeModal('td-ux-proposal-modal')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="ThiDuaUXPatch.exportProposalWord(event)" class="p-5 space-y-3.5 text-xs">
                    <div id="td-ux-pr-summary" class="p-3 rounded-xl bg-slate-50 border border-slate-200"></div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Số Tờ trình (nếu đã lấy số)</label>
                            <input id="td-ux-pr-symbol" placeholder="VD: 18-TTr/ĐTN (để trống nếu dự thảo)" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono font-bold text-[#005BAA]">
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Ngày lập Tờ trình *</label>
                            <input id="td-ux-pr-date" type="date" required class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Kính gửi *</label>
                        <input id="td-ux-pr-recipient" required class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Người ký Tờ trình</label>
                        <input id="td-ux-pr-signer" value="Bí thư Đoàn Học viện" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                    </div>
                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThiDuaUXPatch.closeModal('td-ux-proposal-modal')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Đóng</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white font-extrabold shadow"><i class="fa-solid fa-download mr-1"></i>Tải Tờ trình + Danh sách (.doc)</button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(div);
    },

    closeModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add("hidden");
    },

    openHigherDecisionModal() {
        this.ensureModals();
        const camp = this.getActiveCampaign();
        if (!camp) return;
        const campLevel = this.getCampaignLevel(camp);
        const rule = this.getLevelRule(campLevel);
        const valid = (ThiDuaApp.nominees || []).filter(n => n.campaign_id === camp.id && !/không đạt|từ chối/i.test(n.status || ""));
        if (!valid.length) {
            this.toast("Đợt này chưa có hồ sơ hợp lệ để cập nhật số Quyết định!", "warning");
            return;
        }
        const tt = valid.filter(n => n.target_type === "tap-the").length;
        const cn = valid.length - tt;
        const mismatched = valid.filter(n => this.isNomineeMismatched(n, campLevel).mismatch);

        document.getElementById("td-ux-hd-summary").innerHTML = `
            <div class="font-extrabold text-slate-800">${this.esc(camp.name)}</div>
            <div class="text-slate-600 mt-0.5">Cấp khen: <strong>${this.esc(campLevel)}</strong> • Áp dụng cho <strong>${valid.length}</strong> hồ sơ (${tt} tập thể, ${cn} cá nhân).</div>
            ${mismatched.length ? `<div class="mt-1.5 text-rose-700 font-bold"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Lưu ý: Có ${mismatched.length} hồ sơ đang ghi lệch cấp khen — nên đồng bộ trước khi chốt!</div>` : ""}`;

        document.getElementById("td-ux-hd-date").value = camp.decision_date || this.todayISO();
        document.getElementById("td-ux-hd-signer").value = camp.signer || rule.signer;
        const symInp = document.getElementById("td-ux-hd-symbol");
        symInp.value = camp.decision_no || "";
        symInp.placeholder = rule.symbolPlaceholder;

        document.getElementById("td-ux-higher-modal").classList.remove("hidden");
        this._attachVNDateBadge("td-ux-hd-date");
    },

    async saveHigherDecision(e) {
        e.preventDefault();
        const camp = this.getActiveCampaign();
        if (!camp) return;
        const valid = (ThiDuaApp.nominees || []).filter(n => n.campaign_id === camp.id && !/không đạt|từ chối/i.test(n.status || ""));
        const symbol = document.getElementById("td-ux-hd-symbol").value.trim();
        const dateVal = document.getElementById("td-ux-hd-date").value || this.todayISO();
        const signer = document.getElementById("td-ux-hd-signer").value.trim();

        if (!symbol) {
            this.toast("Vui lòng nhập số Quyết định do cấp trên ban hành!", "warning");
            return;
        }

        const btn = document.getElementById("td-ux-hd-submit");
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang lưu...`;

        try {
            // Chỉ PATCH đúng các cột đang tồn tại trong bảng td_award_campaigns
            const campPatch = {};
            if ("decision_no" in camp) campPatch.decision_no = symbol;
            if ("decision_date" in camp) campPatch.decision_date = dateVal;
            if ("signer" in camp) campPatch.signer = signer;
            if ("status" in camp) campPatch.status = "Đã ban hành QĐ";
            if ("updated_by" in camp) campPatch.updated_by = ThiDuaStage3.actorName();
            if ("updated_at" in camp) campPatch.updated_at = new Date().toISOString();

            await this._directPatch("td_award_campaigns", `id=eq.${encodeURIComponent(camp.id)}`, campPatch);

            if (valid.length) {
                const sample = valid[0];
                const nomPatch = {};
                if ("decision_no" in sample) nomPatch.decision_no = symbol;
                if ("decision_date" in sample) nomPatch.decision_date = dateVal;
                if ("status" in sample) nomPatch.status = "Đã ban hành QĐ";
                if ("updated_by" in sample) nomPatch.updated_by = ThiDuaStage3.actorName();
                if ("updated_at" in sample) nomPatch.updated_at = new Date().toISOString();

                for (const nom of valid) {
                    await this._directPatch("td_award_nominees", `id=eq.${encodeURIComponent(nom.id)}`, nomPatch);
                }
            }

            if (typeof DataService !== "undefined" && typeof DataService.addLog === "function") {
                DataService.addLog(ThiDuaStage3.actorName(), `Cập nhật số QĐ cấp trên (${symbol})`, `${camp.name} (${valid.length} hồ sơ)`);
            }

            this.closeModal("td-ux-higher-modal");
            this.toast(`Đã lưu số QĐ cấp trên "${symbol}" cho ${valid.length} hồ sơ!`, "success");
            await ThiDuaStage3.reloadAllWrapper();
        } catch (err) {
            this.toast("Lỗi lưu số QĐ cấp trên: " + err.message, "error");
        } finally {
            btn.disabled = false;
            btn.textContent = "Lưu số QĐ cấp trên";
        }
    },

    openProposalWordModal() {
        this.ensureModals();
        const camp = this.getActiveCampaign();
        if (!camp) return;
        const campLevel = this.getCampaignLevel(camp);
        const rule = this.getLevelRule(campLevel);
        const valid = (ThiDuaApp.nominees || []).filter(n => n.campaign_id === camp.id && !/không đạt|từ chối/i.test(n.status || ""));
        if (!valid.length) {
            this.toast("Đợt này chưa có hồ sơ hợp lệ để lập Tờ trình!", "warning");
            return;
        }
        const tt = valid.filter(n => n.target_type === "tap-the").length;
        const cn = valid.length - tt;

        document.getElementById("td-ux-pr-summary").innerHTML = `
            <div class="font-extrabold text-slate-800">${this.esc(camp.name)}</div>
            <div class="text-slate-600 mt-0.5">Đề nghị khen thưởng <strong>${valid.length}</strong> hồ sơ (${tt} tập thể, ${cn} cá nhân) trình <strong>${this.esc(campLevel)}</strong>.</div>`;

        document.getElementById("td-ux-pr-symbol").value = "";
        document.getElementById("td-ux-pr-date").value = this.todayISO();
        document.getElementById("td-ux-pr-recipient").value = rule.recipient;
        document.getElementById("td-ux-pr-signer").value = "Bí thư Đoàn Học viện";

        document.getElementById("td-ux-proposal-modal").classList.remove("hidden");
        this._attachVNDateBadge("td-ux-pr-date");
    },

    exportProposalWord(e) {
        e.preventDefault();
        const camp = this.getActiveCampaign();
        if (!camp) return;
        const campLevel = this.getCampaignLevel(camp);
        const valid = (ThiDuaApp.nominees || []).filter(n => n.campaign_id === camp.id && !/không đạt|từ chối/i.test(n.status || ""));
        const sym = document.getElementById("td-ux-pr-symbol").value.trim() || "...-TTr/ĐTN";
        const dateVal = document.getElementById("td-ux-pr-date").value || this.todayISO();
        const [y, m, d] = dateVal.split("-");
        const recipient = document.getElementById("td-ux-pr-recipient").value.trim() || campLevel;
        const signer = document.getElementById("td-ux-pr-signer").value.trim() || "Bí thư Đoàn Học viện";

        const collectives = valid.filter(n => n.target_type === "tap-the");
        const individuals = valid.filter(n => n.target_type !== "tap-the");
        
        const makeRowHtml = (r, i) => {
            const rawNames = String(r.full_name || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
            const rawUnitsAll = String(r.unit_name || "").split(/\r?\n/).map(s => s.trim());
            const rawUnitsNonEmpty = rawUnitsAll.filter(Boolean);

            if (rawNames.length >= 2) {
                const n = rawNames.length;
                const sharedSingleUnit = rawUnitsNonEmpty.length <= 1;
                const posHtml = r.position_title ? `<br><i>${this.esc(r.position_title)}</i>` : "";

                return rawNames.map((nameLine, k) => {
                    const isFirst = k === 0;
                    const isLast = k === n - 1;
                    const isGroupHeader = isFirst && rawUnitsAll.length === n && rawUnitsAll[0] === "" && rawUnitsNonEmpty.length > 0;
                    const nameCell = isGroupHeader
                        ? `<b>${this.esc(nameLine)}</b>`
                        : `${this.esc(nameLine)}${isLast ? posHtml : ""}`;
                    const unitLine = rawUnitsAll.length === n ? (rawUnitsAll[k] || "") : (rawUnitsNonEmpty[k] || "");

                    // Ẩn nét kẻ ngang giữa các thành viên để trông như 1 ô liền mạch nhưng vẫn thẳng dòng tuyệt đối
                    const padTop = isFirst ? "4pt" : "1.5pt";
                    const padBot = isLast ? "4pt" : "1.5pt";
                    const topBorder = isFirst ? "border-top:1px solid #000;" : "border-top:none;mso-border-top-alt:none;";
                    const botBorder = isLast ? "border-bottom:1px solid #000;" : "border-bottom:none;mso-border-bottom-alt:none;";
                    const innerCellStyle = `${topBorder}${botBorder}padding:${padTop} 4pt ${padBot} 4pt;vertical-align:top;`;

                    const sttTd = isFirst ? `<td rowspan="${n}" style="text-align:center;vertical-align:middle;">${i + 1}</td>` : "";
                    const unitTd = sharedSingleUnit
                        ? (isFirst ? `<td rowspan="${n}" style="vertical-align:middle;">${this.esc(rawUnitsNonEmpty[0] || "—")}</td>` : "")
                        : `<td style="${innerCellStyle}">${this.esc(unitLine)}</td>`;
                    const formTd = isFirst ? `<td rowspan="${n}" style="vertical-align:middle;">${this.esc(r.award_form || "")}</td>` : "";
                    const achTd = isFirst ? `<td rowspan="${n}" style="vertical-align:middle;">${this.esc(r.achievement || "Hoàn thành xuất sắc nhiệm vụ")}</td>` : "";

                    return `<tr>${sttTd}<td style="${innerCellStyle}">${nameCell}</td>${unitTd}${formTd}${achTd}</tr>`;
                }).join("");
            }

            return `
                <tr>
                    <td style="text-align:center;vertical-align:middle;">${i + 1}</td>
                    <td><b>${this.esc(r.full_name)}</b>${r.position_title ? `<br><i>${this.esc(r.position_title)}</i>` : ""}</td>
                    <td style="vertical-align:middle;">${this.esc(r.unit_name || "—")}</td>
                    <td style="vertical-align:middle;">${this.esc(r.award_form || "")}</td>
                    <td style="vertical-align:middle;">${this.esc(r.achievement || "Hoàn thành xuất sắc nhiệm vụ")}</td>
                </tr>`;
        };

        const makeTable = (title, rows) => !rows.length ? "" : `
            <p style="font-weight:bold;margin:8pt 0 4pt 0;">${title} (${rows.length}):</p>
            <table>
                <thead><tr><th style="width:7%;">STT</th><th style="width:26%;">Họ tên / Tên tập thể</th><th style="width:18%;">Đơn vị</th><th style="width:22%;">Hình thức đề nghị</th><th>Thành tích tóm tắt</th></tr></thead>
                <tbody>${rows.map((r, i) => makeRowHtml(r, i)).join("")}</tbody>
            </table>`;


        const html = `
            <table class="no-border" style="margin-bottom:10pt;">
                <tr>
                    <td style="width:45%;text-align:center;vertical-align:top;">
                        ĐOÀN TNCS HỒ CHÍ MINH<br>
                        <b>BCH ĐOÀN HỌC VIỆN ANND</b><br>
                        ***<br>
                        Số: ${this.esc(sym)}
                    </td>
                    <td style="width:55%;text-align:center;vertical-align:top;">
                        <b>ĐOÀN TNCS HỒ CHÍ MINH</b><br>
                        <br>
                        <i>Hà Nội, ngày ${parseInt(d, 10)} tháng ${parseInt(m, 10)} năm ${y}</i>
                    </td>
                </tr>
            </table>
            <div style="text-align:center;margin:12pt 0;">
                <div style="font-size:15pt;font-weight:bold;">TỜ TRÌNH</div>
                <div style="font-size:13pt;font-weight:bold;">Về việc đề nghị khen thưởng ${this.esc(camp.name)}</div>
            </div>
            <p style="text-align:center;margin:8pt 0;"><b>Kính gửi:</b> ${this.esc(recipient)}.</p>
            <p class="indent">Căn cứ Quy chế công tác thi đua, khen thưởng của Học viện An ninh nhân dân và Chương trình công tác Đoàn, phong trào thanh niên;</p>
            <p class="indent">Trên cơ sở kết quả tổng hợp, thẩm định hồ sơ và đề nghị của các cơ sở Đoàn trực thuộc, Ban Chấp hành Đoàn Học viện An ninh nhân dân kính trình ${this.esc(recipient)} xem xét, quyết định khen thưởng cho <b>${valid.length}</b> tập thể, cá nhân (${collectives.length} tập thể và ${individuals.length} cá nhân) có thành tích xuất sắc trong ${this.esc(camp.name)} <i>(có Danh sách trích ngang kèm theo)</i>.</p>
            <p class="indent">Ban Chấp hành Đoàn Học viện kính trình ${this.esc(recipient)} xem xét, quyết định./.</p>
            <table class="no-border" style="margin-top:16pt;">
                <tr>
                    <td style="width:50%;vertical-align:top;font-size:12pt;"><b><i>Nơi nhận:</i></b><br>- Như kính gửi;<br>- Lưu: VP Đoàn, TĐKT.</td>
                    <td style="width:50%;text-align:center;vertical-align:top;"><b>TM. BAN CHẤP HÀNH</b><br><b>${this.esc(signer.toUpperCase())}</b><br><br><br><i>(Ký, ghi rõ họ tên)</i></td>
                </tr>
            </table>
            <br clear="all" style="page-break-before:always" />
            <div style="text-align:center;font-weight:bold;font-size:14pt;margin-bottom:8pt;">
                DANH SÁCH TRÍCH NGANG ĐỀ NGHỊ KHEN THƯỞNG<br>
                <span style="font-size:12pt;font-weight:normal;"><i>(Kèm theo Tờ trình số ${this.esc(sym)} ngày ${parseInt(d, 10)}/${parseInt(m, 10)}/${y} của BCH Đoàn Học viện ANND)</i></span>
            </div>
            ${makeTable("I. TẬP THỂ", collectives)}
            ${makeTable(collectives.length ? "II. CÁ NHÂN" : "I. CÁ NHÂN", individuals)}`;

        const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="utf-8"><style>
            @page { size: A4; margin: 2cm 2cm 2cm 3cm; }
            body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.4; color: #000; }
            p { margin: 4pt 0; text-align: justify; }
            .indent { text-indent: 24pt; }
            table { border-collapse: collapse; width: 100%; font-size: 12pt; }
            th, td { border: 1px solid #000; padding: 4pt; }
            .no-border td { border: none; }
        </style></head><body>${html}</body></html>`;

        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["\uFEFF" + doc], { type: "application/msword;charset=utf-8" }));
        a.download = `ToTrinh_KhenThuong_${campLevel.replace(/[^\w]+/g, "_")}.doc`;
        a.click();

        this.closeModal("td-ux-proposal-modal");
        this.toast("Đã xuất Tờ trình đề nghị khen thưởng + Phụ lục Danh sách (.doc)!", "success");
    },

    // =========================================================================
    // 6. CÀI ĐẶT HOOK AN TOÀN
    // =========================================================================
    install() {
        if (this._installed || typeof ThiDuaApp === "undefined") return;
        this._installed = true;

        this.installFormLevelSync();

        // Chặn nhầm lẫn nếu hàm confirmIssueDecision bị gọi trên đợt cấp trên
        if (typeof ThiDuaApp.confirmIssueDecision === "function") {
            const origConfirm = ThiDuaApp.confirmIssueDecision;
            ThiDuaApp.confirmIssueDecision = async function (e) {
                const camp = ThiDuaUXPatch.getActiveCampaign();
                if (camp && !ThiDuaUXPatch.isDoanCampaign(camp)) {
                    if (e && typeof e.preventDefault === "function") e.preventDefault();
                    ThiDuaApp.closeModal("td-modal-issue");
                    ThiDuaUXPatch.toast("Đợt này thuộc thẩm quyền cấp trên — chuyển sang hộp thoại Cập nhật số QĐ cấp trên!", "info");
                    ThiDuaUXPatch.openHigherDecisionModal();
                    return;
                }
                return await origConfirm.apply(this, arguments);
            };
        }

        // Tự động điền sẵn Hình thức & Cấp khen đúng theo Đợt khi mở modal thêm mới hồ sơ
        if (typeof ThiDuaApp.openNomineeModal === "function") {
            const origOpenNom = ThiDuaApp.openNomineeModal;
            ThiDuaApp.openNomineeModal = function (id) {
                const res = origOpenNom.apply(this, arguments);
                if (!id) {
                    const camp = ThiDuaUXPatch.getActiveCampaign();
                    if (camp) {
                        const rule = ThiDuaUXPatch.getLevelRule(ThiDuaUXPatch.getCampaignLevel(camp));
                        setTimeout(() => {
                            const visibleModal = [...document.querySelectorAll("div[id*='modal']")].find(m => !m.classList.contains("hidden") && m.querySelector("form"));
                            const { formEl, levelEl } = ThiDuaUXPatch._findNomineeModalFields(visibleModal);
                            if (levelEl) {
                                const opt = [...levelEl.options].find(o => o.value === rule.level || o.textContent.trim() === rule.level);
                                if (opt) levelEl.value = opt.value;
                            }
                            if (formEl) {
                                if (formEl.tagName === "SELECT") {
                                    const opt = [...formEl.options].find(o => ThiDuaUXPatch.getLevelRule(o.value || o.textContent).level === rule.level);
                                    if (opt) formEl.value = opt.value;
                                } else {
                                    formEl.value = rule.defaultForm;
                                }
                            }
                        }, 30);
                    }
                }
                return res;
            };
        }

        // Gắn kích hoạt tự động sau mỗi lần render
        ["renderAll", "renderActiveContent", "renderBody", "renderContent", "reloadAll", "switchTab", "switchSubTab", "setTab"].forEach(fn => {
            if (typeof ThiDuaApp[fn] !== "function") return;
            const orig = ThiDuaApp[fn];
            ThiDuaApp[fn] = function () {
                const out = orig.apply(this, arguments);
                if (out && typeof out.then === "function") {
                    return out.then(v => { ThiDuaUXPatch.scheduleEnhance(); return v; });
                }
                ThiDuaUXPatch.scheduleEnhance();
                return out;
            };
        });

        this.scheduleEnhance();
    }
};

document.addEventListener("DOMContentLoaded", () => ThiDuaUXPatch.install());
if (document.readyState !== "loading") ThiDuaUXPatch.install();
