import { SyncStatus } from "@/components/sync-status"

import { marketingConfig } from "@/config/landing";
import { MainNav } from "@/components/main-nav"
import { SiteFooter } from "@/components/site-footer"
import Providers from "../a/providers";

interface MarketingLayoutProps {
  children: React.ReactNode
}

export default async function MarketingLayout({
  children,
}: MarketingLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="z-40 bg-black dark:bg-white dark:bg-gradient">
        <div className="container">
          <div className="flex h-20 items-center justify-between py-6">
            <MainNav items={marketingConfig.mainNav} />
            <SyncStatus />
          </div>
        </div>
      </header>
      <main className="flex-1">
        <Providers>{children}</Providers></main>
      <SiteFooter />
    </div>
  )
}
