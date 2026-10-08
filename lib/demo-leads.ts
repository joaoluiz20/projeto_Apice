export const SEGMENTS_CONFIG: Record<string, { colors: string; style: string }> = {
  'Dentistas': { colors: '#3B82F6,#FFFFFF', style: 'clean' },
  'Clínicas': { colors: '#3B82F6,#FFFFFF', style: 'clean' },
  'Restaurantes': { colors: '#EF4444,#F97316', style: 'apetitoso' },
  'Imobiliárias': { colors: '#1E3A5F,#D4AF37', style: 'premium' },
  'Academias': { colors: '#000000,#F97316', style: 'energético' },
  'Salões de Beleza': { colors: '#EC4899,#D4AF37', style: 'elegante' },
  'Barbearias': { colors: '#1F2937,#6B7280', style: 'masculino' },
  'Estéticas': { colors: '#EC4899,#D4AF37', style: 'elegante' },
  'Oficinas': { colors: '#1F2937,#6B7280', style: 'masculino' },
  'Escritórios': { colors: '#1E3A5F,#6B7280', style: 'corporativo' },
  'Hotéis': { colors: '#16A34A,#D2B48C', style: 'acolhedor' },
  'Pousadas': { colors: '#16A34A,#D2B48C', style: 'acolhedor' },
  'Escolas': { colors: '#3B82F6,#16A34A', style: 'confiável' },
  'Cursos': { colors: '#3B82F6,#16A34A', style: 'confiável' },
  'Profissionais Liberais': { colors: '#1E3A5F,#6B7280', style: 'corporativo' },
  'Empresas B2B': { colors: '#1E3A5F,#6B7280', style: 'corporativo' },
}

export const BRAZILIAN_STATES = [
  'AC','AL','AM','AP','BA','CE','DF','ES','GO','MA','MG','MS','MT',
  'PA','PB','PE','PI','PR','RJ','RN','RO','RR','RS','SC','SE','SP','TO'
]

export function generateDemoLeads(city: string, state: string, segment: string, limit: number) {
  const names: Record<string, string[]> = {
    'Dentistas': ['Odonto Sorriso','Clínica OralVida','Dental Prime','Sorriso Perfeito','Odonto Center','Dr. Dentes','Oral Health','Clínica Dental Plus','Sorriso & Cia','OdontoMax'],
    'Restaurantes': ['Sabor da Terra','Cantina Bella','Restaurante Família','Gourmet House','Bistrô Central','Restaurante Tempero','La Cucina','Sabores do Brasil','Cozinha da Vó','Churrascaria Premium'],
    'Academias': ['Power Gym','Fitness Center','Arena Fit','Corpo em Forma','Elite Gym','MaxFit','Energia Total','Iron Fitness','Força & Saúde','GymPro'],
    'Salões de Beleza': ['Studio Hair','Beleza Pura','Hair & Beauty','Espaço Beleza','Salão Glamour','Studio Bela','Belíssima','Hair Design','Brilho Natural','Art Hair'],
    'Imobiliárias': ['Imóveis Prime','Casa & Lar','Habitat Imóveis','Imobiliária Central','Lar Perfeito','Premium Imóveis','Viva Imóveis','Imob Express','Terra Nova','City Imóveis'],
    'Clínicas': ['Clínica Saúde Total','MedCenter','Clínica Vida','Centro Médico','ClinicaPro','Saúde & Bem-Estar','Clínica Vitalis','MedLife','Clínica Integrada','HealthCenter'],
    'Barbearias': ['Barbearia Vintage','The Barber','Navalha Fina','Barba & Corte','Old School Barber','Barbearia Premium','Corte & Estilo','Barber House','Dom Barbeiro','Classic Barber'],
    'Estéticas': ['Estética Renovar','Belle Estética','Studio Estética','Centro Estético','Corpo & Mente','Estética Premium','Beauty Clinic','Renova Estética','Glow Estética','Vida Estética'],
  }

  const segmentNames = names[segment] || [
    `${segment} Express`, `${segment} Central`, `${segment} Premium`,
    `${segment} Plus`, `${segment} Pro`, `${segment} Master`,
    `${segment} Elite`, `${segment} Top`, `${segment} Gold`, `${segment} Prime`
  ]

  const count = Math.min(limit, segmentNames.length)
  const leads = []

  for (let i = 0; i < count; i++) {
    const hasWebsite = Math.random() > 0.4
    const hasInsta = Math.random() > 0.3
    const hasFb = Math.random() > 0.5
    const rating = Math.round((3 + Math.random() * 2) * 10) / 10
    const reviews = Math.floor(Math.random() * 200) + 5
    const phone = `(${Math.floor(Math.random() * 90) + 10}) 9${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`

    leads.push({
      name: segmentNames[i] ?? `${segment} ${i + 1}`,
      category: segment,
      city,
      state,
      neighborhood: ['Centro','Jardim América','Vila Nova','Boa Vista','São José'][i % 5] ?? 'Centro',
      address: `Rua ${['das Flores','Principal','São Paulo','Independência','XV de Novembro'][i % 5] ?? 'Central'}, ${Math.floor(Math.random() * 2000) + 100}`,
      phone,
      whatsapp: phone,
      website: hasWebsite ? `https://www.${segmentNames[i]?.toLowerCase().replace(/[^a-z0-9]/g, '') ?? 'empresa'}.com.br` : null,
      instagram: hasInsta ? `@${segmentNames[i]?.toLowerCase().replace(/[^a-z0-9]/g, '') ?? 'empresa'}` : null,
      facebook: hasFb ? segmentNames[i] : null,
      googleBusiness: `https://maps.google.com/?q=${encodeURIComponent(segmentNames[i] ?? '')}+${encodeURIComponent(city)}`,
      email: hasWebsite ? `contato@${segmentNames[i]?.toLowerCase().replace(/[^a-z0-9]/g, '') ?? 'empresa'}.com.br` : null,
      description: `${segment} localizado(a) em ${city}/${state}`,
      rating,
      reviewCount: reviews,
      source: 'demo',
    })
  }

  return leads
}
