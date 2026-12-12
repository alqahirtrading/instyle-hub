-- Add price column to urgent_delivery table
-- Option 1: If table is empty or you want to set a default value for existing rows
ALTER TABLE urgent_delivery 
ADD COLUMN IF NOT EXISTS price DECIMAL(10,2) DEFAULT 0.00 NOT NULL;

-- Add check constraint for price >= 0
ALTER TABLE urgent_delivery 
ADD CONSTRAINT check_price_non_negative CHECK (price >= 0);

-- Option 2: If you need to add it as nullable first, then update values, then make it NOT NULL
-- Step 1: Add column as nullable
-- ALTER TABLE urgent_delivery 
-- ADD COLUMN IF NOT EXISTS price DECIMAL(10,2);

-- Step 2: Update existing rows with a default value (replace 0.00 with your desired default)
-- UPDATE urgent_delivery 
-- SET price = 0.00 
-- WHERE price IS NULL;

-- Step 3: Add check constraint
-- ALTER TABLE urgent_delivery 
-- ADD CONSTRAINT check_price_non_negative CHECK (price >= 0);

-- Step 4: Make column NOT NULL
-- ALTER TABLE urgent_delivery 
-- ALTER COLUMN price SET NOT NULL;

