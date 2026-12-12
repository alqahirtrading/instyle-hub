-- Create promo_codes table
CREATE TABLE IF NOT EXISTS promo_codes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  code VARCHAR(50) UNIQUE NOT NULL,
  discount DECIMAL(10,2) NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('percentage', 'fixed', 'free_delivery')),
  title VARCHAR(255) NOT NULL,
  active BOOLEAN DEFAULT true,
  start_date TIMESTAMP WITH TIME ZONE NOT NULL,
  end_date TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  description TEXT,
  usage_limit INTEGER DEFAULT NULL,
  usage_count INTEGER DEFAULT 0,
  min_order_amount DECIMAL(10,2) DEFAULT NULL
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_promo_codes_code ON promo_codes(code);
CREATE INDEX IF NOT EXISTS idx_promo_codes_active ON promo_codes(active);
CREATE INDEX IF NOT EXISTS idx_promo_codes_dates ON promo_codes(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_promo_codes_type ON promo_codes(type);

-- Add RLS (Row Level Security) policies
ALTER TABLE promo_codes ENABLE ROW LEVEL SECURITY;

-- Policy for admins to manage all promo codes
CREATE POLICY "Admins can manage all promo codes" ON promo_codes
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.user_type = 'admin'
    )
  );

-- Policy for merchants to view their own promo codes (if needed)
CREATE POLICY "Merchants can view promo codes" ON promo_codes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.user_type IN ('admin', 'merchant')
    )
  );

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_promo_codes_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_promo_codes_updated_at
  BEFORE UPDATE ON promo_codes
  FOR EACH ROW
  EXECUTE FUNCTION update_promo_codes_updated_at();

-- Insert some sample promo codes
INSERT INTO promo_codes (code, discount, type, title, active, start_date, end_date, description, usage_limit, min_order_amount) VALUES
('WELCOME10', 10.00, 'percentage', 'Welcome Discount', true, NOW(), NOW() + INTERVAL '30 days', '10% off for new customers', 100, 50.00),
('SAVE20', 20.00, 'fixed', 'Save ₹20', true, NOW(), NOW() + INTERVAL '7 days', 'Save $20 on orders over $100', 50, 100.00),
('SUMMER25', 25.00, 'percentage', 'Summer Sale', true, NOW(), NOW() + INTERVAL '60 days', '25% off summer collection', 200, 75.00),
('FLASH50', 50.00, 'fixed', 'Flash Sale', false, NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 hour', 'Flash sale - expired', 10, 200.00),
('FREEDELIVERY', 0.00, 'free_delivery', 'Free Delivery', true, NOW(), NOW() + INTERVAL '90 days', 'Free delivery on all orders', 500, 30.00),
('FIRSTORDER', 15.00, 'percentage', 'First Order Special', true, NOW(), NOW() + INTERVAL '365 days', '15% off your first order', 1000, 25.00);
