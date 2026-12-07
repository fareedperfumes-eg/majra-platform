-- MAJRA platform — سكيما الباك-إند (Vercel + Postgres).
-- ملف تصميم جاهز للنشر، مش مربوط بالبناء الستاتيك الحالي (GitHub Pages).
-- التنفيذ: psql "$DATABASE_URL" -f backend/schema.sql

create extension if not exists pgcrypto;

-- ── الهوية
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text,
  role text not null default 'student' check (role in ('student', 'admin')),
  created_at timestamptz not null default now()
);

-- جلسات magic link: بنخزّن هاش التوكن بس، مش التوكن نفسه.
create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- ── التقدم والدرجات
create table if not exists progress (
  user_id uuid not null references users(id) on delete cascade,
  unit_id text not null,
  check_score int check (check_score between 0 and 100),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, unit_id)
);

create table if not exists certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  level_id text not null,
  issued_at timestamptz not null default now(),
  unique (user_id, level_id)
);

-- ── قواعد الوصول (تحكم إداري)
create table if not exists access_rules (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('track', 'series', 'level', 'unit')),
  target_id text not null,
  audience_type text not null check (audience_type in ('all', 'user', 'group')),
  audience_id text,
  state text not null check (state in ('open', 'locked', 'paid')),
  price_egp numeric(10, 2),
  starts_at timestamptz,
  ends_at timestamptz,
  note text,
  created_by uuid references users(id),
  created_at timestamptz not null default now(),
  constraint audience_id_shape check (
    (audience_type = 'all' and audience_id is null)
    or (audience_type <> 'all' and audience_id is not null)
  ),
  constraint price_only_for_paid check (
    (state = 'paid' and price_egp is not null) or (state <> 'paid' and price_egp is null)
  ),
  constraint window_order check (starts_at is null or ends_at is null or starts_at < ends_at)
);

create table if not exists audience_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists group_members (
  group_id uuid not null references audience_groups(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  primary key (group_id, user_id)
);

-- ── فهارس الحسم
create index if not exists access_rules_target_idx on access_rules (target_type, target_id);
create index if not exists access_rules_audience_idx on access_rules (audience_type, audience_id);
create index if not exists group_members_user_idx on group_members (user_id);
create index if not exists progress_user_idx on progress (user_id);

-- ── قاعدة التقدم (منفصلة عن قواعد الإدارة)
-- المستوى التاني مقفول لحد ما: كل وحدات المستوى الأول تخلص + درجة 70٪ في اختباره + الشهادة تتصدر.
create table if not exists level_requirements (
  level_id text primary key,
  previous_level_id text references level_requirements(level_id),
  min_score int not null default 70 check (min_score between 0 and 100),
  require_certificate boolean not null default true
);
