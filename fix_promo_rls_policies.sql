-- Fix RLS policies for promo_codes table
-- Run this in your Supabase SQL Editor

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Admins can manage all promo codes" ON promo_codes;
DROP POLICY IF EXISTS "Merchants can view promo codes" ON promo_codes;

-- Create a policy that allows everyone to read promo codes
CREATE POLICY "Anyone can view promo codes" ON promo_codes
  FOR SELECT USING (true);

-- Create a policy that allows admins to manage promo codes
CREATE POLICY "Admins can manage promo codes" ON promo_codes
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.user_type = 'admin'
    )
  );

-- Success message
SELECT 'RLS policies updated successfully!' as status;
