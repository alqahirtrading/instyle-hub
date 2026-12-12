export interface Banner {
  id: string;
  image: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
  category_id?: string;
  category_name?: string;
  merchant_id?: string;
  merchant_name?: string;
}
