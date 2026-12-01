const { GoogleGenAI } = require("@google/genai");

if (!process.env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY topilmadi");
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

async function generateNewsContent(news) {
  const languages = {
    uz: "O'zbek tili",
    ru: "Rus tili",
    en: "Ingliz tili",
    other: "Aniqlanmagan til"
  };

  const originalLanguage =
    languages[news.originalLanguage] || languages.other;

  const prompt = `
Sen LV NEWS xalqaro axborot agentligining professional muharririsan.

VAZIFA:
Berilgan yangilikni o'zbek, rus va ingliz tillarida tayyorla.

MANBA:
Nashr: ${news.source}
Manba mamlakati: ${news.country || "Noma'lum"}
Mintaqa: ${news.region || "Noma'lum"}
Asl til: ${originalLanguage}

ASL SARLAVHA:
${news.title}

ASL MATN:
${news.content?.en?.summary || news.title}

TARJIMA VA TAHRIR QOIDALARI:

1. Asl xabardagi barcha faktlarni saqla.
2. Ismlar, familiyalar, tashkilotlar, davlatlar va joy nomlarini buzma.
3. Asl matnda bo'lmagan voqea, raqam, sana yoki iqtibosni qo'shma.
4. Noaniq ma'lumotni aniq fakt sifatida ko'rsatma.
5. Uchala tilda ham tabiiy, grammatik jihatdan to'g'ri va professional jurnalistik uslubdan foydalan.
6. Sarlavha qisqa, tushunarli va mazmunli bo'lsin.
7. Har bir xulosa 2-3 ta mazmunli gapdan iborat bo'lsin.
8. Manba mamlakatini voqea sodir bo'lgan mamlakat bilan adashtirma.
9. Siyosiy, diniy va xalqaro voqealarda betaraflikni saqla.
10. Matnni so'zma-so'z emas, ma'nosini saqlagan holda tarjima qil.

MUHIM LUG'AT VA MA'NO QOIDALARI:

- English "fans" = o'zbekcha "muxlislar", ruscha "болельщики".
- English "opponents" = o'zbekcha "raqiblar", ruscha "соперники".
- "supporters" so'zini kontekstga qarab "tarafdorlar" yoki "qo'llab-quvvatlovchilar" deb tarjima qil.
- "police clash with fans" iborasi politsiya va muxlislar o'rtasidagi to'qnashuvni anglatadi.
- "Besiktas" futbol klubi nomini "Beshiktosh" shaklida ber.
- Rus tilida klub nomini "Бешикташ" deb yoz.
- Ingliz tilidagi rasmiy nomlarni inglizcha matnda saqla.

KATEGORIYALAR:
uzbekistan, world, politics, technology, business, sport, science, other.

JSON FORMATI:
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

Faqat to'g'ri JSON qaytar. Markdown yoki qo'shimcha izoh yozma.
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

    item.title = item.title.trim();
    item.summary = item.summary.trim();
  }

  const categories = [
    "uzbekistan",
    "world",
    "politics",
    "technology",
    "business",
    "sport",
    "science",
    "other"
  ];

  if (!categories.includes(result.category)) {
    result.category = news.category || "other";
  }

  return result;
}

module.exports = { generateNewsContent };
