import { submit } from "@/lib/submissions";
export const POST = (req: Request) => submit(req, "OFFICIAL");
