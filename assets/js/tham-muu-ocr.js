/* ==========================================================================
   BỘ QUÉT OCR TIẾNG VIỆT & BÓC TÁCH VĂN BẢN HÀNH CHÍNH TỰ ĐỘNG
   File: assets/js/tham-muu-ocr.js
   ========================================================================== */

const ThamMuuOCR = {
    DOC_TYPE_PATTERNS: [
        { name: "Kế hoạch", code: "KH", regex: /\b(KẾ\s*HOẠCH|KE\s*HOACH)\b/i },
        { name: "Tờ trình", code: "TTr", regex: /\b(TỜ\s*TRÌNH|TO\s*TRINH)\b/i },
        { name: "Báo cáo", code: "BC", regex: /\b(BÁO\s*CÁO|BAO\s*CAO)\b/i },
        { name: "Thông báo", code: "TB", regex: /\b(THÔNG\s*BÁO|THONG\s*BAO)\b/i },
        { name: "Quyết định", code: "QĐ", regex: /\b(QUYẾT\s*ĐỊNH|QUYET\s*DINH)\b/i },
        { name: "Giấy mời", code: "GM", regex: /\b(GIẤY\s*MỜI|GIAY\s*MOI|THƯ\s*MỜI)\b/i },
        { name: "Nghị quyết", code: "NQ", regex: /\b(NGHỊ\s*QUYẾT|NGHI\s*QUYET)\b/i },
        { name: "Biên bản", code: "BB", regex: /\b(BIÊN\s*BẢN|BIEN\s*BAN)\b/i },
        { name: "Công văn", code: "CV", regex: /\b(CÔNG\s*VĂN|CONG\s*VAN|V\/v)\b/i }
    ],

    COMMITTEE_KEYWORDS: [
        { id: "cuoc-thi", regex: /cuộc\s*thi|hội\s*thi|giải\s*đấu|văn\s*nghệ|thể\s*thao|nghiên\s*cứu\s*khoa\s*học|bài\s*dự\s*thi/i },
        { id: "thi-dua", regex: /thi\s*đua|khen\s*thưởng|giấy\s*khen|bằng\s*khen|sinh\s*viên\s*5\s*tốt|chấm\s*điểm/i },
        { id: "to-chuc", regex: /đoàn\s*viên|chi\s*đoàn|kiện\s*toàn|kết\s*nạp\s*đảng|cán\s*bộ\s*đoàn|sổ\s*đoàn/i },
        { id: "hau-can", regex: /kinh\s*phí|dự\s*trù|hội\s*trường|khánh\s*tiết|cơ\s*sở\s*vật\s*chất|quà\s*tặng|hậu\s*cần/i },
        { id: "ky-thuat", regex: /âm\s*thanh|ánh\s*sáng|màn\s*hình\s*led|livestream|truyền\s*thông|fanpage|thiết\s*kế|backdrop|chụp\s*ảnh/i }
    ],

    async extractText(file, onProgress = () => {}) {
        const nameLower = (file.name || "").toLowerCase();
        const mime = (file.type || "").toLowerCase();

        // 1. Word (.docx)
        if (nameLower.endsWith(".docx")) {
            if (typeof mammoth === "undefined") {
                throw new Error("Chưa nạp thư viện đọc Word (mammoth.js).");
            }
            onProgress(35, "Đang đọc nội dung tệp Word (.docx)...");
            const buf = await file.arrayBuffer();
            const res = await mammoth.extractRawText({ arrayBuffer: buf });
            onProgress(100, "Đã trích xuất xong nội dung tệp Word.");
            return { text: (res.value || "").trim(), method: "Word (.docx)" };
        }

        // 2. PDF (Ưu tiên đọc lớp chữ nhanh; nếu là PDF scan ảnh -> tự chuyển sang OCR Tesseract)
        if (mime.includes("pdf") || nameLower.endsWith(".pdf")) {
            return await this._extractFromPDF(file, onProgress);
        }

        // 3. Ảnh chụp / Scan
        if (mime.startsWith("image/") || /\.(png|jpe?g|webp|bmp)$/.test(nameLower)) {
            onProgress(10, "Đang khởi động bộ nhận diện chữ tiếng Việt (OCR)...");
            const text = await this._runTesseract(file, (pct) => {
                onProgress(10 + Math.round(pct * 0.9), `Đang quét OCR ảnh scan (${pct}%)...`);
            });
            return { text: text.trim(), method: "OCR Ảnh tiếng Việt" };
        }

        throw new Error("Định dạng tệp này chưa hỗ trợ quét tự động (chỉ hỗ trợ PDF, Word .docx và Ảnh).");
    },

    async _extractFromPDF(file, onProgress) {
        const pdfjs = window.pdfjsLib || window["pdfjs-dist/build/pdf"];
        if (!pdfjs) {
            throw new Error("Chưa nạp thư viện PDF.js. Kiểm tra lại thẻ <script> trong modules/tham-muu.html.");
        }

        // Chỉ cấu hình worker ngoài khi chạy qua http/https và chưa nạp pdf.worker.min.js nội tuyến
        if (window.location.protocol.startsWith("http") && !globalThis.pdfjsWorker && pdfjs.GlobalWorkerOptions) {
            pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        }

        onProgress(15, "Đang mở tệp PDF...");
        const data = new Uint8Array(await file.arrayBuffer());
        const pdf = await pdfjs.getDocument({ data }).promise;
        const maxTextPages = Math.min(pdf.numPages, 6);
        let fullText = "";

        for (let p = 1; p <= maxTextPages; p++) {
            onProgress(15 + Math.round((p / maxTextPages) * 40), `Đang đọc trang ${p}/${maxTextPages}...`);
            const page = await pdf.getPage(p);
            const content = await page.getTextContent();
            fullText += this._rebuildPageLines(content.items) + "\n";
        }

        const meaningfulChars = fullText.replace(/\s+/g, "").length;
        if (meaningfulChars >= 45) {
            onProgress(100, `Đã đọc trực tiếp ${maxTextPages} trang PDF.`);
            return { text: fullText.trim(), method: `PDF văn bản (${maxTextPages} trang)` };
        }

        // PDF scan (không có lớp chữ) -> chuyển tối đa 3 trang đầu sang canvas để OCR tiếng Việt
        const maxOcrPages = Math.min(pdf.numPages, 3);
        let ocrResult = "";
        for (let p = 1; p <= maxOcrPages; p++) {
            const page = await pdf.getPage(p);
            const viewport = page.getViewport({ scale: 2.0 });
            const canvas = document.createElement("canvas");
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            const ctx = canvas.getContext("2d");
            await page.render({ canvasContext: ctx, viewport }).promise;

            const basePct = Math.round(((p - 1) / maxOcrPages) * 100);
            const pageText = await this._runTesseract(canvas, (pct) => {
                const totalPct = Math.min(99, basePct + Math.round(pct / maxOcrPages));
                onProgress(totalPct, `PDF dạng ảnh scan — đang OCR trang ${p}/${maxOcrPages} (${pct}%)...`);
            });
            ocrResult += pageText + "\n";
        }
        onProgress(100, `Đã hoàn tất OCR ${maxOcrPages} trang PDF scan.`);
        return { text: ocrResult.trim(), method: `OCR PDF scan (${maxOcrPages} trang)` };
    },

    _rebuildPageLines(items) {
        const lines = [];
        let curLine = [];
        let lastY = null;

        items.forEach(item => {
            const str = item.str || "";
            if (!str.trim()) return;
            const y = item.transform ? Math.round(item.transform[5]) : lastY;
            if (lastY !== null && Math.abs(y - lastY) > 5) {
                lines.push(curLine.join(" ").replace(/\s+/g, " ").trim());
                curLine = [];
            }
            curLine.push(str);
            lastY = y;
        });
        if (curLine.length) lines.push(curLine.join(" ").replace(/\s+/g, " ").trim());
        return lines.join("\n");
    },

    async _runTesseract(source, onPct) {
        if (typeof Tesseract === "undefined") {
            throw new Error("Chưa nạp thư viện Tesseract.js để quét ảnh scan.");
        }
        try {
            const res = await Tesseract.recognize(source, "vie", {
                logger: (m) => {
                    if (m.status === "recognizing text" && typeof m.progress === "number") {
                        onPct(Math.round(m.progress * 100));
                    }
                }
            });
            return res?.data?.text || "";
        } catch (err) {
            if (window.location.protocol === "file:") {
                throw new Error("Trình duyệt đang chặn OCR ảnh scan khi mở trực tiếp file:///. Đồng chí chạy qua Live Server trong VS Code hoặc đẩy lên qldht01.github.io để quét ảnh scan!");
            }
            throw err;
        }
    },

    // =========================================================================
    // BỘ PHÂN TÍCH & BÓC TÁCH TRƯỜNG DỮ LIỆU VĂN BẢN HÀNH CHÍNH VIỆT NAM
    // =========================================================================
    parseVietnameseDoc(rawText, fileName = "", category = "tham-muu") {
        const cleanText = (rawText || "").replace(/\r/g, "");
        const lines = cleanText.split("\n").map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean);
        const topSection = lines.slice(0, 25).join("\n");

        // 1. Số, ký hiệu văn bản (VD: Số: 15-KH/ĐTN hoặc Số 08/CV-ĐTN)
        let doc_code = "";
        const codeMatch = topSection.match(/Số\s*[:.;]?\s*([0-9]{1,4}\s*[-/]\s*[A-Za-zÀ-ỹĐđ0-9\-\/._]+)/i)
            || topSection.match(/Số\s*[:.;]?\s*([A-Za-z0-9\-]+\/[A-Za-zÀ-ỹĐđ0-9\-]+)/i);
        if (codeMatch) {
            doc_code = codeMatch[1].replace(/\s+/g, "").replace(/[.,;]+$/, "");
        }

        // 2. Loại văn bản (từ nội dung -> từ ký hiệu số -> từ tên tệp)
        let doc_type = this._detectDocType(topSection, doc_code, fileName);

        // 3. Ngày ban hành (từ dòng ngày tháng năm -> dự phòng từ tên tệp)
        let issue_date = this._extractIssueDate(topSection) || this._extractDateFromString(fileName);

        // 4. Trích yếu nội dung
        let title = this._extractTitle(lines, doc_type, fileName);

        // 5. Cơ quan ban hành / Nơi nhận
        let issuer_or_receiver = this._extractOrg(lines, category);

        // 6. Quét các đầu việc cần tổng hợp & Hạn xử lý
        const suggestedTasks = this._extractSuggestedTasks(lines, doc_type, title);
        const deadline = this._extractOverallDeadline(lines, suggestedTasks, issue_date);

        // 7. Gợi ý Túi hồ sơ (Tag)
        const folder_tag = this._suggestTag(title + " " + topSection);

        // 8. Tóm tắt ngắn gọn
        const summary = suggestedTasks.length > 0
            ? `OCR phát hiện ${suggestedTasks.length} nội dung/đầu việc cần theo dõi tổng hợp. ${suggestedTasks[0].title}`
            : (lines.find(l => l.length > 40 && !/CỘNG\s*HÒA|ĐỘC\s*LẬP/i.test(l)) || "").slice(0, 220);

        return {
            doc_code,
            doc_type,
            title,
            issuer_or_receiver,
            issue_date,
            deadline,
            folder_tag,
            summary,
            suggestedTasks
        };
    },

    _detectDocType(topSection, docCode, fileName) {
        // Ưu tiên đối chiếu theo mã số văn bản (VD: 12-KH/ĐTN -> Kế hoạch)
        if (docCode) {
            for (const item of this.DOC_TYPE_PATTERNS) {
                const codeRegex = new RegExp(`[-/]${item.code}(?:[-/]|$)`, "i");
                if (codeRegex.test(docCode)) return item.name;
            }
        }
        // Đối chiếu trong phần đầu văn bản
        for (const item of this.DOC_TYPE_PATTERNS) {
            if (item.regex.test(topSection)) return item.name;
        }
        // Dự phòng theo tên tệp
        for (const item of this.DOC_TYPE_PATTERNS) {
            if (item.regex.test(fileName)) return item.name;
        }
        return "Công văn";
    },

    _normalizeDate(d, m, y) {
        const day = parseInt(d, 10);
        const month = parseInt(m, 10);
        const year = parseInt(y, 10);
        if (year < 2020 || year > 2035 || month < 1 || month > 12 || day < 1 || day > 31) return "";
        return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    },

    _extractIssueDate(text) {
        const m1 = text.match(/ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})\s*năm\s*(20\d{2})/i);
        if (m1) return this._normalizeDate(m1[1], m1[2], m1[3]);
        const m2 = text.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
        if (m2) return this._normalizeDate(m2[1], m2[2], m2[3]);
        return "";
    },

    _extractDateFromString(str) {
        if (!str) return "";
        // Định dạng ngày-tháng-năm hoặc tháng-ngày-năm trong tên file (VD: 12-08-2026)
        const mISO = str.match(/\b(20\d{2})[\/\-_](\d{1,2})[\/\-_](\d{1,2})\b/);
        if (mISO) return this._normalizeDate(mISO[3], mISO[2], mISO[1]);
        const mDMY = str.match(/\b(\d{1,2})[\/\-_](\d{1,2})[\/\-_](20\d{2})\b/);
        if (mDMY) {
            const first = parseInt(mDMY[1], 10);
            const second = parseInt(mDMY[2], 10);
            // Nếu số thứ nhất > 12 chắc chắn là ngày/tháng; mặc định theo chuẩn Việt Nam DD-MM-YYYY
            if (first > 12) return this._normalizeDate(first, second, mDMY[3]);
            if (second > 12) return this._normalizeDate(second, first, mDMY[3]);
            return this._normalizeDate(first, second, mDMY[3]);
        }
        return "";
    },

    _extractTitle(lines, docType, fileName) {
        // Ưu tiên 1: Dòng "V/v ..." hoặc "Về việc ..."
        for (let i = 0; i < Math.min(lines.length, 25); i++) {
            const m = lines[i].match(/^(?:V\/v|Về\s*việc)\s*[:.]?\s*(.+)/i);
            if (m && m[1].length >= 6) {
                let t = m[1].trim();
                if (lines[i + 1] && lines[i + 1].length > 5 && !/^(Kính\s*gửi|Căn\s*cứ|Thực\s*hiện|Số\s*:)/i.test(lines[i + 1])) {
                    t += " " + lines[i + 1].trim();
                }
                return `${docType} ${t}`.replace(/\s+/g, " ").slice(0, 220);
            }
        }

        // Ưu tiên 2: Dòng ngay bên dưới tiêu đề lớn (KẾ HOẠCH / BÁO CÁO / THÔNG BÁO...)
        const typeObj = this.DOC_TYPE_PATTERNS.find(t => t.name === docType);
        if (typeObj) {
            for (let i = 0; i < Math.min(lines.length, 25); i++) {
                if (lines[i].length <= 35 && typeObj.regex.test(lines[i])) {
                    const sub = [];
                    for (let j = i + 1; j < Math.min(lines.length, i + 4); j++) {
                        if (/^(Kính\s*gửi|Căn\s*cứ|Thực\s*hiện|I\.|1\.|---)/i.test(lines[j])) break;
                        sub.push(lines[j]);
                        if (sub.join(" ").length > 110) break;
                    }
                    if (sub.length > 0) {
                        return `${docType} ${sub.join(" ")}`.replace(/\s+/g, " ").slice(0, 220);
                    }
                }
            }
        }

        // Dự phòng 3: Làm sạch tên tệp gốc (bỏ đuôi .pdf và cụm ngày giờ ở cuối)
        return fileName
            .replace(/\.[^.]+$/, "")
            .replace(/[\s_-]*\d{1,2}[-_]\d{1,2}[-_]\d{2,4}(?:[\s_-]+\d{1,2}[-_]\d{1,2}[-_]\d{1,2})?/g, "")
            .replace(/[_]+/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    },

    _extractOrg(lines, category) {
        if (category === "tham-muu") {
            // Ưu tiên Kính gửi hoặc Nơi nhận
            for (let i = 0; i < lines.length; i++) {
                const m = lines[i].match(/^(?:Kính\s*gửi|Nơi\s*nhận)\s*[:.]?\s*(.*)/i);
                if (m) {
                    const parts = [];
                    if (m[1]) parts.push(m[1].trim());
                    if (!m[1] && lines[i + 1]) parts.push(lines[i + 1].replace(/^[-•*]\s*/, "").trim());
                    if (parts.length) return parts.join(", ").slice(0, 140);
                }
            }
        } else {
            // Văn bản đến: Lấy tên cơ quan ban hành ở phần tiêu đề trái
            for (let i = 0; i < Math.min(lines.length, 10); i++) {
                const l = lines[i];
                if (/CỘNG\s*HÒA|ĐỘC\s*LẬP|Số\s*[:.]|ngày\s*\d/i.test(l)) continue;
                if (/BCH|BAN\s*CHẤP\s*HÀNH|ĐOÀN\s*TNCS|HỌC\s*VIỆN|BỘ\s*CÔNG\s*AN|TRUNG\s*ƯƠNG|LIÊN\s*CHI/i.test(l)) {
                    return l.slice(0, 120);
                }
            }
        }
        return "";
    },

    _extractSuggestedTasks(lines, docType, docTitle) {
        const actionRegex = /(tổng\s*hợp|gửi\s*báo\s*cáo|báo\s*cáo\s*kết\s*quả|lập\s*danh\s*sách|gửi\s*danh\s*sách|nộp\s*bài|nộp\s*hồ\s*sơ|đăng\s*ký\s*tham\s*gia|triển\s*khai|tổ\s*chức|chuẩn\s*bị|xây\s*dựng|tham\s*mưu|tuyên\s*truyền|chậm\s*nhất|trước\s*ngày|hạn\s*cuối|hạn\s*nộp|gửi\s*về)/i;
        const tasks = [];
        const seen = new Set();

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (line.length < 18 || line.length > 260) continue;
            if (/^(CỘNG\s*HÒA|ĐỘC\s*LẬP|Căn\s*cứ|Nơi\s*nhận|TM\.\s*BAN)/i.test(line)) continue;
            if (!actionRegex.test(line)) continue;

            const cleaned = line.replace(/^[-•*+\d.)\s]+/, "").trim();
            const key = cleaned.toLowerCase().slice(0, 40);
            if (cleaned.length < 12 || seen.has(key)) continue;
            seen.add(key);

            // Bắt ngày hạn ngay trong câu hoặc câu liền sau
            const contextStr = cleaned + " " + (lines[i + 1] || "");
            const taskDate = this._extractIssueDate(contextStr);

            // Gợi ý bộ phận phụ trách dựa theo từ khóa
            let committeeId = "tham-muu";
            for (const c of this.COMMITTEE_KEYWORDS) {
                if (c.regex.test(cleaned)) {
                    committeeId = c.id;
                    break;
                }
            }

            tasks.push({
                checked: true,
                title: cleaned.slice(0, 150),
                deadline: taskDate || "",
                committeeId
            });

            if (tasks.length >= 5) break;
        }

        // Nếu không tách được dòng riêng, gợi ý 1 đầu việc tổng hợp chung theo trích yếu văn bản
        if (tasks.length === 0 && docTitle) {
            tasks.push({
                checked: false,
                title: `Theo dõi, tổng hợp thực hiện: ${docTitle}`.slice(0, 150),
                deadline: "",
                committeeId: "tham-muu"
            });
        }
        return tasks;
    },

    _extractOverallDeadline(lines, suggestedTasks, issueDate) {
        const deadlineCue = /(trước\s*ngày|chậm\s*nhất|hạn\s*cuối|hạn\s*nộp|đến\s*hết\s*ngày|thời\s*hạn|gửi\s*về|nộp\s*về|hoàn\s*thành)/i;
        for (const l of lines) {
            if (deadlineCue.test(l)) {
                const d = this._extractIssueDate(l);
                if (d && d !== issueDate) return d;
            }
        }
        const fromTask = suggestedTasks.find(t => t.deadline && t.deadline !== issueDate);
        return fromTask ? fromTask.deadline : "";
    },

    _suggestTag(text) {
        const tags = [
            { tag: "Cuộc thi & Phong trào", regex: /cuộc\s*thi|hội\s*thi|thuốc\s*lá|tìm\s*hiểu/i },
            { tag: "Tháng Thanh niên", regex: /tháng\s*thanh\s*niên/i },
            { tag: "Chiến dịch Hè tình nguyện", regex: /tình\s*nguyện\s*hè|mùa\s*hè\s*xanh/i },
            { tag: "Đại hội & Hội nghị", regex: /đại\s*hội|hội\s*nghị|sơ\s*kết|tổng\s*kết/i },
            { tag: "Thi đua & Khen thưởng", regex: /thi\s*đua|khen\s*thưởng|sinh\s*viên\s*5\s*tốt/i },
            { tag: "Báo cáo định kỳ", regex: /báo\s*cáo\s*(tuần|tháng|quý|năm)/i }
        ];
        const hit = tags.find(t => t.regex.test(text));
        return hit ? hit.tag : "";
    }
};