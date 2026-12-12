#!/usr/bin/env node
/**
 * Assign distinct product categories to each active urgent delivery plan for demos.
 *
 * Usage:
 *   NEW_SERVICE_ROLE_KEY=... node scripts/reassign-urgent-delivery-categories.mjs
 */
import { createClient } from "@supabase/supabase-js";

const NEW_URL = "https://qtblgcipsbemiichpvjq.supabase.co";
const NEW_KEY = process.env.NEW_SERVICE_ROLE_KEY;
const PRODUCTS_PER_PLAN = 16;

if (!NEW_KEY) {
  console.error("Missing NEW_SERVICE_ROLE_KEY env var");
  process.exit(1);
}

const supabase = createClient(NEW_URL, NEW_KEY);

/** planId -> category name (must match categories.name) */
const PLAN_CATEGORY_MAP = [
  {
    planId: "a9c5bb4c-d2e6-49e7-a950-3f356de536f2",
    categoryName: "Beauty",
    title: "Urgent · Beauty",
  },
  {
    planId: "839cefc4-bff8-4a9a-a078-4999eb99a1f6",
    categoryName: "Grocery",
    title: "Grocery",
  },
  {
    planId: "2b57a9ce-2c2d-40db-9f08-7aef11909fd2",
    categoryName: "Bakery & Confectionery",
    title: "Best Deal · Bakery",
  },
  {
    planId: "67f3af38-f13b-4697-be44-0edd7347ba63",
    categoryName: "Fashion",
    title: "Same Day · Fashion",
  },
];

async function fetchCategoryProducts(categoryName) {
  const { data: category, error: categoryError } = await supabase
    .from("categories")
    .select("id, name")
    .eq("name", categoryName)
    .maybeSingle();

  if (categoryError || !category) {
    throw new Error(
      `Category not found (${categoryName}): ${categoryError?.message || "missing"}`
    );
  }

  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("id, name")
    .eq("category_id", category.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(PRODUCTS_PER_PLAN);

  if (productsError) {
    throw new Error(
      `Products fetch failed for ${categoryName}: ${productsError.message}`
    );
  }

  return {
    category,
    products: products || [],
  };
}

for (const entry of PLAN_CATEGORY_MAP) {
  const { category, products } = await fetchCategoryProducts(entry.categoryName);

  if (products.length === 0) {
    console.error(`No active products in ${entry.categoryName}`);
    process.exit(1);
  }

  const { error: deleteError } = await supabase
    .from("urgent_delivery_products")
    .delete()
    .eq("urgent_delivery_id", entry.planId);

  if (deleteError) {
    console.error(`Delete links failed for ${entry.title}:`, deleteError.message);
    process.exit(1);
  }

  const links = products.map((product) => ({
    urgent_delivery_id: entry.planId,
    product_id: product.id,
  }));

  const { error: insertError } = await supabase
    .from("urgent_delivery_products")
    .insert(links);

  if (insertError) {
    console.error(`Insert links failed for ${entry.title}:`, insertError.message);
    process.exit(1);
  }

  const { error: titleError } = await supabase
    .from("urgent_delivery")
    .update({ title: entry.title })
    .eq("id", entry.planId);

  if (titleError) {
    console.error(`Title update failed for ${entry.title}:`, titleError.message);
    process.exit(1);
  }

  console.log(
    `${entry.title}: linked ${products.length} products from ${category.name}`
  );
}

console.log("Done.");
