create table if not exists public.teacher_classrooms (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  subject text not null check (length(trim(subject)) > 0),
  grade_or_form text not null check (length(trim(grade_or_form)) > 0),
  curriculum text not null check (curriculum in ('CBC', 'KCSE')),
  schedule text not null default '',
  room text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists teacher_classrooms_teacher_created_idx
  on public.teacher_classrooms (teacher_id, created_at desc);

alter table public.teacher_classrooms enable row level security;

create policy "Teachers can view own classrooms"
  on public.teacher_classrooms for select to authenticated
  using (
    teacher_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'educator')
    )
  );

create policy "Teachers can create own classrooms"
  on public.teacher_classrooms for insert to authenticated
  with check (
    teacher_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'educator')
    )
  );

create policy "Teachers can update own classrooms"
  on public.teacher_classrooms for update to authenticated
  using (
    teacher_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'educator')
    )
  )
  with check (
    teacher_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'educator')
    )
  );

create policy "Teachers can delete own classrooms"
  on public.teacher_classrooms for delete to authenticated
  using (
    teacher_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'educator')
    )
  );
