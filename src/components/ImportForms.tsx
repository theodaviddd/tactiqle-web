import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Upload } from 'lucide-react'
import { api } from '@/api'
import { Button } from '@/components/ui/button'
import { ErrorNote } from '@/components/Feedback'
import { plural } from '@/lib/format'

const field = 'h-11 w-full min-w-0 rounded-full border border-input bg-raised px-4 transition-colors duration-200 hover:border-foreground/40'

export function ChessComForm({ current }: { current?: string | null }) {
  const client = useQueryClient()
  const [name, setName] = useState(current ?? '')
  const save = useMutation({ mutationFn: () => api.setProfile(name.trim()), onSuccess: () => client.invalidateQueries() })
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save.mutate() }}>
      <label className="block font-semibold" htmlFor="chesscom">Ton pseudo Chess.com</label>
      <div className="flex gap-2">
        <input id="chesscom" className={field} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" spellCheck={false} />
        <Button type="submit" disabled={save.isPending || !name.trim()}>{save.isPending ? 'Import…' : 'Importer'}</Button>
      </div>
      <ErrorNote error={save.error} />
      {save.data && <p role="status" className="text-sm text-muted-foreground">
        {save.data.remaining ? 'Import lancé. Tes parties les plus récentes arrivent d\'abord.'
          : save.data.added ? `${plural(save.data.added, 'partie importée', 'parties importées')}.` : 'Aucune nouvelle partie.'}
      </p>}
    </form>
  )
}

export function PgnForm({ defaultPlayer }: { defaultPlayer?: string | null }) {
  const client = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [player, setPlayer] = useState(defaultPlayer ?? '')
  const upload = useMutation({ mutationFn: (file: File) => api.uploadPgn(file, player), onSuccess: () => client.invalidateQueries() })
  return (
    <div className="space-y-3">
      <label className="block font-semibold" htmlFor="player">Ton nom dans le fichier PGN</label>
      <div className="flex gap-2">
        <input id="player" className={field} value={player} onChange={(e) => setPlayer(e.target.value)} autoComplete="off" spellCheck={false} />
        <Button variant="outline" disabled={upload.isPending} onClick={() => input.current?.click()}>
          <Upload className="mr-2 h-4 w-4" aria-hidden />{upload.isPending ? 'Import…' : 'Choisir un PGN'}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">Il sert à savoir quels coups sont les tiens.</p>
      <input ref={input} type="file" accept=".pgn" className="hidden" aria-label="Fichier PGN"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = '' }} />
      <ErrorNote error={upload.error} />
      {upload.data && <p role="status" className="text-sm text-muted-foreground">
        {plural(upload.data.added.length, 'partie importée', 'parties importées')}
        {upload.data.skipped > 0 && `, ${plural(upload.data.skipped, 'ignorée')} (déjà connues ou trop courtes)`}.
      </p>}
    </div>
  )
}
