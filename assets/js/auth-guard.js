/* ==========================================================================
   KIỂM SOÁT ĐĂNG NHẬP & PHÂN QUYỀN TRUY CẬP (AUTH GUARD)
   File: assets/js/auth-guard.js
   Đảm bảo: Tài khoản mảng nào CHỈ thao tác được trên đúng file mảng đó.
   Admin / Bí thư / Phó Bí thư có quyền vào admin.html và giám sát toàn bộ 6 mảng.
   ========================================================================== */

const AuthGuard = {
    getSession() {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
            if (!raw) return null;
            const session = JSON.parse(raw);
            // Xác thực lại tài khoản còn tồn tại và không bị khóa
            const users = DataService.getUsers();
            const freshUser = users.find(u => u.id === session.id);
            if (!freshUser || freshUser.status !== "active") {
                this.clearSession();
                return null;
            }
            return freshUser;
        } catch (e) {
            return null;
        }
    },

    setSession(user) {
        localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify({
            id: user.id,
            username: user.username,
            role: user.role,
            committeeId: user.committeeId,
            loginAt: Date.now()
        }));
    },

    clearSession() {
        localStorage.removeItem(STORAGE_KEYS.SESSION);
    },

    isLeadership(user) {
        return user && (user.role === "admin" || user.role === "bithu" || user.role === "phobithu");
    },

    getRoleBadgeHTML(role) {
        if (role === "bithu") {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400 text-red-950 shadow-sm"><i class="fa-solid fa-star text-[10px]"></i> Bí thư</span>`;
        }
        if (role === "phobithu") {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-400 text-slate-950 shadow-sm"><i class="fa-solid fa-star-half-stroke text-[10px]"></i> Phó Bí thư</span>`;
        }
        if (role === "admin") {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400 text-emerald-950 shadow-sm"><i class="fa-solid fa-shield-halved text-[10px]"></i> Admin VP</span>`;
        }
        return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-400 text-slate-950 shadow-sm"><i class="fa-solid fa-user-check text-[10px]"></i> Cán bộ mảng</span>`;
    },

    getHomeUrlForUser(user, inSubfolder = false) {
        const prefix = inSubfolder ? "../" : "";
        if (this.isLeadership(user)) {
            return `${prefix}admin.html`;
        }
        const comm = DataService.getSubcommitteeById(user.committeeId);
        if (comm) {
            return inSubfolder ? comm.file : `modules/${comm.file}`;
        }
        return `${prefix}index.html`;
    },

    /**
     * Bảo vệ trang Admin (admin.html)
     */
    requireAdminPage() {
        const user = this.getSession();
        if (!user) {
            window.location.href = "index.html";
            return null;
        }
        if (!this.isLeadership(user)) {
            alert("Cảnh báo phân quyền: Tài khoản của đồng chí không thuộc nhóm Điều hành / Lãnh đạo. Hệ thống sẽ chuyển về đúng mảng công việc được giao.");
            window.location.href = this.getHomeUrlForUser(user, false);
            return null;
        }
        return user;
    },

    /**
     * Bảo vệ từng trang Bộ phận (modules/*.html)
     * Chặn tuyệt đối tài khoản mảng A mở URL của mảng B.
     */
    requireModulePage(expectedCommitteeId) {
        const user = this.getSession();
        if (!user) {
            window.location.href = "../index.html";
            return null;
        }
        // Admin / Bí thư / Phó Bí thư được phép vào giám sát bất kỳ mảng nào
        if (this.isLeadership(user)) {
            return user;
        }
        // Tài khoản mảng khác -> chặn tuyệt đối và chuyển về đúng mảng của mình
        if (user.committeeId !== expectedCommitteeId) {
            alert("Truy cập bị từ chối! Tài khoản của đồng chí chỉ được phép làm việc trên mảng công việc đã được phân quyền.");
            window.location.href = this.getHomeUrlForUser(user, true);
            return null;
        }
        return user;
    },

    logout(inSubfolder = false) {
        const user = this.getSession();
        if (user) {
            DataService.addLog(user.fullName, "Đăng xuất", "Kết thúc phiên làm việc an toàn.");
        }
        this.clearSession();
        window.location.href = inSubfolder ? "../index.html" : "index.html";
    }
};
