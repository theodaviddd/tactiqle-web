import { AccountPanel } from '@/components/AccountPanel'
import { Panel, Segmented } from '@/components/ui/kit'
import { language, languages, setLanguage, t } from '@/i18n'
import { account } from '@/lib/account'

export function SettingsPage() {
  return (
    <div className="page max-w-2xl space-y-6">
      <h1>{t.nav.settings}</h1>
      <Panel title={t.settings.language} note={t.settings.languageNote}>
        <Segmented label={t.settings.language} value={language} options={languages} onChange={setLanguage} />
      </Panel>
      {account && <AccountPanel account={account} />}
    </div>
  )
}
