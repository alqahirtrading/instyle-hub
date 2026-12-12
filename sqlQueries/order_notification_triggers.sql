-- Order Notification Triggers
-- This file creates triggers and functions to send notifications when orders are created or updated

-- Function to send push notification to a user
CREATE OR REPLACE FUNCTION send_push_notification(
    p_user_id UUID,
    p_title TEXT,
    p_body TEXT,
    p_data JSONB DEFAULT '{}'::JSONB
)
RETURNS void AS $$
DECLARE
    device_token_record RECORD;
    notification_data JSONB;
BEGIN
    -- Get active device tokens for the user
    FOR device_token_record IN
        SELECT token, platform
        FROM device_tokens
        WHERE user_id = p_user_id AND is_active = true
    LOOP
        -- Prepare notification data
        notification_data := jsonb_build_object(
            'to', device_token_record.token,
            'title', p_title,
            'body', p_body,
            'data', p_data,
            'sound', 'default',
            'channelId', CASE WHEN device_token_record.platform = 'android' THEN 'default' ELSE NULL END
        );
        
        -- Insert into a queue table for processing (you can use pg_cron or a background job processor)
        -- For now, we'll just log it (you can implement actual push sending here)
        RAISE NOTICE 'Push notification queued for user %: %', p_user_id, notification_data;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Function to create notification record and send push notification
CREATE OR REPLACE FUNCTION create_and_send_notification(
    p_user_id UUID,
    p_title TEXT,
    p_message TEXT,
    p_type TEXT,
    p_data JSONB DEFAULT '{}'::JSONB
)
RETURNS void AS $$
DECLARE
    notification_id UUID;
BEGIN
    -- Insert notification into database
    INSERT INTO notifications (user_id, title, message, type, data)
    VALUES (p_user_id, p_title, p_message, p_type, p_data)
    RETURNING id INTO notification_id;
    
    -- Send push notification
    PERFORM send_push_notification(p_user_id, p_title, p_message, p_data);
    
    RAISE NOTICE 'Notification created and sent: %', notification_id;
END;
$$ LANGUAGE plpgsql;

-- Function to handle new order creation (merchant notification)
CREATE OR REPLACE FUNCTION handle_new_order_notification()
RETURNS TRIGGER AS $$
DECLARE
    customer_name TEXT;
    order_summary TEXT;
    notification_data JSONB;
BEGIN
    -- Get customer name (you might want to join with user profiles)
    customer_name := 'Customer'; -- You can enhance this by joining with user profiles
    
    -- Create order summary
    order_summary := 'New order #' || NEW.order_number || ' for AED ' || NEW.total_amount;
    
    -- Prepare notification data
    notification_data := jsonb_build_object(
        'orderId', NEW.id,
        'orderNumber', NEW.order_number,
        'totalAmount', NEW.total_amount,
        'customerId', NEW.user_id,
        'type', 'order_created'
    );
    
    -- Send notification to merchant (product owner)
    PERFORM create_and_send_notification(
        NEW.product_owner_id,
        'New Order Received',
        order_summary || ' has been placed.',
        'order_update',
        notification_data
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to handle order status updates (customer notification)
CREATE OR REPLACE FUNCTION handle_order_status_notification()
RETURNS TRIGGER AS $$
DECLARE
    status_message TEXT;
    notification_title TEXT;
    notification_data JSONB;
BEGIN
    -- Only send notification if status actually changed
    IF OLD.status = NEW.status THEN
        RETURN NEW;
    END IF;
    
    -- Create status-specific messages
    CASE NEW.status
        WHEN 'pending' THEN
            notification_title := 'Order Confirmed';
            status_message := 'Your order #' || NEW.order_number || ' has been confirmed and is being processed.';
        WHEN 'ongoing' THEN
            notification_title := 'Order Processing';
            status_message := 'Your order #' || NEW.order_number || ' is now being processed.';
        WHEN 'assigning_delivery' THEN
            notification_title := 'Assigning Delivery';
            status_message := 'We are assigning a delivery person for your order #' || NEW.order_number || '.';
        WHEN 'packing' THEN
            notification_title := 'Order Packing';
            status_message := 'Your order #' || NEW.order_number || ' is being packed and prepared for delivery.';
        WHEN 'picked' THEN
            notification_title := 'Order Picked';
            status_message := 'Your order #' || NEW.order_number || ' has been picked up and is on its way.';
        WHEN 'in_transit' THEN
            notification_title := 'Order In Transit';
            status_message := 'Your order #' || NEW.order_number || ' is on its way to you.';
        WHEN 'completed' THEN
            notification_title := 'Order Delivered';
            status_message := 'Your order #' || NEW.order_number || ' has been successfully delivered!';
        WHEN 'cancelled' THEN
            notification_title := 'Order Cancelled';
            status_message := 'Your order #' || NEW.order_number || ' has been cancelled.';
        ELSE
            notification_title := 'Order Update';
            status_message := 'Your order #' || NEW.order_number || ' status has been updated to ' || NEW.status || '.';
    END CASE;
    
    -- Prepare notification data
    notification_data := jsonb_build_object(
        'orderId', NEW.id,
        'orderNumber', NEW.order_number,
        'status', NEW.status,
        'oldStatus', OLD.status,
        'type', 'order_status_update'
    );
    
    -- Send notification to customer
    PERFORM create_and_send_notification(
        NEW.user_id,
        notification_title,
        status_message,
        'order_update',
        notification_data
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers
-- Trigger for new order creation (notifies merchant)
CREATE TRIGGER trigger_new_order_notification
    AFTER INSERT ON orders
    FOR EACH ROW
    EXECUTE FUNCTION handle_new_order_notification();

-- Trigger for order status updates (notifies customer)
CREATE TRIGGER trigger_order_status_notification
    AFTER UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION handle_order_status_notification();

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION send_push_notification(UUID, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION create_and_send_notification(UUID, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION handle_new_order_notification() TO authenticated;
GRANT EXECUTE ON FUNCTION handle_order_status_notification() TO authenticated;

