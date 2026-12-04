'use client'
import { useState } from 'react'
import Link from 'next/link'
import { ArrowDownToLine, ArrowLeft, ArrowUpRight, CalendarDays, Check, CheckCircle2, ChevronRight, CreditCard, FileText, FolderOpen, Image as ImageIcon, LayoutDashboard, LockKeyhole, MessageCircle, Send, ShieldCheck, Wallet } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'

type Tab = 'overview' | 'stages' | 'files' | 'messages' | 'payments'
const tabs: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
 { id:'overview',label:'Огляд проєкту',icon:LayoutDashboard },{ id:'stages',label:'Етапи',icon:CheckCircle2 },
 { id:'files',label:'Документи й візуалізації',icon:FolderOpen },{ id:'messages',label:'Коментарі',icon:MessageCircle },{ id:'payments',label:'Платежі',icon:Wallet },
]
const stages = [
 ['Знайомство та технічне завдання','Узгодження побажань і задач','done','12 листопада'],
 ['Обміри та планування','Планувальні рішення й зонування','done','20 листопада'],
 ['Концепція інтер’єру','Стиль, матеріали та палітра','current','У роботі'],
 ['3D-візуалізації','Фотореалістичні зображення простору','upcoming','Наступний етап'],
 ['Робоча документація','Креслення для реалізації','upcoming','Попереду'],
] as const
const files = [
 {name:'Планувальне рішення.pdf',meta:'PDF · 4,2 МБ · 20 листопада',icon:FileText},
 {name:'Концепція матеріалів.pdf',meta:'PDF · 8,1 МБ · 25 листопада',icon:FileText},
 {name:'Візуалізація — вітальня.jpg',meta:'JPG · очікує публікації',icon:ImageIcon},
]
export default function ClientCabinetPage() {
 const [tab,setTab]=useState<Tab>('overview')
 const [draft,setDraft]=useState('')
 const [messages,setMessages]=useState<string[]>([])
 return <main><SiteHeader/><section className="section-shell cabinet-page">
  <div className="cabinet-topline"><Link href="/" className="cabinet-back"><ArrowLeft/> На головну</Link><span className="cabinet-secure"><LockKeyhole/> Особистий простір клієнта</span></div>
  <div className="cabinet-demo-notice"><ShieldCheck/><div><strong>Попередній перегляд кабінету</strong><span>Нижче наведені демонстраційні дані. Персональний доступ відкривається студією після підключення захищеного облікового запису.</span></div><Link href="/login" className="cabinet-login-link"><LockKeyhole/> Увійти до кабінету <ArrowUpRight/></Link></div>
  <header className="cabinet-heading"><div><p className="eyebrow"><span className="eyebrow-dot"/> CLIENT SPACE · 01</p><h1>Ваш проєкт —<br/><em>на одному місці.</em></h1><p>Статус робіт, файли, обговорення та фінансова інформація — у зручному особистому просторі.</p></div>
   <div className="cabinet-project-card"><span className="cabinet-project-label">ПОТОЧНИЙ ПРОЄКТ</span><strong>Квартира · Французький бульвар</strong><small>Одеса · 86 м² · Дизайн інтер’єру</small><div className="cabinet-progress"><span style={{width:'42%'}}/></div><div className="cabinet-progress-meta"><span>Загальний прогрес</span><strong>42%</strong></div></div>
  </header>
  <div className="cabinet-workspace"><aside className="cabinet-sidebar"><div className="cabinet-client"><span className="cabinet-avatar">МК</span><span><strong>Марія К.</strong><small>Демонстраційний профіль</small></span></div><nav aria-label="Розділи кабінету">{tabs.map(({id,label,icon:Icon})=><button key={id} className={tab===id?'is-active':''} onClick={()=>setTab(id)}><Icon/><span>{label}</span>{id==='messages'&&<i>2</i>}</button>)}</nav><div className="cabinet-help"><span>Потрібна допомога?</span><Link href="/#contact">Зв’язатися зі студією <ArrowUpRight/></Link></div></aside>
   <div className="cabinet-content">
    {tab==='overview'&&<><div className="cabinet-section-title"><div><span>01 / DASHBOARD</span><h2>Огляд проєкту</h2></div><span className="cabinet-status"><i/> У роботі</span></div><div className="cabinet-stat-grid"><article><span>ПРОГРЕС ПРОЄКТУ</span><strong>42%</strong><small>Концепція інтер’єру</small></article><article><span>ПОТОЧНИЙ ЕТАП</span><strong className="cabinet-stat-word">03 / 05</strong><small>Концепція інтер’єру</small></article><article><span>НАСТУПНЕ ОНОВЛЕННЯ</span><strong className="cabinet-stat-word">02.12</strong><small>Презентація концепції</small></article></div><div className="cabinet-overview-grid"><section className="cabinet-panel"><div className="cabinet-panel-heading"><h3>Етапи проєкту</h3><button onClick={()=>setTab('stages')}>Усі етапи <ChevronRight/></button></div><div className="cabinet-mini-stages">{stages.slice(0,4).map((s,i)=><div className="cabinet-mini-stage" key={s[0]}><span className={s[2]==='done'?'is-done':s[2]==='current'?'is-current':''}>{s[2]==='done'?<Check/>:i+1}</span><div><strong>{s[0]}</strong><small>{s[3]}</small></div></div>)}</div></section><section className="cabinet-panel"><div className="cabinet-panel-heading"><h3>Останні файли</h3><button onClick={()=>setTab('files')}>Усі файли <ChevronRight/></button></div><div className="cabinet-file-list">{files.slice(0,2).map(f=><div key={f.name}><FileText/><span><strong>{f.name}</strong><small>{f.meta}</small></span><ArrowDownToLine/></div>)}</div></section></div><section className="cabinet-panel cabinet-next-step"><CalendarDays/><div><span>НАСТУПНА ПОДІЯ</span><h3>Презентація концепції</h3><p>Попередньо заплановано на 2 грудня. Студія підтвердить час окремо.</p></div><strong>02<small>ГРУ</small></strong></section></>}
    {tab==='stages'&&<><div className="cabinet-section-title"><div><span>02 / PROCESS</span><h2>Етапи проєкту</h2></div></div><section className="cabinet-panel cabinet-stage-list">{stages.map((s,i)=><article key={s[0]}><span className={'cabinet-stage-marker '+s[2]}>{s[2]==='done'?<Check/>:i+1}</span><div><div className="cabinet-stage-heading"><h3>{s[0]}</h3><small>{s[3]}</small></div><p>{s[1]}</p>{s[2]==='current'&&<span className="cabinet-stage-current">Поточний етап</span>}</div></article>)}</section></>}
    {tab==='files'&&<><div className="cabinet-section-title"><div><span>03 / PROJECT LIBRARY</span><h2>Документи й візуалізації</h2></div></div><section className="cabinet-panel cabinet-documents"><p className="cabinet-muted">Файли, якими студія поділилася з вами.</p>{files.map(f=>{const Icon=f.icon;return <article key={f.name}><span className="cabinet-file-icon"><Icon/></span><div><strong>{f.name}</strong><small>{f.meta}</small></div><button disabled aria-label="Завантаження буде доступне після підключення"><ArrowDownToLine/></button></article>})}</section></>}
    {tab==='messages'&&<><div className="cabinet-section-title"><div><span>04 / DISCUSSION</span><h2>Коментарі</h2></div></div><section className="cabinet-panel cabinet-chat"><div className="cabinet-chat-message"><span className="cabinet-chat-avatar">HW</span><div><div><strong>Команда студії</strong><small>25 листопада · 14:20</small></div><p>Підготували перші варіанти палітри матеріалів. Будемо раді почути ваші враження на презентації.</p></div></div><div className="cabinet-chat-message is-client"><span className="cabinet-chat-avatar">МК</span><div><div><strong>Марія К.</strong><small>25 листопада · 15:04</small></div><p>Дякую! Хочу трохи більше натурального дерева у вітальні.</p></div></div>{messages.map((m,i)=><div className="cabinet-chat-message is-client" key={i}><span className="cabinet-chat-avatar">МК</span><div><div><strong>Марія К.</strong><small>Локальний перегляд</small></div><p>{m}</p></div></div>)}<div className="cabinet-chat-compose"><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Напишіть коментар…"/><button onClick={()=>{if(draft.trim()){setMessages(v=>[...v,draft.trim()]);setDraft('')}}} disabled={!draft.trim()}><Send/> Надіслати</button></div><p className="cabinet-demo-caption">Повідомлення тут не надсилаються студії — це демонстрація інтерфейсу.</p></section></>}
    {tab==='payments'&&<><div className="cabinet-section-title"><div><span>05 / FINANCE</span><h2>Платежі</h2></div></div><div className="cabinet-finance-summary"><article><span>ЗАГАЛЬНА ВАРТІСТЬ</span><strong>₴ 180 000</strong></article><article><span>СПЛАЧЕНО</span><strong>₴ 72 000</strong></article><article><span>ЗАЛИШОК</span><strong>₴ 108 000</strong></article></div><section className="cabinet-panel cabinet-payment-list"><div className="cabinet-panel-heading"><h3>Історія платежів</h3><span className="cabinet-paid-label"><CheckCircle2/> 40% сплачено</span></div><article><span className="cabinet-payment-icon"><CreditCard/></span><div><strong>Аванс · Договір № HW-024</strong><small>15 листопада 2026</small></div><strong>₴ 72 000</strong><span className="cabinet-payment-done">Сплачено</span></article><p className="cabinet-demo-caption">Платіжні дані демонстраційні. Онлайн-оплата та квитанції підключаються окремо.</p></section></>}
   </div>
  </div>
 </section><SiteFooter/></main>
}
