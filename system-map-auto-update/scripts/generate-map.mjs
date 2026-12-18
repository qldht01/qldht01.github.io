#!/usr/bin/env node
/**
 * Script tự động quét mã nguồn dự án và xuất file assets/js/system-manifest.js
 * Chạy: node scripts/generate-map.mjs
 * Không yêu cầu cài đặt thư viện npm bên ngoài (chỉ dùng Node.js built-in).
 */

import fs from "node:fs";
import path from "node:path";

const ROOT_DIR = process.cwd();
const OUTPUT_FILE = path.join(ROOT_DIR, "assets", "js", "system-manifest.js");

// Quy ước cấu hình mặc định cho các bộ phận (có thể tự mở rộng khi thêm modules/*.html mới)
const KNOWN_MODULES = {
    "tham-muu": {
        code: "01",
        name: "Tham mưu, tổng hợp",
        shortName: "Tham mưu",
        prefix: "tm_",
        bucket: "tham-muu-docs",
        color: "blue",
        uiIcon: "fa-file-signature",
        plugIcon: "fa-wand-magic-sparkles",
        defaultDesc: "Không gian làm việc của bộ phận Tham mưu, tổng hợp: quản lý văn bản, OCR, đợt tổng hợp báo cáo và lưu trữ.",
        defaultPlugDesc: "Xử lý văn bản đi/đến, OCR tiếng Việt trực tiếp trên trình duyệt, đa phiên bản và tổng hợp báo cáo.",
        suggestions: []
    },
    "to-chuc": {
        code: "02",
        name: "Tổ chức cán bộ",
        shortName: "Tổ chức",
        prefix: "tc_",
        bucket: "to-chuc-docs",
        color: "teal",
        uiIcon: "fa-users-gear",
        plugIcon: "fa-id-card-clip",
        defaultDesc: "Không gian nghiệp vụ Công tác Tổ chức & Xây dựng Đoàn: Phát triển Đảng, Sổ vào số tập trung, LCĐ/Chi đoàn/CLB, Chuyển sinh hoạt.",
        defaultPlugDesc: "Thẩm định hồ sơ Phát triển Đảng, cấp số theo mốc sổ giấy, quản lý cơ sở Đoàn và xuất Quyết định.",
        suggestions: []
    },
    "hau-can": {
        code: "03",
        name: "Hậu cần – Tài chính",
        shortName: "Hậu cần",
        prefix: "hc_",
        bucket: "hau-can-docs",
        color: "amber",
        uiIcon: "fa-coins",
        plugIcon: "fa-sack-dollar",
        defaultDesc: "Không gian nghiệp vụ Hậu cần – Tài chính: Dự trù & Quyết toán sự kiện, Sổ quỹ Thu – Chi, Kho vật tư & Checklist.",
        defaultPlugDesc: "Lập dự trù kinh phí, quản lý sổ quỹ kèm hóa đơn, kiểm soát tồn kho mượn – trả và checklist sự kiện.",
        suggestions: []
    },
    "thi-dua": {
        code: "04",
        name: "Thi đua, khen thưởng",
        shortName: "Thi đua",
        prefix: "td_",
        bucket: "thi-dua-docs",
        color: "purple",
        uiIcon: "fa-trophy",
        plugIcon: "fa-award",
        defaultDesc: "Không gian nghiệp vụ Thi đua, khen thưởng: theo dõi bảng điểm thi đua và hồ sơ đề nghị khen thưởng.",
        defaultPlugDesc: "Quản lý bảng điểm thi đua các đơn vị, chấm điểm định kỳ và hồ sơ đề nghị khen thưởng.",
        suggestions: [
            "Đã nối luồng nhận nhiệm vụ từ Tham mưu/Admin & Lịch tuần",
            "Gợi ý bảng mở rộng: td_scores (Bảng điểm thi đua các LCĐ)",
            "Gợi ý bảng mở rộng: td_awards (Hồ sơ đề nghị khen thưởng, bằng khen)"
        ]
    },
    "cuoc-thi": {
        code: "05",
        name: "Cuộc thi & Phong trào",
        shortName: "Cuộc thi",
        prefix: "ct_",
        bucket: "cuoc-thi-docs",
        color: "pink",
        uiIcon: "fa-flag-checkered",
        plugIcon: "fa-medal",
        defaultDesc: "Không gian nghiệp vụ Cuộc thi & Phong trào: quản lý các cuộc thi, hội thao, đội thi và kết quả.",
        defaultPlugDesc: "Quản lý kế hoạch cuộc thi, đăng ký đội thi/thí sinh, chấm điểm và tổng hợp kết quả phong trào.",
        suggestions: [
            "Đã nối luồng nhận nhiệm vụ từ Tham mưu/Admin & Lịch tuần",
            "Gợi ý bảng mở rộng: ct_contests (Quản lý các cuộc thi, hội thao)",
            "Gợi ý bảng mở rộng: ct_teams (Danh sách đội thi, thí sinh & kết quả)"
        ]
    },
    "ky-thuat": {
        code: "06",
        name: "Kỹ thuật & Chuyển đổi số",
        shortName: "Kỹ thuật",
        prefix: "kt_",
        bucket: "ky-thuat-docs",
        color: "cyan",
        uiIcon: "fa-microchip",
        plugIcon: "fa-code",
        defaultDesc: "Không gian nghiệp vụ Kỹ thuật & Chuyển đổi số: phiếu đặt thiết kế ấn phẩm, truyền thông và thiết bị kỹ thuật.",
        defaultPlugDesc: "Tiếp nhận yêu cầu thiết kế ấn phẩm, quản lý kho tài nguyên số và thiết bị kỹ thuật.",
        suggestions: [
            "Đã nối luồng nhận nhiệm vụ từ Tham mưu/Admin & Lịch tuần",
            "Gợi ý bảng mở rộng: kt_requests (Phiếu đặt thiết kế ấn phẩm, truyền thông)",
            "Gợi ý bảng mở rộng: kt_assets (Kho lưu trữ ấn phẩm số & thiết bị kỹ thuật)"
        ]
    }
};

// Các tệp JS thuộc tầng lõi dùng chung
const CORE_JS_FILES = new Set([
    "auth-guard.js",
    "admin-app.js",
    "module-app.js",
    "data-service.js",
    "ui-effects.js",
    "system-manifest.js"
]);

// Tệp HTML quản trị cục bộ không tính vào ứng dụng nghiệp vụ
const IGNORED_HTML = new Set(["system-map.html"]);

function safeRead(filePath) {
    try {
        return fs.readFileSync(filePath, "utf8");
    } catch {
        return "";
    }
}

function listFiles(dir, ext, recursive = false) {
    if (!fs.existsSync(dir)) return [];
    const results = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (recursive && !entry.name.startsWith(".") && entry.name !== "node_modules") {
                results.push(...listFiles(full, ext, true));
            }
        } else if (entry.name.toLowerCase().endsWith(ext)) {
            results.push(full);
        }
    }
    return results.sort();
}

function toRel(filePath) {
    return path.relative(ROOT_DIR, filePath).split(path.sep).join("/");
}

/**
 * Đọc metadata tùy chọn từ chú thích trong file HTML hoặc JS:
 *   // @map-title: Tên hiển thị
 *   // @map-subtitle: Phụ đề
 *   // @map-desc: Mô tả chi tiết
 *   // @map-badge: Nhãn trạng thái
 *   // @map-feature: Tính năng nổi bật (có thể nhiều dòng)
 */
function parseMapAnnotations(content) {
    const meta = { features: [] };
    const singleTags = ["title", "subtitle", "desc", "badge", "bucket", "prefix"];
    for (const tag of singleTags) {
        const re = new RegExp(`@map-${tag}\\s*:\\s*([^\\n*]+)`, "i");
        const m = content.match(re);
        if (m) meta[tag] = m[1].replace(/-->\s*$/, "").trim();
    }
    const featRe = /@map-feature\s*:\s*([^\n*]+)/gi;
    let fm;
    while ((fm = featRe.exec(content)) !== null) {
        const txt = fm[1].replace(/-->\s*$/, "").trim();
        if (txt) meta.features.push(txt);
    }
    return meta;
}

/** Trích xuất danh sách tệp JS cục bộ từ các thẻ <script src="..."> trong HTML */
function extractLocalScripts(htmlContent) {
    const scripts = [];
    const re = /<script[^>]+src=["']([^"']+)["']/gi;
    let m;
    while ((m = re.exec(htmlContent)) !== null) {
        const src = m[1].split("?")[0].trim();
        if (/^https?:\/\//i.test(src) || src.startsWith("//")) continue;
        const base = path.basename(src);
        if (!scripts.includes(base)) scripts.push(base);
    }
    return scripts;
}

/** Trích xuất tiêu đề trang <title> */
function extractHtmlTitle(htmlContent) {
    const m = htmlContent.match(/<title>([^<]+)<\/title>/i);
    return m ? m[1].trim() : "";
}

/** Quét mã nguồn JS để tìm bảng Supabase, Storage bucket và luồng liên thông chéo */
function analyzeJsContent(jsContent) {
    const tables = new Set();
    const buckets = new Set();
    const crossSignals = new Set();

    // 1. Tìm bảng gọi qua REST API /rest/v1/<table_name>
    const restRe = /\/rest\/v1\/([a-z][a-z0-9_]{2,})/gi;
    let m;
    while ((m = restRe.exec(jsContent)) !== null) {
        const tbl = m[1].toLowerCase();
        if (tbl !== "rpc") tables.add(tbl);
    }

    // 2. Tìm bảng gọi qua Supabase SDK .from('table') hoặc biến table = 'xx_...'
    const fromRe = /\.from\(\s*['"]([a-z][a-z0-9_]{2,})['"]\s*\)/gi;
    while ((m = fromRe.exec(jsContent)) !== null) {
        const name = m[1].toLowerCase();
        if (name.includes("_")) tables.add(name);
    }

    // 3. Tìm tên bảng theo quy ước tiền tố 2 chữ cái + gạch dưới (tm_, tc_, hc_, td_, ct_, kt_...)
    const prefixTableRe = /['"`]([a-z]{2}_[a-z][a-z0-9_]{2,})['"`]/g;
    while ((m = prefixTableRe.exec(jsContent)) !== null) {
        tables.add(m[1].toLowerCase());
    }

    // 4. Tìm Storage bucket
    const bucketRe = /\/storage\/v1\/object\/(?:public\/|sign\/)?([a-z0-9_-]+)/gi;
    while ((m = bucketRe.exec(jsContent)) !== null) {
        buckets.add(m[1]);
    }
    const bucketConstRe = /['"`]([a-z0-9-]+-docs)['"`]/gi;
    while ((m = bucketConstRe.exec(jsContent)) !== null) {
        buckets.add(m[1]);
    }

    // 5. Phát hiện luồng liên thông chéo tới DataService
    if (/DataService\s*\./.test(jsContent)) {
        if (/(addTask|saveTasks|getTasks|tasks)/i.test(jsContent)) crossSignals.add("Nhiệm vụ");
        if (/(addSchedule|saveSchedules|getSchedules|schedules)/i.test(jsContent)) crossSignals.add("Lịch tuần");
        if (/(addNotif|saveNotifs|pushNotif|notifs)/i.test(jsContent)) crossSignals.add("Thông báo");
        if (/(addLog|logs)/i.test(jsContent)) crossSignals.add("Nhật ký");
    }

    return {
        tables: [...tables].sort(),
        buckets: [...buckets].sort(),
        crossSignals: [...crossSignals]
    };
}

function slugToTitle(slug) {
    return slug
        .split("-")
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
}

function run() {
    const rootHtmls = listFiles(ROOT_DIR, ".html", false)
        .filter(f => !IGNORED_HTML.has(path.basename(f)));
    const moduleHtmls = listFiles(path.join(ROOT_DIR, "modules"), ".html", false);
    const allJsFiles = listFiles(path.join(ROOT_DIR, "assets", "js"), ".js", true)
        .filter(f => path.basename(f) !== "system-manifest.js");

    const jsMapByName = new Map();
    for (const f of allJsFiles) {
        const base = path.basename(f);
        const content = safeRead(f);
        jsMapByName.set(base, {
            name: base,
            rel: toRel(f),
            content,
            meta: parseMapAnnotations(content),
            analysis: analyzeJsContent(content)
        });
    }

    const nodes = {};
    const edges = [];
    const edgeSet = new Set();
    const addEdge = (from, to, type, label) => {
        const key = `${from}|${to}|${type}`;
        if (!edgeSet.has(key)) {
            edgeSet.add(key);
            edges.push([from, to, type, label]);
        }
    };

    // --- TẦNG 1: TRANG LÕI (index.html, admin.html, và các trang gốc khác nếu có) ---
    for (const f of rootHtmls) {
        const base = path.basename(f);
        const content = safeRead(f);
        const meta = parseMapAnnotations(content);
        const scripts = extractLocalScripts(content);

        if (base === "index.html") {
            nodes["ui-index"] = {
                layer: 1,
                title: meta.title || "index.html",
                subtitle: meta.subtitle || "Cổng Đăng nhập Chung",
                badge: meta.badge || "Giao diện",
                color: "sky",
                icon: "fa-right-to-bracket",
                footer: "Tự động nhận diện phiên",
                desc: meta.desc || "Trang khởi đầu của toàn hệ thống. Tự động đồng bộ danh sách tài khoản từ Supabase, kiểm tra phiên đăng nhập và điều hướng cán bộ về đúng trang làm việc theo vai trò.",
                files: ["index.html", "assets/css/theme.css"],
                inFlow: ["Trình duyệt người dùng mở trang", "DataService.syncFromServer() nạp danh sách users"],
                outFlow: ["Xác thực qua AuthGuard → Chuyển sang admin.html hoặc modules/*.html"]
            };
            if (scripts.includes("auth-guard.js") || jsMapByName.has("auth-guard.js")) {
                addEdge("ui-index", "core-auth", "core", "Kiểm tra phiên");
            }
        } else if (base === "admin.html") {
            nodes["ui-admin"] = {
                layer: 1,
                title: meta.title || "admin.html",
                subtitle: meta.subtitle || "Admin VP / Bí thư / Phó Bí thư",
                badge: meta.badge || "Trung tâm Điều hành",
                color: "rose",
                icon: "fa-crown",
                footer: "Dashboard • Giao việc • Phê duyệt",
                desc: meta.desc || "Không gian chỉ huy toàn Học viện: xem Dashboard các mảng, biểu đồ tiến độ, giao nhiệm vụ, bút phê/phê duyệt minh chứng, quản lý Lịch tuần & phân quyền tài khoản đa mảng.",
                files: ["admin.html", "assets/css/theme.css"],
                inFlow: ["AuthGuard xác nhận quyền Admin / Bí thư / Phó Bí thư", "Nhận toàn bộ tasks, schedules, notifs từ các bộ phận"],
                outFlow: ["Giao nhiệm vụ mới → tasks", "Phê duyệt / Bút phê → tasks & notifs", "Cấp quyền đa mảng → users"]
            };
            addEdge("ui-admin", "core-auth", "core", "Xác thực Admin");
            addEdge("ui-admin", "core-admin", "core", "Điều hành");
        } else {
            const slug = base.replace(/\.html$/i, "");
            const id = `ui-root-${slug}`;
            nodes[id] = {
                layer: 1,
                title: meta.title || base,
                subtitle: meta.subtitle || extractHtmlTitle(content) || "Trang mở rộng",
                badge: meta.badge || "Giao diện",
                color: "sky",
                icon: "fa-window-maximize",
                footer: `${scripts.length} tệp JS kết nối`,
                desc: meta.desc || `Trang giao diện ${base} được tự động phát hiện trong thư mục gốc dự án.`,
                files: [base, ...scripts],
                inFlow: ["Truy cập trực tiếp từ trình duyệt"],
                outFlow: scripts.includes("data-service.js") ? ["Đồng bộ dữ liệu qua DataService"] : ["Tương tác giao diện cục bộ"]
            };
            if (scripts.includes("auth-guard.js")) addEdge(id, "core-auth", "core", "Xác thực");
            if (scripts.includes("data-service.js")) addEdge(id, "core-ds", "core", "Đồng bộ lõi");
        }
    }

    // --- TẦNG 2: LÕI DÙNG CHUNG ---
    nodes["core-auth"] = {
        layer: 2,
        title: "auth-guard.js",
        subtitle: "Lá chắn Phân quyền & Chống truy cập chéo",
        badge: "Bảo mật Lõi",
        color: "indigo",
        icon: "fa-shield-halved",
        footer: "Chặn truy cập chéo • Đa mảng",
        desc: jsMapByName.get("auth-guard.js")?.meta.desc || "Kiểm tra phiên làm việc trong localStorage, đối chiếu danh sách phân công đa mảng (Chính / Hỗ trợ), tự động chặn truy cập chéo.",
        files: ["assets/js/auth-guard.js"],
        inFlow: ["Đọc phiên từ localStorage & danh sách users từ DataService"],
        outFlow: ["Cấp quyền mở giao diện hoặc đẩy về index.html"]
    };
    nodes["core-admin"] = {
        layer: 2,
        title: "admin-app.js",
        subtitle: "Bộ điều khiển Trung tâm Admin",
        badge: "Điều hành",
        color: "indigo",
        icon: "fa-sliders",
        footer: "Biểu đồ • Lịch tuần • Tài khoản",
        desc: jsMapByName.get("admin-app.js")?.meta.desc || "Xử lý biểu đồ tiến độ các mảng, giao việc mới, duyệt minh chứng, ghi bút phê chỉ đạo, quản lý Lịch tuần và phân quyền.",
        files: ["assets/js/admin-app.js", ...(jsMapByName.has("ui-effects.js") ? ["assets/js/ui-effects.js"] : [])],
        inFlow: ["Nhận dữ liệu tổng hợp từ DataService._cache"],
        outFlow: ["Ghi tasks, schedules, users, logs, notifs qua DataService"]
    };
    nodes["core-mod"] = {
        layer: 2,
        title: "module-app.js",
        subtitle: "Khung Vận hành Chung các Bộ phận",
        badge: "Khung Mảng",
        color: "indigo",
        icon: "fa-table-columns",
        footer: "Chuyển mảng • Khóa quyền Hỗ trợ",
        desc: jsMapByName.get("module-app.js")?.meta.desc || "Dựng Sidebar, thanh chuyển mảng cho cán bộ kiêm nhiệm, Dashboard nhiệm vụ mảng, Lịch tuần mảng và khóa nút nhạy cảm với quyền Hỗ trợ.",
        files: ["assets/js/module-app.js", ...(jsMapByName.has("ui-effects.js") ? ["assets/js/ui-effects.js"] : [])],
        inFlow: ["Đọc nhiệm vụ & lịch của mảng từ DataService"],
        outFlow: ["Cập nhật tiến độ việc, nộp minh chứng, thêm lịch tuần mảng"]
    };
    nodes["core-ds"] = {
        layer: 2,
        title: "data-service.js",
        subtitle: "Trái tim Đồng bộ & Bộ nhớ đệm _cache",
        badge: "Lõi Dữ liệu",
        color: "cyan",
        icon: "fa-microchip",
        footer: "_cache • syncFromServer • _push",
        desc: jsMapByName.get("data-service.js")?.meta.desc || "Quản lý kết nối REST API tới Supabase, duy trì bộ nhớ đệm _cache trên trình duyệt, phân quyền đa mảng và đồng bộ bảng kv_store.",
        files: ["assets/js/data-service.js"],
        inFlow: ["Nhận lệnh đọc/ghi từ tất cả các trang HTML và các plug-in chuyên môn"],
        outFlow: ["GET / POST upsert tới bảng kv_store trên Supabase"]
    };

    addEdge("core-auth", "core-ds", "core", "Đọc users");
    addEdge("core-admin", "core-ds", "core", "Đọc/Ghi toàn hệ thống");
    addEdge("core-mod", "core-ds", "core", "Đọc/Ghi việc & lịch mảng");

    // --- TẦNG 4: BẢNG LÕI kv_store ---
    nodes["db-kv"] = {
        layer: 4,
        title: "Bảng lõi: kv_store",
        subtitle: "Các khóa JSON dùng chung toàn Học viện",
        badge: "PostgreSQL Lõi",
        color: "emerald",
        icon: "fa-database",
        groupKey: "Lõi hệ thống",
        footer: "Đang đếm bản ghi...",
        desc: "Lưu trữ dữ liệu điều hành trung tâm dưới dạng cặp key-value JSONB (users, tasks, schedules, logs, notifs, notice, visits...).",
        files: ["Bảng public.kv_store"],
        inFlow: ["DataService đọc khi tải trang và upsert khi có thay đổi"],
        outFlow: ["Trả dữ liệu đồng bộ cho Admin và toàn bộ các Bộ phận"]
    };
    addEdge("core-ds", "db-kv", "db", "REST API (_cache)");

    // --- QUÉT CÁC BỘ PHẬN TRONG modules/*.html ---
    const modulesList = [];
    const pendingModules = [];
    const prefixMap = {};
    const groupMeta = {
        "Lõi hệ thống": {
            title: "Cụm Bảng Lõi Điều hành",
            color: "emerald",
            bucket: "Không dùng Storage (chỉ lưu cấu hình & tác nghiệp nhẹ)",
            prefix: "kv_"
        }
    };
    const discoveredCodeTables = [];
    const seenCodeTables = new Set();

    // Đảm bảo thứ tự chuẩn các bộ phận đã biết, sau đó tới bộ phận mới phát hiện
    const foundSlugs = moduleHtmls.map(f => path.basename(f, ".html"));
    const orderedSlugs = [
        ...Object.keys(KNOWN_MODULES).filter(s => foundSlugs.includes(s)),
        ...foundSlugs.filter(s => !KNOWN_MODULES[s])
    ];

    let autoCodeIdx = Object.keys(KNOWN_MODULES).length;

    for (const slug of orderedSlugs) {
        const htmlPath = path.join(ROOT_DIR, "modules", `${slug}.html`);
        const htmlContent = safeRead(htmlPath);
        const htmlMeta = parseMapAnnotations(htmlContent);
        const scripts = extractLocalScripts(htmlContent);

        const cfg = KNOWN_MODULES[slug] || {
            code: String(++autoCodeIdx).padStart(2, "0"),
            name: htmlMeta.title || slugToTitle(slug),
            shortName: htmlMeta.title || slugToTitle(slug),
            prefix: htmlMeta.prefix || `${slug.slice(0, 2)}_`,
            bucket: htmlMeta.bucket || `${slug}-docs`,
            color: "sky",
            uiIcon: "fa-cube",
            plugIcon: "fa-puzzle-piece",
            defaultDesc: `Không gian làm việc của bộ phận ${slugToTitle(slug)} (tự động phát hiện từ modules/${slug}.html).`,
            defaultPlugDesc: `Các tệp JS nghiệp vụ chuyên môn của bộ phận ${slugToTitle(slug)}.`,
            suggestions: ["Đã nối luồng nhận nhiệm vụ & Lịch tuần dùng chung"]
        };

        // Tìm tất cả JS chuyên môn của mảng này (được nhúng trong HTML hoặc có tiền tố tên file trùng slug)
        const pluginJsNames = new Set();
        for (const s of scripts) {
            if (!CORE_JS_FILES.has(s)) pluginJsNames.add(s);
        }
        for (const jsName of jsMapByName.keys()) {
            if (!CORE_JS_FILES.has(jsName) && jsName.startsWith(`${slug}-`)) {
                pluginJsNames.add(jsName);
            }
        }
        const pluginFiles = [...pluginJsNames].sort();
        const isDone = pluginFiles.length > 0;

        // Phân tích tất cả JS chuyên môn của bộ phận
        const modTables = new Set();
        const modBuckets = new Set();
        const modCross = new Set();
        const modFeatures = [...htmlMeta.features];
        let plugMetaDesc = "";

        for (const pf of pluginFiles) {
            const info = jsMapByName.get(pf);
            if (!info) continue;
            info.analysis.tables.forEach(t => {
                if (t !== "kv_store") modTables.add(t);
            });
            info.analysis.buckets.forEach(b => modBuckets.add(b));
            info.analysis.crossSignals.forEach(c => modCross.add(c));
            if (info.meta.features.length) modFeatures.push(...info.meta.features);
            if (!plugMetaDesc && info.meta.desc) plugMetaDesc = info.meta.desc;
        }

        const bucketName = [...modBuckets][0] || cfg.bucket;
        const tablePrefix = htmlMeta.prefix || cfg.prefix;
        prefixMap[tablePrefix] = cfg.shortName;

        groupMeta[cfg.shortName] = {
            title: `Cụm Bảng ${cfg.name}`,
            color: cfg.color,
            bucket: `Storage Bucket: ${bucketName}`,
            prefix: tablePrefix
        };

        for (const tbl of modTables) {
            if (!seenCodeTables.has(tbl)) {
                seenCodeTables.add(tbl);
                discoveredCodeTables.push({
                    group: cfg.shortName,
                    name: tbl,
                    desc: `Phát hiện tự động từ mã nguồn ${cfg.shortName}`,
                    cols: []
                });
            }
        }

        const moduleEntry = {
            slug,
            code: cfg.code,
            name: cfg.name,
            shortName: cfg.shortName,
            prefix: tablePrefix,
            bucket: bucketName,
            color: cfg.color,
            done: isDone,
            status: isDone ? `Đã tích hợp (${pluginFiles.length} JS)` : "Sẵn sàng mở rộng",
            htmlFile: `modules/${slug}.html`,
            pluginFiles,
            tables: [...modTables],
            items: modFeatures.length > 0
                ? modFeatures
                : (isDone
                    ? [
                        `Tích hợp ${pluginFiles.length} tệp nghiệp vụ: ${pluginFiles.join(", ")}`,
                        modTables.size ? `Kết nối ${modTables.size} bảng dữ liệu (${[...modTables].join(", ")})` : `Kết nối kho dữ liệu chuyên môn (${tablePrefix}*)`,
                        modCross.size ? `Liên thông chéo: ${[...modCross].join(" • ")}` : "Kết nối đồng bộ Lịch tuần & Nhiệm vụ dùng chung"
                    ]
                    : cfg.suggestions)
        };
        modulesList.push(moduleEntry);

        if (isDone) {
            const uiId = `ui-${slug}`;
            const plugId = `plug-${slug}`;
            const dbId = `db-${slug}`;

            nodes[uiId] = {
                layer: 1,
                title: `modules/${slug}.html`,
                subtitle: `Bộ phận ${cfg.name}`,
                badge: htmlMeta.badge || "Đã hoàn thiện",
                color: cfg.color,
                icon: cfg.uiIcon,
                footer: `${pluginFiles.length} tệp JS chuyên môn`,
                desc: htmlMeta.desc || cfg.defaultDesc,
                files: [`modules/${slug}.html`],
                inFlow: [`AuthGuard kiểm tra quyền mảng ${slug}`, `Nạp dữ liệu từ cụm bảng ${tablePrefix}*`],
                outFlow: [`Kích hoạt bộ ${pluginFiles.length} tệp JS ${cfg.shortName}`]
            };

            nodes[plugId] = {
                layer: 3,
                title: `Plug-in ${cfg.name}`,
                subtitle: `${pluginFiles.length} tệp JS nghiệp vụ độc lập`,
                badge: cfg.shortName,
                color: cfg.color,
                icon: cfg.plugIcon,
                footerLines: pluginFiles.map(f => `• <code>${f}</code>`),
                desc: plugMetaDesc || cfg.defaultPlugDesc,
                files: pluginFiles,
                inFlow: [`Cán bộ tác nghiệp trên modules/${slug}.html`],
                outFlow: [
                    `Lưu bảng ${tablePrefix}* & Bucket ${bucketName}`,
                    ...(modCross.size ? [`Liên thông chéo: Đẩy ${[...modCross].join(", ")} sang DataService`] : [])
                ]
            };

            nodes[dbId] = {
                layer: 4,
                title: `Cụm dữ liệu ${cfg.shortName}`,
                subtitle: `${modTables.size || "?"} Bảng (${tablePrefix}*) + Bucket ${bucketName}`,
                badge: "PostgreSQL + Storage",
                color: cfg.color,
                icon: "fa-folder-open",
                groupKey: cfg.shortName,
                prefix: tablePrefix,
                footer: `Đang quét bảng ${tablePrefix}*...`,
                desc: `Lưu trữ tách lớp dữ liệu nghiệp vụ ${cfg.name} trên PostgreSQL và tệp đính kèm trong Storage Bucket ${bucketName}.`,
                files: [...modTables, `Storage: ${bucketName}`],
                inFlow: [`Plug-in ${cfg.shortName} gọi REST API & Storage API`],
                outFlow: [`Trả dữ liệu chuyên môn & đường dẫn tệp đính kèm`]
            };

            addEdge(uiId, "core-auth", "core", "Khóa chéo");
            addEdge(uiId, "core-mod", "core", "Khung mảng");
            addEdge(uiId, plugId, "plugin", `Mở phân khu ${cfg.shortName}`);
            addEdge(plugId, dbId, "db", "REST + Storage");
            if (modCross.size > 0) {
                addEdge(plugId, "core-ds", "cross", `Liên thông: ${[...modCross].join(" • ")}`);
            }
        } else {
            pendingModules.push(moduleEntry);
        }
    }

    // Gom các bộ phận chưa có plug-in chuyên môn vào 1 thẻ mở rộng (nếu còn)
    if (pendingModules.length > 0) {
        nodes["ui-pending"] = {
            layer: 1,
            title: `${pendingModules.length} Mảng Mở rộng`,
            subtitle: pendingModules.map(m => m.shortName).join(" • "),
            badge: "Sẵn sàng cắm Plug-in",
            color: "slate",
            icon: "fa-layer-group",
            footer: "Đã nối Việc & Lịch tuần",
            desc: `${pendingModules.length} tệp giao diện (${pendingModules.map(m => m.htmlFile).join(", ")}) đã kết nối trọn vẹn luồng đăng nhập, nhận việc, cập nhật tiến độ và Lịch tuần.`,
            files: pendingModules.map(m => m.htmlFile),
            inFlow: ["AuthGuard kiểm tra quyền từng mảng", "ModuleApp hiển thị việc được giao & Lịch tuần"],
            outFlow: ["Báo cáo tiến độ & nộp minh chứng → DataService"]
        };
        addEdge("ui-pending", "core-auth", "core", "Khóa chéo");
        addEdge("ui-pending", "core-mod", "core", "Khung mảng");
    }

    const doneCount = modulesList.filter(m => m.done).length;

    const manifest = {
        version: "2.0-auto",
        generatedAt: new Date().toISOString(),
        stats: {
            htmlCount: rootHtmls.length + moduleHtmls.length,
            jsCount: allJsFiles.length,
            doneModules: doneCount,
            totalModules: modulesList.length,
            doneModuleNames: modulesList.filter(m => m.done).map(m => m.shortName)
        },
        prefixMap,
        groupMeta,
        nodes,
        edges,
        modules: modulesList,
        discoveredCodeTables,
        kvKeyLabels: {
            users: "Tài khoản",
            tasks: "Nhiệm vụ",
            schedules: "Lịch tuần",
            logs: "Nhật ký",
            notifs: "Thông báo",
            notice: "Bảng tin",
            visits: "Truy cập"
        }
    };

    fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
    const outputJs = [
        "// TỆP ĐƯỢC SINH TỰ ĐỘNG BỞI scripts/generate-map.mjs — KHÔNG CẦN SỬA THỦ CÔNG",
        `// Cập nhật lúc: ${manifest.generatedAt}`,
        `window.SYSTEM_MANIFEST = ${JSON.stringify(manifest, null, 2)};`,
        ""
    ].join("\n");

    fs.writeFileSync(OUTPUT_FILE, outputJs, "utf8");
    console.log(
        `[system-map] Đã cập nhật ${toRel(OUTPUT_FILE)}: ` +
        `${manifest.stats.htmlCount} HTML, ${manifest.stats.jsCount} JS, ` +
        `${doneCount}/${modulesList.length} bộ phận hoàn thiện, ` +
        `${Object.keys(nodes).length} nodes, ${edges.length} đường nối.`
    );
}

run();
