import { useEffect, useRef } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api'
import { language, t } from '@/i18n'
import { account, type Account } from '@/lib/account'
import { runAnalysis, useAnalysis } from '@/lib/analysis'
import { useBusy } from '@/lib/version'
import { Navigation } from '@/components/Navigation'
import { AccountNotice, NewVersion } from '@/components/Notices'
import { PencilDefs } from '@/components/pencil'
import { TodayPage } from '@/pages/TodayPage'
import { PlayPage } from '@/pages/PlayPage'
import { PuzzlesPage } from '@/pages/PuzzlesPage'
import { GamesPage } from '@/pages/GamesPage'
import { ReviewPage } from '@/pages/ReviewPage'
import { InsightsPage } from '@/pages/InsightsPage'
import { LicencesPage } from '@/pages/LicencesPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { SignInPage } from '@/pages/SignInPage'

const SYNC_EVERY = 30 * 60 * 1000
/** Pendant une longue analyse, on ne recalcule pas les pages à chaque partie : elles bougeraient sans cesse. */
const REFRESH = { games: 10_000, today: 20_000, insights: 60_000 }
let syncing = false

/** Récupère les nouvelles parties à l'ouverture, lance leur analyse et rafraîchit les pages au fil de l'eau. */
function useBackgroundSync() {
  const client = useQueryClient()
  const { data } = useQuery({
    queryKey: ['status'], queryFn: api.status,
    refetchInterval: (query) => (query.state.data?.pending ? 5000 : false),   // un autre onglet peut analyser
  })
  const { username, synced_at, months_left, done, pending } = data ?? {}
  const fresh = !!synced_at && Date.now() - Date.parse(synced_at) < SYNC_EVERY && !months_left
  const refreshed = useRef<Record<string, number>>({})

  useEffect(() => {
    if (!username || syncing || fresh) return
    syncing = true
    void (async () => {
      try {
        while ((await api.sync()).remaining) await client.invalidateQueries({ queryKey: ['status'] })
        await client.invalidateQueries({ queryKey: ['status'] })
      } catch { /* Chess.com indisponible : on réessaiera à la prochaine ouverture. */ } finally { syncing = false }
    })()
  }, [username, fresh, client])

  useEffect(() => {
    if (pending) void runAnalysis(() => client.invalidateQueries({ queryKey: ['status'] }))
  }, [pending, client])

  useEffect(() => {
    if (done === undefined) return
    const now = Date.now()
    for (const [key, every] of Object.entries(REFRESH)) {
      if (pending && now - (refreshed.current[key] ?? 0) < every) continue
      refreshed.current[key] = now
      void client.invalidateQueries({ queryKey: [key] })
    }
  }, [done, pending, client])

  // Les écrans principaux sont prêts avant qu'on les ouvre.
  const ready = !!done
  useEffect(() => {
    if (!ready) return
    void client.prefetchQuery({ queryKey: ['today'], queryFn: api.today })
    void client.prefetchQuery({ queryKey: ['insights', 'recent', 'all'], queryFn: () => api.insights('recent', 'all') })
  }, [ready, client])
}

function Footer() {
  return (
    <footer className="mx-auto max-w-[76rem] pb-8 pl-[1.9rem] pr-4 text-sm text-muted-foreground sm:px-10">
      {t.footer.engines}{' '}
      <a className="link text-inherit" href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noreferrer">Stockfish.js</a> {t.and} <a className="link text-inherit" href="https://github.com/CSSLab/maia3" target="_blank" rel="noreferrer">Maia-3</a>, {t.footer.free} {t.footer.independent} <Link className="link text-inherit" to="/licences">{t.footer.licences}</Link> {t.footer.madeBy}&nbsp;<a className="link text-inherit" href={`https://studio.pixlesolutions.com/${language === 'fr' ? '' : `${language}/`}`} target="_blank" rel="noreferrer">Pixle Studio</a>.
    </footer>
  )
}

/** Version hébergée, sans connexion : aucune requête ne part. Les licences restent lisibles. */
function SignedOut({ account }: { account: Account }) {
  return (
    <>
      <main className="spine pb-10 pl-[1.9rem] pr-4 pt-6 sm:px-10 lg:pt-10">
        <Routes>
          <Route path="/licences" element={<LicencesPage />} />
          <Route path="*" element={<SignInPage account={account} />} />
        </Routes>
      </main>
      <Footer />
      <NewVersion />
    </>
  )
}

export default function App() {
  return <><PencilDefs />{account && !account.signedIn() ? <SignedOut account={account} /> : <Coach />}</>
}

function Coach() {
  useBackgroundSync()
  useBusy(useAnalysis().running)
  const { pathname } = useLocation()
  const screen = pathname.startsWith('/insights') ? '/insights' : pathname
  useEffect(() => { window.scrollTo(0, 0) }, [screen])
  return (
    <div className="spine min-h-dvh pb-20 lg:pb-0 lg:pl-64">
      <Navigation />
      <main key={screen} className="mx-auto w-full max-w-[76rem] pb-10 pl-[1.9rem] pr-4 pt-3 sm:px-10 lg:pt-12">
        <AccountNotice />
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/play" element={<PlayPage />} />
          <Route path="/puzzles" element={<PuzzlesPage />} />
          <Route path="/games" element={<GamesPage />} />
          <Route path="/games/:id" element={<ReviewPage />} />
          <Route path="/insights/:topic?" element={<InsightsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/licences" element={<LicencesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <NewVersion raised />
    </div>
  )
}
