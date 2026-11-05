// Variação visual dos protótipos. A escolha é determinística por lead (mesmo lead = mesmo
// visual ao regenerar). Paleta e fontes não mudam; a composição da página (layout) é o que
// muda entre leads, para os sites não parecerem todos iguais.

export type PrototypeVariant = {
  palette: { name: string; primary: string; accent: string; background: string; text: string }
  fonts: { heading: string; body: string }
  layout: { name: string; brief: string }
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

const LAYOUTS: PrototypeVariant['layout'][] = [
  {
    name: 'Editorial',
    brief: 'Estrutura de revista: cabeçalho enxuto com nome à esquerda e links à direita; hero com título grande alinhado à esquerda, ocupando a largura, sem imagem de fundo; serviços como lista numerada com linhas finas entre os itens, sem cards; sobre em duas colunas, com uma frase em destaque; contato em bloco grande com telefone, endereço e WhatsApp; rodapé mínimo.',
  },
  {
    name: 'Painel lateral',
    brief: 'Layout dividido: coluna fixa à esquerda, na cor primária, com cerca de 35% da largura no desktop, contendo nome, segmento, cidade, avaliação real e o botão principal; coluna direita rolável com serviços, sobre e contato. No celular, a coluna lateral vira um bloco superior compacto.',
  },
  {
    name: 'Cardápio',
    brief: 'Serviços apresentados como lista de itens, cada um com nome, descrição curta e uma linha pontilhada até o preço ou a expressão "sob consulta", em duas colunas; hero com o nome da empresa em tipografia grande sobre fundo sólido na cor primária; diferenciais em faixa horizontal; contato centralizado com endereço e horário.',
  },
  {
    name: 'Mosaico',
    brief: 'Grade assimétrica de blocos de tamanhos diferentes, sem sombras; um bloco grande na cor de destaque com a principal proposta de valor; blocos menores para serviços, localização, avaliações reais e contato; nenhum bloco igual ao outro em tamanho.',
  },
  {
    name: 'Faixas',
    brief: 'Seções em faixas de largura total que alternam o fundo claro e a cor primária; cada seção começa com um número grande como marcador (01, 02, 03); hero com título e subtítulo à esquerda e um bloco de informações (endereço, telefone, avaliação) à direita.',
  },
  {
    name: 'Jornada',
    brief: 'Após o hero, os serviços viram etapas numeradas ligadas por uma linha vertical, como um passo a passo de atendimento; depois, sobre e avaliações reais; no final, um formulário curto de três campos sobre um fundo suave na cor primária.',
  },
]

export const PROTOTYPE_DESIGN_RULES = [
  'Evite o visual de template de IA: nada de gradientes roxos ou azuis genéricos, blobs decorativos, efeito de vidro (glassmorphism), sombras pesadas, cards idênticos em sequência, ícones como ilustrações e emojis.',
  'Textos reais: use o nome, a cidade e o segmento do lead. Não escreva frases genéricas como "soluções inovadoras", "excelência", "bem-vindo" ou "o melhor do mercado".',
  'Não invente depoimentos, números, prêmios ou avaliações. Se um dado não foi informado, omita a parte correspondente em vez de criar.',
  'Tipografia: títulos grandes com peso e espaçamento de linha definidos, hierarquia clara e medida de linha entre 60 e 75 caracteres.',
  'Espaçamento: ritmo visual variado entre seções; não aplique o mesmo padding em todas.',
  'Movimento: apenas CSS com transform e opacity, com entrada suave; desligue tudo em prefers-reduced-motion.',
  'Acessibilidade: contraste mínimo AA, foco visível e texto alternativo em imagens.',
].join(' ')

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
    layout: LAYOUTS[Math.floor(h / 3089) % LAYOUTS.length],
  }
}

export function describeVariant(v: PrototypeVariant): string {
  return [
    `Paleta "${v.palette.name}": primária ${v.palette.primary}, destaque ${v.palette.accent}, fundo ${v.palette.background}, texto ${v.palette.text}.`,
    `Fontes do Google Fonts: títulos ${v.fonts.heading}, texto ${v.fonts.body}.`,
    `Composição obrigatória "${v.layout.name}": ${v.layout.brief}`,
  ].join(' ')
}
