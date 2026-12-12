-- Create invoices table for tracking merchant invoices
-- Invoices are generated automatically when orders are completed
-- Invoice amount is calculated from product_price only (excluding delivery fees, discounts, etc.)

CREATE TABLE IF NOT EXISTS invoices (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    merchant_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    invoice_amount DECIMAL(10,2) NOT NULL CHECK (invoice_amount >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue')),
    due_date DATE NOT NULL,
    payment_date TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_invoices_merchant_id ON invoices(merchant_id);
CREATE INDEX IF NOT EXISTS idx_invoices_order_id ON invoices(order_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_due_date ON invoices(due_date);
CREATE INDEX IF NOT EXISTS idx_invoices_payment_date ON invoices(payment_date);
CREATE INDEX IF NOT EXISTS idx_invoices_invoice_number ON invoices(invoice_number);

-- Add comments to document the table and fields
COMMENT ON TABLE invoices IS 'Invoices generated for merchants when orders are completed. Invoice amount is calculated from product prices only.';
COMMENT ON COLUMN invoices.order_id IS 'Reference to the order this invoice is for';
COMMENT ON COLUMN invoices.merchant_id IS 'ID of the merchant (product owner) who should receive payment';
COMMENT ON COLUMN invoices.invoice_number IS 'Unique invoice number in sequential format (e.g., INS-001, INS-002, etc.)';
COMMENT ON COLUMN invoices.invoice_amount IS 'Total invoice amount calculated from order_items.total_price (product_price * quantity only, excluding delivery fees and discounts)';
COMMENT ON COLUMN invoices.status IS 'Invoice status: pending (not paid, due_date in future), paid (payment_date is set), overdue (pending and due_date in past)';
COMMENT ON COLUMN invoices.due_date IS 'Date when payment is due (calculated as order.created_at + 30 days by default)';
COMMENT ON COLUMN invoices.payment_date IS 'Timestamp when payment was received';

-- Enable Row Level Security
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Merchants can view their own invoices
DROP POLICY IF EXISTS "Merchants can view their own invoices" ON invoices;
CREATE POLICY "Merchants can view their own invoices" ON invoices
    FOR SELECT USING (auth.uid() = merchant_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_invoices_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for updated_at
DROP TRIGGER IF EXISTS trigger_update_invoices_updated_at ON invoices;
CREATE TRIGGER trigger_update_invoices_updated_at
    BEFORE UPDATE ON invoices
    FOR EACH ROW
    EXECUTE FUNCTION update_invoices_updated_at();
