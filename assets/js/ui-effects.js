/* ==========================================================================
   HIỆU ỨNG GIAO DIỆN, TIỆN ÍCH CHUNG & THÀNH PHẦN DÙNG CHUNG (UI EFFECTS)
   File: assets/js/ui-effects.js
   ========================================================================== */

const UI = {
    /**
     * SVG Trống đồng Đông Sơn cách điệu làm nền chìm trang trọng
     */
    getBronzeDrumSVG() {
        const isSubfolder = window.location.pathname.replace(/\\/g, "/").includes("/modules/");
        const basePath = isSubfolder ? "../assets/images/" : "assets/images/";
        return `<img src="${basePath}trong-dong.png" alt="Họa tiết Trống đồng" class="w-full h-full object-contain select-none">`;
    },

    /**
     * Logo fallback tự động khi người dùng chưa copy ảnh thật vào assets/images/
     */
    getLogoImageHTML(type, basePath = "assets/images/", sizeClass = "w-11 h-11") {
        const src = type === "hocvien" ? `${basePath}logo-hoc-vien.png` : `${basePath}logo-doan.png`;
        const alt = type === "hocvien" ? "Logo Học viện An ninh nhân dân" : "Logo Đoàn TNCS Hồ Chí Minh";
        const fallbackSvg = type === "hocvien"
            ? `<div class="${sizeClass} rounded-full bg-gradient-to-br from-amber-300 via-amber-500 to-red-700 p-0.5 flex items-center justify-center shadow border border-amber-200"><div class="w-full h-full rounded-full bg-red-800 flex flex-col items-center justify-center text-amber-300 leading-none"><i class="fa-solid fa-shield-halved text-sm"></i><span class="text-[7px] font-black mt-0.5">T01</span></div></div>`
            : `<div class="${sizeClass} rounded-full bg-gradient-to-br from-sky-400 to-blue-800 p-0.5 flex items-center justify-center shadow border border-white/70"><div class="w-full h-full rounded-full bg-[#005BAA] flex flex-col items-center justify-center text-amber-300 leading-none"><i class="fa-solid fa-star text-sm"></i><span class="text-[6px] font-black text-white mt-0.5">ĐOÀN</span></div></div>`;

        // Bỏ khung tròn cắt xén, giữ nguyên 100% dáng Huy hiệu (giống giao diện Ban Bộ)
        return `
        <div class="${sizeClass} relative flex items-center justify-center shrink-0">
            <img src="${src}" alt="${alt}" class="w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.4)]"
                 onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
            <div style="display:none" class="w-full h-full items-center justify-center">${fallbackSvg}</div>
        </div>`;
    },

    /**
     * Render Footer chuẩn phong cách Ban Thanh niên CAND
     */
    renderFooter(containerId) {
        const el = document.getElementById(containerId);
        if (!el) return;
        const visits = DataService.getVisits();
        el.innerHTML = `
        <footer class="doan-footer text-white mt-auto rounded-t-2xl mx-3 lg:mx-5 mb-3 rounded-2xl shadow-lg no-print">
            <div class="drum-watermark w-80 h-80 -right-12 -bottom-16">${this.getBronzeDrumSVG()}</div>
            <div class="relative z-10 px-5 lg:px-8 pt-4 pb-5">
                <!-- Top Visits Bar -->
                <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/15">
                    <div class="flex flex-wrap items-center gap-3">
                        <span class="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                            <i class="fa-solid fa-arrow-trend-up"></i> LƯỢT TRUY CẬP
                        </span>
                        <div class="flex items-center gap-2">
                            <div class="bg-white/10 border border-white/15 rounded-lg px-3 py-1 text-center backdrop-blur-sm">
                                <div class="text-sm font-extrabold leading-tight">${visits.today.toLocaleString('vi-VN')}</div>
                                <div class="text-[10px] text-blue-100">Hôm nay</div>
                            </div>
                            <div class="bg-white/10 border border-white/15 rounded-lg px-3 py-1 text-center backdrop-blur-sm">
                                <div class="text-sm font-extrabold leading-tight">${visits.month.toLocaleString('vi-VN')}</div>
                                <div class="text-[10px] text-blue-100">Tháng này</div>
                            </div>
                            <div class="bg-white/10 border border-white/15 rounded-lg px-3 py-1 text-center backdrop-blur-sm">
                                <div class="text-sm font-extrabold leading-tight">${visits.total.toLocaleString('vi-VN')}</div>
                                <div class="text-[10px] text-blue-100">Tổng lượt</div>
                            </div>
                        </div>
                    </div>
                    <div class="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-3.5 py-1 text-xs font-bold tracking-wide">
                        <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                        <span>REALTIME</span>
                    </div>
                </div>

                <!-- 3 Info Columns -->
                <div class="grid grid-cols-1 md:grid-cols-3 gap-6 py-5">
                    <div>
                        <div class="text-xs font-bold uppercase tracking-wider text-amber-300 pb-1.5 border-b border-amber-400/50 inline-flex items-center gap-1.5 mb-3">
                            <i class="fa-solid fa-shield-halved"></i> ĐƠN VỊ SỞ HỮU
                        </div>
                        <div class="font-extrabold text-sm md:text-base tracking-wide">ĐOÀN TNCS HỒ CHÍ MINH HỌC VIỆN AN NINH NHÂN DÂN</div>
                        <p class="text-[11px] tracking-tight text-blue-100/90 mt-2 flex items-center gap-1.5 whitespace-nowrap">
                            <i class="fa-solid fa-location-dot text-amber-300 shrink-0"></i>
                            <span>số 125 đường Trần Phú, phường Hà Đông, Thành phố Hà Nội</span>
                        </p>
                        <p class="text-[11px] tracking-tight text-blue-100/90 mt-1.5 flex items-center gap-1.5 whitespace-nowrap">
                            <i class="fa-solid fa-building-shield text-amber-300 shrink-0"></i>
                            <span>Trung tâm Điều hành: Văn phòng Đoàn Thanh niên Học viện</span>
                        </p>
                    </div>

                    <div>
                        <div class="text-xs font-bold uppercase tracking-wider text-amber-300 pb-1.5 border-b border-amber-400/50 inline-flex items-center gap-1.5 mb-3">
                            <i class="fa-solid fa-layer-group"></i> MÔ HÌNH VẬN HÀNH
                        </div>
                        <div class="bg-white/10 border border-white/15 rounded-xl p-3.5 backdrop-blur-sm text-center">
                            <div class="text-sm font-extrabold text-white">HỆ THỐNG ĐIỀU HÀNH VĂN PHÒNG SỐ</div>
                            <div class="text-xs text-blue-100 mt-1">Kết nối tập trung Lãnh đạo Đoàn & Bộ phận chuyên môn</div>
                            <div class="mt-2 inline-flex items-center gap-1.5 text-[11px] bg-amber-400/20 text-amber-200 border border-amber-300/30 px-2.5 py-0.5 rounded-full">
                                <i class="fa-solid fa-lock"></i> Không đăng tải văn bản có độ Mật
                            </div>
                        </div>
                    </div>

                    <div>
                        <div class="text-xs font-bold uppercase tracking-wider text-amber-300 pb-1.5 border-b border-amber-400/50 inline-flex items-center gap-1.5 mb-3">
                            <i class="fa-solid fa-bolt"></i> TIÊU CHUẨN HỆ THỐNG
                        </div>
                        <div class="space-y-2">
                            <div class="bg-white/10 border border-white/15 rounded-lg px-3 py-1.5 flex items-center gap-2.5">
                                <span class="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
                                <div>
                                    <div class="text-xs font-bold leading-tight">Chính xác & Minh bạch</div>
                                    <div class="text-[10px] text-blue-100">Theo dõi tiến độ & lưu vết kiểm tra 100%</div>
                                </div>
                            </div>
                            <div class="bg-white/10 border border-white/15 rounded-lg px-3 py-1.5 flex items-center gap-2.5">
                                <span class="w-2 h-2 rounded-full bg-sky-300 shrink-0"></span>
                                <div>
                                    <div class="text-xs font-bold leading-tight">Phân quyền chặt chẽ</div>
                                    <div class="text-[10px] text-blue-100">Độc lập dữ liệu từng Bộ phận tác nghiệp</div>
                                </div>
                            </div>
                            <div class="bg-white/10 border border-white/15 rounded-lg px-3 py-1.5 flex items-center gap-2.5">
                                <span class="w-2 h-2 rounded-full bg-amber-400 shrink-0"></span>
                                <div>
                                    <div class="text-xs font-bold leading-tight">Đồng bộ tức thời</div>
                                    <div class="text-[10px] text-blue-100">Lịch tuần chung & đôn đốc một chạm</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="pt-3 border-t border-white/15 flex flex-col sm:flex-row justify-between items-center gap-2 text-[11px] text-blue-100/85">
                    <div>© 2026 Đoàn TNCS Hồ Chí Minh Học viện An ninh nhân dân. Bảo lưu mọi quyền.</div>
                    <div>Phiên bản Điều hành Văn phòng v2.0</div>
                </div>
            </div>
        </footer>`;
    },

    /**
     * Đồng hồ & Ngày tháng Real-time
     */
    startClock(clockId, dateId) {
        const update = () => {
            const now = new Date();
            const hh = String(now.getHours()).padStart(2, "0");
            const mm = String(now.getMinutes()).padStart(2, "0");
            const ss = String(now.getSeconds()).padStart(2, "0");
            const days = ["CN", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
            const dd = String(now.getDate()).padStart(2, "0");
            const mo = String(now.getMonth() + 1).padStart(2, "0");
            const yy = now.getFullYear();

            const cEl = document.getElementById(clockId);
            const dEl = document.getElementById(dateId);
            if (cEl) cEl.textContent = `${hh}:${mm}:${ss}`;
            if (dEl) dEl.textContent = `${days[now.getDay()]}, ${dd}/${mo}/${yy}`;
        };
        update();
        setInterval(update, 1000);
    },

    /**
     * Hiệu ứng số đếm tăng dần (Count-Up) cho KPI
     */
    animateCount(elementId, targetValue) {
        const el = document.getElementById(elementId);
        if (!el) return;
        const start = parseInt(el.dataset.current || "0", 10);
        const end = parseInt(targetValue, 10) || 0;
        el.dataset.current = end;
        if (start === end) {
            el.textContent = end;
            return;
        }
        const duration = 420;
        const startTime = performance.now();
        const step = (now) => {
            const progress = Math.min((now - startTime) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            el.textContent = Math.round(start + (end - start) * eased);
            if (progress < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    },

    /**
     * Thông báo Toast góc phải màn hình
     */
    toast(message, type = "info") {
        let container = document.getElementById("toast-container");
        if (!container) {
            container = document.createElement("div");
            container.id = "toast-container";
            container.className = "fixed top-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none";
            document.body.appendChild(container);
        }

        const styles = {
            success: { bg: "bg-emerald-600", icon: "fa-circle-check", title: "Thành công" },
            error: { bg: "bg-rose-600", icon: "fa-circle-xmark", title: "Cảnh báo" },
            warning: { bg: "bg-amber-500", icon: "fa-triangle-exclamation", title: "Lưu ý" },
            info: { bg: "bg-[#005BAA]", icon: "fa-circle-info", title: "Thông báo" }
        };
        const st = styles[type] || styles.info;

        const item = document.createElement("div");
        item.className = `toast-item pointer-events-auto bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex items-stretch`;
        item.innerHTML = `
            <div class="${st.bg} w-1.5 shrink-0"></div>
            <div class="p-3.5 flex items-start gap-3 flex-1">
                <div class="${st.bg} text-white w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                    <i class="fa-solid ${st.icon} text-sm"></i>
                </div>
                <div class="flex-1 min-w-0">
                    <div class="text-xs font-bold text-slate-800 uppercase tracking-wide">${st.title}</div>
                    <div class="text-xs text-slate-600 mt-0.5 leading-relaxed">${message}</div>
                </div>
                <button onclick="this.closest('.toast-item').remove()" class="text-slate-400 hover:text-slate-600 text-xs p-1">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>`;
        container.appendChild(item);

        setTimeout(() => {
            item.style.opacity = "0";
            item.style.transform = "translateX(40px)";
            item.style.transition = "all 0.3s ease";
            setTimeout(() => item.remove(), 300);
        }, 3800);
    },

    /**
     * Format ngày DD/MM/YYYY
     */
    formatDateVN(dateStr) {
        if (!dateStr) return "--/--/----";
        const parts = dateStr.split("-");
        if (parts.length !== 3) return dateStr;
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    },

    /**
     * Huy hiệu trạng thái nhiệm vụ
     */
    getStatusBadge(status) {
        if (status === "Hoàn thành") {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200"><i class="fa-solid fa-circle-check"></i> Hoàn thành</span>`;
        }
        if (status === "Chờ duyệt") {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-violet-100 text-violet-800 border border-violet-200"><i class="fa-solid fa-paper-plane"></i> Chờ duyệt</span>`;
        }
        if (status === "Quá hạn") {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300"><i class="fa-solid fa-triangle-exclamation"></i> Quá hạn</span>`;
        }
        return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200"><i class="fa-solid fa-spinner fa-spin"></i> Đang thực hiện</span>`;
    },

    /**
     * Huy hiệu mức độ ưu tiên
     */
    getPriorityBadge(priority) {
        if (priority === "Hỏa tốc") {
            return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-600 text-white uppercase tracking-wider shadow-sm"><i class="fa-solid fa-fire"></i> Hỏa tốc</span>`;
        }
        if (priority === "Khẩn") {
            return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-white uppercase tracking-wider"><i class="fa-solid fa-bolt"></i> Khẩn</span>`;
        }
        return `<span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">Thường</span>`;
    },

    /**
     * Huy hiệu thời gian còn lại
     */
    getRemainingBadge(status, daysLeft) {
        if (status === "Hoàn thành") {
            return `<span class="text-xs font-semibold text-emerald-600">Đã chốt</span>`;
        }
        if (daysLeft < 0) {
            return `<span class="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">Quá ${Math.abs(daysLeft)} ngày</span>`;
        }
        if (daysLeft === 0) {
            return `<span class="text-xs font-bold text-amber-700 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md">Hạn hôm nay</span>`;
        }
        if (daysLeft <= 2) {
            return `<span class="text-xs font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md">Còn ${daysLeft} ngày</span>`;
        }
        return `<span class="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">Còn ${daysLeft} ngày</span>`;
    },

    /**
     * Thu gọn / mở rộng Sidebar
     */
    toggleSidebarDesktop() {
        const sb = document.getElementById("app-sidebar");
        const mw = document.getElementById("main-wrapper");
        const icon = document.getElementById("sidebar-collapse-icon");
        if (!sb || !mw) return;
        sb.classList.toggle("collapsed");
        mw.classList.toggle("sidebar-collapsed");
        if (icon) {
            icon.classList.toggle("fa-chevron-left");
            icon.classList.toggle("fa-chevron-right");
        }
    },

    toggleSidebarMobile() {
        const sb = document.getElementById("app-sidebar");
        const overlay = document.getElementById("mobile-overlay");
        if (!sb) return;
        sb.classList.toggle("mobile-open");
        if (overlay) overlay.classList.toggle("hidden");
    },

    /**
     * Helper màu hiển thị cho từng nhóm sự kiện trên Lịch tuần
     */
    getScheduleStyle(category) {
        if (category === "bithu") {
            return { border: "border-l-4 border-[#B91C1C]", bg: "bg-red-50/90", badge: "bg-[#B91C1C] text-white", label: "Lịch Bí thư" };
        }
        if (category === "phobithu") {
            return { border: "border-l-4 border-[#9A3412]", bg: "bg-orange-50/90", badge: "bg-[#C2410C] text-white", label: "Lịch Phó Bí thư" };
        }
        if (category === "btv") {
            return { border: "border-l-4 border-[#123E30]", bg: "bg-emerald-50/90", badge: "bg-[#123E30] text-white", label: "Ban Thường vụ" };
        }
        const comm = DataService.getSubcommitteeById(category);
        if (comm) {
            return {
                border: "border-l-4",
                borderColor: comm.color,
                bg: "bg-white",
                badgeBg: comm.color,
                badge: "text-white",
                label: comm.shortName
            };
        }
        return { border: "border-l-4 border-slate-500", bg: "bg-slate-50", badge: "bg-slate-600 text-white", label: "Lịch chung" };
    }
};

// Tự động gắn biểu tượng tab trình duyệt (Favicon) cho toàn bộ các trang
(function initFavicon() {
    const isSubfolder = window.location.pathname.replace(/\\/g, "/").includes("/modules/");
    const basePath = isSubfolder ? "../assets/images/" : "assets/images/";

    let link = document.querySelector("link[rel~='icon']");
    if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
    }
    link.href = basePath + "logo-hoc-vien.png";
})();