'use strict';

const DLE_THEMES = [
  {
    id: 'onepiece',
    label: 'One Piece',
    shortLabel: 'One Piece',
    columns: [
      { key: 'affiliation', label: 'Filiação', type: 'set' },
      { key: 'race', label: 'Raça', type: 'exact' },
      { key: 'fruit', label: 'Akuma no Mi', type: 'exact' },
      { key: 'haki', label: 'Haki', type: 'set' },
      { key: 'bounty', label: 'Recompensa', type: 'number', format: 'bounty' },
      { key: 'height', label: 'Altura', type: 'number', format: 'height_m' },
      { key: 'firstArc', label: 'Primeiro Arco', type: 'ordinal' },
      { key: 'status', label: 'Status', type: 'exact' }
    ]
  },
  {
    id: 'naruto',
    label: 'Naruto',
    shortLabel: 'Naruto',
    columns: [
      { key: 'gender', label: 'Gênero', type: 'exact' },
      { key: 'affiliation', label: 'Afiliação', type: 'set' },
      { key: 'clan', label: 'Clã', type: 'exact' },
      { key: 'kekkei', label: 'Kekkei', type: 'set' },
      { key: 'natures', label: 'Chakra', type: 'set' },
      { key: 'jinchuriki', label: 'Bijū', type: 'exact' },
      { key: 'rank', label: 'Rank', type: 'exact' },
      { key: 'debut', label: 'Estreia', type: 'ordinal' },
      { key: 'status', label: 'Status', type: 'exact' },
      { key: 'height', label: 'Altura', type: 'number', format: 'height_m' }
    ]
  },
  {
    id: 'pokemon',
    label: 'Pokémon',
    shortLabel: 'Pokémon',
    columns: [
      { key: 'type1', label: 'Tipo 1', type: 'exact' },
      { key: 'type2', label: 'Tipo 2', type: 'exact' },
      { key: 'generation', label: 'Geração', type: 'number', prefix: 'Gen ' },
      { key: 'color', label: 'Cor', type: 'exact' },
      { key: 'habitat', label: 'Habitat', type: 'exact' },
      { key: 'stage', label: 'Estágio', type: 'number' },
      { key: 'height', label: 'Altura', type: 'number', unit: 'm' },
      { key: 'weight', label: 'Peso', type: 'number', unit: 'kg' },
      { key: 'abilities', label: 'Habilidade', type: 'set' }
    ]
  },
  {
    id: 'dragonball',
    label: 'Dragon Ball',
    shortLabel: 'Dragon Ball',
    columns: [
      { key: 'gender', label: 'Gênero', type: 'exact' },
      { key: 'race', label: 'Raça', type: 'exact' },
      { key: 'affiliation', label: 'Afiliação', type: 'exact' },
      { key: 'planet', label: 'Planeta', type: 'exact' },
      { key: 'ki', label: 'Ki Base', type: 'number', format: 'compact' },
      { key: 'maxKi', label: 'Ki Máximo', type: 'number', format: 'compact' },
      { key: 'transformations', label: 'Formas', type: 'number' }
    ]
  },
  {
    id: 'aot',
    label: 'Attack on Titan',
    shortLabel: 'AoT',
    columns: [
      { key: 'gender', label: 'Gênero', type: 'exact' },
      { key: 'status', label: 'Status', type: 'exact' },
      { key: 'regiment', label: 'Regimento', type: 'set' },
      { key: 'titan', label: 'Titã / Espécie', type: 'set' },
      { key: 'height', label: 'Altura', type: 'number', format: 'height_m' },
      { key: 'age', label: 'Idade', type: 'number' }
    ]
  },
  {
    id: 'demonslayer',
    label: 'Demon Slayer',
    shortLabel: 'Demon Slayer',
    columns: [
      { key: 'gender', label: 'Gênero', type: 'exact' },
      { key: 'race', label: 'Raça', type: 'exact' },
      { key: 'affiliation', label: 'Afiliação', type: 'exact' },
      { key: 'style', label: 'Respiração / Arte', type: 'set' },
      { key: 'age', label: 'Idade', type: 'number' }
    ]
  },
  {
    id: 'mha',
    label: 'My Hero Academia',
    shortLabel: 'MHA',
    columns: [
      { key: 'gender', label: 'Gênero', type: 'exact' },
      { key: 'affiliation', label: 'Afiliação', type: 'set' },
      { key: 'quirkType', label: 'Tipo de Quirk', type: 'exact' },
      { key: 'height', label: 'Altura', type: 'number', format: 'height_m' },
      { key: 'age', label: 'Idade', type: 'number' },
      { key: 'status', label: 'Status', type: 'exact' }
    ]
  },
  {
    id: 'blackclover',
    label: 'Black Clover',
    shortLabel: 'Black Clover',
    columns: [
      { key: 'gender', label: 'Gênero', type: 'exact' },
      { key: 'squad', label: 'Esquadrão', type: 'set' },
      { key: 'magic', label: 'Magia', type: 'exact' },
      { key: 'kingdom', label: 'Reino', type: 'exact' },
      { key: 'grimoire', label: 'Grimório', type: 'exact' },
      { key: 'height', label: 'Altura', type: 'number', format: 'height_m' },
      { key: 'age', label: 'Idade', type: 'number' }
    ]
  },
  {
    id: 'general',
    label: 'Animes em Geral',
    shortLabel: 'Geral',
    columns: [
      { key: 'anime', label: 'Anime', type: 'exact' },
      { key: 'studio', label: 'Estúdio', type: 'exact' },
      { key: 'role', label: 'Papel', type: 'exact' },
      { key: 'gender', label: 'Gênero', type: 'exact' },
      { key: 'genres', label: 'Gêneros', type: 'set' },
      { key: 'debutYear', label: 'Ano', type: 'number' },
      { key: 'favourites', label: 'Favoritos', type: 'number', format: 'compact' }
    ]
  }
];

const DLE_THEME_MAP = new Map(DLE_THEMES.map((t) => [t.id, t]));

const ONEPIECE_ARC_ORDER = [
  'Romance Dawn',
  'Orange Town',
  'Syrup Village',
  'Baratie',
  'Arlong Park',
  'Loguetown',
  'Reverse Mountain',
  'Whiskey Peak',
  'Little Garden',
  'Drum Island',
  'Alabasta',
  'Jaya',
  'Skypiea',
  'Long Ring Long Land',
  'Water 7',
  'Enies Lobby',
  'Post-Enies Lobby',
  'Thriller Bark',
  'Sabaody',
  'Amazon Lily',
  'Impel Down',
  'Marineford',
  'Ilha dos Tritões',
  'Punk Hazard',
  'Dressrosa',
  'Zou',
  'Whole Cake',
  'Reverie',
  'Wano',
  'Egghead'
];

function opArc(label) {
  const idx = ONEPIECE_ARC_ORDER.indexOf(label);
  return { rank: idx >= 0 ? idx + 1 : 1, label };
}

function chapterToOnePieceArc(chapter) {
  const ch = Number(chapter) || 1;
  if (ch <= 7) return opArc('Romance Dawn');
  if (ch <= 21) return opArc('Orange Town');
  if (ch <= 41) return opArc('Syrup Village');
  if (ch <= 68) return opArc('Baratie');
  if (ch <= 95) return opArc('Arlong Park');
  if (ch <= 100) return opArc('Loguetown');
  if (ch <= 105) return opArc('Reverse Mountain');
  if (ch <= 114) return opArc('Whiskey Peak');
  if (ch <= 129) return opArc('Little Garden');
  if (ch <= 154) return opArc('Drum Island');
  if (ch <= 217) return opArc('Alabasta');
  if (ch <= 236) return opArc('Jaya');
  if (ch <= 302) return opArc('Skypiea');
  if (ch <= 321) return opArc('Long Ring Long Land');
  if (ch <= 374) return opArc('Water 7');
  if (ch <= 430) return opArc('Enies Lobby');
  if (ch <= 441) return opArc('Post-Enies Lobby');
  if (ch <= 489) return opArc('Thriller Bark');
  if (ch <= 513) return opArc('Sabaody');
  if (ch <= 524) return opArc('Amazon Lily');
  if (ch <= 549) return opArc('Impel Down');
  if (ch <= 597) return opArc('Marineford');
  if (ch <= 653) return opArc('Ilha dos Tritões');
  if (ch <= 699) return opArc('Punk Hazard');
  if (ch <= 801) return opArc('Dressrosa');
  if (ch <= 824) return opArc('Zou');
  if (ch <= 902) return opArc('Whole Cake');
  if (ch <= 908) return opArc('Reverie');
  if (ch <= 1057) return opArc('Wano');
  return opArc('Egghead');
}

const OP_AFFILIATION_PT = {
  'straw hat pirates': 'Piratas do Chapéu de Palha',
  'marines': 'Marinha',
  'whitebeard pirates': 'Piratas do Barba Branca',
  'blackbeard pirates': 'Piratas do Barba Negra',
  'red hair pirates': 'Piratas do Ruivo',
  'beast pirates': 'Piratas das Feras',
  'beasts pirates': 'Piratas das Feras',
  'big mom pirates': 'Piratas da Big Mom',
  'roger pirates': 'Piratas do Roger',
  'heart pirates': 'Piratas Heart',
  'kid pirates': 'Piratas Kid',
  'revolutionary army': 'Exército Revolucionário',
  'cross guild': 'Cross Guild',
  'donquixote pirates': 'Piratas Donquixote',
  'kuja pirates': 'Piratas Kuja',
  'sun pirates': 'Piratas do Sol',
  'thriller bark pirates': 'Piratas Thriller Bark',
  'buggy pirates': 'Piratas do Buggy',
  'cp9': 'CP9',
  'cp0': 'CP0',
  'world government': 'Governo Mundial',
  'seven warlords of the sea': 'Shichibukai',
  'four emperors': 'Yonko',
  'baroque works': 'Baroque Works',
  'arlong pirates': 'Piratas do Arlong',
  'germa 66': 'Germa 66',
  'red scabbards': 'Bainhas Vermelhas',
  'mink tribe': 'Tribo Mink',
  'wano country': 'Wano',
  'alabasta': 'Alabasta',
  'alabasta kingdom': 'Alabasta',
  'ryugu kingdom': 'Reino Ryugu',
  'franky family': 'Família Franky',
  'spade pirates': 'Piratas Spade',
  'fire tank pirates': 'Piratas Fire Tank',
  'hawkins pirates': 'Piratas Hawkins',
  'on air pirates': 'Piratas On Air',
  'fallen monk pirates': 'Piratas do Monge Caído',
  'bonney pirates': 'Piratas Bonney',
  'rocks pirates': 'Piratas Rocks',
  'sword': 'SWORD'
};

const OP_RACE_PT = {
  'humans': 'Humano',
  'human': 'Humano',
  'fish-men': 'Tritão',
  'fishmen': 'Tritão',
  'fish-man': 'Tritão',
  'merfolk': 'Sereiano',
  'giants': 'Gigante',
  'giant': 'Gigante',
  'ancient giants': 'Gigante Ancestral',
  'minks': 'Mink',
  'mink': 'Mink',
  'cyborgs': 'Ciborgue',
  'cyborg': 'Ciborgue',
  'reindeer': 'Rena',
  'skypieans': 'Skypiean',
  'shandians': 'Shandian',
  'birkan': 'Birkan',
  'birkans': 'Birkan',
  'lunarians': 'Lunariano',
  'lunarian': 'Lunariano',
  'buccaneers': 'Bucaneiro',
  'buccaneer': 'Bucaneiro',
  'tontatta': 'Tontatta',
  'dwarves': 'Anão',
  'longarm tribe': 'Braços Longos',
  'longleg tribe': 'Pernas Longas',
  'three-eye tribe': 'Três Olhos',
  'snakeneck tribe': 'Pescoço de Cobra',
  'wotans': 'Wotan',
  'oni': 'Oni'
};

const OP_SH = ['Piratas do Chapéu de Palha'];
const OP_WB = ['Piratas do Barba Branca'];
const OP_RH = ['Piratas do Ruivo'];
const OP_ROGER = ['Piratas do Roger'];
const OP_BEAST = ['Piratas das Feras'];
const OP_BM = ['Piratas da Big Mom'];
const OP_MAR = ['Marinha'];
const OP_REV = ['Exército Revolucionário'];
const OP_CG = ['Cross Guild'];
const OP_HEART = ['Piratas Heart'];
const OP_KID = ['Piratas Kid'];
const OP_CP = ['CP9 / CP0'];

const ONEPIECE_ENRICHMENT = {
  'monkey d luffy': { gender: 'Homem', affiliation: OP_SH, fruit: 'Zoan Mítica', haki: ['Armamento', 'Observação', 'Rei'], bounty: 3_000_000_000, height: 174, origin: 'East Blue', firstArc: opArc('Romance Dawn') },
  'roronoa zoro': { gender: 'Homem', affiliation: OP_SH, fruit: 'Nenhuma', haki: ['Armamento', 'Observação', 'Rei'], bounty: 1_111_000_000, height: 181, origin: 'East Blue', firstArc: opArc('Romance Dawn') },
  'nami': { gender: 'Mulher', affiliation: OP_SH, fruit: 'Nenhuma', haki: ['Nenhum'], bounty: 366_000_000, height: 170, origin: 'East Blue', firstArc: opArc('Orange Town') },
  'usopp': { gender: 'Homem', affiliation: OP_SH, fruit: 'Nenhuma', haki: ['Observação'], bounty: 500_000_000, height: 176, origin: 'East Blue', firstArc: opArc('Syrup Village') },
  'sanji': { gender: 'Homem', affiliation: OP_SH, fruit: 'Nenhuma', haki: ['Armamento', 'Observação'], bounty: 1_032_000_000, height: 180, origin: 'North Blue', firstArc: opArc('Baratie') },
  'tony tony chopper': { gender: 'Homem', affiliation: OP_SH, fruit: 'Zoan', haki: ['Nenhum'], bounty: 1_000, height: 90, origin: 'Grand Line', firstArc: opArc('Drum Island') },
  'nico robin': { gender: 'Mulher', affiliation: OP_SH, fruit: 'Paramecia', haki: ['Nenhum'], bounty: 930_000_000, height: 188, origin: 'West Blue', firstArc: opArc('Whiskey Peak') },
  'franky': { gender: 'Homem', affiliation: OP_SH, fruit: 'Nenhuma', haki: ['Nenhum'], bounty: 394_000_000, height: 240, origin: 'South Blue', firstArc: opArc('Water 7') },
  'brook': { gender: 'Homem', affiliation: OP_SH, fruit: 'Paramecia', haki: ['Nenhum'], bounty: 383_000_000, height: 277, origin: 'West Blue', firstArc: opArc('Thriller Bark') },
  'jinbe': { gender: 'Homem', affiliation: OP_SH, fruit: 'Nenhuma', haki: ['Armamento', 'Observação'], bounty: 1_100_000_000, height: 301, origin: 'Ilha dos Tritões', firstArc: opArc('Impel Down') },
  'portgas d ace': { gender: 'Homem', affiliation: OP_WB, fruit: 'Logia', haki: ['Armamento', 'Observação', 'Rei'], bounty: 550_000_000, height: 185, origin: 'South Blue', firstArc: opArc('Drum Island') },
  'sabo': { gender: 'Homem', affiliation: OP_REV, fruit: 'Logia', haki: ['Armamento', 'Observação'], bounty: 602_000_000, height: 187, origin: 'East Blue', firstArc: opArc('Marineford') },
  'shanks': { gender: 'Homem', affiliation: OP_RH, fruit: 'Nenhuma', haki: ['Armamento', 'Observação', 'Rei'], bounty: 4_048_900_000, height: 199, origin: 'West Blue', firstArc: opArc('Romance Dawn') },
  'trafalgar d water law': { gender: 'Homem', affiliation: OP_HEART, fruit: 'Paramecia', haki: ['Armamento', 'Observação'], bounty: 3_000_000_000, height: 191, origin: 'North Blue', firstArc: opArc('Sabaody') },
  'trafalgar law': { gender: 'Homem', affiliation: OP_HEART, fruit: 'Paramecia', haki: ['Armamento', 'Observação'], bounty: 3_000_000_000, height: 191, origin: 'North Blue', firstArc: opArc('Sabaody') },
  'eustass kid': { gender: 'Homem', affiliation: OP_KID, fruit: 'Paramecia', haki: ['Armamento', 'Observação', 'Rei'], bounty: 3_000_000_000, height: 205, origin: 'South Blue', firstArc: opArc('Sabaody') },
  'killer': { gender: 'Homem', affiliation: OP_KID, fruit: 'Nenhuma', haki: ['Armamento', 'Observação'], bounty: 200_000_000, height: 195, origin: 'South Blue', firstArc: opArc('Sabaody') },
  'dracule mihawk': { gender: 'Homem', affiliation: OP_CG, fruit: 'Nenhuma', haki: ['Armamento', 'Observação'], bounty: 3_590_000_000, height: 198, origin: 'Grand Line', firstArc: opArc('Baratie') },
  'crocodile': { gender: 'Homem', affiliation: OP_CG, fruit: 'Logia', haki: ['Armamento', 'Observação'], bounty: 1_965_000_000, height: 253, origin: 'Grand Line', firstArc: opArc('Little Garden') },
  'buggy': { gender: 'Homem', affiliation: OP_CG, fruit: 'Paramecia', haki: ['Nenhum'], bounty: 3_189_000_000, height: 192, origin: 'Grand Line', firstArc: opArc('Orange Town') },
  'donquixote doflamingo': { gender: 'Homem', affiliation: ['Piratas Donquixote'], fruit: 'Paramecia', haki: ['Armamento', 'Observação', 'Rei'], bounty: 340_000_000, height: 305, origin: 'Red Line', firstArc: opArc('Jaya') },
  'boa hancock': { gender: 'Mulher', affiliation: ['Piratas Kuja'], fruit: 'Paramecia', haki: ['Armamento', 'Observação', 'Rei'], bounty: 1_659_000_000, height: 191, origin: 'Grand Line', firstArc: opArc('Amazon Lily') },
  'marshall d teach': { gender: 'Homem', affiliation: ['Piratas do Barba Negra'], fruit: 'Logia', haki: ['Armamento', 'Observação'], bounty: 3_996_000_000, height: 344, origin: 'Grand Line', firstArc: opArc('Jaya') },
  'edward newgate': { gender: 'Homem', affiliation: OP_WB, fruit: 'Paramecia', haki: ['Armamento', 'Observação', 'Rei'], bounty: 5_046_000_000, height: 666, origin: 'Novo Mundo', firstArc: opArc('Jaya') },
  'marco': { gender: 'Homem', affiliation: OP_WB, fruit: 'Zoan Mítica', haki: ['Armamento', 'Observação'], bounty: 1_374_000_000, height: 203, origin: 'Grand Line', firstArc: opArc('Jaya') },
  'kaido': { gender: 'Homem', affiliation: OP_BEAST, fruit: 'Zoan Mítica', haki: ['Armamento', 'Observação', 'Rei'], bounty: 4_611_100_000, height: 710, origin: 'Grand Line', firstArc: opArc('Post-Enies Lobby') },
  'kaidou': { gender: 'Homem', affiliation: OP_BEAST, fruit: 'Zoan Mítica', haki: ['Armamento', 'Observação', 'Rei'], bounty: 4_611_100_000, height: 710, origin: 'Grand Line', firstArc: opArc('Post-Enies Lobby') },
  'charlotte linlin': { gender: 'Mulher', affiliation: OP_BM, fruit: 'Paramecia', haki: ['Armamento', 'Observação', 'Rei'], bounty: 4_388_000_000, height: 880, origin: 'Grand Line', firstArc: opArc('Ilha dos Tritões') },
  'charlotte katakuri': { gender: 'Homem', affiliation: OP_BM, fruit: 'Paramecia', haki: ['Armamento', 'Observação', 'Rei'], bounty: 1_057_000_000, height: 509, origin: 'Grand Line', firstArc: opArc('Whole Cake') },
  'gol d roger': { gender: 'Homem', affiliation: OP_ROGER, fruit: 'Nenhuma', haki: ['Armamento', 'Observação', 'Rei'], bounty: 5_564_800_000, height: 274, origin: 'East Blue', firstArc: opArc('Romance Dawn') },
  'silvers rayleigh': { gender: 'Homem', affiliation: OP_ROGER, fruit: 'Nenhuma', haki: ['Armamento', 'Observação', 'Rei'], bounty: 0, height: 188, origin: 'East Blue', firstArc: opArc('Orange Town') },
  'monkey d garp': { gender: 'Homem', affiliation: OP_MAR, fruit: 'Nenhuma', haki: ['Armamento', 'Observação', 'Rei'], bounty: 0, height: 287, origin: 'East Blue', firstArc: opArc('Romance Dawn') },
  'monkey d dragon': { gender: 'Homem', affiliation: OP_REV, fruit: 'Nenhuma', haki: ['Nenhum'], bounty: 0, height: 256, origin: 'East Blue', firstArc: opArc('Loguetown') },
  'sakazuki': { gender: 'Homem', affiliation: OP_MAR, fruit: 'Logia', haki: ['Armamento', 'Observação'], bounty: 0, height: 306, origin: 'North Blue', firstArc: opArc('Enies Lobby') },
  'kuzan': { gender: 'Homem', affiliation: ['Piratas do Barba Negra', 'Marinha'], fruit: 'Logia', haki: ['Armamento', 'Observação'], bounty: 0, height: 298, origin: 'South Blue', firstArc: opArc('Long Ring Long Land') },
  'borsalino': { gender: 'Homem', affiliation: OP_MAR, fruit: 'Logia', haki: ['Armamento', 'Observação'], bounty: 0, height: 302, origin: 'North Blue', firstArc: opArc('Sabaody') },
  'issho': { gender: 'Homem', affiliation: OP_MAR, fruit: 'Paramecia', haki: ['Armamento', 'Observação'], bounty: 0, height: 270, origin: 'Grand Line', firstArc: opArc('Dressrosa') },
  'smoker': { gender: 'Homem', affiliation: OP_MAR, fruit: 'Logia', haki: ['Armamento', 'Observação'], bounty: 0, height: 209, origin: 'Grand Line', firstArc: opArc('Loguetown') },
  'koby': { gender: 'Homem', affiliation: OP_MAR, fruit: 'Nenhuma', haki: ['Armamento', 'Observação'], bounty: 0, height: 167, origin: 'East Blue', firstArc: opArc('Romance Dawn') },
  'coby': { gender: 'Homem', affiliation: OP_MAR, fruit: 'Nenhuma', haki: ['Armamento', 'Observação'], bounty: 0, height: 167, origin: 'East Blue', firstArc: opArc('Romance Dawn') },
  'sengoku': { gender: 'Homem', affiliation: OP_MAR, fruit: 'Zoan Mítica', haki: ['Armamento', 'Observação', 'Rei'], bounty: 0, height: 278, origin: 'South Blue', firstArc: opArc('Jaya') },
  'rob lucci': { gender: 'Homem', affiliation: OP_CP, fruit: 'Zoan', haki: ['Armamento', 'Observação'], bounty: 0, height: 212, origin: 'Grand Line', firstArc: opArc('Water 7') },
  'kaku': { gender: 'Homem', affiliation: OP_CP, fruit: 'Zoan', haki: ['Armamento', 'Observação'], bounty: 0, height: 193, origin: 'East Blue', firstArc: opArc('Water 7') },
  'nefertari vivi': { gender: 'Mulher', affiliation: ['Alabasta', 'Piratas do Chapéu de Palha'], fruit: 'Nenhuma', haki: ['Nenhum'], bounty: 0, height: 169, origin: 'Grand Line', firstArc: opArc('Reverse Mountain') },
  'yamato': { gender: 'Mulher', affiliation: ['Wano'], fruit: 'Zoan Mítica', haki: ['Armamento', 'Observação', 'Rei'], bounty: 0, height: 263, origin: 'Wano', firstArc: opArc('Wano') },
  'kozuki oden': { gender: 'Homem', affiliation: ['Wano', 'Piratas do Roger', 'Piratas do Barba Branca'], fruit: 'Nenhuma', haki: ['Armamento', 'Observação', 'Rei'], bounty: 0, height: 382, origin: 'Wano', firstArc: opArc('Zou') },
  'king': { gender: 'Homem', affiliation: OP_BEAST, fruit: 'Zoan Ancestral', haki: ['Armamento', 'Observação'], bounty: 1_390_000_000, height: 613, origin: 'Grand Line', firstArc: opArc('Wano') },
  'queen': { gender: 'Homem', affiliation: OP_BEAST, fruit: 'Zoan Ancestral', haki: ['Armamento', 'Observação'], bounty: 1_320_000_000, height: 612, origin: 'Grand Line', firstArc: opArc('Wano') },
  'donquixote rosinante': { gender: 'Homem', affiliation: ['Marinha', 'Piratas Donquixote'], fruit: 'Paramecia', haki: ['Nenhum'], bounty: 0, height: 293, origin: 'Red Line', firstArc: opArc('Dressrosa') },
  'bartolomeo': { gender: 'Homem', affiliation: ['Grande Frota'], fruit: 'Paramecia', haki: ['Nenhum'], bounty: 200_000_000, height: 220, origin: 'East Blue', firstArc: opArc('Dressrosa') },
  'bartholomew kuma': { gender: 'Homem', affiliation: OP_REV, fruit: 'Paramecia', haki: ['Armamento', 'Observação'], bounty: 296_000_000, height: 689, origin: 'South Blue', firstArc: opArc('Jaya') },
  'bentham': { gender: 'Homem', affiliation: ['Baroque Works'], fruit: 'Paramecia', haki: ['Nenhum'], bounty: 32_000_000, height: 238, origin: 'East Blue', firstArc: opArc('Little Garden') },
  'bon clay': { gender: 'Homem', affiliation: ['Baroque Works'], fruit: 'Paramecia', haki: ['Nenhum'], bounty: 32_000_000, height: 238, origin: 'East Blue', firstArc: opArc('Little Garden') },
  'enel': { gender: 'Homem', affiliation: ['Skypiea'], fruit: 'Logia', haki: ['Observação'], bounty: 0, height: 266, origin: 'Ilha do Céu', firstArc: opArc('Skypiea') },
  'benn beckman': { gender: 'Homem', affiliation: OP_RH, fruit: 'Nenhuma', haki: ['Armamento', 'Observação'], bounty: 0, height: 206, origin: 'North Blue', firstArc: opArc('Romance Dawn') },
  'jewelry bonney': { gender: 'Mulher', affiliation: ['Piratas Bonney'], fruit: 'Paramecia', haki: ['Armamento'], bounty: 320_000_000, height: 174, origin: 'South Blue', firstArc: opArc('Sabaody') },
  'ivankov': { gender: 'Outro', affiliation: OP_REV, fruit: 'Paramecia', haki: ['Armamento', 'Observação'], bounty: 0, height: 449, origin: 'Grand Line', firstArc: opArc('Impel Down') },
  'emporio ivankov': { gender: 'Outro', affiliation: OP_REV, fruit: 'Paramecia', haki: ['Armamento', 'Observação'], bounty: 0, height: 449, origin: 'Grand Line', firstArc: opArc('Impel Down') },
  'perona': { gender: 'Mulher', affiliation: ['Piratas Thriller Bark'], fruit: 'Paramecia', haki: ['Nenhum'], bounty: 0, height: 160, origin: 'West Blue', firstArc: opArc('Thriller Bark') },
  'gecko moria': { gender: 'Homem', affiliation: ['Piratas Thriller Bark'], fruit: 'Paramecia', haki: ['Nenhum'], bounty: 320_000_000, height: 692, origin: 'West Blue', firstArc: opArc('Thriller Bark') },
  'carrot': { gender: 'Mulher', affiliation: ['Tribo Mink'], fruit: 'Nenhuma', haki: ['Nenhum'], bounty: 0, height: 161, origin: 'Grand Line', firstArc: opArc('Zou') },
  'shirahoshi': { gender: 'Mulher', affiliation: ['Ilha dos Tritões'], fruit: 'Nenhuma', haki: ['Nenhum'], bounty: 0, height: 1187, origin: 'Ilha dos Tritões', firstArc: opArc('Ilha dos Tritões') }
};

const POKEMON_TYPE_PT = {
  normal: 'Normal',
  fire: 'Fogo',
  water: 'Água',
  grass: 'Planta',
  electric: 'Elétrico',
  ice: 'Gelo',
  fighting: 'Lutador',
  poison: 'Venenoso',
  ground: 'Terra',
  flying: 'Voador',
  psychic: 'Psíquico',
  bug: 'Inseto',
  rock: 'Pedra',
  ghost: 'Fantasma',
  dragon: 'Dragão',
  dark: 'Sombrio',
  steel: 'Aço',
  fairy: 'Fada'
};

const POKEMON_COLOR_PT = {
  black: 'Preto',
  blue: 'Azul',
  brown: 'Marrom',
  gray: 'Cinza',
  green: 'Verde',
  pink: 'Rosa',
  purple: 'Roxo',
  red: 'Vermelho',
  white: 'Branco',
  yellow: 'Amarelo'
};

const POKEMON_HABITAT_PT = {
  grassland: 'Planície',
  mountain: 'Montanha',
  'waters-edge': 'Margem',
  forest: 'Floresta',
  'rough-terrain': 'Terreno Áspero',
  cave: 'Caverna',
  urban: 'Urbano',
  sea: 'Mar',
  rare: 'Raro'
};

const DB_RACE_PT = {
  saiyan: 'Saiyajin',
  human: 'Humano',
  namekian: 'Namekuseijin',
  'frieza race': 'Raça do Freeza',
  majin: 'Majin',
  android: 'Androide',
  god: 'Deus',
  angel: 'Anjo',
  'nucleico benigno': 'Kaiohshin',
  nucleico: 'Demônio',
  'jiren race': 'Raça do Jiren',
  unknown: 'Desconhecido'
};

const DB_AFFILIATION_PT = {
  'z fighter': 'Guerreiros Z',
  'red ribbon army': 'Exército Red Ribbon',
  'army of frieza': 'Exército do Freeza',
  freelancer: 'Independente',
  'assistant of vermoud': 'Universo 11',
  'assistant of beerus': 'Anjo / Destruidor',
  'pride troopers': 'Tropa do Orgulho',
  villian: 'Vilão',
  villain: 'Vilão',
  other: 'Outro'
};

const DB_PLANET_PT = {
  tierra: 'Terra',
  earth: 'Terra',
  vegeta: 'Planeta Vegeta',
  'planet vegeta': 'Planeta Vegeta',
  namek: 'Namekusei',
  'freezer no 79': 'Freeza 79',
  'planeta de bills': 'Planeta Beerus',
  'planeta del kaio del norte': 'Planeta Kaioh',
  'planeta sagrado de los kaios': 'Planeta Kaioshin',
  'planeta sadala': 'Planeta Sadala',
  'nucleo del mundo': 'Núcleo do Mundo',
  'universo 11': 'Universo 11',
  'templo de zeno': 'Templo de Zeno',
  'planeta yardrat': 'Yardrat',
  'planeta kanassa': 'Kanassa',
  'planeta cereal': 'Cereal',
  'otro mundo': 'Outro Mundo',
  desconocido: 'Desconhecido',
  'planeta vegeta (universo 7)': 'Planeta Vegeta'
};

const GENRE_PT = {
  Action: 'Ação',
  Adventure: 'Aventura',
  Comedy: 'Comédia',
  Drama: 'Drama',
  Ecchi: 'Ecchi',
  Fantasy: 'Fantasia',
  Horror: 'Terror',
  'Mahou Shoujo': 'Mahou Shoujo',
  Mecha: 'Mecha',
  Music: 'Música',
  Mystery: 'Mistério',
  Psychological: 'Psicológico',
  Romance: 'Romance',
  'Sci-Fi': 'Ficção',
  'Slice of Life': 'Slice of Life',
  Sports: 'Esportes',
  Supernatural: 'Sobrenatural',
  Thriller: 'Suspense'
};

const GENDER_PT = {
  male: 'Homem',
  female: 'Mulher',
  other: 'Outro',
  unknown: 'Desconhecido',
  genderless: 'Sem gênero'
};

const STATUS_PT = {
  alive: 'Vivo',
  vivant: 'Vivo',
  deceased: 'Morto',
  dead: 'Morto',
  mort: 'Morto',
  incapacitated: 'Incapacitado',
  unknown: 'Desconhecido'
};

const AOT_ENRICHMENT = {
  'eren yeager': { gender: 'Homem', status: 'Morto', regiment: ['Reconhecimento'], titan: ['Titã de Ataque', 'Titã Fundador', 'Martelo de Guerra'], height: 183, age: 19 },
  'mikasa ackerman': { gender: 'Mulher', status: 'Vivo', regiment: ['Reconhecimento'], titan: ['Humano (Ackerman)'], height: 176, age: 19 },
  'armin arlert': { gender: 'Homem', status: 'Vivo', regiment: ['Reconhecimento'], titan: ['Titã Colossal'], height: 168, age: 19 },
  'armin arlelt': { gender: 'Homem', status: 'Vivo', regiment: ['Reconhecimento'], titan: ['Titã Colossal'], height: 168, age: 19 },
  'levi': { gender: 'Homem', status: 'Vivo', regiment: ['Reconhecimento'], titan: ['Humano (Ackerman)'], height: 160, age: 34 },
  'levi ackerman': { gender: 'Homem', status: 'Vivo', regiment: ['Reconhecimento'], titan: ['Humano (Ackerman)'], height: 160, age: 34 },
  'hange zoe': { gender: 'Outro', status: 'Morto', regiment: ['Reconhecimento'], titan: ['Humano'], height: 170, age: 35 },
  'hanji zoe': { gender: 'Outro', status: 'Morto', regiment: ['Reconhecimento'], titan: ['Humano'], height: 170, age: 35 },
  'erwin smith': { gender: 'Homem', status: 'Morto', regiment: ['Reconhecimento'], titan: ['Humano'], height: 188, age: 38 },
  'reiner braun': { gender: 'Homem', status: 'Vivo', regiment: ['Marley', 'Reconhecimento'], titan: ['Titã Blindado'], height: 188, age: 21 },
  'bertholdt hoover': { gender: 'Homem', status: 'Morto', regiment: ['Marley', 'Reconhecimento'], titan: ['Titã Colossal'], height: 192, age: 16 },
  'annie leonhart': { gender: 'Mulher', status: 'Vivo', regiment: ['Polícia Militar', 'Marley'], titan: ['Titã Fêmea'], height: 153, age: 20 },
  'jean kirschtein': { gender: 'Homem', status: 'Vivo', regiment: ['Reconhecimento'], titan: ['Humano'], height: 190, age: 19 },
  'connie springer': { gender: 'Homem', status: 'Vivo', regiment: ['Reconhecimento'], titan: ['Humano'], height: 180, age: 19 },
  'sasha braus': { gender: 'Mulher', status: 'Morto', regiment: ['Reconhecimento'], titan: ['Humano'], height: 171, age: 20 },
  'historia reiss': { gender: 'Mulher', status: 'Vivo', regiment: ['Realeza', 'Reconhecimento'], titan: ['Humano'], height: 145, age: 19 },
  'ymir': { gender: 'Mulher', status: 'Morto', regiment: ['Reconhecimento'], titan: ['Titã Mandíbula'], height: 172, age: 17 },
  'zeke yeager': { gender: 'Homem', status: 'Morto', regiment: ['Marley'], titan: ['Titã Bestial'], height: 183, age: 29 },
  'pieck finger': { gender: 'Mulher', status: 'Vivo', regiment: ['Marley'], titan: ['Titã Carroça'], height: 155, age: 22 },
  'porco galliard': { gender: 'Homem', status: 'Morto', regiment: ['Marley'], titan: ['Titã Mandíbula'], height: 175, age: 21 },
  'falco grice': { gender: 'Homem', status: 'Vivo', regiment: ['Marley'], titan: ['Titã Mandíbula'], height: 145, age: 12 },
  'gabi braun': { gender: 'Mulher', status: 'Vivo', regiment: ['Marley'], titan: ['Humano'], height: 138, age: 12 },
  'grisha yeager': { gender: 'Homem', status: 'Morto', regiment: ['Eldia'], titan: ['Titã de Ataque', 'Titã Fundador'], height: 182, age: 39 },
  'kenny ackerman': { gender: 'Homem', status: 'Morto', regiment: ['Polícia Militar'], titan: ['Humano (Ackerman)'], height: 190, age: 50 },
  'floch forster': { gender: 'Homem', status: 'Morto', regiment: ['Yeageristas', 'Reconhecimento'], titan: ['Humano'], height: 175, age: 19 },
  'yelena': { gender: 'Mulher', status: 'Vivo', regiment: ['Yeageristas'], titan: ['Humano'], height: 202, age: 26 },
  'onyankopon': { gender: 'Homem', status: 'Vivo', regiment: ['Reconhecimento'], titan: ['Humano'], height: 178, age: 28 },
  'marco bott': { gender: 'Homem', status: 'Morto', regiment: ['Cadetes'], titan: ['Humano'], height: 178, age: 16 },
  'dot pixis': { gender: 'Homem', status: 'Morto', regiment: ['Guarnição'], titan: ['Humano'], height: 180, age: 65 },
  'hannes': { gender: 'Homem', status: 'Morto', regiment: ['Guarnição'], titan: ['Humano'], height: 190, age: 40 },
  'lara tybur': { gender: 'Mulher', status: 'Morto', regiment: ['Marley'], titan: ['Martelo de Guerra'], height: 172, age: 28 },
  'eren kruger': { gender: 'Homem', status: 'Morto', regiment: ['Marley', 'Eldia'], titan: ['Titã de Ataque'], height: 182, age: 37 },
  'ymir fritz': { gender: 'Mulher', status: 'Morto', regiment: ['Eldia'], titan: ['Titã Fundador'], height: 160, age: 25 },
  'petra ral': { gender: 'Mulher', status: 'Morto', regiment: ['Reconhecimento'], titan: ['Humano'], height: 158, age: 22 },
  'colt grice': { gender: 'Homem', status: 'Morto', regiment: ['Marley'], titan: ['Humano'], height: 179, age: 19 }
};

const MHA_ENRICHMENT = {
  'izuku midoriya': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 166, age: 16, status: 'Vivo' },
  'katsuki bakugou': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 172, age: 16, status: 'Vivo' },
  'katsuki bakugo': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 172, age: 16, status: 'Vivo' },
  'shouto todoroki': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 176, age: 16, status: 'Vivo' },
  'shoto todoroki': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 176, age: 16, status: 'Vivo' },
  'ochako uraraka': { gender: 'Mulher', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 156, age: 16, status: 'Vivo' },
  'tenya iida': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Mutante', height: 179, age: 16, status: 'Vivo' },
  'eijirou kirishima': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Transformação', height: 170, age: 16, status: 'Vivo' },
  'eijiro kirishima': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Transformação', height: 170, age: 16, status: 'Vivo' },
  'denki kaminari': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 168, age: 16, status: 'Vivo' },
  'tsuyu asui': { gender: 'Mulher', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Mutante', height: 150, age: 16, status: 'Vivo' },
  'momo yaoyorozu': { gender: 'Mulher', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 173, age: 16, status: 'Vivo' },
  'fumikage tokoyami': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Mutante', height: 158, age: 16, status: 'Vivo' },
  'mina ashido': { gender: 'Mulher', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 159, age: 16, status: 'Vivo' },
  'kyouka jirou': { gender: 'Mulher', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Mutante', height: 154, age: 16, status: 'Vivo' },
  'hanta sero': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Mutante', height: 177, age: 16, status: 'Vivo' },
  'toshinori yagi': { gender: 'Homem', affiliation: ['U.A.', 'Heróis Pro'], quirkType: 'Emissor', height: 220, age: 50, status: 'Vivo' },
  'all might': { gender: 'Homem', affiliation: ['U.A.', 'Heróis Pro'], quirkType: 'Emissor', height: 220, age: 50, status: 'Vivo' },
  'shouta aizawa': { gender: 'Homem', affiliation: ['U.A.', 'Heróis Pro'], quirkType: 'Emissor', height: 183, age: 31, status: 'Vivo' },
  'shota aizawa': { gender: 'Homem', affiliation: ['U.A.', 'Heróis Pro'], quirkType: 'Emissor', height: 183, age: 31, status: 'Vivo' },
  'enji todoroki': { gender: 'Homem', affiliation: ['Heróis Pro'], quirkType: 'Emissor', height: 195, age: 46, status: 'Vivo' },
  'endeavor': { gender: 'Homem', affiliation: ['Heróis Pro'], quirkType: 'Emissor', height: 195, age: 46, status: 'Vivo' },
  'keigo takami': { gender: 'Homem', affiliation: ['Heróis Pro'], quirkType: 'Mutante', height: 172, age: 23, status: 'Vivo' },
  'hawks': { gender: 'Homem', affiliation: ['Heróis Pro'], quirkType: 'Mutante', height: 172, age: 23, status: 'Vivo' },
  'rumi usagiyama': { gender: 'Mulher', affiliation: ['Heróis Pro'], quirkType: 'Mutante', height: 159, age: 27, status: 'Vivo' },
  'mirio togata': { gender: 'Homem', affiliation: ['U.A.', 'Big 3'], quirkType: 'Transformação', height: 181, age: 18, status: 'Vivo' },
  'nejire hadou': { gender: 'Mulher', affiliation: ['U.A.', 'Big 3'], quirkType: 'Emissor', height: 164, age: 18, status: 'Vivo' },
  'tamaki amajiki': { gender: 'Homem', affiliation: ['U.A.', 'Big 3'], quirkType: 'Transformação', height: 177, age: 18, status: 'Vivo' },
  'hitoshi shinsou': { gender: 'Homem', affiliation: ['U.A.'], quirkType: 'Emissor', height: 177, age: 16, status: 'Vivo' },
  'mei hatsume': { gender: 'Mulher', affiliation: ['U.A.'], quirkType: 'Mutante', height: 157, age: 16, status: 'Vivo' },
  'tomura shigaraki': { gender: 'Homem', affiliation: ['Liga dos Vilões'], quirkType: 'Emissor', height: 175, age: 21, status: 'Morto' },
  'dabi': { gender: 'Homem', affiliation: ['Liga dos Vilões'], quirkType: 'Emissor', height: 176, age: 24, status: 'Vivo' },
  'himiko toga': { gender: 'Mulher', affiliation: ['Liga dos Vilões'], quirkType: 'Transformação', height: 157, age: 17, status: 'Morto' },
  'jin bubaigawara': { gender: 'Homem', affiliation: ['Liga dos Vilões'], quirkType: 'Emissor', height: 178, age: 31, status: 'Morto' },
  'all for one': { gender: 'Homem', affiliation: ['Liga dos Vilões'], quirkType: 'Emissor', height: 225, age: 100, status: 'Morto' },
  'kai chisaki': { gender: 'Homem', affiliation: ['Shie Hassaikai'], quirkType: 'Emissor', height: 179, age: 28, status: 'Vivo' },
  'chizome akaguro': { gender: 'Homem', affiliation: ['Vilões'], quirkType: 'Emissor', height: 182, age: 31, status: 'Morto' },
  'neito monoma': { gender: 'Homem', affiliation: ['U.A.'], quirkType: 'Emissor', height: 170, age: 16, status: 'Vivo' },
  'kurogiri': { gender: 'Homem', affiliation: ['Liga dos Vilões'], quirkType: 'Emissor', height: 180, age: 30, status: 'Vivo' },
  'hizashi yamada': { gender: 'Homem', affiliation: ['U.A.', 'Heróis Pro'], quirkType: 'Emissor', height: 185, age: 31, status: 'Vivo' },
  'yuuga aoyama': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 168, age: 16, status: 'Vivo' },
  'yuga aoyama': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 168, age: 16, status: 'Vivo' },
  'tooru hagakure': { gender: 'Mulher', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Mutante', height: 152, age: 16, status: 'Vivo' },
  'toru hagakure': { gender: 'Mulher', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Mutante', height: 152, age: 16, status: 'Vivo' },
  'mashirao ojiro': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Mutante', height: 169, age: 16, status: 'Vivo' },
  'rikido sato': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 185, age: 16, status: 'Vivo' },
  'koji koda': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Emissor', height: 186, age: 16, status: 'Vivo' },
  'mezou shouji': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Mutante', height: 187, age: 16, status: 'Vivo' },
  'mezo shoji': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Mutante', height: 187, age: 16, status: 'Vivo' },
  'minoru mineta': { gender: 'Homem', affiliation: ['U.A.', 'Turma 1-A'], quirkType: 'Mutante', height: 108, age: 16, status: 'Vivo' }
};

const DEMONSLAYER_STYLE_MAP = {
  'tanjiro kamado': { affiliation: 'Esquadrão', style: ['Respiração da Água', 'Respiração do Sol'] },
  'nezuko kamado': { affiliation: 'Esquadrão', style: ['Arte Demoníaca'] },
  'zenitsu agatsuma': { affiliation: 'Esquadrão', style: ['Respiração do Trovão'] },
  'inosuke hashibira': { affiliation: 'Esquadrão', style: ['Respiração da Fera'] },
  'giyu tomioka': { affiliation: 'Hashira', style: ['Respiração da Água'] },
  'shinobu kocho': { affiliation: 'Hashira', style: ['Respiração do Inseto'] },
  'kyojuro rengoku': { affiliation: 'Hashira', style: ['Respiração das Chamas'] },
  'tengen uzui': { affiliation: 'Hashira', style: ['Respiração do Som'] },
  'mitsuri kanroji': { affiliation: 'Hashira', style: ['Respiração do Amor'] },
  'muichiro tokito': { affiliation: 'Hashira', style: ['Respiração da Névoa'] },
  'obanai iguro': { affiliation: 'Hashira', style: ['Respiração da Serpente'] },
  'sanemi shinazugawa': { affiliation: 'Hashira', style: ['Respiração do Vento'] },
  'gyomei himejima': { affiliation: 'Hashira', style: ['Respiração da Pedra'] },
  'kanao tsuyuri': { affiliation: 'Esquadrão', style: ['Respiração da Flor'] },
  'genya shinazugawa': { affiliation: 'Esquadrão', style: ['Armas / Oni'] },
  'sakonji urokodaki': { affiliation: 'Ex-Hashira', style: ['Respiração da Água'] },
  'sabito': { affiliation: 'Esquadrão', style: ['Respiração da Água'] },
  'makomo': { affiliation: 'Esquadrão', style: ['Respiração da Água'] },
  'kanae kocho': { affiliation: 'Hashira', style: ['Respiração da Flor'] },
  'kagaya ubuyashiki': { affiliation: 'Esquadrão', style: ['Líder'] },
  'muzan kibutsuji': { affiliation: 'Luas / Onis', style: ['Arte Demoníaca'] },
  'kokushibo': { affiliation: 'Lua Superior', style: ['Respiração da Lua', 'Arte Demoníaca'] },
  'doma': { affiliation: 'Lua Superior', style: ['Arte Demoníaca'] },
  'akaza': { affiliation: 'Lua Superior', style: ['Arte Demoníaca'] },
  'hantengu': { affiliation: 'Lua Superior', style: ['Arte Demoníaca'] },
  'gyokko': { affiliation: 'Lua Superior', style: ['Arte Demoníaca'] },
  'gyutaro': { affiliation: 'Lua Superior', style: ['Arte Demoníaca'] },
  'daki': { affiliation: 'Lua Superior', style: ['Arte Demoníaca'] },
  'enmu': { affiliation: 'Lua Inferior', style: ['Arte Demoníaca'] },
  'rui': { affiliation: 'Lua Inferior', style: ['Arte Demoníaca'] },
  'kaigaku': { affiliation: 'Lua Superior', style: ['Respiração do Trovão', 'Arte Demoníaca'] },
  'nakime': { affiliation: 'Lua Superior', style: ['Arte Demoníaca'] },
  'tamayo': { affiliation: 'Oni Aliado', style: ['Arte Demoníaca'] },
  'yushiro': { affiliation: 'Oni Aliado', style: ['Arte Demoníaca'] },
  'yoriichi tsugikuni': { affiliation: 'Esquadrão', style: ['Respiração do Sol'] },
  'susamaru': { affiliation: 'Oni', style: ['Arte Demoníaca'] },
  'yahaba': { affiliation: 'Oni', style: ['Arte Demoníaca'] },
  'kyogai': { affiliation: 'Oni', style: ['Arte Demoníaca'] },
  'hotaru haganezuka': { affiliation: 'Ferreiros', style: ['Artesão'] }
};

const BLACKCLOVER_ENRICHMENT = {
  'asta': { gender: 'Homem', squad: ['Touros Negros'], magic: 'Anti-Magia', kingdom: 'Clover', grimoire: '5 Folhas', height: 155, age: 18 },
  'yuno': { gender: 'Homem', squad: ['Alvorecer Dourado'], magic: 'Vento', kingdom: 'Clover', grimoire: '4 Folhas', height: 172, age: 18 },
  'yuno grinberryall': { gender: 'Homem', squad: ['Alvorecer Dourado'], magic: 'Vento', kingdom: 'Clover', grimoire: '4 Folhas', height: 172, age: 18 },
  'noelle silva': { gender: 'Mulher', squad: ['Touros Negros'], magic: 'Água', kingdom: 'Clover', grimoire: '3 Folhas', height: 161, age: 18 },
  'yami sukehiro': { gender: 'Homem', squad: ['Touros Negros'], magic: 'Escuridão', kingdom: 'Hino', grimoire: '3 Folhas', height: 183, age: 29 },
  'nacht faust': { gender: 'Homem', squad: ['Touros Negros'], magic: 'Sombras', kingdom: 'Clover', grimoire: '3 Folhas', height: 180, age: 29 },
  'magna swing': { gender: 'Homem', squad: ['Touros Negros'], magic: 'Fogo', kingdom: 'Clover', grimoire: '3 Folhas', height: 169, age: 19 },
  'luck voltia': { gender: 'Homem', squad: ['Touros Negros'], magic: 'Raio', kingdom: 'Clover', grimoire: '3 Folhas', height: 167, age: 19 },
  'vanessa enoteca': { gender: 'Mulher', squad: ['Touros Negros'], magic: 'Fios', kingdom: 'Clover', grimoire: '3 Folhas', height: 170, age: 25 },
  'finral roulacase': { gender: 'Homem', squad: ['Touros Negros'], magic: 'Espacial', kingdom: 'Clover', grimoire: '3 Folhas', height: 173, age: 22 },
  'gauche adlai': { gender: 'Homem', squad: ['Touros Negros'], magic: 'Espelho', kingdom: 'Clover', grimoire: '3 Folhas', height: 181, age: 20 },
  'charmy pappitson': { gender: 'Mulher', squad: ['Touros Negros'], magic: 'Algodão', kingdom: 'Clover', grimoire: '3 Folhas', height: 142, age: 20 },
  'grey': { gender: 'Mulher', squad: ['Touros Negros'], magic: 'Transmutação', kingdom: 'Clover', grimoire: '3 Folhas', height: 158, age: 25 },
  'gordon agrippa': { gender: 'Homem', squad: ['Touros Negros'], magic: 'Veneno', kingdom: 'Clover', grimoire: '3 Folhas', height: 179, age: 27 },
  'zora ideale': { gender: 'Homem', squad: ['Touros Negros'], magic: 'Cinzas', kingdom: 'Clover', grimoire: '3 Folhas', height: 176, age: 26 },
  'secre swallowtail': { gender: 'Mulher', squad: ['Touros Negros'], magic: 'Selamento', kingdom: 'Clover', grimoire: '3 Folhas', height: 153, age: 17 },
  'nero': { gender: 'Mulher', squad: ['Touros Negros'], magic: 'Selamento', kingdom: 'Clover', grimoire: '3 Folhas', height: 153, age: 17 },
  'henry legolant': { gender: 'Homem', squad: ['Touros Negros'], magic: 'Recombinação', kingdom: 'Clover', grimoire: '3 Folhas', height: 170, age: 27 },
  'julius novachrono': { gender: 'Homem', squad: ['Rei Mago'], magic: 'Tempo', kingdom: 'Clover', grimoire: 'Sem capa', height: 180, age: 42 },
  'william vangeance': { gender: 'Homem', squad: ['Alvorecer Dourado'], magic: 'Árvore Mundial', kingdom: 'Clover', grimoire: '3 Folhas', height: 186, age: 27 },
  'langris vaude': { gender: 'Homem', squad: ['Alvorecer Dourado'], magic: 'Espacial', kingdom: 'Clover', grimoire: '3 Folhas', height: 169, age: 21 },
  'mimosa vermillion': { gender: 'Mulher', squad: ['Alvorecer Dourado'], magic: 'Planta', kingdom: 'Clover', grimoire: '3 Folhas', height: 158, age: 18 },
  'klaus lunettes': { gender: 'Homem', squad: ['Alvorecer Dourado'], magic: 'Aço', kingdom: 'Clover', grimoire: '3 Folhas', height: 185, age: 19 },
  'fuegoleon vermillion': { gender: 'Homem', squad: ['Reis Leões Carmesim'], magic: 'Fogo', kingdom: 'Clover', grimoire: '3 Folhas', height: 186, age: 31 },
  'mereoleona vermillion': { gender: 'Mulher', squad: ['Reis Leões Carmesim'], magic: 'Fogo', kingdom: 'Clover', grimoire: '3 Folhas', height: 177, age: 33 },
  'leopold vermillion': { gender: 'Homem', squad: ['Reis Leões Carmesim'], magic: 'Fogo', kingdom: 'Clover', grimoire: '3 Folhas', height: 165, age: 17 },
  'nozel silva': { gender: 'Homem', squad: ['Águias de Prata'], magic: 'Mercúrio', kingdom: 'Clover', grimoire: '3 Folhas', height: 182, age: 30 },
  'charlotte roselei': { gender: 'Mulher', squad: ['Rosa Azul'], magic: 'Espinhos', kingdom: 'Clover', grimoire: '3 Folhas', height: 171, age: 28 },
  'jack the ripper': { gender: 'Homem', squad: ['Louva-a-Deus Verdes'], magic: 'Corte', kingdom: 'Clover', grimoire: '3 Folhas', height: 197, age: 29 },
  'rill boismortier': { gender: 'Homem', squad: ['Cervos Ciano'], magic: 'Pintura', kingdom: 'Clover', grimoire: '3 Folhas', height: 168, age: 20 },
  'dorothy unsworth': { gender: 'Mulher', squad: ['Pavões Coral'], magic: 'Sonho', kingdom: 'Clover', grimoire: '3 Folhas', height: 160, age: 28 },
  'licht': { gender: 'Homem', squad: ['Elfos'], magic: 'Espada', kingdom: 'Clover', grimoire: '4 Folhas', height: 178, age: 25 },
  'patry': { gender: 'Homem', squad: ['Olho do Sol da Meia-Noite', 'Elfos'], magic: 'Luz', kingdom: 'Clover', grimoire: '4 Folhas', height: 172, age: 25 },
  'patolli': { gender: 'Homem', squad: ['Olho do Sol da Meia-Noite', 'Elfos'], magic: 'Luz', kingdom: 'Clover', grimoire: '4 Folhas', height: 172, age: 25 },
  'dante zogratis': { gender: 'Homem', squad: ['Tríade Negra'], magic: 'Gravidade', kingdom: 'Spade', grimoire: 'Espada', height: 190, age: 40 },
  'vanica zogratis': { gender: 'Mulher', squad: ['Tríade Negra'], magic: 'Sangue', kingdom: 'Spade', grimoire: 'Espada', height: 172, age: 30 },
  'zenon zogratis': { gender: 'Homem', squad: ['Tríade Negra'], magic: 'Osso', kingdom: 'Spade', grimoire: 'Espada', height: 185, age: 32 },
  'mars': { gender: 'Homem', squad: ['Generais Brilhantes'], magic: 'Cristal', kingdom: 'Diamond', grimoire: 'Losango', height: 181, age: 20 },
  'lolopechka': { gender: 'Mulher', squad: ['Realeza'], magic: 'Água', kingdom: 'Heart', grimoire: 'Coração', height: 160, age: 21 },
  'gaja': { gender: 'Homem', squad: ['Guardiões Espirituais'], magic: 'Raio', kingdom: 'Heart', grimoire: 'Coração', height: 186, age: 32 },
  'gadja': { gender: 'Homem', squad: ['Guardiões Espirituais'], magic: 'Raio', kingdom: 'Heart', grimoire: 'Coração', height: 186, age: 32 },
  'liebe': { gender: 'Homem', squad: ['Touros Negros'], magic: 'Anti-Magia', kingdom: 'Submundo', grimoire: '5 Folhas', height: 155, age: 18 }
};

const GENERAL_ANIME_SOURCES = [
  { id: 97940, name: 'Black Clover', year: 2017 },
  { id: 11061, name: 'Hunter x Hunter', year: 2011 },
  { id: 113415, name: 'Jujutsu Kaisen', year: 2020 },
  { id: 269, name: 'Bleach', year: 2004 },
  { id: 5114, name: 'Fullmetal Alchemist', year: 2009 },
  { id: 1535, name: 'Death Note', year: 2006 },
  { id: 127230, name: 'Chainsaw Man', year: 2022 },
  { id: 140960, name: 'Spy x Family', year: 2022 }
];

const NARUTO_NATURE_PT = {
  fire: 'Fogo',
  wind: 'Vento',
  lightning: 'Raio',
  earth: 'Terra',
  water: 'Água',
  yin: 'Yin',
  yang: 'Yang',
  'yin yang': 'Yin-Yang',
  wood: 'Madeira',
  ice: 'Gelo',
  lava: 'Lava',
  magnet: 'Magnetismo',
  boil: 'Fervura',
  dust: 'Poeira',
  storm: 'Tempestade',
  scorch: 'Calor',
  explosion: 'Explosão',
  crystal: 'Cristal',
  blaze: 'Chama Negra',
  steel: 'Aço',
  swift: 'Rapidez',
  typhoon: 'Tufão'
};

const NARUTO_ARC_ORDER = [
  'País das Ondas',
  'Exames Chūnin',
  'Esmagamento de Konoha',
  'Busca por Tsunade',
  'Resgate do Sasuke',
  'Resgate do Kazekage',
  'Ponte Tenchi',
  'Hidan e Kakuzu',
  'Itachi e Jiraiya',
  'Invasão de Pain',
  'Cúpula dos 5 Kages',
  '4ª Guerra Ninja',
  'Boruto'
];

function narutoArc(label) {
  const idx = NARUTO_ARC_ORDER.indexOf(label);
  return { rank: idx >= 0 ? idx + 1 : 1, label };
}

function debutToNarutoArc(debut) {
  if (!debut || typeof debut !== 'object') return null;
  const manga = String(debut.manga || '');
  const anime = String(debut.anime || '');

  if (/boruto/i.test(manga) || /boruto/i.test(anime)) {
    return narutoArc('Boruto');
  }

  const mCh = manga.match(/Chapter\s*#?(\d+)/i);
  if (mCh) {
    const ch = Number(mCh[1]);
    if (ch <= 33) return narutoArc('País das Ondas');
    if (ch <= 115) return narutoArc('Exames Chūnin');
    if (ch <= 138) return narutoArc('Esmagamento de Konoha');
    if (ch <= 171) return narutoArc('Busca por Tsunade');
    if (ch <= 238) return narutoArc('Resgate do Sasuke');
    if (ch <= 281) return narutoArc('Resgate do Kazekage');
    if (ch <= 310) return narutoArc('Ponte Tenchi');
    if (ch <= 342) return narutoArc('Hidan e Kakuzu');
    if (ch <= 412) return narutoArc('Itachi e Jiraiya');
    if (ch <= 452) return narutoArc('Invasão de Pain');
    if (ch <= 483) return narutoArc('Cúpula dos 5 Kages');
    if (ch <= 700) return narutoArc('4ª Guerra Ninja');
    return narutoArc('Boruto');
  }

  const mEp = anime.match(/Shipp[ūu]den\s*Episode\s*#?(\d+)/i);
  if (mEp) {
    const ep = Number(mEp[1]);
    if (ep <= 32) return narutoArc('Resgate do Kazekage');
    if (ep <= 53) return narutoArc('Ponte Tenchi');
    if (ep <= 88) return narutoArc('Hidan e Kakuzu');
    if (ep <= 151) return narutoArc('Itachi e Jiraiya');
    if (ep <= 175) return narutoArc('Invasão de Pain');
    if (ep <= 214) return narutoArc('Cúpula dos 5 Kages');
    return narutoArc('4ª Guerra Ninja');
  }

  const mOrig = anime.match(/Naruto\s*Episode\s*#?(\d+)/i);
  if (mOrig) {
    const ep = Number(mOrig[1]);
    if (ep <= 19) return narutoArc('País das Ondas');
    if (ep <= 67) return narutoArc('Exames Chūnin');
    if (ep <= 80) return narutoArc('Esmagamento de Konoha');
    if (ep <= 100) return narutoArc('Busca por Tsunade');
    return narutoArc('Resgate do Sasuke');
  }

  return null;
}

module.exports = {
  DLE_THEMES,
  DLE_THEME_MAP,
  ONEPIECE_ARC_ORDER,
  ONEPIECE_ENRICHMENT,
  chapterToOnePieceArc,
  OP_AFFILIATION_PT,
  OP_RACE_PT,
  NARUTO_NATURE_PT,
  NARUTO_ARC_ORDER,
  debutToNarutoArc,
  POKEMON_TYPE_PT,
  POKEMON_COLOR_PT,
  POKEMON_HABITAT_PT,
  DB_RACE_PT,
  DB_AFFILIATION_PT,
  DB_PLANET_PT,
  GENRE_PT,
  GENDER_PT,
  STATUS_PT,
  AOT_ENRICHMENT,
  MHA_ENRICHMENT,
  BLACKCLOVER_ENRICHMENT,
  DEMONSLAYER_STYLE_MAP,
  GENERAL_ANIME_SOURCES
};
