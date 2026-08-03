import type { Metadata } from 'next';

import { readRequestLocale } from '@/src/lib/i18n/request-locale';

import './globals.css';

export const metadata: Metadata = {
  title: "数字保存模式测试 | Digital Saving Style Test",
  description: '用约三分钟探索你如何收集、整理、留存与重访数字内容。',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await readRequestLocale();

  return (
    <html lang={locale} className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
