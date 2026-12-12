#!/usr/bin/env node
import { createClient } from "@supabase/supabase-js";

const NEW_URL = "https://qtblgcipsbemiichpvjq.supabase.co";
const NEW_KEY = process.env.NEW_SERVICE_ROLE_KEY;
const OLD_PLAN_ID = "29395b22-2279-4766-aa28-c75ec44d0d7d";

if (!NEW_KEY) {
  console.error("Missing NEW_SERVICE_ROLE_KEY env var");
  process.exit(1);
}

const supabase = createClient(NEW_URL, NEW_KEY);

const { error: deactivateError } = await supabase
  .from("urgent_delivery")
  .update({ is_active: false })
  .eq("id", OLD_PLAN_ID);

if (deactivateError) {
  console.error("Deactivate failed:", deactivateError.message);
  process.exit(1);
}

const now = new Date();
const end = new Date(now);
end.setFullYear(end.getFullYear() + 1);

const plans = [
  {
    title: "Urgent Delivery",
    image:
      "https://qtblgcipsbemiichpvjq.supabase.co/storage/v1/object/public/homepage-images/urgent-delivery/urgent-delivery.png",
    price: 99,
    delivery_time_minutes: 30,
    delivery_time_label: "30 minutes",
    benefits: ["Priority packing", "Dedicated rider", "Fastest delivery"],
  },
  {
    title: "60 Min Delivery",
    image:
      "https://qtblgcipsbemiichpvjq.supabase.co/storage/v1/object/public/homepage-images/urgent-delivery/60-min-delivery.png",
    price: 79,
    delivery_time_minutes: 60,
    delivery_time_label: "60 minutes",
    benefits: ["Express handling", "Quick dispatch", "On-time guarantee"],
  },
  {
    title: "Same Day Delivery",
    image:
      "https://qtblgcipsbemiichpvjq.supabase.co/storage/v1/object/public/homepage-images/urgent-delivery/same-day-delivery.png",
    price: 49,
    delivery_time_minutes: 1440,
    delivery_time_label: "Same day",
    benefits: ["Delivered today", "Reliable service", "Great value"],
  },
  {
    title: "Best Deal of the Day",
    image:
      "https://qtblgcipsbemiichpvjq.supabase.co/storage/v1/object/public/homepage-images/urgent-delivery/best-deal-of-the-day.png",
    price: 29,
    delivery_time_minutes: 180,
    delivery_time_label: "3 hours",
    benefits: ["Best value", "Limited-time offer", "Priority slot"],
  },
];

const pincodes = ["19003", "190003", "400003", "400009"];

const { data: oldProducts, error: oldProductsError } = await supabase
  .from("urgent_delivery_products")
  .select("product_id")
  .eq("urgent_delivery_id", OLD_PLAN_ID);

if (oldProductsError) {
  console.error("Fetch products failed:", oldProductsError.message);
  process.exit(1);
}

const productIds = (oldProducts || []).map((row) => row.product_id);
console.log(`Copying ${productIds.length} products to each new plan`);

const insertedPlans = [];

for (const plan of plans) {
  const { data, error } = await supabase
    .from("urgent_delivery")
    .insert({
      title: plan.title,
      start_time: now.toISOString(),
      end_time: end.toISOString(),
      is_active: true,
      image: plan.image,
      price: plan.price,
      delivery_time_minutes: plan.delivery_time_minutes,
      delivery_time_label: plan.delivery_time_label,
      pincodes,
      benefits: plan.benefits,
    })
    .select("id, title")
    .single();

  if (error) {
    console.error(`Insert failed for ${plan.title}:`, error.message);
    process.exit(1);
  }

  insertedPlans.push(data);

  if (productIds.length > 0) {
    const links = productIds.map((product_id) => ({
      urgent_delivery_id: data.id,
      product_id,
    }));

    const { error: linkError } = await supabase
      .from("urgent_delivery_products")
      .insert(links);

    if (linkError) {
      console.error(`Product link failed for ${plan.title}:`, linkError.message);
      process.exit(1);
    }
  }

  console.log(`Created ${plan.title} (${data.id})`);
}

console.log(JSON.stringify(insertedPlans, null, 2));
