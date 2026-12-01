const rssSources = [
  // O'ZBEKISTON
  {
    name: "Gazeta.uz",
    url: "https://www.gazeta.uz/ru/rss/",
    category: "uzbekistan",
    language: "ru",
    region: "Central Asia",
    country: "Uzbekistan",
    maxItems: 25,
  },
  {
    name: "UzNews",
    url: "https://uznews.uz/rss",
    category: "uzbekistan",
    language: "uz",
    region: "Central Asia",
    country: "Uzbekistan",
    maxItems: 25,
  },
  {
    name: "Nuz.uz",
    url: "https://nuz.uz/feed/",
    category: "uzbekistan",
    language: "ru",
    region: "Central Asia",
    country: "Uzbekistan",
    maxItems: 25,
  },
  {
    name: "UzNet Press",
    url: "https://uznet.press/rss/today_uz.xml",
    category: "uzbekistan",
    language: "uz",
    region: "Central Asia",
    country: "Uzbekistan",
    maxItems: 25,
  },

  // UNITED KINGDOM
  {
    name: "BBC World",
    url: "https://feeds.bbci.co.uk/news/world/rss.xml",
    category: "world",
    language: "en",
    region: "Europe",
    country: "United Kingdom",
    maxItems: 25,
  },
  {
    name: "BBC Technology",
    url: "https://feeds.bbci.co.uk/news/technology/rss.xml",
    category: "technology",
    language: "en",
    region: "Europe",
    country: "United Kingdom",
    maxItems: 20,
  },
  {
    name: "The Guardian World",
    url: "https://www.theguardian.com/world/rss",
    category: "world",
    language: "en",
    region: "Europe",
    country: "United Kingdom",
    maxItems: 25,
  },
  {
    name: "Sky News World",
    url: "https://feeds.skynews.com/feeds/rss/world.xml",
    category: "world",
    language: "en",
    region: "Europe",
    country: "United Kingdom",
    maxItems: 20,
  },

  // UNITED STATES
  {
    name: "NPR News",
    url: "https://feeds.npr.org/1001/rss.xml",
    category: "world",
    language: "en",
    region: "North America",
    country: "United States",
    maxItems: 20,
  },
  {
    name: "New York Times World",
    url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml",
    category: "world",
    language: "en",
    region: "North America",
    country: "United States",
    maxItems: 25,
  },

  // MIDDLE EAST
  {
    name: "Al Jazeera",
    url: "https://www.aljazeera.com/xml/rss/all.xml",
    category: "world",
    language: "en",
    region: "Middle East",
    country: "Qatar",
    maxItems: 25,
  },

  // GERMANY
  {
    name: "DW News",
    url: "https://rss.dw.com/rdf/rss-en-all",
    category: "world",
    language: "en",
    region: "Europe",
    country: "Germany",
    maxItems: 25,
  },

  // FRANCE
  {
    name: "France 24",
    url: "https://www.france24.com/en/rss",
    category: "world",
    language: "en",
    region: "Europe",
    country: "France",
    maxItems: 25,
  },

  // EUROPEAN UNION / INTERNATIONAL
  {
    name: "Euronews",
    url: "https://www.euronews.com/rss",
    category: "world",
    language: "en",
    region: "Europe",
    country: "International",
    maxItems: 25,
  },

  // AUSTRALIA
  {
    name: "ABC Australia",
    url: "https://www.abc.net.au/news/feed/45910/rss.xml",
    category: "world",
    language: "en",
    region: "Oceania",
    country: "Australia",
    maxItems: 25,
  },

  // CANADA
  {
    name: "CBC Canada",
    url: "https://www.cbc.ca/webfeed/rss/rss-topstories",
    category: "world",
    language: "en",
    region: "North America",
    country: "Canada",
    maxItems: 20,
  },
];

module.exports = rssSources;
