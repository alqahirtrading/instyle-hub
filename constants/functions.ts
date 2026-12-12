import { SupabaseKey, SupabaseUrl } from "./ApiUtills";
import supabase from "./supabase";

export function formatCurrency(amount: any) {
  // Convert to number if it's a string
  const num = typeof amount === "string" ? parseFloat(amount) : amount;

  // Check if it's a valid number
  if (isNaN(num)) {
    return "₹0";
  }

  // Format with thousand separators (no abbreviations)
  return (
    "₹" +
    num.toLocaleString("en-IN", {
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
    })
  );
}

// Type definitions for the API responses
interface OpenFactsApiResponse {
  status: number;
  product: {
    product_name: string;
    brands: string;
    image_small_url: string;
  };
}

interface ProductInfo {
  source: string;
  name: string;
  brand: string;
  image: string;
}

interface ApiConfig {
  url: string;
  source: string;
  mapper: (data: any) => ProductInfo | null;
}

export const fetchProductInfoFromMultiApi = async (
  barcode: string
): Promise<ProductInfo | null> => {
  const apis: ApiConfig[] = [
    // Priority 1: Open Beauty Facts (for cosmetics and beauty)
    {
      source: "Open Beauty Facts",
      url: `https://world.openbeautyfacts.org/api/v0/product/${barcode}.json`,
      mapper: (data: OpenFactsApiResponse) => {
        if (data.status === 1) {
          const product = data.product;
          return {
            source: "Open Beauty Facts",
            name: product.product_name,
            brand: product.brands,
            image: product.image_small_url,
          };
        }
        return null;
      },
    },
    // Priority 2: Open Food Facts (for food and beverages)
    {
      source: "Open Food Facts",
      url: `https://world.openfoodfacts.org/api/v0/product/${barcode}.json`,
      mapper: (data: OpenFactsApiResponse) => {
        if (data.status === 1) {
          const product = data.product;
          return {
            source: "Open Food Facts",
            name: product.product_name,
            brand: product.brands,
            image: product.image_small_url,
          };
        }
        return null;
      },
    },
    // Priority 3: UPCitemdb (for general consumer products)
    // {
    //   url: `https://api.upcitemdb.com/prod/trial/lookup?upc=${barcode}`,
    //   mapper: (data) => {
    //     if (data.items && data.items.length > 0) {
    //       const item = data.items[0];
    //       return {
    //         source: 'UPCitemdb',
    //         name: item.title,
    //         brand: item.brand,
    //         image: item.images[0],
    //       };
    //     }
    //     return null;
    //   },
    // },
  ];

  for (const api of apis) {
    try {
      const response = await fetch(api.url);
      if (!response.ok) {
        throw new Error(
          `API request failed with status ${response.status} for ${api.source}`
        );
      }
      const data = await response.json();
      const productData = api.mapper(data);

      // Return product data as soon as it's found
      if (productData) {
        return productData;
      }
    } catch (error) {
      console.error(`Error fetching from ${api.source}:`, error);
      // Fall through to the next API in the list
    }
  }

  // If no product is found in any of the APIs
  return null;
};

export interface EdgeNotificationPayload {
  title: string;
  body: string;
  data?: Record<string, any> | undefined;
}

export interface SendNotificationParams {
  userId?: string;
  externalUserId?: string;
  externalUserIds?: string[];
  playerId?: string;
  playerIds?: string[];
  notification: EdgeNotificationPayload;
}

export async function sendOneSignalNotification(
  params: SendNotificationParams
): Promise<any> {
  const url = `${SupabaseUrl}/functions/v1/notifications`;
  const apiKey = SupabaseKey as string;

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      apikey: apiKey,
    },
    body: JSON.stringify(params),
  });

  const json = await resp
    .json()
    .catch(() => ({ error: `HTTP ${resp.status}` }));

  const delivered =
    typeof json?.tokensCount === "number"
      ? json.tokensCount
      : typeof json?.recipients === "number"
        ? json.recipients
        : null;

  if (!resp.ok || json?.success === false || json?.error) {
    const message = (json && json.error) || `HTTP ${resp.status}`;
    throw new Error(message);
  }

  if (delivered !== null && delivered < 1) {
    throw new Error("No recipients delivered by OneSignal");
  }

  // Best-effort: also create in-app notification rows for recipients
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const senderId = user?.id;
    if (senderId) {
      const recipients: string[] = [];
      if (params.userId) recipients.push(params.userId);
      if (params.externalUserId) recipients.push(params.externalUserId);
      if (Array.isArray(params.externalUserIds)) {
        recipients.push(...params.externalUserIds.filter(Boolean));
      }
      const uniqueRecipients = Array.from(new Set(recipients));
      if (uniqueRecipients.length > 0) {
        await Promise.all(
          uniqueRecipients.map((recipientId) =>
            createNotification({
              sentBy: senderId,
              sentTo: recipientId,
              title: params.notification.title,
              body: params.notification.body,
              data: params.notification.data,
              imageUrl: undefined,
              screenName: undefined,
            }).catch(() => null)
          )
        );
      }
    }
  } catch (e) {
    // ignore DB insert failures to not block push result
  }

  return json;
}

// Call edge function to mark all notifications as read for the current user
export async function markAllNotificationsReadViaEdge(userId?: string) {
  const url = `${SupabaseUrl}/functions/v1/notifications`;
  const apiKey = SupabaseKey as string;

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      apikey: apiKey,
    },
    body: JSON.stringify({ action: "mark_all_read", userId }),
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    throw new Error(text || `HTTP ${resp.status}`);
  }

  return resp.json().catch(() => ({ success: true }));
}

// Call edge function to clear all notifications for the current user
export async function clearAllNotificationsViaEdge(userId?: string) {
  const url = `${SupabaseUrl}/functions/v1/notifications`;
  const apiKey = SupabaseKey as string;

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      apikey: apiKey,
    },
    body: JSON.stringify({ action: "clear_all", userId }),
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    throw new Error(text || `HTTP ${resp.status}`);
  }

  return resp.json().catch(() => ({ success: true }));
}

// Create an in-app notification row in public.notifications
export interface CreateNotificationParams {
  sentBy: string; // sender user id (must be the authenticated user per RLS)
  sentTo: string; // recipient user id
  title: string;
  body: string;
  data?: Record<string, any>;
  imageUrl?: string | null;
  screenName?: string | null; // optional deep-link target
}

export async function createNotification(
  params: CreateNotificationParams
): Promise<any> {
  const { sentBy, sentTo, title, body, data, imageUrl, screenName } = params;

  const { data: row, error } = await supabase
    .from("notifications")
    .insert({
      sent_by: sentBy,
      sent_to: sentTo,
      title,
      body,
      data: data ?? {},
      image_url: imageUrl ?? null,
      screen_name: screenName ?? null,
    })
    .select()
    .single();

  if (error) throw error;
  return row;
}
