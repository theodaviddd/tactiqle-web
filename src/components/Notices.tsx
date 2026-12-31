/** Ce que l'app a à dire d'elle-même : un mot après une connexion ou une déconnexion, et la nouvelle version à ouvrir. */
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Coach } from '@/components/pencil'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'
import { takeNotice } from '@/lib/session'
import { followVersion } from '@/lib/version'

const notice = takeNotice()

/** Seulement sur la page où l'on arrive. */
export function AccountNotice() {
  const { pathname } = useLocation()
  const [first] = useState(pathname)
  const text = notice && (t.account.notices as Record<string, string>)[notice]
  if (!text || pathname !== first) return null
  return <div role="status" className="mb-5"><Coach>{text}</Coach></div>
}

/** Posée par-dessus la page, pour ne rien décaler : on est peut-être en pleine partie. `raised` : au-dessus du menu du téléphone. */
export function NewVersion({ raised = false }: { raised?: boolean }) {
  const [ready, setReady] = useState(false)
  useEffect(() => followVersion(() => setReady(true)), [])
  if (!ready) return null
  return (
    <div role="status" className={`rise field fixed inset-x-0 z-30 flex items-center justify-between gap-4 border-t py-2 pl-[1.9rem] pr-4 sm:px-10 lg:bottom-6 lg:left-auto lg:right-6 lg:border lg:px-5 ${raised ? 'bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))]' : 'bottom-0'}`}>
      <p>{t.newVersion}</p>
      <Button size="sm" variant="outline" className="shrink-0" onClick={() => location.reload()}>{t.openVersion}</Button>
    </div>
  )
}
