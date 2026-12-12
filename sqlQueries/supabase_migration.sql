-- Create cod_allowed_pincodes table
CREATE TABLE IF NOT EXISTS cod_allowed_pincodes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  pincode VARCHAR(6) NOT NULL UNIQUE,
  city VARCHAR(255),
  state VARCHAR(255),
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index on pincode for faster searches
CREATE INDEX IF NOT EXISTS idx_cod_pincodes_pincode ON cod_allowed_pincodes(pincode);

-- Create index on active status
CREATE INDEX IF NOT EXISTS idx_cod_pincodes_active ON cod_allowed_pincodes(active);

-- Enable Row Level Security (optional, adjust based on your auth setup)
-- ALTER TABLE cod_allowed_pincodes ENABLE ROW LEVEL SECURITY;

