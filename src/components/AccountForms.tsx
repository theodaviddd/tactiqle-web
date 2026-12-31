/** Formulaires du compte, communs à l'écran de connexion et aux réglages. */
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ErrorNote } from '@/components/Feedback'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'
import type { Account } from '@/lib/account'
import { useBusy } from '@/lib/version'

const MIN_PASSWORD = 8      // même règle que le service
const field = 'h-12 w-full min-w-0 border border-input bg-transparent px-3 text-[1.0625rem] transition-colors duration-200 hover:border-foreground/40'
export const textButton = 'link min-h-[2.75rem] text-left text-base disabled:opacity-50'

export function EmailField({ value, onChange, autoComplete }: { value: string; onChange: (v: string) => void; autoComplete: 'username' | 'email' }) {
  return (
    <div className="space-y-2">
      <label className="block font-semibold" htmlFor="email">{t.account.email}</label>
      <input id="email" className={field} type="email" value={value} onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete} autoCapitalize="none" spellCheck={false} maxLength={200} required />
    </div>
  )
}

export function PasswordField({ label, value, onChange, fresh = false }: { label: string; value: string; onChange: (v: string) => void; fresh?: boolean }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="space-y-2">
      <label className="block font-semibold" htmlFor="password">{label}</label>
      <div className="flex gap-2">
        <input id="password" className={field} type={shown ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)}
          autoComplete={fresh ? 'new-password' : 'current-password'} autoCapitalize="none" spellCheck={false}
          minLength={fresh ? MIN_PASSWORD : undefined} maxLength={200} required aria-describedby={fresh ? 'password-rule' : undefined} />
        <Button type="button" variant="outline" className="shrink-0" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? t.account.hide : t.account.show}</Button>
      </div>
      {fresh && <p id="password-rule" className="text-base text-muted-foreground">{t.account.passwordRule}</p>}
    </div>
  )
}

/** Un code par mail, puis le mot de passe : pour créer un compte, en retrouver un, ou changer de mot de passe. L'adresse est prouvée avant que quoi que ce soit n'existe. */
export function CodeForm({ account, email, onEmail, submit, onCancel }: {
  account: Account; email: string; submit: string
  /** Absent : l'adresse est celle du compte connecté. */
  onEmail?: (v: string) => void
  onCancel?: () => void
}) {
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [invited, setInvited] = useState(false)      // code déjà reçu, ou donné de la main à la main : aucun mail à demander
  const address = email.trim()
  const digits = code.replace(/\s/g, '')
  const request = useMutation({ mutationFn: () => account.requestCode(address) })
  const enter = useMutation({ mutationFn: () => account.enter(address, digits, password) })
  const asked = request.isSuccess || invited
  useBusy(asked)      // on quitte l'app pour lire son mail : elle ne doit pas se recharger au retour
  const back = () => { setCode(''); setInvited(false); enter.reset(); request.reset() }

  if (asked) return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (digits.length === 6) enter.mutate() }}>
      {!invited && <p role="status" className="break-words">{t.account.codeSent(address)}</p>}
      <div className="space-y-2">
        <label className="block font-semibold" htmlFor="code">{t.account.code}</label>
        <input id="code" className={field} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus required />
      </div>
      {/* Pour que le trousseau range le mot de passe avec la bonne adresse. */}
      <input type="email" autoComplete="username" value={address} readOnly hidden />
      <PasswordField label={onEmail ? t.account.choosePassword : t.account.newPassword} value={password} onChange={setPassword} fresh />
      <Button type="submit" className="w-full" disabled={enter.isPending || digits.length !== 6 || password.length < MIN_PASSWORD}>{submit}</Button>
      <ErrorNote error={enter.error} />
      <button type="button" className={textButton} disabled={enter.isPending} onClick={onEmail ? back : onCancel}>{onEmail ? t.account.otherEmail : t.account.cancel}</button>
    </form>
  )
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (address) request.mutate() }}>
      {onEmail ? <EmailField value={email} onChange={onEmail} autoComplete="email" /> : <p className="break-words">{t.account.codeTo(address)}</p>}
      <Button type="submit" className="w-full" disabled={request.isPending || !address}>{t.account.getCode}</Button>
      <ErrorNote error={request.error} />
      <div className="flex flex-wrap gap-x-6">
        <button type="button" className={textButton} disabled={!address} onClick={() => setInvited(true)}>{t.account.haveCode}</button>
        {onCancel && <button type="button" className={textButton} onClick={onCancel}>{t.account.cancel}</button>}
      </div>
    </form>
  )
}
