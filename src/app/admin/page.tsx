import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { AdminDashboard } from "@/components/AdminDashboard";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { getPublicSiteUrl } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { EventSecretRow, EventStateRow, VoteRow } from "@/lib/supabase/types";
import {
  checkGreenApiConnectionState,
  getActiveWhatsAppStatus,
} from "@/lib/whatsapp/provider";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "لوحة تحكم المضيف",
};

export default async function AdminPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect("/admin/login");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/admin/login");
  }

  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) {
    return (
      <div
        dir="rtl"
        className="font-body-ar relative flex min-h-dvh items-center justify-center p-4"
      >
        <AmbientBackdrop />
        <section className="pearl-card max-w-md rounded-[2rem] p-8 text-center">
          <ShieldAlert
            className="mx-auto h-10 w-10 text-rose-700"
            aria-hidden="true"
          />
          <h1 className="font-display-ar mt-3 text-2xl font-bold text-[#2c2621]">
            غير مصرح بالدخول
          </h1>
          <p className="mt-2 text-sm leading-7 text-[#6b5f55]">
            هذا الحساب غير مُضاف ضمن قائمة مضيفي المناسبة.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-full bg-[#2c2621] px-5 py-2.5 text-sm font-medium text-[#fbf8f3]"
          >
            العودة إلى صفحة التصويت
          </Link>
        </section>
      </div>
    );
  }

  const [stateRes, secretRes, votesRes] = await Promise.all([
    supabase.from("event_state").select("*").eq("id", true).single(),
    supabase.from("event_secrets").select("*").eq("id", true).maybeSingle(),
    supabase.from("votes").select("*").order("created_at", { ascending: false }),
  ]);

  if (stateRes.error || !stateRes.data) {
    throw new Error("Unable to load event state");
  }

  const whatsappStatus = getActiveWhatsAppStatus();
  const greenConnectionState =
    whatsappStatus.provider === "green-api"
      ? await checkGreenApiConnectionState()
      : undefined;

  return (
    <AdminDashboard
      adminEmail={user.email ?? ""}
      initialEventState={stateRes.data as EventStateRow}
      initialSecret={(secretRes.data as EventSecretRow | null) ?? null}
      initialVotes={(votesRes.data as VoteRow[] | null) ?? []}
      whatsappConfigured={whatsappStatus.configured}
      whatsappProviderLabel={whatsappStatus.providerLabelAr}
      whatsappConnectionState={greenConnectionState}
      siteUrl={getPublicSiteUrl()}
    />
  );
}
