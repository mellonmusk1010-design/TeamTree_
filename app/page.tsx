import Problems from "./problems/problem-list";
export default function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Problems home searchParams={searchParams} />;
}
