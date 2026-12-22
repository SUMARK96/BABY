import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { VoteRow } from "@/lib/supabase/types";

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "تعذّر الاتصال بقاعدة البيانات." }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  }

  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) {
    return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("votes")
    .select("voter_name, whatsapp_raw, whatsapp_normalized, prediction, whatsapp_status, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "تعذّر تصدير القائمة." }, { status: 500 });
  }

  const rows = (data ?? []) as Array<
    Pick<
      VoteRow,
      | "voter_name"
      | "whatsapp_raw"
      | "whatsapp_normalized"
      | "prediction"
      | "whatsapp_status"
      | "created_at"
    >
  >;

  const header = ["الاسم", "رقم الواتساب", "الرقم الدولي", "التوقّع", "حالة واتساب", "تاريخ التصويت"];
  const lines = [
    header.map(escapeCsvCell).join(","),
    ...rows.map((r) =>
      [
        r.voter_name,
        r.whatsapp_raw,
        `+${r.whatsapp_normalized}`,
        r.prediction === "boy" ? "ولد" : "بنت",
        r.whatsapp_status === "sent"
          ? "تم الإرسال"
          : r.whatsapp_status === "failed"
            ? "فشل الإرسال"
            : "قيد الانتظار",
        r.created_at,
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  // UTF-8 BOM ensures Arabic opens cleanly in Microsoft Excel.
  const csv = `\uFEFF${lines.join("\r\n")}`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="family-votes.csv"',
      "Cache-Control": "no-store",
    },
  });
}
