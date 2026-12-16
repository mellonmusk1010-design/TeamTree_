export { GET } from "../me/submissions/route";
import { submit } from "@/lib/submissions";
export const POST = (req: Request) => submit(req, "OFFICIAL");
