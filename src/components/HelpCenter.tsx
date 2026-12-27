import {useState} from 'react';
import './DailyMission.css';
import './MoreMenu.css';
import './HelpCenter.css';
type HelpBlock={heading?:string;text?:string;items?:string[];tone?:'warning'|'success';ordered?:boolean};
type HelpTopic={title:string;icon:string;blocks:HelpBlock[];support?:boolean};
const topics:HelpTopic[]=[
 {title:'Как играть',icon:'🎮',blocks:[
  {heading:'Первые шаги',ordered:true,items:['Выбери тип номера, регион и минимальную редкость.','Открой один номер или запусти серию прокруток за игровые монеты.','Изучи результат: редкость, комбинации и стоимость.']},
  {heading:'Управляй коллекцией',items:['Оставляй ценные номера в гараже.','Продавай ненужные номера за игровые монеты.','Обменивайся с другими игроками или выставляй предметы на рынок.']},
  {heading:'Автопарк',text:'Переключись на вкладку «Машины», чтобы открывать контейнеры и собирать автомобили.'}
 ]},
 {title:'Возможности игры',icon:'✨',blocks:[
  {heading:'Прогресс',items:['Ежедневные задания и серия входов — дополнительные награды.','Достижения и уровни — цели для развития.','Сезон и батл-пасс — награды за активность.','Возрождение — постоянные бонусы к продаже номеров и опыту.']},
  {heading:'Коллекции и общение',items:['Рейтинги лучших номеров, красота дня и зал славы.','Рынок, аукционы, друзья и обмены.','Тематические открытия, апгрейдер и персонализация.']}
 ]},
 {title:'Настройки',icon:'⚙️',blocks:[
  {text:'Открой «Ещё → Настройки» и настрой игру под себя.'},
  {heading:'Доступные параметры',items:['Звуковое сопровождение и вибрация.','Анимации прокруток и визуальные эффекты.','Количество открытий по умолчанию.','Подтверждение расходов перед открытием.']}
 ]},
 {title:'Гонки и стайлинг',icon:'🏁',blocks:[
  {text:'В разделе «Гонки» выбери машину для тренировки или онлайн-заезда на 402 м. Соперник подбирается из игроков твоего класса. Выставленные на продажу машины недоступны.'},
  {text:'Один новый вариант стайлинга стоит 50 000 игровых ₽. Повторная установка на эту машину бесплатна. Нитро доступно с третьей передачи один раз за заезд. Пакет из пяти зарядов стоит 9 Stars.'}
 ]},
 {title:'Поддержка',icon:'💬',support:true,blocks:[
  {text:'Возникла ошибка, проблема с покупкой или вопрос по игре? Новости и объявления доступны в официальном канале N0MER0K.'},
  {text:'По вопросам оплаты Telegram Stars отправь команду /paysupport боту @n0mer0k2027_bot. Если оплата уже прошла, не оплачивай товар повторно до проверки.'},
  {heading:'Что указать при обращении',items:['Твой игровой никнейм.','Раздел игры и краткое описание проблемы.','Когда произошла ошибка.','Скриншот, если он поможет разобраться.']},
  {tone:'warning',text:'Не передавай пароли, коды входа, токены и конфиденциальные данные.'}
 ]},
 {title:'Новый сезон',icon:'🏁',blocks:[
  {text:'Сезон длится 12 дней. После его завершения начинается новый игровой цикл.'},
  {heading:'Что сбрасывается',items:['Баланс — до 50 000 ₽, уровень — до 1, опыт — до 0.','Номера, сезонный прогресс, билеты и рейтинг.','Активные предложения рынка, аукционы и обмены.','Неоткрытые контейнеры за монеты и призы.']},
  {heading:'Что сохраняется',tone:'success',items:['Открытые автомобили и контейнеры, оплаченные Stars.','VIP, украшения, звёздный баланс.','Друзья, реферальные начисления и достижения.','Ранги возрождения и зал славы.']},
  {text:'Эпические и легендарные автомобили защищены от торговли первые 48 часов нового сезона.'}
 ]},
 {title:'Правила игры',icon:'🛡️',blocks:[
  {heading:'Играй честно',items:['Не используй ботов, автоматическую накрутку и подмену запросов.','Не дублируй имущество и не используй ошибки игры ради выгоды.','Не обманывай других игроков при обменах и сделках.']},
  {text:'Если обнаружил ошибку, сообщи владельцу проекта. Порядок применения ограничений требует утверждения в пользовательском соглашении.'}
 ]},
 {title:'Стоимость номеров',icon:'💎',blocks:[
  {heading:'Что влияет на цену',items:['Редкость номера и регион.','Повторяющиеся цифры и буквы.','Зеркальные комбинации, последовательности и игровые спецсерии.']},
  {heading:'Апгрейдер',text:'Выбери номер или машину и шанс от 8% до 55%. При успехе получишь более дорогой предмет или игровые монеты.'},
  {tone:'warning',text:'При неудаче выбранный предмет теряется. Апгрейд не увеличивает исходную оценку номера в рейтинге.'}
 ]}
];
function HelpTopics(){
 return <div className="hc-guide"><p className="hc-intro">Всё необходимое для игры — от первых открытий до сезонов и коллекций. Нажми на нужную тему.</p>{topics.map(topic=><details className="hc-topic" key={topic.title}><summary><span className="hc-topic-icon" aria-hidden="true">{topic.icon}</span><b>{topic.title}</b><span className="hc-chevron" aria-hidden="true">⌄</span></summary><div className="hc-topic-body">{topic.blocks.map((block,index)=><div className={'hc-block'+(block.tone?' hc-'+block.tone:'')} key={index}>{block.heading&&<h3>{block.heading}</h3>}{block.text&&<p>{block.text}</p>}{block.items&&(block.ordered?<ol>{block.items.map(item=><li key={item}>{item}</li>)}</ol>:<ul>{block.items.map(item=><li key={item}>{item}</li>)}</ul>)}</div>)}{topic.support&&<a className="hc-channel" href="https://t.me/n0mer0k2027" target="_blank" rel="noreferrer">Открыть канал N0MER0K <span aria-hidden="true">↗</span></a>}</div></details>)}</div>;
}
export function HelpCenter(){
 const [mode,setMode]=useState<'help'|'legal'|'privacy'|'terms'|null>(null);
 return <div className="hc-tools mh-compact-help"><button type="button" className="mh-tile mh-compact-tile mh-tone-cyan" onClick={()=>setMode('help')}><span className="mh-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.5 2.6C12 12.5 12 13 12 14m0 3h.01"/></svg></span><span className="mh-compact-copy"><b>Помощь</b><small>Как играть</small></span></button><button type="button" className="mh-tile mh-compact-tile mh-tone-neutral" onClick={()=>setMode('legal')}><span className="mh-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/></svg></span><span className="mh-compact-copy"><b>Документы</b><small>Политика и правила</small></span></button>{mode&&<div className="dm-backdrop" onClick={()=>setMode(null)}><section className={"dm-window hc-dialog"+(mode==='help'?" hc-help-dialog":"")} role="dialog" aria-modal="true" aria-label="Помощь и документы" onClick={e=>e.stopPropagation()}><button type="button" className="dm-close" onClick={()=>setMode(null)}>×</button><h2>{mode==='help'?'Помощь':mode==='legal'?'Документы':mode==='privacy'?'Политика конфиденциальности':'Пользовательское соглашение'}</h2>{mode==='help'?<HelpTopics/>:mode==='legal'?<><button className="dm-action" onClick={()=>setMode('privacy')}>Политика конфиденциальности</button><button className="dm-action" onClick={()=>setMode('terms')}>Пользовательское соглашение</button></>:mode==='privacy'?<><p className="hc-draft">Проект документа. Владелец сервиса должен утвердить реквизиты оператора, контакт и сроки хранения до использования в качестве окончательной политики.</p><details open><summary>Какие данные обрабатываются</summary><p>Telegram идентификатор и имя пользователя, игровые настройки, прогресс, коллекция, история сделок и подтверждения покупок. Данные нужны для входа, сохранения игры, защиты от повторных начислений и поддержки.</p></details><details><summary>Публичные данные</summary><p>В рейтингах и торговых профилях отображаются игровые имена, номера вне сейфа и игровые показатели. Идентификаторы Telegram не выводятся в рейтинге. Номера из сейфа скрываются.</p></details><details><summary>Платежи и обращение</summary><p>Покупки Stars обрабатываются Telegram; сервер хранит необходимые сведения о заказе и подтверждении. По вопросам доступа, исправления и удаления данных обращайся к владельцу проекта через утверждённый контакт поддержки.</p></details><button className="dm-secondary" onClick={()=>setMode('legal')}>‹ Документы</button></>:<><p className="hc-draft">Проект соглашения — требует утверждения владельцем, включая реквизиты, условия покупок, возвратов и порядок рассмотрения жалоб.</p><details open><summary>Игровые предметы и сезоны</summary><p>Монеты, номера, машины и улучшения используются внутри игры. Сезонные предметы сбрасываются согласно правилам сезона; постоянные покупки сохраняются. Шансы и цены отображаются перед игровыми операциями.</p></details><details><summary>Сделки и апгрейд</summary><p>Проверяй номер, сумму и предмет перед подтверждением. При неудачном апгрейде номер теряется. Перебитые ставки аукциона за игровые монеты не возвращаются, обмен требует согласия двух игроков.</p></details><details><summary>Честная игра</summary><p>Запрещены эксплуатация ошибок, автоматизированная накрутка и обман. Конкретные санкции и порядок обжалования должны быть утверждены владельцем.</p></details><button className="dm-secondary" onClick={()=>setMode('legal')}>‹ Документы</button></>}</section></div>}</div>;
}
