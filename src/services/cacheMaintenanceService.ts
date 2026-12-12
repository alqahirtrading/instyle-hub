import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Image } from "expo-image";

const LAST_MAINTENANCE_AT_KEY = "cacheMaintenance:lastRunAt";
const LAST_DISK_CLEAR_AT_KEY = "cacheMaintenance:lastDiskClearAt";
const LAST_MAINTENANCE_VERSION_KEY = "cacheMaintenance:lastAppVersion";

const DAILY_INTERVAL_MS = 24 * 60 * 60 * 1000;
const WEEKLY_INTERVAL_MS = 7 * DAILY_INTERVAL_MS;

function getAppVersion(): string {
  const version = Constants.expoConfig?.version;
  return typeof version === "string" && version.trim().length > 0
    ? version
    : "unknown";
}

async function clearImageMemoryCache(): Promise<boolean> {
  const maybeClearMemoryCache = (Image as any)?.clearMemoryCache;
  if (typeof maybeClearMemoryCache !== "function") return false;
  await maybeClearMemoryCache();
  return true;
}

async function clearImageDiskCache(): Promise<boolean> {
  const maybeClearDiskCache = (Image as any)?.clearDiskCache;
  if (typeof maybeClearDiskCache !== "function") return false;
  await maybeClearDiskCache();
  return true;
}

class CacheMaintenanceService {
  private now(): number {
    return Date.now();
  }

  private async readNumber(key: string): Promise<number | null> {
    const value = await AsyncStorage.getItem(key);
    if (!value) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private async writeNumber(key: string, value: number): Promise<void> {
    await AsyncStorage.setItem(key, String(value));
  }

  async runIfDue(): Promise<void> {
    try {
      const now = this.now();
      const lastRunAt = await this.readNumber(LAST_MAINTENANCE_AT_KEY);
      const shouldRun = !lastRunAt || now - lastRunAt >= DAILY_INTERVAL_MS;

      if (!shouldRun) return;

      await this.runMaintenance(now);
    } catch (error) {
      console.warn("[CacheMaintenance] runIfDue failed:", error);
    }
  }

  async forceRun(): Promise<void> {
    try {
      await this.runMaintenance(this.now());
    } catch (error) {
      console.warn("[CacheMaintenance] forceRun failed:", error);
    }
  }

  private async runMaintenance(now: number): Promise<void> {
    const appVersion = getAppVersion();
    const [lastDiskClearAt, lastVersion] = await Promise.all([
      this.readNumber(LAST_DISK_CLEAR_AT_KEY),
      AsyncStorage.getItem(LAST_MAINTENANCE_VERSION_KEY),
    ]);

    const versionChanged = !!lastVersion && lastVersion !== appVersion;
    const shouldClearDisk =
      versionChanged ||
      !lastDiskClearAt ||
      now - lastDiskClearAt >= WEEKLY_INTERVAL_MS;

    const memoryCleared = await clearImageMemoryCache();
    let diskCleared = false;

    if (shouldClearDisk) {
      diskCleared = await clearImageDiskCache();
      if (diskCleared) {
        await this.writeNumber(LAST_DISK_CLEAR_AT_KEY, now);
      }
    }

    await Promise.all([
      this.writeNumber(LAST_MAINTENANCE_AT_KEY, now),
      AsyncStorage.setItem(LAST_MAINTENANCE_VERSION_KEY, appVersion),
    ]);

    console.log("[CacheMaintenance] Completed", {
      memoryCleared,
      diskCleared,
      versionChanged,
      appVersion,
    });
  }
}

export const cacheMaintenanceService = new CacheMaintenanceService();
