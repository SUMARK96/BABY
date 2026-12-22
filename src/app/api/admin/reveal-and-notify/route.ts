import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { EventStateRow, VoteRow } from "@/lib/supabase/types";
import {
  dispatchRevealMessages,
  getActiveWhatsAppStatus,
} from "@/lib/whatsapp/provider";

const payloadSchema = z.object({
  mode: z
    .enum(["reveal_and_notify", "reveal_only", "notify_pending"])
    .default("reveal_and_notify"),
  customMessage: z.string().trim().max(1000).optional(),
});

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "تعذّر الاتصال بقاعدة البيانات." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "يجب تسجيل دخول المضيف أولاً." },
      { status: 401 }
    );
  }

  const { data: isAdmin, error: adminCheckError } = await supabase.rpc("is_admin");
  if (adminCheckError || !isAdmin) {
    return NextResponse.json(
      { error: "ليست لديك صلاحية تنفيذ هذا الإجراء." },
      { status: 403 }
    );
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "بيانات الطلب غير صالحة." },
      { status: 400 }
    );
  }

  const { mode, customMessage } = parsed.data;
  let eventState: EventStateRow | null = null;

  if (mode === "reveal_and_notify" || mode === "reveal_only") {
    const { data: revealedData, error: revealError } =
      await supabase.rpc("reveal_event");
    if (revealError) {
      if (revealError.message.includes("SECRET_NOT_CONFIGURED")) {
        return NextResponse.json(
          { error: "يرجى تحديد جنس المولود السري وحفظه قبل تفعيل الكشف." },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: "تعذّر تفعيل الكشف حالياً." },
        { status: 500 }
      );
    }
    eventState = revealedData as EventStateRow;
  } else {
    const { data: currentState, error: stateError } = await supabase
      .from("event_state")
      .select("*")
      .eq("id", true)
      .single();

    if (stateError || !currentState) {
      return NextResponse.json(
        { error: "تعذّر قراءة حالة المناسبة." },
        { status: 500 }
      );
    }
    eventState = currentState as EventStateRow;
    if (eventState.status !== "revealed" || !eventState.revealed_gender) {
      return NextResponse.json(
        { error: "لا يمكن إرسال رسائل الكشف قبل تفعيل الكشف أولاً." },
        { status: 400 }
      );
    }
  }

  if (mode === "reveal_only") {
    return NextResponse.json({
      ok: true,
      eventState,
      whatsappSummary: null,
    });
  }

  const whatsappStatus = getActiveWhatsAppStatus();
  if (!whatsappStatus.configured) {
    return NextResponse.json({
      ok: true,
      eventState,
      whatsappSummary: {
        configured: false,
        attempted: 0,
        sent: 0,
        failed: 0,
        message:
          "تم تفعيل الكشف على الموقع، لكن مفاتيح ربط واتساب (Green-API) غير مضافة بعد في إعدادات الخادم.",
      },
    });
  }

  const { data: recipientsRaw, error: recipientsError } = await supabase
    .from("votes")
    .select("id, voter_name, whatsapp_normalized, whatsapp_status")
    .in("whatsapp_status", ["pending", "failed"])
    .order("created_at", { ascending: true });

  if (recipientsError) {
    return NextResponse.json(
      { error: "تم الكشف ولكن تعذّر جلب قائمة الأرقام." },
      { status: 500 }
    );
  }

  const recipients = (recipientsRaw ?? []) as Array<
    Pick<VoteRow, "id" | "voter_name" | "whatsapp_normalized" | "whatsapp_status">
  >;

  if (recipients.length === 0) {
    return NextResponse.json({
      ok: true,
      eventState,
      whatsappSummary: {
        configured: true,
        attempted: 0,
        sent: 0,
        failed: 0,
        message: "لا توجد أرقام بانتظار الإرسال حالياً.",
      },
    });
  }

  const { outcomes } = await dispatchRevealMessages({
    recipients,
    gender: eventState.revealed_gender!,
    babyNameAr: eventState.revealed_name_ar,
    customMessage,
  });

  const nowIso = new Date().toISOString();
  let sentCount = 0;
  let failedCount = 0;

  await Promise.all(
    outcomes.map(async ({ id, result }) => {
      if (result.ok) {
        sentCount += 1;
        await supabase
          .from("votes")
          .update({
            whatsapp_status: "sent",
            whatsapp_message_id: result.messageId ?? null,
            whatsapp_error: null,
            whatsapp_sent_at: nowIso,
          })
          .eq("id", id);
      } else {
        failedCount += 1;
        await supabase
          .from("votes")
          .update({
            whatsapp_status: "failed",
            whatsapp_error: result.error ?? "فشل الإرسال.",
          })
          .eq("id", id);
      }
    })
  );

  await supabase
    .from("event_state")
    .update({ whatsapp_last_sent_at: nowIso })
    .eq("id", true);

  return NextResponse.json({
    ok: true,
    eventState,
    whatsappSummary: {
      configured: true,
      attempted: recipients.length,
      sent: sentCount,
      failed: failedCount,
      message:
        failedCount === 0
          ? `تم إرسال رسالة الكشف بنجاح إلى ${sentCount} مشارك عبر ${whatsappStatus.providerLabelAr}.`
          : `تم الإرسال إلى ${sentCount} مشارك وتعذّر الإرسال إلى ${failedCount}. يمكنك إعادة المحاولة للأرقام الفاشلة.`,
    },
  });
}
