-- Store an admin-panel notification whenever a customer places an order.
-- Run this in the Supabase SQL editor. It does not change existing orders.

CREATE OR REPLACE FUNCTION public.notify_admins_of_new_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_uid uuid;
  sender uuid;
  who_text text;
  order_label text;
  amount_text text;
BEGIN
  sender := NEW.user_id;
  IF sender IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users WHERE id = sender) THEN
    sender := NULL;
  END IF;

  who_text := COALESCE(NULLIF(btrim(NEW.customer_name), ''), 'A customer');
  order_label := COALESCE(NULLIF(btrim(NEW.order_number), ''), NULLIF(btrim(NEW.order_id), ''), 'a new order');
  amount_text := CASE
    WHEN NEW.total_amount IS NULL THEN ''
    ELSE ' for ₹' || trim(to_char(NEW.total_amount, 'FM999999990.00'))
  END;

  FOR admin_uid IN
    SELECT uid FROM public.admin WHERE uid IS NOT NULL
  LOOP
    BEGIN
      INSERT INTO public.notifications (
        sent_by,
        sent_to,
        title,
        body,
        data,
        screen_name,
        read
      ) VALUES (
        COALESCE(sender, admin_uid),
        admin_uid,
        'New order',
        who_text || ' placed ' || order_label || amount_text,
        jsonb_build_object(
          'type', 'new_order',
          'orderId', NEW.id,
          'order_id', NEW.id,
          'orderNumber', order_label
        ),
        'orders',
        false
      );
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Could not store admin order notification for %: %', admin_uid, SQLERRM;
    END;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_admins_of_new_order ON public.orders;
CREATE TRIGGER trg_notify_admins_of_new_order
  AFTER INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_admins_of_new_order();

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
