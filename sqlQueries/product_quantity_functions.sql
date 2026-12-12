-- SQL functions for product quantity management

-- Function to increment product quantity (for order cancellation/refunds)
CREATE OR REPLACE FUNCTION increment_product_quantity(
    product_id_param UUID,
    amount_to_add INTEGER
)
RETURNS INTEGER AS $$
DECLARE
    new_quantity INTEGER;
BEGIN
    -- Update the product quantity and return the new value
    UPDATE products 
    SET quantity = quantity + amount_to_add,
        updated_at = NOW()
    WHERE id = product_id_param
    RETURNING quantity INTO new_quantity;
    
    RETURN new_quantity;
END;
$$ LANGUAGE plpgsql;

-- Function to decrement product quantity (for order placement)
CREATE OR REPLACE FUNCTION decrement_product_quantity(
    product_id_param UUID,
    amount_to_subtract INTEGER
)
RETURNS INTEGER AS $$
DECLARE
    current_quantity INTEGER;
    new_quantity INTEGER;
BEGIN
    -- Get current quantity
    SELECT quantity INTO current_quantity
    FROM products
    WHERE id = product_id_param;
    
    -- Check if we have enough stock
    IF current_quantity < amount_to_subtract THEN
        RAISE EXCEPTION 'Insufficient stock. Available: %, Requested: %', current_quantity, amount_to_subtract;
    END IF;
    
    -- Update the product quantity and return the new value
    UPDATE products 
    SET quantity = quantity - amount_to_subtract,
        updated_at = NOW()
    WHERE id = product_id_param
    RETURNING quantity INTO new_quantity;
    
    RETURN new_quantity;
END;
$$ LANGUAGE plpgsql;

-- Function to check product availability
CREATE OR REPLACE FUNCTION check_product_availability(
    product_id_param UUID,
    requested_quantity INTEGER
)
RETURNS BOOLEAN AS $$
DECLARE
    available_quantity INTEGER;
BEGIN
    SELECT quantity INTO available_quantity
    FROM products
    WHERE id = product_id_param;
    
    RETURN available_quantity >= requested_quantity;
END;
$$ LANGUAGE plpgsql;

-- Function to get low stock products (quantity <= 5)
CREATE OR REPLACE FUNCTION get_low_stock_products()
RETURNS TABLE (
    id UUID,
    name VARCHAR(255),
    quantity INTEGER,
    category_id UUID
) AS $$
BEGIN
    RETURN QUERY
    SELECT p.id, p.name, p.quantity, p.category_id
    FROM products p
    WHERE p.quantity <= 5 AND p.status = 'active'
    ORDER BY p.quantity ASC;
END;
$$ LANGUAGE plpgsql;

-- Add comments to document the functions
COMMENT ON FUNCTION increment_product_quantity IS 'Increments product quantity (used for order cancellation/refunds)';
COMMENT ON FUNCTION decrement_product_quantity IS 'Decrements product quantity (used for order placement)';
COMMENT ON FUNCTION check_product_availability IS 'Checks if a product has sufficient stock for a given quantity';
COMMENT ON FUNCTION get_low_stock_products IS 'Returns products with low stock (quantity <= 5)';
