-- 0188 รูปถ่ายในฟอร์มที่เปิดเป็นลิงก์สาธารณะ (เพิ่มอย่างเดียว ไม่แก้ข้อมูลเดิม · รันซ้ำได้)
--   pos_form_response_files  รูปที่คนตอบแนบ · ผูกกับรหัสการส่ง (client_id) ก่อนส่ง แล้วผูกกับคำตอบ (response_id) ตอนส่งสำเร็จ
--   ตัวไฟล์อยู่ bucket ส่วนตัว form-evidence/public/… เปิดดูได้เฉพาะคนที่ดูคำตอบของฟอร์มนั้นได้
--   พนักงานที่กรอกผ่านลิงก์ของทีม (/f/<ฟอร์ม>) ไม่ใช้ตารางนี้: ลง pos_form_runs / pos_form_files / pos_form_submissions เหมือนกรอกในแอปทุกอย่าง
create table if not exists pos_form_response_files (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references pos_forms(id),
  client_id uuid not null,
  response_id uuid references pos_form_responses(id) on delete cascade,
  field_id text not null check (length(field_id) between 1 and 40),
  path text not null unique, mime text not null, size_bytes int not null check (size_bytes > 0),
  created_at timestamptz not null default now(), deleted_at timestamptz
);
create index if not exists pos_form_response_files_client on pos_form_response_files(client_id) where deleted_at is null;
create index if not exists pos_form_response_files_resp on pos_form_response_files(response_id) where response_id is not null;
create index if not exists pos_form_response_files_open on pos_form_response_files(form_id, created_at desc) where response_id is null;
alter table pos_form_response_files enable row level security;
revoke all on pos_form_response_files from public, anon, authenticated;
grant all on pos_form_response_files to service_role;
notify pgrst, 'reload schema';
