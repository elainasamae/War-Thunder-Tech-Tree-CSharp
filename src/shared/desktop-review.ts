const labels: Record<string, [string,string,string]> = {
  'zh-CN': ['全屏查看', '退出全屏', '未找到该昵称的对局记录。请核对完整昵称，或确认最近两周是否参加过对局。'],
  'zh-TW': ['全螢幕檢視', '退出全螢幕', '未找到此暱稱的對局記錄。請核對完整暱稱，或確認最近兩週是否參加過對局。'],
  en: ['Expand tree', 'Exit expanded view', 'No battles found for this nickname. Check the exact spelling and whether the player has played in the past two weeks.'],
  de: ['Vergrößern', 'Zurück', 'Keine Gefechte für diesen Namen gefunden. Bitte Schreibweise und Aktivität der letzten zwei Wochen prüfen.'],
  fr: ['Agrandir', 'Réduire', 'Aucune bataille trouvée pour ce pseudo. Vérifiez son orthographe et l’activité des deux dernières semaines.'],
  ru: ['Развернуть', 'Свернуть', 'Бои по этому нику не найдены. Проверьте написание и наличие боёв за последние две недели.'],
  es: ['Ampliar', 'Reducir', 'No se encontraron batallas para este apodo. Comprueba el nombre y la actividad de las últimas dos semanas.'],
  'pt-BR': ['Expandir', 'Recolher', 'Nenhuma batalha encontrada para este apelido. Verifique a grafia e a atividade nas últimas duas semanas.'],
  pl: ['Powiększ', 'Zmniejsz', 'Nie znaleziono bitew dla tego pseudonimu. Sprawdź pisownię i aktywność z ostatnich dwóch tygodni.'],
  ja: ['全画面表示', '元に戻す', 'この名前の戦闘記録が見つかりません。名前と過去2週間のプレイ状況をご確認ください。'],
  ko: ['전체 화면', '돌아가기', '해당 닉네임의 전투 기록을 찾을 수 없습니다. 닉네임과 최근 2주간의 전투 여부를 확인하세요.'],
}
export function reviewLabel(index: 0 | 1 | 2) {
  return (labels[document.documentElement.lang] || labels.en)[index]
}

export function marketKey(value?: string) {
  return (value || '').replace(/\s+/gu, '').toLowerCase()
}

// Keep the display alias intact. Strip only a separated squadron suffix.
export function officialNickname(alias: string) {
  const name = alias.trim()
  return name.replace(/\s+(?:\([\p{L}\p{N}_.-]+\)|（[\p{L}\p{N}_.-]+）)$/u, '') || name
}

export function pageIndex(value: string | null) {
  const page = Number(value)
  return Number.isSafeInteger(page) && page >= 1 ? page - 1 : 0
}

export function gotoCataloguePage(index: number) {
  const url = new URL(location.href)
  url.searchParams.set('page', String(index + 1))
  history.pushState(null, '', url)
  requestAnimationFrame(() => {
    const heading = document.querySelector<HTMLElement>('.datamine-list-heading')
    if (!heading) return
    heading.tabIndex = -1
    heading.focus({preventScroll: true})
    heading.scrollIntoView({block: 'start', behavior: 'instant'})
  })
}

export function watchExpandedTree(close: () => void) {
  const desktop = matchMedia('(min-width: 1101px)')
  const escape = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('[role=dialog],dialog[open]')) close()
  }
  desktop.addEventListener('change', close)
  window.addEventListener('keydown', escape)
  return () => {
    desktop.removeEventListener('change', close)
    window.removeEventListener('keydown', escape)
  }
}
