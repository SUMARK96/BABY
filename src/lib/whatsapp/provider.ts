import { getPublicSiteUrl } from "@/lib/env";
import type { GenderChoice } from "@/lib/supabase/types";
import {
  buildRevealMessageText,
  dispatchRevealInBatches as dispatchMetaBatches,
  getWhatsAppConfig as getMetaConfig,
  sendWhatsAppRevealMessage as sendMetaMessage,
  type SendWhatsAppResult,
} from "./cloud-api";

export type WhatsAppProviderKind = "green-api" | "meta" | "none";

export interface GreenApiConfig {
  configured: boolean;
  apiUrl: string;
  instanceId: string | null;
  apiToken: string | null;
}

export interface UnifiedWhatsAppStatus {
  provider: WhatsAppProviderKind;
  configured: boolean;
  providerLabelAr: string;
  connectionState?: "authorized" | "notAuthorized" | "unknown";
}

export function getGreenApiConfig(): GreenApiConfig {
  const rawUrl = process.env.GREEN_API_URL?.trim() || "https://api.green-api.com";
  const apiUrl = rawUrl.replace(/\/+$/, "");
  const instanceId = process.env.GREEN_API_INSTANCE_ID?.trim() || null;
  const apiToken = process.env.GREEN_API_TOKEN?.trim() || null;

  return {
    configured: Boolean(instanceId && apiToken),
    apiUrl,
    instanceId,
    apiToken,
  };
}

export function getActiveWhatsAppStatus(): UnifiedWhatsAppStatus {
  const green = getGreenApiConfig();
  if (green.configured) {
    return {
      provider: "green-api",
      configured: true,
      providerLabelAr: "Green-API (رقمك الشخصي)",
    };
  }

  const meta = getMetaConfig();
  if (meta.configured) {
    return {
      provider: "meta",
      configured: true,
      providerLabelAr: "WhatsApp Cloud API (ميتا)",
    };
  }

  return {
    provider: "none",
    configured: false,
    providerLabelAr: "غير مربوط بعد",
  };
}

/**
 * Checks whether the linked Green-API phone instance is currently authorized (QR scanned).
 */
export async function checkGreenApiConnectionState(): Promise<
  "authorized" | "notAuthorized" | "unknown"
> {
  const config = getGreenApiConfig();
  if (!config.configured || !config.instanceId || !config.apiToken) {
    return "unknown";
  }

  try {
    const endpoint = `${config.apiUrl}/waInstance${config.instanceId}/getStateInstance/${config.apiToken}`;
    const response = await fetch(endpoint, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) return "unknown";
    const data = (await response.json().catch(() => ({}))) as {
      stateInstance?: string;
    };

    if (data.stateInstance === "authorized") return "authorized";
    if (data.stateInstance === "notAuthorized") return "notAuthorized";
    return "unknown";
  } catch {
    return "unknown";
  }
}

export async function sendGreenApiTextMessage(params: {
  config: GreenApiConfig;
  toNormalizedDigits: string;
  messageText: string;
}): Promise<SendWhatsAppResult> {
  const { config, toNormalizedDigits, messageText } = params;
  if (!config.configured || !config.instanceId || !config.apiToken) {
    return {
      ok: false,
      error: "إعدادات Green-API غير مكتملة على الخادم.",
    };
  }

  const endpoint = `${config.apiUrl}/waInstance${config.instanceId}/sendMessage/${config.apiToken}`;
  const chatId = `${toNormalizedDigits}@c.us`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chatId,
        message: messageText,
        linkPreview: true,
      }),
      cache: "no-store",
    });

    const data = (await response.json().catch(() => ({}))) as {
      idMessage?: string;
      message?: string;
      error?: string;
    };

    if (!response.ok || !data.idMessage) {
      return {
        ok: false,
        error:
          data.message ||
          data.error ||
          `فشل الإرسال عبر Green-API (HTTP ${response.status})`,
      };
    }

    return {
      ok: true,
      messageId: data.idMessage,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "خطأ غير متوقع أثناء الاتصال بـ Green-API.",
    };
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sendSingleTestMessage(params: {
  toNormalizedDigits: string;
  messageText: string;
}): Promise<SendWhatsAppResult> {
  const status = getActiveWhatsAppStatus();
  if (status.provider === "green-api") {
    return sendGreenApiTextMessage({
      config: getGreenApiConfig(),
      toNormalizedDigits: params.toNormalizedDigits,
      messageText: params.messageText,
    });
  }

  if (status.provider === "meta") {
    return sendMetaMessage({
      config: getMetaConfig(),
      toNormalizedDigits: params.toNormalizedDigits,
      voterName: "تجربة",
      gender: "boy",
      messageText: params.messageText,
    });
  }

  return {
    ok: false,
    error: "لم يتم إعداد مفاتيح ربط واتساب على الخادم بعد.",
  };
}

/**
 * Dispatches reveal messages across the active provider.
 * Green-API uses gentle parallel bursts (5 per burst with ~500ms spacing) so
 * delivery feels simultaneous while reducing anti-spam risk on personal numbers.
 */
export async function dispatchRevealMessages<
  T extends { id: string; voter_name: string; whatsapp_normalized: string },
>(params: {
  recipients: T[];
  gender: GenderChoice;
  babyNameAr?: string | null;
  customMessage?: string;
}): Promise<{
  provider: WhatsAppProviderKind;
  outcomes: Array<{ id: string; result: SendWhatsAppResult }>;
}> {
  const status = getActiveWhatsAppStatus();
  const messageText =
    params.customMessage && params.customMessage.trim().length > 0
      ? params.customMessage.trim()
      : buildRevealMessageText({
          gender: params.gender,
          babyNameAr: params.babyNameAr,
          siteUrl: getPublicSiteUrl(),
        });

  if (status.provider === "green-api") {
    const config = getGreenApiConfig();
    const outcomes: Array<{ id: string; result: SendWhatsAppResult }> = [];
    const burstSize = 5;

    for (let i = 0; i < params.recipients.length; i += burstSize) {
      const chunk = params.recipients.slice(i, i + burstSize);
      const chunkResults = await Promise.all(
        chunk.map(async (recipient) => {
          const personalizedMessage = messageText.replace(
            /\{\{name\}\}/g,
            recipient.voter_name
          );
          const result = await sendGreenApiTextMessage({
            config,
            toNormalizedDigits: recipient.whatsapp_normalized,
            messageText: personalizedMessage,
          });
          return { id: recipient.id, result };
        })
      );
      outcomes.push(...chunkResults);

      if (i + burstSize < params.recipients.length) {
        await sleep(500);
      }
    }

    return { provider: "green-api", outcomes };
  }

  if (status.provider === "meta") {
    const outcomes = await dispatchMetaBatches({
      config: getMetaConfig(),
      recipients: params.recipients,
      gender: params.gender,
      babyNameAr: params.babyNameAr,
      messageText,
    });
    return { provider: "meta", outcomes };
  }

  return { provider: "none", outcomes: [] };
}

export { buildRevealMessageText };
export type { SendWhatsAppResult };
