/** Réglages du compte, dans la version hébergée seulement. */
import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/api'
import { CodeForm } from '@/components/AccountForms'
import { ErrorNote } from '@/components/Feedback'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/kit'
import { t } from '@/i18n'
import type { Account } from '@/lib/account'
import { LegalLinks } from '@/pages/SignInPage'

export function AccountPanel({ account }: { account: Account }) {
  const { data: profile, error } = useQuery({ queryKey: ['account'], queryFn: account.profile })
  const { data: status } = useQuery({ queryKey: ['status'], queryFn: api.status })
  const [changing, setChanging] = useState(false)
  const signOut = useMutation({ mutationFn: (everywhere: boolean) => account.signOut(() => api.signOut(everywhere), everywhere) })
  const remove = useMutation({ mutationFn: (email: string) => account.remove(() => api.deleteAccount(email)) })
  const busy = signOut.isPending || remove.isPending
  return (
    <Panel title={t.account.title}>
      <div className="space-y-4">
        {profile && !changing && <p className="break-words">{profile.email}</p>}
        {status?.max_games && <p className="text-muted-foreground">{t.account.full(status.max_games)}</p>}
        {profile && changing ? <CodeForm account={account} email={profile.email} submit={t.account.save} onCancel={() => setChanging(false)} /> : (
          <>
            {profile && !profile.motdepasse && !profile.google && <p className="text-muted-foreground">{t.account.noPassword}</p>}
            <div className="flex flex-wrap gap-2">
              {profile && <Button variant="outline" disabled={busy} onClick={() => setChanging(true)}>{profile.motdepasse ? t.account.changePassword : t.account.addPassword}</Button>}
              <Button variant="outline" disabled={busy} onClick={() => signOut.mutate(false)}>{t.account.signOut}</Button>
              <Button variant="outline" disabled={busy} onClick={() => { if (confirm(t.account.confirmEverywhere)) signOut.mutate(true) }}>{t.account.signOutEverywhere}</Button>
              {profile && <Button variant="destructive" disabled={busy} onClick={() => { if (confirm(t.account.confirmDelete)) remove.mutate(profile.email) }}>{t.account.delete}</Button>}
            </div>
          </>
        )}
        <ErrorNote error={signOut.error ?? remove.error ?? error} />
        <LegalLinks account={account} />
      </div>
    </Panel>
  )
}
