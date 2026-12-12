-- Rename "60 Min · Grocery" urgent delivery section to "Grocery".
UPDATE urgent_delivery
SET title = 'Grocery', updated_at = now()
WHERE title = '60 Min · Grocery'
   OR id = '839cefc4-bff8-4a9a-a078-4999eb99a1f6';
