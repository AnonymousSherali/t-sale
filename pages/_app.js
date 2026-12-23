import '@/styles/globals.css'
import Head from 'next/head'
import { SessionProvider } from 'next-auth/react'
import { Toaster } from 'react-hot-toast'
import Layout from '@/components/Layout'

export default function App({
  Component, pageProps: { session, ...pageProps }
}) {
  return (
    <SessionProvider session={session}>
      <Head>
        <title>T-Sale</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </Head>
      <Toaster position="top-center" />
      <Layout>
        <Component {...pageProps} />
      </Layout>
    </SessionProvider>
  )
}
