// app/page.tsx
import Hero from "../components/Hero";
import HomeConversionSections from "../components/HomeConversionSections";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <>
      <Hero />
      <HomeConversionSections locale={locale} />
    </>
  );
}
