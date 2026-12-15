import { TranslatorWorkspace } from "@/components/TranslatorWorkspace";

interface HomePageProps {
  searchParams: Promise<{ auth_error?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const initialAuthError = typeof params.auth_error === "string" ? params.auth_error : null;

  return <TranslatorWorkspace initialAuthError={initialAuthError} />;
}
