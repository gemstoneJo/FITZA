-- 시연용 회원 데이터 (일반·관리자·시연용)
--   user@fitza.com (일반), admin@fitza.com (관리자), demo@fitza.com (시연용)
-- ⚠️ 인바디 insert는 실행할 때마다 2줄씩 추가되니 한 번만 실행하세요.

-- 관리자 권한
update profiles
set role = 'ADMIN'
where profile_id = (select id from auth.users where email = 'admin@fitza.com');

-- 시연용 회원 인바디 샘플 (한 달 전, 오늘)
insert into inbody (user_id, height_cm, weight_kg, body_fat_pct, muscle_kg, measured_at)
select id, 165.0, 62.0, 28.5, 23.1, now() - interval '30 days'
from auth.users where email = 'demo@fitza.com'
union all
select id, 165.0, 60.4, 26.9, 23.4, now()
from auth.users where email = 'demo@fitza.com';