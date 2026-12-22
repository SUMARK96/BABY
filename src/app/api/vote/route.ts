import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizeWhatsAppNumber } from "@/lib/phone";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const VOTE_COOKIE_NAME = "little_secret_vote_receipt";

const voteSchema = z.object({
  voterName: z
    .string()
    .trim()
    .min(2, "يرجى إدخال اسم لا يقل عن حرفين.")
    .max(50, "الاسم طويل جداً، يرجى اختصاره."),
  whatsapp: z
    .string()
    .trim()
    .min(7, "يرجى إدخال رقم واتساب صحيح.")
    .max(25, "رقم الواتساب غير صالح."),
  prediction: z.enum(["boy", "girl"], {
    message: "يرجى اختيار توقّعك: ولد أو بنت.",
  }),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "البيانات المرسلة غير صالحة." },
      { status: 400 }
    );
  }

  const parsed = voteSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "يرجى التأكد من البيانات المدخلة.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const phone = normalizeWhatsAppNumber(parsed.data.whatsapp);
  if (!phone.valid) {
    return NextResponse.json(
      {
        error:
          "يرجى إدخال رقم واتساب صحيح مع رمز الدولة أو بصيغة محلية (مثال: 0501234567 أو +971501234567).",
      },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "الخدمة غير متاحة حالياً، يرجى المحاولة لاحقاً." },
      { status: 503 }
    );
  }

  const { data, error } = await supabase.rpc("submit_family_vote", {
    p_voter_name: parsed.data.voterName,
    p_whatsapp_raw: parsed.data.whatsapp,
    p_whatsapp_normalized: phone.normalized,
    p_prediction: parsed.data.prediction,
  });

  if (error) {
    const msg = error.message ?? "";
    if (msg.includes("DUPLICATE_PHONE")) {
      return NextResponse.json(
        { error: "تم تسجيل تصويت مسبق بهذا الرقم. شكراً لمشاركتك!" },
        { status: 409 }
      );
    }
    if (msg.includes("VOTING_CLOSED")) {
      return NextResponse.json(
        { error: "عذراً، تم إغلاق التصويت." },
        { status: 403 }
      );
    }
    if (msg.includes("INVALID_NAME")) {
      return NextResponse.json(
        { error: "يرجى إدخال اسم صحيح مكوّن من حرفين إلى 50 حرفاً." },
        { status: 400 }
      );
    }
    if (msg.includes("INVALID_PHONE")) {
      return NextResponse.json(
        { error: "يرجى إدخال رقم واتساب صحيح." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "تعذّر حفظ التصويت حالياً، يرجى المحاولة مرة أخرى." },
      { status: 500 }
    );
  }

  const row = Array.isArray(data) ? data[0] : null;
  if (!row) {
    return NextResponse.json(
      { error: "لم يتم تأكيد التصويت، يرجى المحاولة مجدداً." },
      { status: 500 }
    );
  }

  const receipt = {
    voterName: row.voter_name,
    prediction: row.prediction,
  };

  const cookieStore = await cookies();
  cookieStore.set(VOTE_COOKIE_NAME, JSON.stringify(receipt), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 60, // 60 days
  });

  return NextResponse.json({
    ok: true,
    receipt,
    stats: {
      total_votes: row.total_votes,
      boy_votes: row.boy_votes,
      girl_votes: row.girl_votes,
    },
  });
}
