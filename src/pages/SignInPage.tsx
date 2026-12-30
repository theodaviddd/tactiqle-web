/** Connexion de la version hébergée : une adresse, puis le code à six chiffres reçu par mail. */
import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ErrorNote } from '@/components/Feedback'
import { Button } from '@/components/ui/button'
import { Panel, Segmented } from '@/components/ui/kit'
import { language, languages, setLanguage, t } from '@/i18n'
import type { Account } from '@/lib/account'

const field = 'h-11 w-full min-w-0 rounded border border-input bg-transparent px-3 transition-colors duration-200 hover:border-foreground/40'

export function LegalLinks({ account }: { account: Account }) {
  const { data } = useQuery({ queryKey: ['legal'], queryFn: account.pages, staleTime: Infinity })
  // La confidentialité est livrée avec l'app, à côté de sa présentation. Les mentions légales viennent du service de comptes.
  const privacy = data?.confidentialite ?? `${import.meta.env.BASE_URL}decouvrir/${language === 'fr' ? '' : `${language}/`}confidentialite/`
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {data?.mentions && <a className="link" href={data.mentions} target="_blank" rel="noreferrer">{t.account.legal}</a>}
      <a className="link" href={privacy} target="_blank" rel="noreferrer">{t.account.privacy}</a>
    </p>
  )
}

export function SignInPage({ account }: { account: Account }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [invited, setInvited] = useState(false)      // code donné de la main à la main : aucun mail à demander
  const digits = code.replace(/\s/g, '')
  const request = useMutation({ mutationFn: () => account.requestCode(email.trim()) })
  // On repart d'une page neuve : rien de ce qui était en mémoire ne passe d'un compte à l'autre.
  const enter = useMutation({ mutationFn: () => account.enter(email.trim(), digits), onSuccess: () => location.reload() })
  return (
    <div className="page mx-auto max-w-lg space-y-6">
      <div className="flex items-center gap-2.5">
        <img src={`${import.meta.env.BASE_URL}chess-knight.svg`} alt="" className="h-8 w-8 rounded-lg" />
        <span className="display text-xl font-semibold">Tactiqle</span>
      </div>
      <h1>{t.account.signIn}</h1>
      <Panel>
        {request.isSuccess || invited ? (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (digits.length === 6) enter.mutate() }}>
            {!invited && <p role="status" className="break-words">{t.account.codeSent(email.trim())}</p>}
            <label className="block font-semibold" htmlFor="code">{t.account.code}</label>
            <div className="flex gap-2">
              <input id="code" className={field} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus />
              <Button type="submit" disabled={enter.isPending || digits.length !== 6}>{t.account.enter}</Button>
            </div>
            <ErrorNote error={enter.error} />
            <button type="button" className="link min-h-[2.75rem] text-sm" onClick={() => { setCode(''); setInvited(false); enter.reset(); request.reset() }}>{t.account.otherEmail}</button>
          </form>
        ) : (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (email.trim()) request.mutate() }}>
            <p className="text-muted-foreground">{t.account.why}</p>
            <label className="block font-semibold" htmlFor="email">{t.account.email}</label>
            <input id="email" className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={200} />
            <Button type="submit" className="w-full" disabled={request.isPending || !email.trim()}>{t.account.getCode}</Button>
            <p className="text-sm text-muted-foreground">{t.account.emailUse}</p>
            <ErrorNote error={request.error} />
            <button type="button" className="link min-h-[2.75rem] text-sm" disabled={!email.trim()} onClick={() => setInvited(true)}>{t.account.haveCode}</button>
          </form>
        )}
      </Panel>
      <LegalLinks account={account} />
      <Segmented label={t.settings.language} value={language} options={languages} onChange={setLanguage} />
    </div>
  )
}
