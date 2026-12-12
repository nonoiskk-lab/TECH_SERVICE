import type { Metadata } from "next";
import { bookablePackages, getPackage } from "@/config/packages";
import { getDict } from "@/lib/locale";
import { bookingDates } from "@/lib/booking-dates";
import { flowEnv } from "@/lib/flow-env";
import { activeTitles } from "@/server/titles";
import { Section } from "@/components/ui";
import { BookingFlow } from "@/components/booking-flow";
import { currentCustomer } from "@/server/customer-auth";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.book.metaTitle, description: t.book.metaDescription, alternates: { canonical: "/book" } };
}

export default async function BookPage({ searchParams }: PageProps<"/book">) {
  const { t, locale } = await getDict();
  const sp = await searchParams;
  const requested = typeof sp.package === "string" ? sp.package : undefined;
  // An unlisted package (the owner's ₹1 test) appears only when its own link is opened.
  const pkgs = bookablePackages(undefined, requested).filter((p) => p.mode !== "visit");
  const me = await currentCustomer();
  const initial = requested && pkgs.some((p) => p.id === requested) ? requested : undefined;
  return (
    <>
      {/* No visible "Book" banner (owner, 4 Dec 2026). The h1 stays for screen readers and search engines. */}
      <h1 className="sr-only">{t.book.title}</h1>
      <Section className="pt-8 sm:pt-12">
        <BookingFlow
          key={initial ?? "all"}
          t={t}
          locale={locale}
          mode="any"
          packages={pkgs}
          initialPackageId={initial ?? (getPackage("podcast") ? "podcast" : undefined)}
          titles={await activeTitles()}
          prefill={me ? { name: me.name, phone: me.phone, email: me.email } : undefined}
          {...bookingDates()}
          {...flowEnv()}
        />
      </Section>
    </>
  );
}
