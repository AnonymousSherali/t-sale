import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession, signIn, signOut } from 'next-auth/react';
import Icon from '@/components/icons';
import { Button } from '@/components/ui';
import useShopSettings from '@/lib/useShopSettings';

// NextAuth sends refused or failed sign-ins back here as `/?error=<code>`.
const AUTH_ERRORS = {
  AccessDenied: "Bu Google akkauntga ruxsat berilmagan. Boshqa akkaunt bilan kiring yoki do'kon egasidan ruxsat so'rang.",
  Configuration: "Kirish xizmati noto'g'ri sozlangan. Server sozlamalarini tekshiring.",
};

const NAV = [
  { href: '/', label: 'Bosh sahifa', icon: 'home' },
  { href: '/products', label: 'Mahsulotlar', icon: 'box' },
  { href: '/orders', label: 'Buyurtmalar', icon: 'orders' },
  { href: '/settings', label: 'Sozlamalar', icon: 'settings' },
];

function AuthScreen({ title, message, error, children }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-cobalt-900 p-4">
      <Head>
        <title>Kirish | T-Sale</title>
      </Head>
      <div className="w-full max-w-sm rounded-lg bg-white p-8">
        <p className="mb-6 text-xl font-extrabold tracking-tight text-cobalt-700">T-Sale</p>
        <h1 className="text-lg font-bold">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{message}</p>
        {error && (
          <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-900">{error}</p>
        )}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}

function isActive(pathname, href) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

function Shell({ user, children }) {
  const { pathname } = useRouter();
  const { shopName } = useShopSettings();

  return (
    <div className="min-h-dvh lg:pl-60">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2"
      >
        Asosiy qismga o'tish
      </a>

      <header className="flex h-14 items-center justify-between gap-3 bg-cobalt-900 pl-4 pr-2 text-white lg:hidden">
        <span className="truncate font-bold">{shopName || 'T-Sale'}</span>
        <button
          type="button"
          onClick={() => signOut()}
          aria-label="Chiqish"
          className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-white/10"
        >
          <Icon name="logout" />
        </button>
      </header>

      {/* One navigation: a tab bar under the thumb on phones, a sidebar on desktop. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-300 bg-white pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:flex lg:w-60 lg:flex-col lg:border-0 lg:bg-cobalt-900 lg:p-3">
        <p className="hidden truncate px-3 pb-6 pt-3 text-lg font-extrabold tracking-tight text-white lg:block">
          {shopName || 'T-Sale'}
        </p>
        <nav aria-label="Asosiy" className="grid grid-cols-4 lg:grid-cols-1 lg:gap-1">
          {NAV.map(({ href, label, icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 text-xs font-medium focus-visible:ring-inset lg:min-h-[44px] lg:flex-row lg:justify-start lg:gap-3 lg:rounded-md lg:px-3 lg:text-sm lg:focus-visible:ring-white lg:focus-visible:ring-offset-0 ${
                  active
                    ? 'text-cobalt-700 lg:bg-white lg:text-cobalt-800'
                    : 'text-slate-600 lg:text-cobalt-100 lg:hover:bg-white/10'
                }`}
              >
                <Icon name={icon} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden items-center gap-2 pl-3 text-white lg:flex">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-cobalt-200">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => signOut()}
            aria-label="Chiqish"
            title="Chiqish"
            className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-white/10 focus-visible:ring-white focus-visible:ring-offset-0"
          >
            <Icon name="logout" />
          </button>
        </div>
      </div>

      <main id="main" className="mx-auto max-w-6xl px-4 pb-24 pt-5 lg:px-8 lg:pb-12 lg:pt-8">
        {children}
      </main>
    </div>
  );
}

/** Pages render only for a signed-in admin, so they can load data right away. */
export default function Layout({ children }) {
  const { data: session, status } = useSession();
  const router = useRouter();

  if (status === 'loading') {
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center bg-cobalt-900">
        <span className="sr-only">Yuklanmoqda</span>
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
      </div>
    );
  }

  if (!session) {
    const code = router.query.error;
    return (
      <AuthScreen
        title="Boshqaruv paneliga kirish"
        message="Do'kon egasi ruxsat bergan Google akkaunt bilan kiring."
        error={code && (AUTH_ERRORS[code] || "Kirib bo'lmadi. Qayta urinib ko'ring.")}
      >
        <Button className="w-full" onClick={() => signIn('google')}>Google orqali kirish</Button>
      </AuthScreen>
    );
  }

  if (!session.user?.isAdmin) {
    return (
      <AuthScreen title="Ruxsat yo'q" message={`${session.user?.email} akkaunti bu panelga kira olmaydi.`}>
        <Button className="w-full" onClick={() => signOut()}>Boshqa akkaunt bilan kirish</Button>
      </AuthScreen>
    );
  }

  return <Shell user={session.user}>{children}</Shell>;
}
