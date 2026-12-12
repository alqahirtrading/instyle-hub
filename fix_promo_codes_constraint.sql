-- Fix promo_codes table constraint to allow 'free_delivery' type
-- Run this in your Supabase SQL Editor

-- First, drop the existing constraint
ALTER TABLE promo_codes DROP CONSTRAINT IF EXISTS promo_codes_type_check;

-- Add the new constraint that includes 'free_delivery'
ALTER TABLE promo_codes ADD CONSTRAINT promo_codes_type_check 
CHECK (type IN ('percentage', 'fixed', 'free_delivery'));

-- Success message
SELECT 'Constraint updated successfully!' as status;
