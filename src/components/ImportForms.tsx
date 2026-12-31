import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Upload } from 'lucide-react'
import { api } from '@/api'
import { t } from '@/i18n'
import { Button } from '@/components/ui/button'
import { ErrorNote } from '@/components/Feedback'
import { useBusy } from '@/lib/version'

const field = 'h-12 w-full min-w-0 border border-input bg-transparent px-3 text-[1.0625rem] transition-colors duration-200 hover:border-foreground/40'

export function ChessComForm({ current }: { current?: string | null }) {
  const client = useQueryClient()
  const [name, setName] = useState(current ?? '')
  const save = useMutation({ mutationFn: () => api.setProfile(name.trim()), onSuccess: () => client.invalidateQueries() })
  useBusy(save.isPending)
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save.mutate() }}>
      <label className="block font-semibold" htmlFor="chesscom">{t.imports.username}</label>
      <div className="flex flex-wrap gap-3 [&>input]:min-w-[11rem] [&>input]:flex-1">
        <input id="chesscom" className={field} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" spellCheck={false} />
        <Button type="submit" disabled={save.isPending || !name.trim()}>{save.isPending ? t.imports.importing : t.imports.import}</Button>
      </div>
      <ErrorNote error={save.error} />
      {save.data && <p role="status" className="text-base text-muted-foreground">
        {save.data.remaining ? t.imports.started
          : save.data.added ? `${t.imports.added(save.data.added)}.` : t.imports.nothing}
      </p>}
    </form>
  )
}

export function PgnForm({ defaultPlayer }: { defaultPlayer?: string | null }) {
  const client = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [player, setPlayer] = useState(defaultPlayer ?? '')
  const upload = useMutation({ mutationFn: (file: File) => api.uploadPgn(file, player), onSuccess: () => client.invalidateQueries() })
  useBusy(upload.isPending)
  return (
    <div className="space-y-3">
      <label className="block font-semibold" htmlFor="player">{t.imports.player}</label>
      <div className="flex flex-wrap gap-3 [&>input]:min-w-[11rem] [&>input]:flex-1">
        <input id="player" className={field} value={player} onChange={(e) => setPlayer(e.target.value)} autoComplete="off" spellCheck={false} />
        <Button variant="outline" disabled={upload.isPending} onClick={() => input.current?.click()}>
          <Upload className="mr-2 h-4 w-4" aria-hidden />{upload.isPending ? t.imports.importing : t.imports.choose}
        </Button>
      </div>
      <p className="text-base text-muted-foreground">{t.imports.playerNote}</p>
      <input ref={input} type="file" accept=".pgn" className="hidden" aria-label={t.imports.file}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = '' }} />
      <ErrorNote error={upload.error} />
      {upload.data && <p role="status" className="text-base text-muted-foreground">
        {t.imports.added(upload.data.added.length)}
        {upload.data.skipped > 0 && `, ${t.imports.skipped(upload.data.skipped)}`}.
      </p>}
    </div>
  )
}
