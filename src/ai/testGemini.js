require("dotenv").config();

async function testGemini() {
  try {
    console.log("Gemini ulanishi tekshirilmoqda...");

    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY
    });

    console.log("API so'rovi yuborildi...");

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: "O'zbek tilida qisqa salomlashuv yoz."
    });

    console.log("\nGEMINI JAVOBI:\n");
    console.log(response.text);
    console.log("\nGemini muvaffaqiyatli ulandi!");
  } catch (error) {
    console.error("\nGEMINI XATOSI:");
    console.error("Status:", error.status || "Noma'lum");
    console.error("Xabar:", error.message);
  }
}

testGemini();

