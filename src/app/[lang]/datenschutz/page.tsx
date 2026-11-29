import { LegalPageRoute, legalMetadata } from "@/components/public/LegalPageRoute";
import { isLocale } from "@/i18n/config";
import { notFound } from "next/navigation";

export const revalidate = 3600;

export async function generateMetadata({ params }: PageProps<"/[lang]/datenschutz">) {
  const { lang } = await params;
  return legalMetadata("datenschutz", isLocale(lang) ? lang : "de");
}

export default async function Page({ params }: PageProps<"/[lang]/datenschutz">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <LegalPageRoute slug="datenschutz" lang={lang} />;
}
