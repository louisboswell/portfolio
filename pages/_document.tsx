import { Head, Html, Main, NextScript } from "next/document";

export default function Document() {
  return (
    <Html lang="en-GB" suppressHydrationWarning>
      <Head>
        {/* Browsers hold on to favicons, so change the number when the file changes. */}
        <link rel="icon" href="/favicon.ico?v=3" sizes="any" />
      </Head>
      <body className="antialiased">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
