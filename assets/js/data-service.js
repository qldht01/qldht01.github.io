/* ==========================================================================
   LỚP QUẢN LÝ DỮ LIỆU TẬP TRUNG
   ========================================================================== */

const STORAGE_KEYS = {
    TASKS: "t01_doan_tasks_v1",
    SCHEDULES: "t01_doan_schedules_v1",
    USERS: "t01_doan_users_v1",
    LOGS: "t01_doan_logs_v1",
    NOTIFS: "t01_doan_notifs_v1",
    NOTICE: "t01_doan_notice_v1",
    VISITS: "t01_doan_visits_v1",
    SESSION: "t01_doan_session_v1"
};

const MODULE_PERMISSIONS = [
    { key: "update_progress", label: "Cập nhật % tiến độ & ghi chú" },
    { key: "submit_report", label: "Gửi báo cáo đề nghị duyệt hoàn thành" },
    { key: "create_task", label: "Thêm đầu việc nội bộ Bộ phận" },
    { key: "manage_schedule", label: "Thêm / xóa Lịch tuần của Bộ phận" }
];

const ALL_MODULE_PERMISSION_KEYS = ["view", ...MODULE_PERMISSIONS.map(p => p.key)];
const DEFAULT_SUPPORT_PERMISSION_KEYS = ["view", "update_progress"];

const SUBCOMMITTEES = [
    {
        id: "tham-muu",
        name: "Tham mưu, tổng hợp",
        shortName: "Tham mưu - Tổng hợp",
        file: "tham-muu.html",
        icon: "fa-file-signature",
        color: "#005BAA",
        bgSoft: "#E8F2FC",
        lead: "",
        desc: "Tổng hợp báo cáo, tham mưu kế hoạch công tác Đoàn và quản lý văn bản đi/đến.",
        futureModules: [
            { title: "Sổ quản lý Văn bản đi - đến", desc: "Theo dõi số hiệu, trích yếu, hạn xử lý công văn, kế hoạch", icon: "fa-folder-open" },
            { title: "Tổng hợp Báo cáo định kỳ", desc: "Mẫu báo cáo tuần, tháng, quý, sơ kết - tổng kết học kỳ", icon: "fa-chart-line" },
            { title: "Kho Biểu mẫu & Nghị quyết", desc: "Lưu trữ mẫu kế hoạch, tờ trình, quyết định chuẩn của Đoàn Học viện", icon: "fa-book-bookmark" }
        ]
    },
    {
        id: "thi-dua",
        name: "Thi đua, khen thưởng",
        shortName: "Thi đua - Khen thưởng",
        file: "thi-dua.html",
        icon: "fa-award",
        color: "#D97706",
        bgSoft: "#FEF3C7",
        lead: "",
        desc: "Theo dõi phong trào thi đua, chấm điểm Liên chi đoàn và thẩm định hồ sơ khen thưởng.",
        futureModules: [
            { title: "Bảng chấm điểm Thi đua Liên chi đoàn", desc: "Cập nhật tiêu chí, cộng/trừ điểm thi đua theo tháng và năm học", icon: "fa-ranking-star" },
            { title: "Hồ sơ Đề nghị Khen thưởng", desc: "Quản lý danh sách tập thể, cá nhân đề nghị Giấy khen, Bằng khen các cấp", icon: "fa-medal" },
            { title: "Theo dõi Danh hiệu Sinh viên 5 tốt", desc: "Tổng hợp minh chứng, xét duyệt tiêu chuẩn rèn luyện đoàn viên", icon: "fa-star" }
        ]
    },
    {
        id: "to-chuc",
        name: "Tổ chức cán bộ",
        shortName: "Tổ chức cán bộ",
        file: "to-chuc.html",
        icon: "fa-users-gear",
        color: "#0F766E",
        bgSoft: "#CCFBF1",
        lead: "",
        desc: "Quản lý hồ sơ đoàn viên, quy hoạch kiện toàn cán bộ Đoàn và công tác phát triển Đảng.",
        futureModules: [
            { title: "Cơ sở dữ liệu Đoàn viên & Chi đoàn", desc: "Tra cứu quân số, chuyển sinh hoạt Đoàn, sổ đoàn viên điện tử", icon: "fa-address-book" },
            { title: "Quy hoạch & Kiện toàn Cán bộ Đoàn", desc: "Theo dõi nhiệm kỳ Ban Chấp hành các Liên chi đoàn, Chi đoàn", icon: "fa-sitemap" },
            { title: "Bồi dưỡng Đoàn viên ưu tú", desc: "Quản lý danh sách giới thiệu kết nạp Đảng và đánh giá xếp loại", icon: "fa-user-shield" }
        ]
    },
    {
        id: "hau-can",
        name: "Hậu cần",
        shortName: "Hậu cần - Tài chính",
        file: "hau-can.html",
        icon: "fa-boxes-stacked",
        color: "#7C3AED",
        bgSoft: "#EDE9FE",
        lead: "",
        desc: "Chuẩn bị cơ sở vật chất, hội trường, khánh tiết, quà tặng và dự trù kinh phí hoạt động.",
        futureModules: [
            { title: "Quản lý Kho Vật tư & Khánh tiết", desc: "Kiểm kê cờ Đoàn, băng rôn, áo xanh, giấy khen, khung bằng khen", icon: "fa-warehouse" },
            { title: "Dự trù & Quyết toán Kinh phí", desc: "Lập dự trù từng sự kiện, theo dõi tiến độ thanh quyết toán", icon: "fa-file-invoice-dollar" },
            { title: "Điều phối Hội trường & Phương tiện", desc: "Đăng ký sử dụng hội trường, xe công tác, hậu cần tiếp đón đại biểu", icon: "fa-building-columns" }
        ]
    },
    {
        id: "cuoc-thi",
        name: "Cuộc thi",
        shortName: "Cuộc thi & Phong trào",
        file: "cuoc-thi.html",
        icon: "fa-trophy",
        color: "#C8102E",
        bgSoft: "#FFE4E6",
        lead: "",
        desc: "Tổ chức các cuộc thi học thuật, nghiên cứu khoa học, văn hóa văn nghệ, thể dục thể thao.",
        futureModules: [
            { title: "Quản lý Danh mục Cuộc thi", desc: "Theo dõi thể lệ, mốc thời gian các vòng sơ khảo, bán kết, chung kết", icon: "fa-flag-checkered" },
            { title: "Danh sách Đội thi & Thí sinh", desc: "Tổng hợp đăng ký từ các đơn vị, chia bảng đấu và điểm số", icon: "fa-people-group" },
            { title: "Điều phối Ban Giám khảo & Cơ cấu giải", desc: "Phân công chấm thi, tổng hợp kết quả và chuẩn bị lễ trao giải", icon: "fa-gavel" }
        ]
    },
    {
        id: "ky-thuat",
        name: "Kỹ thuật",
        shortName: "Kỹ thuật & Truyền thông",
        file: "ky-thuat.html",
        icon: "fa-microchip",
        color: "#0284C7",
        bgSoft: "#E0F2FE",
        lead: "",
        desc: "Vận hành âm thanh, ánh sáng, màn hình LED, livestream, thiết kế ấn phẩm và hạ tầng số.",
        futureModules: [
            { title: "Quản lý Thiết bị Studio & Âm thanh", desc: "Theo dõi tình trạng máy ảnh, micro, thiết bị livestream, lịch mượn/trả", icon: "fa-video" },
            { title: "Điều phối Ấn phẩm & Kỹ thuật sự kiện", desc: "Tiếp nhận yêu cầu thiết kế backdrop, slide, chạy trình chiếu hội trường", icon: "fa-palette" },
            { title: "Lịch trực Kỹ thuật & Hạ tầng số", desc: "Phân công trực sự kiện, quản trị cổng đăng ký trực tuyến và Fanpage", icon: "fa-server" }
        ]
    }
];

function getTodayOffset(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function getCurrentMonday() {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.setDate(diff));
    monday.setHours(0, 0, 0, 0);
    return monday;
}

function formatISO(dateObj) {
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
    const dd = String(dateObj.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function getWeekDateISO(dayIndex) {
    const m = getCurrentMonday();
    m.setDate(m.getDate() + dayIndex);
    return formatISO(m);
}

const DataService = {
    _sbUrl: "https://qerczcmormphhaaigcpi.supabase.co",
    _sbKey: "sb_publishable_Db-agTStsmIpGGWc-9rIjg_1TBo_Mtr",
    _cache: {
        users: [],
        tasks: [],
        schedules: [],
        logs: [],
        notifs: [],
        notice: "",
        visits: { today: 0, month: 0, total: 0, lastDate: formatISO(new Date()) }
    },

    init() { /* Giữ hàm rỗng để tương thích code cũ */ },

    _headers(extra = {}) {
        const h = { "apikey": this._sbKey, ...extra };
        if (this._sbKey.startsWith("eyJ")) {
            h["Authorization"] = `Bearer ${this._sbKey}`;
        }
        return h;
    },

    async syncFromServer() {
        const res = await fetch(`${this._sbUrl}/rest/v1/kv_store?select=*`, {
            headers: this._headers(),
            cache: "no-store"
        });
        if (!res.ok) {
            const detail = await res.text();
            console.error(`Chi tiết lỗi Supabase (${res.status}):`, detail);
            throw new Error(`Lỗi Supabase (${res.status}): ${detail}`);
        }
        const rows = await res.json();
        rows.forEach(r => {
            if (r.key in this._cache) this._cache[r.key] = r.value;
        });
        return this._cache;
    },

    _push(key, value) {
        this._cache[key] = value;
        fetch(`${this._sbUrl}/rest/v1/kv_store?on_conflict=key`, {
            method: "POST",
            headers: this._headers({
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates"
            }),
            body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }),
            keepalive: true
        }).then(async res => {
            if (!res.ok) {
                const detail = await res.text();
                console.error(`Lỗi lưu "${key}" lên Supabase (${res.status}):`, detail);
            }
        }).catch(err => console.error("Lỗi mạng khi lưu Supabase:", err));
    },

    getSubcommittees() { return SUBCOMMITTEES; },
    getSubcommitteeById(id) { return SUBCOMMITTEES.find(c => c.id === id) || null; },
    getModulePermissionsDef() { return MODULE_PERMISSIONS; },

    // =========================================================================
    // PHÂN CÔNG ĐA BỘ PHẬN & TRA CỨU PHỤ TRÁCH CHÍNH / HỖ TRỢ
    // =========================================================================
    formatOfficerName(user) {
        if (!user || !user.fullName) return "";
        const name = user.fullName.trim();
        return /^đ\/c\b/i.test(name) ? name : `Đ/c ${name}`;
    },

    getUserAssignments(user) {
        if (!user || user.role !== "module") return [];
        const validIds = new Set(SUBCOMMITTEES.map(c => c.id));

        if (Array.isArray(user.assignments)) {
            const seen = new Set();
            return user.assignments
                .filter(a => a && validIds.has(a.committeeId) && !seen.has(a.committeeId) && (seen.add(a.committeeId), true))
                .map(a => {
                    const level = a.level === "support" ? "support" : "lead";
                    const perms = level === "lead"
                        ? [...ALL_MODULE_PERMISSION_KEYS]
                        : Array.from(new Set(["view", ...(Array.isArray(a.permissions) ? a.permissions : DEFAULT_SUPPORT_PERMISSION_KEYS)]));
                    return { committeeId: a.committeeId, level, permissions: perms };
                });
        }

        // Tương thích ngược với tài khoản cũ chỉ lưu 1 committeeId
        if (user.committeeId && validIds.has(user.committeeId)) {
            return [{
                committeeId: user.committeeId,
                level: "lead",
                permissions: [...ALL_MODULE_PERMISSION_KEYS]
            }];
        }
        return [];
    },

    getUserAssignmentForCommittee(user, committeeId) {
        return this.getUserAssignments(user).find(a => a.committeeId === committeeId) || null;
    },

    isUserInCommittee(user, committeeId) {
        return !!this.getUserAssignmentForCommittee(user, committeeId);
    },

    hasCommitteePermission(user, committeeId, permKey) {
        if (!user) return false;
        if (["admin", "bithu", "phobithu"].includes(user.role)) return true;
        const assign = this.getUserAssignmentForCommittee(user, committeeId);
        if (!assign) return false;
        if (assign.level === "lead") return true;
        return assign.permissions.includes(permKey);
    },

    getCommitteeLead(committeeId, excludeUserId = null, includeLocked = false) {
        return this.getUsers().find(u => {
            if (u.id === excludeUserId) return false;
            if (!includeLocked && u.status !== "active") return false;
            const assign = this.getUserAssignmentForCommittee(u, committeeId);
            return assign && assign.level === "lead";
        }) || null;
    },

    getCommitteeSupporters(committeeId, excludeUserId = null, includeLocked = false) {
        return this.getUsers().filter(u => {
            if (u.id === excludeUserId) return false;
            if (!includeLocked && u.status !== "active") return false;
            const assign = this.getUserAssignmentForCommittee(u, committeeId);
            return assign && assign.level === "support";
        });
    },

    getCommitteeLeadName(committeeId) {
        const lead = this.getCommitteeLead(committeeId);
        return lead ? this.formatOfficerName(lead) : "";
    },

    recordVisit() {
        const v = { ...this._cache.visits };
        const todayStr = formatISO(new Date());
        if (v.lastDate !== todayStr) { v.today = 1; v.lastDate = todayStr; }
        else { v.today += 1; }
        v.month += 1;
        v.total += 1;
        this._push("visits", v);
        return v;
    },
    getVisits() { return this._cache.visits; },

    getUsers() { return this._cache.users; },
    saveUsers(users) { this._push("users", users); },
    findUser(username, password) {
        return this.getUsers().find(
            u => u.username.toLowerCase() === username.trim().toLowerCase() && u.password === password
        );
    },

    getTasks() { return this._cache.tasks; },
    saveTasks(tasks) { this._push("tasks", tasks); },
    getComputedStatus(task) {
        if (task.status === "Hoàn thành") return "Hoàn thành";
        if (task.status === "Chờ duyệt") return "Chờ duyệt";
        return (this.getDaysRemaining(task.deadline) < 0 || task.status === "Quá hạn") ? "Quá hạn" : "Đang thực hiện";
    },
    getDaysRemaining(deadlineStr) {
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const dl = new Date(deadlineStr + "T00:00:00");
        return Math.ceil((dl - today) / (1000 * 60 * 60 * 24));
    },

    getSchedules() { return this._cache.schedules; },
    saveSchedules(schedules) { this._push("schedules", schedules); },

    getNotice() { return this._cache.notice; },
    saveNotice(text) { this._push("notice", text); },

    getLogs() { return this._cache.logs; },
    addLog(user, action, detail) {
        const logs = [...this.getLogs()];
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} - ${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}`;
        logs.unshift({ id: "lg-" + Date.now(), time: timeStr, user, action, detail });
        this._push("logs", logs.slice(0, 100));
    },

    getNotifications() { return this._cache.notifs; },
    addNotification(targetCommitteeId, type, title, message, fromUser) {
        const list = [...this._cache.notifs];
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} ${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}`;
        list.unshift({ id: "nt-" + Date.now(), targetCommitteeId, type, title, message, fromUser, time: timeStr, read: false });
        this._push("notifs", list.slice(0, 80));
    },
    markNotificationsRead(target) {
        const list = this.getNotifications().map(n => n.targetCommitteeId === target ? { ...n, read: true } : n);
        this._push("notifs", list);
    },

    exportAllJSON() {
        return JSON.stringify({ exportedAt: new Date().toISOString(), ...this._cache }, null, 2);
    },

    // =========================================================================
    // BẢO MẬT SUPABASE AUTH (JWT) — DÁN VÀO TRONG const DataService = { ... }
    // =========================================================================
    _AUTH_STORAGE_KEY: "qldh_sb_auth_session_v1",
    _EMAIL_DOMAIN: "dtn.hvannd",

    _saveAuthSession(data) {
        if (!data || !data.access_token) return;
        const expiresAt = data.expires_at
            ? data.expires_at * 1000
            : Date.now() + ((data.expires_in || 3600) * 1000);
        const session = {
            access_token: data.access_token,
            refresh_token: data.refresh_token,
            expires_at: expiresAt,
            user_id: data.user?.id || null,
            email: data.user?.email || ""
        };
        localStorage.setItem(this._AUTH_STORAGE_KEY, JSON.stringify(session));
    },

    getAuthSession() {
        try {
            return JSON.parse(localStorage.getItem(this._AUTH_STORAGE_KEY) || "null");
        } catch {
            return null;
        }
    },

    clearAuthSession() {
        localStorage.removeItem(this._AUTH_STORAGE_KEY);
    },

    async signInWithSupabase(username, password) {
        const cleanUser = String(username || "").trim().toLowerCase();
        const email = cleanUser.includes("@") ? cleanUser : `${cleanUser}@${this._EMAIL_DOMAIN}`;
        const res = await fetch(`${this._sbUrl}/auth/v1/token?grant_type=password`, {
            method: "POST",
            headers: {
                "apikey": this._sbKey,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error_description || data.msg || "Tên đăng nhập hoặc mật khẩu không chính xác");
        }
        this._saveAuthSession(data);
        return data;
    },

    async getValidAccessToken() {
        const s = this.getAuthSession();
        if (!s || !s.access_token) return null;
        // Nếu token còn hạn trên 2 phút thì dùng luôn
        if (s.expires_at && Date.now() < s.expires_at - 120000) {
            return s.access_token;
        }
        // Sắp hết hạn -> tự động xin cấp lại token mới bằng refresh_token
        if (!s.refresh_token) return null;
        try {
            const res = await fetch(`${this._sbUrl}/auth/v1/token?grant_type=refresh_token`, {
                method: "POST",
                headers: {
                    "apikey": this._sbKey,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ refresh_token: s.refresh_token })
            });
            if (!res.ok) {
                this.clearAuthSession();
                return null;
            }
            const data = await res.json();
            this._saveAuthSession(data);
            return data.access_token;
        } catch {
            return s.access_token;
        }
    },

    async signOutSupabase() {
        const s = this.getAuthSession();
        if (s?.access_token) {
            fetch(`${this._sbUrl}/auth/v1/logout`, {
                method: "POST",
                headers: {
                    "apikey": this._sbKey,
                    "Authorization": `Bearer ${s.access_token}`
                }
            }).catch(() => {});
        }
        this.clearAuthSession();
    },

    async manageAuthAccount(payload) {
        const res = await fetch(`${this._sbUrl}/functions/v1/admin-users`, {
            method: "POST",
            headers: {
                "apikey": this._sbKey,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Không thể đồng bộ tài khoản lên Supabase Auth.");
        return data;
    },
};

// Tự động gắn Authorization: Bearer <JWT> cho mọi yêu cầu gửi tới Supabase
(function installSupabaseJwtInterceptor() {
    if (window.__sbJwtInterceptorInstalled) return;
    window.__sbJwtInterceptorInstalled = true;

    const nativeFetch = window.fetch.bind(window);
    window.fetch = async function (input, init = {}) {
        const url = typeof input === "string" ? input : (input?.url || "");
        if (typeof DataService !== "undefined" && DataService._sbUrl && url.startsWith(DataService._sbUrl)) {
            if (!url.includes("/auth/v1/token")) {
                const token = await DataService.getValidAccessToken();
                if (token) {
                    const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined));
                    headers.set("Authorization", `Bearer ${token}`);
                    init = { ...init, headers };
                }
            }
        }
        return nativeFetch(input, init);
    };
})();