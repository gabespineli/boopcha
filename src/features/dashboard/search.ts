// Match terms across different fields, with whole words for opposing statuses.
function normalize(value: string | number) {
  return String(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/(\d),(?=\d)/g, '$1').replace(/\bphp\s*(?=\d)/g, '₱')
    .replace(/₱\s+(?=\d)/g, '₱').replace(/(\d+)\.00\b/g, '$1')
    .replace(/\b(\d+)\s+cans?\b/gi, '$1cans').replace(/[^\p{L}\d₱#.-]+/gu, ' ').trim()
}

export function searchRows(query: string) {
  const terms = normalize(query).split(/\s+/).filter(Boolean)
  return (...fields: (string | number | null | undefined)[]) => {
    if (!terms.length) return true
    const text = fields.filter(v => v != null).map(normalize).join(' ')
    const words = text.split(/\s+/)
    return terms.every(term => {
      if (['paid', 'unpaid', 'fulfilled', 'unfulfilled'].includes(term)) return words.includes(term)
      if (/^\d+cans$/.test(term)) return words.includes(term)
      if (/^₱?\d+(\.\d+)?$/.test(term)) {
        return words.some(word => word === term || (!term.startsWith('₱') &&
          (word.replace(/^[₱#]/, '') === term || word === term + 'cans' || word.startsWith('#' + term))))
      }
      return text.includes(term)
    })
  }
}
