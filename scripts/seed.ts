import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // Test account (hidden)
  const testPassword = await bcrypt.hash('3d5@FSlMwL', 12)
  await prisma.user.upsert({
    where: { email: 'abacus-094a0030@example.com' },
    update: {},
    create: {
      email: 'abacus-094a0030@example.com',
      password: testPassword,
      name: 'Test Admin',
    },
  })

  // Default settings
  const defaultSettings = [
    { key: 'profile_name', value: 'João Hilário' },
    { key: 'profile_company', value: 'Projeto APICE' },
    { key: 'profile_whatsapp', value: '' },
    { key: 'services', value: 'Sites Institucionais,Landing Pages,Automação WhatsApp (Chatbot),Tráfego Pago (Google/Meta Ads),Gestão de Redes Sociais,Funis de Vendas,SEO,Integrações e Automações com IA' },
  ]

  for (const s of defaultSettings) {
    await prisma.setting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    })
  }

  // Demo leads
  const demoLeads = [
    {
      name: 'Odonto Sorriso',
      category: 'Dentistas',
      city: 'São Paulo',
      state: 'SP',
      neighborhood: 'Moema',
      address: 'Av. Ibirapuera, 2315',
      phone: '(11) 93456-7890',
      whatsapp: '5511934567890',
      website: 'https://www.odontosorriso.com.br',
      instagram: '@odontosorriso',
      facebook: 'Odonto Sorriso',
      email: 'contato@odontosorriso.com.br',
      description: 'Clínica odontológica em Moema, SP',
      rating: 4.2,
      reviewCount: 87,
      score: 72,
      status: 'analyzed',
      source: 'demo',
    },
    {
      name: 'Power Gym Academia',
      category: 'Academias',
      city: 'Campinas',
      state: 'SP',
      neighborhood: 'Cambuí',
      address: 'Rua Barreto Leme, 480',
      phone: '(19) 98765-4321',
      whatsapp: '5519987654321',
      website: null,
      instagram: '@powergymcps',
      facebook: null,
      email: null,
      description: 'Academia de musculação e funcional',
      rating: 4.5,
      reviewCount: 156,
      score: 85,
      status: 'analyzed',
      source: 'demo',
    },
    {
      name: 'Restaurante Sabor da Terra',
      category: 'Restaurantes',
      city: 'Belo Horizonte',
      state: 'MG',
      neighborhood: 'Savassi',
      address: 'Rua Pernambuco, 1100',
      phone: '(31) 97654-3210',
      whatsapp: '5531976543210',
      website: 'http://sabordaterra.com',
      instagram: null,
      facebook: 'Sabor da Terra BH',
      email: 'contato@sabordaterra.com',
      description: 'Restaurante de comida mineira',
      rating: 3.8,
      reviewCount: 42,
      score: 55,
      status: 'pending',
      source: 'demo',
    },
    {
      name: 'Studio Hair Beleza',
      category: 'Salões de Beleza',
      city: 'Curitiba',
      state: 'PR',
      neighborhood: 'Batel',
      address: 'Rua Visconde de Nácar, 350',
      phone: '(41) 99876-5432',
      whatsapp: '5541998765432',
      website: null,
      instagram: '@studiohairbeleza',
      facebook: null,
      email: null,
      description: 'Salão de beleza em Curitiba',
      rating: 4.7,
      reviewCount: 210,
      score: 78,
      status: 'approved',
      source: 'demo',
    },
    {
      name: 'Imóveis Prime',
      category: 'Imobiliárias',
      city: 'Rio de Janeiro',
      state: 'RJ',
      neighborhood: 'Barra da Tijuca',
      address: 'Av. das Américas, 4200',
      phone: '(21) 98888-7777',
      whatsapp: '5521988887777',
      website: 'https://www.imoveisprimerj.com.br',
      instagram: '@imoveisprime',
      facebook: 'Imóveis Prime RJ',
      email: 'vendas@imoveisprimerj.com.br',
      description: 'Imobiliária na Barra da Tijuca',
      rating: 4.0,
      reviewCount: 65,
      score: 62,
      status: 'analyzed',
      source: 'demo',
    },
  ]

  for (const leadData of demoLeads) {
    const existing = await prisma.lead.findFirst({ where: { name: leadData.name, city: leadData.city } })
    if (existing) continue

    const lead = await prisma.lead.create({ data: leadData })

    // Create analysis
    await prisma.leadAnalysis.create({
      data: {
        leadId: lead.id,
        hasWebsite: !!leadData.website,
        websiteWorking: !!leadData.website,
        websiteHttps: leadData.website?.startsWith('https') ?? false,
        websiteResponsive: Math.random() > 0.4,
        websiteHasCta: Math.random() > 0.5,
        websiteHasWhatsapp: Math.random() > 0.6,
        websiteHasForms: Math.random() > 0.5,
        websiteSeoScore: Math.floor(Math.random() * 60 + 20),
        websiteSpeedScore: Math.floor(Math.random() * 60 + 30),
        googleRating: leadData.rating,
        googleReviewCount: leadData.reviewCount,
        googleHasPhotos: Math.random() > 0.3,
        hasInstagram: !!leadData.instagram,
        hasFacebook: !!leadData.facebook,
        runsAds: Math.random() > 0.7,
        problems: [
          'Site sem botão de WhatsApp',
          'Baixa presença nas redes sociais',
          'SEO básico não implementado',
        ],
        opportunities: [
          'Implementar chatbot de WhatsApp',
          'Criar landing page de conversão',
          'Configurar tráfego pago no Google',
        ],
        scoreBreakdown: {
          presencaDigital: Math.floor(Math.random() * 15 + 5),
          qualidadeSite: Math.floor(Math.random() * 15 + 5),
          reputacaoOnline: Math.floor(Math.random() * 15 + 5),
          oportunidadeComercial: Math.floor(Math.random() * 15 + 10),
        },
      },
    })

    // Create event
    await prisma.leadEvent.create({
      data: {
        leadId: lead.id,
        eventType: 'created',
        description: 'Lead de demonstração criado',
      },
    })

    console.log(`Lead criado: ${leadData.name}`)
  }

  console.log('Seed completed!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
