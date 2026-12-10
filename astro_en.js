// =========================================================================
// 星語占卜：星盤流年、戀愛合盤、占星骰子的英文資料（astro_en.js，v3.10.0 新增）
// ・只有切換到英文（EN）時才會下載（見 i18n.js 的 ensureEnData）。
// ・每個表的名稱都和 app.js 裡的中文表一樣；切換語言時 app.js 的 astroApplyLang()
//   會把中文表裡的文字換成這裡的英文（沒寫到的欄位維持原樣）。
// ・中文表的內容如果改了，這裡要一起改。
// ・解讀文字依上課手札的規則用自己的話寫成英文，非書籍原文。
// =========================================================================
var ASTRO_EN = window.ASTRO_EN = {
  ZODIAC_SIGNS: [
    { name: 'Aries', trait: 'pioneering, intuitive action, the courage to break through and lead yourself' },
    { name: 'Taurus', trait: 'grounded and steady, valuing the senses, building security step by step' },
    { name: 'Gemini', trait: 'curious and nimble, exchanging information, making varied connections and expressing ideas' },
    { name: 'Cancer', trait: 'nurturing, protective belonging, sensitive empathy and inner roots' },
    { name: 'Leo', trait: 'warm creativity, confident self-expression, generous leadership and stage presence' },
    { name: 'Virgo', trait: 'precise analysis, practical service, improving systems and attention to detail' },
    { name: 'Libra', trait: 'harmony and balance, the art of relationship, fair judgement and win-win cooperation' },
    { name: 'Scorpio', trait: 'deep transformation, seeing the truth, focus and intensity, pooling resources' },
    { name: 'Sagittarius', trait: 'vision and exploration, philosophy and belief, free expansion and a cross-border outlook' },
    { name: 'Capricorn', trait: 'structure and responsibility, long-term goals, disciplined climbing and real achievement' },
    { name: 'Aquarius', trait: 'independence and innovation, group ideals, forward thinking and breaking the mould' },
    { name: 'Pisces', trait: 'inspired acceptance, compassion and dissolving, intuitive imagination and soul connection' }
  ],

  PLANET_META: [
    { name: 'Sun' }, { name: 'Moon' }, { name: 'Mercury' }, { name: 'Venus' }, { name: 'Mars' },
    { name: 'Jupiter' }, { name: 'Saturn' }, { name: 'Uranus' }, { name: 'Neptune' }, { name: 'Pluto' },
    { name: 'North Node' }, { name: 'Chiron' }
  ],

  // 合成句子用的簡稱（中文是「日、月、水…」）
  PLANET_NAME: {
    SUN: 'Sun', MOON: 'Moon', MERCURY: 'Mercury', VENUS: 'Venus', MARS: 'Mars',
    JUPITER: 'Jupiter', SATURN: 'Saturn', URANUS: 'Uranus', NEPTUNE: 'Neptune', PLUTO: 'Pluto'
  },

  HOUSE_THEMES: [
    '',
    'House 1 (Self): self-image, starting point of action, personal style and life drive',
    'House 2 (Money): earned income, personal values, material resources and security',
    'House 3 (Communication): learning and communication, everyday thinking, short trips, siblings and neighbours',
    'House 4 (Home): family roots, inner belonging, property and home, family of origin',
    'House 5 (Romance & Creativity): romance, creative expression, talent on stage, leisure and fun',
    'House 6 (Work & Health): daily work, workplace routines, health of body and mind, honing skills',
    'House 7 (Partnership): one-to-one partners, key business partners, contracts and open dealings',
    'House 8 (Shared Resources): deep intimacy, investments and windfalls, psychological transformation, shared resources',
    'House 9 (Travel & Wisdom): higher education, long journeys, life philosophy and overseas development',
    'House 10 (Career): career peak, social status, public image and life calling',
    'House 11 (Community): networks and friends, team ideals, future plans and helpful people',
    'House 12 (Hidden Realm): the subconscious, spiritual intuition, behind-the-scenes preparation and rest'
  ],

  HOUSE_FIELD_LIBRARY: {
    1: {
      name: 'House 1 · Self (Ascendant, the starting point)',
      keywords: 'persona and appearance, physical condition, life patterns, self-made income',
      venues: 'the body, battlefields, places of competition',
      career: 'celebrities, freelancers, personal studios, dancers, bodyworkers, models',
      financeAndLove: 'Money: the start of personal autonomy and self-made income. Love: personal charm and the first impression you make.'
    },
    2: {
      name: 'House 2 · Money (earned income, values)',
      keywords: 'earned income, values, managing and making money, personal resources, the senses',
      venues: 'banks, places where valuables are kept, food stores, farms and nature, concert halls',
      career: 'banking and finance, accounting and cashiering, investment, real estate, antiques and jewellery (strong money pattern with Venus/Jupiter/Pluto here)',
      financeAndLove: 'Money: your core earned income and natural source of wealth. Love: shared values and the security of practical companionship matter most.'
    },
    3: {
      name: 'House 3 · Siblings (communication, learning)',
      keywords: 'communication and expression, school education, short trips, language and writing, siblings and neighbours',
      venues: 'stations, car parks, airports, taxis, local transport, primary and secondary schools',
      career: 'mass media (radio, TV, media), teaching, writing, sales and communication',
      financeAndLove: 'Money: earned through information, speaking, writing or local dealings. Love: often starts with classmates, study groups or everyday chats.'
    },
    4: {
      name: 'House 4 · Home (roots, IC)',
      keywords: 'upbringing, family background, home life, property, the inner home, mother and roots',
      venues: 'houses, bedrooms, kitchens and dining rooms, gardens, basements, plumbing, camper vans',
      career: 'shops, restaurants, guesthouses, real-estate agency, gardening, early-childhood education',
      financeAndLove: 'Money: home, property or family resources. Love: longing for a relationship that feels as safe and nourishing as family.'
    },
    5: {
      name: 'House 5 · Pleasure (romance, creativity, windfalls)',
      keywords: 'romance, children, creativity and expression, entertainment and leisure, windfall luck',
      venues: 'entertainment centres, theme parks, pool halls and race tracks, bars, lottery shops, children’s rooms',
      career: 'athletes, racing drivers, artists, e-sports, politics, gold and jewellery, cardiology, board games',
      financeAndLove: 'Money: lottery-style windfalls and turning talent into income. Love: romance, dating sparks and the joy of the inner child.'
    },
    6: {
      name: 'House 6 · Work (workplace, health, service)',
      keywords: 'health of body and mind, staff and daily work luck, diet and routine, labour and service, pets, illness',
      venues: 'pet shops, grocery and convenience stores, wardrobes, workplaces, pharmacies, everyday service settings',
      career: 'writing and editing, training, alternative therapies, herbal medicine, pet care, employees (working for others)',
      financeAndLove: 'Money: steady wages earned through effort. Love: rapport built by working together or caring for each other day to day.'
    },
    7: {
      name: 'House 7 · Partnership (marriage, business partners, Descendant)',
      keywords: 'marriage, partners and shareholders, social life, open rivals, contracts and lawsuits',
      venues: 'partners’ offices, agencies, notaries, law firms, places of open negotiation',
      career: 'agents, counsellors, distributors, brokers, lawyers, beauticians',
      financeAndLove: 'Money: partnership contracts and shared business gains. Love: one-to-one partnership, marriage vows and the dynamics of “us”.'
    },
    8: {
      name: 'House 8 · Desire (other people’s money, deep transformation)',
      keywords: 'other people’s money, shared resources, a spouse’s or partner’s finances, sex and deep desire, insurance, inheritance, tax, hidden potential',
      venues: 'lenders, operating theatres, bathrooms, basements, insurers, cemeteries and funeral homes, hidden places',
      career: 'astrology, spiritual psychology, the occult, thanatology, stock investing, insurance, direct sales, inheritance, detective and intelligence work, military and police, surgery',
      financeAndLove: 'Money: other people’s money, joint investment, insurance, tax and pooling resources. Love: deep desire, tests of trust and soul-level transformation.'
    },
    9: {
      name: 'House 9 · Travel (long journeys, higher education, philosophy)',
      keywords: 'higher education, religion and ethics, long-distance travel, foreign cultures, great wisdom, publishing, social welfare',
      venues: 'courts, universities, foreign places, temples and retreats, long-haul flights and coaches, libraries',
      career: 'publishing, religion, import–export, university teaching, law and justice, international tourism',
      financeAndLove: 'Money: built through overseas work, trade, further study or publishing. Love: connections often form abroad, while travelling, studying or sharing ideas.'
    },
    10: {
      name: 'House 10 · Career (status, Midheaven)',
      keywords: 'public image, social status, reputation, career, political ambition, bosses, parents and life’s peak',
      venues: 'auditoriums, halls, department stores, the career stage, beams and roofs, parents’ rooms',
      career: 'politics and public office, performers, celebrities, business owners and founders (without strong money houses, try the celebrity route or seek help from elders)',
      financeAndLove: 'Money: income from fame, achievement and status. Love: partners are often linked to your career, public image or elders’ expectations.'
    },
    11: {
      name: 'House 11 · Friends (community, causes, vision)',
      keywords: 'communities and online groups, friends and networks, clubs and fellow seekers, shared causes, social awareness',
      venues: 'associations, social platforms, clubs, community rooms, group gatherings',
      career: 'community organising, associations and clubs, management committees, non-profits, charities',
      financeAndLove: 'Money: opportunities through networks, teamwork and a shared vision. Love: grows out of friendships, clubs or like-minded circles.'
    },
    12: {
      name: 'House 12 · Spirit (behind the scenes, subconscious, past lives)',
      keywords: 'mental health, dreams, behind-the-scenes work, hidden enemies and secrets, the collective unconscious, secret affairs, past-life memories',
      venues: 'secluded places, dreams, hospitals and clinics, prisons, care homes, recording studios, back rooms, retreat centres',
      career: 'work in hospitals, care homes or secluded settings, secret services, behind-the-scenes roles, spiritual healing, art',
      financeAndLove: 'Money: behind-the-scenes preparation, healing arts or hidden resources. Love: bonds often feel fated from past lives, or stay low-key and hard to make public.'
    }
  },

  TRANSIT_FIVE_GUIDES: [
    { name: 'Transiting Jupiter (about 1 year per sign)', soft: 'expansion, good luck, travel, abundance, results', hard: 'results come after delays or a reset of energy (watch for overreaching or joy turning to sorrow)' },
    { name: 'Transiting Saturn (about 2.5 years per sign)', soft: 'responsibility, restraint, resilience, maturity that comes with time, late bloomer', hard: 'pressure, hardship, limits and contraction; feelings of smallness, worry or lack, needing time and discipline to see results' },
    { name: 'Transiting Uranus (about 7 years per sign)', soft: 'adventure and boldness, innovation, reform, uniqueness, freedom, creativity', hard: 'rebellion, upheaval, wilfulness, going your own way, sudden events or risky mishaps; adapt with the flow rather than forcing it' },
    { name: 'Transiting Neptune (about 14 years per sign)', soft: 'living your dreams, imagination, spiritual uplift, compassion, deepening feeling and intuition through art or healing', hard: 'unrealistic hopes, self-deception, confusion, addiction, decline or a victim mindset; keep boundaries and stay clear-headed' },
    { name: 'Transiting Pluto (about 16–18 years per sign)', soft: 'death and rebirth, transformation, expertise and power, crisis turning into opportunity', hard: 'obsession, being torn down, plunder, harm, the shadow side or pressure from authority; a test of deep restructuring and rebirth' }
  ],

  LIFE_CYCLE_MILESTONES: [
    { title: 'Saturn return (about 29–30)', desc: 'Saturn completes its first orbit and returns to its natal place; events push you to mature. Responsibilities grow, and it is also a good time to start a business.' },
    { title: 'Jupiter return (about 35–36)', desc: 'An often-overlooked cycle: after a lot of hardship, the Jupiter return tends to feel joyful and abundant.' },
    { title: 'Pre-midlife crisis · Pluto square Pluto (about 36–41)', desc: 'About 4–5 years of death and rebirth, testing authority and expertise. You won’t necessarily fall; it can also be a battle of wits. Supportive aspects or inner practice help turn the crisis into an opportunity. For the Pluto-in-Scorpio generation it may arrive around 38.' },
    { title: 'Neptune square Neptune (about 40–43)', desc: 'About 3–4 years when it is easy to feel low or lost; the clearest sign is a pull towards addiction. If you stop demanding a purpose, it can actually be very enjoyable. Today 40 is often taken as the start of midlife.' },
    { title: 'Uranus opposite Uranus (about 42–44)', desc: 'A break with old patterns. Seek the new and keep an open mind; clinging on makes it hard. For conservative people this opposition is actually a good thing.' },
    { title: 'Saturn opposite Saturn (about 43–45)', desc: 'More responsibility and promotion. If you have already come through the earlier cycles, this one is no big deal; treat it as a way to add some fun to life.' }
  ],

  MODALITY_LABEL: { cardinal: 'Cardinal', fixed: 'Fixed', mutable: 'Mutable' },
  ELEMENT_LABEL: { fire: 'Fire', earth: 'Earth', air: 'Air', water: 'Water' },

  DIGNITY_LEVELS: {
    dom: { label: 'Domicile' },
    exalt: { label: 'Exaltation' },
    det: { label: 'Detriment' },
    fall: { label: 'Fall' }
  },

  DIGNITY_NOTES: {
    SUN: { dom: 'boldly being yourself', exalt: 'able to let the Sun shine', det: 'less self-centred and domineering', fall: 'tends to adopt other people’s opinions' },
    MOON: { dom: 'back in its own sign, feelings flow freely', exalt: 'emotionally stable', det: 'feelings can feel detached, hard to locate', fall: 'the soul chose its hardest lesson; you need to nourish your inner self' },
    VENUS: { dom: 'loves money and beauty, knows how to enjoy life', exalt: 'beauty at its height is art, love at its height is compassion', det: 'less patient, less refined', fall: 'demanding about love and beauty; needs to relax' },
    MARS: { dom: 'an athlete’s potential, strong drive', exalt: 'strong desire and ambition', det: 'action tends to hesitate or stall', fall: 'action is swayed by emotion' },
    JUPITER: { dom: 'double luck', exalt: 'many helpful people; those you nourish come back to help you', det: 'harder to reach religious or philosophical heights', fall: 'far-sighted in career; Jupiter softens Capricorn’s thrift' },
    SATURN: { dom: 'responsibility and structure come home', exalt: 'knows how to weigh responsibility', det: 'feels a lot, finds pressure harder to bear', fall: 'can feel superior and dodge responsibility' },
    MERCURY: { dom: 'nimble thinking and expression', exalt: 'precise thinking', det: 'scattered ideas that need focus', fall: 'logic and intuition easily blur together' }
  },

  NOTES_ASPECTS: [
    { name: 'Conjunction (0°)' },
    { name: 'Sextile (60°)' },
    { name: 'Square (90°)' },
    { name: 'Trine (120°)' },
    { name: '150° (quincunx)' },
    { name: 'Opposition (180°)' }
  ],

  HOUSE_PEOPLE_NOTES: {
    1: 'A 1st-house person: strong sense of self and natural charm; better to marry a little later.',
    2: 'A 2nd-house person: values self-worth and money; good at earning and keeping it.',
    3: 'A 3rd-house person: learning, communication, media and teaching are central to life.',
    4: 'A 4th-house person: family comes first; home, a shop or inner roots are the core of life.',
    5: 'A 5th-house person: creating, self-expression, romance and children are central to life.',
    6: 'A 6th-house person: work and health are central; good at service and hands-on tasks.',
    7: 'A 7th-house person: focused on partners and cooperation; one-to-one relationships matter greatly.',
    8: 'An 8th-house person: romance and partnerships easily tangle with money and power; suited to researching deep subjects.',
    9: 'A 9th-house person: higher education, travel, foreign places and belief are central to life.',
    10: 'A 10th-house person: strong career and public stage; suited to being the boss, and cares about face.',
    11: 'An 11th-house person: community and friends are central; easily falls for a close friend.',
    12: 'A 12th-house person: heavier past-life karma, tends to sacrifice or hide; suited to behind-the-scenes work, spiritual practice and healing.'
  },

  EMPTY_HOUSE_NOTES: {
    2: 'Empty 2nd house: money isn’t a focus; the house where its ruler falls shows where income comes from.',
    5: 'Empty 5th house: for romance and play, look at where the cusp ruler goes.',
    7: 'Empty 7th house: tends to marry later (after 36 or 40), or cares less about marriage; the focus lies elsewhere.',
    10: 'Empty 10th house: less drive to be seen by others; for career, look at where the ruler goes.'
  },

  ASC_HEALTH_NOTES: {
    ARIES: 'The head is the vehicle you were born with; when work is fiddly and tense, the gut ties itself in knots. You need efficiency and speed.',
    TAURUS: 'Live out your own worth, or the throat and thyroid may suffer; imbalance in partnerships affects the kidneys and skin.',
    GEMINI: 'Work tends to be demanding or confidential; under stress, intimate areas may become inflamed.',
    CANCER: 'Tied to emotions and security; when work is out of balance it affects the upper digestive tract and stomach.',
    LEO: 'You need to enjoy what you do; prone to overwork and not wanting to clock off, with more issues after 30.',
    VIRGO: 'Detail-focused and perfectionist; tension affects the large intestine. Watch breathing and circulation.',
    LIBRA: 'Seeks balance and harmony; without a goal or when life feels lopsided you fall ill more easily (lymph, feet).',
    SCORPIO: 'Works flat out and takes risks for reward; watch the head, eyes, blood and muscles.',
    SAGITTARIUS: 'Often shy about naming your own worth; watch the throat and thyroid.',
    CAPRICORN: 'A workaholic; watch teeth, bones and knees, as well as shoulders and arms.',
    AQUARIUS: 'Work often involves emotional people or situations; say how you feel or it harms the body (stomach, chest).',
    PISCES: 'Usually laid-back but full of energy once working; watch circulation and the heart.'
  },

  VENUS_HOUSE_NOTES: {
    1: 'Venus in the 1st: natural romantic appeal.',
    2: 'Venus in the 2nd: a money star; knows how to turn beauty into income.',
    5: 'Venus in the 5th: strong in romance and creativity.',
    6: 'Venus in the 6th: workplace romances are likely (tell apart popularity at work from personal romance).',
    7: 'Venus in the 7th: good partner luck; values relationships.',
    8: 'Venus in the 8th: strong sexual magnetism; easily attracts others’ investment.',
    10: 'Venus in the 10th: romantic appeal turns into career connections (married to the career).',
    12: 'Venus in the 12th: prone to secret crushes or a relationship kept private.'
  },

  MARS_HOUSE_NOTES: {
    1: 'Mars in the 1st: sexy and magnetic, but energy often gets diverted elsewhere.',
    4: 'Mars in the 4th: energy goes into the family; lots of activity at home.',
    6: 'Mars in the 6th: works very hard; pent-up anger needs an outlet.',
    8: 'Mars in the 8th: strong desires, and very good at securing resources.',
    12: 'Mars in the 12th: much activity happens below the surface.'
  },

  TRANSIT_HOUSE_NOTES: {
    JUPITER: {
      1: 'Jupiter transiting the 1st: you grow bigger; good for new ventures. Good fortune brings money, and it is a good time to change jobs.',
      2: 'Jupiter transiting the 2nd: good for a job change or promotion; a chance to increase income.',
      3: 'Jupiter transiting the 3rd: learning and exchange expand; romances tend to be short-lived.',
      4: 'Jupiter transiting the 4th: the home expands: moving, buying property or happy family news; common when children arrive.',
      5: 'Jupiter transiting the 5th: romance, creativity and fun expand; also common when children arrive.',
      6: 'Jupiter transiting the 6th: work grows busier; good for a job change or promotion.',
      7: 'Jupiter transiting the 7th: partnership and cooperation expand; common at the time of marriage (for a true match, there should be no hard aspects).',
      8: 'Jupiter transiting the 8th: chances with other people’s money, investment and joint ventures.',
      9: 'Jupiter transiting the 9th: travel abroad, further study, widening your horizons.',
      10: 'Jupiter transiting the 10th: one of life’s fine moments, an unmistakably lucky star; your career stage lights up. Good for a job change or promotion.',
      11: 'Jupiter transiting the 11th: community, friends and helpful networks expand.',
      12: 'Jupiter transiting the 12th: good for settling and spiritual practice; helpers work behind the scenes.'
    },
    SATURN: {
      1: 'Saturn transiting the 1st: you become aware of your responsibility to yourself and mature; with good aspects, a good job is easier to find.',
      2: 'Saturn transiting the 2nd: money is tighter or there are loans; spend cautiously. Check where natal Saturn sits.',
      3: 'Saturn transiting the 3rd: responsibility and tests around learning or siblings; slow, steady study pays off.',
      4: 'Saturn transiting the 4th: family responsibilities grow.',
      5: 'Saturn transiting the 5th: more responsibility for children; romance is harder work.',
      6: 'Saturn transiting the 6th: work is hard and stressful; look after your health.',
      7: 'Saturn transiting the 7th: with good aspects, you may meet a mature, stable and responsible partner.',
      8: 'Saturn transiting the 8th: resources contract; responsibility for loans or others’ money. Investments brought by Saturn are not ideal.',
      10: 'Saturn transiting the 10th: elders take notice and give you major responsibilities.',
      12: 'Saturn transiting the 12th: good for lying low and sorting things out; stress tends to hide in the subconscious.'
    },
    URANUS: {
      1: 'Uranus transiting the 1st: you change suddenly; it depends on your natal Uranus (a conservative person may suddenly let go).',
      3: 'Uranus transiting the 3rd: a learning house; brings fresh views and new ideas.',
      4: 'Uranus transiting the 4th: changes at home, a move, or a home that doubles as a studio.',
      5: 'Uranus transiting the 5th: singles may find sudden romance; children may be rebellious; artists create more.',
      6: 'Uranus transiting the 6th: change and innovation at work; perhaps a side hustle or a new track.',
      7: 'Uranus transiting the 7th: you need more independence and space; married couples need more care, partnerships may shift, and one-to-one consultations may suddenly get clients.',
      9: 'Uranus transiting the 9th: a learning house; good for further study, travel and widening beliefs.',
      11: 'Uranus transiting the 11th: sudden changes in community and friendships; you need your own space.',
      12: 'Uranus transiting the 12th: little force; hidden and hard to notice.'
    },
    NEPTUNE: {
      2: 'Neptune transiting the 2nd: you may want to help others or spend on dreams; watch financial boundaries.',
      4: 'Neptune transiting the 4th: idealised expectations of family.',
      7: 'Neptune transiting the 7th: relationships can get blurry and drag on; stay clear-headed and keep boundaries.',
      9: 'Neptune transiting the 9th: longing for faith and travel; watch for unrealistic drains.',
      10: 'Neptune transiting the 10th: Neptune dislikes the 10th; your public stage can get blurry.',
      12: 'Neptune transiting the 12th: a good time for retreat, spiritual practice and inner work.'
    },
    PLUTO: {
      2: 'Pluto transiting the 2nd: your own money or values are magnified; don’t lend money or scale up investments.',
      4: 'Pluto transiting the 4th: your care, investment and control around family all intensify.',
      5: 'Pluto transiting the 5th: romance and children become intense; you need to let go of control.',
      7: 'Pluto transiting the 7th: keep collaborations short and split the accounts; partnerships may bring power issues, and the key is healing yourself.',
      10: 'Pluto transiting the 10th: tests of outer authority and expertise; you may also gain power.'
    }
  },

  SYNASTRY_CATEGORY: {
    main: { label: '💚 Main romance links' },
    minor: { label: '💙 Secondary romance links' },
    lasting: { label: '❤️ Lasting potential' },
    karmic: { label: '💜 Past-life karma' }
  },
  SYNASTRY_CATEGORY_NOTE: {
    main: 'The main romantic connection: enjoyable time together and a shared feeling.',
    minor: 'A secondary romantic connection: you add to each other in communication, action and resources.',
    lasting: 'The relationship can last, bear fruit and be repaired; for the long run, look at the Moon and Saturn/Pluto.',
    karmic: 'A past-life or karmic bond that ties two people together; good aspects feel easy, while oppositions are the hardest.'
  },

  DICE_PLANETS: [
    { name: 'Sun', desc: 'Core goals, willpower, manifesting and being in the spotlight.' },
    { name: 'Moon', desc: 'Inner feelings, need for security, instinctive reactions and daily habits.' },
    { name: 'Mercury', desc: 'Communication, passing on information, logical thinking and short-term coordination.' },
    { name: 'Venus', desc: 'Emotional harmony, attraction through shared values, taste in beauty and mutual benefit.' },
    { name: 'Mars', desc: 'Drive to act, decisiveness, competitive breakthroughs and releasing energy.' },
    { name: 'Jupiter', desc: 'Lucky expansion, helpful people and opportunities, optimism and a wider view.' },
    { name: 'Saturn', desc: 'Reality checks, responsibility and structure, building over time, limits and rules.' },
    { name: 'Uranus', desc: 'Sudden turns, breaking convention, independent innovation and unexpected surprises.' },
    { name: 'Neptune', desc: 'Inspiration and intuition, ideals and longing, blurring and dissolving, rest for body and mind.' },
    { name: 'Pluto', desc: 'Deep transformation, complete reshaping, intense insight and core power.' },
    { name: 'North Node', desc: 'Your direction of future growth, soul lessons and new territory worth stepping into.' },
    { name: 'South Node', desc: 'Old habits, the familiar comfort zone and baggage that needs releasing.' },
    { name: 'Chiron', desc: 'Becoming aware of a sensitive inner wound, self-healing, and a chance to turn it into wisdom that helps others.' }
  ],

  DICE_HOUSES: [
    { name: 'House 1 (Self)', desc: 'The outcome depends directly on your own attitude, drive and how you show up.' },
    { name: 'House 2 (Money)', desc: 'Focuses on real gains, financial resources, personal worth and material stability.' },
    { name: 'House 3 (Communication)', desc: 'The key is messages and communication, paperwork, learning and adjusting, and people close by.' },
    { name: 'House 4 (Home)', desc: 'Connected to family, your living space, inner security and building foundations.' },
    { name: 'House 5 (Romance & Creativity)', desc: 'Involves romance, creative talent, self-expression and the joy of the moment.' },
    { name: 'House 6 (Work & Health)', desc: 'Plays out in everyday work details, division of tasks, efficiency and health.' },
    { name: 'House 7 (Partnership)', desc: 'Centres on one-to-one relationships, partners, clients and mutual agreements.' },
    { name: 'House 8 (Shared Resources)', desc: 'Touches deep trust, pooling resources, investments and windfalls, and psychological transformation.' },
    { name: 'House 9 (Travel & Wisdom)', desc: 'Points to long-term plans, further study, crossing into new fields or opportunities far away.' },
    { name: 'House 10 (Career)', desc: 'Concerns career success, your boss’s view, public reputation and long-term career goals.' },
    { name: 'House 11 (Community)', desc: 'Closely tied to teams and communities, friends and networks, shared visions and future plans.' },
    { name: 'House 12 (Hidden Realm)', desc: 'Good for behind-the-scenes preparation, quiet observation, releasing stress or dealing with hidden, unclear matters.' }
  ],

  // 出生城市的英文名稱（星盤資料存的是中文城市名）
  CITY_NAME_EN: {
    '台北市': 'Taipei', '新北市': 'New Taipei', '基隆市': 'Keelung', '桃園市': 'Taoyuan', '新竹市': 'Hsinchu',
    '台中市': 'Taichung', '彰化縣': 'Changhua', '嘉義市': 'Chiayi', '台南市': 'Tainan', '高雄市': 'Kaohsiung',
    '屏東縣': 'Pingtung', '宜蘭縣': 'Yilan', '花蓮縣': 'Hualien', '台東縣': 'Taitung', '澎湖縣': 'Penghu',
    '金門縣': 'Kinmen', '香港': 'Hong Kong', '東京': 'Tokyo', '首爾': 'Seoul', '新加坡': 'Singapore',
    '紐約': 'New York', '洛杉磯': 'Los Angeles', '倫敦': 'London'
  }
};
