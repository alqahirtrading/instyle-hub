-- Migration: Update Invoice Number Format to Sequential
-- Changes invoice number format from INV-YYYYMMDD-XXXXX to INS-001, INS-002, etc.
-- This migration creates a sequence and updates the generate_invoice_number() function

-- Step 1: Create PostgreSQL sequence for sequential invoice numbers
-- This ensures thread-safe sequential number generation
CREATE SEQUENCE IF NOT EXISTS invoice_number_seq START WITH 1;

-- Step 2: Update generate_invoice_number() function to use sequential format
CREATE OR REPLACE FUNCTION generate_invoice_number()
RETURNS TEXT AS $$
DECLARE
    sequence_num INTEGER;
    invoice_num TEXT;
BEGIN
    -- Get next sequential number from sequence
    sequence_num := nextval('invoice_number_seq');
    
    -- Format: INS-XXX where XXX is zero-padded 3-digit number
    -- Examples: INS-001, INS-002, INS-010, INS-100
    invoice_num := 'INS-' || LPAD(sequence_num::TEXT, 3, '0');
    
    RETURN invoice_num;
END;
$$ LANGUAGE plpgsql;

-- Add comment to document the new format
COMMENT ON FUNCTION generate_invoice_number() IS 'Generates sequential invoice numbers in format INS-001, INS-002, etc. Uses invoice_number_seq sequence for thread-safe generation.';

