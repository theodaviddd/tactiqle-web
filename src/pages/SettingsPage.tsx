import { useState } from 'react'
import { AccountPanel } from '@/components/AccountPanel'
import { Title } from '@/components/pencil'
import { Panel, Segmented } from '@/components/ui/kit'
import { language, languages, setLanguage, t } from '@/i18n'
import { account } from '@/lib/account'
import { setTheme, theme, type Theme } from '@/lib/theme'

const themes: [Theme, string][] = [['dark', t.settings.dark], ['light', t.settings.light], ['system', t.settings.system]]

export function SettingsPage() {
  const [colours, setColours] = useState(theme)
  return (
    <div className="page max-w-2xl space-y-9">
      <Title>{t.nav.settings}</Title>
      <Panel title={t.settings.language} note={t.settings.languageNote}>
        <Segmented label={t.settings.language} value={language} options={languages} onChange={setLanguage} />
      </Panel>
      <Panel title={t.settings.theme} note={t.settings.languageNote}>
        <Segmented label={t.settings.theme} value={colours} options={themes} onChange={(next) => { setTheme(next); setColours(next) }} />
      </Panel>
      {account && <AccountPanel account={account} />}
    </div>
  )
}
