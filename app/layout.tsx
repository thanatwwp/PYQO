import type { Metadata } from 'next';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/jetbrains-mono';
import './style.css';
export const metadata: Metadata = { title: 'PYQO', description: 'USDC payments, Dot AI shopping and programmable safeguards.' };
export default function Layout({children}: Readonly<{children:React.ReactNode}>) {
  return <html lang="en" suppressHydrationWarning><body>{children}</body></html>;
}
