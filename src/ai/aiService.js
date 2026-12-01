const { GoogleGenAI } = require("@google/genai");

if (!process.env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY topilmadi");
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const CATEGORIES = [
  "uzbekistan",
  "world",
  "politics",
  "technology",
  "business",
  "sport",
  "science",
  "other"
];

async function generateNewsContent(news) {
  const languages = {
    uz: "O'zbek tili",
    ru: "Rus tili",
    en: "Ingliz tili",
    other: "Aniqlanmagan til"
  };

  const originalLanguage =
    languages[news.originalLanguage] || languages.other;

  const sourceCandidates = [
    news.originalText,
    news.content?.en?.summary
  ]
    .filter(value => typeof value === "string")
    .map(value => value.trim())
    .sort((a, b) => b.length - a.length);

  const sourceText = sourceCandidates[0] || "";

  if (sourceText.length < 80) {
    throw new Error("Asl yangilik matni yetarli emas (kamida 80 belgi kerak)");
  }

  const prompt = `
Sen LV NEWS xalqaro axborot agentligining professional muharririsan.

VAZIFA:
Yangilikni o'zbek, rus va ingliz tillarida professional tarzda tayyorla.

MANBA MA'LUMOTLARI:
Nashr: ${news.source}
Manba mamlakati: ${news.sourceCountry || news.country || "Noma'lum"}
Mintaqa: ${news.region || "Noma'lum"}
Asl til: ${originalLanguage}

ASL SARLAVHA:
${news.title}

ASL YANGILIK MATNI:
${sourceText}

ENG MUHIM QOIDALAR:

1. Faqat berilgan sarlavha va matndagi faktlardan foydalan.
2. Asl matnda bo'lmagan sana, raqam, ism, joy, sabab yoki iqtibosni qo'shma.
3. Matn qisqa bo'lsa, uni o'zboshimchalik bilan kengaytirma.
4. Matnda faqat bitta gap bo'lsa, xulosani ham shunga mos qisqa yoz.
5. Sarlavhadagi muhim tafsilotlarni tarjimada yo'qotma.
6. Shaxslar, tashkilotlar, davlatlar va joy nomlarini to'g'ri yoz.
7. Noaniq ma'lumotlarni aniq fakt sifatida ko'rsatma.
8. Har bir tilda tabiiy, grammatik jihatdan to'g'ri jurnalistik uslubdan foydalan.
9. Uchala tildagi sarlavha bir xil mazmunni ifodalashi kerak.
10. Xulosalar odatda 2-3 gapdan iborat bo'lsin, lekin asl ma'lumot yetarli bo'lmasa qisqaroq yoz.
11. Siyosiy va diniy mavzularda betaraf bo'l.
12. Manba mamlakati voqea sodir bo'lgan mamlakat degani emas.

KATEGORIYA TANLASH:

- uzbekistan: voqea O'zbekistonda sodir bo'lsa yoki asosiy mavzu O'zbekiston bo'lsa.
- politics: siyosat, saylov, hukumat, diplomatiya va qonunchilik.
- technology: texnologiya, IT, sun'iy intellekt va raqamli mahsulotlar.
- business: iqtisodiyot, kompaniyalar, moliya va biznes.
- sport: futbol va boshqa sport musobaqalari.
- science: ilm-fan, tadqiqot, tibbiyotga oid ilmiy kashfiyotlar va kosmos.
- world: boshqa xalqaro voqealar.
- other: yuqoridagi toifalarga mos kelmaydigan mavzular.

MUHIM:
Uzbekistan manbasidan kelgan har bir xabar avtomatik ravishda
uzbekistan kategoriyasiga kirmaydi.

TARJIMA SIFATI:

O'ZBEK TILI:
- Tabiiy va adabiy o'zbek tilida yoz.
- Imlo va grammatikani tekshir.
- Keraksiz ruscha yoki inglizcha so'zlarni ishlatma.
- Ismlar va xalqaro nomlarni to'g'ri saqla.

RUS TILI:
- Adabiy rus tilidan foydalan.
- Gap tuzilishi va kelishiklarni tekshir.
- Ismlar va tashkilotlar nomini to'g'ri yoz.

INGLIZ TILI:
- Tabiiy professional ingliz tilidan foydalan.
- Asl sarlavhadagi ma'noni va tafsilotlarni saqla.
- Rasmiy nomlarni buzma.

MAXSUS LUG'AT:
- English "fans" = o'zbekcha "muxlislar", ruscha "болельщики".
- English "opponents" = o'zbekcha "raqiblar", ruscha "соперники".
- "supporters" kontekstga qarab "tarafdorlar" yoki "qo'llab-quvvatlovchilar".
- "police clash with fans" = politsiya va muxlislar o'rtasidagi to'qnashuv.
- Besiktas futbol klubi o'zbekcha "Beshiktosh", ruscha "Бешикташ".

FAQAT QUYIDAGI JSON FORMATDA JAVOB BER:

{
  "uz": {
    "title": "...",
    "summary": "..."
  },
  "ru": {
    "title": "...",
    "summary": "..."
  },
  "en": {
    "title": "...",
    "summary": "..."
  },
  "category": "..."
}

Markdown, izoh yoki boshqa matn yozma.
`;

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: prompt,
    config: {
      temperature: 0.1,
      responseMimeType: "application/json"
    }
  });

  if (!response.text) {
    throw new Error("Gemini bo'sh javob qaytardi");
  }

  let result;

  try {
    result = JSON.parse(response.text);
  } catch {
    throw new Error("Gemini noto'g'ri JSON qaytardi");
  }

  for (const lang of ["uz", "ru", "en"]) {
    const item = result[lang];

    if (
      !item ||
      typeof item.title !== "string" ||
      typeof item.summary !== "string" ||
      !item.title.trim() ||
      !item.summary.trim()
    ) {
      throw new Error(`AI javobida ${lang} tarjimasi noto'g'ri`);
    }

    if (item.title.length > 300 || item.summary.length > 3000) {
      throw new Error(`AI javobida ${lang} matni haddan tashqari uzun`);
    }

    item.title = item.title.trim();
    item.summary = item.summary.trim();
  }

  if (!CATEGORIES.includes(result.category)) {
    result.category = "other";
  }

  return result;
}

module.exports = { generateNewsContent };
