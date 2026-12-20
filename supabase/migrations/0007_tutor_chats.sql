-- CourseHub search: tutor chats are kept so they can be read again and searched.
--   chat  one conversation with a lesson's tutor   key: courseId/lessonId/chatId
-- Additive only: widens the kind check. Safe to re-run.
alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check
  check (kind in ('completion','note','override','certificate','work','profile','attempt','review','saved','item','chat'));
