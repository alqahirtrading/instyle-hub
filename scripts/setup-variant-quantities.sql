-- Setup script for variant quantity management
-- Run this script in your Supabase SQL editor to enable variant quantity updates

-- First, let's check if the functions already exist
DO $$
BEGIN
    -- Drop existing functions if they exist
    DROP FUNCTION IF EXISTS decrement_product_and_variant_quantities_for_order(UUID, INTEGER, TEXT, TEXT, TEXT);
    DROP FUNCTION IF EXISTS restore_product_and_variant_quantities_for_cancelled_order(UUID, INTEGER, TEXT, TEXT, TEXT);
    
    RAISE NOTICE 'Dropped existing functions';
END $$;

-- Now create the new functions
-- Function to decrement product quantity and variant quantities for orders
CREATE OR REPLACE FUNCTION decrement_product_and_variant_quantities_for_order(
    product_id_param UUID,
    quantity_to_subtract INTEGER,
    variant_id_param TEXT DEFAULT NULL,
    selected_size_param TEXT DEFAULT NULL,
    selected_color_param TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    current_quantity INTEGER;
    new_quantity INTEGER;
    current_variants JSONB;
    updated_variants JSONB;
    variant_index INTEGER;
    variant_quantity INTEGER;
    new_variant_quantity INTEGER;
    variant_found BOOLEAN := FALSE;
BEGIN
    -- Get current product data with row lock
    SELECT quantity, variants INTO current_quantity, current_variants
    FROM products
    WHERE id = product_id_param
    FOR UPDATE;
    
    -- Check if product exists
    IF current_quantity IS NULL THEN
        RAISE EXCEPTION 'Product not found: %', product_id_param;
    END IF;
    
    -- If variant information is provided, update variant quantities
    IF variant_id_param IS NOT NULL OR selected_size_param IS NOT NULL OR selected_color_param IS NOT NULL THEN
        -- Check if product has variants
        IF current_variants IS NULL OR jsonb_array_length(current_variants) = 0 THEN
            RAISE EXCEPTION 'Product does not have variants';
        END IF;
        
        -- Find and update the specific variant
        updated_variants := current_variants;
        
        -- Try to find variant by ID first
        IF variant_id_param IS NOT NULL THEN
            FOR variant_index IN 0..jsonb_array_length(current_variants) - 1 LOOP
                IF (current_variants->variant_index->>'id')::TEXT = variant_id_param THEN
                    variant_quantity := (current_variants->variant_index->>'quantity')::INTEGER;
                    
                    -- Check if we have enough stock in this variant
                    IF variant_quantity < quantity_to_subtract THEN
                        RAISE EXCEPTION 'Insufficient stock in variant. Available: %, Requested: %', variant_quantity, quantity_to_subtract;
                    END IF;
                    
                    -- Calculate new variant quantity
                    new_variant_quantity := variant_quantity - quantity_to_subtract;
                    
                    -- Update the variant quantity
                    updated_variants := jsonb_set(
                        updated_variants,
                        ARRAY[variant_index::TEXT, 'quantity'],
                        to_jsonb(new_variant_quantity)
                    );
                    
                    variant_found := TRUE;
                    EXIT;
                END IF;
            END LOOP;
        END IF;
        
        -- If variant not found by ID, try to find by size and color
        IF NOT variant_found AND (selected_size_param IS NOT NULL OR selected_color_param IS NOT NULL) THEN
            FOR variant_index IN 0..jsonb_array_length(current_variants) - 1 LOOP
                DECLARE
                    variant_size TEXT := current_variants->variant_index->>'size';
                    variant_color TEXT := current_variants->variant_index->>'color';
                BEGIN
                    -- Check if size and color match (if provided)
                    IF (selected_size_param IS NULL OR variant_size = selected_size_param) AND
                       (selected_color_param IS NULL OR variant_color = selected_color_param) THEN
                        
                        variant_quantity := (current_variants->variant_index->>'quantity')::INTEGER;
                        
                        -- Check if we have enough stock in this variant
                        IF variant_quantity < quantity_to_subtract THEN
                            RAISE EXCEPTION 'Insufficient stock in variant % - % (Available: %, Requested: %)', 
                                COALESCE(variant_size, 'N/A'), 
                                COALESCE(variant_color, 'N/A'), 
                                variant_quantity, 
                                quantity_to_subtract;
                        END IF;
                        
                        -- Calculate new variant quantity
                        new_variant_quantity := variant_quantity - quantity_to_subtract;
                        
                        -- Update the variant quantity
                        updated_variants := jsonb_set(
                            updated_variants,
                            ARRAY[variant_index::TEXT, 'quantity'],
                            to_jsonb(new_variant_quantity)
                        );
                        
                        variant_found := TRUE;
                        EXIT;
                    END IF;
                END;
            END LOOP;
        END IF;
        
        -- If no variant was found, raise an exception
        IF NOT variant_found THEN
            RAISE EXCEPTION 'Variant not found for size: %, color: %, variant_id: %', 
                COALESCE(selected_size_param, 'N/A'), 
                COALESCE(selected_color_param, 'N/A'), 
                COALESCE(variant_id_param, 'N/A');
        END IF;
        
        -- Update the product with new variant quantities
        UPDATE products 
        SET 
            variants = updated_variants,
            updated_at = NOW()
        WHERE id = product_id_param;
    END IF;
    
    -- Update main product quantity (for backward compatibility and total tracking)
    -- Check if we have enough stock
    IF current_quantity < quantity_to_subtract THEN
        RAISE EXCEPTION 'Insufficient stock. Available: %, Requested: %', current_quantity, quantity_to_subtract;
    END IF;
    
    -- Calculate new quantity
    new_quantity := current_quantity - quantity_to_subtract;
    
    -- Update the main quantity
    UPDATE products 
    SET 
        quantity = new_quantity,
        updated_at = NOW()
    WHERE id = product_id_param;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to restore variant quantities when orders are cancelled
CREATE OR REPLACE FUNCTION restore_product_and_variant_quantities_for_cancelled_order(
    product_id_param UUID,
    quantity_to_restore INTEGER,
    variant_id_param TEXT DEFAULT NULL,
    selected_size_param TEXT DEFAULT NULL,
    selected_color_param TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    current_quantity INTEGER;
    new_quantity INTEGER;
    current_variants JSONB;
    updated_variants JSONB;
    variant_index INTEGER;
    variant_quantity INTEGER;
    new_variant_quantity INTEGER;
    variant_found BOOLEAN := FALSE;
BEGIN
    -- Get current product data with row lock
    SELECT quantity, variants INTO current_quantity, current_variants
    FROM products
    WHERE id = product_id_param
    FOR UPDATE;
    
    -- Check if product exists
    IF current_quantity IS NULL THEN
        RAISE EXCEPTION 'Product not found: %', product_id_param;
    END IF;
    
    -- If variant information is provided, update variant quantities
    IF variant_id_param IS NOT NULL OR selected_size_param IS NOT NULL OR selected_color_param IS NOT NULL THEN
        -- Check if product has variants
        IF current_variants IS NULL OR jsonb_array_length(current_variants) = 0 THEN
            RAISE EXCEPTION 'Product does not have variants';
        END IF;
        
        -- Find and update the specific variant
        updated_variants := current_variants;
        
        -- Try to find variant by ID first
        IF variant_id_param IS NOT NULL THEN
            FOR variant_index IN 0..jsonb_array_length(current_variants) - 1 LOOP
                IF (current_variants->variant_index->>'id')::TEXT = variant_id_param THEN
                    variant_quantity := (current_variants->variant_index->>'quantity')::INTEGER;
                    
                    -- Calculate new variant quantity (restore)
                    new_variant_quantity := variant_quantity + quantity_to_restore;
                    
                    -- Update the variant quantity
                    updated_variants := jsonb_set(
                        updated_variants,
                        ARRAY[variant_index::TEXT, 'quantity'],
                        to_jsonb(new_variant_quantity)
                    );
                    
                    variant_found := TRUE;
                    EXIT;
                END IF;
            END LOOP;
        END IF;
        
        -- If variant not found by ID, try to find by size and color
        IF NOT variant_found AND (selected_size_param IS NOT NULL OR selected_color_param IS NOT NULL) THEN
            FOR variant_index IN 0..jsonb_array_length(current_variants) - 1 LOOP
                DECLARE
                    variant_size TEXT := current_variants->variant_index->>'size';
                    variant_color TEXT := current_variants->variant_index->>'color';
                BEGIN
                    -- Check if size and color match (if provided)
                    IF (selected_size_param IS NULL OR variant_size = selected_size_param) AND
                       (selected_color_param IS NULL OR variant_color = selected_color_param) THEN
                        
                        variant_quantity := (current_variants->variant_index->>'quantity')::INTEGER;
                        
                        -- Calculate new variant quantity (restore)
                        new_variant_quantity := variant_quantity + quantity_to_restore;
                        
                        -- Update the variant quantity
                        updated_variants := jsonb_set(
                            updated_variants,
                            ARRAY[variant_index::TEXT, 'quantity'],
                            to_jsonb(new_variant_quantity)
                        );
                        
                        variant_found := TRUE;
                        EXIT;
                    END IF;
                END;
            END LOOP;
        END IF;
        
        -- If no variant was found, raise an exception
        IF NOT variant_found THEN
            RAISE EXCEPTION 'Variant not found for size: %, color: %, variant_id: %', 
                COALESCE(selected_size_param, 'N/A'), 
                COALESCE(selected_color_param, 'N/A'), 
                COALESCE(variant_id_param, 'N/A');
        END IF;
        
        -- Update the product with new variant quantities
        UPDATE products 
        SET 
            variants = updated_variants,
            updated_at = NOW()
        WHERE id = product_id_param;
    END IF;
    
    -- Update main product quantity (restore)
    new_quantity := current_quantity + quantity_to_restore;
    
    -- Update the main quantity
    UPDATE products 
    SET 
        quantity = new_quantity,
        updated_at = NOW()
    WHERE id = product_id_param;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION decrement_product_and_variant_quantities_for_order(UUID, INTEGER, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION restore_product_and_variant_quantities_for_cancelled_order(UUID, INTEGER, TEXT, TEXT, TEXT) TO authenticated;

-- Test the functions
SELECT 'Variant quantity update functions created successfully' as status;

-- Show the functions
SELECT 
    proname as function_name,
    prosrc as function_source
FROM pg_proc 
WHERE proname IN (
    'decrement_product_and_variant_quantities_for_order',
    'restore_product_and_variant_quantities_for_cancelled_order'
);
