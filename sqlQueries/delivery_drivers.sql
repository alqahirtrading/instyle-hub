-- Create delivery_drivers table
CREATE TABLE IF NOT EXISTS delivery_drivers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  profile_photo TEXT, -- URL to profile photo
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(255),
  license_number VARCHAR(50),
  vehicle_type VARCHAR(50), -- e.g., 'motorcycle', 'car', 'bicycle'
  vehicle_plate VARCHAR(20),
  status VARCHAR(20) DEFAULT 'active', -- 'active', 'inactive', 'busy', 'offline'
  rating DECIMAL(3,2) DEFAULT 0.00, -- 0.00 to 5.00
  total_deliveries INTEGER DEFAULT 0,
  total_earnings DECIMAL(10,2) DEFAULT 0.00,
  address TEXT,
  city VARCHAR(100),
  state VARCHAR(100),
  zip_code VARCHAR(20),
  date_of_birth DATE,
  emergency_contact_name VARCHAR(255),
  emergency_contact_phone VARCHAR(20),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_delivery_drivers_name ON delivery_drivers(name);
CREATE INDEX IF NOT EXISTS idx_delivery_drivers_phone ON delivery_drivers(phone);
CREATE INDEX IF NOT EXISTS idx_delivery_drivers_email ON delivery_drivers(email);
CREATE INDEX IF NOT EXISTS idx_delivery_drivers_status ON delivery_drivers(status);
CREATE INDEX IF NOT EXISTS idx_delivery_drivers_city ON delivery_drivers(city);
CREATE INDEX IF NOT EXISTS idx_delivery_drivers_created_at ON delivery_drivers(created_at);

-- Enable Row Level Security
ALTER TABLE delivery_drivers ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for admin access
CREATE POLICY "Admin users can select delivery drivers" ON delivery_drivers
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM admin 
      WHERE admin.uid = auth.uid()
    )
  );

CREATE POLICY "Admin users can insert delivery drivers" ON delivery_drivers
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM admin 
      WHERE admin.uid = auth.uid()
    )
  );

CREATE POLICY "Admin users can update delivery drivers" ON delivery_drivers
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM admin 
      WHERE admin.uid = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM admin 
      WHERE admin.uid = auth.uid()
    )
  );

CREATE POLICY "Admin users can delete delivery drivers" ON delivery_drivers
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM admin 
      WHERE admin.uid = auth.uid()
    )
  );

-- Insert sample data
INSERT INTO delivery_drivers (
  name, 
  phone, 
  email, 
  license_number, 
  vehicle_type, 
  vehicle_plate, 
  status, 
  rating, 
  total_deliveries, 
  total_earnings, 
  city, 
  state
) VALUES 
(
  'John Smith',
  '+1-555-0123',
  'john.smith@example.com',
  'DL123456789',
  'motorcycle',
  'ABC-123',
  'active',
  4.8,
  150,
  2500.00,
  'New York',
  'NY'
),
(
  'Sarah Johnson',
  '+1-555-0124',
  'sarah.johnson@example.com',
  'DL987654321',
  'car',
  'XYZ-789',
  'active',
  4.9,
  200,
  3200.00,
  'Los Angeles',
  'CA'
),
(
  'Mike Wilson',
  '+1-555-0125',
  'mike.wilson@example.com',
  'DL456789123',
  'bicycle',
  'BIKE-001',
  'busy',
  4.7,
  75,
  1200.00,
  'Chicago',
  'IL'
),
(
  'Emily Davis',
  '+1-555-0126',
  'emily.davis@example.com',
  'DL789123456',
  'motorcycle',
  'DEF-456',
  'offline',
  4.6,
  100,
  1800.00,
  'Miami',
  'FL'
),
(
  'David Brown',
  '+1-555-0127',
  'david.brown@example.com',
  'DL321654987',
  'car',
  'GHI-012',
  'inactive',
  4.5,
  50,
  900.00,
  'Seattle',
  'WA'
);

-- Create a function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_delivery_drivers_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_delivery_drivers_updated_at
  BEFORE UPDATE ON delivery_drivers
  FOR EACH ROW
  EXECUTE FUNCTION update_delivery_drivers_updated_at();
