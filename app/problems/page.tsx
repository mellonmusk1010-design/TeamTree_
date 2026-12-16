import Problems from "./problem-list";
export default function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Problems searchParams={searchParams} />;
}
