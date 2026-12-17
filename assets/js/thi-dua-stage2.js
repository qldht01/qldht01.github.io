/* ==========================================================================
   BỘ PHẬN THI ĐUA, KHEN THƯỞNG - CHẶNG 2 (BẢN CHUẨN HÓA):
   - MỤC 3: PHÂN LOẠI RÈN LUYỆN ĐOÀN VIÊN & XẾP LOẠI CHI ĐOÀN CUỐI NĂM
   - MỤC 4: XÉT DUYỆT SINH VIÊN 5 TỐT • TẬP THỂ SV5T • SAO THÁNG GIÊNG • NHÀ GIÁO TRẺ TIÊU BIỂU
   File: assets/js/thi-dua-stage2.js
   ========================================================================== */

const ThiDuaStage2 = {
    ORG_RATINGS: [
        "Hoàn thành xuất sắc nhiệm vụ",
        "Hoàn thành tốt nhiệm vụ",
        "Hoàn thành nhiệm vụ",
        "Không hoàn thành nhiệm vụ"
    ],

    TITLE_LEVELS: [
        "Cấp Học viện",
        "Cấp Bộ Công an",
        "Cấp Trung ương"
    ],

    TITLE_STATUSES: [
        "Tiếp nhận",
        "Đang thẩm định",
        "Bổ sung minh chứng",
        "Đạt danh hiệu",
        "Chưa đạt"
    ],

    // Danh mục 4 khối danh hiệu xét duyệt
    TITLE_CATEGORIES: {
        "sv5t": {
            name: "Sinh viên 5 tốt",
            short: "SV5T",
            icon: "fa-star",
            refDoc: "Tiêu chuẩn bình xét danh hiệu Sinh viên 5 tốt",
            defaultLevel: "Cấp Bộ Công an",
            quotaNote: "Đối tượng: Sinh viên đào tạo hệ chính quy tập trung tại Học viện. Hệ thống tự đổi khung tiêu chuẩn theo Cấp Bộ hoặc Cấp Trung ương.",
            minBonusTW: 2
        },
        "sv5t-tap-the": {
            name: "Tập thể Sinh viên 5 tốt",
            short: "TT SV5T",
            icon: "fa-users-rays",
            refDoc: "Tiêu chuẩn bình xét danh hiệu Tập thể Sinh viên 5 tốt",
            defaultLevel: "Cấp Bộ Công an",
            quotaNote: "Đối tượng: Liên chi đoàn, Chi đoàn trực thuộc. Đạt đồng thời cả 05 tiêu chuẩn bắt buộc (≥ 30% SV đạt SV5T cấp Học viện và ≥ 01 SV cấp Bộ)."
        },
        "sao-thang-gieng": {
            name: "Giải thưởng Sao Tháng Giêng",
            short: "Sao Tháng Giêng",
            icon: "fa-sun",
            refDoc: "Tiêu chuẩn xét chọn Giải thưởng Sao Tháng Giêng",
            defaultLevel: "Cấp Trung ương",
            quotaNote: "Bắt buộc đạt đủ Rèn luyện (≥ 90đ, ≥ 2 năm CB Đoàn từ Bí thư CĐ, khen cấp trường) & Học tập (≥ 3,2/4 hoặc 8,0/10)."
        },
        "nha-giao-tre": {
            name: "Nhà giáo trẻ tiêu biểu",
            short: "Nhà giáo trẻ",
            icon: "fa-chalkboard-user",
            refDoc: "Tiêu chuẩn bình xét danh hiệu Nhà giáo trẻ tiêu biểu",
            defaultLevel: "Cấp Bộ Công an",
            maxQuota: 5,
            quotaNote: "Đối tượng: Giảng viên, giáo viên là đoàn viên thanh niên không quá 35 tuổi đang trực tiếp giảng dạy. Chỉ tiêu Học viện ANND (T01): tối đa 05 cá nhân."
        }
    },

    // Bộ tiêu chuẩn mặc định chuẩn hóa từng tiểu mục (group: 'required' | 'bonus' | 'dossier')
    DEFAULT_CRITERIA_MAP: {
        // 1A. SINH VIÊN 5 TỐT — CẤP HỌC VIỆN & CẤP BỘ
        "sv5t": [
            {
                key: "sv5t_bo_daoduc_bb", group: "required",
                label: "1a. Đạo đức tốt (Bắt buộc)",
                desc: "Điểm rèn luyện ≥ 8,5 điểm; không vi phạm pháp luật, quy định của Ngành và nội quy nhà trường.",
                evidence: "Bảng điểm rèn luyện năm học xét chọn & xác nhận không vi phạm kỷ luật."
            },
            {
                key: "sv5t_bo_daoduc_them", group: "required",
                label: "1b. Đạo đức tốt (Đạt thêm 01 tiêu chí)",
                desc: "Thành viên chính thức đội thi Mác – Lênin, TTHCM từ cấp trường trở lên; HOẶC Thanh niên tiêu biểu/tiên tiến, người tốt việc tốt, hành động dũng cảm được Đảng ủy/Lãnh đạo nhà trường hoặc các cấp biểu dương.",
                evidence: "QĐ thành lập đội thi hoặc Giấy khen/Giấy chứng nhận biểu dương."
            },
            {
                key: "sv5t_bo_hoctap_bb", group: "required",
                label: "2a. Học tập tốt (Bắt buộc)",
                desc: "Điểm trung bình chung học tập cả năm học đạt từ 8,5 trở lên.",
                evidence: "Bảng điểm học tập năm học xét chọn có xác nhận của nhà trường."
            },
            {
                key: "sv5t_bo_hoctap_them", group: "required",
                label: "2b. Học tập tốt (Đạt thêm 01 tiêu chí)",
                desc: "Đề tài NCKH SV (trừ khóa luận) đạt loại Tốt từ cấp trường trở lên; HOẶC bài đăng tạp chí chuyên ngành / tham luận kỷ yếu hội thảo cấp trường+; HOẶC sản phẩm sáng tạo có bằng sáng chế/xuất bản/giải cấp Bộ+; HOẶC đội tuyển học thuật cấp Bộ+; HOẶC giải ý tưởng sáng tạo cấp tỉnh+.",
                evidence: "Giấy chứng nhận NCKH, bài báo/kỷ yếu, QĐ đội tuyển hoặc giải thưởng."
            },
            {
                key: "sv5t_bo_theluc", group: "required",
                label: "3. Thể lực tốt (Đạt 01 trong 02 tiêu chí)",
                desc: "Đạt tiêu chuẩn rèn luyện thể lực theo quy định của Bộ; HOẶC tham gia và đạt giải trong các hoạt động thể thao từ cấp trường trở lên.",
                evidence: "Xác nhận đạt chuẩn rèn luyện thể lực hoặc Giấy chứng nhận giải thể thao cấp trường+."
            },
            {
                key: "sv5t_bo_tinhnguyen_ngay", group: "required",
                label: "4a. Tình nguyện tốt — Số ngày tham gia",
                desc: "Tham gia ít nhất 05 ngày tình nguyện trong năm học (tính cộng dồn thực tế: tiếp sức mùa thi, hiến máu, Chủ nhật xanh...).",
                evidence: "Giấy xác nhận tham gia hoạt động tình nguyện / Giấy chứng nhận hiến máu."
            },
            {
                key: "sv5t_bo_tinhnguyen_khen", group: "required",
                label: "4b. Tình nguyện tốt — Khen thưởng",
                desc: "Được khen thưởng từ cấp trường trở lên về hoạt động tình nguyện.",
                evidence: "Bản sao Giấy khen / Bằng khen về hoạt động tình nguyện cấp trường+."
            },
            {
                key: "sv5t_bo_hoinhap_ctxh", group: "required",
                label: "5a. Hội nhập tốt — CTXH & HĐ hội nhập",
                desc: "Hoàn thành ≥ 01 chương trình thực hành CTXH, '3 cùng'/'4 cùng' (hoặc khen thưởng tổng kết công tác Đoàn năm học liền kề cấp trường+) VÀ tham gia tích cực ≥ 01 hoạt động hội nhập quốc tế cấp trường+.",
                evidence: "Giấy xác nhận tham gia thực hành CTXH, hoạt động hội nhập hoặc Giấy khen Đoàn."
            },
            {
                key: "sv5t_bo_hoinhap_nn", group: "required",
                label: "5b. Hội nhập tốt — Trình độ Ngoại ngữ",
                desc: "Chứng chỉ tiếng Anh trình độ A2 (CEFR) / ngoại ngữ khác tương đương trở lên HOẶC tổng điểm các học phần ngoại ngữ (trừ NN chuyên ngành) tích lũy từ năm nhất ≥ 8,0. (SV chuyên ngành Ngoại ngữ áp dụng Ngoại ngữ 2).",
                evidence: "Bản sao chứng chỉ Ngoại ngữ (quy đổi theo TT 01/2014 & QĐ 66/2008) hoặc bảng điểm tích lũy NN."
            },
            {
                key: "sv5t_bo_hoinhap_them", group: "required",
                label: "5c. Hội nhập tốt (Đạt thêm 01 tiêu chí)",
                desc: "Tham gia ≥ 01 hoạt động giao lưu quốc tế cấp trường+ (Hội nghị, hội thảo, giao lưu SV quốc tế); HOẶC đạt giải chính thức cuộc thi kiến thức hội nhập / học thuật bằng ngoại ngữ từ cấp trường trở lên.",
                evidence: "Giấy chứng nhận tham gia giao lưu quốc tế hoặc giải thưởng cuộc thi."
            },
            // Hồ sơ đề nghị
            { key: "hs_sv5t_totrinh",   group: "dossier", label: "Hồ sơ (1): Tờ trình Đoàn Học viện", desc: "Có xác nhận của Đảng ủy, lãnh đạo Học viện." },
            { key: "hs_sv5t_trichngang", group: "dossier", label: "Hồ sơ (2): Trích ngang thành tích (Mẫu 1)", desc: "Có xác nhận của Đoàn Thanh niên và Đảng ủy, lãnh đạo Học viện." },
            { key: "hs_sv5t_minhchung",  group: "dossier", label: "Hồ sơ (3): Minh chứng thành tích (Mẫu 3)", desc: "Đủ bản sao minh chứng 5 tiêu chuẩn theo Mẫu 3." },
            { key: "hs_sv5t_anh",        group: "dossier", label: "Hồ sơ (4): 02 ảnh chân dung 4x6", desc: "Sử dụng quân phục thu đông, có mũ kê-pi." }
        ],

        // 1B. SINH VIÊN 5 TỐT — CẤP TRUNG ƯƠNG (đủ tiêu chuẩn bắt buộc + ≥ 02 tiêu chí đạt thêm)
        "sv5t-tw": [
            {
                key: "sv5t_tw_dk", group: "required",
                label: "0. Điều kiện tiên quyết",
                desc: "Đã đạt danh hiệu 'Sinh viên 5 tốt' cấp Bộ.",
                evidence: "Quyết định công nhận SV5T cấp Bộ."
            },
            {
                key: "sv5t_tw_daoduc_bb", group: "required",
                label: "1. Đạo đức tốt (Bắt buộc)",
                desc: "Điểm rèn luyện ≥ 9,0; không vi phạm pháp luật, quy định của Ngành và nội quy nhà trường.",
                evidence: "Bảng điểm rèn luyện (≥ 9,0) có xác nhận của Học viện."
            },
            {
                key: "sv5t_tw_hoctap_bb", group: "required",
                label: "2. Học tập tốt (Bắt buộc)",
                desc: "Điểm trung bình chung học tập cả năm học đạt từ 8,5 trở lên.",
                evidence: "Bảng điểm học tập cả năm học (≥ 8,5) có xác nhận của Học viện."
            },
            {
                key: "sv5t_tw_theluc_bb", group: "required",
                label: "3. Thể lực tốt (Bắt buộc)",
                desc: "Tham gia và đạt giải hoạt động thể thao cấp trường+ HOẶC tham gia hoạt động thể thao cấp Bộ/Trung ương (trường hợp miễn thực hành GDTC/QS/VT do bệnh mãn tính/khuyết tật/tai nạn phải có xác nhận của Nhà trường).",
                evidence: "Giấy chứng nhận giải thể thao cấp trường+ / tham gia cấp Bộ-TW hoặc giấy xác nhận miễn."
            },
            {
                key: "sv5t_tw_tinhnguyen_bb", group: "required",
                label: "4. Tình nguyện tốt (Bắt buộc)",
                desc: "Tham gia ít nhất 05 ngày tình nguyện/năm (tính cộng dồn theo số ngày thực tế).",
                evidence: "Xác nhận số ngày tình nguyện (≥ 05 ngày)."
            },
            {
                key: "sv5t_tw_hoinhap_bb", group: "required",
                label: "5. Hội nhập tốt (Bắt buộc)",
                desc: "Chứng chỉ tiếng Anh B2 (CEFR) / ngoại ngữ khác tương đương+ HOẶC tổng điểm học phần ngoại ngữ (trừ NN chuyên ngành) tích lũy ≥ 8,5 (SV chuyên ngành NN xét NN 2) VÀ tham gia ≥ 01 hoạt động giao lưu quốc tế.",
                evidence: "Chứng chỉ B2 / Bảng điểm NN ≥ 8,5 và minh chứng giao lưu quốc tế."
            },
            // 5 tiêu chí Đạt thêm (Yêu cầu đạt từ 02 tiêu chí trở lên)
            {
                key: "sv5t_tw_daoduc_them", group: "bonus",
                label: "Đạt thêm — Đạo đức tốt",
                desc: "Thanh niên tiêu biểu/tiên tiến, người tốt việc tốt, hành động dũng cảm được nhà trường+ biểu dương; HOẶC Đảng viên hoàn thành xuất sắc nhiệm vụ năm gần nhất (Đảng viên chính thức).",
                evidence: "Giấy khen/biểu dương hoặc xác nhận Đảng viên HTXSNV."
            },
            {
                key: "sv5t_tw_hoctap_them", group: "bonus",
                label: "Đạt thêm — Học tập tốt",
                desc: "Đề tài NCKH (trừ luận văn TN) đạt giải cấp Bộ+; HOẶC tác giả bài báo WoS/Scopus (Q1-Q2) / tác giả chính (Q3-Q4); HOẶC sản phẩm sáng tạo có bằng sáng chế/xuất bản/giải cấp Bộ+; HOẶC giải Ba+ học thuật/KHKT/khởi nghiệp cấp quốc gia/quốc tế.",
                evidence: "Giấy chứng nhận giải cấp Bộ+/Quốc gia/Quốc tế hoặc bài báo ISSN WoS/Scopus."
            },
            {
                key: "sv5t_tw_theluc_them", group: "bonus",
                label: "Đạt thêm — Thể lực tốt",
                desc: "Tham gia và đạt giải Ba trở lên trong các hoạt động thể thao từ cấp tỉnh trở lên.",
                evidence: "Giấy chứng nhận giải Ba+ thể thao từ cấp tỉnh trở lên."
            },
            {
                key: "sv5t_tw_tinhnguyen_them", group: "bonus",
                label: "Đạt thêm — Tình nguyện tốt",
                desc: "Sáng lập/đồng sáng lập dự án tình nguyện thiết thực (có nhận xét, giới thiệu từ đơn vị thụ hưởng); HOẶC được khen thưởng từ cấp Bộ trở lên về hoạt động tình nguyện.",
                evidence: "Xác nhận dự án tình nguyện của đơn vị thụ hưởng hoặc Bằng khen cấp Bộ+."
            },
            {
                key: "sv5t_tw_hoinhap_them", group: "bonus",
                label: "Đạt thêm — Hội nhập tốt",
                desc: "Thành viên BCN CLB/đội/nhóm ngoại ngữ thường xuyên tổ chức giao lưu; HOẶC giải Ba+ cuộc thi hội nhập/học thuật bằng ngoại ngữ cấp Bộ+; HOẶC chứng chỉ B1+ của ≥ 02 ngoại ngữ khác nhau (riêng tiếng Anh phải B2+).",
                evidence: "QĐ BCN CLB ngoại ngữ, giải thưởng cấp Bộ+ hoặc các chứng chỉ ngoại ngữ."
            },
            // Hồ sơ đề nghị
            { key: "hs_sv5t_tw_totrinh",    group: "dossier", label: "Hồ sơ (1): Tờ trình Đoàn Học viện", desc: "Có xác nhận của Đảng ủy, lãnh đạo Học viện." },
            { key: "hs_sv5t_tw_trichngang", group: "dossier", label: "Hồ sơ (2): Trích ngang thành tích (Mẫu 1)", desc: "Có xác nhận Đoàn Thanh niên và Đảng ủy, lãnh đạo Học viện." },
            { key: "hs_sv5t_tw_minhchung",  group: "dossier", label: "Hồ sơ (3): Minh chứng (Mẫu 3) & Bản mềm", desc: "Chuẩn bị bản mềm để đăng tải phần mềm tổng hợp của Ban Tổ chức." },
            { key: "hs_sv5t_tw_anh",        group: "dossier", label: "Hồ sơ (4): 02 ảnh chân dung 4x6", desc: "Sử dụng quân phục thu đông, có mũ kê-pi." }
        ],

        // 2. TẬP THỂ SINH VIÊN 5 TỐT CẤP BỘ
        "sv5t-tap-the": [
            {
                key: "tt_cap_hv", group: "required",
                label: "1. Đạt Tập thể SV5T cấp Học viện",
                desc: "Liên chi đoàn / Chi đoàn đã được công nhận danh hiệu 'Tập thể Sinh viên 5 tốt' cấp Học viện.",
                evidence: "Quyết định công nhận Tập thể SV5T cấp Học viện."
            },
            {
                key: "tt_100_thamgia", group: "required",
                label: "2. 100% sinh viên tham gia phong trào",
                desc: "100% sinh viên của tập thể đăng ký và tham gia phong trào 'Sinh viên 5 tốt'.",
                evidence: "Báo cáo tổng hợp / Danh sách 100% đoàn viên đăng ký tham gia phong trào SV5T."
            },
            {
                key: "tt_sv_cap_bo", group: "required",
                label: "3. Có ít nhất 01 SV đạt SV5T cấp Bộ",
                desc: "Tập thể có tối thiểu 01 sinh viên đạt danh hiệu 'Sinh viên 5 tốt' cấp Bộ.",
                evidence: "Danh sách trích ngang cá nhân thuộc tập thể đạt SV5T cấp Bộ."
            },
            {
                key: "tt_30_cap_hv", group: "required",
                label: "4. Ít nhất 30% SV đạt SV5T cấp Học viện",
                desc: "Tỷ lệ sinh viên đạt danh hiệu 'Sinh viên 5 tốt' cấp Học viện đạt từ 30% trở lên trên tổng quân số.",
                evidence: "Thống kê tỷ lệ (≥ 30%) kèm QĐ công nhận SV5T cấp Học viện."
            },
            {
                key: "tt_khong_vipham", group: "required",
                label: "5. Không có SV vi phạm kỷ luật",
                desc: "Không có sinh viên trong tập thể vi phạm pháp luật, quy định của Ngành, nội quy của nhà trường.",
                evidence: "Xác nhận không có vi phạm kỷ luật của đơn vị quản lý học viên."
            },
            { key: "hs_tt_totrinh",    group: "dossier", label: "Hồ sơ (1): Tờ trình Đoàn Học viện", desc: "Có xác nhận của Đảng ủy, lãnh đạo Học viện." },
            { key: "hs_tt_trichngang", group: "dossier", label: "Hồ sơ (2): Trích ngang tập thể (Mẫu 2)", desc: "Có xác nhận của Đoàn Thanh niên và Đảng ủy, lãnh đạo Học viện." },
            { key: "hs_tt_minhchung",  group: "dossier", label: "Hồ sơ (3): Minh chứng tập thể (Mẫu 4)", desc: "Tổng hợp minh chứng thành tích tập thể theo Mẫu 4." }
        ],

        // 3. GIẢI THƯỞNG SAO THÁNG GIÊNG
        "sao-thang-gieng": [
            {
                key: "stg_rl_diem", group: "required",
                label: "1a. Rèn luyện — Điểm rèn luyện ≥ 90 / Xuất sắc",
                desc: "Điểm rèn luyện đạt từ 90 điểm trở lên (thang 100 theo quy chế Bộ GD&ĐT); với trường đặc thù điểm quy đổi phải đạt loại Xuất sắc.",
                evidence: "Bảng điểm đánh giá kết quả rèn luyện năm học xét chọn có xác nhận của nhà trường."
            },
            {
                key: "stg_rl_chucvu", group: "required",
                label: "1b. Rèn luyện — Thâm niên & Chức vụ Cán bộ Đoàn/Hội",
                desc: "Có ít nhất 02 năm làm cán bộ Hội Sinh viên, cán bộ Đoàn Thanh niên; đang giữ chức vụ từ Bí thư Chi đoàn, Chi hội trưởng trở lên.",
                evidence: "Xác nhận của Hội Sinh viên (Đoàn Thanh niên trường) hoặc Quyết định công nhận liên quan."
            },
            {
                key: "stg_rl_khen", group: "required",
                label: "1c. Rèn luyện — Khen thưởng công tác Đoàn / Hội",
                desc: "Được khen thưởng từ cấp trường trở lên trong công tác Hội và phong trào sinh viên, công tác Đoàn và phong trào thanh niên trường học.",
                evidence: "Bản photo có công chứng Quyết định khen thưởng, Bằng khen, Giấy khen."
            },
            {
                key: "stg_hoctap", group: "required",
                label: "2. Học tập — ĐTBCHT ≥ 3,2/4 hoặc ≥ 8,0/10",
                desc: "ĐTBCHT năm học đạt ≥ 3,2/4 (tín chỉ) hoặc ≥ 8,0/10 (niên chế). Riêng SV dân tộc thiểu số, sinh sống tại miền núi, biên giới, hải đảo: ≥ 3,0/4 (tín chỉ) hoặc ≥ 7,5/10 (niên chế).",
                evidence: "Bảng điểm trung bình chung học tập năm học xét chọn có xác nhận của nhà trường."
            },
            // Tiêu chuẩn ưu tiên & Khen thưởng khác
            {
                key: "stg_ut_anqg", group: "bonus",
                label: "Ưu tiên 1: Bảo vệ ANQG, TTATXH & vì cộng đồng",
                desc: "Có thành tích đặc biệt xuất sắc trong giữ gìn, bảo vệ an ninh quốc gia, trật tự an toàn xã hội, trong hoạt động vì cộng đồng, được cơ quan nhà nước, các tổ chức xã hội ghi nhận.",
                evidence: "Xác nhận của Hội SV (Đoàn TN trường) hoặc bản photo công chứng giấy chứng nhận, khen thưởng (nếu có)."
            },
            {
                key: "stg_ut_khokhan", group: "bonus",
                label: "Ưu tiên 2: Hoàn cảnh đặc biệt khó khăn vượt khó",
                desc: "Sinh viên có hoàn cảnh đặc biệt khó khăn, nỗ lực vươn lên trong học tập, rèn luyện.",
                evidence: "Bản photo có công chứng giấy chứng nhận hoặc khen thưởng."
            },
            {
                key: "stg_ut_hocthuat", group: "bonus",
                label: "Ưu tiên 3: Giải Ba+ QG/QT hoặc NCKH giải Nhất trường+",
                desc: "Đạt giải Ba trở lên trong các cuộc thi học thuật cấp quốc gia, quốc tế; HOẶC có công trình nghiên cứu khoa học đạt giải Nhất cấp trường trở lên.",
                evidence: "Bản photo có công chứng giấy chứng nhận hoặc khen thưởng."
            },
            {
                key: "stg_kt_khac", group: "bonus",
                label: "4. Khen thưởng khác (BGH, UBND tỉnh/TP, Bộ...)",
                desc: "Khen thưởng của Ban Giám hiệu, UBND tỉnh/TP, Bộ, các danh hiệu và cuộc thi khác...",
                evidence: "Bản photo có công chứng Bằng khen, Giấy khen."
            }
        ],

        // 4. NHÀ GIÁO TRẺ TIÊU BIỂU CẤP BỘ
        "nha-giao-tre": [
            {
                key: "ngt_doituong", group: "required",
                label: "1. Đối tượng & Độ tuổi (≤ 35 tuổi)",
                desc: "Đoàn viên thanh niên là giảng viên, giáo viên có độ tuổi không quá 35 (tính đến năm xét chọn), đang trực tiếp giảng dạy tại Học viện.",
                evidence: "Xác nhận độ tuổi (≤ 35 tuổi) & vị trí trực tiếp giảng dạy."
            },
            {
                key: "ngt_chung", group: "required",
                label: "2. Tiêu chuẩn chung & Đạo đức nhà giáo",
                desc: "Tích cực học tập làm theo tư tưởng, đạo đức, phong cách Hồ Chí Minh; thực hiện tốt phong trào dạy tốt (Bộ GD&ĐT, Bộ CA); không vi phạm QĐ 16/2008/QĐ-BGDĐT về đạo đức nhà giáo.",
                evidence: "Nhận xét trong Báo cáo thành tích có xác nhận Đảng ủy, lãnh đạo Học viện."
            },
            {
                key: "ngt_dangvien", group: "required",
                label: "3. Chính trị, đạo đức — Đảng viên HTTNV+",
                desc: "Được công nhận là 'Đảng viên hoàn thành tốt nhiệm vụ' trở lên trong năm học xét chọn.",
                evidence: "Xác nhận xếp loại Đảng viên HTTNV trở lên năm học xét chọn."
            },
            {
                key: "ngt_cstt", group: "required",
                label: "4. Chuyên môn — Danh hiệu Chiến sĩ tiên tiến+",
                desc: "Đạt danh hiệu thi đua 'Chiến sĩ tiên tiến' trở lên năm học xét chọn.",
                evidence: "Bản sao Quyết định công nhận danh hiệu Chiến sĩ tiên tiến trở lên."
            },
            {
                key: "ngt_ngoaingu", group: "required",
                label: "5. Chuyên môn — Ngoại ngữ Bậc 4 (B2) trở lên",
                desc: "Ngoại ngữ Bậc 4 (B2) hoặc tương đương trở lên (TT 01/2014 & QĐ 66/2008 của Bộ GD&ĐT); có Văn bằng 2 về ngoại ngữ được chấp nhận cho tất cả đối tượng.",
                evidence: "Bản sao chứng chỉ B2 / IELTS / TOEIC / TOEFL quy đổi tương đương hoặc Văn bằng 2 ngoại ngữ."
            },
            {
                key: "ngt_nckh", group: "required",
                label: "6. Nghiên cứu, hướng dẫn SV NCKH & Đúng tiến độ",
                desc: "Đạt ≥ 01 tiêu chí: (a) Tác giả chính ≥ 01 bài báo tạp chí tính điểm HĐGSNN / ISI-SCOPUS / hội nghị QT có phản biện; (b) Trực tiếp hướng dẫn SV NCKH / KLTN / luận văn / luận án; (c) Biên soạn giáo trình/sách/tài liệu hoặc chủ trì ≥ 01 đề tài cấp trường+ đã nghiệm thu. Đảm bảo KHÔNG chậm tiến độ học tập, NCKH.",
                evidence: "Bản sao bài báo/giáo trình, QĐ nghiệm thu hoặc xác nhận hướng dẫn SV NCKH."
            },
            {
                key: "ngt_tinhnguyen", group: "required",
                label: "7. Phong trào — ≥ 02 hoạt động tình nguyện",
                desc: "Trực tiếp tham gia, tổ chức 02 hoạt động tình nguyện trở lên trong năm học (ưu tiên có khen thưởng công tác Đoàn từ cấp trường trở lên).",
                evidence: "Xác nhận tham gia/tổ chức ≥ 02 hoạt động tình nguyện hoặc Giấy khen Đoàn."
            },
            // Tiêu chí ưu tiên
            {
                key: "ngt_ut_bac", group: "bonus",
                label: "Ưu tiên 1: Gương làm theo lời Bác / Sáu điều / 'Ba nhất'",
                desc: "Thanh niên tiên tiến làm theo lời Bác hoặc gương điển hình thực hiện Sáu điều Bác Hồ dạy CAND, phong trào thi đua 'Ba nhất'.",
                evidence: "Giấy chứng nhận / Biểu dương của đơn vị hoặc các cấp."
            },
            {
                key: "ngt_ut_kiemnhiem", group: "bonus",
                label: "Ưu tiên 2: Đang kiêm nhiệm công tác Đoàn",
                desc: "Đang kiêm nhiệm chức vụ trong BCH Đoàn các cấp hoặc được khen thưởng công tác Đoàn cấp trường+.",
                evidence: "Quyết định công nhận chức vụ kiêm nhiệm / Giấy khen Đoàn."
            },
            {
                key: "ngt_ut_bobannganh", group: "bonus",
                label: "Ưu tiên 3: Khen thưởng Bộ/Ban/Ngành giảng dạy & NCKH",
                desc: "Được các bộ, ban, ngành khen thưởng vì có thành tích xuất sắc trong công tác giảng dạy, nghiên cứu khoa học.",
                evidence: "Bản sao Bằng khen cấp Bộ/Ban/Ngành."
            },
            {
                key: "ngt_ut_sangkien", group: "bonus",
                label: "Ưu tiên 4: Sáng kiến dạy học / Chuyển đổi số / Sáng chế",
                desc: "Có sáng kiến đổi mới phương pháp dạy học, chuyển đổi số hoặc sáng chế công cụ dạy học (có xác nhận nhà trường), hoặc thành tích tiêu biểu khác.",
                evidence: "Giấy xác nhận sáng kiến / chuyển đổi số của Học viện."
            },
            // Hồ sơ đề nghị
            { key: "hs_ngt_totrinh",    group: "dossier", label: "Hồ sơ (1): Tờ trình Đoàn Học viện", desc: "Có xác nhận của Đảng ủy, lãnh đạo Học viện." },
            { key: "hs_ngt_baocao",     group: "dossier", label: "Hồ sơ (2): Báo cáo thành tích cá nhân", desc: "Theo mẫu gửi kèm, có xác nhận của Đảng ủy, lãnh đạo Học viện." },
            { key: "hs_ngt_trichngang", group: "dossier", label: "Hồ sơ (3): Trích ngang thành tích", desc: "Bản tổng hợp trích ngang thành tích cá nhân." },
            { key: "hs_ngt_minhchung",  group: "dossier", label: "Hồ sơ (4): Bản sao Bằng khen, Giấy khen, chứng nhận", desc: "Đủ bản sao chứng nhận thành tích, B2, NCKH..." },
            { key: "hs_ngt_anh",        group: "dossier", label: "Hồ sơ (5): 02 ảnh chân dung 4x6", desc: "Sử dụng quân phục thu đông, có mũ kê-pi." }
        ]
    },

    // Dữ liệu runtime
    classifications: [],
    deletedClassifications: [],
    nominations: [],
    deletedNominations: [],
    criteriaMap: {},
    orgUnitsCache: [],

    // Trạng thái lọc, sắp xếp & phân trang mục Phân loại
    classYear: "2025 - 2026",
    classGroupFilter: "all",
    classRatingFilter: "all",
    classDataFilter: "all",
    classSearch: "",
    classSort: { key: "unit_name", dir: "asc" },
    classPage: 1,
    classPageSize: 20,
    selectedClassIds: new Set(),

    // Trạng thái lọc, sắp xếp & phân trang mục Danh hiệu
    titleCategory: "sv5t",
    titleYear: "2025 - 2026",
    titleLevelFilter: "all",
    titleStatusFilter: "all",
    titleProgFilter: "all",
    titleUnitFilter: "all",
    titleSearch: "",
    titleSort: { key: "achieved", dir: "desc" },
    titlePage: 1,
    titlePageSize: 20,
    selectedTitleIds: new Set(),

    // Trạng thái lọc, chọn & phân trang Thùng rác (Phân loại & Danh hiệu)
    trashTypeFilter: "all",
    trashSearch: "",
    trashPage: 1,
    trashPageSize: 20,
    selectedTrashKeys: new Set(),

    // Biến tạm hộp thoại
    _editingEvidence: [],
    _editingCriteriaItems: [],
    _editingCriteriaStorageKey: "sv5t",
    _importMode: "classify",
    _importPreview: [],
    _installed: false,

    // =========================================================================
    // 1. TIỆN ÍCH CHUNG & KẾT NỐI SUPABASE ĐỘC LẬP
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

    async _req(path, opts = {}) {
        if (typeof ThiDuaService !== "undefined" && typeof ThiDuaService._request === "function") {
            return await ThiDuaService._request(path, opts);
        }
        const base = (typeof DataService !== "undefined" && DataService._sbUrl) || "";
        const key = (typeof DataService !== "undefined" && DataService._sbKey) || "";
        if (!base || !key) throw new Error("Thiếu cấu hình kết nối Supabase trong DataService.");
        const res = await fetch(`${base}/rest/v1/${path}`, {
            ...opts,
            headers: {
                "apikey": key,
                "Authorization": `Bearer ${key}`,
                "Content-Type": "application/json",
                ...(opts.headers || {})
            }
        });
        if (!res.ok) {
            const txt = await res.text();
            throw new Error(`Supabase (${res.status}): ${txt}`);
        }
        const text = await res.text();
        return text ? JSON.parse(text) : null;
    },

    async uploadEvidenceFile(file) {
        const base = (typeof DataService !== "undefined" && DataService._sbUrl) || "";
        const key = (typeof DataService !== "undefined" && DataService._sbKey) || "";
        if (!base || !key) throw new Error("Không tìm thấy cấu hình Supabase Storage.");

        const safeName = file.name.replace(/[^\w.-]+/g, "_");
        const path = `titles/${Date.now()}_${safeName}`;
        const res = await fetch(`${base}/storage/v1/object/thi-dua-docs/${encodeURIComponent(path).replace(/%2F/g, "/")}`, {
            method: "POST",
            headers: {
                "apikey": key,
                "Authorization": `Bearer ${key}`,
                "x-upsert": "true",
                "Content-Type": file.type || "application/octet-stream"
            },
            body: file
        });
        if (!res.ok) {
            const txt = await res.text();
            throw new Error(`Lỗi tải minh chứng (${res.status}): ${txt}`);
        }
        return {
            name: file.name,
            path,
            type: file.type || "",
            size: file.size || 0,
            url: `${base}/storage/v1/object/public/thi-dua-docs/${path}`,
            uploaded_at: new Date().toISOString()
        };
    },

    // =========================================================================
    // 2. BỘ PHÂN TÍCH TIÊU CHUẨN CHUẨN HÓA (BẮT BUỘC / ƯU TIÊN / HỒ SƠ GIẤY)
    // =========================================================================
    resolveCriteriaKey(catKey, levelTarget = "") {
        if (catKey === "sv5t" && levelTarget === "Cấp Trung ương") return "sv5t-tw";
        return catKey;
    },

    getCriteriaFor(catKey, levelTarget = "") {
        const storageKey = this.resolveCriteriaKey(catKey, levelTarget);
        const custom = this.criteriaMap[storageKey];
        if (custom && Array.isArray(custom.criteria_items) && custom.criteria_items.length > 0) {
            return custom.criteria_items.map(it => ({ group: "required", ...it }));
        }
        return (this.DEFAULT_CRITERIA_MAP[storageKey] || this.DEFAULT_CRITERIA_MAP["sv5t"]).map(it => ({ group: "required", ...it }));
    },

    getCriteriaProgress(nom) {
        const items = this.getCriteriaFor(nom.category_key, nom.level_target);
        const checks = nom.criteria_checks || {};

        const reqItems = items.filter(it => (it.group || "required") === "required");
        const bonusItems = items.filter(it => it.group === "bonus");
        const dossierItems = items.filter(it => it.group === "dossier");

        let reqMet = 0;
        const missingReq = [];
        reqItems.forEach(it => {
            if (checks[it.key]) reqMet++;
            else missingReq.push(it.label);
        });

        let bonusMet = 0;
        bonusItems.forEach(it => { if (checks[it.key]) bonusMet++; });

        let dossierMet = 0;
        const missingDossier = [];
        dossierItems.forEach(it => {
            if (checks[it.key]) dossierMet++;
            else missingDossier.push(it.label);
        });

        // SV5T Cấp Trung ương bắt buộc đạt đủ tiêu chí cứng VÀ đạt thêm từ 02 tiêu chí trở lên
        const minBonusRequired = (nom.category_key === "sv5t" && nom.level_target === "Cấp Trung ương") ? 2 : 0;
        const bonusOk = bonusMet >= minBonusRequired;
        const isFull = reqItems.length > 0 && reqMet === reqItems.length && bonusOk;

        const missing = [...missingReq];
        if (!bonusOk) {
            missing.push(`Cần thêm ${minBonusRequired - bonusMet} tiêu chí đạt thêm (hiện ${bonusMet}/${minBonusRequired})`);
        }

        return {
            met: reqMet,
            total: reqItems.length,
            bonusMet,
            bonusTotal: bonusItems.length,
            minBonusRequired,
            dossierMet,
            dossierTotal: dossierItems.length,
            isFull,
            isDossierFull: dossierItems.length === 0 || dossierMet === dossierItems.length,
            missing,
            missingDossier
        };
    },

    // =========================================================================
    // 3. TẢI & ĐỒNG BỘ DỮ LIỆU CHẶNG 2 (LIÊN THÔNG QUÂN SỐ & QĐ TỪ TỔ CHỨC)
    // =========================================================================
    _orgGroupLabel(orgType) {
        const map = {
            "lien-chi-doan": "Liên chi đoàn",
            "chi-doan-hv": "Chi đoàn Học viên",
            "chi-doan-cb": "Chi đoàn Cán bộ",
            "clb": "CLB trực thuộc"
        };
        return map[orgType] || "Chi đoàn Học viên";
    },

    _findLiveOrgForClass(row) {
        if (!row || !this.orgUnitsCache.length) return null;
        if (row.unit_id) {
            const byId = this.orgUnitsCache.find(u => u.id === row.unit_id);
            if (byId) return byId;
        }
        const key = this._norm(row.unit_name);
        const stripPrefix = s => this._norm(s)
            .replace(/^(chi doan|lien chi doan|lcd|clb|cau lac bo)\s+/i, "")
            .trim();
        const sKey = stripPrefix(row.unit_name);
        return this.orgUnitsCache.find(u => this._norm(u.name) === key)
            || (sKey ? this.orgUnitsCache.find(u => stripPrefix(u.name) === sKey) : null)
            || null;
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

    _renderPaginationBar({ total, startIdx, endIdx, page, totalPages, pageSize, unitLabel, onPageChangeFn, onSizeChangeFn }) {
        const sizes = [10, 20, 50, 100, "all"];
        return `
        <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-slate-50 border-t border-slate-200 text-xs">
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

    async loadStage2Data() {
        try {
            const [allClass, allCrit, allNom, orgs] = await Promise.all([
                this._req("td_year_classifications?select=*&order=school_year.desc,unit_name.asc"),
                this._req("td_title_criteria?select=*"),
                this._req("td_title_nominations?select=*&order=created_at.desc"),
                this.fetchOrgUnitsFromToChuc()
            ]);

            this.orgUnitsCache = orgs || [];
            this.classifications = (allClass || []).filter(x => !x.deleted_at);
            this.deletedClassifications = (allClass || []).filter(x => !!x.deleted_at);

            this.nominations = (allNom || []).filter(x => !x.deleted_at);
            this.deletedNominations = (allNom || []).filter(x => !!x.deleted_at);

            this.criteriaMap = {};
            (allCrit || []).forEach(c => { this.criteriaMap[c.category_key] = c; });

            // Tự động liên thông quân số từ Tổ chức cán bộ sang các đơn vị đang để 0
            const backfillTasks = [];
            this.classifications.forEach(row => {
                const liveOrg = this._findLiveOrgForClass(row);
                const liveCount = parseInt(liveOrg?.member_count, 10) || 0;
                if (liveOrg && (parseInt(row.total_members, 10) || 0) === 0 && liveCount > 0) {
                    row.total_members = liveCount;
                    if (!row.unit_id) row.unit_id = liveOrg.id;
                    backfillTasks.push(
                        this._req(`td_year_classifications?id=eq.${encodeURIComponent(row.id)}`, {
                            method: "PATCH",
                            headers: { "Prefer": "return=minimal" },
                            body: JSON.stringify({
                                unit_id: liveOrg.id,
                                total_members: liveCount,
                                updated_at: new Date().toISOString()
                            })
                        }).catch(() => {})
                    );
                }
            });
            if (backfillTasks.length) {
                Promise.allSettled(backfillTasks);
            }
        } catch (err) {
            console.warn("Chưa tải được dữ liệu Phân loại & Danh hiệu:", err.message);
        }
    },

    async fetchOrgUnitsFromToChuc() {
        try {
            const rows = (await this._req("tc_org_units?select=*&deleted_at=is.null&order=org_type.asc,name.asc")) || [];
            return rows.filter(u => !/giải thể|ngừng/i.test(String(u.status || "")));
        } catch (err) {
            console.error("Không đọc được bảng tc_org_units từ Tổ chức cán bộ:", err);
            return [];
        }
    },

    // =========================================================================
    // 4. MỤC 3: PHÂN LOẠI RÈN LUYỆN ĐV & XẾP LOẠI CHI ĐOÀN CUỐI NĂM
    // =========================================================================
    getFilteredClassifications() {
        const q = this._norm(this.classSearch);
        let list = this.classifications.filter(c => {
            if (this.classYear !== "all" && c.school_year !== this.classYear) return false;
            if (this.classGroupFilter !== "all" && (c.unit_group || "") !== this.classGroupFilter) return false;
            if (this.classRatingFilter !== "all" && c.org_rating !== this.classRatingFilter) return false;
            if (this.classDataFilter !== "all") {
                const mem = parseInt(c.total_members, 10) || 0;
                const sumRow = (c.count_xs || 0) + (c.count_kha || 0) + (c.count_tb || 0) + (c.count_yeu || 0);
                if (this.classDataFilter === "has-mem" && mem <= 0) return false;
                if (this.classDataFilter === "no-mem" && mem > 0) return false;
                if (this.classDataFilter === "mismatch" && !(mem > 0 && sumRow !== mem)) return false;
                if (this.classDataFilter === "award" && !c.recommend_award) return false;
                if (this.classDataFilter === "violation" && !c.discipline_violation) return false;
            }
            if (q && !this._norm(`${c.unit_name} ${c.unit_group} ${c.org_rating} ${c.note}`).includes(q)) return false;
            return true;
        });

        const { key, dir } = this.classSort;
        const mul = dir === "asc" ? 1 : -1;
        list.sort((a, b) => {
            if (key === "unit_name") return this._cmpStr(a.unit_name, b.unit_name) * mul;
            if (key === "unit_group") return this._cmpStr(a.unit_group, b.unit_group) * mul;
            if (key === "total_members") return ((a.total_members || 0) - (b.total_members || 0)) * mul;
            if (key === "count_xs") return ((a.count_xs || 0) - (b.count_xs || 0)) * mul;
            if (key === "count_kha") return ((a.count_kha || 0) - (b.count_kha || 0)) * mul;
            if (key === "count_tb") return ((a.count_tb || 0) - (b.count_tb || 0)) * mul;
            if (key === "count_yeu") return ((a.count_yeu || 0) - (b.count_yeu || 0)) * mul;
            if (key === "pct_xs") {
                const pa = a.total_members > 0 ? a.count_xs / a.total_members : 0;
                const pb = b.total_members > 0 ? b.count_xs / b.total_members : 0;
                return (pa - pb) * mul;
            }
            if (key === "org_rating") {
                return (this.ORG_RATINGS.indexOf(a.org_rating) - this.ORG_RATINGS.indexOf(b.org_rating)) * mul;
            }
            return 0;
        });
        return list;
    },

    toggleClassSort(key) {
        if (this.classSort.key === key) {
            this.classSort.dir = this.classSort.dir === "asc" ? "desc" : "asc";
        } else {
            this.classSort = { key, dir: key === "unit_name" ? "asc" : "desc" };
        }
        this.classPage = 1;
        this.renderActiveStage2Tab();
    },

    setClassPage(p) {
        this.classPage = p;
        this.renderActiveStage2Tab();
    },

    setClassPageSize(sz) {
        this.classPageSize = sz === "all" ? "all" : (parseInt(sz, 10) || 20);
        this.classPage = 1;
        this.renderActiveStage2Tab();
    },

    resetClassFilters() {
        this.classGroupFilter = "all";
        this.classRatingFilter = "all";
        this.classDataFilter = "all";
        this.classSearch = "";
        this.classPage = 1;
        this.renderActiveStage2Tab();
    },

    _sortIcon(state, key) {
        if (state.key !== key) return `<i class="fa-solid fa-sort text-slate-300 text-[10px] ml-1"></i>`;
        return state.dir === "asc"
            ? `<i class="fa-solid fa-sort-up text-amber-600 text-[10px] ml-1"></i>`
            : `<i class="fa-solid fa-sort-down text-amber-600 text-[10px] ml-1"></i>`;
    },

    renderClassifyTab(container) {
        const years = [...new Set(["2026 - 2027", "2025 - 2026", "2024 - 2025", ...this.classifications.map(x => x.school_year)])].filter(Boolean);
        const groups = [...new Set(["Liên chi đoàn", "Chi đoàn Học viên", "Chi đoàn Cán bộ", "CLB trực thuộc", ...this.classifications.map(x => x.unit_group).filter(Boolean)])];
        const list = this.getFilteredClassifications();
        const pg = this._paginate(list, this.classPage, this.classPageSize);
        this.classPage = pg.page;

        const sumMem = list.reduce((s, r) => s + (r.total_members || 0), 0);
        const sumXS = list.reduce((s, r) => s + (r.count_xs || 0), 0);
        const sumKha = list.reduce((s, r) => s + (r.count_kha || 0), 0);
        const sumTB = list.reduce((s, r) => s + (r.count_tb || 0), 0);
        const sumYeu = list.reduce((s, r) => s + (r.count_yeu || 0), 0);
        const pctXS = sumMem > 0 ? ((sumXS * 100) / sumMem).toFixed(1) : "0.0";
        const countHTXS = list.filter(r => r.org_rating === "Hoàn thành xuất sắc nhiệm vụ").length;

        // Đếm số đơn vị có quân số thay đổi bên Tổ chức để nhắc đồng bộ
        const orgDriftCount = list.filter(r => {
            const live = this._findLiveOrgForClass(r);
            const liveMem = parseInt(live?.member_count, 10) || 0;
            return live && liveMem > 0 && liveMem !== (parseInt(r.total_members, 10) || 0);
        }).length;

        const hasActiveFilter = this.classGroupFilter !== "all" || this.classRatingFilter !== "all" || this.classDataFilter !== "all" || !!this.classSearch.trim();
        const allPageSelected = pg.items.length > 0 && pg.items.every(r => this.selectedClassIds.has(r.id));
        const selectedCount = [...this.selectedClassIds].filter(id => list.some(r => r.id === id)).length;

        const ratingBadge = (rating) => {
            if (rating === "Hoàn thành xuất sắc nhiệm vụ") return "bg-emerald-50 text-emerald-700 border-emerald-200";
            if (rating === "Hoàn thành tốt nhiệm vụ") return "bg-blue-50 text-blue-700 border-blue-200";
            if (rating === "Hoàn thành nhiệm vụ") return "bg-amber-50 text-amber-800 border-amber-200";
            return "bg-rose-50 text-rose-700 border-rose-200";
        };

        const rowsHtml = pg.items.length === 0
            ? `<tr><td colspan="11" class="py-12 text-center text-xs text-slate-400">
                <i class="fa-solid fa-clipboard-check text-2xl text-slate-300 mb-2 block"></i>
                ${hasActiveFilter
                    ? `Không tìm thấy đơn vị nào khớp bộ lọc hiện tại. <button onclick="ThiDuaStage2.resetClassFilters()" class="underline font-bold text-[#005BAA] ml-1">Xóa bộ lọc</button>`
                    : `Chưa có dữ liệu phân loại cho năm học <strong>${this.esc(this.classYear)}</strong>.<br>Bấm <strong>Đồng bộ Tổ chức</strong> để kéo tự động các Chi đoàn/LCĐ hoặc bấm <strong>Nhập File</strong>.`}
               </td></tr>`
            : pg.items.map(r => {
                const sumRow = (r.count_xs || 0) + (r.count_kha || 0) + (r.count_tb || 0) + (r.count_yeu || 0);
                const mismatch = r.total_members > 0 && sumRow !== r.total_members;
                const rPctXS = r.total_members > 0 ? ((r.count_xs * 100) / r.total_members).toFixed(1) : "0.0";
                const checked = this.selectedClassIds.has(r.id);
                const liveOrg = this._findLiveOrgForClass(r);
                const liveMem = parseInt(liveOrg?.member_count, 10) || 0;
                const liveDec = (liveOrg?.decision_no || "").trim();
                const hasLiveDrift = liveOrg && liveMem > 0 && liveMem !== (parseInt(r.total_members, 10) || 0);

                return `
                <tr class="border-b border-slate-100 hover:bg-amber-50/40 transition ${checked ? "bg-amber-50/60" : ""}">
                    <td class="py-2.5 px-2.5 text-center">
                        <input type="checkbox" ${checked ? "checked" : ""} onchange="ThiDuaStage2.toggleSelectClass('${r.id}', this.checked)" class="w-3.5 h-3.5 accent-amber-600 cursor-pointer">
                    </td>
                    <td class="py-2.5 px-2.5">
                        <div class="font-extrabold text-xs text-slate-800">${this.esc(r.unit_name)}</div>
                        <div class="text-[10.5px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span>${this.esc(r.unit_group || "Chi đoàn")}</span>
                            ${liveDec ? `<span class="text-teal-700 font-semibold bg-teal-50 px-1.5 rounded border border-teal-200" title="Số QĐ gần nhất bên Tổ chức cán bộ">QĐ: ${this.esc(liveDec)}</span>` : ""}
                            ${r.discipline_violation ? `<span class="text-rose-600 font-bold"><i class="fa-solid fa-triangle-exclamation mr-0.5"></i>Có vi phạm</span>` : ""}
                            ${r.recommend_award ? `<span class="text-amber-700 font-bold bg-amber-100 px-1.5 rounded">Đề nghị khen</span>` : ""}
                        </div>
                    </td>
                    <td class="py-2.5 px-2 text-center font-black text-xs text-slate-700">
                        ${r.total_members}
                        ${mismatch ? `<div class="text-[9.5px] text-rose-600 font-bold" title="Tổng XS+Khá+TB+Yếu (${sumRow}) chưa khớp Quân số (${r.total_members})">Lệch (${sumRow})</div>` : ""}
                        ${hasLiveDrift ? `<div class="text-[9.5px] text-[#005BAA] font-bold" title="Quân số mới bên Tổ chức cán bộ là ${liveMem} ĐV — bấm Đồng bộ Tổ chức để cập nhật">Tổ chức: ${liveMem}</div>` : ""}
                    </td>
                    <td class="py-2.5 px-2 text-center font-bold text-xs text-emerald-700">${r.count_xs}</td>
                    <td class="py-2.5 px-2 text-center font-bold text-xs text-blue-700">${r.count_kha}</td>
                    <td class="py-2.5 px-2 text-center font-semibold text-xs text-amber-700">${r.count_tb}</td>
                    <td class="py-2.5 px-2 text-center font-semibold text-xs ${r.count_yeu > 0 ? "text-rose-600" : "text-slate-400"}">${r.count_yeu}</td>
                    <td class="py-2.5 px-2 text-center">
                        <span class="px-2 py-0.5 rounded-full text-[11px] font-black bg-emerald-50 text-emerald-700">${rPctXS}%</span>
                    </td>
                    <td class="py-2.5 px-2.5">
                        <span class="inline-block px-2 py-0.5 rounded-full text-[10.5px] font-extrabold border ${ratingBadge(r.org_rating)}">${this.esc(r.org_rating)}</span>
                    </td>
                    <td class="py-2.5 px-2 text-[11px] text-slate-500 max-w-[140px] truncate" title="${this.esc(r.note)}">${this.esc(r.note || "—")}</td>
                    <td class="py-2.5 px-2 text-right whitespace-nowrap">
                        <button onclick="ThiDuaStage2.pushClassToAward('${r.id}')" title="Chuyển tập thể sang mục Đợt & Hồ sơ Khen thưởng" class="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"><i class="fa-solid fa-medal"></i></button>
                        <button onclick="ThiDuaStage2.openClassifyModal('${r.id}')" title="Chỉnh sửa phân loại" class="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"><i class="fa-solid fa-pen-to-square"></i></button>
                        <button onclick="ThiDuaStage2.softDeleteClass(['${r.id}'])" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>`;
            }).join("");

        container.innerHTML = `
        <div class="space-y-4">
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3">
                    <div class="text-[10.5px] font-bold text-slate-500 uppercase">Đơn vị đã phân loại</div>
                    <div class="text-xl font-black text-slate-800 mt-1">${list.length} <span class="text-xs font-semibold text-emerald-700">(${countHTXS} HTXSNV)</span></div>
                </div>
                <div class="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3">
                    <div class="text-[10.5px] font-bold text-emerald-700 uppercase">ĐV Xuất sắc / Tổng ĐV</div>
                    <div class="text-xl font-black text-emerald-700 mt-1">${sumXS.toLocaleString("vi-VN")} <span class="text-xs font-bold">/ ${sumMem.toLocaleString("vi-VN")} (${pctXS}%)</span></div>
                </div>
                <div class="bg-blue-50/70 border border-blue-200 rounded-2xl p-3">
                    <div class="text-[10.5px] font-bold text-blue-700 uppercase">Khá • Trung bình • Yếu</div>
                    <div class="text-sm font-black text-slate-800 mt-1.5">Khá: <span class="text-blue-700">${sumKha}</span> • TB: <span class="text-amber-700">${sumTB}</span> • Yếu: <span class="text-rose-600">${sumYeu}</span></div>
                </div>
                <div class="bg-amber-50/70 border border-amber-200 rounded-2xl p-3 flex flex-col justify-between">
                    <div class="text-[10.5px] font-bold text-amber-800 uppercase">Đề nghị Khen thưởng</div>
                    <button onclick="ThiDuaStage2.pushAllHTXSToAward()" ${countHTXS === 0 ? "disabled" : ""}
                            class="mt-1 px-2.5 py-1.5 rounded-xl ${countHTXS > 0 ? "bg-amber-600 hover:bg-amber-700 text-white cursor-pointer" : "bg-amber-200/70 text-amber-800/70 cursor-not-allowed"} text-[11px] font-extrabold transition text-center">
                        <i class="fa-solid fa-medal mr-1"></i>${countHTXS > 0 ? `Chuyển ${countHTXS} tập thể xuất sắc sang Khen thưởng` : "Chưa có tập thể xuất sắc để khen"}
                    </button>
                </div>
            </div>

            ${orgDriftCount > 0 ? `
            <div class="bg-blue-50 border border-blue-200 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#005BAA]">
                <div><i class="fa-solid fa-arrows-rotate mr-1.5"></i>Phát hiện <strong>${orgDriftCount}</strong> đơn vị đã cập nhật quân số mới bên <strong>Bộ phận Tổ chức cán bộ</strong>.</div>
                <button onclick="ThiDuaStage2.syncUnitsToClassify()" class="px-3 py-1 rounded-xl bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-[11px] font-extrabold">Cập nhật quân số ngay</button>
            </div>` : ""}

            <!-- Thanh lọc đa tiêu chí & thao tác -->
            <div class="bg-white border border-slate-200 rounded-2xl p-3 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                        <select onchange="ThiDuaStage2.classYear = this.value; ThiDuaStage2.classPage = 1; ThiDuaStage2.selectedClassIds.clear(); ThiDuaStage2.renderActiveStage2Tab()"
                                class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-amber-800 bg-amber-50">
                            ${years.map(y => `<option value="${this.esc(y)}" ${this.classYear === y ? "selected" : ""}>Năm học ${this.esc(y)}</option>`).join("")}
                            <option value="all" ${this.classYear === "all" ? "selected" : ""}>Tất cả năm học</option>
                        </select>
                        <select onchange="ThiDuaStage2.classGroupFilter = this.value; ThiDuaStage2.classPage = 1; ThiDuaStage2.renderActiveStage2Tab()"
                                class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50">
                            <option value="all">Tất cả khối đơn vị</option>
                            ${groups.map(g => `<option value="${this.esc(g)}" ${this.classGroupFilter === g ? "selected" : ""}>${this.esc(g)}</option>`).join("")}
                        </select>
                        <select onchange="ThiDuaStage2.classRatingFilter = this.value; ThiDuaStage2.classPage = 1; ThiDuaStage2.renderActiveStage2Tab()"
                                class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50">
                            <option value="all">Tất cả xếp loại Chi đoàn</option>
                            ${this.ORG_RATINGS.map(rt => `<option value="${this.esc(rt)}" ${this.classRatingFilter === rt ? "selected" : ""}>${this.esc(rt)}</option>`).join("")}
                        </select>
                        <select onchange="ThiDuaStage2.classDataFilter = this.value; ThiDuaStage2.classPage = 1; ThiDuaStage2.renderActiveStage2Tab()"
                                class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50">
                            <option value="all" ${this.classDataFilter === "all" ? "selected" : ""}>Tất cả tình trạng</option>
                            <option value="has-mem" ${this.classDataFilter === "has-mem" ? "selected" : ""}>Đã có quân số (&gt; 0)</option>
                            <option value="no-mem" ${this.classDataFilter === "no-mem" ? "selected" : ""}>Chưa nhập quân số (= 0)</option>
                            <option value="mismatch" ${this.classDataFilter === "mismatch" ? "selected" : ""}>Lệch tổng phân loại</option>
                            <option value="award" ${this.classDataFilter === "award" ? "selected" : ""}>Đủ ĐK đề nghị khen</option>
                            <option value="violation" ${this.classDataFilter === "violation" ? "selected" : ""}>Có ĐV vi phạm kỷ luật</option>
                        </select>
                        <div class="relative">
                            <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-2.5 top-1/2 -translate-y-1/2"></i>
                            <input value="${this.esc(this.classSearch)}" oninput="ThiDuaStage2.classSearch = this.value; ThiDuaStage2.classPage = 1; ThiDuaStage2.renderActiveStage2Tab()"
                                   placeholder="Tìm Chi đoàn, LCĐ..." class="pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs w-44 sm:w-48 outline-none focus:border-amber-500">
                        </div>
                        ${hasActiveFilter ? `<button onclick="ThiDuaStage2.resetClassFilters()" class="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold"><i class="fa-solid fa-filter-circle-xmark mr-1"></i>Xóa lọc</button>` : ""}
                    </div>

                    <div class="flex flex-wrap items-center gap-1.5">
                        <button onclick="ThiDuaStage2.syncUnitsToClassify()" class="px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-extrabold transition" title="Đồng bộ danh sách đơn vị mới & cập nhật quân số từ Tổ chức cán bộ">
                            <i class="fa-solid fa-arrows-rotate mr-1"></i>Đồng bộ Tổ chức${orgDriftCount > 0 ? ` (${orgDriftCount})` : ""}
                        </button>
                        <button onclick="ThiDuaStage2.openImportModal('classify')" class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#005BAA] border border-blue-200 text-xs font-extrabold transition">
                            <i class="fa-solid fa-file-import mr-1"></i>Nhập File
                        </button>
                        <button onclick="ThiDuaStage2.exportClassifyWord()" class="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold transition">
                            <i class="fa-solid fa-file-word mr-1"></i>Word
                        </button>
                        <button onclick="ThiDuaStage2.exportClassifyCSV()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition">
                            <i class="fa-solid fa-file-excel mr-1"></i>Excel
                        </button>
                        <button onclick="ThiDuaStage2.openClassifyModal()" class="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shadow-sm">
                            <i class="fa-solid fa-plus mr-1"></i>Thêm đơn vị
                        </button>
                    </div>
                </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
                <div class="text-slate-500">Tổng <strong>${list.length}</strong> đơn vị (đang xem <strong>${pg.startIdx}–${pg.endIdx}</strong>) • Bấm tiêu đề cột để sắp xếp tăng/giảm.</div>
                <div class="flex items-center gap-2">
                    ${selectedCount > 0 ? `<button onclick="ThiDuaStage2.bulkDeleteClassSelected()" class="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold"><i class="fa-solid fa-trash mr-1"></i>Xóa ${selectedCount} mục đã chọn</button>` : ""}
                    ${list.length > 0 ? `<button onclick="ThiDuaStage2.bulkDeleteClassFiltered()" class="px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa toàn bộ đang lọc (${list.length})</button>` : ""}
                </div>
            </div>

            <div class="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-slate-50 border-b border-slate-200 text-[10.5px] font-extrabold text-slate-600 uppercase select-none">
                            <tr>
                                <th class="py-2.5 px-2.5 w-9 text-center">
                                    <input type="checkbox" ${allPageSelected ? "checked" : ""} title="Chọn / Bỏ chọn tất cả dòng trên trang này" onchange="ThiDuaStage2.toggleSelectAllClass(this.checked)" class="w-3.5 h-3.5 accent-amber-600 cursor-pointer">
                                </th>
                                <th onclick="ThiDuaStage2.toggleClassSort('unit_name')" class="py-2.5 px-2.5 cursor-pointer hover:bg-slate-100">Đơn vị / Chi đoàn ${this._sortIcon(this.classSort, 'unit_name')}</th>
                                <th onclick="ThiDuaStage2.toggleClassSort('total_members')" class="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100">Quân số ${this._sortIcon(this.classSort, 'total_members')}</th>
                                <th onclick="ThiDuaStage2.toggleClassSort('count_xs')" class="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 text-emerald-700">Xuất sắc ${this._sortIcon(this.classSort, 'count_xs')}</th>
                                <th onclick="ThiDuaStage2.toggleClassSort('count_kha')" class="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 text-blue-700">Khá ${this._sortIcon(this.classSort, 'count_kha')}</th>
                                <th onclick="ThiDuaStage2.toggleClassSort('count_tb')" class="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 text-amber-700">TB ${this._sortIcon(this.classSort, 'count_tb')}</th>
                                <th onclick="ThiDuaStage2.toggleClassSort('count_yeu')" class="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 text-rose-600">Yếu ${this._sortIcon(this.classSort, 'count_yeu')}</th>
                                <th onclick="ThiDuaStage2.toggleClassSort('pct_xs')" class="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100">% XS ${this._sortIcon(this.classSort, 'pct_xs')}</th>
                                <th onclick="ThiDuaStage2.toggleClassSort('org_rating')" class="py-2.5 px-2.5 cursor-pointer hover:bg-slate-100">Xếp loại Chi đoàn ${this._sortIcon(this.classSort, 'org_rating')}</th>
                                <th class="py-2.5 px-2">Ghi chú</th>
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
                    pageSize: this.classPageSize,
                    unitLabel: "đơn vị",
                    onPageChangeFn: "ThiDuaStage2.setClassPage",
                    onSizeChangeFn: "ThiDuaStage2.setClassPageSize"
                })}
            </div>
        </div>`;
    },

    toggleSelectClass(id, checked) {
        if (checked) this.selectedClassIds.add(id);
        else this.selectedClassIds.delete(id);
        this.renderActiveStage2Tab();
    },

    toggleSelectAllClass(checked) {
        const pg = this._paginate(this.getFilteredClassifications(), this.classPage, this.classPageSize);
        if (checked) pg.items.forEach(r => this.selectedClassIds.add(r.id));
        else pg.items.forEach(r => this.selectedClassIds.delete(r.id));
        this.renderActiveStage2Tab();
    },

    async syncUnitsToClassify() {
        const yr = this.classYear === "all" ? "2025 - 2026" : this.classYear;
        try {
            const orgs = await this.fetchOrgUnitsFromToChuc();
            this.orgUnitsCache = orgs || [];
            if (!orgs.length) {
                this.toast("Không tìm thấy đơn vị nào đang hoạt động bên Bộ phận Tổ chức (tc_org_units).", "warning");
                return;
            }
            const existingByYear = this.classifications.filter(c => c.school_year === yr);
            const stripPrefix = s => this._norm(s).replace(/^(chi doan|lien chi doan|lcd|clb|cau lac bo)\s+/i, "").trim();
            const existingByName = new Map();
            const existingByStrip = new Map();
            const existingById = new Map();
            existingByYear.forEach(c => {
                existingByName.set(this._norm(c.unit_name), c);
                const sk = stripPrefix(c.unit_name);
                if (sk) existingByStrip.set(sk, c);
                if (c.unit_id) existingById.set(c.unit_id, c);
            });

            const toInsert = [];
            const toUpdate = [];
            orgs.forEach(u => {
                const liveCount = parseInt(u.member_count, 10) || 0;
                const liveGroup = this._orgGroupLabel(u.org_type);
                const exist = existingById.get(u.id)
                    || existingByName.get(this._norm(u.name))
                    || existingByStrip.get(stripPrefix(u.name));

                if (!exist) {
                    toInsert.push({
                        school_year: yr,
                        unit_id: u.id,
                        unit_name: u.name,
                        unit_group: liveGroup,
                        total_members: liveCount,
                        count_xs: 0, count_kha: 0, count_tb: 0, count_yeu: 0,
                        org_rating: "Hoàn thành tốt nhiệm vụ",
                        discipline_violation: false,
                        recommend_award: false,
                        created_by: this.actorName(),
                        updated_by: this.actorName()
                    });
                } else {
                    const curCount = parseInt(exist.total_members, 10) || 0;
                    const needCountSync = liveCount > 0 && curCount !== liveCount;
                    const needMetaSync = !exist.unit_id || (exist.unit_group !== liveGroup);
                    if (needCountSync || needMetaSync) {
                        const patch = {
                            unit_id: u.id,
                            unit_group: liveGroup,
                            updated_by: this.actorName(),
                            updated_at: new Date().toISOString()
                        };
                        if (needCountSync) patch.total_members = liveCount;
                        toUpdate.push({ id: exist.id, patch, countChanged: needCountSync });
                    }
                }
            });

            if (!toInsert.length && !toUpdate.length) {
                this.toast(`Toàn bộ ${orgs.length} đơn vị và quân số năm học ${yr} đã đồng bộ khớp với Tổ chức cán bộ!`, "info");
                return;
            }

            if (toInsert.length) {
                await this._req("td_year_classifications", {
                    method: "POST",
                    headers: { "Prefer": "return=minimal" },
                    body: JSON.stringify(toInsert)
                });
            }

            if (toUpdate.length) {
                for (let i = 0; i < toUpdate.length; i += 10) {
                    const chunk = toUpdate.slice(i, i + 10);
                    await Promise.all(chunk.map(item =>
                        this._req(`td_year_classifications?id=eq.${encodeURIComponent(item.id)}`, {
                            method: "PATCH",
                            headers: { "Prefer": "return=minimal" },
                            body: JSON.stringify(item.patch)
                        })
                    ));
                }
            }

            const updatedMemCount = toUpdate.filter(x => x.countChanged).length;
            const parts = [];
            if (toInsert.length) parts.push(`thêm ${toInsert.length} đơn vị mới`);
            if (updatedMemCount) parts.push(`cập nhật quân số cho ${updatedMemCount} đơn vị`);
            else if (toUpdate.length) parts.push(`cập nhật thông tin cho ${toUpdate.length} đơn vị`);

            this.toast(`Đã đồng bộ từ Tổ chức (${yr}): ${parts.join(", ")}!`, "success");
            await this.reloadAllWrapper();
        } catch (err) {
            this.toast("Lỗi đồng bộ đơn vị: " + err.message, "error");
        }
    },

    async softDeleteClass(ids) {
        if (!ids.length) return;
        if (!confirm(`Chuyển ${ids.length} dòng phân loại vào Thùng rác?`)) return;
        try {
            await this._reqByIdChunks("td_year_classifications", ids, {
                method: "PATCH",
                headers: { "Prefer": "return=minimal" },
                body: JSON.stringify({ deleted_at: new Date().toISOString(), deleted_by: this.actorName() })
            });
            ids.forEach(id => this.selectedClassIds.delete(id));
            this.toast(`Đã chuyển ${ids.length} mục vào Thùng rác.`, "info");
            await this.reloadAllWrapper();
        } catch (err) { this.toast(err.message, "error"); }
    },

    bulkDeleteClassSelected() {
        const visibleIds = new Set(this.getFilteredClassifications().map(r => r.id));
        const ids = [...this.selectedClassIds].filter(id => visibleIds.has(id));
        this.softDeleteClass(ids);
    },

    bulkDeleteClassFiltered() {
        const ids = this.getFilteredClassifications().map(r => r.id);
        this.softDeleteClass(ids);
    },

    async pushClassToAward(classId) {
        const row = this.classifications.find(c => c.id === classId);
        if (!row) return;
        await this._pushItemsToCampaign([{
            target_type: "tap-the",
            full_name: row.unit_name,
            unit_name: row.unit_group || "Chi đoàn",
            position_title: "Tập thể Chi đoàn / LCĐ",
            award_form: "Giấy khen BCH Đoàn Học viện",
            award_level: "Đoàn Học viện",
            achievement: `Đạt danh hiệu "${row.org_rating}" năm học ${row.school_year} (${row.count_xs}/${row.total_members} ĐV Xuất sắc)`
        }]);
    },

    async pushAllHTXSToAward() {
        const list = this.getFilteredClassifications().filter(r => r.org_rating === "Hoàn thành xuất sắc nhiệm vụ");
        if (!list.length) {
            this.toast("Không có tập thể nào đạt Hoàn thành xuất sắc nhiệm vụ trong bộ lọc hiện tại!", "warning");
            return;
        }
        if (!confirm(`Chuyển toàn bộ ${list.length} tập thể "Hoàn thành xuất sắc nhiệm vụ" sang mục Đợt & Hồ sơ Khen thưởng?`)) return;
        await this._pushItemsToCampaign(list.map(row => ({
            target_type: "tap-the",
            full_name: row.unit_name,
            unit_name: row.unit_group || "Chi đoàn",
            position_title: "Tập thể Chi đoàn / LCĐ",
            award_form: "Giấy khen BCH Đoàn Học viện",
            award_level: "Đoàn Học viện",
            achievement: `Hoàn thành xuất sắc nhiệm vụ năm học ${row.school_year} (${row.count_xs}/${row.total_members} ĐV Xuất sắc)`
        })));
    },

    async _pushItemsToCampaign(items) {
        const campaigns = (typeof ThiDuaApp !== "undefined" && Array.isArray(ThiDuaApp.campaigns)) ? ThiDuaApp.campaigns : [];
        let targetCamp = campaigns.find(c => c.id === ThiDuaApp.selectedCampaignId) || campaigns[0];
        if (!targetCamp) {
            this.toast("Chưa có Đợt Khen thưởng nào! Đồng chí hãy sang mục Đợt & Hồ sơ Khen thưởng để tạo mới trước.", "warning");
            return;
        }
        try {
            const existing = (ThiDuaApp.nominees || []).filter(n => n.campaign_id === targetCamp.id);
            const existSet = new Set(existing.map(n => this._norm(n.full_name)));
            const fresh = items.filter(it => !existSet.has(this._norm(it.full_name)));
            if (!fresh.length) {
                this.toast(`Các đối tượng này đã có sẵn trong đợt "${targetCamp.name}"!`, "info");
                return;
            }
            const payload = fresh.map(it => ({
                campaign_id: targetCamp.id,
                target_type: it.target_type,
                full_name: it.full_name,
                unit_name: it.unit_name,
                position_title: it.position_title || "",
                award_form: it.award_form || "Giấy khen BCH Đoàn Học viện",
                award_level: it.award_level || "Đoàn Học viện",
                achievement: it.achievement || "",
                status: "Tiếp nhận",
                created_by: this.actorName(),
                updated_by: this.actorName()
            }));
            await this._req("td_award_nominees", {
                method: "POST",
                headers: { "Prefer": "return=minimal" },
                body: JSON.stringify(payload)
            });
            this.toast(`Đã chuyển ${payload.length} hồ sơ sang Đợt "${targetCamp.name}" tại mục Đợt & Hồ sơ Khen thưởng!`, "success");
            await this.reloadAllWrapper();
        } catch (err) {
            this.toast("Lỗi chuyển sang Khen thưởng: " + err.message, "error");
        }
    },

    // =========================================================================
    // 5. MỤC 4: SINH VIÊN 5 TỐT • TẬP THỂ SV5T • SAO THÁNG GIÊNG • NHÀ GIÁO TRẺ
    // =========================================================================
    getFilteredNominations() {
        const q = this._norm(this.titleSearch);
        let list = this.nominations.filter(n => {
            if (n.category_key !== this.titleCategory) return false;
            if (this.titleYear !== "all" && n.school_year !== this.titleYear) return false;
            if (this.titleLevelFilter !== "all" && n.level_target !== this.titleLevelFilter) return false;
            if (this.titleStatusFilter !== "all" && n.status !== this.titleStatusFilter) return false;
            if (this.titleUnitFilter !== "all" && (n.unit_name || "").trim() !== this.titleUnitFilter) return false;
            if (this.titleProgFilter !== "all") {
                const prog = this.getCriteriaProgress(n);
                const filesCount = Array.isArray(n.evidence_files) ? n.evidence_files.length : 0;
                if (this.titleProgFilter === "full" && !prog.isFull) return false;
                if (this.titleProgFilter === "missing" && prog.isFull) return false;
                if (this.titleProgFilter === "has-file" && filesCount === 0) return false;
                if (this.titleProgFilter === "no-file" && filesCount > 0) return false;
            }
            if (q && !this._norm(`${n.full_name} ${n.unit_name} ${n.position_title} ${n.level_target} ${n.review_note}`).includes(q)) return false;
            return true;
        });

        const { key, dir } = this.titleSort;
        const mul = dir === "asc" ? 1 : -1;
        list.sort((a, b) => {
            if (key === "full_name") return this._cmpStr(this._vnNameKey(a.full_name), this._vnNameKey(b.full_name)) * mul;
            if (key === "unit_name") return this._cmpStr(a.unit_name, b.unit_name) * mul;
            if (key === "gpa") return ((parseFloat(String(a.gpa || "").replace(",", ".")) || 0) - (parseFloat(String(b.gpa || "").replace(",", ".")) || 0)) * mul;
            if (key === "achieved") {
                const pa = this.getCriteriaProgress(a);
                const pb = this.getCriteriaProgress(b);
                const diff = (pa.met - pb.met) || (pa.bonusMet - pb.bonusMet);
                return diff * mul;
            }
            if (key === "level_target") return this._cmpStr(a.level_target, b.level_target) * mul;
            if (key === "status") return this._cmpStr(a.status, b.status) * mul;
            return 0;
        });
        return list;
    },

    toggleTitleSort(key) {
        if (this.titleSort.key === key) {
            this.titleSort.dir = this.titleSort.dir === "asc" ? "desc" : "asc";
        } else {
            this.titleSort = { key, dir: key === "full_name" ? "asc" : "desc" };
        }
        this.titlePage = 1;
        this.renderActiveStage2Tab();
    },

    setTitlePage(p) {
        this.titlePage = p;
        this.renderActiveStage2Tab();
    },

    setTitlePageSize(sz) {
        this.titlePageSize = sz === "all" ? "all" : (parseInt(sz, 10) || 20);
        this.titlePage = 1;
        this.renderActiveStage2Tab();
    },

    resetTitleFilters() {
        this.titleLevelFilter = "all";
        this.titleStatusFilter = "all";
        this.titleProgFilter = "all";
        this.titleUnitFilter = "all";
        this.titleSearch = "";
        this.titlePage = 1;
        this.renderActiveStage2Tab();
    },

    _findDuplicateHint(nom) {
        const key = this._norm(nom.full_name);
        if (!key) return "";
        const sameYearDup = this.nominations.filter(x => x.id !== nom.id && x.category_key === nom.category_key && x.school_year === nom.school_year && this._norm(x.full_name) === key);
        if (sameYearDup.length > 0) return "Trùng hồ sơ trong cùng năm học";
        const tab2Dup = (typeof ThiDuaApp !== "undefined" && Array.isArray(ThiDuaApp.nominees))
            ? ThiDuaApp.nominees.some(x => this._norm(x.full_name) === key)
            : false;
        if (tab2Dup) return "Đã có tên trong Đợt & Hồ sơ Khen thưởng";
        return "";
    },

    renderTitlesTab(container) {
        const catMeta = this.TITLE_CATEGORIES[this.titleCategory] || this.TITLE_CATEGORIES["sv5t"];
        const isCollective = this.titleCategory === "sv5t-tap-the";
        const isTeacher = this.titleCategory === "nha-giao-tre";
        const years = [...new Set(["2026 - 2027", "2025 - 2026", "2024 - 2025", ...this.nominations.map(x => x.school_year)])].filter(Boolean);
        const catNoms = this.nominations.filter(n => n.category_key === this.titleCategory && (this.titleYear === "all" || n.school_year === this.titleYear));
        const unitOptions = [...new Set(catNoms.map(n => (n.unit_name || "").trim()).filter(Boolean))].sort((a, b) => this._cmpStr(a, b));

        const list = this.getFilteredNominations();
        const pg = this._paginate(list, this.titlePage, this.titlePageSize);
        this.titlePage = pg.page;

        const fullCount = list.filter(n => this.getCriteriaProgress(n).isFull).length;
        const awardedCount = list.filter(n => n.status === "Đạt danh hiệu").length;
        const quotaExceeded = catMeta.maxQuota && awardedCount > catMeta.maxQuota;
        const hasActiveFilter = this.titleLevelFilter !== "all" || this.titleStatusFilter !== "all" || this.titleProgFilter !== "all" || this.titleUnitFilter !== "all" || !!this.titleSearch.trim();
        const allPageSelected = pg.items.length > 0 && pg.items.every(n => this.selectedTitleIds.has(n.id));
        const selectedCount = [...this.selectedTitleIds].filter(id => list.some(n => n.id === id)).length;

        const statusStyle = (st) => {
            if (st === "Đạt danh hiệu") return "bg-emerald-50 text-emerald-700 border-emerald-200";
            if (st === "Bổ sung minh chứng") return "bg-amber-50 text-amber-800 border-amber-200";
            if (st === "Chưa đạt") return "bg-rose-50 text-rose-700 border-rose-200";
            return "bg-blue-50 text-blue-700 border-blue-200";
        };

        const rowsHtml = pg.items.length === 0
            ? `<tr><td colspan="9" class="py-12 text-center text-xs text-slate-400">
                <i class="fa-solid ${catMeta.icon} text-2xl text-slate-300 mb-2 block"></i>
                ${hasActiveFilter
                    ? `Không tìm thấy hồ sơ nào khớp bộ lọc hiện tại. <button onclick="ThiDuaStage2.resetTitleFilters()" class="underline font-bold text-[#005BAA] ml-1">Xóa bộ lọc</button>`
                    : `Chưa có hồ sơ đề cử <strong>${this.esc(catMeta.name)}</strong> năm học <strong>${this.esc(this.titleYear)}</strong>.<br>Bấm <strong>+ Thêm ${isCollective ? "tập thể" : "ứng viên"}</strong> hoặc <strong>Nhập File</strong> để nạp danh sách xét duyệt.`}
               </td></tr>`
            : pg.items.map(n => {
                const prog = this.getCriteriaProgress(n);
                const files = Array.isArray(n.evidence_files) ? n.evidence_files : [];
                const dupHint = this._findDuplicateHint(n);
                const checked = this.selectedTitleIds.has(n.id);

                return `
                <tr class="border-b border-slate-100 hover:bg-amber-50/40 transition ${checked ? "bg-amber-50/60" : ""}">
                    <td class="py-2.5 px-2.5 text-center">
                        <input type="checkbox" ${checked ? "checked" : ""} onchange="ThiDuaStage2.toggleSelectTitle('${n.id}', this.checked)" class="w-3.5 h-3.5 accent-amber-600 cursor-pointer">
                    </td>
                    <td class="py-2.5 px-2.5">
                        <div class="font-extrabold text-xs text-slate-800">${this.esc(n.full_name)}</div>
                        <div class="text-[10.5px] text-slate-500">${this.esc(n.position_title || (isCollective ? "Tập thể Chi đoàn / LCĐ" : isTeacher ? "Giảng viên trẻ" : "Đoàn viên / Học viên"))}</div>
                        ${dupHint ? `<div class="text-[10px] font-bold text-amber-700 mt-0.5"><i class="fa-solid fa-clone mr-1"></i>${dupHint}</div>` : ""}
                    </td>
                    <td class="py-2.5 px-2 text-xs font-semibold text-slate-700">${this.esc(n.unit_name || "—")}</td>
                    <td class="py-2.5 px-2 text-center text-xs">
                        <div class="font-bold text-slate-700">${this.esc(n.gpa || "—")}</div>
                        <div class="text-[10px] text-slate-400">${isCollective ? "Tỷ lệ SV5T:" : isTeacher ? "NN/Thi đua:" : "RL:"} ${this.esc(n.training_score || "—")}</div>
                    </td>
                    <td class="py-2.5 px-2">
                        <div class="flex flex-wrap items-center gap-1">
                            <span class="px-2 py-0.5 rounded-full text-[10.5px] font-black ${prog.isFull ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}">
                                ${prog.met}/${prog.total} bắt buộc
                            </span>
                            ${prog.bonusTotal > 0 ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold ${prog.minBonusRequired > 0 ? (prog.bonusMet >= prog.minBonusRequired ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-rose-50 text-rose-700 border border-rose-200") : "bg-indigo-50 text-indigo-700"}">+${prog.bonusMet} ${prog.minBonusRequired > 0 ? `/${prog.minBonusRequired} đạt thêm` : "ưu tiên"}</span>` : ""}
                            ${prog.dossierTotal > 0 ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold ${prog.isDossierFull ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-600"}" title="Hồ sơ giấy theo quy định">HS ${prog.dossierMet}/${prog.dossierTotal}</span>` : ""}
                        </div>
                        ${!prog.isFull
                            ? `<div class="text-[10px] text-rose-600 mt-0.5 truncate max-w-[210px]" title="Chưa đạt: ${this.esc(prog.missing.join("; "))}">Thiếu: ${this.esc(prog.missing[0])}${prog.missing.length > 1 ? ` (+${prog.missing.length - 1})` : ""}</div>`
                            : `<div class="text-[10px] text-emerald-700 font-semibold mt-0.5">Đủ 100% tiêu chuẩn xét duyệt</div>`}
                    </td>
                    <td class="py-2.5 px-2 text-center">
                        ${files.length > 0
                            ? `<button onclick="ThiDuaStage2.openEvidenceViewer('${n.id}')" class="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#005BAA] text-[10.5px] font-extrabold border border-blue-200"><i class="fa-solid fa-paperclip mr-1"></i>${files.length} tệp</button>`
                            : `<span class="text-[10.5px] text-slate-400 italic">Chưa có</span>`}
                    </td>
                    <td class="py-2.5 px-2 text-[11px] font-bold text-slate-600">${this.esc(n.level_target)}</td>
                    <td class="py-2.5 px-2">
                        <span class="inline-block px-2 py-0.5 rounded-full text-[10.5px] font-extrabold border ${statusStyle(n.status)}">${this.esc(n.status)}</span>
                    </td>
                    <td class="py-2.5 px-2 text-right whitespace-nowrap">
                        <button onclick="ThiDuaStage2.pushTitleToAward('${n.id}')" title="Chuyển sang mục Đợt & Hồ sơ Khen thưởng" class="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"><i class="fa-solid fa-medal"></i></button>
                        ${!prog.isFull || !prog.isDossierFull ? `<button onclick="ThiDuaStage2.pushRemindTask('${n.id}')" title="Tạo nhiệm vụ đôn đốc bổ sung minh chứng / hồ sơ" class="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"><i class="fa-solid fa-bell-concierge"></i></button>` : ""}
                        <button onclick="ThiDuaStage2.openTitleModal('${n.id}')" title="Chấm tiêu chuẩn & thẩm định hồ sơ" class="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"><i class="fa-solid fa-list-check"></i></button>
                        <button onclick="ThiDuaStage2.softDeleteTitles(['${n.id}'])" title="Chuyển vào thùng rác" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>`;
            }).join("");

        container.innerHTML = `
        <div class="space-y-4">
            <!-- Bộ chọn 4 danh hiệu chuẩn hóa -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                ${Object.entries(this.TITLE_CATEGORIES).map(([k, meta]) => {
                    const cnt = this.nominations.filter(x => x.category_key === k && (this.titleYear === "all" || x.school_year === this.titleYear)).length;
                    const active = this.titleCategory === k;
                    const critReqCount = this.getCriteriaFor(k, meta.defaultLevel).filter(it => (it.group || "required") === "required").length;
                    return `
                    <button onclick="ThiDuaStage2.titleCategory = '${k}'; ThiDuaStage2.titlePage = 1; ThiDuaStage2.titleUnitFilter = 'all'; ThiDuaStage2.selectedTitleIds.clear(); ThiDuaStage2.renderActiveStage2Tab()"
                            class="p-3 rounded-2xl border text-left flex items-center justify-between transition ${active ? "bg-amber-600 text-white border-amber-600 shadow-md" : "bg-white hover:bg-amber-50/50 border-slate-200 text-slate-700"}">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <div class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${active ? "bg-white/20 text-white" : "bg-amber-50 text-amber-600"}">
                                <i class="fa-solid ${meta.icon}"></i>
                            </div>
                            <div class="min-w-0">
                                <div class="text-[11.5px] font-black uppercase truncate">${this.esc(meta.name)}</div>
                                <div class="text-[10px] ${active ? "text-amber-100" : "text-slate-500"}">${critReqCount} tiêu chuẩn cứng${meta.maxQuota ? ` • Tối đa ${meta.maxQuota}` : ""}</div>
                            </div>
                        </div>
                        <span class="px-2 py-0.5 rounded-full text-xs font-black shrink-0 ml-1 ${active ? "bg-white text-amber-700" : "bg-slate-100 text-slate-700"}">${cnt}</span>
                    </button>`;
                }).join("")}
            </div>

            <!-- Khung tiêu chuẩn, chỉ tiêu & nút xem/tùy chỉnh bộ tiêu chí -->
            <div class="${quotaExceeded ? "bg-rose-50 border-rose-300" : "bg-amber-50/70 border-amber-200"} border rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div class="text-xs ${quotaExceeded ? "text-rose-900" : "text-amber-950"} space-y-0.5">
                    <div class="font-extrabold">
                        <i class="fa-solid ${quotaExceeded ? "fa-triangle-exclamation text-rose-600" : "fa-scale-balanced text-amber-600"} mr-1.5"></i>
                        ${this.esc(catMeta.refDoc)}
                    </div>
                    <div class="text-[11px] ${quotaExceeded ? "text-rose-700 font-bold" : "text-amber-900"}">
                        ${quotaExceeded
                            ? `CẢNH BÁO VƯỢT CHỈ TIÊU T01: Đang có ${awardedCount}/${catMeta.maxQuota} cá nhân chốt "Đạt danh hiệu" (Học viện ANND chỉ giới thiệu tối đa ${catMeta.maxQuota} cá nhân lên cấp Bộ)!`
                            : this.esc(catMeta.quotaNote)}
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    <button onclick="ThiDuaStage2.openCriteriaGuideModal()" class="px-3 py-1 rounded-xl bg-white hover:bg-blue-50 text-[#005BAA] border border-blue-200 text-[11px] font-extrabold transition">
                        <i class="fa-solid fa-book-open mr-1"></i>Xem chi tiết Tiêu chuẩn
                    </button>
                    <button onclick="ThiDuaStage2.openCriteriaConfigModal()" class="px-3 py-1 rounded-xl bg-white hover:bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-extrabold transition">
                        <i class="fa-solid fa-pen-ruler mr-1"></i>Tùy chỉnh Tiêu chí
                    </button>
                    <button onclick="ThiDuaStage2.pushCeremonyToSchedule()" class="px-3 py-1 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold transition" title="Đưa lịch họp Hội đồng xét duyệt / Lễ tuyên dương lên Lịch tuần chung">
                        <i class="fa-solid fa-calendar-plus mr-1"></i>Đưa lên Lịch tuần
                    </button>
                </div>
            </div>

            <!-- Thanh lọc đa tiêu chí & thao tác -->
            <div class="bg-white border border-slate-200 rounded-2xl p-3 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                        <select onchange="ThiDuaStage2.titleYear = this.value; ThiDuaStage2.titlePage = 1; ThiDuaStage2.selectedTitleIds.clear(); ThiDuaStage2.renderActiveStage2Tab()"
                                class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-amber-800 bg-amber-50">
                            ${years.map(y => `<option value="${this.esc(y)}" ${this.titleYear === y ? "selected" : ""}>Năm học ${this.esc(y)}</option>`).join("")}
                            <option value="all" ${this.titleYear === "all" ? "selected" : ""}>Tất cả năm học</option>
                        </select>
                        <select onchange="ThiDuaStage2.titleLevelFilter = this.value; ThiDuaStage2.titlePage = 1; ThiDuaStage2.renderActiveStage2Tab()"
                                class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50">
                            <option value="all">Tất cả cấp đề nghị</option>
                            ${this.TITLE_LEVELS.map(lv => `<option value="${this.esc(lv)}" ${this.titleLevelFilter === lv ? "selected" : ""}>${this.esc(lv)}</option>`).join("")}
                        </select>
                        <select onchange="ThiDuaStage2.titleStatusFilter = this.value; ThiDuaStage2.titlePage = 1; ThiDuaStage2.renderActiveStage2Tab()"
                                class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50">
                            <option value="all">Tất cả trạng thái</option>
                            ${this.TITLE_STATUSES.map(st => `<option value="${this.esc(st)}" ${this.titleStatusFilter === st ? "selected" : ""}>${this.esc(st)}</option>`).join("")}
                        </select>
                        <select onchange="ThiDuaStage2.titleProgFilter = this.value; ThiDuaStage2.titlePage = 1; ThiDuaStage2.renderActiveStage2Tab()"
                                class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50">
                            <option value="all" ${this.titleProgFilter === "all" ? "selected" : ""}>Mọi tiến độ</option>
                            <option value="full" ${this.titleProgFilter === "full" ? "selected" : ""}>Đủ 100% tiêu chuẩn</option>
                            <option value="missing" ${this.titleProgFilter === "missing" ? "selected" : ""}>Còn thiếu tiêu chuẩn</option>
                            <option value="has-file" ${this.titleProgFilter === "has-file" ? "selected" : ""}>Đã có minh chứng</option>
                            <option value="no-file" ${this.titleProgFilter === "no-file" ? "selected" : ""}>Chưa có minh chứng</option>
                        </select>
                        ${unitOptions.length > 0 ? `
                        <select onchange="ThiDuaStage2.titleUnitFilter = this.value; ThiDuaStage2.titlePage = 1; ThiDuaStage2.renderActiveStage2Tab()"
                                class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50 max-w-[160px]">
                            <option value="all">Mọi đơn vị (${unitOptions.length})</option>
                            ${unitOptions.map(u => `<option value="${this.esc(u)}" ${this.titleUnitFilter === u ? "selected" : ""}>${this.esc(u)}</option>`).join("")}
                        </select>` : ""}
                        <div class="relative">
                            <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-2.5 top-1/2 -translate-y-1/2"></i>
                            <input value="${this.esc(this.titleSearch)}" oninput="ThiDuaStage2.titleSearch = this.value; ThiDuaStage2.titlePage = 1; ThiDuaStage2.renderActiveStage2Tab()"
                                   placeholder="${isCollective ? "Tìm Chi đoàn, LCĐ..." : "Tìm họ tên, đơn vị..."}" class="pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs w-44 sm:w-48 outline-none focus:border-amber-500">
                        </div>
                        ${hasActiveFilter ? `<button onclick="ThiDuaStage2.resetTitleFilters()" class="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold"><i class="fa-solid fa-filter-circle-xmark mr-1"></i>Xóa lọc</button>` : ""}
                    </div>

                    <div class="flex flex-wrap items-center gap-1.5">
                        <button onclick="ThiDuaStage2.openImportModal('titles')" class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#005BAA] border border-blue-200 text-xs font-extrabold">
                            <i class="fa-solid fa-file-import mr-1"></i>Nhập File
                        </button>
                        <button onclick="ThiDuaStage2.exportTitlesWord()" class="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold">
                            <i class="fa-solid fa-file-word mr-1"></i>Word
                        </button>
                        <button onclick="ThiDuaStage2.exportTitlesCSV()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold">
                            <i class="fa-solid fa-file-excel mr-1"></i>Excel
                        </button>
                        <button onclick="ThiDuaStage2.openTitleModal()" class="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shadow-sm">
                            <i class="fa-solid fa-user-plus mr-1"></i>${isCollective ? "Thêm tập thể" : "Thêm ứng viên"}
                        </button>
                    </div>
                </div>
            </div>

            <!-- Thanh tóm tắt & xóa hàng loạt -->
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
                <div class="text-slate-600">
                    Tổng <strong>${list.length}</strong> hồ sơ (đang xem <strong>${pg.startIdx}–${pg.endIdx}</strong>) • Đủ tiêu chuẩn: <strong class="text-emerald-700">${fullCount}</strong> • Đã chốt Đạt: <strong class="${quotaExceeded ? "text-rose-600" : "text-amber-700"}">${awardedCount}${catMeta.maxQuota ? `/${catMeta.maxQuota}` : ""}</strong>
                </div>
                <div class="flex items-center gap-2">
                    ${selectedCount > 0 ? `<button onclick="ThiDuaStage2.bulkDeleteTitlesSelected()" class="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold"><i class="fa-solid fa-trash mr-1"></i>Xóa ${selectedCount} mục đã chọn</button>` : ""}
                    ${list.length > 0 ? `<button onclick="ThiDuaStage2.bulkDeleteTitlesFiltered()" class="px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa toàn bộ đang lọc (${list.length})</button>` : ""}
                </div>
            </div>

            <!-- Bảng hồ sơ ứng viên có phân trang -->
            <div class="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-slate-50 border-b border-slate-200 text-[10.5px] font-extrabold text-slate-600 uppercase select-none">
                            <tr>
                                <th class="py-2.5 px-2.5 w-9 text-center">
                                    <input type="checkbox" ${allPageSelected ? "checked" : ""} title="Chọn / Bỏ chọn tất cả dòng trên trang này" onchange="ThiDuaStage2.toggleSelectAllTitles(this.checked)" class="w-3.5 h-3.5 accent-amber-600 cursor-pointer">
                                </th>
                                <th onclick="ThiDuaStage2.toggleTitleSort('full_name')" class="py-2.5 px-2.5 cursor-pointer hover:bg-slate-100">${isCollective ? "Tập thể Chi đoàn / LCĐ" : "Ứng viên"} ${this._sortIcon(this.titleSort, 'full_name')}</th>
                                <th onclick="ThiDuaStage2.toggleTitleSort('unit_name')" class="py-2.5 px-2 cursor-pointer hover:bg-slate-100">${isCollective ? "Khối / Trực thuộc" : "Đơn vị / Khoa / Chi đoàn"} ${this._sortIcon(this.titleSort, 'unit_name')}</th>
                                <th onclick="ThiDuaStage2.toggleTitleSort('gpa')" class="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100">${isCollective ? "Quân số / Tỷ lệ" : isTeacher ? "Năm sinh / NN" : "Học tập / RL"} ${this._sortIcon(this.titleSort, 'gpa')}</th>
                                <th onclick="ThiDuaStage2.toggleTitleSort('achieved')" class="py-2.5 px-2 cursor-pointer hover:bg-slate-100">Thẩm định Tiêu chuẩn ${this._sortIcon(this.titleSort, 'achieved')}</th>
                                <th class="py-2.5 px-2 text-center">Minh chứng</th>
                                <th onclick="ThiDuaStage2.toggleTitleSort('level_target')" class="py-2.5 px-2 cursor-pointer hover:bg-slate-100">Cấp đề nghị ${this._sortIcon(this.titleSort, 'level_target')}</th>
                                <th onclick="ThiDuaStage2.toggleTitleSort('status')" class="py-2.5 px-2 cursor-pointer hover:bg-slate-100">Trạng thái ${this._sortIcon(this.titleSort, 'status')}</th>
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
                    pageSize: this.titlePageSize,
                    unitLabel: "hồ sơ",
                    onPageChangeFn: "ThiDuaStage2.setTitlePage",
                    onSizeChangeFn: "ThiDuaStage2.setTitlePageSize"
                })}
            </div>
        </div>`;
    },

    toggleSelectTitle(id, checked) {
        if (checked) this.selectedTitleIds.add(id);
        else this.selectedTitleIds.delete(id);
        this.renderActiveStage2Tab();
    },

    toggleSelectAllTitles(checked) {
        const pg = this._paginate(this.getFilteredNominations(), this.titlePage, this.titlePageSize);
        if (checked) pg.items.forEach(n => this.selectedTitleIds.add(n.id));
        else pg.items.forEach(n => this.selectedTitleIds.delete(n.id));
        this.renderActiveStage2Tab();
    },

    async softDeleteTitles(ids) {
        if (!ids.length) return;
        if (!confirm(`Chuyển ${ids.length} hồ sơ danh hiệu vào Thùng rác?`)) return;
        try {
            await this._reqByIdChunks("td_title_nominations", ids, {
                method: "PATCH",
                headers: { "Prefer": "return=minimal" },
                body: JSON.stringify({ deleted_at: new Date().toISOString(), deleted_by: this.actorName() })
            });
            ids.forEach(id => this.selectedTitleIds.delete(id));
            this.toast(`Đã chuyển ${ids.length} hồ sơ vào Thùng rác.`, "info");
            await this.reloadAllWrapper();
        } catch (err) { this.toast(err.message, "error"); }
    },

    bulkDeleteTitlesSelected() {
        const visibleIds = new Set(this.getFilteredNominations().map(r => r.id));
        this.softDeleteTitles([...this.selectedTitleIds].filter(id => visibleIds.has(id)));
    },

    bulkDeleteTitlesFiltered() {
        this.softDeleteTitles(this.getFilteredNominations().map(r => r.id));
    },

    async pushTitleToAward(nomId) {
        const n = this.nominations.find(x => x.id === nomId);
        if (!n) return;
        const meta = this.TITLE_CATEGORIES[n.category_key] || this.TITLE_CATEGORIES["sv5t"];
        await this._pushItemsToCampaign([{
            target_type: n.category_key === "sv5t-tap-the" ? "tap-the" : "ca-nhan",
            full_name: n.full_name,
            unit_name: n.unit_name,
            position_title: n.position_title,
            award_form: `Chứng nhận danh hiệu ${meta.name}`,
            award_level: n.level_target,
            achievement: `Đạt danh hiệu ${meta.name} (${n.level_target}) năm học ${n.school_year}`
        }]);
    },

    pushCeremonyToSchedule() {
        if (typeof DataService === "undefined" || typeof DataService.getSchedules !== "function") {
            this.toast("Không tìm thấy DataService.getSchedules.", "error");
            return;
        }
        const meta = this.TITLE_CATEGORIES[this.titleCategory] || this.TITLE_CATEGORIES["sv5t"];
        const schedules = DataService.getSchedules();
        const targetDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
        schedules.push({
            id: "sch-td-" + Date.now(),
            title: `Họp Hội đồng xét duyệt & Tuyên dương ${meta.name} (${this.titleYear})`,
            date: targetDate,
            session: "Chiều",
            timeRange: "14:00 - 16:30",
            location: "Phòng họp Văn phòng Đoàn Học viện",
            leadPerson: this.actorName(),
            category: "thi-dua",
            note: `Xét duyệt hồ sơ ${meta.name} năm học ${this.titleYear}`
        });
        DataService.saveSchedules(schedules);
        if (typeof DataService.addLog === "function") {
            DataService.addLog(this.actorName(), "Đưa lịch xét duyệt danh hiệu lên Lịch tuần", meta.name);
        }
        this.toast(`Đã đưa lịch xét duyệt "${meta.name}" lên Lịch tuần chung!`, "success");
    },

    pushRemindTask(nomId) {
        const n = this.nominations.find(x => x.id === nomId);
        if (!n || typeof DataService === "undefined" || typeof DataService.getTasks !== "function") return;
        const prog = this.getCriteriaProgress(n);
        const meta = this.TITLE_CATEGORIES[n.category_key] || this.TITLE_CATEGORIES["sv5t"];
        const tasks = DataService.getTasks();
        const parts = [];
        if (prog.missing.length) parts.push(`Tiêu chuẩn chưa đạt: ${prog.missing.join("; ")}`);
        if (prog.missingDossier.length) parts.push(`Hồ sơ giấy còn thiếu: ${prog.missingDossier.join("; ")}`);
        tasks.unshift({
            id: "task-td-" + Date.now(),
            title: `[${meta.short}] Đôn đốc ${n.full_name} (${n.unit_name}) bổ sung hồ sơ/minh chứng`,
            desc: parts.join(" | "),
            committeeId: "thi-dua",
            priority: "high",
            status: "todo",
            progress: 0,
            deadline: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
            assignee: this.actorName(),
            createdAt: new Date().toISOString()
        });
        DataService.saveTasks(tasks);
        this.toast(`Đã tạo nhiệm vụ đôn đốc bổ sung hồ sơ cho ${n.full_name}!`, "success");
    },

    // =========================================================================
    // 6. HỆ THỐNG HỘP THOẠI (MODALS)
    // =========================================================================
    ensureModals() {
        if (document.getElementById("td2-modals-root")) return;
        const div = document.createElement("div");
        div.id = "td2-modals-root";
        div.innerHTML = `
        <!-- Modal 1: Thêm / Sửa Phân loại rèn luyện & Xếp loại Chi đoàn -->
        <div id="td2-modal-classify" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-amber-600 to-orange-600 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="td2-mc-title" class="font-extrabold text-sm uppercase">Cập nhật Phân loại ĐV & Chi đoàn</h3>
                    <button type="button" onclick="ThiDuaStage2.closeModal('td2-modal-classify')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="ThiDuaStage2.saveClassify(event)" class="p-5 space-y-3.5 text-xs">
                    <input type="hidden" id="td2-mc-id">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Năm học *</label>
                            <input id="td2-mc-year" required value="2025 - 2026" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Khối đơn vị</label>
                            <select id="td2-mc-group" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold bg-slate-50">
                                <option>Chi đoàn Học viên</option>
                                <option>Liên chi đoàn</option>
                                <option>Chi đoàn Cán bộ</option>
                                <option>CLB trực thuộc</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Tên Chi đoàn / Liên chi đoàn *</label>
                        <input id="td2-mc-unit" required placeholder="VD: Chi đoàn B1D55" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                    </div>

                    <div id="td2-mc-live-tccb" class="hidden p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-[11px] flex flex-wrap items-center justify-between gap-2"></div>
                    <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                        <div class="font-extrabold text-slate-700 text-[11px] uppercase">Kết quả phân loại rèn luyện đoàn viên</div>
                        <div class="grid grid-cols-5 gap-2">
                            <div>
                                <label class="block text-[10px] font-bold text-slate-500 mb-1">Tổng ĐV</label>
                                <input id="td2-mc-total" type="number" min="0" value="0" class="w-full border border-slate-300 rounded-lg px-2 py-1.5 font-black text-center">
                            </div>
                            <div>
                                <label class="block text-[10px] font-bold text-emerald-700 mb-1">Xuất sắc</label>
                                <input id="td2-mc-xs" type="number" min="0" value="0" class="w-full border border-emerald-300 rounded-lg px-2 py-1.5 font-bold text-center text-emerald-700">
                            </div>
                            <div>
                                <label class="block text-[10px] font-bold text-blue-700 mb-1">Khá</label>
                                <input id="td2-mc-kha" type="number" min="0" value="0" class="w-full border border-blue-300 rounded-lg px-2 py-1.5 font-bold text-center text-blue-700">
                            </div>
                            <div>
                                <label class="block text-[10px] font-bold text-amber-700 mb-1">Trung bình</label>
                                <input id="td2-mc-tb" type="number" min="0" value="0" class="w-full border border-amber-300 rounded-lg px-2 py-1.5 font-bold text-center text-amber-700">
                            </div>
                            <div>
                                <label class="block text-[10px] font-bold text-rose-600 mb-1">Yếu / Kém</label>
                                <input id="td2-mc-yeu" type="number" min="0" value="0" class="w-full border border-rose-300 rounded-lg px-2 py-1.5 font-bold text-center text-rose-600">
                            </div>
                        </div>
                    </div>

                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Xếp loại Tổ chức cơ sở Đoàn *</label>
                        <select id="td2-mc-rating" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-extrabold bg-white">
                            ${this.ORG_RATINGS.map(r => `<option value="${this.esc(r)}">${this.esc(r)}</option>`).join("")}
                        </select>
                    </div>

                    <div class="flex flex-wrap items-center gap-4">
                        <label class="flex items-center gap-2 cursor-pointer font-bold text-amber-800">
                            <input id="td2-mc-rec" type="checkbox" class="w-4 h-4 accent-amber-600">Đủ điều kiện đề nghị khen thưởng
                        </label>
                        <label class="flex items-center gap-2 cursor-pointer font-bold text-rose-700">
                            <input id="td2-mc-vio" type="checkbox" class="w-4 h-4 accent-rose-600">Có đoàn viên vi phạm kỷ luật
                        </label>
                    </div>

                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Ghi chú</label>
                        <input id="td2-mc-note" placeholder="Nhận xét thêm của BCH Đoàn Học viện..." class="w-full border border-slate-300 rounded-xl px-3 py-2">
                    </div>

                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThiDuaStage2.closeModal('td2-modal-classify')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold shadow">Lưu kết quả</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal 2: Thêm / Sửa & Chấm tiêu chuẩn Ứng viên / Tập thể Danh hiệu -->
        <div id="td2-modal-title" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto border border-slate-200">
                <div class="bg-gradient-to-r from-amber-600 to-rose-600 px-5 py-3.5 text-white flex items-center justify-between sticky top-0 z-10">
                    <h3 id="td2-mt-title" class="font-extrabold text-sm uppercase">Thẩm định Hồ sơ Danh hiệu</h3>
                    <button type="button" onclick="ThiDuaStage2.closeModal('td2-modal-title')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
                </div>
                <form onsubmit="ThiDuaStage2.saveTitleNomination(event)" class="p-5 space-y-4 text-xs">
                    <input type="hidden" id="td2-mt-id">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Danh hiệu xét chọn *</label>
                            <select id="td2-mt-cat" onchange="ThiDuaStage2.onModalCatOrLevelChange()" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-extrabold bg-amber-50 text-amber-900">
                                <option value="sv5t">Sinh viên 5 tốt</option>
                                <option value="sv5t-tap-the">Tập thể Sinh viên 5 tốt</option>
                                <option value="sao-thang-gieng">Giải thưởng Sao Tháng Giêng</option>
                                <option value="nha-giao-tre">Nhà giáo trẻ tiêu biểu</option>
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Năm học *</label>
                            <input id="td2-mt-year" required value="2025 - 2026" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Cấp đề nghị</label>
                            <select id="td2-mt-level" onchange="ThiDuaStage2.onModalCatOrLevelChange()" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold">
                                ${this.TITLE_LEVELS.map(l => `<option>${this.esc(l)}</option>`).join("")}
                            </select>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label id="td2-mt-lbl-name" class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Họ và tên ứng viên *</label>
                            <input id="td2-mt-name" required placeholder="Nguyễn Văn A" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold">
                        </div>
                        <div>
                            <label id="td2-mt-lbl-unit" class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Đơn vị / Chi đoàn / Khoa *</label>
                            <input id="td2-mt-unit" required placeholder="Chi đoàn B1D55 / Khoa NV1" class="w-full border border-slate-300 rounded-xl px-3 py-2">
                        </div>
                        <div>
                            <label id="td2-mt-lbl-pos" class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Chức vụ Đoàn / Chuyên môn</label>
                            <input id="td2-mt-pos" placeholder="Bí thư Chi đoàn / Giảng viên" class="w-full border border-slate-300 rounded-xl px-3 py-2">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label id="td2-mt-lbl-gpa" class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Điểm học tập / Năm sinh</label>
                            <input id="td2-mt-gpa" placeholder="VD: 8,75 hoặc 3,52/4,0" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                        </div>
                        <div>
                            <label id="td2-mt-lbl-rl" class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Điểm rèn luyện / Ngoại ngữ</label>
                            <input id="td2-mt-rl" placeholder="VD: 92 điểm / B2" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-semibold">
                        </div>
                        <div>
                            <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Kết luận thẩm định</label>
                            <select id="td2-mt-status" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 font-bold bg-slate-50">
                                ${this.TITLE_STATUSES.map(s => `<option>${this.esc(s)}</option>`).join("")}
                            </select>
                        </div>
                    </div>

                    <!-- Bảng kiểm tiêu chuẩn chi tiết phân 3 nhóm: Bắt buộc / Đạt thêm-Ưu tiên / Hồ sơ giấy -->
                    <div class="bg-amber-50/50 border border-amber-200 rounded-2xl p-3.5 space-y-2.5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span id="td2-mt-checklist-title" class="font-extrabold text-amber-950 uppercase text-[11px]"><i class="fa-solid fa-list-check mr-1.5"></i>Bảng kiểm Tiêu chuẩn & Thành phần Hồ sơ</span>
                            <div class="flex items-center gap-3">
                                <button type="button" onclick="ThiDuaStage2.checkAllCriteriaInModal('required')" class="text-[11px] font-bold text-emerald-700 hover:underline">Đạt đủ bắt buộc</button>
                                <button type="button" onclick="ThiDuaStage2.checkAllCriteriaInModal('all')" class="text-[11px] font-bold text-[#005BAA] hover:underline">Tick tất cả</button>
                                <button type="button" onclick="ThiDuaStage2.checkAllCriteriaInModal('none')" class="text-[11px] font-semibold text-slate-500 hover:underline">Bỏ chọn</button>
                            </div>
                        </div>
                        <div id="td2-mt-checklist" class="space-y-3"></div>
                    </div>

                    <!-- Tải lên minh chứng -->
                    <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span class="font-extrabold text-slate-700 text-[11px] uppercase"><i class="fa-solid fa-paperclip text-[#005BAA] mr-1"></i>Tệp minh chứng đính kèm (Ảnh / PDF / Word)</span>
                            <label class="px-3 py-1 rounded-lg bg-[#005BAA] hover:bg-[#0A3D7A] text-white text-[11px] font-bold cursor-pointer">
                                <i class="fa-solid fa-cloud-arrow-up mr-1"></i>Tải minh chứng lên
                                <input id="td2-mt-file" type="file" multiple accept="image/*,.pdf,.doc,.docx" onchange="ThiDuaStage2.handleEvidenceUpload(event)" class="hidden">
                            </label>
                        </div>
                        <div id="td2-mt-evidence-list" class="space-y-1.5"></div>
                    </div>

                    <div>
                        <label class="block font-bold text-slate-600 uppercase text-[10.5px] mb-1">Nhận xét thẩm định / Thành tích nổi bật / Minh chứng còn thiếu</label>
                        <textarea id="td2-mt-note" rows="2" placeholder="Ghi rõ giấy tờ còn thiếu, kết quả quy đổi chứng chỉ ngoại ngữ hoặc điểm ưu tiên..." class="w-full border border-slate-300 rounded-xl px-3 py-2"></textarea>
                    </div>

                    <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onclick="ThiDuaStage2.closeModal('td2-modal-title')" class="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Hủy</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold shadow">Lưu hồ sơ</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Modal 3: Xem Tra cứu chi tiết Bộ tiêu chuẩn -->
        <div id="td2-modal-guide" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="td2-mg-title" class="font-extrabold text-sm uppercase">Bộ tiêu chuẩn xét duyệt</h3>
                    <button type="button" onclick="ThiDuaStage2.closeModal('td2-modal-guide')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div id="td2-mg-body" class="p-5 overflow-y-auto space-y-4 flex-1 text-xs"></div>
                <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
                    <button type="button" onclick="ThiDuaStage2.closeModal('td2-modal-guide')" class="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold">Đóng</button>
                </div>
            </div>
        </div>

        <!-- Modal 4: Tùy chỉnh Bộ tiêu chí động -->
        <div id="td2-modal-criteria" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-slate-800 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="td2-mcr-title" class="font-extrabold text-sm uppercase">Tùy chỉnh Bộ tiêu chí xét duyệt</h3>
                    <button type="button" onclick="ThiDuaStage2.closeModal('td2-modal-criteria')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div class="p-4 overflow-y-auto space-y-2.5 flex-1">
                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div class="flex items-center gap-2">
                            <span class="font-bold text-slate-600">Khung đang sửa:</span>
                            <select id="td2-mcr-key-select" onchange="ThiDuaStage2.switchCriteriaConfigKey(this.value)" class="border border-slate-300 rounded-lg px-2 py-1 font-bold bg-amber-50 text-amber-900">
                                <option value="sv5t">Sinh viên 5 tốt — Cấp Học viện / Cấp Bộ</option>
                                <option value="sv5t-tw">Sinh viên 5 tốt — Cấp Trung ương</option>
                                <option value="sv5t-tap-the">Tập thể Sinh viên 5 tốt cấp Bộ</option>
                                <option value="sao-thang-gieng">Giải thưởng Sao Tháng Giêng</option>
                                <option value="nha-giao-tre">Nhà giáo trẻ tiêu biểu cấp Bộ</option>
                            </select>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <button type="button" onclick="ThiDuaStage2.resetCriteriaToOfficial()" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">Khôi phục mặc định</button>
                            <button type="button" onclick="ThiDuaStage2.addCriteriaRow()" class="px-3 py-1 rounded-lg bg-[#005BAA] text-white font-bold">+ Thêm mục</button>
                        </div>
                    </div>
                    <div id="td2-mcr-list" class="space-y-2"></div>
                </div>
                <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
                    <button type="button" onclick="ThiDuaStage2.closeModal('td2-modal-criteria')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Đóng</button>
                    <button type="button" onclick="ThiDuaStage2.saveCriteriaConfig()" class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shadow">Lưu Bộ tiêu chí</button>
                </div>
            </div>
        </div>

        <!-- Modal 5: Xem trực tiếp Minh chứng -->
        <div id="td2-modal-evidence" class="hidden fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-[#005BAA] px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="td2-me-title" class="font-extrabold text-sm">Minh chứng hồ sơ</h3>
                    <button type="button" onclick="ThiDuaStage2.closeModal('td2-modal-evidence')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div id="td2-me-body" class="p-4 overflow-y-auto space-y-4 flex-1 bg-slate-50"></div>
            </div>
        </div>

        <!-- Modal 6: Nhập hàng loạt từ File -->
        <div id="td2-modal-import" class="hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
                <div class="bg-gradient-to-r from-[#005BAA] to-amber-600 px-5 py-3.5 text-white flex items-center justify-between">
                    <h3 id="td2-mi-title" class="font-extrabold text-sm uppercase">Nhập hàng loạt từ Excel / Word</h3>
                    <button type="button" onclick="ThiDuaStage2.closeModal('td2-modal-import')" class="text-white/80 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div class="p-4 overflow-y-auto space-y-3 flex-1 text-xs">
                    <div class="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                        <input id="td2-mi-file" type="file" accept=".xlsx,.xls,.csv,.docx,.txt" onchange="ThiDuaStage2.handleImportFile(event)"
                               class="flex-1 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:font-bold file:bg-amber-50 file:text-amber-800">
                        <button type="button" onclick="ThiDuaStage2.downloadImportSample()" class="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-extrabold">
                            <i class="fa-solid fa-download mr-1"></i>Tải Tệp mẫu
                        </button>
                    </div>
                    <details class="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                        <summary class="cursor-pointer font-bold text-[#005BAA]">Hoặc copy bảng từ Excel/Word rồi dán trực tiếp vào đây</summary>
                        <textarea id="td2-mi-paste" rows="3" class="w-full mt-2 border border-slate-300 rounded-xl p-2 font-mono bg-white" placeholder="Dán dữ liệu dạng cột phân cách bằng Tab hoặc dấu | ..."></textarea>
                        <button type="button" onclick="ThiDuaStage2.handleImportPaste()" class="mt-2 px-3 py-1 rounded-lg bg-[#005BAA] text-white font-bold">Đọc dữ liệu vừa dán</button>
                    </details>
                    <div id="td2-mi-status" class="text-slate-500 italic">Chọn tệp Excel/Word hoặc tải tệp mẫu để xem trước dữ liệu trước khi lưu.</div>
                    <div id="td2-mi-preview" class="overflow-x-auto max-h-64 border border-slate-200 rounded-xl hidden"></div>
                </div>
                <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
                    <button type="button" onclick="ThiDuaStage2.closeModal('td2-modal-import')" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Đóng</button>
                    <button id="td2-mi-commit" type="button" disabled onclick="ThiDuaStage2.commitImport()" class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-extrabold shadow">Lưu lên hệ thống</button>
                </div>
            </div>
        </div>`;
        document.body.appendChild(div);
    },

    closeModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add("hidden");
    },

    // --- Xử lý Modal Phân loại ---
    openClassifyModal(id = null) {
        this.ensureModals();
        const r = id ? this.classifications.find(x => x.id === id) : null;
        document.getElementById("td2-mc-id").value = r ? r.id : "";
        document.getElementById("td2-mc-title").textContent = r ? `Cập nhật phân loại: ${r.unit_name}` : "Thêm kết quả Phân loại ĐV & Chi đoàn";
        document.getElementById("td2-mc-year").value = r?.school_year || (this.classYear === "all" ? "2025 - 2026" : this.classYear);
        document.getElementById("td2-mc-group").value = r?.unit_group || "Chi đoàn Học viên";
        document.getElementById("td2-mc-unit").value = r?.unit_name || "";
        const liveOrg = r ? this._findLiveOrgForClass(r) : null;
        const liveMem = parseInt(liveOrg?.member_count, 10) || 0;
        const curMem = parseInt(r?.total_members, 10) || 0;
        document.getElementById("td2-mc-total").value = (curMem === 0 && liveMem > 0) ? liveMem : curMem;
        const liveBox = document.getElementById("td2-mc-live-tccb");
        if (liveBox) {
            if (liveOrg && (liveMem > 0 || liveOrg.decision_no)) {
                liveBox.classList.remove("hidden");
                liveBox.innerHTML = `
                    <span><i class="fa-solid fa-link mr-1 text-teal-600"></i>Liên thông Tổ chức cán bộ: <strong>${liveMem} ĐV</strong>${liveOrg.decision_no ? ` • Số QĐ gần nhất: <strong>${this.esc(liveOrg.decision_no)}</strong>` : ""}</span>
                    ${liveMem > 0 ? `<button type="button" onclick="document.getElementById('td2-mc-total').value=${liveMem}" class="px-2 py-0.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[10.5px] font-bold">Lấy ${liveMem} ĐV</button>` : ""}`;
            } else {
                liveBox.classList.add("hidden");
            }
        }
        document.getElementById("td2-mc-xs").value = r?.count_xs ?? 0;
        document.getElementById("td2-mc-kha").value = r?.count_kha ?? 0;
        document.getElementById("td2-mc-tb").value = r?.count_tb ?? 0;
        document.getElementById("td2-mc-yeu").value = r?.count_yeu ?? 0;
        document.getElementById("td2-mc-rating").value = r?.org_rating || "Hoàn thành tốt nhiệm vụ";
        document.getElementById("td2-mc-rec").checked = !!r?.recommend_award;
        document.getElementById("td2-mc-vio").checked = !!r?.discipline_violation;
        document.getElementById("td2-mc-note").value = r?.note || "";
        document.getElementById("td2-modal-classify").classList.remove("hidden");
    },

    async saveClassify(e) {
        e.preventDefault();
        const id = document.getElementById("td2-mc-id").value;
        const xs = parseInt(document.getElementById("td2-mc-xs").value, 10) || 0;
        const kha = parseInt(document.getElementById("td2-mc-kha").value, 10) || 0;
        const tb = parseInt(document.getElementById("td2-mc-tb").value, 10) || 0;
        const yeu = parseInt(document.getElementById("td2-mc-yeu").value, 10) || 0;
        let total = parseInt(document.getElementById("td2-mc-total").value, 10) || 0;
        if (total === 0 && (xs + kha + tb + yeu) > 0) total = xs + kha + tb + yeu;

        const payload = {
            school_year: document.getElementById("td2-mc-year").value.trim() || "2025 - 2026",
            unit_group: document.getElementById("td2-mc-group").value,
            unit_name: document.getElementById("td2-mc-unit").value.trim(),
            total_members: total,
            count_xs: xs, count_kha: kha, count_tb: tb, count_yeu: yeu,
            org_rating: document.getElementById("td2-mc-rating").value,
            recommend_award: document.getElementById("td2-mc-rec").checked,
            discipline_violation: document.getElementById("td2-mc-vio").checked,
            note: document.getElementById("td2-mc-note").value.trim(),
            updated_by: this.actorName(),
            updated_at: new Date().toISOString()
        };

        try {
            if (id) {
                await this._req(`td_year_classifications?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(payload) });
                this.toast("Đã cập nhật kết quả phân loại!", "success");
            } else {
                payload.created_by = this.actorName();
                await this._req("td_year_classifications", { method: "POST", body: JSON.stringify(payload) });
                this.toast("Đã lưu kết quả phân loại đơn vị!", "success");
            }
            this.closeModal("td2-modal-classify");
            await this.reloadAllWrapper();
        } catch (err) { this.toast("Lỗi lưu phân loại: " + err.message, "error"); }
    },

    // --- Xử lý Modal Ứng viên / Tập thể Danh hiệu ---
    _syncModalLabelsByCategory(cat) {
        const lblName = document.getElementById("td2-mt-lbl-name");
        const inpName = document.getElementById("td2-mt-name");
        const lblUnit = document.getElementById("td2-mt-lbl-unit");
        const inpUnit = document.getElementById("td2-mt-unit");
        const lblPos = document.getElementById("td2-mt-lbl-pos");
        const inpPos = document.getElementById("td2-mt-pos");
        const lblGpa = document.getElementById("td2-mt-lbl-gpa");
        const inpGpa = document.getElementById("td2-mt-gpa");
        const lblRl = document.getElementById("td2-mt-lbl-rl");
        const inpRl = document.getElementById("td2-mt-rl");

        if (cat === "sv5t-tap-the") {
            lblName.textContent = "Tên Tập thể Chi đoàn / LCĐ *";
            inpName.placeholder = "VD: Chi đoàn B1D55";
            lblUnit.textContent = "Trực thuộc / Khối *";
            inpUnit.placeholder = "VD: Liên chi đoàn Khóa D55";
            lblPos.textContent = "Bí thư / Đại diện";
            inpPos.placeholder = "VD: Đ/c Nguyễn Văn A";
            lblGpa.textContent = "Quân số đoàn viên";
            inpGpa.placeholder = "VD: 45 sinh viên";
            lblRl.textContent = "Tỷ lệ SV5T cấp HV / Bộ";
            inpRl.placeholder = "VD: 35% HV (16 SV) • 02 cấp Bộ";
        } else if (cat === "nha-giao-tre") {
            lblName.textContent = "Họ và tên Giảng viên trẻ *";
            inpName.placeholder = "VD: Đại úy Trần Văn B";
            lblUnit.textContent = "Khoa / Bộ môn / Đơn vị *";
            inpUnit.placeholder = "VD: Khoa Nghiệp vụ cơ bản";
            lblPos.textContent = "Học vị / Chức danh & Đoàn";
            inpPos.placeholder = "VD: ThS. Giảng viên / Phó Bí thư LCĐ";
            lblGpa.textContent = "Năm sinh (≤ 35 tuổi)";
            inpGpa.placeholder = "VD: 1993 (33 tuổi)";
            lblRl.textContent = "Ngoại ngữ / Danh hiệu thi đua";
            inpRl.placeholder = "VD: IELTS 6.5 (B2) / CSTĐ cơ sở";
        } else if (cat === "sao-thang-gieng") {
            lblName.textContent = "Họ và tên Cán bộ Đoàn/Hội *";
            inpName.placeholder = "VD: Nguyễn Văn A";
            lblUnit.textContent = "Đơn vị / Chi đoàn *";
            inpUnit.placeholder = "VD: Chi đoàn B2D54";
            lblPos.textContent = "Chức vụ Đoàn (≥ 2 năm, từ BTCĐ+)";
            inpPos.placeholder = "VD: Bí thư Chi đoàn (2,5 năm)";
            lblGpa.textContent = "ĐTBCHT (≥ 3,2/4 hoặc 8,0/10)";
            inpGpa.placeholder = "VD: 3,45/4,0 hoặc 8,6/10";
            lblRl.textContent = "Điểm rèn luyện (≥ 90 / XS)";
            inpRl.placeholder = "VD: 94/100 (Xuất sắc)";
        } else {
            lblName.textContent = "Họ và tên Sinh viên *";
            inpName.placeholder = "VD: Nguyễn Văn A";
            lblUnit.textContent = "Đơn vị / Chi đoàn *";
            inpUnit.placeholder = "VD: Chi đoàn B1D55";
            lblPos.textContent = "Chức vụ / Ngành học";
            inpPos.placeholder = "VD: Đoàn viên / Chuyên ngành An ninh";
            lblGpa.textContent = "ĐTBCHT cả năm (≥ 8,5)";
            inpGpa.placeholder = "VD: 8,72/10";
            lblRl.textContent = "Điểm RL (≥ 8,5 Bộ / ≥ 9,0 TW)";
            inpRl.placeholder = "VD: 9,15 • Tiếng Anh B2";
        }
    },

    openTitleModal(id = null) {
        this.ensureModals();
        const n = id ? this.nominations.find(x => x.id === id) : null;
        const cat = n?.category_key || this.titleCategory;
        const meta = this.TITLE_CATEGORIES[cat] || this.TITLE_CATEGORIES["sv5t"];

        document.getElementById("td2-mt-id").value = n ? n.id : "";
        document.getElementById("td2-mt-title").textContent = n ? `Thẩm định hồ sơ: ${n.full_name}` : `Thêm hồ sơ ${meta.name}`;
        document.getElementById("td2-mt-cat").value = cat;
        document.getElementById("td2-mt-year").value = n?.school_year || (this.titleYear === "all" ? "2025 - 2026" : this.titleYear);
        document.getElementById("td2-mt-level").value = n?.level_target || meta.defaultLevel || "Cấp Bộ Công an";
        document.getElementById("td2-mt-name").value = n?.full_name || "";
        document.getElementById("td2-mt-unit").value = n?.unit_name || "";
        document.getElementById("td2-mt-pos").value = n?.position_title || "";
        document.getElementById("td2-mt-gpa").value = n?.gpa || "";
        document.getElementById("td2-mt-rl").value = n?.training_score || "";
        document.getElementById("td2-mt-status").value = n?.status || "Tiếp nhận";
        document.getElementById("td2-mt-note").value = n?.review_note || "";
        this._editingEvidence = Array.isArray(n?.evidence_files) ? n.evidence_files.map(f => ({ ...f })) : [];

        this._syncModalLabelsByCategory(cat);
        this.renderModalChecklist(n?.criteria_checks || {});
        this.renderModalEvidenceList();
        document.getElementById("td2-modal-title").classList.remove("hidden");
    },

    onModalCatOrLevelChange() {
        const cat = document.getElementById("td2-mt-cat").value;
        const checks = {};
        document.querySelectorAll('#td2-mt-checklist input[type="checkbox"]').forEach(cb => {
            checks[cb.dataset.critKey] = cb.checked;
        });
        this._syncModalLabelsByCategory(cat);
        this.renderModalChecklist(checks);
    },

    renderModalChecklist(existingChecks = {}) {
        const cat = document.getElementById("td2-mt-cat").value;
        const level = document.getElementById("td2-mt-level").value;
        const items = this.getCriteriaFor(cat, level);
        const box = document.getElementById("td2-mt-checklist");
        const titleEl = document.getElementById("td2-mt-checklist-title");

        const reqItems = items.filter(it => (it.group || "required") === "required");
        const bonusItems = items.filter(it => it.group === "bonus");
        const dossierItems = items.filter(it => it.group === "dossier");

        const isSV5T_TW = cat === "sv5t" && level === "Cấp Trung ương";
        titleEl.innerHTML = `<i class="fa-solid fa-list-check mr-1.5"></i>Bảng kiểm Tiêu chuẩn (${isSV5T_TW ? "SV5T Cấp Trung ương: đủ bắt buộc + ≥ 02 đạt thêm" : this.esc((this.TITLE_CATEGORIES[cat] || {}).name || "")})`;

        const renderGroup = (heading, badgeClass, groupItems) => {
            if (!groupItems.length) return "";
            return `
            <div class="space-y-1.5">
                <div class="text-[10.5px] font-black uppercase px-2 py-1 rounded-lg inline-block ${badgeClass}">${heading}</div>
                ${groupItems.map(it => `
                <label class="flex items-start gap-2.5 p-2.5 rounded-xl bg-white border border-slate-200 hover:border-amber-400 cursor-pointer">
                    <input type="checkbox" data-crit-key="${this.esc(it.key)}" data-crit-group="${this.esc(it.group || "required")}" ${existingChecks[it.key] ? "checked" : ""} class="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0">
                    <div class="min-w-0">
                        <div class="font-extrabold text-slate-800">${this.esc(it.label)}</div>
                        ${it.desc ? `<div class="text-[11px] text-slate-600 mt-0.5 leading-relaxed">${this.esc(it.desc)}</div>` : ""}
                        ${it.evidence ? `<div class="text-[10.5px] text-[#005BAA] font-semibold mt-0.5"><i class="fa-solid fa-file-circle-check mr-1"></i>Minh chứng: ${this.esc(it.evidence)}</div>` : ""}
                    </div>
                </label>`).join("")}
            </div>`;
        };

        box.innerHTML = [
            renderGroup(`I. Tiêu chuẩn bắt buộc (${reqItems.length} mục)`, "bg-emerald-100 text-emerald-800", reqItems),
            renderGroup(
                isSV5T_TW
                    ? `II. Tiêu chí đạt thêm — Bắt buộc đạt ≥ 02/${bonusItems.length} mục`
                    : `II. Tiêu chuẩn ưu tiên / Khen thưởng bổ sung (${bonusItems.length} mục)`,
                isSV5T_TW ? "bg-rose-100 text-rose-800" : "bg-indigo-100 text-indigo-800",
                bonusItems
            ),
            renderGroup(`III. Kiểm tra thành phần Hồ sơ giấy (${dossierItems.length} đầu mục)`, "bg-slate-200 text-slate-700", dossierItems)
        ].join("");
    },

    checkAllCriteriaInModal(mode) {
        document.querySelectorAll('#td2-mt-checklist input[type="checkbox"]').forEach(cb => {
            if (mode === "all") cb.checked = true;
            else if (mode === "none") cb.checked = false;
            else if (mode === "required") cb.checked = cb.dataset.critGroup === "required";
        });
    },

    renderModalEvidenceList() {
        const box = document.getElementById("td2-mt-evidence-list");
        if (!this._editingEvidence.length) {
            box.innerHTML = `<div class="text-[11px] text-slate-400 italic">Chưa đính kèm tệp minh chứng nào.</div>`;
            return;
        }
        box.innerHTML = this._editingEvidence.map((f, idx) => `
            <div class="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
                <a href="${this.esc(f.url)}" target="_blank" class="text-[#005BAA] font-bold hover:underline truncate"><i class="fa-solid fa-file-lines mr-1.5"></i>${this.esc(f.name)}</a>
                <button type="button" onclick="ThiDuaStage2._editingEvidence.splice(${idx}, 1); ThiDuaStage2.renderModalEvidenceList()" class="text-rose-500 hover:bg-rose-50 px-1.5 py-0.5 rounded"><i class="fa-solid fa-xmark"></i></button>
            </div>`).join("");
    },

    async handleEvidenceUpload(event) {
        const files = [...(event.target.files || [])];
        if (!files.length) return;
        this.toast(`Đang tải ${files.length} tệp minh chứng lên Supabase Storage...`, "info");
        try {
            for (const f of files) {
                const uploaded = await this.uploadEvidenceFile(f);
                this._editingEvidence.push(uploaded);
            }
            this.renderModalEvidenceList();
            this.toast("Đã tải tệp minh chứng thành công!", "success");
        } catch (err) {
            this.toast(err.message, "error");
        } finally {
            event.target.value = "";
        }
    },

    async saveTitleNomination(e) {
        e.preventDefault();
        const id = document.getElementById("td2-mt-id").value;
        const checks = {};
        document.querySelectorAll('#td2-mt-checklist input[type="checkbox"]').forEach(cb => {
            checks[cb.dataset.critKey] = cb.checked;
        });
        const cat = document.getElementById("td2-mt-cat").value;
        const status = document.getElementById("td2-mt-status").value;
        const yearVal = document.getElementById("td2-mt-year").value.trim() || "2025 - 2026";

        // Cảnh báo mềm khi Nhà giáo trẻ vượt quá 05 chỉ tiêu của T01
        const meta = this.TITLE_CATEGORIES[cat];
        if (meta?.maxQuota && status === "Đạt danh hiệu") {
            const existingAwarded = this.nominations.filter(x => x.id !== id && x.category_key === cat && x.school_year === yearVal && x.status === "Đạt danh hiệu").length;
            if (existingAwarded >= meta.maxQuota) {
                if (!confirm(`Lưu ý: Học viện ANND (T01) giới thiệu tối đa ${meta.maxQuota} cá nhân "${meta.name}" (hiện đã có ${existingAwarded} cá nhân Đạt).\nĐồng chí vẫn muốn lưu hồ sơ này ở trạng thái "Đạt danh hiệu"?`)) {
                    return;
                }
            }
        }

        const payload = {
            category_key: cat,
            school_year: yearVal,
            level_target: document.getElementById("td2-mt-level").value,
            full_name: document.getElementById("td2-mt-name").value.trim(),
            unit_name: document.getElementById("td2-mt-unit").value.trim(),
            position_title: document.getElementById("td2-mt-pos").value.trim(),
            gpa: document.getElementById("td2-mt-gpa").value.trim(),
            training_score: document.getElementById("td2-mt-rl").value.trim(),
            status,
            criteria_checks: checks,
            evidence_files: this._editingEvidence,
            review_note: document.getElementById("td2-mt-note").value.trim(),
            updated_by: this.actorName(),
            updated_at: new Date().toISOString()
        };

        try {
            if (id) {
                await this._req(`td_title_nominations?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(payload) });
                this.toast("Đã cập nhật hồ sơ xét duyệt!", "success");
            } else {
                payload.created_by = this.actorName();
                await this._req("td_title_nominations", { method: "POST", body: JSON.stringify(payload) });
                this.toast("Đã lưu hồ sơ thành công!", "success");
            }
            this.titleCategory = payload.category_key;
            this.closeModal("td2-modal-title");
            await this.reloadAllWrapper();
        } catch (err) {
            if (String(err.message).includes("category_key_check")) {
                this.toast("Vui lòng chạy đoạn SQL mở rộng category_key ('sv5t-tap-the') trên Supabase trước khi lưu Tập thể SV5T!", "error");
            } else {
                this.toast("Lỗi lưu hồ sơ: " + err.message, "error");
            }
        }
    },

    openEvidenceViewer(nomId) {
        this.ensureModals();
        const n = this.nominations.find(x => x.id === nomId);
        if (!n) return;
        const files = Array.isArray(n.evidence_files) ? n.evidence_files : [];
        document.getElementById("td2-me-title").textContent = `Minh chứng hồ sơ: ${n.full_name} (${files.length} tệp)`;
        document.getElementById("td2-me-body").innerHTML = files.map(f => {
            const isImg = /\.(png|jpe?g|gif|webp)$/i.test(f.name || "") || (f.type || "").startsWith("image/");
            const isPdf = /\.pdf$/i.test(f.name || "") || f.type === "application/pdf";
            return `
            <div class="bg-white border border-slate-200 rounded-2xl p-3 space-y-2">
                <div class="flex items-center justify-between">
                    <span class="font-extrabold text-xs text-slate-800">${this.esc(f.name)}</span>
                    <a href="${this.esc(f.url)}" target="_blank" class="px-2.5 py-1 rounded-lg bg-blue-50 text-[#005BAA] text-[11px] font-bold">Mở tab mới</a>
                </div>
                ${isImg ? `<img src="${this.esc(f.url)}" class="max-h-[420px] rounded-xl border border-slate-200 mx-auto object-contain">`
                    : isPdf ? `<iframe src="${this.esc(f.url)}" class="w-full h-[420px] rounded-xl border border-slate-200"></iframe>`
                    : `<div class="text-xs text-slate-500 italic">Tệp tài liệu — bấm "Mở tab mới" để tải về xem.</div>`}
            </div>`;
        }).join("");
        document.getElementById("td2-modal-evidence").classList.remove("hidden");
    },

    // --- Tra cứu chi tiết Bộ tiêu chuẩn chính thức ---
    openCriteriaGuideModal() {
        this.ensureModals();
        const cat = this.titleCategory;
        const meta = this.TITLE_CATEGORIES[cat] || this.TITLE_CATEGORIES["sv5t"];
        document.getElementById("td2-mg-title").textContent = `Tra cứu chi tiết Tiêu chuẩn — ${meta.name}`;

        const renderTable = (heading, items) => `
            <div class="space-y-2">
                <div class="font-black text-[#005BAA] uppercase text-xs">${heading}</div>
                <table class="w-full text-left border-collapse border border-slate-200 rounded-xl overflow-hidden text-[11.5px]">
                    <thead class="bg-slate-100 font-extrabold text-slate-700">
                        <tr>
                            <th class="p-2 border-b border-slate-200 w-1/4">Tiêu chuẩn</th>
                            <th class="p-2 border-b border-slate-200 w-2/5">Nội dung cụ thể</th>
                            <th class="p-2 border-b border-slate-200">Yêu cầu minh chứng</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.map(it => `
                        <tr class="border-b border-slate-100">
                            <td class="p-2 font-bold text-slate-800 align-top">
                                ${this.esc(it.label)}
                                <div class="mt-0.5">
                                    <span class="px-1.5 py-0.5 rounded text-[9.5px] font-bold ${it.group === "bonus" ? "bg-indigo-50 text-indigo-700" : it.group === "dossier" ? "bg-slate-100 text-slate-600" : "bg-emerald-50 text-emerald-700"}">
                                        ${it.group === "bonus" ? "Ưu tiên / Đạt thêm" : it.group === "dossier" ? "Hồ sơ giấy" : "Bắt buộc"}
                                    </span>
                                </div>
                            </td>
                            <td class="p-2 text-slate-700 align-top leading-relaxed">${this.esc(it.desc || "")}</td>
                            <td class="p-2 text-[#005BAA] align-top">${this.esc(it.evidence || "Theo hướng dẫn của Học viện")}</td>
                        </tr>`).join("")}
                    </tbody>
                </table>
            </div>`;

        let html = `<div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-semibold">${this.esc(meta.refDoc)}<div class="text-[11px] font-normal mt-0.5">${this.esc(meta.quotaNote)}</div></div>`;
        if (cat === "sv5t") {
            html += renderTable("A. Sinh viên 5 tốt Cấp Học viện & Cấp Bộ", this.getCriteriaFor("sv5t", "Cấp Bộ Công an"));
            html += renderTable("B. Sinh viên 5 tốt Cấp Trung ương (Đủ tiêu chuẩn bắt buộc + ≥ 02 tiêu chí đạt thêm)", this.getCriteriaFor("sv5t", "Cấp Trung ương"));
        } else {
            html += renderTable(`Khung tiêu chuẩn ${meta.name}`, this.getCriteriaFor(cat, meta.defaultLevel));
        }

        document.getElementById("td2-mg-body").innerHTML = html;
        document.getElementById("td2-modal-guide").classList.remove("hidden");
    },

    // --- Tùy chỉnh Bộ tiêu chí động ---
    openCriteriaConfigModal() {
        this.ensureModals();
        this._editingCriteriaStorageKey = this.titleCategory;
        document.getElementById("td2-mcr-key-select").value = this._editingCriteriaStorageKey;
        this.switchCriteriaConfigKey(this._editingCriteriaStorageKey);
        document.getElementById("td2-modal-criteria").classList.remove("hidden");
    },

    switchCriteriaConfigKey(storageKey) {
        this._editingCriteriaStorageKey = storageKey;
        const custom = this.criteriaMap[storageKey];
        const source = (custom && Array.isArray(custom.criteria_items) && custom.criteria_items.length)
            ? custom.criteria_items
            : (this.DEFAULT_CRITERIA_MAP[storageKey] || this.DEFAULT_CRITERIA_MAP["sv5t"]);
        this._editingCriteriaItems = source.map(it => ({ group: "required", evidence: "", ...it }));
        this.renderCriteriaConfigRows();
    },

    resetCriteriaToOfficial() {
        const key = this._editingCriteriaStorageKey;
        this._editingCriteriaItems = (this.DEFAULT_CRITERIA_MAP[key] || []).map(it => ({ ...it }));
        this.renderCriteriaConfigRows();
        this.toast("Đã nạp lại bộ tiêu chuẩn mặc định (bấm Lưu Bộ tiêu chí để áp dụng).", "info");
    },

    renderCriteriaConfigRows() {
        const box = document.getElementById("td2-mcr-list");
        box.innerHTML = this._editingCriteriaItems.map((it, idx) => `
            <div class="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs space-y-1.5">
                <div class="grid grid-cols-12 gap-2 items-center">
                    <select onchange="ThiDuaStage2._editingCriteriaItems[${idx}].group = this.value" class="col-span-3 border border-slate-300 rounded-lg px-2 py-1.5 font-bold bg-white">
                        <option value="required" ${(it.group || "required") === "required" ? "selected" : ""}>Bắt buộc</option>
                        <option value="bonus" ${it.group === "bonus" ? "selected" : ""}>Ưu tiên / Đạt thêm</option>
                        <option value="dossier" ${it.group === "dossier" ? "selected" : ""}>Hồ sơ giấy</option>
                    </select>
                    <input value="${this.esc(it.label)}" oninput="ThiDuaStage2._editingCriteriaItems[${idx}].label = this.value" placeholder="Tên tiêu chuẩn" class="col-span-8 border border-slate-300 rounded-lg px-2 py-1.5 font-bold bg-white">
                    <button type="button" onclick="ThiDuaStage2._editingCriteriaItems.splice(${idx}, 1); ThiDuaStage2.renderCriteriaConfigRows()" class="col-span-1 text-rose-500 hover:bg-rose-50 py-1.5 rounded-lg"><i class="fa-solid fa-trash"></i></button>
                </div>
                <input value="${this.esc(it.desc || "")}" oninput="ThiDuaStage2._editingCriteriaItems[${idx}].desc = this.value" placeholder="Mô tả chi tiết điều kiện..." class="w-full border border-slate-300 rounded-lg px-2 py-1.5 bg-white">
                <input value="${this.esc(it.evidence || "")}" oninput="ThiDuaStage2._editingCriteriaItems[${idx}].evidence = this.value" placeholder="Yêu cầu minh chứng..." class="w-full border border-blue-200 rounded-lg px-2 py-1 bg-blue-50/30 text-[#005BAA]">
            </div>`).join("");
    },

    addCriteriaRow() {
        this._editingCriteriaItems.push({
            key: "crit_" + Date.now(),
            group: "required",
            label: `${this._editingCriteriaItems.length + 1}. Tiêu chuẩn mới`,
            desc: "",
            evidence: ""
        });
        this.renderCriteriaConfigRows();
    },

    async saveCriteriaConfig() {
        const clean = this._editingCriteriaItems.filter(it => (it.label || "").trim());
        if (!clean.length) { this.toast("Cần ít nhất 1 tiêu chuẩn!", "warning"); return; }
        const key = this._editingCriteriaStorageKey;
        const sel = document.getElementById("td2-mcr-key-select");
        const catName = sel.options[sel.selectedIndex]?.textContent || key;
        try {
            await this._req("td_title_criteria?on_conflict=category_key", {
                method: "POST",
                headers: { "Prefer": "resolution=merge-duplicates,return=minimal" },
                body: JSON.stringify({
                    category_key: key,
                    category_name: catName,
                    criteria_items: clean,
                    updated_by: this.actorName(),
                    updated_at: new Date().toISOString()
                })
            });
            this.closeModal("td2-modal-criteria");
            this.toast(`Đã lưu Bộ tiêu chí mới cho "${catName}"!`, "success");
            await this.reloadAllWrapper();
        } catch (err) { this.toast("Lỗi lưu tiêu chí: " + err.message, "error"); }
    },

    // =========================================================================
    // 7. NHẬP HÀNG LOẠT EXCEL / WORD & XUẤT WORD / CSV
    // =========================================================================
    openImportModal(mode) {
        this.ensureModals();
        this._importMode = mode;
        this._importPreview = [];
        const meta = this.TITLE_CATEGORIES[this.titleCategory] || this.TITLE_CATEGORIES["sv5t"];
        document.getElementById("td2-mi-title").textContent = mode === "classify"
            ? `Nhập hàng loạt Phân loại ĐV & Chi đoàn (${this.classYear})`
            : `Nhập hàng loạt hồ sơ ${meta.name} (${this.titleYear})`;
        document.getElementById("td2-mi-file").value = "";
        document.getElementById("td2-mi-paste").value = "";
        document.getElementById("td2-mi-preview").classList.add("hidden");
        document.getElementById("td2-mi-commit").disabled = true;
        document.getElementById("td2-mi-status").textContent = "Chọn tệp Excel/Word hoặc tải Tệp mẫu để xem trước dữ liệu.";
        document.getElementById("td2-modal-import").classList.remove("hidden");
    },

    async _readMatrix(file) {
        const name = (file.name || "").toLowerCase();
        if (name.endsWith(".xlsx") || name.endsWith(".xls") || name.endsWith(".csv")) {
            if (typeof XLSX === "undefined") throw new Error("Thiếu thư viện đọc Excel (SheetJS).");
            const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
            return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" });
        }
        if (name.endsWith(".docx")) {
            if (typeof mammoth === "undefined") throw new Error("Thiếu thư viện đọc Word (Mammoth).");
            const res = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
            const doc = new DOMParser().parseFromString(res.value, "text/html");
            const m = [];
            doc.querySelectorAll("table tr").forEach(tr => {
                const c = [...tr.querySelectorAll("td,th")].map(x => x.textContent.trim());
                if (c.some(Boolean)) m.push(c);
            });
            return m;
        }
        const txt = await file.text();
        return txt.split(/\r?\n/).filter(Boolean).map(l => l.includes("\t") ? l.split("\t") : l.split(/[|;,]/));
    },

    async handleImportFile(ev) {
        const f = ev.target.files?.[0];
        if (!f) return;
        try {
            const matrix = await this._readMatrix(f);
            this._parseMatrixToPreview(matrix);
        } catch (err) {
            document.getElementById("td2-mi-status").innerHTML = `<span class="text-rose-600 font-bold">Lỗi đọc tệp: ${this.esc(err.message)}</span>`;
        }
    },

    handleImportPaste() {
        const txt = document.getElementById("td2-mi-paste").value;
        const matrix = txt.split(/\r?\n/).filter(Boolean).map(l => l.includes("\t") ? l.split("\t") : l.split("|"));
        this._parseMatrixToPreview(matrix);
    },

    _parseMatrixToPreview(matrix) {
        if (!matrix.length) return;
        const start = /don vi|chi doan|ho ten|ho va ten|stt|tap the/i.test(this._norm((matrix[0] || []).join(" "))) ? 1 : 0;
        const rows = [];
        const meta = this.TITLE_CATEGORIES[this.titleCategory] || this.TITLE_CATEGORIES["sv5t"];
        const yr = this._importMode === "classify"
            ? (this.classYear === "all" ? "2025 - 2026" : this.classYear)
            : (this.titleYear === "all" ? "2025 - 2026" : this.titleYear);

        for (let i = start; i < matrix.length; i++) {
            const c = matrix[i].map(v => String(v ?? "").trim());
            if (!c.some(Boolean)) continue;
            let idx = /^\d{1,4}$/.test(c[0]) && c.length >= 2 ? 1 : 0;
            if (!c[idx] || /^(tong|cong)$/i.test(this._norm(c[idx]))) continue;

            if (this._importMode === "classify") {
                const xs = parseInt(c[idx + 3], 10) || 0;
                const kha = parseInt(c[idx + 4], 10) || 0;
                const tb = parseInt(c[idx + 5], 10) || 0;
                const yeu = parseInt(c[idx + 6], 10) || 0;
                const total = (parseInt(c[idx + 2], 10) || 0) || (xs + kha + tb + yeu);
                const rawRating = c[idx + 7] || "";
                const matchedRating = this.ORG_RATINGS.find(r => this._norm(r).includes(this._norm(rawRating)) && rawRating) || "Hoàn thành tốt nhiệm vụ";
                rows.push({
                    school_year: yr, unit_name: c[idx], unit_group: c[idx + 1] || "Chi đoàn Học viên",
                    total_members: total, count_xs: xs, count_kha: kha, count_tb: tb, count_yeu: yeu,
                    org_rating: matchedRating, note: c[idx + 8] || "",
                    created_by: this.actorName(), updated_by: this.actorName()
                });
            } else {
                rows.push({
                    school_year: yr, category_key: this.titleCategory,
                    full_name: c[idx], unit_name: c[idx + 1] || "",
                    position_title: c[idx + 2] || "", gpa: c[idx + 3] || "",
                    training_score: c[idx + 4] || "", level_target: c[idx + 5] || meta.defaultLevel || "Cấp Bộ Công an",
                    status: "Tiếp nhận", criteria_checks: {}, evidence_files: [],
                    review_note: c[idx + 6] || "",
                    created_by: this.actorName(), updated_by: this.actorName()
                });
            }
        }

        this._importPreview = rows;
        const box = document.getElementById("td2-mi-preview");
        const st = document.getElementById("td2-mi-status");
        const btn = document.getElementById("td2-mi-commit");
        if (!rows.length) {
            st.innerHTML = `<span class="text-amber-700 font-bold">Không tìm thấy dòng hợp lệ nào. Hãy bấm "Tải Tệp mẫu" để xem cấu trúc chuẩn.</span>`;
            box.classList.add("hidden");
            btn.disabled = true;
            return;
        }
        st.innerHTML = `<span class="text-emerald-700 font-bold"><i class="fa-solid fa-circle-check mr-1"></i>Đã đọc ${rows.length} dòng hợp lệ sẵn sàng lưu lên Supabase.</span>`;
        box.classList.remove("hidden");
        btn.disabled = false;
        btn.textContent = `Lưu ${rows.length} dòng lên hệ thống`;
        box.innerHTML = `<table class="w-full text-left border-collapse text-[11px]">
            <thead class="bg-slate-100 font-bold"><tr><th class="p-2">#</th><th class="p-2">${this._importMode === "classify" ? "Đơn vị" : "Họ tên / Tập thể"}</th><th class="p-2">${this._importMode === "classify" ? "Quân số (XS/Khá/TB/Yếu)" : "Đơn vị / Khoa"}</th><th class="p-2">${this._importMode === "classify" ? "Xếp loại Chi đoàn" : "Thông số / Cấp đề nghị"}</th></tr></thead>
            <tbody>${rows.map((r, i) => `<tr class="border-t border-slate-100"><td class="p-1.5">${i + 1}</td><td class="p-1.5 font-bold">${this.esc(r.unit_name || r.full_name)}</td><td class="p-1.5">${this._importMode === "classify" ? `${r.total_members} (${r.count_xs}/${r.count_kha}/${r.count_tb}/${r.count_yeu})` : this.esc(r.unit_name)}</td><td class="p-1.5">${this._importMode === "classify" ? this.esc(r.org_rating) : this.esc(`${r.gpa} | ${r.training_score} | ${r.level_target}`)}</td></tr>`).join("")}</tbody></table>`;
    },

    async commitImport() {
        if (!this._importPreview.length) return;
        const table = this._importMode === "classify" ? "td_year_classifications" : "td_title_nominations";
        try {
            await this._req(table, {
                method: "POST",
                headers: { "Prefer": "return=minimal" },
                body: JSON.stringify(this._importPreview)
            });
            this.closeModal("td2-modal-import");
            this.toast(`Đã nhập thành công ${this._importPreview.length} dòng!`, "success");
            await this.reloadAllWrapper();
        } catch (err) { this.toast("Lỗi nhập dữ liệu: " + err.message, "error"); }
    },

    downloadImportSample() {
        let rows;
        if (this._importMode === "classify") {
            rows = [
                ["STT", "Tên đơn vị / Chi đoàn", "Khối", "Quân số", "Xuất sắc", "Khá", "Trung bình", "Yếu", "Xếp loại Chi đoàn", "Ghi chú"],
                ["1", "Chi đoàn B1D55", "Chi đoàn Học viên", "45", "38", "7", "0", "0", "Hoàn thành xuất sắc nhiệm vụ", "Đề nghị Giấy khen"],
                ["2", "Chi đoàn B2D55", "Chi đoàn Học viên", "44", "30", "13", "1", "0", "Hoàn thành tốt nhiệm vụ", ""]
            ];
        } else if (this.titleCategory === "sv5t-tap-the") {
            rows = [
                ["STT", "Tên Tập thể Chi đoàn / LCĐ", "Khối / Trực thuộc", "Đại diện BCH", "Quân số", "Tỷ lệ SV5T HV / Bộ", "Cấp đề nghị", "Ghi chú"],
                ["1", "Chi đoàn B1D55", "LCĐ Khóa D55", "Bí thư Nguyễn Văn A", "45 SV", "35% HV • 02 Bộ", "Cấp Bộ Công an", "Đủ 5/5 tiêu chuẩn"]
            ];
        } else if (this.titleCategory === "nha-giao-tre") {
            rows = [
                ["STT", "Họ và tên Giảng viên", "Khoa / Bộ môn", "Học vị / Chức danh", "Năm sinh", "Ngoại ngữ / Thi đua", "Cấp đề nghị", "Thành tích nổi bật"],
                ["1", "Đại úy Trần Văn B", "Khoa NV1", "ThS. Giảng viên", "1993", "IELTS 6.5 (B2) / CSTĐ", "Cấp Bộ Công an", "02 bài báo HĐGSNN, hướng dẫn SV NCKH"]
            ];
        } else if (this.titleCategory === "sao-thang-gieng") {
            rows = [
                ["STT", "Họ và tên", "Đơn vị / Chi đoàn", "Chức vụ Đoàn (≥ 2 năm)", "ĐTBCHT (≥ 3.2/4)", "Điểm RL (≥ 90)", "Cấp đề nghị", "Thành tích ưu tiên"],
                ["1", "Nguyễn Văn An", "Chi đoàn B1D54", "Bí thư Chi đoàn (2,5 năm)", "3.55/4.0", "94/100 (XS)", "Cấp Trung ương", "Giải Nhất NCKH cấp trường"]
            ];
        } else {
            rows = [
                ["STT", "Họ và tên", "Đơn vị / Chi đoàn", "Chức vụ", "ĐTBCHT (≥ 8.5)", "Điểm RL / Ngoại ngữ", "Cấp đề nghị", "Ghi chú"],
                ["1", "Nguyễn Văn An", "Chi đoàn B1D55", "Bí thư Chi đoàn", "8.78", "9.2 • B2", "Cấp Trung ương", "Đề tài NCKH cấp Bộ"],
                ["2", "Trần Thị Bình", "Chi đoàn B3D55", "Đoàn viên", "8.62", "8.9 • A2", "Cấp Bộ Công an", "Đội thi Mác-Lênin"]
            ];
        }
        const csv = "\uFEFF" + rows.map(r => r.map(v => `"${v}"`).join(",")).join("\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
        a.download = this._importMode === "classify" ? "Mau_PhanLoai_DoanVien_ChiDoan.csv" : `Mau_DanhSach_${this.titleCategory}.csv`;
        a.click();
    },

    _downloadWord(htmlBody, filename) {
        const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="utf-8"><style>
            @page { size: A4; margin: 2cm 2cm 2cm 3cm; }
            body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.35; color: #000; }
            table { border-collapse: collapse; width: 100%; }
            th, td { border: 1px solid #000; padding: 4pt; }
            .no-border td { border: none; }
        </style></head><body>${htmlBody}</body></html>`;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["\uFEFF" + doc], { type: "application/msword;charset=utf-8" }));
        a.download = filename;
        a.click();
    },

    exportClassifyWord() {
        const list = this.getFilteredClassifications();
        if (!list.length) { this.toast("Không có dữ liệu để xuất Word!", "warning"); return; }
        const now = new Date();
        const body = `
            <table class="no-border" style="margin-bottom:10pt;">
                <tr>
                    <td style="width:45%;text-align:center;">ĐOÀN TNCS HỒ CHÍ MINH<br><b>BCH ĐOÀN HỌC VIỆN ANND</b></td>
                    <td style="width:55%;text-align:center;"><b>ĐOÀN TNCS HỒ CHÍ MINH</b><br><i>Hà Nội, ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}</i></td>
                </tr>
            </table>
            <div style="text-align:center;font-weight:bold;font-size:14pt;margin:10pt 0;">
                BẢNG TỔNG HỢP PHÂN LOẠI RÈN LUYỆN ĐOÀN VIÊN VÀ XẾP LOẠI CHI ĐOÀN<br>
                NĂM HỌC ${this.esc(this.classYear)}
            </div>
            <table>
                <thead><tr><th>STT</th><th>Đơn vị / Chi đoàn</th><th>Tổng ĐV</th><th>Xuất sắc</th><th>Khá</th><th>TB</th><th>Yếu</th><th>Xếp loại Chi đoàn</th></tr></thead>
                <tbody>${list.map((r, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${this.esc(r.unit_name)}</td><td style="text-align:center;">${r.total_members}</td><td style="text-align:center;">${r.count_xs}</td><td style="text-align:center;">${r.count_kha}</td><td style="text-align:center;">${r.count_tb}</td><td style="text-align:center;">${r.count_yeu}</td><td>${this.esc(r.org_rating)}</td></tr>`).join("")}</tbody>
            </table>`;
        this._downloadWord(body, `TongHop_PhanLoai_${this.classYear.replace(/\s+/g, "")}.doc`);
        this.toast("Đã xuất Bảng tổng hợp Phân loại (.doc)!", "success");
    },

    exportClassifyCSV() {
        const list = this.getFilteredClassifications();
        if (!list.length) { this.toast("Không có dữ liệu phân loại để xuất Excel!", "warning"); return; }
        const header = ["STT", "Năm học", "Đơn vị / Chi đoàn", "Khối", "Quân số", "Xuất sắc", "Khá", "TB", "Yếu", "% Xuất sắc", "Xếp loại Chi đoàn", "Ghi chú"];
        const rows = list.map((r, i) => {
            const pct = r.total_members > 0 ? ((r.count_xs * 100) / r.total_members).toFixed(1) + "%" : "0.0%";
            return [i + 1, r.school_year, r.unit_name, r.unit_group, r.total_members, r.count_xs, r.count_kha, r.count_tb, r.count_yeu, pct, r.org_rating, r.note || ""];
        });
        this._downloadCSV(header, rows, `PhanLoai_DoanVien_ChiDoan_${this.classYear.replace(/\s+/g, "")}.csv`);
        this.toast("Đã xuất Bảng Phân loại ra Excel (.csv)!", "success");
    },

    exportTitlesWord() {
        const list = this.getFilteredNominations();
        if (!list.length) { this.toast("Không có hồ sơ ứng viên để xuất Word!", "warning"); return; }
        const meta = this.TITLE_CATEGORIES[this.titleCategory] || this.TITLE_CATEGORIES["sv5t"];
        const now = new Date();
        const body = `
            <table class="no-border" style="margin-bottom:10pt;">
                <tr>
                    <td style="width:45%;text-align:center;">ĐOÀN TNCS HỒ CHÍ MINH<br><b>BCH ĐOÀN HỌC VIỆN ANND</b></td>
                    <td style="width:55%;text-align:center;"><b>ĐOÀN TNCS HỒ CHÍ MINH</b><br><i>Hà Nội, ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}</i></td>
                </tr>
            </table>
            <div style="text-align:center;font-weight:bold;font-size:14pt;margin:10pt 0;">
                DANH SÁCH TRÍCH NGANG THẨM ĐỊNH HỒ SƠ ĐỀ NGHỊ XÉT CHỌN<br>
                ${this.esc(meta.name.toUpperCase())} — NĂM HỌC ${this.esc(this.titleYear)}
            </div>
            <table>
                <thead>
                    <tr>
                        <th>STT</th><th>Họ tên / Tập thể</th><th>Đơn vị / Khoa / Chi đoàn</th><th>Chức vụ</th>
                        <th>Thông số HT/RL</th><th>Tiêu chuẩn & Hồ sơ</th><th>Cấp đề nghị</th><th>Kết quả thẩm định</th>
                    </tr>
                </thead>
                <tbody>
                    ${list.map((n, i) => {
                        const prog = this.getCriteriaProgress(n);
                        return `<tr>
                            <td style="text-align:center;">${i + 1}</td>
                            <td><b>${this.esc(n.full_name)}</b></td>
                            <td>${this.esc(n.unit_name)}</td>
                            <td>${this.esc(n.position_title)}</td>
                            <td style="text-align:center;">${this.esc(n.gpa || "—")} / ${this.esc(n.training_score || "—")}</td>
                            <td style="text-align:center;">BB: ${prog.met}/${prog.total}${prog.bonusTotal ? `<br>ƯT: +${prog.bonusMet}` : ""}${prog.dossierTotal ? `<br>HS: ${prog.dossierMet}/${prog.dossierTotal}` : ""}</td>
                            <td>${this.esc(n.level_target)}</td>
                            <td>${this.esc(n.status)}${n.review_note ? ` (${this.esc(n.review_note)})` : ""}</td>
                        </tr>`;
                    }).join("")}
                </tbody>
            </table>`;
        this._downloadWord(body, `TrichNgang_${this.titleCategory}_${this.titleYear.replace(/\s+/g, "")}.doc`);
        this.toast(`Đã xuất Trích ngang ${meta.name} ra Word (.doc)!`, "success");
    },

    exportTitlesCSV() {
        const list = this.getFilteredNominations();
        if (!list.length) { this.toast("Không có hồ sơ ứng viên để xuất Excel!", "warning"); return; }
        const header = ["STT", "Năm học", "Danh hiệu", "Họ tên / Tập thể", "Đơn vị", "Chức vụ", "HT / Năm sinh", "RL / Ngoại ngữ", "Tiêu chuẩn bắt buộc", "Ưu tiên / Đạt thêm", "Hồ sơ giấy", "Cấp đề nghị", "Trạng thái", "Nhận xét"];
        const meta = this.TITLE_CATEGORIES[this.titleCategory] || this.TITLE_CATEGORIES["sv5t"];
        const rows = list.map((n, i) => {
            const prog = this.getCriteriaProgress(n);
            return [i + 1, n.school_year, meta.name, n.full_name, n.unit_name, n.position_title, n.gpa, n.training_score, `${prog.met}/${prog.total}`, `${prog.bonusMet}/${prog.bonusTotal}`, `${prog.dossierMet}/${prog.dossierTotal}`, n.level_target, n.status, n.review_note || ""];
        });
        this._downloadCSV(header, rows, `DanhSach_${this.titleCategory}_${this.titleYear.replace(/\s+/g, "")}.csv`);
        this.toast(`Đã xuất danh sách ${meta.name} ra Excel (.csv)!`, "success");
    },

    _downloadCSV(header, rows, filename) {
        const escCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
        const csv = "\uFEFF" + [header, ...rows].map(r => r.map(escCsv).join(",")).join("\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
        a.download = filename;
        a.click();
    },

    // =========================================================================
    // 8. THÙNG RÁC TÍCH HỢP CHO HỒ SƠ PHÂN LOẠI & DANH HIỆU (CÓ LỌC & PHÂN TRANG)
    // =========================================================================
    async _reqByIdChunks(table, ids, opts = {}, chunkSize = 30) {
        if (!ids || !ids.length) return;
        for (let i = 0; i < ids.length; i += chunkSize) {
            const chunk = ids.slice(i, i + chunkSize);
            const listStr = chunk.map(id => `"${id}"`).join(",");
            await this._req(`${table}?id=in.(${listStr})`, opts);
        }
    },

    _getStage2TrashItems() {
        const clsItems = this.deletedClassifications.map(r => ({
            key: `cls:${r.id}`,
            id: r.id,
            table: "td_year_classifications",
            kind: "classify",
            badgeLabel: `Phân loại ${r.school_year || ""}`.trim(),
            badgeCls: "bg-teal-50 text-teal-800 border-teal-200",
            title: r.unit_name || "Đơn vị",
            sub: `${r.unit_group || "Chi đoàn"} • ${r.org_rating || ""}${r.total_members ? ` • ${r.total_members} ĐV` : ""}`,
            deleted_by: r.deleted_by || "—",
            deleted_at: r.deleted_at || ""
        }));

        const nomItems = this.deletedNominations.map(n => {
            const meta = this.TITLE_CATEGORIES[n.category_key] || this.TITLE_CATEGORIES["sv5t"];
            return {
                key: `nom:${n.id}`,
                id: n.id,
                table: "td_title_nominations",
                kind: "title",
                badgeLabel: `${meta.short} ${n.school_year || ""}`.trim(),
                badgeCls: "bg-amber-50 text-amber-800 border-amber-200",
                title: n.full_name || "Ứng viên",
                sub: `${n.unit_name || "—"} • ${n.level_target || ""} • ${n.status || ""}`,
                deleted_by: n.deleted_by || "—",
                deleted_at: n.deleted_at || ""
            };
        });

        const all = [...clsItems, ...nomItems].sort((a, b) =>
            String(b.deleted_at || "").localeCompare(String(a.deleted_at || "")) || this._cmpStr(a.title, b.title)
        );
        const q = this._norm(this.trashSearch);
        return all.filter(it => {
            if (this.trashTypeFilter !== "all" && it.kind !== this.trashTypeFilter) return false;
            if (q && !this._norm(`${it.title} ${it.sub} ${it.badgeLabel} ${it.deleted_by}`).includes(q)) return false;
            return true;
        });
    },

    setTrashPage(p) {
        this.trashPage = p;
        this.injectTrashSectionIfNeeded();
    },

    setTrashPageSize(sz) {
        this.trashPageSize = sz === "all" ? "all" : (parseInt(sz, 10) || 20);
        this.trashPage = 1;
        this.injectTrashSectionIfNeeded();
    },

    onTrashSearch(val) {
        this.trashSearch = val;
        this.trashPage = 1;
        this.injectTrashSectionIfNeeded(true);
    },

    resetTrashFilters() {
        this.trashTypeFilter = "all";
        this.trashSearch = "";
        this.trashPage = 1;
        this.injectTrashSectionIfNeeded();
    },

    toggleTrashSelect(key, checked) {
        if (checked) this.selectedTrashKeys.add(key);
        else this.selectedTrashKeys.delete(key);
        this.injectTrashSectionIfNeeded();
    },

    toggleTrashSelectPage(checked) {
        const pg = this._paginate(this._getStage2TrashItems(), this.trashPage, this.trashPageSize);
        if (checked) pg.items.forEach(it => this.selectedTrashKeys.add(it.key));
        else pg.items.forEach(it => this.selectedTrashKeys.delete(it.key));
        this.injectTrashSectionIfNeeded();
    },

    async restoreStage2One(table, id) {
        try {
            await this._req(`${table}?id=eq.${encodeURIComponent(id)}`, {
                method: "PATCH",
                headers: { "Prefer": "return=minimal" },
                body: JSON.stringify({ deleted_at: null, deleted_by: null })
            });
            this.selectedTrashKeys.delete(`${table === "td_year_classifications" ? "cls" : "nom"}:${id}`);
            this.toast("Đã khôi phục mục dữ liệu thành công!", "success");
            await this.reloadAllWrapper();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async hardDeleteStage2One(table, id) {
        if (!this.canLeadAction()) {
            this.toast("Chỉ Phụ trách chính / Admin mới có quyền xóa vĩnh viễn!", "warning");
            return;
        }
        if (!confirm("Xóa VĨNH VIỄN mục này? Thao tác không thể hoàn tác!")) return;
        try {
            await this._req(`${table}?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
            this.selectedTrashKeys.delete(`${table === "td_year_classifications" ? "cls" : "nom"}:${id}`);
            this.toast("Đã xóa vĩnh viễn khỏi cơ sở dữ liệu.", "info");
            await this.reloadAllWrapper();
        } catch (err) { this.toast(err.message, "error"); }
    },

    async restoreSelectedStage2Trash() {
        const visibleKeys = new Set(this._getStage2TrashItems().map(x => x.key));
        const keys = [...this.selectedTrashKeys].filter(k => visibleKeys.has(k));
        if (!keys.length) return;
        const cIds = keys.filter(k => k.startsWith("cls:")).map(k => k.slice(4));
        const nIds = keys.filter(k => k.startsWith("nom:")).map(k => k.slice(4));
        try {
            const patch = { method: "PATCH", headers: { "Prefer": "return=minimal" }, body: JSON.stringify({ deleted_at: null, deleted_by: null }) };
            if (cIds.length) await this._reqByIdChunks("td_year_classifications", cIds, patch);
            if (nIds.length) await this._reqByIdChunks("td_title_nominations", nIds, patch);
            keys.forEach(k => this.selectedTrashKeys.delete(k));
            this.toast(`Đã khôi phục ${keys.length} mục đã chọn!`, "success");
            await this.reloadAllWrapper();
        } catch (err) { this.toast("Lỗi khôi phục: " + err.message, "error"); }
    },

    async hardDeleteSelectedStage2Trash() {
        if (!this.canLeadAction()) {
            this.toast("Chỉ Phụ trách chính / Admin mới có quyền xóa vĩnh viễn!", "warning");
            return;
        }
        const visibleKeys = new Set(this._getStage2TrashItems().map(x => x.key));
        const keys = [...this.selectedTrashKeys].filter(k => visibleKeys.has(k));
        if (!keys.length) return;
        if (!confirm(`Xóa VĨNH VIỄN ${keys.length} mục đã chọn? Thao tác không thể hoàn tác!`)) return;
        const cIds = keys.filter(k => k.startsWith("cls:")).map(k => k.slice(4));
        const nIds = keys.filter(k => k.startsWith("nom:")).map(k => k.slice(4));
        try {
            if (cIds.length) await this._reqByIdChunks("td_year_classifications", cIds, { method: "DELETE" });
            if (nIds.length) await this._reqByIdChunks("td_title_nominations", nIds, { method: "DELETE" });
            keys.forEach(k => this.selectedTrashKeys.delete(k));
            this.toast(`Đã xóa vĩnh viễn ${keys.length} mục!`, "info");
            await this.reloadAllWrapper();
        } catch (err) { this.toast("Lỗi xóa vĩnh viễn: " + err.message, "error"); }
    },

    async restoreAllStage2Trash() {
        const cIds = this.deletedClassifications.map(x => x.id);
        const nIds = this.deletedNominations.map(x => x.id);
        const patch = {
            method: "PATCH",
            headers: { "Prefer": "return=minimal" },
            body: JSON.stringify({ deleted_at: null, deleted_by: null })
        };
        if (cIds.length) await this._reqByIdChunks("td_year_classifications", cIds, patch);
        if (nIds.length) await this._reqByIdChunks("td_title_nominations", nIds, patch);
        this.selectedTrashKeys.clear();
        return cIds.length + nIds.length;
    },

    async emptyAllStage2Trash() {
        const cIds = this.deletedClassifications.map(x => x.id);
        const nIds = this.deletedNominations.map(x => x.id);
        if (cIds.length) await this._reqByIdChunks("td_year_classifications", cIds, { method: "DELETE" });
        if (nIds.length) await this._reqByIdChunks("td_title_nominations", nIds, { method: "DELETE" });
        this.selectedTrashKeys.clear();
        return cIds.length + nIds.length;
    },

    injectTrashSectionIfNeeded(restoreSearchFocus = false) {
        const body = this._findBodyContainer();
        if (!body) return;

        let cursorPos = null;
        if (restoreSearchFocus) {
            const curInp = document.getElementById("td2-trash-search");
            if (curInp && document.activeElement === curInp) {
                cursorPos = curInp.selectionStart;
            }
        }

        const old = document.getElementById("td2-trash-section");
        if (old) old.remove();

        if (!this._isOnTrashTab()) return;

        const total = this.deletedClassifications.length + this.deletedNominations.length;
        if (!total) return;

        // Ẩn thông báo "Thùng rác hiện đang trống." của Chặng 1 khi Chặng 2 đang có hồ sơ trong thùng rác
        let hasStage1TrashAbove = false;
        [...body.children].forEach(el => {
            if (el.id === "td2-trash-section") return;
            if (/Thùng rác hiện đang trống/i.test(el.textContent || "")) {
                el.remove();
            } else {
                hasStage1TrashAbove = true;
            }
        });

        const list = this._getStage2TrashItems();
        const pg = this._paginate(list, this.trashPage, this.trashPageSize);
        this.trashPage = pg.page;

        const isLead = this.canLeadAction();
        const hasActiveFilter = this.trashTypeFilter !== "all" || !!this.trashSearch.trim();
        const allPageSelected = pg.items.length > 0 && pg.items.every(it => this.selectedTrashKeys.has(it.key));
        const selectedCount = [...this.selectedTrashKeys].filter(k => list.some(it => it.key === k)).length;
        const fmtDelDate = iso => {
            if (!iso) return "";
            const [y, m, d] = String(iso).slice(0, 10).split("-");
            return d && m && y ? `${d}/${m}/${y}` : "";
        };

        const rowsHtml = pg.items.length === 0
            ? `<tr><td colspan="5" class="py-10 text-center text-xs text-slate-400">
                Không tìm thấy mục nào khớp bộ lọc.
                ${hasActiveFilter ? `<button onclick="ThiDuaStage2.resetTrashFilters()" class="underline font-bold text-[#005BAA] ml-1">Xóa bộ lọc</button>` : ""}
               </td></tr>`
            : pg.items.map(it => {
                const checked = this.selectedTrashKeys.has(it.key);
                const dStr = fmtDelDate(it.deleted_at);
                return `
                <tr class="border-b border-slate-100 hover:bg-slate-50 transition ${checked ? "bg-amber-50/60" : ""}">
                    <td class="py-2.5 px-2.5 w-9 text-center">
                        <input type="checkbox" ${checked ? "checked" : ""} onchange="ThiDuaStage2.toggleTrashSelect('${this.esc(it.key)}', this.checked)" class="w-4 h-4 accent-amber-600 cursor-pointer">
                    </td>
                    <td class="py-2.5 px-2.5 whitespace-nowrap">
                        <span class="inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${it.badgeCls}">${this.esc(it.badgeLabel)}</span>
                    </td>
                    <td class="py-2.5 px-2.5">
                        <div class="font-extrabold text-xs text-slate-800">${this.esc(it.title)}</div>
                        <div class="text-[11px] text-slate-500 mt-0.5">${this.esc(it.sub)}</div>
                    </td>
                    <td class="py-2.5 px-2.5 text-xs text-slate-500 whitespace-nowrap">
                        ${this.esc(it.deleted_by)}${dStr ? ` • ${dStr}` : ""}
                    </td>
                    <td class="py-2.5 px-2.5 text-right whitespace-nowrap">
                        <button onclick="ThiDuaStage2.restoreStage2One('${it.table}', '${it.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs mr-1">
                            <i class="fa-solid fa-rotate-left mr-1"></i>Khôi phục
                        </button>
                        ${isLead ? `<button onclick="ThiDuaStage2.hardDeleteStage2One('${it.table}', '${it.id}')" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs">Xóa hẳn</button>` : ""}
                    </td>
                </tr>`;
            }).join("");

        const sec = document.createElement("div");
        sec.id = "td2-trash-section";
        sec.className = `${hasStage1TrashAbove ? "mt-4 " : ""}space-y-3`;
        sec.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2 bg-amber-50/70 border border-amber-200 rounded-2xl px-4 py-3">
                <div class="text-xs font-extrabold text-amber-900 uppercase">
                    <i class="fa-solid fa-layer-group mr-1.5"></i>Hồ sơ Phân loại & Danh hiệu trong Thùng rác (${total} mục)
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <button onclick="ThiDuaStage2.restoreAllStage2Trash().then(() => { ThiDuaStage2.toast('Đã khôi phục toàn bộ ${total} hồ sơ Phân loại & Danh hiệu!', 'success'); ThiDuaStage2.reloadAllWrapper(); }).catch(e => ThiDuaStage2.toast(e.message, 'error'))"
                            class="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-extrabold">
                        <i class="fa-solid fa-rotate-left mr-1"></i>Khôi phục tất cả (${total})
                    </button>
                    ${isLead ? `<button onclick="if(confirm('Xóa VĨNH VIỄN toàn bộ ${total} hồ sơ Phân loại & Danh hiệu trong Thùng rác?\\nThao tác không thể hoàn tác!')) ThiDuaStage2.emptyAllStage2Trash().then(() => { ThiDuaStage2.toast('Đã dọn sạch ${total} hồ sơ khỏi Thùng rác!', 'info'); ThiDuaStage2.reloadAllWrapper(); }).catch(e => ThiDuaStage2.toast(e.message, 'error'))"
                            class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-xs">
                        <i class="fa-solid fa-trash-can mr-1"></i>Dọn sạch (${total})
                    </button>` : ""}
                </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl p-3">
                <div class="flex flex-wrap items-center gap-2">
                    <div class="relative">
                        <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-2.5 top-1/2 -translate-y-1/2"></i>
                        <input id="td2-trash-search" value="${this.esc(this.trashSearch)}" oninput="ThiDuaStage2.onTrashSearch(this.value)"
                               placeholder="Tìm đơn vị, ứng viên, năm học..." class="pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs w-56 outline-none focus:border-amber-500">
                    </div>
                    <select onchange="ThiDuaStage2.trashTypeFilter = this.value; ThiDuaStage2.trashPage = 1; ThiDuaStage2.injectTrashSectionIfNeeded()"
                            class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50">
                        <option value="all" ${this.trashTypeFilter === "all" ? "selected" : ""}>Tất cả nhóm (${total})</option>
                        <option value="classify" ${this.trashTypeFilter === "classify" ? "selected" : ""}>Phân loại ĐV & Chi đoàn (${this.deletedClassifications.length})</option>
                        <option value="title" ${this.trashTypeFilter === "title" ? "selected" : ""}>Danh hiệu Tiêu biểu (${this.deletedNominations.length})</option>
                    </select>
                    ${hasActiveFilter ? `<button onclick="ThiDuaStage2.resetTrashFilters()" class="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold"><i class="fa-solid fa-filter-circle-xmark mr-1"></i>Xóa lọc</button>` : ""}
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    ${selectedCount > 0 ? `
                    <button onclick="ThiDuaStage2.restoreSelectedStage2Trash()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">
                        <i class="fa-solid fa-rotate-left mr-1"></i>Khôi phục ${selectedCount} mục đã chọn
                    </button>
                    ${isLead ? `<button onclick="ThiDuaStage2.hardDeleteSelectedStage2Trash()" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold">
                        <i class="fa-solid fa-trash mr-1"></i>Xóa hẳn ${selectedCount} mục
                    </button>` : ""}
                    <button onclick="ThiDuaStage2.selectedTrashKeys.clear(); ThiDuaStage2.injectTrashSectionIfNeeded()" class="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-600 text-xs font-bold">Bỏ chọn</button>`
                    : `<span class="text-xs text-slate-500">Đang xem <strong>${pg.startIdx}–${pg.endIdx}</strong> / <strong>${list.length}</strong> mục</span>`}
                </div>
            </div>

            <div class="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase select-none">
                            <tr>
                                <th class="py-2.5 px-2.5 w-9 text-center">
                                    <input type="checkbox" ${allPageSelected ? "checked" : ""} title="Chọn / Bỏ chọn tất cả dòng trên trang này" onchange="ThiDuaStage2.toggleTrashSelectPage(this.checked)" class="w-4 h-4 accent-amber-600 cursor-pointer">
                                </th>
                                <th class="py-2.5 px-2.5 whitespace-nowrap">Phân loại</th>
                                <th class="py-2.5 px-2.5">Nội dung đã xóa</th>
                                <th class="py-2.5 px-2.5 whitespace-nowrap">Người xóa</th>
                                <th class="py-2.5 px-2.5 text-right whitespace-nowrap">Thao tác</th>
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
                    pageSize: this.trashPageSize,
                    unitLabel: "mục",
                    onPageChangeFn: "ThiDuaStage2.setTrashPage",
                    onSizeChangeFn: "ThiDuaStage2.setTrashPageSize"
                })}
            </div>`;
        body.appendChild(sec);

        if (restoreSearchFocus && cursorPos !== null) {
            const newInp = document.getElementById("td2-trash-search");
            if (newInp) {
                newInp.focus();
                newInp.setSelectionRange(cursorPos, cursorPos);
            }
        }
    },

    // =========================================================================
    // 9. HOOK CẮM RÚT ĐỘC LẬP VÀO ThiDuaApp (ZERO-DOWNTIME + CHỐNG MẤT TAB)
    // =========================================================================
    _isSyncing: false,
    _observer: null,

    _tabProp() {
        if (typeof ThiDuaApp === "undefined") return "activeTab";
        for (const k of ["activeTab", "subTab", "currentTab", "tab"]) {
            if (k in ThiDuaApp) return k;
        }
        return "activeTab";
    },

    _getCurrentTab() {
        if (typeof ThiDuaApp === "undefined") return "";
        return ThiDuaApp[this._tabProp()] || "";
    },

    _findTabBar() {
        const direct = ["td-tabs", "td-subtabs", "td-tab-bar", "td-nav-tabs"];
        for (const id of direct) {
            const el = document.getElementById(id);
            if (el) return el;
        }
        const ws = document.getElementById("td-workspace");
        if (!ws) return null;
        const trashBtn = [...ws.querySelectorAll("button")].find(b => /Thùng rác/i.test(b.textContent));
        return trashBtn ? trashBtn.parentElement : null;
    },

    _findBodyContainer() {
        const direct = ["td-tab-body", "td-tab-content", "td-content", "td-body"];
        for (const id of direct) {
            const el = document.getElementById(id);
            if (el) return el;
        }
        const bar = this._findTabBar();
        if (bar && bar.nextElementSibling) return bar.nextElementSibling;
        return null;
    },

    _isOnTrashTab() {
        if (this._getCurrentTab() === "trash") return true;
        const bar = this._findTabBar();
        if (!bar) return false;
        const trashBtn = [...bar.querySelectorAll("button")].find(b => /Thùng rác/i.test(b.textContent));
        if (!trashBtn) return false;
        return /border-amber|text-amber|bg-amber-600/i.test(trashBtn.className || "");
    },

    syncTabsUI() {
        if (this._isSyncing) return;
        const bar = this._findTabBar();
        if (!bar) return;

        this._isSyncing = true;
        try {
            // Giữ gọn cả 5 mục trên đúng 1 hàng ngang (không rớt dòng mục 5)
            bar.classList.remove("flex-wrap");
            bar.classList.add("flex-nowrap", "overflow-x-auto");

            bar.querySelectorAll("[data-td2-tab]").forEach(b => b.remove());

            const nativeBtns = [...bar.querySelectorAll("button")];
            nativeBtns.forEach(b => b.classList.add("whitespace-nowrap", "shrink-0"));

            const trashBtn = nativeBtns.find(b => /Thùng rác/i.test(b.textContent));
            const curTab = this._getCurrentTab();

            if (trashBtn) {
                trashBtn.innerHTML = trashBtn.innerHTML.replace(/3\.\s*Thùng rác/i, "5. Thùng rác");
                const s1Trash = (ThiDuaApp.deletedPeriods?.length || 0)
                    + (ThiDuaApp.deletedEntries?.length || 0)
                    + (ThiDuaApp.deletedCampaigns?.length || 0)
                    + (ThiDuaApp.deletedNominees?.length || 0);
                const totalTrash = s1Trash + this.deletedClassifications.length + this.deletedNominations.length;
                const badge = trashBtn.querySelector("span:last-child");
                if (badge && /^\d+$/.test(badge.textContent.trim())) {
                    badge.textContent = String(totalTrash);
                }
            }

            const makeBtn = (key, icon, label, count) => {
                const active = curTab === key;
                const btn = document.createElement("button");
                btn.type = "button";
                btn.dataset.td2Tab = key;
                btn.onclick = () => this.switchStage2Tab(key);
                btn.className = active
                    ? "whitespace-nowrap shrink-0 px-3 py-2.5 text-xs font-extrabold border-b-2 border-amber-600 text-amber-700 bg-amber-50/40 transition flex items-center gap-1.5"
                    : "whitespace-nowrap shrink-0 px-3 py-2.5 text-xs font-extrabold border-b-2 border-transparent text-slate-600 hover:text-amber-700 hover:bg-slate-50 transition flex items-center gap-1.5";
                btn.innerHTML = `
                    <i class="fa-solid ${icon}"></i>
                    <span>${label}</span>
                    <span class="px-1.5 py-0.5 rounded-full text-[10px] ${active ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}">${count}</span>`;
                return btn;
            };

            const btn3 = makeBtn("classify", "fa-clipboard-check", "3. Phân loại ĐV & Chi đoàn", this.classifications.length);
            const btn4 = makeBtn("titles", "fa-star", "4. SV5T • Sao TG • Nhà giáo trẻ", this.nominations.length);

            if (trashBtn) {
                bar.insertBefore(btn3, trashBtn);
                bar.insertBefore(btn4, trashBtn);
            } else {
                bar.appendChild(btn3);
                bar.appendChild(btn4);
            }

            // Khi đang mở mục 3 hoặc 4 thì bỏ gạch chân vàng trên các nút 1, 2, 5
            if (curTab === "classify" || curTab === "titles") {
                nativeBtns.forEach(b => {
                    b.classList.remove("bg-amber-600", "text-white", "shadow-sm", "border-amber-600", "border-amber-500", "text-amber-700", "text-amber-600", "bg-amber-50", "bg-amber-50/40");
                    b.classList.add("border-transparent", "text-slate-600");
                });
            }
        } finally {
            this._isSyncing = false;
        }
    },

    attachWorkspaceObserver() {
        const ws = document.getElementById("td-workspace");
        if (!ws || typeof MutationObserver === "undefined") return;
        if (this._observer) {
            this._observer.disconnect();
            this._observer = null;
        }
        this._observer = new MutationObserver(() => {
            if (this._isSyncing) return;
            const bar = this._findTabBar();
            if (!bar) return;
            const missingStage2Tabs = bar.querySelectorAll("[data-td2-tab]").length < 2;
            const trashBtn = [...bar.querySelectorAll("button")].find(b => /Thùng rác/i.test(b.textContent));
            const wrongTrashNum = trashBtn && /3\.\s*Thùng rác/i.test(trashBtn.textContent);

            if (missingStage2Tabs || wrongTrashNum) {
                this.syncTabsUI();
            }
            if (this._isOnTrashTab() && (this.deletedClassifications.length + this.deletedNominations.length) > 0) {
                const body = this._findBodyContainer();
                const hasEmptyGhost = body && /Thùng rác hiện đang trống/i.test(body.textContent || "");
                if (!document.getElementById("td2-trash-section") || hasEmptyGhost) {
                    this.injectTrashSectionIfNeeded();
                }
            }
        });
        this._observer.observe(ws, { childList: true, subtree: true });
    },

    switchStage2Tab(key) {
        if (typeof ThiDuaApp !== "undefined") {
            ThiDuaApp[this._tabProp()] = key;
        }
        this.syncTabsUI();
        this.renderActiveStage2Tab();
    },

    renderActiveStage2Tab() {
        const cur = this._getCurrentTab();
        const body = this._findBodyContainer();
        if (!body) return;
        if (cur === "classify") this.renderClassifyTab(body);
        else if (cur === "titles") this.renderTitlesTab(body);
        this.syncTabsUI();
    },

    async reloadAllWrapper() {
        if (typeof ThiDuaApp !== "undefined" && typeof ThiDuaApp.reloadAll === "function") {
            await ThiDuaApp.reloadAll();
        } else {
            await this.loadStage2Data();
            this.renderActiveStage2Tab();
        }
    },

    install() {
        if (this._installed || typeof ThiDuaApp === "undefined") return;
        this._installed = true;

        // 1. Móc vào mount / renderShell để gắn MutationObserver ngay khi dựng giao diện
        ["mount", "renderShell"].forEach(fnName => {
            if (typeof ThiDuaApp[fnName] !== "function") return;
            const orig = ThiDuaApp[fnName];
            ThiDuaApp[fnName] = function () {
                const out = orig.apply(this, arguments);
                ThiDuaStage2.attachWorkspaceObserver();
                ThiDuaStage2.syncTabsUI();
                return out;
            };
        });

        // 2. Móc vào reloadAll để nạp song song dữ liệu Phân loại & Danh hiệu
        if (typeof ThiDuaApp.reloadAll === "function") {
            const origReload = ThiDuaApp.reloadAll;
            ThiDuaApp.reloadAll = async function () {
                await ThiDuaStage2.loadStage2Data();
                const res = await origReload.apply(this, arguments);
                ThiDuaStage2.attachWorkspaceObserver();
                ThiDuaStage2.syncTabsUI();
                const cur = ThiDuaStage2._getCurrentTab();
                if (cur === "classify" || cur === "titles") {
                    ThiDuaStage2.renderActiveStage2Tab();
                } else {
                    ThiDuaStage2.injectTrashSectionIfNeeded();
                }
                return res;
            };
        }

        // 3. Móc vào tất cả hàm chuyển tab của ThiDuaApp (tránh mất 2 mục khi bấm Thùng rác / Mục 1 / Mục 2)
        const switchMethodNames = ["switchTab", "switchSubTab", "setTab", "selectTab", "changeTab"];
        switchMethodNames.forEach(fnName => {
            if (typeof ThiDuaApp[fnName] !== "function") return;
            const origSwitch = ThiDuaApp[fnName];
            ThiDuaApp[fnName] = function (tabArg) {
                if (tabArg === "classify" || tabArg === "titles") {
                    ThiDuaStage2.switchStage2Tab(tabArg);
                    return;
                }
                const out = origSwitch.apply(this, arguments);
                ThiDuaStage2.syncTabsUI();
                if (tabArg === "trash" || ThiDuaStage2._isOnTrashTab()) {
                    ThiDuaStage2.injectTrashSectionIfNeeded();
                }
                return out;
            };
        });

        // 4. Móc vào các hàm render của ThiDuaApp
        const renderMethodNames = [
            "render", "renderAll", "renderWorkspace", "renderActiveContent",
            "renderActiveTab", "renderBody", "renderContent",
            "renderTabs", "renderSubTabs", "renderTabBar", "renderTrash"
        ];
        renderMethodNames.forEach(fnName => {
            if (typeof ThiDuaApp[fnName] !== "function") return;
            const origFn = ThiDuaApp[fnName];
            ThiDuaApp[fnName] = function () {
                const cur = ThiDuaStage2._getCurrentTab();
                const isTabOnly = /Tabs|TabBar|All|Workspace|^render$/i.test(fnName);
                if ((cur === "classify" || cur === "titles") && !isTabOnly) {
                    ThiDuaStage2.renderActiveStage2Tab();
                    return;
                }
                const out = origFn.apply(this, arguments);
                ThiDuaStage2.syncTabsUI();
                if (cur === "classify" || cur === "titles") {
                    ThiDuaStage2.renderActiveStage2Tab();
                } else if (ThiDuaStage2._isOnTrashTab()) {
                    ThiDuaStage2.injectTrashSectionIfNeeded();
                }
                return out;
            };
        });

        // 5. Móc vào nút Khôi phục tất cả & Dọn sạch Thùng rác
        if (typeof ThiDuaApp.restoreAllTrash === "function") {
            const origRestore = ThiDuaApp.restoreAllTrash;
            ThiDuaApp.restoreAllTrash = async function () {
                await ThiDuaStage2.restoreAllStage2Trash();
                return await origRestore.apply(this, arguments);
            };
        }
        if (typeof ThiDuaApp.emptyAllTrash === "function") {
            const origEmpty = ThiDuaApp.emptyAllTrash;
            ThiDuaApp.emptyAllTrash = async function () {
                if (ThiDuaStage2.canLeadAction()) await ThiDuaStage2.emptyAllStage2Trash();
                return await origEmpty.apply(this, arguments);
            };
        }

        if (document.getElementById("td-workspace")) {
            this.attachWorkspaceObserver();
            this.loadStage2Data().then(() => {
                this.syncTabsUI();
                this.injectTrashSectionIfNeeded();
            });
        }
    }
};

document.addEventListener("DOMContentLoaded", () => ThiDuaStage2.install());
if (document.readyState !== "loading") ThiDuaStage2.install();

// Tự động làm mới quân số từ Tổ chức cán bộ khi chuyển từ tab Tổ chức quay lại tab Thi đua
let _td2LastFocusSync = 0;
window.addEventListener("focus", () => {
    const now = Date.now();
    if (now - _td2LastFocusSync < 5000) return;
    if (typeof ThiDuaStage2 !== "undefined" && ThiDuaStage2._getCurrentTab() === "classify") {
        _td2LastFocusSync = now;
        ThiDuaStage2.loadStage2Data().then(() => ThiDuaStage2.renderActiveStage2Tab());
    }
});
