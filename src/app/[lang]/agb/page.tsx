import { LegalPageRoute, legalMetadata } from "@/components/public/LegalPageRoute";
import { isLocale } from "@/i18n/config";
import { notFound } from "next/navigation";

export const revalidate = 3600;

export async function generateMetadata({ params }: PageProps<"/[lang]/agb">) {
  const { lang } = await params;
  return legalMetadata("agb", isLocale(lang) ? lang : "de");
}

export default async function Page({ params }: PageProps<"/[lang]/agb">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <LegalPageRoute slug="agb" lang={lang} />;
}
