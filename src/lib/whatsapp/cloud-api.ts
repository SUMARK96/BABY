import { getPublicSiteUrl } from "@/lib/env";
import type { GenderChoice } from "@/lib/supabase/types";

export interface WhatsAppConfig {
  configured: boolean;
  accessToken: string | null;
  phoneNumberId: string | null;
  apiVersion: string;
  templateName: string | null;
  templateLang: string;
}

export function getWhatsAppConfig(): WhatsAppConfig {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim() || null;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || null;
  const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || "v21.0";
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME?.trim() || null;
  const templateLang = process.env.WHATSAPP_TEMPLATE_LANG?.trim() || "ar";

  return {
    configured: Boolean(accessToken && phoneNumberId),
    accessToken,
    phoneNumberId,
    apiVersion,
    templateName,
    templateLang,
  };
}

export function buildRevealMessageText(params: {
  gender: GenderChoice;
  babyNameAr?: string | null;
  siteUrl?: string;
}): string {
  const { gender, babyNameAr } = params;
  const siteUrl = params.siteUrl ?? getPublicSiteUrl();
  const genderHeadline = gender === "boy" ? "مولودنا ولد 💙" : "مولودتنا بنت 💗";
  const babyNameLine = babyNameAr?.trim()
    ? `\nبإذن الله نسمّيه${gender === "girl" ? "ا" : ""}: ${babyNameAr.trim()}`
    : "";

  return [
    "سرّنا الصغير ✨",
    "",
    `الحمد لله الذي بنعمته تتم الصالحات... ${genderHeadline}${babyNameLine}`,
    "",
    "شكراً لمشاركتكم معنا التوقّعات واللحظة الجميلة.",
    `شاهدوا لحظة الكشف كاملة هنا:\n${siteUrl}`,
  ].join("\n");
}

export interface SendWhatsAppResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Sends a single reveal notification through Meta's official WhatsApp Business Cloud API.
 * Uses an approved template when `WHATSAPP_TEMPLATE_NAME` is configured (recommended for
 * business-initiated broadcasts outside the 24-hour customer service window), or falls
 * back to a direct text message for testing inside an open 24-hour session.
 */
export async function sendWhatsAppRevealMessage(params: {
  config: WhatsAppConfig;
  toNormalizedDigits: string;
  voterName: string;
  gender: GenderChoice;
  babyNameAr?: string | null;
  messageText: string;
}): Promise<SendWhatsAppResult> {
  const { config, toNormalizedDigits, voterName, gender, babyNameAr, messageText } =
    params;

  if (!config.configured || !config.accessToken || !config.phoneNumberId) {
    return {
      ok: false,
      error: "إعدادات WhatsApp Cloud API غير مكتملة على الخادم.",
    };
  }

  const endpoint = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`;
  const genderLabel = gender === "boy" ? "ولد 💙" : "بنت 💗";
  const siteUrl = getPublicSiteUrl();

  const body = config.templateName
    ? {
        messaging_product: "whatsapp",
        to: toNormalizedDigits,
        type: "template",
        template: {
          name: config.templateName,
          language: { code: config.templateLang },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: voterName },
                {
                  type: "text",
                  text: babyNameAr?.trim()
                    ? `${genderLabel} (${babyNameAr.trim()})`
                    : genderLabel,
                },
                { type: "text", text: siteUrl },
              ],
            },
          ],
        },
      }
    : {
        messaging_product: "whatsapp",
        to: toNormalizedDigits,
        type: "text",
        text: {
          preview_url: true,
          body: messageText,
        },
      };

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const data = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number };
    };

    if (!response.ok) {
      return {
        ok: false,
        error:
          data.error?.message ||
          `فشل الإرسال (HTTP ${response.status})`,
      };
    }

    return {
      ok: true,
      messageId: data.messages?.[0]?.id,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "خطأ غير متوقع أثناء الاتصال بواتساب.",
    };
  }
}

/**
 * Dispatches messages in parallel batches so all voters receive the reveal at
 * nearly the exact same instant without triggering aggressive rate limits.
 */
export async function dispatchRevealInBatches<
  T extends { id: string; voter_name: string; whatsapp_normalized: string },
>(params: {
  config: WhatsAppConfig;
  recipients: T[];
  gender: GenderChoice;
  babyNameAr?: string | null;
  messageText: string;
  batchSize?: number;
}): Promise<Array<{ id: string; result: SendWhatsAppResult }>> {
  const { config, recipients, gender, babyNameAr, messageText } = params;
  const batchSize = Math.max(1, Math.min(params.batchSize ?? 15, 30));
  const outcomes: Array<{ id: string; result: SendWhatsAppResult }> = [];

  for (let i = 0; i < recipients.length; i += batchSize) {
    const chunk = recipients.slice(i, i + batchSize);
    const chunkResults = await Promise.all(
      chunk.map(async (recipient) => {
        const result = await sendWhatsAppRevealMessage({
          config,
          toNormalizedDigits: recipient.whatsapp_normalized,
          voterName: recipient.voter_name,
          gender,
          babyNameAr,
          messageText,
        });
        return { id: recipient.id, result };
      })
    );
    outcomes.push(...chunkResults);
  }

  return outcomes;
}
