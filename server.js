const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
    ensureDB();
    console.log(`He thong dang chay tren cong: ${PORT}`);
});

const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

app.use(express.json({ limit: "10mb" }));
app.use(express.static(__dirname)); // Phục vụ toàn bộ file HTML, CSS, JS, ảnh
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") return res.sendStatus(200);
    next();
});

// Dữ liệu sạch ban đầu (không còn dữ liệu giả định)
const CLEAN_DB = {
    users: [
        {
            id: "u-admin",
            username: "admin",
            password: "Admin@2026", // Đổi lại ngay sau lần đăng nhập đầu tiên
            fullName: "Văn phòng Đoàn Học viện (Admin)",
            rankTitle: "Quản trị hệ thống",
            role: "admin",
            committeeId: null,
            status: "active",
            email: "vanphongdoan@hvannd.edu.vn",
            createdAt: new Date().toISOString().slice(0, 10)
        }
    ],
    tasks: [],
    schedules: [],
    logs: [],
    notifs: [],
    notice: "Hệ thống Điều hành Văn phòng Đoàn TNCS Hồ Chí Minh Học viện ANND đã sẵn sàng vận hành.",
    visits: { today: 0, month: 0, total: 0, lastDate: new Date().toISOString().slice(0, 10) }
};

const ALLOWED_KEYS = ["users", "tasks", "schedules", "logs", "notifs", "notice", "visits"];

function ensureDB() {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(DB_FILE)) {
        fs.writeFileSync(DB_FILE, JSON.stringify(CLEAN_DB, null, 2), "utf8");
    }
}

function readDB() {
    ensureDB();
    return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function writeDB(db) {
    ensureDB();
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
}

// API 1: Lấy toàn bộ dữ liệu dùng chung khi mở trang
app.get("/api/all", (req, res) => {
    res.json(readDB());
});

// API 2: Lưu riêng từng mục (tasks, schedules, users...) tránh ghi đè chéo
app.post("/api/data/:key", (req, res) => {
    const { key } = req.params;
    if (!ALLOWED_KEYS.includes(key)) {
        return res.status(400).json({ error: "Khóa dữ liệu không hợp lệ" });
    }
    const db = readDB();
    db[key] = req.body.value;
    writeDB(db);
    res.json({ ok: true });
});

// Lắng nghe trên 0.0.0.0 để mọi máy trong mạng LAN đều truy cập được
app.listen(PORT, "0.0.0.0", () => {
    ensureDB();
    console.log(`He thong dang chay tai: http://localhost:${PORT}`);
});