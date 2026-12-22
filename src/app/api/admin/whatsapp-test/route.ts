import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizeWhatsAppNumber } from "@/lib/phone";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getActiveWhatsAppStatus,
  sendSingleTestMessage,
} from "@/lib/whatsapp/provider";

const testSchema = z.object({
  phone: z.string().trim().min(7, "يرجى إدخال رقم واتساب صحيح.").max(25),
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
    return NextResponse.json({ error: "يجب تسجيل الدخول أولاً." }, { status: 401 });
  }

  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) {
    return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  }

  const status = getActiveWhatsAppStatus();
  if (!status.configured) {
    return NextResponse.json(
      {
        error:
          "مفاتيح Green-API غير مضافة بعد في ملف .env.local. أضفها ثم أعد تشغيل الخادم.",
      },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "البيانات غير صالحة." }, { status: 400 });
  }

  const parsed = testSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "رقم غير صالح." },
      { status: 400 }
    );
  }

  const phone = normalizeWhatsAppNumber(parsed.data.phone);
  if (!phone.valid) {
    return NextResponse.json(
      { error: "صيغة الرقم غير صحيحة (مثال: +971524259123)." },
      { status: 400 }
    );
  }

  const result = await sendSingleTestMessage({
    toNormalizedDigits: phone.normalized,
    messageText:
      "سرّنا الصغير ✨\n\nهذه رسالة تجريبية للتأكد من جاهزية ربط واتساب بنجاح! لن يتم كشف أي نتيجة في هذه الرسالة.",
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error ?? "تعذّر إرسال الرسالة التجريبية." },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    messageId: result.messageId,
    message: `تم إرسال الرسالة التجريبية بنجاح إلى +${phone.normalized}!`,
  });
}
