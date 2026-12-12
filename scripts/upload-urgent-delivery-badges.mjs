#!/usr/bin/env node
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR =
  "/Users/rayanabid/.cursor/projects/Users-rayanabid-Documents-MDP-instyle-hub/assets";

const NEW_URL = "https://qtblgcipsbemiichpvjq.supabase.co";
const NEW_KEY = process.env.NEW_SERVICE_ROLE_KEY;

if (!NEW_KEY) {
  console.error("Missing NEW_SERVICE_ROLE_KEY env var");
  process.exit(1);
}

const uploads = [
  {
    local: "ChatGPT_Image_Aug_3__2026__09_59_18_AM_3-ee86e59e-886c-4e9f-85de-a100138d0162.png",
    remote: "urgent-delivery/urgent-delivery.png",
  },
  {
    local: "ChatGPT_Image_Aug_3__2026__09_59_18_AM_2-6fb2405b-87f7-4607-8c5b-066948e3d5ec.png",
    remote: "urgent-delivery/60-min-delivery.png",
  },
  {
    local: "ChatGPT_Image_Aug_3__2026__09_59_18_AM_1-1448fa29-b786-4ef4-aa88-7f6fd615d086.png",
    remote: "urgent-delivery/same-day-delivery.png",
  },
  {
    local: "Background__1__2-52adff0a-a9a0-4fe1-8517-ff07dc977e70.png",
    remote: "urgent-delivery/best-deal-of-the-day.png",
  },
];

const supabase = createClient(NEW_URL, NEW_KEY);

const results = {};

for (const { local, remote } of uploads) {
  const filePath = join(ASSETS_DIR, local);
  const body = readFileSync(filePath);
  const { error } = await supabase.storage
    .from("homepage-images")
    .upload(remote, body, {
      contentType: "image/png",
      upsert: true,
    });

  if (error) {
    console.error(`Failed ${remote}:`, error.message);
    process.exit(1);
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from("homepage-images").getPublicUrl(remote);

  results[remote] = publicUrl;
  console.log(`Uploaded ${remote}`);
}

console.log(JSON.stringify(results, null, 2));
