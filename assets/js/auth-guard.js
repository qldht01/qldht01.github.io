/* ==========================================================================
   KIỂM SOÁT ĐĂNG NHẬP & PHÂN QUYỀN TRUY CẬP (AUTH GUARD)
   File: assets/js/auth-guard.js
   Đảm bảo: Tài khoản Bộ phận chỉ truy cập các Bộ phận đã được phân quyền.
   Admin / Bí thư / Phó Bí thư có quyền vào admin.html và giám sát toàn bộ 6 Bộ phận.
   ========================================================================== */

const AuthGuard = {
    getSession() {
        // Nếu không có thẻ JWT của Supabase Auth thì xóa phiên cũ luôn
        if (typeof DataService !== "undefined" && typeof DataService.getAuthSession === "function") {
            if (!DataService.getAuthSession()) {
                localStorage.removeItem(STORAGE_KEYS.SESSION);
                return null;
            }
        }
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
            if (!raw) return null;
            const session = JSON.parse(raw);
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
            committeeId: user.committeeId || null,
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
        return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-400 text-slate-950 shadow-sm"><i class="fa-solid fa-user-check text-[10px]"></i> Cán bộ Bộ phận</span>`;
    },

    getHomeUrlForUser(user, inSubfolder = false) {
        const prefix = inSubfolder ? "../" : "";
        if (this.isLeadership(user)) {
            return `${prefix}admin.html`;
        }
        const assigns = DataService.getUserAssignments(user);
        const primary = assigns.find(a => a.level === "lead") || assigns[0];
        const comm = primary ? DataService.getSubcommitteeById(primary.committeeId) : null;
        if (comm) {
            return inSubfolder ? comm.file : `modules/${comm.file}`;
        }
        return `${prefix}index.html`;
    },

    requireAdminPage() {
        const user = this.getSession();
        if (!user) {
            window.location.href = "index.html";
            return null;
        }
        if (!this.isLeadership(user)) {
            alert("Cảnh báo phân quyền: Tài khoản của đồng chí không thuộc nhóm Điều hành / Lãnh đạo. Hệ thống sẽ chuyển về đúng Bộ phận công việc được giao.");
            window.location.href = this.getHomeUrlForUser(user, false);
            return null;
        }
        return user;
    },

    requireModulePage(expectedCommitteeId) {
        const user = this.getSession();
        if (!user) {
            window.location.href = "../index.html";
            return null;
        }
        if (this.isLeadership(user)) {
            return user;
        }
        if (!DataService.isUserInCommittee(user, expectedCommitteeId)) {
            const assigns = DataService.getUserAssignments(user);
            if (assigns.length === 0) {
                alert("Tài khoản của đồng chí hiện chưa được phân công vào Bộ phận chuyên môn nào. Vui lòng liên hệ Admin Văn phòng Đoàn.");
                this.clearSession();
                window.location.href = "../index.html";
                return null;
            }
            alert("Truy cập bị từ chối! Tài khoản của đồng chí không được phân quyền truy cập Bộ phận công việc này.");
            window.location.href = this.getHomeUrlForUser(user, true);
            return null;
        }
        return user;
    },

    logout(isSubfolder = false) {
        if (typeof DataService !== "undefined" && typeof DataService.signOutSupabase === "function") {
            DataService.signOutSupabase();
        }
        localStorage.removeItem(STORAGE_KEYS.SESSION);
        window.location.href = isSubfolder ? "../index.html" : "index.html";
    },
};