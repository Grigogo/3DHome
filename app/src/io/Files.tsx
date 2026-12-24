import { useRef, useState } from 'react'
import { FolderOpen, Download, X } from 'lucide-react'
import { modes } from '../house/views'
import { limit, parseProject, serialize, type Variant } from './project'

export function Files({ current, apply, onOpen }: {
  current: Omit<Variant, 'name'>
  apply: (variant: Variant) => void
  onOpen: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const [name, rename] = useState('Мой дом')
  const [pending, preview] = useState<Variant>()
  const [message, report] = useState('')
  const [busy, reading] = useState(false)

  function save() {
    try {
      const json = serialize({ ...current, name: name.trim() })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
      link.download = name.trim().replace(/[\\/:*?"<>|]/g, '_') + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 10000)
      report('Файл передан браузеру для скачивания.')
    } catch (e) { report((e as Error).message) }
  }

  async function read(file: File) {
    preview(undefined)
    report('')
    if (file.size > limit) return report('Файл больше 128 КБ.')
    reading(true)
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      preview(parseProject(text))
    } catch (e) {
      report(e instanceof TypeError || e instanceof DOMException ?
        'Не удалось прочитать файл в UTF-8.' : (e as Error).message)
    } finally { reading(false) }
  }

  return <>
    <button aria-label="Проект" title="Сохранить или открыть проект" onClick={() => {
      onOpen()
      preview(undefined)
      report('')
      dialog.current?.showModal()
    }}><FolderOpen /><span>Проект</span></button>
    <dialog ref={dialog} className="project-file" aria-labelledby="file-heading">
      <button aria-label="Закрыть проектное окно" onClick={() => dialog.current?.close()}><X /></button>
      <h2 id="file-heading">Проект</h2>
      <label>Название варианта
        <input value={name} maxLength={80} onChange={e => rename(e.target.value)} />
      </label>
      <button className="export" onClick={save}><Download />Скачать текущий JSON</button>
      <p>Файл хранит покрытия, мебель, слои плана и модели, выбор комнаты, двери и освещение.</p>
      <input hidden type="file" accept=".json,application/json" ref={picker} onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) void read(file)
      }} />
      <button disabled={busy} onClick={() => picker.current?.click()}>
        <FolderOpen />{busy ? 'Читаем файл…' : 'Открыть JSON'}
      </button>
      <div role="status">{message}</div>
      {pending && <section>
        <strong>{pending.name}</strong>
        <p>{modes[pending.mode]} · {pending.evening ? 'Вечер' : 'День'}<br />
          Предметов мебели — {pending.furniture.length}. Открыто дверей — {pending.openDoors.length}. Комнат со светом — {pending.lit.length}.</p>
        <p>Текущие настройки заменятся. При необходимости скачайте их выше.</p>
        <button className="export" onClick={() => {
          apply(pending)
          rename(pending.name)
          dialog.current?.close()
        }}>Заменить текущий вариант</button>
        <button onClick={() => preview(undefined)}>Отмена</button>
      </section>}
    </dialog>
  </>
}
