/** Réglages du compte, dans la version hébergée seulement. */
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/api'
import { ErrorNote } from '@/components/Feedback'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/kit'
import { t } from '@/i18n'
import type { Account } from '@/lib/account'
import { LegalLinks } from '@/pages/SignInPage'

export function AccountPanel({ account }: { account: Account }) {
  const { data: profile, error } = useQuery({ queryKey: ['account'], queryFn: account.profile })
  const { data: status } = useQuery({ queryKey: ['status'], queryFn: api.status })
  const leave = () => location.assign('/')
  const signOut = useMutation({ mutationFn: account.signOut, onSuccess: leave })
  const remove = useMutation({ mutationFn: (email: string) => api.deleteAccount(email), onSuccess: () => { account.forget(); leave() } })
  const busy = signOut.isPending || remove.isPending
  return (
    <Panel title={t.account.title}>
      <div className="space-y-4">
        {profile && <p className="break-words">{profile.email}</p>}
        {status?.max_games && <p className="text-muted-foreground">{t.account.full(status.max_games)}</p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => signOut.mutate()}>{t.account.signOut}</Button>
          {profile && <Button variant="destructive" disabled={busy} onClick={() => { if (confirm(t.account.confirmDelete)) remove.mutate(profile.email) }}>{t.account.delete}</Button>}
        </div>
        <ErrorNote error={remove.error ?? error} />
        <LegalLinks account={account} />
      </div>
    </Panel>
  )
}
