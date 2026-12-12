-- Allow soft delete: add 'deleted' to products.status so merchants can hide products without removing the row
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_status_check;

ALTER TABLE products ADD CONSTRAINT products_status_check
CHECK (status IN ('active', 'inactive', 'draft', 'archived', 'waiting_for_admin_approval', 'deleted'));
