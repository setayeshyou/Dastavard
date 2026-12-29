import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "./db";
export const { auth, handlers } = NextAuth({
  trustHost: true,
  providers: [
    Credentials({
      credentials: { role: {}, phone: {}, code: {} },
      async authorize(c) {
        if (process.env.DEMO_MODE !== "true") return null;
        let name = String(c.role);
        if (["buyer", "seller", "admin", "creator"].includes(name))
          return { id: name, name };
        let phone = String(c.phone);
        let where = {
          phone,
          attempts: { lt: 5 },
          made: { gt: Date.now() - 120000 },
        };
        let ok = await db.challenge.deleteMany({
          where: { ...where, code: String(c.code) },
        });
        if (ok.count) return { id: phone, name: phone };
        await db.challenge.updateMany({
          where,
          data: { attempts: { increment: 1 } },
        });
        return null;
      },
    }),
  ],
});
