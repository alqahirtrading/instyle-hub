export interface Category {
  id: string;
  name: string;
  image?: string;
  status?: "active" | "deleted";
  created_at?: string;
  updated_at?: string;
}

export interface Subcategory {
  id: string;
  name: string;
  category_id: string;
  image?: string;
  status?: "active" | "deleted";
  created_at?: string;
  updated_at?: string;
}
