-- =========================================================================
-- TÙY CHỌN DỰ PHÒNG (Chỉ cần chạy trong Supabase SQL Editor nếu bạn đã tắt
-- quyền xem OpenAPI spec công khai cho anon key).
-- Hàm này CHỈ ĐỌC tên bảng, tên cột và chú thích bảng trong schema public.
-- =========================================================================

CREATE OR REPLACE FUNCTION public.get_public_schema_map()
RETURNS TABLE (
    table_name text,
    table_comment text,
    columns text[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT
        c.table_name::text,
        COALESCE(obj_description((quote_ident(c.table_schema) || '.' || quote_ident(c.table_name))::regclass, 'pg_class'), '')::text AS table_comment,
        array_agg(c.column_name::text ORDER BY c.ordinal_position) AS columns
    FROM information_schema.columns c
    JOIN information_schema.tables t
      ON t.table_schema = c.table_schema AND t.table_name = c.table_name
    WHERE c.table_schema = 'public'
      AND t.table_type = 'BASE TABLE'
    GROUP BY c.table_schema, c.table_name
    ORDER BY c.table_name;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_schema_map() TO anon, authenticated;

-- Mẹo: Bạn có thể gắn mô tả trực tiếp lên bảng trong SQL để Bản đồ tự đọc:
-- COMMENT ON TABLE public.td_scores IS 'Bảng điểm thi đua các Liên chi đoàn';
