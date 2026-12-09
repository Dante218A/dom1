'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowDownToLine, ChevronLeft, ChevronRight, Columns2, FileText, Image as ImageIcon, Link2, LoaderCircle,
  MessageCircle, Play, Send, Trash2, Upload, Video, X,
} from 'lucide-react'
import type { Project, ProjectFile, ProjectStage } from '@/lib/client-projects'
import { formatDateTime, formatDay, formatSize, initials } from '@/lib/project-format'
import { DOCUMENT_ACCEPT, MAX_FILE_BYTES, parseVideoLink, PHOTO_PHASES, photoPhaseLabel, type PhotoPhase } from '@/lib/project-files'

type Tab = 'photos' | 'documents' | 'videos' | 'comments'
interface Upload { key: string; name: string; error?: string }

/* ---------------- helpers ---------------- */

async function api(url: string, method: 'POST' | 'DELETE', body?: unknown) {
  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = await response.json().catch(() => ({})) as Record<string, unknown>
    return response.ok ? { error: null, data } : { error: String(data.error ?? 'Не вдалося зберегти.'), data }
  } catch {
    return { error: 'Немає зʼєднання. Спробуйте ще раз.', data: {} }
  }
}

// Photos are resized in the browser (long side 2400 px, JPEG) so uploads stay
// fast on mobile data and the storage lasts longer.
async function preparePhoto(file: File): Promise<{ blob: Blob; type: string; name: string }> {
  const resizable = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
  if (!resizable) return { blob: file, type: file.type, name: file.name }
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) { bitmap.close(); return { blob: file, type: file.type, name: file.name } }
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const context = canvas.getContext('2d')!
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86))
    if (!blob) return { blob: file, type: file.type, name: file.name }
    return { blob, type: 'image/jpeg', name: file.name.replace(/\.[^.]+$/, '') + '.jpg' }
  } catch {
    return { blob: file, type: file.type, name: file.name }
  }
}

async function uploadOne(projectId: string, stageId: string, file: File, category: 'photo' | 'document', phase: PhotoPhase) {
  const prepared = category === 'photo' ? await preparePhoto(file) : { blob: file as Blob, type: file.type || 'application/octet-stream', name: file.name }
  if (prepared.blob.size > MAX_FILE_BYTES) return 'Файл завеликий: до 25 МБ.'

  const signed = await api(`/api/projects/${projectId}/uploads`, 'POST', {
    stageId, category, fileName: prepared.name, type: prepared.type, size: prepared.blob.size,
  })
  if (signed.error) return signed.error

  const form = new FormData()
  form.append('cacheControl', '3600')
  form.append('', prepared.blob, prepared.name)
  try {
    const put = await fetch(String(signed.data.uploadUrl), { method: 'PUT', body: form, headers: { 'x-upsert': 'false' } })
    if (!put.ok) return 'Не вдалося завантажити файл. Спробуйте ще раз.'
  } catch {
    return 'Немає зʼєднання. Спробуйте ще раз.'
  }

  const saved = await api(`/api/projects/${projectId}/files`, 'POST', {
    stageId, category, phase, path: signed.data.path, fileName: prepared.name, type: prepared.type, size: prepared.blob.size,
  })
  return saved.error
}

/* ---------------- main block ---------------- */

export function StageMaterials({ project, stage, currentUserId, isStaff, defaultTab = null }: {
  project: Project
  stage: ProjectStage
  currentUserId: string
  isStaff: boolean
  defaultTab?: Tab | null
}) {
  const [tab, setTab] = useState<Tab | null>(defaultTab)
  const files = useMemo(() => project.project_files.filter((file) => file.stage_id === stage.id), [project.project_files, stage.id])
  const photos = files.filter((file) => file.category === 'photo')
  const documents = files.filter((file) => file.category === 'document')
  const videos = files.filter((file) => file.category === 'video')
  const comments = project.project_comments.filter((comment) => comment.stage_id === stage.id)

  const clientIds = useMemo(() => new Set(project.project_members.filter((m) => m.member_role === 'client').map((m) => m.user_id)), [project.project_members])
  const who = useCallback((file: ProjectFile) => {
    if (file.uploaded_by === currentUserId) return 'Ви'
    if (file.uploaded_by && clientIds.has(file.uploaded_by)) return file.uploader?.full_name || 'Клієнт'
    return 'Студія'
  }, [clientIds, currentUserId])
  const canDelete = (file: ProjectFile) => isStaff || file.uploaded_by === currentUserId

  const tabs: { id: Tab; label: string; count: number; icon: typeof ImageIcon }[] = [
    { id: 'photos', label: 'Фото', count: photos.length, icon: ImageIcon },
    { id: 'documents', label: 'Документи', count: documents.length, icon: FileText },
    { id: 'videos', label: 'Відео', count: videos.length, icon: Video },
    { id: 'comments', label: 'Коментарі', count: comments.length, icon: MessageCircle },
  ]

  return (
    <div className={`sm${tab ? ' is-open' : ''}`}>
      <div className="sm-tabs" role="tablist" aria-label={`Матеріали етапу ${stage.title}`}>
        {tabs.map(({ id, label, count, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'is-active' : ''}
            onClick={() => setTab((current) => current === id ? null : id)}
          >
            <Icon /><span>{label}</span>{count > 0 && <i>{count}</i>}
          </button>
        ))}
      </div>

      {tab === 'photos' && <PhotosPanel project={project} stage={stage} photos={photos} who={who} canDelete={canDelete} />}
      {tab === 'documents' && <DocumentsPanel project={project} stage={stage} documents={documents} who={who} canDelete={canDelete} />}
      {tab === 'videos' && <VideosPanel project={project} stage={stage} videos={videos} who={who} canDelete={canDelete} />}
      {tab === 'comments' && <CommentsPanel project={project} stage={stage} currentUserId={currentUserId} isStaff={isStaff} />}
    </div>
  )
}

interface PanelProps {
  project: Project
  stage: ProjectStage
  who: (file: ProjectFile) => string
  canDelete: (file: ProjectFile) => boolean
}

function useUploader(project: Project, stage: ProjectStage, category: 'photo' | 'document') {
  const router = useRouter()
  const [uploads, setUploads] = useState<Upload[]>([])
  const busy = uploads.some((upload) => !upload.error)

  async function start(list: FileList | null, phase: PhotoPhase = 'progress') {
    if (!list || list.length === 0) return
    const files = Array.from(list).slice(0, 20)
    const queued = files.map((file, index) => ({ key: `${Date.now()}-${index}`, name: file.name }))
    setUploads((current) => [...current.filter((u) => !u.error), ...queued])
    for (const [index, file] of files.entries()) {
      const error = await uploadOne(project.id, stage.id, file, category, phase)
      setUploads((current) => error
        ? current.map((u) => u.key === queued[index].key ? { ...u, error } : u)
        : current.filter((u) => u.key !== queued[index].key))
    }
    router.refresh()
  }

  const list = uploads.length > 0 && (
    <ul className="sm-uploads">
      {uploads.map((upload) => (
        <li key={upload.key} className={upload.error ? 'is-error' : ''}>
          {upload.error ? <X /> : <LoaderCircle className="sm-spin" />}
          <span>{upload.name}</span>
          {upload.error && <small>{upload.error}</small>}
          {upload.error && <button type="button" onClick={() => setUploads((c) => c.filter((u) => u.key !== upload.key))} aria-label="Сховати"><X /></button>}
        </li>
      ))}
    </ul>
  )
  return { start, busy, list }
}

/* ---------------- photos ---------------- */

function PhotosPanel({ project, stage, photos, who, canDelete }: PanelProps & { photos: ProjectFile[] }) {
  const [filter, setFilter] = useState<PhotoPhase | 'all'>('all')
  const [phase, setPhase] = useState<PhotoPhase>(stage.status === 'upcoming' ? 'before' : stage.status === 'completed' ? 'after' : 'progress')
  const [viewer, setViewer] = useState<number | null>(null)
  const [comparing, setComparing] = useState(false)
  const { start, busy, list } = useUploader(project, stage, 'photo')
  const input = useRef<HTMLInputElement>(null)

  const shown = filter === 'all' ? photos : photos.filter((photo) => photo.photo_phase === filter)
  const before = photos.filter((photo) => photo.photo_phase === 'before' && photo.url)
  const after = photos.filter((photo) => photo.photo_phase === 'after' && photo.url)

  return (
    <div className="sm-panel">
      <div className="sm-toolbar">
        <div className="sm-chips" role="group" aria-label="Показати фото">
          <button type="button" className={filter === 'all' ? 'is-active' : ''} onClick={() => setFilter('all')}>Усі <i>{photos.length}</i></button>
          {PHOTO_PHASES.map((item) => {
            const count = photos.filter((photo) => photo.photo_phase === item).length
            return <button key={item} type="button" className={filter === item ? 'is-active' : ''} onClick={() => setFilter(item)}>{photoPhaseLabel[item]} <i>{count}</i></button>
          })}
        </div>
        <div className="sm-upload">
          <select value={phase} onChange={(event) => setPhase(event.target.value as PhotoPhase)} aria-label="Категорія нових фото">
            {PHOTO_PHASES.map((item) => <option key={item} value={item}>{photoPhaseLabel[item]}</option>)}
          </select>
          <button type="button" className="sm-btn sm-btn-solid" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? <LoaderCircle className="sm-spin" /> : <Upload />} Додати фото
          </button>
          <input ref={input} type="file" accept="image/*" multiple hidden onChange={(event: ChangeEvent<HTMLInputElement>) => { start(event.target.files, phase); event.target.value = '' }} />
        </div>
      </div>
      {list}

      {before.length > 0 && after.length > 0 && (
        <button type="button" className={`sm-compare-toggle${comparing ? ' is-active' : ''}`} onClick={() => setComparing((value) => !value)}>
          <Columns2 /> {comparing ? 'Сховати порівняння' : 'Порівняти «до» і «після»'}
        </button>
      )}
      {comparing && before.length > 0 && after.length > 0 && <CompareSlider before={before} after={after} />}

      {shown.length === 0 ? (
        <p className="sm-empty">
          {photos.length === 0 ? 'Фото ще немає. Додайте перші знімки — їх побачать усі учасники проєкту.' : 'У цій категорії фото немає.'}
        </p>
      ) : (
        <div className="sm-grid">
          {shown.map((photo, index) => (
            <button key={photo.id} type="button" className="sm-thumb" onClick={() => setViewer(index)} aria-label={`Відкрити фото ${photo.file_name}`}>
              {photo.url ? <img src={photo.url} alt={photo.caption || photo.file_name} loading="lazy" /> : <span className="sm-thumb-missing"><ImageIcon /></span>}
              {photo.photo_phase && <span className={`sm-phase is-${photo.photo_phase}`}>{photoPhaseLabel[photo.photo_phase]}</span>}
            </button>
          ))}
        </div>
      )}

      {viewer !== null && shown[viewer] && (
        <Lightbox photos={shown} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} who={who} canDelete={canDelete} />
      )}
    </div>
  )
}

function CompareSlider({ before, after }: { before: ProjectFile[]; after: ProjectFile[] }) {
  const [split, setSplit] = useState(50)
  const [beforeId, setBeforeId] = useState(before[0].id)
  const [afterId, setAfterId] = useState(after[after.length - 1].id)
  const left = before.find((photo) => photo.id === beforeId) ?? before[0]
  const right = after.find((photo) => photo.id === afterId) ?? after[0]
  return (
    <div className="sm-compare">
      <div className="sm-compare-stage" style={{ ['--split' as string]: `${split}%` }}>
        <img src={right.url} alt={`Після: ${right.caption || right.file_name}`} />
        <img className="sm-compare-before" src={left.url} alt={`До: ${left.caption || left.file_name}`} />
        <span className="sm-compare-line" aria-hidden="true"><i><ChevronLeft /><ChevronRight /></i></span>
        <span className="sm-compare-tag is-before">До</span>
        <span className="sm-compare-tag is-after">Після</span>
        <input type="range" min={0} max={100} value={split} onChange={(event) => setSplit(Number(event.target.value))} aria-label="Перетягніть, щоб порівняти до і після" />
      </div>
      {(before.length > 1 || after.length > 1) && (
        <div className="sm-compare-pick">
          {before.length > 1 && (
            <label>До
              <select value={beforeId} onChange={(event) => setBeforeId(event.target.value)}>
                {before.map((photo, index) => <option key={photo.id} value={photo.id}>{photo.caption || `Фото ${index + 1}`} · {formatDay(photo.created_at)}</option>)}
              </select>
            </label>
          )}
          {after.length > 1 && (
            <label>Після
              <select value={afterId} onChange={(event) => setAfterId(event.target.value)}>
                {after.map((photo, index) => <option key={photo.id} value={photo.id}>{photo.caption || `Фото ${index + 1}`} · {formatDay(photo.created_at)}</option>)}
              </select>
            </label>
          )}
        </div>
      )}
    </div>
  )
}

function Lightbox({ photos, index, onIndex, onClose, who, canDelete }: {
  photos: ProjectFile[]
  index: number
  onIndex: (index: number) => void
  onClose: () => void
  who: (file: ProjectFile) => string
  canDelete: (file: ProjectFile) => boolean
}) {
  const router = useRouter()
  const photo = photos[index]
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowRight' && index < photos.length - 1) onIndex(index + 1)
      if (event.key === 'ArrowLeft' && index > 0) onIndex(index - 1)
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow }
  }, [index, photos.length, onIndex, onClose])

  async function remove() {
    if (!window.confirm('Видалити це фото?')) return
    setBusy(true)
    const result = await api(`/api/files/${photo.id}`, 'DELETE')
    setBusy(false)
    if (result.error) { window.alert(result.error); return }
    onClose()
    router.refresh()
  }

  return (
    <div className="sm-lightbox" role="dialog" aria-modal="true" aria-label="Перегляд фото" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <button type="button" className="sm-lightbox-close" onClick={onClose} aria-label="Закрити"><X /></button>
      {index > 0 && <button type="button" className="sm-lightbox-nav is-prev" onClick={() => onIndex(index - 1)} aria-label="Попереднє фото"><ChevronLeft /></button>}
      <figure>
        {photo.url ? <img src={photo.url} alt={photo.caption || photo.file_name} /> : <span className="sm-thumb-missing"><ImageIcon /></span>}
        <figcaption>
          <span>
            {photo.photo_phase && <b className={`sm-phase is-${photo.photo_phase}`}>{photoPhaseLabel[photo.photo_phase]}</b>}
            {photo.caption && <strong>{photo.caption}</strong>}
            <small>{who(photo)} · {formatDateTime(photo.created_at)} · {index + 1} з {photos.length}</small>
          </span>
          <span className="sm-lightbox-tools">
            {photo.download_url && <a href={photo.download_url} className="sm-btn"><ArrowDownToLine /> Завантажити</a>}
            {canDelete(photo) && <button type="button" className="sm-btn sm-btn-danger" onClick={remove} disabled={busy}><Trash2 /> Видалити</button>}
          </span>
        </figcaption>
      </figure>
      {index < photos.length - 1 && <button type="button" className="sm-lightbox-nav is-next" onClick={() => onIndex(index + 1)} aria-label="Наступне фото"><ChevronRight /></button>}
    </div>
  )
}

/* ---------------- documents ---------------- */

const docLabel = (file: ProjectFile) => {
  const ext = file.file_name.split('.').pop()?.toUpperCase() ?? ''
  return ext.length <= 4 ? ext : 'FILE'
}

function DocumentsPanel({ project, stage, documents, who, canDelete }: PanelProps & { documents: ProjectFile[] }) {
  const router = useRouter()
  const { start, busy, list } = useUploader(project, stage, 'document')
  const input = useRef<HTMLInputElement>(null)
  const [removing, setRemoving] = useState<string | null>(null)

  async function remove(file: ProjectFile) {
    if (!window.confirm(`Видалити «${file.file_name}»?`)) return
    setRemoving(file.id)
    const result = await api(`/api/files/${file.id}`, 'DELETE')
    setRemoving(null)
    if (result.error) window.alert(result.error)
    router.refresh()
  }

  return (
    <div className="sm-panel">
      <div className="sm-toolbar">
        <p className="sm-hint">Кошториси, договори, креслення, акти — PDF, Word, Excel, DWG, до 25 МБ.</p>
        <div className="sm-upload">
          <button type="button" className="sm-btn sm-btn-solid" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? <LoaderCircle className="sm-spin" /> : <Upload />} Додати документ
          </button>
          <input ref={input} type="file" accept={DOCUMENT_ACCEPT} multiple hidden onChange={(event) => { start(event.target.files); event.target.value = '' }} />
        </div>
      </div>
      {list}
      {documents.length === 0 ? <p className="sm-empty">Документів ще немає.</p> : (
        <ul className="sm-docs">
          {documents.map((file) => (
            <li key={file.id} className={removing === file.id ? 'is-busy' : ''}>
              <span className={`sm-doc-icon is-${docLabel(file).toLowerCase()}`}>{docLabel(file)}</span>
              <span className="sm-doc-info">
                <strong>{file.file_name}</strong>
                <small>{[formatSize(file.file_size), who(file), formatDay(file.created_at)].filter(Boolean).join(' · ')}</small>
              </span>
              {file.url && <a className="sm-icon-btn" href={file.url} target="_blank" rel="noopener noreferrer" aria-label={`Відкрити ${file.file_name}`} title="Відкрити"><FileText /></a>}
              {file.download_url && <a className="sm-icon-btn" href={file.download_url} aria-label={`Завантажити ${file.file_name}`} title="Завантажити"><ArrowDownToLine /></a>}
              {canDelete(file) && <button type="button" className="sm-icon-btn is-danger" onClick={() => remove(file)} aria-label={`Видалити ${file.file_name}`} title="Видалити"><Trash2 /></button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ---------------- videos ---------------- */

function VideosPanel({ project, stage, videos, who, canDelete }: PanelProps & { videos: ProjectFile[] }) {
  const router = useRouter()
  const [url, setUrl] = useState('')
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!parseVideoLink(url)) { setError('Вставте посилання, що починається з https://'); return }
    setBusy(true)
    const result = await api(`/api/projects/${project.id}/files`, 'POST', { stageId: stage.id, category: 'video', url, caption })
    setBusy(false)
    if (result.error) { setError(result.error); return }
    setUrl(''); setCaption(''); setError('')
    router.refresh()
  }

  async function remove(file: ProjectFile) {
    if (!window.confirm('Видалити це відео?')) return
    const result = await api(`/api/files/${file.id}`, 'DELETE')
    if (result.error) window.alert(result.error)
    router.refresh()
  }

  return (
    <div className="sm-panel">
      <form className="sm-video-form" onSubmit={add}>
        <span className="sm-video-icon"><Link2 /></span>
        <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="Посилання на відео: YouTube, Google Диск, Telegram" aria-label="Посилання на відео" maxLength={500} inputMode="url" />
        <input value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Підпис (необов’язково)" aria-label="Підпис до відео" maxLength={300} />
        <button type="submit" className="sm-btn sm-btn-solid" disabled={busy || !url.trim()}>{busy ? <LoaderCircle className="sm-spin" /> : <Play />} Додати</button>
      </form>
      {error && <p className="sm-error" role="alert">{error}</p>}
      <p className="sm-hint">Відео не займають місце на сайті: завантажте його на YouTube (доступ за посиланням), Google Диск або в Telegram і вставте посилання.</p>
      {videos.length === 0 ? <p className="sm-empty">Відео ще немає.</p> : (
        <div className="sm-videos">
          {videos.map((file) => {
            const link = file.external_url ? parseVideoLink(file.external_url) : null
            return (
              <article key={file.id} className="sm-video">
                {link && 'embed' in link ? (
                  <div className="sm-video-frame">
                    <iframe src={link.embed} title={file.caption || 'Відео етапу'} loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
                  </div>
                ) : (
                  <a className="sm-video-link" href={file.external_url ?? '#'} target="_blank" rel="noopener noreferrer">
                    <Play /> <span>{link?.kind === 'telegram' ? 'Дивитися в Telegram' : 'Відкрити відео'}</span>
                  </a>
                )}
                <div className="sm-video-meta">
                  <span><strong>{file.caption || 'Відео'}</strong><small>{who(file)} · {formatDay(file.created_at)}</small></span>
                  {canDelete(file) && <button type="button" className="sm-icon-btn is-danger" onClick={() => remove(file)} aria-label="Видалити відео"><Trash2 /></button>}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ---------------- comments ---------------- */

function CommentsPanel({ project, stage, currentUserId, isStaff }: { project: Project; stage: ProjectStage; currentUserId: string; isStaff: boolean }) {
  const router = useRouter()
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const comments = project.project_comments.filter((comment) => comment.stage_id === stage.id)
  const end = useRef<HTMLDivElement>(null)

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    if (!body) return
    setBusy(true)
    const result = await api('/api/comments', 'POST', { projectId: project.id, stageId: stage.id, body })
    setBusy(false)
    if (result.error) { setError(result.error); return }
    setDraft(''); setError('')
    router.refresh()
  }

  async function remove(id: string) {
    if (!window.confirm('Видалити коментар?')) return
    const result = await api(`/api/comments/${id}`, 'DELETE')
    if (result.error) window.alert(result.error)
    router.refresh()
  }

  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [comments.length])

  return (
    <div className="sm-panel">
      <div className="sm-thread">
        {comments.length === 0 && <p className="sm-empty">Питання, побажання, погодження — пишіть тут. Коментар побачать усі учасники проєкту.</p>}
        {comments.map((comment) => {
          const mine = comment.author_id === currentUserId
          const fromStudio = !mine && (comment.client_profiles == null || comment.client_profiles.role !== 'client')
          const name = mine ? 'Ви' : fromStudio ? 'Студія' : comment.client_profiles?.full_name || 'Клієнт'
          return (
            <div key={comment.id} className={`sm-message${mine ? ' is-mine' : ''}${fromStudio ? ' is-studio' : ''}`}>
              <span className="sm-avatar">{fromStudio ? 'HW' : initials(comment.client_profiles?.full_name || name)}</span>
              <div>
                <div className="sm-message-head">
                  <strong>{name}</strong><small>{formatDateTime(comment.created_at)}</small>
                  {(mine || isStaff) && <button type="button" onClick={() => remove(comment.id)} aria-label="Видалити коментар"><Trash2 /></button>}
                </div>
                <p>{comment.body}</p>
              </div>
            </div>
          )
        })}
        <div ref={end} />
      </div>
      <form className="sm-compose" onSubmit={send}>
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) event.currentTarget.form?.requestSubmit() }}
          rows={2}
          maxLength={5000}
          placeholder="Напишіть коментар або питання до цього етапу…"
          aria-label="Коментар до етапу"
        />
        <button type="submit" className="sm-btn sm-btn-solid" disabled={busy || !draft.trim()}>{busy ? <LoaderCircle className="sm-spin" /> : <Send />} Надіслати</button>
      </form>
      {error && <p className="sm-error" role="alert">{error}</p>}
    </div>
  )
}
