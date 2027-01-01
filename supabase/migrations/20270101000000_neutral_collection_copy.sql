-- Removes the assumption that the recipient is "she". Only touches the original seeded text.
UPDATE public.collections
SET description = 'Flowers that don''t wilt, made to be kept.'
WHERE description = 'Flowers that don''t wilt. Sit on her shelf forever.';
