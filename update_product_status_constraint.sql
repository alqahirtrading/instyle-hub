-- Update the products table to allow 'waiting_for_admin_approval' status
-- First, drop the existing constraint
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_status_check;

-- Add the new constraint with the additional status
ALTER TABLE products ADD CONSTRAINT products_status_check 
CHECK (status IN ('active', 'inactive', 'draft', 'archived', 'waiting_for_admin_approval'));

-- Update the default status to 'waiting_for_admin_approval'
ALTER TABLE products ALTER COLUMN status SET DEFAULT 'waiting_for_admin_approval';
