-- CourseHub practice: four new record kinds for the mastery and review features.
--   attempt  one saved answer (never edited)            key: courseId/time/random
--   review   an item's place in the review queue (FSRS)  key: courseId/itemId
--   saved    a lesson component's saved state            key: courseId/lessonId/part
--   item     a question made by the Teach me tutor       key: courseId/itemId
-- Additive only: widens the kind check. Safe to re-run.
alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check
  check (kind in ('completion','note','override','certificate','work','profile','attempt','review','saved','item'));
