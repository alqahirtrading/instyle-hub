import { useEffect, useState } from "react";
import supabase from "../constants/supabase";

export interface FilterOptions {
  brands: string[];
  materials: string[];
  conditions: string[];
  colors: string[];
  sizes: string[];
}

export const useFilterOptions = () => {
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    brands: [],
    materials: [],
    conditions: [],
    colors: [],
    sizes: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchFilterOptions = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch all active products to extract filter options
        const { data: products, error: productsError } = await supabase
          .from("products")
          .select(
            `
            brand,
            material,
            condition,
            variants
          `
          )
          .eq("status", "active");

        if (productsError) {
          throw productsError;
        }

        // Extract unique values for each filter type
        const brands = new Set<string>();
        const materials = new Set<string>();
        const conditions = new Set<string>();
        const colors = new Set<string>();
        const sizes = new Set<string>();

        products?.forEach((product) => {
          // Extract brand
          if (product.brand && product.brand.trim()) {
            brands.add(product.brand.trim());
          }

          // Extract material
          if (product.material && product.material.trim()) {
            materials.add(product.material.trim());
          }

          // Extract condition
          if (product.condition && product.condition.trim()) {
            conditions.add(product.condition.trim());
          }

          // Extract colors and sizes from variants
          if (product.variants && Array.isArray(product.variants)) {
            product.variants.forEach((variant: any) => {
              if (variant.color && variant.color.trim()) {
                colors.add(variant.color.trim());
              }
              if (variant.size && variant.size.trim()) {
                sizes.add(variant.size.trim());
              }
            });
          }
        });

        // Convert sets to sorted arrays
        setFilterOptions({
          brands: Array.from(brands).sort(),
          materials: Array.from(materials).sort(),
          conditions: Array.from(conditions).sort(),
          colors: Array.from(colors).sort(),
          sizes: Array.from(sizes).sort(),
        });

        console.log("✅ Filter options loaded:", {
          brands: brands.size,
          materials: materials.size,
          conditions: conditions.size,
          colors: colors.size,
          sizes: sizes.size,
        });
        console.log("📊 Sample filter options:", {
          brands: Array.from(brands).slice(0, 5),
          materials: Array.from(materials).slice(0, 5),
          conditions: Array.from(conditions),
          colors: Array.from(colors).slice(0, 5),
          sizes: Array.from(sizes).slice(0, 5),
        });
      } catch (err) {
        console.error("❌ Error fetching filter options:", err);
        setError(
          err instanceof Error ? err.message : "Failed to fetch filter options"
        );

        // Fallback to default options if database fetch fails
        setFilterOptions({
          brands: [
            "Apple",
            "Samsung",
            "Nike",
            "Adidas",
            "Sony",
            "Casio",
            "Levi's",
            "Uniqlo",
            "LG",
            "Canon",
            "Nikon",
            "Dell",
            "HP",
            "Lenovo",
            "Asus",
            "Microsoft",
            "Google",
            "Amazon",
          ],
          materials: [
            "Cotton",
            "Polyester",
            "Leather",
            "Suede",
            "Denim",
            "Silk",
            "Wool",
            "Linen",
            "Nylon",
            "Spandex",
            "Rayon",
            "Acrylic",
            "Bamboo",
            "Hemp",
            "Mesh",
            "Plastic",
            "Aluminum",
          ],
          conditions: ["New", "Used", "Refurbished", "Vintage"],
          colors: [
            "Black",
            "White",
            "Red",
            "Blue",
            "Green",
            "Yellow",
            "Purple",
            "Pink",
            "Orange",
            "Brown",
            "Gray",
            "Beige",
            "Gold",
            "Silver",
            "Navy",
            "Teal",
          ],
          sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"],
        });
      } finally {
        setLoading(false);
      }
    };

    fetchFilterOptions();
  }, []);

  return {
    filterOptions,
    loading,
    error,
  };
};
