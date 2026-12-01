import "./styles/App.css"
import {BrowserRouter, Route, Routes} from "react-router-dom"
import {AppSidebar} from "@/widgets/app-shell"
import {SidebarInset, SidebarProvider} from "@/shared/ui/sidebar"
import {Discover} from "@/pages/discover"
import {Claim} from "@/pages/claim"
import {Donations} from "@/pages/donations"
import {Owner} from "@/pages/owner"
import {About} from "@/pages/about"
import {Statistics} from "@/pages/statistics"
import {AppHeader} from "@/widgets/app-shell"
import {useWeb3AuthContext} from "@/entities/contract"

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000"

function ConfigBanner() {
  const {contractAddress} = useWeb3AuthContext()
  if (contractAddress && contractAddress.toLowerCase() !== ZERO_ADDRESS) {return null}
  return (
    <div className="border-b border-destructive/25 bg-destructive/5 px-4 py-2 text-center text-xs font-medium text-destructive">
      Donate contract not configured — donations are disabled until the deployment address is set.
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <SidebarProvider
        defaultOpen
        style={
          {
            "--sidebar-width": "13rem",
            "--sidebar-width-mobile": "9rem",
          } as React.CSSProperties
        }>
        <SidebarInset className="bg-background flex flex-col min-h-0">
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground">
            Skip to content
          </a>
          <AppHeader />
          <ConfigBanner />
          <div
            id="main"
            className="@container/main mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden px-4 py-4 scrollbar-hide sm:px-6 sm:py-6 min-h-0">
            <main className="flex flex-1 flex-col min-h-0">
              <Routes>
                <Route path="/" element={<Discover />} />
                <Route path="/donations" element={<Donations />} />
                <Route path="/claim" element={<Claim />} />
                <Route path="/about" element={<About />} />
                <Route path="/statistics" element={<Statistics />} />
                <Route path="/owner" element={<Owner />} />
              </Routes>
            </main>
          </div>
        </SidebarInset>
        <AppSidebar />
      </SidebarProvider>
    </BrowserRouter>
  )
}

export default App
