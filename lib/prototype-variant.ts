// Variação visual dos protótipos. A escolha é determinística por lead (mesmo lead = mesmo
// visual ao regenerar), mas leads diferentes do mesmo nicho recebem paleta, fontes e layout diferentes.

export type PrototypeVariant = {
  palette: { name: string; primary: string; accent: string; background: string; text: string }
  fonts: { heading: string; body: string }
  hero: string
  cards: string
  navigation: string
}

const PALETTES: PrototypeVariant['palette'][] = [
  { name: 'Oceano', primary: '#0E7490', accent: '#F59E0B', background: '#F8FAFC', text: '#0F172A' },
  { name: 'Terracota', primary: '#B45309', accent: '#FDE68A', background: '#FFFBF5', text: '#292524' },
  { name: 'Floresta', primary: '#166534', accent: '#A3E635', background: '#F7FEF7', text: '#14532D' },
  { name: 'Grafite e neon', primary: '#111827', accent: '#22D3EE', background: '#0B1120', text: '#E5E7EB' },
  { name: 'Vinho', primary: '#7F1D1D', accent: '#FCA5A5', background: '#FFF7F7', text: '#1F1315' },
  { name: 'Lavanda', primary: '#6D28D9', accent: '#F0ABFC', background: '#FAF5FF', text: '#2E1065' },
  { name: 'Coral', primary: '#E11D48', accent: '#FDBA74', background: '#FFFFFF', text: '#1C1917' },
  { name: 'Azul royal', primary: '#1D4ED8', accent: '#FACC15', background: '#F1F5FF', text: '#0F172A' },
  { name: 'Sálvia', primary: '#4D7C0F', accent: '#FEF3C7', background: '#FAFAF5', text: '#1C2417' },
  { name: 'Ouro escuro', primary: '#1C1917', accent: '#D4AF37', background: '#0C0A09', text: '#FAFAF9' },
]

const FONT_PAIRS: PrototypeVariant['fonts'][] = [
  { heading: 'Poppins', body: 'Inter' },
  { heading: 'Playfair Display', body: 'Lato' },
  { heading: 'Montserrat', body: 'Open Sans' },
  { heading: 'Space Grotesk', body: 'DM Sans' },
  { heading: 'Merriweather', body: 'Source Sans 3' },
  { heading: 'Bebas Neue', body: 'Roboto' },
]

const HEROES = [
  'hero dividido: texto e CTA à esquerda, bloco de destaque com cor primária à direita',
  'hero centralizado com faixa de cor sólida, título grande e dois botões de ação',
  'hero em tela cheia com gradiente da cor primária para a cor de destaque e CTA flutuante',
  'hero com cartão de destaque sobreposto a um bloco de cor, e prova social (nota e avaliações) abaixo',
]

const CARDS = [
  'cards com bordas arredondadas grandes e sombra suave',
  'cards retos com borda fina na cor de destaque e fundo claro',
  'serviços em lista numerada grande, sem cards, separados por linhas finas',
  'cards com numeração grande em destaque e fundo levemente colorido',
]

const NAVS = [
  'menu fixo no topo com fundo sólido e botão de contato à direita',
  'menu transparente que fica sólido ao rolar, com logo à esquerda',
  'menu superior fino com telefone/WhatsApp em destaque',
]

function hash(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  // Avalanche (estilo murmur3): espalha os bits para que o módulo escolha bem as opções.
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

export function pickPrototypeVariant(seed: { id: number; name: string }): PrototypeVariant {
  const h = hash(`${seed.id}:${seed.name}`)
  // Cada dimensão usa um pedaço diferente do hash para não repetir combinações à toa.
  return {
    palette: PALETTES[h % PALETTES.length],
    fonts: FONT_PAIRS[Math.floor(h / 7) % FONT_PAIRS.length],
    hero: HEROES[Math.floor(h / 53) % HEROES.length],
    cards: CARDS[Math.floor(h / 211) % CARDS.length],
    navigation: NAVS[Math.floor(h / 997) % NAVS.length],
  }
}

export function describeVariant(v: PrototypeVariant): string {
  return [
    `Paleta "${v.palette.name}": primária ${v.palette.primary}, destaque ${v.palette.accent}, fundo ${v.palette.background}, texto ${v.palette.text}.`,
    `Fontes do Google Fonts: títulos ${v.fonts.heading}, texto ${v.fonts.body}.`,
    `Hero: ${v.hero}.`,
    `Seção de serviços: ${v.cards}.`,
    `Navegação: ${v.navigation}.`,
  ].join(' ')
}
