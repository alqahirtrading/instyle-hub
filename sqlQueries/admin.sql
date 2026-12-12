-- Create admin table
CREATE TABLE IF NOT EXISTS admin (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  uid UUID UNIQUE NOT NULL, -- Supabase Auth user ID
  email VARCHAR(255) UNIQUE NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'admin',
  is_sub_admin BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index on uid for faster lookups
CREATE INDEX IF NOT EXISTS idx_admin_uid ON admin(uid);

-- Create index on email for faster lookups
CREATE INDEX IF NOT EXISTS idx_admin_email ON admin(email);

-- Create index on role for filtering
CREATE INDEX IF NOT EXISTS idx_admin_role ON admin(role);

-- Enable Row Level Security
ALTER TABLE admin ENABLE ROW LEVEL SECURITY;

-- Create RLS policy for admins to view all admin records
CREATE POLICY "Admins can view all admin records" ON admin
  FOR SELECT USING (true);

-- Create RLS policy for admins to insert admin records
CREATE POLICY "Admins can insert admin records" ON admin
  FOR INSERT WITH CHECK (true);

-- Create RLS policy for admins to update admin records
CREATE POLICY "Admins can update admin records" ON admin
  FOR UPDATE USING (true);

-- Create RLS policy for admins to delete admin records
CREATE POLICY "Admins can delete admin records" ON admin
  FOR DELETE USING (true);

-- Optional: More secure RLS policy using uid (uncomment if you want stricter security)
-- CREATE POLICY "Users can only access their own admin record" ON admin
--   FOR ALL USING (uid = auth.uid());
