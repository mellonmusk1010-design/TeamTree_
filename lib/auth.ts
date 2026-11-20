import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { db, databaseConfigured } from "./db";
export const authReady = () =>
  Boolean(
    databaseConfigured() &&
    process.env.AUTH_GITHUB_ID &&
    process.env.AUTH_GITHUB_SECRET &&
    process.env.AUTH_SECRET,
  );
function isAdmin(githubId: string) {
  return (process.env.ADMIN_GITHUB_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .includes(githubId);
}
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [GitHub],
  session: { strategy: "jwt" },
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.provider === "github" && profile) {
        const githubId = account.providerAccountId;
        const handle = String(profile.login ?? githubId);
        const data = {
          handle,
          displayName: profile.name ?? handle,
          avatarUrl: String(profile.avatar_url ?? ""),
          role: isAdmin(githubId) ? ("ADMIN" as const) : ("USER" as const),
        };
        const user = await db.user.upsert({
          where: { githubId },
          update: data,
          create: { ...data, githubId },
          select: { id: true },
        });
        token.sub = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
export async function viewer() {
  if (!authReady()) return null;
  const id = (await auth())?.user?.id;
  if (!id) return null;
  const user = await db.user.findUnique({
    where: { id },
    select: { id: true, handle: true, githubId: true },
  });
  return (
    user && { id: user.id, handle: user.handle, admin: isAdmin(user.githubId) }
  );
}
