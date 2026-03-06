import { GoogleGenAI, Type } from "@google/genai";
import { Transaction } from "../types";

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY! });

const transactionSchema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      date: { type: Type.STRING, description: "Date of transaction in YYYY-MM-DD format" },
      store: { type: Type.STRING, description: "Name of the store or merchant" },
      item: { type: Type.STRING, description: "Description of the item or service" },
      amount: { type: Type.NUMBER, description: "Amount of the transaction" },
      category: { type: Type.STRING, description: "Category of the expense/income" },
      type: { type: Type.STRING, description: "Either 'income' or 'expense'" },
      raw_text: { type: Type.STRING, description: "The raw text extracted for this entry" }
    },
    required: ["date", "amount", "category", "type"]
  }
};

export async function processImage(base64Data: string, mimeType: string, categories?: string[]): Promise<Transaction[]> {
  const model = "gemini-3-flash-preview";
  
  const categoryList = categories?.join(', ') || 'Rent, Food & Dining, Shopping, Transportation, Entertainment, Utilities, Health, Personal Care, Education, Travel, Income, Other';

  const prompt = `
    Analyze the provided image (receipt, bank statement, or screenshot).
    Extract all transactions. For each transaction, identify:
    - Date (YYYY-MM-DD)
    - Store/Merchant name
    - Item/Service description
    - Amount (numeric)
    - Category (Choose from: ${categoryList})
    - Type (income or expense)
    
    Special Instructions:
    - If you see keywords like "Resident Portal", "ResidentServices", "Tower 28", "Apartment", or "Lease", categorize it as "Rent" (if that category exists, otherwise pick the most appropriate one).
    - If multiple items are on one receipt, you can group them or list them individually if they have separate prices.
    - Be precise with amounts and dates.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        parts: [
          { text: prompt },
          { inlineData: { data: base64Data.split(',')[1], mimeType } }
        ]
      }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: transactionSchema
    }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    console.error("Failed to parse AI response", e);
    return [];
  }
}
