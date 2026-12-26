/** Scroll the tree itself, leaving the keyboard and page in place: to the first card or to the one given. */
export function revealMatch(viewport: HTMLElement | null, card = viewport?.querySelector('.vehicle-card')) {
  if (!card || !viewport) return
  const bounds = viewport.getBoundingClientRect()
  const item = card.getBoundingClientRect()
  viewport.scrollBy({
    left: item.left - bounds.left + (item.width - bounds.width) / 2,
    top: item.top - bounds.top + (item.height - bounds.height) / 2,
  })
}

export function revealMarketDetail() {
  const panel = document.querySelector('.market-detail')
  const board = document.querySelector('.market-board')
  if (panel && board && panel.getBoundingClientRect().top >= board.getBoundingClientRect().bottom - 1)
    panel.scrollIntoView({block:'start'})
}

/** Keep the original headers available to assistive technology. */
export function labelRows(table: HTMLTableElement | null) {
  if (!table?.tHead) return
  const headers = Array.from(table.tHead.rows[0].cells, cell => cell.textContent || '')
  table.classList.add('wt-cards')
  for (const row of table.tBodies[0].rows) {
    for (const cell of row.cells) {
      if (cell.cellIndex && !cell.querySelector('button')) cell.dataset.label = headers[cell.cellIndex]
    }
  }
}

export function compactDisclosure(node: HTMLDetailsElement | null) {
  if (!node) return
  const wide = matchMedia(node.classList.contains('datamine-note') ? '(min-width:1101px)' : '(min-width:901px)')
  const sync = () => {node.open = wide.matches}
  sync()
  wide.addEventListener('change', sync)
  return () => wide.removeEventListener('change', sync)
}

export function columnLabel() {
  const labels: Record<string,string> = {
    'zh-CN':'显示全部列','zh-TW':'顯示全部欄位',ru:'Все столбцы',ja:'全列を表示',ko:'모든 열 표시',
    de:'Alle Spalten',fr:'Toutes les colonnes',pl:'Wszystkie kolumny',es:'Todas las columnas', 'pt-BR':'Todas as colunas'
  }
  return labels[document.documentElement.lang] || 'Show all columns'
}
