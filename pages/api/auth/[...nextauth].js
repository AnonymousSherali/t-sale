import NextAuth from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import { isAdminEmail } from '@/lib/admin'

// Sessions are signed, encrypted cookies (JWT) and are not stored in MongoDB.
// Access is decided by ADMIN_EMAILS on every request, so stored accounts added
// nothing but a second database driver and two extra queries per API call.
export const authOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_ID,
      clientSecret: process.env.GOOGLE_SECRET
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: 7 * 24 * 60 * 60,
  },
  callbacks: {
    async signIn({ user, profile }) {
      return profile?.email_verified === true && isAdminEmail(user?.email)
    },
    // Lets the UI lock out someone removed from ADMIN_EMAILS while signed in.
    async session({ session }) {
      if (session?.user) {
        session.user.isAdmin = isAdminEmail(session.user.email)
      }
      return session
    },
  },
  pages: {
    // The app's own login screen explains errors in Uzbek.
    signIn: '/',
    error: '/',
  },
}

export default NextAuth(authOptions)
