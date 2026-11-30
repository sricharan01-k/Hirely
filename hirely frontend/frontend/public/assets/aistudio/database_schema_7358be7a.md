# Database Schema: Hirely (Supabase / Postgres)

No login in the MVP. Users are identified by an anonymous `device_id` generated on the client. The server uses the service-role key; Row Level Security is enabled and no public write policies exist.

## ER overview
```mermaid
erDiagram
  PROFILES ||--o{ APPLICATIONS : makes
  JOBS ||--o{ APPLICATIONS : receives
  PROFILES { uuid id PK
    text device_id
    text language
    text job_category
    int years
    text area
    int expected_salary }
  JOBS { uuid id PK
    text title
    text category
    text area
    int salary_monthly
    text employer
    bool is_sample }
  APPLICATIONS { uuid id PK
    uuid profile_id FK
    uuid job_id FK
    text status }
```

## schema.sql
```sql
create extension if not exists "pgcrypto";

create type job_category as enum ('security','driver','cook','helper','delivery');
create type app_status   as enum ('sent','viewed','interview','rejected');
create type lang_code    as enum ('te','hi','en');

create table jobs (
  id             uuid primary key default gen_random_uuid(),
  title          text not null,
  category       job_category not null,
  area           text not null,
  salary_monthly integer not null check (salary_monthly > 0),
  employer       text not null,
  is_sample      boolean not null default true,
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);
create index jobs_category_area_idx on jobs (category, area) where active;

create table profiles (
  id              uuid primary key default gen_random_uuid(),
  device_id       text not null,
  language        lang_code not null default 'te',
  job_category    job_category not null,
  years           integer not null check (years between 0 and 60),
  area            text not null,
  expected_salary integer check (expected_salary > 0),
  created_at      timestamptz not null default now()
);
create index profiles_device_idx on profiles (device_id);

create table applications (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  job_id     uuid not null references jobs(id) on delete cascade,
  status     app_status not null default 'sent',
  created_at timestamptz not null default now(),
  unique (profile_id, job_id)
);

-- Row Level Security
alter table jobs         enable row level security;
alter table profiles     enable row level security;
alter table applications enable row level security;

-- Public can read active jobs only (anon key). Everything else goes through the server.
create policy "read active jobs" on jobs for select using (active = true);
```

## seed.sql (sample data, clearly marked)
```sql
insert into jobs (title, category, area, salary_monthly, employer) values
 ('Security Guard','security','Gachibowli',16000,'Sample Employer A'),
 ('Security Guard','security','Madhapur',15000,'Sample Employer B'),
 ('Driver','driver','Kukatpally',18000,'Sample Employer C'),
 ('Driver','driver','Secunderabad',20000,'Sample Employer D'),
 ('Cook','cook','Ameerpet',14000,'Sample Employer E'),
 ('Cook','cook','Hitech City',16000,'Sample Employer F'),
 ('Helper','helper','Uppal',12000,'Sample Employer G'),
 ('Helper','helper','LB Nagar',12500,'Sample Employer H'),
 ('Delivery Rider','delivery','Madhapur',17000,'Sample Employer I'),
 ('Delivery Rider','delivery','Kukatpally',16500,'Sample Employer J');
```

## Matching query
```sql
select * from jobs
where active and category = $1
order by (area = $2) desc, salary_monthly desc
limit $3;
```
Exact area match first, then other areas of the same category.

## Data rules
- Never store audio or raw transcripts.
- `years`: 0-60. `salary`: positive integers in rupees per month.
- Sample jobs keep `is_sample = true`; the UI shows a "SAMPLE" badge.
- Delete a profile (and cascading applications) on request.
