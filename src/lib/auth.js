import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { randomUUID } from "node:crypto";
import { db } from "./db";
const clientId = process.env.GOOGLE_CLIENT_ID || process.env.CLIENT_SECRET_ID;
const clientSecret =
  process.env.GOOGLE_CLIENT_SECRET || process.env.CLIENT_SECRET;
export const authOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt", maxAge: 30 * 86400 },
  providers: [
    ...(clientId && clientSecret ? [Google({ clientId, clientSecret })] : []),
    Credentials({
      id: "guest",
      name: "Private demo",
      credentials: {},
      async authorize() {
        return { id: randomUUID(), name: "Demo Guest" };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account, user }) {
      if (account && user) {
        token.uid = account.provider + ":" + user.id;
        try {
          await (
            await db()
          )
            .collection("users")
            .updateOne(
              { _id: token.uid },
              { $set: { name: user.name, lastLogin: new Date() } },
              { upsert: true },
            );
        } catch (error) {
          console.error("User persistence unavailable", error?.message);
        }
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.uid;
      return session;
    },
  },
};
