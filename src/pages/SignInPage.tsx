/** Connexion de la version hébergée : adresse et mot de passe, ou Google si le service le propose. Un code reçu par mail prouve l'adresse. */
import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CodeForm, EmailField, PasswordField, textButton } from '@/components/AccountForms'
import { Board } from '@/components/Board'
import { ErrorNote } from '@/components/Feedback'
import { AccountNotice } from '@/components/Notices'
import { Title } from '@/components/pencil'
import { Button } from '@/components/ui/button'
import { Panel, Segmented } from '@/components/ui/kit'
import { language, languages, setLanguage, t } from '@/i18n'
import { takeGoogle, type Account } from '@/lib/account'
import { START } from '@/lib/format'
import { goToGoogle, type GoogleProof } from '@/lib/google'

const usePages = (account: Account) => useQuery({ queryKey: ['legal'], queryFn: account.pages, staleTime: Infinity }).data

export function LegalLinks({ account }: { account: Account }) {
  const pages = usePages(account)
  // La confidentialité est livrée avec l'app, à côté de sa présentation. Les mentions légales sont les mêmes pour toutes les apps.
  const legal = pages?.mentions ?? `https://studio.pixlesolutions.com/${language === 'fr' ? '' : `${language}/`}mentions-legales/`
  const privacy = pages?.confidentialite ?? `${import.meta.env.BASE_URL}decouvrir/${language === 'fr' ? '' : `${language}/`}confidentialite/`
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
      <a className="link" href={legal} target="_blank" rel="noreferrer">{t.account.legal}</a>
      <a className="link" href={privacy} target="_blank" rel="noreferrer">{t.account.privacy}</a>
    </p>
  )
}

/** `first` : le compte existe déjà, mais n'a jamais eu de mot de passe. Même chemin que l'oubli, dit autrement. */
type Step = 'signIn' | 'create' | 'forgot' | 'first'
const titles: Record<Step, string> = { signIn: t.account.signIn, create: t.account.create, forgot: t.account.newPassword, first: t.account.choosePassword }

export function SignInPage({ account }: { account: Account }) {
  const [step, setStep] = useState<Step>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const client = usePages(account)?.google
  const signIn = useMutation({ mutationFn: () => account.signIn(email.trim(), password) })
  const google = useMutation({ mutationFn: async (proof: GoogleProof | 'refused') => {
    if (proof === 'refused') throw new Error(t.account.googleRefused)
    await account.google(proof)
  } })
  const busy = signIn.isPending || google.isPending
  // Au retour de Google, une seule fois : un jeton ne se rejoue pas.
  const { mutate: finish } = google
  useEffect(() => { const proof = takeGoogle(); if (proof) finish(proof) }, [finish])
  const go = (next: Step) => { setPassword(''); signIn.reset(); google.reset(); setStep(next) }
  const door = step === 'signIn' || step === 'create'

  return (
    <div className="page mx-auto grid max-w-lg items-center gap-x-20 lg:max-w-[68rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
      <div className="hidden lg:block" aria-hidden><Board fen={START} orientation="white" /></div>
      <div className="space-y-6">
        <div className="flex items-center gap-2.5">
          <img src={`${import.meta.env.BASE_URL}chess-knight.svg`} alt="" className="h-9 w-9 rounded-[8px]" />
          <span className="display text-[1.4rem] font-bold">Tactiqle</span>
        </div>
        <AccountNotice />
        <Title key={step} twice>{titles[step]}</Title>
        <Panel>
          <div className="space-y-5">
            {door && <Segmented label={t.account.title} value={step} options={[['signIn', t.account.haveAccount], ['create', t.account.noAccount]]} onChange={go} />}
            {step !== 'signIn' && <p className="text-muted-foreground">{step === 'create' ? t.account.why : step === 'first' ? t.account.firstNote : t.account.forgotNote}</p>}
            {step === 'signIn' ? (
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (email.trim() && password) signIn.mutate() }}>
                <EmailField value={email} onChange={setEmail} autoComplete="username" />
                <PasswordField label={t.account.password} value={password} onChange={setPassword} />
                <Button type="submit" className="w-full" disabled={busy || !email.trim() || !password}>{t.account.enter}</Button>
                <ErrorNote error={signIn.error} />
                <div>
                  <button type="button" className={textButton} disabled={busy} onClick={() => go('forgot')}>{t.account.forgot}</button>
                  <p className="mt-1 text-base text-muted-foreground">{t.account.usedCode} <button type="button" className={textButton} disabled={busy} onClick={() => go('first')}>{t.account.usedCodeAction}</button></p>
                </div>
              </form>
            ) : (
              <CodeForm key={step} account={account} email={email} onEmail={setEmail} submit={step === 'create' ? t.account.createAction : t.account.saveAndEnter} onCancel={door ? undefined : () => go('signIn')} />
            )}
            {door && client && (
              <div className="space-y-3 border-t border-foreground/30 pt-5">
                <Button variant="outline" className="w-full gap-3" disabled={busy} onClick={() => goToGoogle(client)}><GoogleMark />{t.account.google}</Button>
              </div>
            )}
            <ErrorNote error={google.error} />
            <p className="text-base text-muted-foreground">{t.account.emailUse}</p>
          </div>
        </Panel>
        <LegalLinks account={account} />
        <Segmented label={t.settings.language} value={language} options={languages} onChange={setLanguage} />
      </div>
    </div>
  )
}

/** Le logo, aux couleurs que Google impose. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59A14.5 14.5 0 0 1 9.77 24c0-1.6.27-3.14.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}
