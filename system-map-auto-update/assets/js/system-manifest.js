// TỆP ĐƯỢC SINH TỰ ĐỘNG BỞI scripts/generate-map.mjs — KHÔNG CẦN SỬA THỦ CÔNG
// Cập nhật lúc: 2026-12-17T17:05:54.254Z
window.SYSTEM_MANIFEST = {
  "version": "2.0-auto",
  "generatedAt": "2026-12-17T17:05:54.254Z",
  "stats": {
    "htmlCount": 0,
    "jsCount": 0,
    "doneModules": 0,
    "totalModules": 0,
    "doneModuleNames": []
  },
  "prefixMap": {},
  "groupMeta": {
    "Lõi hệ thống": {
      "title": "Cụm Bảng Lõi Điều hành",
      "color": "emerald",
      "bucket": "Không dùng Storage (chỉ lưu cấu hình & tác nghiệp nhẹ)",
      "prefix": "kv_"
    }
  },
  "nodes": {
    "core-auth": {
      "layer": 2,
      "title": "auth-guard.js",
      "subtitle": "Lá chắn Phân quyền & Chống truy cập chéo",
      "badge": "Bảo mật Lõi",
      "color": "indigo",
      "icon": "fa-shield-halved",
      "footer": "Chặn truy cập chéo • Đa mảng",
      "desc": "Kiểm tra phiên làm việc trong localStorage, đối chiếu danh sách phân công đa mảng (Chính / Hỗ trợ), tự động chặn truy cập chéo.",
      "files": [
        "assets/js/auth-guard.js"
      ],
      "inFlow": [
        "Đọc phiên từ localStorage & danh sách users từ DataService"
      ],
      "outFlow": [
        "Cấp quyền mở giao diện hoặc đẩy về index.html"
      ]
    },
    "core-admin": {
      "layer": 2,
      "title": "admin-app.js",
      "subtitle": "Bộ điều khiển Trung tâm Admin",
      "badge": "Điều hành",
      "color": "indigo",
      "icon": "fa-sliders",
      "footer": "Biểu đồ • Lịch tuần • Tài khoản",
      "desc": "Xử lý biểu đồ tiến độ các mảng, giao việc mới, duyệt minh chứng, ghi bút phê chỉ đạo, quản lý Lịch tuần và phân quyền.",
      "files": [
        "assets/js/admin-app.js"
      ],
      "inFlow": [
        "Nhận dữ liệu tổng hợp từ DataService._cache"
      ],
      "outFlow": [
        "Ghi tasks, schedules, users, logs, notifs qua DataService"
      ]
    },
    "core-mod": {
      "layer": 2,
      "title": "module-app.js",
      "subtitle": "Khung Vận hành Chung các Bộ phận",
      "badge": "Khung Mảng",
      "color": "indigo",
      "icon": "fa-table-columns",
      "footer": "Chuyển mảng • Khóa quyền Hỗ trợ",
      "desc": "Dựng Sidebar, thanh chuyển mảng cho cán bộ kiêm nhiệm, Dashboard nhiệm vụ mảng, Lịch tuần mảng và khóa nút nhạy cảm với quyền Hỗ trợ.",
      "files": [
        "assets/js/module-app.js"
      ],
      "inFlow": [
        "Đọc nhiệm vụ & lịch của mảng từ DataService"
      ],
      "outFlow": [
        "Cập nhật tiến độ việc, nộp minh chứng, thêm lịch tuần mảng"
      ]
    },
    "core-ds": {
      "layer": 2,
      "title": "data-service.js",
      "subtitle": "Trái tim Đồng bộ & Bộ nhớ đệm _cache",
      "badge": "Lõi Dữ liệu",
      "color": "cyan",
      "icon": "fa-microchip",
      "footer": "_cache • syncFromServer • _push",
      "desc": "Quản lý kết nối REST API tới Supabase, duy trì bộ nhớ đệm _cache trên trình duyệt, phân quyền đa mảng và đồng bộ bảng kv_store.",
      "files": [
        "assets/js/data-service.js"
      ],
      "inFlow": [
        "Nhận lệnh đọc/ghi từ tất cả các trang HTML và các plug-in chuyên môn"
      ],
      "outFlow": [
        "GET / POST upsert tới bảng kv_store trên Supabase"
      ]
    },
    "db-kv": {
      "layer": 4,
      "title": "Bảng lõi: kv_store",
      "subtitle": "Các khóa JSON dùng chung toàn Học viện",
      "badge": "PostgreSQL Lõi",
      "color": "emerald",
      "icon": "fa-database",
      "groupKey": "Lõi hệ thống",
      "footer": "Đang đếm bản ghi...",
      "desc": "Lưu trữ dữ liệu điều hành trung tâm dưới dạng cặp key-value JSONB (users, tasks, schedules, logs, notifs, notice, visits...).",
      "files": [
        "Bảng public.kv_store"
      ],
      "inFlow": [
        "DataService đọc khi tải trang và upsert khi có thay đổi"
      ],
      "outFlow": [
        "Trả dữ liệu đồng bộ cho Admin và toàn bộ các Bộ phận"
      ]
    }
  },
  "edges": [
    [
      "core-auth",
      "core-ds",
      "core",
      "Đọc users"
    ],
    [
      "core-admin",
      "core-ds",
      "core",
      "Đọc/Ghi toàn hệ thống"
    ],
    [
      "core-mod",
      "core-ds",
      "core",
      "Đọc/Ghi việc & lịch mảng"
    ],
    [
      "core-ds",
      "db-kv",
      "db",
      "REST API (_cache)"
    ]
  ],
  "modules": [],
  "discoveredCodeTables": [],
  "kvKeyLabels": {
    "users": "Tài khoản",
    "tasks": "Nhiệm vụ",
    "schedules": "Lịch tuần",
    "logs": "Nhật ký",
    "notifs": "Thông báo",
    "notice": "Bảng tin",
    "visits": "Truy cập"
  }
};
