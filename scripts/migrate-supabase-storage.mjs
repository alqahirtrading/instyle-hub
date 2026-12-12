#!/usr/bin/env node
/**
 * Copy Storage buckets + objects from OLD Supabase → NEW Supabase (resume-safe).
 *
 * SAFETY: OLD project is READ-ONLY.
 *   - Only list + download (or public GET) against OLD
 *   - Never upload / update / remove / empty buckets on OLD
 *   - DB URL rewrite SQL targets NEW project only
 *
 * Requirements:
 *   - NEW project Storage quota ≥ ~2.3 GB (Free is ~1 GB — upgrade InstylHub first)
 *   - Keep OLD project online until verification
 *
 * Env:
 *   OLD_SUPABASE_URL          e.g. https://zcfdficqeguqkkqvhxps.supabase.co
 *   OLD_SERVICE_ROLE_KEY      old project service_role (or anon if all buckets public)
 *   NEW_SUPABASE_URL          e.g. https://qtblgcipsbemiichpvjq.supabase.co
 *   NEW_SERVICE_ROLE_KEY      new project service_role (required for uploads)
 *
 * Flags:
 *   --dry-run     list only, no uploads
 *   --bucket=X    only migrate one bucket
 *   --concurrency=N  parallel downloads/uploads (default 4)
 *
 * Usage:
 *   node scripts/migrate-supabase-storage.mjs
 */

import { createClient } from "@supabase/supabase-js";

const DRY_RUN = process.argv.includes("--dry-run");
const ONLY_BUCKET = process.argv
  .find((a) => a.startsWith("--bucket="))
  ?.slice("--bucket=".length);
const CONCURRENCY = Math.max(
  1,
  Number(
    process.argv.find((a) => a.startsWith("--concurrency="))?.split("=")[1] ||
      4
  )
);

const OLD_URL = (process.env.OLD_SUPABASE_URL || "").trim();
const OLD_KEY = (
  process.env.OLD_SERVICE_ROLE_KEY ||
  process.env.OLD_ANON_KEY ||
  ""
).trim();
const NEW_URL = (process.env.NEW_SUPABASE_URL || "").trim();
const NEW_KEY = (process.env.NEW_SERVICE_ROLE_KEY || "").trim();

function requireEnv() {
  const missing = [];
  if (!OLD_URL) missing.push("OLD_SUPABASE_URL");
  if (!OLD_KEY) missing.push("OLD_SERVICE_ROLE_KEY (or OLD_ANON_KEY)");
  if (!NEW_URL) missing.push("NEW_SUPABASE_URL");
  if (!NEW_KEY) missing.push("NEW_SERVICE_ROLE_KEY");
  if (missing.length) {
    console.error("Missing env:", missing.join(", "));
    process.exit(1);
  }
}

/** @type {{ id: string, public: boolean, file_size_limit: number|null, allowed_mime_types: string[]|null }[]} */
const BUCKET_DEFS = [
  {
    id: "product-images",
    public: true,
    file_size_limit: 10485760,
    allowed_mime_types: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "image/jpg",
    ],
  },
  {
    id: "product-videos",
    public: true,
    file_size_limit: 52428800,
    allowed_mime_types: [
      "video/mp4",
      "video/quicktime",
      "video/x-msvideo",
      "video/webm",
      "video/3gpp",
      "video/x-ms-wmv",
      "video/avi",
      "video/x-flv",
    ],
  },
  {
    id: "category-images",
    public: true,
    file_size_limit: null,
    allowed_mime_types: null,
  },
  {
    id: "homepage-images",
    public: true,
    file_size_limit: null,
    allowed_mime_types: null,
  },
  {
    id: "homepage-banner-images",
    public: true,
    file_size_limit: null,
    allowed_mime_types: null,
  },
  {
    id: "homepage-background-images",
    public: true,
    file_size_limit: null,
    allowed_mime_types: null,
  },
  {
    id: "promotion-images",
    public: true,
    file_size_limit: null,
    allowed_mime_types: null,
  },
  {
    id: "merchant-logos",
    public: true,
    file_size_limit: null,
    allowed_mime_types: null,
  },
  {
    id: "subcategory-images",
    public: true,
    file_size_limit: null,
    allowed_mime_types: null,
  },
  {
    id: "user-avatars",
    public: true,
    file_size_limit: null,
    allowed_mime_types: null,
  },
];

async function ensureBuckets(newClient) {
  const { data: listed, error: listErr } =
    await newClient.storage.listBuckets();
  if (listErr) {
    throw new Error(`listBuckets: ${listErr.message}`);
  }
  const existingIds = new Set((listed || []).map((b) => b.id || b.name));

  for (const b of BUCKET_DEFS) {
    if (ONLY_BUCKET && b.id !== ONLY_BUCKET) continue;
    if (existingIds.has(b.id)) {
      console.log(`  bucket exists: ${b.id}`);
      continue;
    }
    if (DRY_RUN) {
      console.log(`  [dry-run] would create bucket: ${b.id}`);
      continue;
    }
    const { error } = await newClient.storage.createBucket(b.id, {
      public: b.public,
      fileSizeLimit: b.file_size_limit ?? undefined,
      allowedMimeTypes: b.allowed_mime_types ?? undefined,
    });
    if (error && !/already exists|duplicate/i.test(error.message)) {
      throw new Error(`createBucket ${b.id}: ${error.message}`);
    }
    console.log(`  created bucket: ${b.id}`);
  }
}

async function listAllObjects(client, bucketId) {
  const out = [];
  async function walk(prefix) {
    let offset = 0;
    const limit = 1000;
    for (;;) {
      const { data, error } = await client.storage.from(bucketId).list(prefix, {
        limit,
        offset,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) throw new Error(`list ${bucketId}/${prefix}: ${error.message}`);
      if (!data?.length) break;
      for (const item of data) {
        const path = prefix ? `${prefix}/${item.name}` : item.name;
        // folders have id null and no metadata.size in some API versions
        const isFolder =
          item.id === null ||
          (item.metadata == null && !item.name.includes("."));
        if (item.id == null && (item.metadata == null || item.metadata === undefined)) {
          // Treat as folder and recurse (Supabase list returns folders with id=null)
          await walk(path);
        } else {
          out.push({
            path,
            size: item.metadata?.size ? Number(item.metadata.size) : null,
            contentType: item.metadata?.mimetype || undefined,
          });
        }
      }
      if (data.length < limit) break;
      offset += limit;
    }
  }
  await walk("");
  return out;
}

/** More reliable listing via Storage REST pagination of root + BFS */
async function listAllObjectsBfs(client, bucketId) {
  const files = [];
  const queue = [""];
  const seenDirs = new Set();

  while (queue.length) {
    const prefix = queue.shift();
    if (seenDirs.has(prefix)) continue;
    seenDirs.add(prefix);

    let offset = 0;
    const limit = 1000;
    for (;;) {
      const { data, error } = await client.storage.from(bucketId).list(prefix, {
        limit,
        offset,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) {
        throw new Error(
          `list ${bucketId} prefix="${prefix}": ${error.message}`
        );
      }
      if (!data?.length) break;

      for (const item of data) {
        const path = prefix ? `${prefix}/${item.name}` : item.name;
        // File entries have an id; folder placeholders typically have id === null
        if (item.id === null) {
          queue.push(path);
        } else {
          files.push({
            path,
            size: item.metadata?.size ? Number(item.metadata.size) : null,
            contentType: item.metadata?.mimetype || undefined,
          });
        }
      }
      if (data.length < limit) break;
      offset += limit;
    }
  }
  return files;
}

async function objectExists(newClient, bucketId, path) {
  const parent = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
  const name = path.includes("/") ? path.slice(path.lastIndexOf("/") + 1) : path;
  const { data, error } = await newClient.storage.from(bucketId).list(parent, {
    search: name,
    limit: 100,
  });
  if (error) return false;
  return (data || []).some((f) => f.name === name && f.id != null);
}

async function copyOne(oldClient, newClient, bucketId, file) {
  const { data, error } = await oldClient.storage
    .from(bucketId)
    .download(file.path);
  if (error) {
    // Fallback: public URL fetch
    const pub = `${OLD_URL}/storage/v1/object/public/${bucketId}/${file.path
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`;
    const res = await fetch(pub);
    if (!res.ok) {
      throw new Error(
        `download ${bucketId}/${file.path}: ${error.message}; public ${res.status}`
      );
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const contentType =
      res.headers.get("content-type") || file.contentType || undefined;
    const { error: upErr } = await newClient.storage
      .from(bucketId)
      .upload(file.path, buf, {
        contentType,
        upsert: true,
      });
    if (upErr) throw new Error(`upload ${bucketId}/${file.path}: ${upErr.message}`);
    return;
  }

  const ab = await data.arrayBuffer();
  const buf = Buffer.from(ab);
  const { error: upErr } = await newClient.storage
    .from(bucketId)
    .upload(file.path, buf, {
      contentType: file.contentType || data.type || undefined,
      upsert: true,
    });
  if (upErr) throw new Error(`upload ${bucketId}/${file.path}: ${upErr.message}`);
}

async function mapPool(items, concurrency, fn) {
  let i = 0;
  let active = 0;
  let failed = 0;
  let done = 0;
  return new Promise((resolve) => {
    const next = () => {
      while (active < concurrency && i < items.length) {
        const item = items[i++];
        active++;
        Promise.resolve(fn(item))
          .catch((e) => {
            failed++;
            console.error(`  ERROR: ${e.message}`);
          })
          .finally(() => {
            active--;
            done++;
            if (done % 50 === 0 || done === items.length) {
              console.log(`  progress ${done}/${items.length} (fail=${failed})`);
            }
            if (done === items.length) resolve({ failed });
            else next();
          });
      }
    };
    if (!items.length) resolve({ failed: 0 });
    else next();
  });
}

async function migrateBucket(oldClient, newClient, bucketId) {
  console.log(`\n==> Bucket: ${bucketId}`);
  const files = await listAllObjectsBfs(oldClient, bucketId);
  console.log(`  listed ${files.length} objects on OLD`);

  if (DRY_RUN) {
    const bytes = files.reduce((s, f) => s + (f.size || 0), 0);
    console.log(
      `  [dry-run] would copy ${files.length} files (~${(bytes / 1e6).toFixed(1)} MB)`
    );
    return { copied: 0, skipped: 0, failed: 0, total: files.length };
  }

  // Build set of existing paths on NEW for resume
  let existing = new Set();
  try {
    const newFiles = await listAllObjectsBfs(newClient, bucketId);
    existing = new Set(newFiles.map((f) => f.path));
    console.log(`  already on NEW: ${existing.size}`);
  } catch (e) {
    console.warn(`  could not list NEW (will rely on upsert): ${e.message}`);
  }

  const todo = files.filter((f) => !existing.has(f.path));
  console.log(`  to copy: ${todo.length}`);

  const { failed } = await mapPool(todo, CONCURRENCY, (file) =>
    copyOne(oldClient, newClient, bucketId, file)
  );

  return {
    copied: todo.length - failed,
    skipped: files.length - todo.length,
    failed,
    total: files.length,
  };
}

/** Wrap OLD storage so only list/download are possible. */
function readOnlyStorageClient(client) {
  const originalFrom = client.storage.from.bind(client.storage);
  client.storage.from = (bucketId) => {
    const api = originalFrom(bucketId);
    const blocked = (method) => () => {
      throw new Error(
        `Refused ${method} on OLD storage (read-only). Bucket=${bucketId}`
      );
    };
    return {
      list: api.list.bind(api),
      download: api.download.bind(api),
      getPublicUrl: api.getPublicUrl.bind(api),
      upload: blocked("upload"),
      update: blocked("update"),
      remove: blocked("remove"),
      move: blocked("move"),
      copy: blocked("copy"),
      createSignedUrl: api.createSignedUrl?.bind(api),
      createSignedUrls: api.createSignedUrls?.bind(api),
    };
  };
  client.storage.createBucket = () => {
    throw new Error("Refused createBucket on OLD storage (read-only)");
  };
  client.storage.deleteBucket = () => {
    throw new Error("Refused deleteBucket on OLD storage (read-only)");
  };
  client.storage.emptyBucket = () => {
    throw new Error("Refused emptyBucket on OLD storage (read-only)");
  };
  client.storage.updateBucket = () => {
    throw new Error("Refused updateBucket on OLD storage (read-only)");
  };
  return client;
}

async function main() {
  requireEnv();
  console.log("OLD (read-only):", OLD_URL);
  console.log("NEW (write):", NEW_URL);
  console.log(
    `dry-run=${DRY_RUN} concurrency=${CONCURRENCY} bucket=${ONLY_BUCKET || "*"}`
  );
  console.log(
    "SAFETY: OLD images are never deleted or modified — copy only."
  );
  console.log(
    "NOTE: Need ~2.3 GB Storage on NEW. Free plan (~1 GB) will fail — upgrade first."
  );

  const oldClient = readOnlyStorageClient(
    createClient(OLD_URL, OLD_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  );
  const newClient = createClient(NEW_URL, NEW_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  console.log("\n==> Ensuring buckets on NEW...");
  await ensureBuckets(newClient);

  const buckets = ONLY_BUCKET
    ? BUCKET_DEFS.filter((b) => b.id === ONLY_BUCKET)
    : BUCKET_DEFS;

  const summary = [];
  for (const b of buckets) {
    const r = await migrateBucket(oldClient, newClient, b.id);
    summary.push({ bucket: b.id, ...r });
  }

  console.log("\n==> Summary");
  for (const s of summary) {
    console.log(
      `  ${s.bucket}: total=${s.total} copied=${s.copied} skipped=${s.skipped} failed=${s.failed}`
    );
  }
  const anyFail = summary.some((s) => s.failed > 0);
  if (anyFail) process.exit(2);
  console.log("Done. Next: run sqlQueries/rewrite_storage_urls.sql on NEW.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
