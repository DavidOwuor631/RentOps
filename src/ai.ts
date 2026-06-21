import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

// Define target categories and response types
export type Category = "PLUMBING" | "ELECTRICAL" | "APPLIANCE" | "STRUCTURAL";

export interface AICategorizationResult {
  category: Category;
  urgency: number; // 1 to 5
  english_summary: string;
}

const apiKey = process.env.OPENAI_API_KEY || "";
const openai = apiKey ? new OpenAI({ apiKey }) : null;

/**
 * Keyword-based fallback parser for Kenyan Sheng/Swahili & English when no OpenAI API key is supplied.
 */
function keywordFallback(complaint: string): AICategorizationResult {
  const text = complaint.toLowerCase();
  
  // Categorization keyword maps
  const keywords: Record<Category, string[]> = {
    PLUMBING: ["sink", "sinki", "leak", "maji", "water", "pipe", "paipu", "mfereji", "choo", "toilet", "shawa", "shower", "tap", "vuj", "mifereji"],
    ELECTRICAL: ["stima", "elect", "power", "socket", "taa", "bulb", "switch", "chom", "shoti", "short", "wire", "waya", "spark", "fuzi", "fuse"],
    APPLIANCE: ["friji", "fridge", "cooker", "meko", "oven", "hita", "heater", "microwave", "wash", "kettle", "pasi", "iron"],
    STRUCTURAL: ["paa", "roof", "ukuta", "wall", "mlango", "door", "dirisha", "window", "floor", "tiles", "dari", "ceiling", "crack", "ufa", "kufuli", "lock"]
  };

  let category: Category = "PLUMBING"; // Default fallback
  let maxMatches = 0;

  for (const [cat, words] of Object.entries(keywords)) {
    let matches = 0;
    for (const word of words) {
      if (text.includes(word)) {
        matches++;
      }
    }
    if (matches > maxMatches) {
      maxMatches = matches;
      category = cat as Category;
    }
  }

  // Assess urgency (1 to 5) based on severity keywords
  let urgency = 2; // Default moderate urgency
  const highUrgencyKeywords = ["shoti", "short", "fire", "moto", "choma", "flood", "m भरपूर maji", "kila mahali", "burst", "pasuka", "haraka", "smoke", "moshi", "dharura", "danger", "hatari"];
  const lowUrgencyKeywords = ["slow", "kecha", "kidogo", "sometimes", "aesthetic", "sound", "kelele", "rangi", "paint"];

  if (highUrgencyKeywords.some(w => text.includes(w))) {
    urgency = 5;
  } else if (text.includes("leak") || text.includes("vuja") || text.includes("break") || text.includes("vunjika")) {
    urgency = 3;
  } else if (lowUrgencyKeywords.some(w => text.includes(w))) {
    urgency = 1;
  }

  // Create clean english translation summary
  let english_summary = complaint;
  if (category === "PLUMBING") {
    english_summary = `Plumbing issue reported: "${complaint}". (Likely leakage or blockage)`;
  } else if (category === "ELECTRICAL") {
    english_summary = `Electrical fault reported: "${complaint}". (Likely short circuit or socket malfunction)`;
  } else if (category === "APPLIANCE") {
    english_summary = `Home appliance issue reported: "${complaint}". (Likely fridge or heater breakdown)`;
  } else if (category === "STRUCTURAL") {
    english_summary = `Structural maintenance reported: "${complaint}". (Likely roof leak, wall crack, or door lock damage)`;
  }

  // Add specific mock translations for common Kenyan inputs
  if (text.includes("sinki ya jikoni inaleak na kuna maji kila mahali")) {
    english_summary = "Kitchen sink is leaking heavily, causing flooding in the area.";
    urgency = 4;
  } else if (text.includes("stima imeenda kwa ploti yote")) {
    english_summary = "Entire plot has lost electricity/power supply.";
    urgency = 4;
  } else if (text.includes("friji haibaridi kabisa na chakula inaharibika")) {
    english_summary = "Refrigerator is not cooling at all, risking food spoilage.";
    urgency = 3;
  } else if (text.includes("paa inavuja na mvua inanyesha")) {
    english_summary = "Roof is leaking during the rain, causing water to drip inside.";
    urgency = 4;
  }

  return { category, urgency, english_summary };
}

/**
 * Categorize a maintenance issue complaint using OpenAI structured output, falling back to keywords if API is unavailable.
 */
export async function categorizeComplaint(complaint: string): Promise<AICategorizationResult> {
  console.log(`[AI] Processing complaint: "${complaint}"`);

  if (!openai) {
    console.log("[AI] OpenAI client not configured (no key). Using Sheng/Swahili keyword fallback parser.");
    return keywordFallback(complaint);
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You are an expert property maintenance assistant for the Kenyan market.
Your task is to analyze raw tenant complaints which might contain English, Swahili, Sheng (Kenyan street slang), or a mixture.
You must:
1. Categorize the issue into one of: PLUMBING, ELECTRICAL, APPLIANCE, STRUCTURAL.
2. Assess urgency on a scale of 1 (Low priority, cosmetic/minor) to 5 (Critical, safety hazard, heavy damage).
3. Translate and summarize the issue clearly and concisely into standard English.

Examples:
- "Sinki ya jikoni inaleak na kuna maji kila mahali" -> Category: PLUMBING, Urgency: 4, English Summary: "Kitchen sink is leaking and causing water flooding."
- "Stima imeenda kwa ploti yote tangu asubuhi" -> Category: ELECTRICAL, Urgency: 4, English Summary: "Power blackout across the entire plot since morning."
- "Friji haibaridi kabisa na chakula inaharibika" -> Category: APPLIANCE, Urgency: 3, English Summary: "The refrigerator is not cooling and food is spoiling."
- "Paa ya bedroom inavuja na mvua inanyesha" -> Category: STRUCTURAL, Urgency: 4, English Summary: "Bedroom roof is leaking during rainfall."
- "Hii socket ya sebuleni inaleta cheche (sparks)" -> Category: ELECTRICAL, Urgency: 5, English Summary: "Living room wall socket is sparking, posing a fire hazard."`
        },
        {
          role: "user",
          content: complaint
        }
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "categorization_response",
          strict: true,
          schema: {
            type: "object",
            properties: {
              category: {
                type: "string",
                enum: ["PLUMBING", "ELECTRICAL", "APPLIANCE", "STRUCTURAL"]
              },
              urgency: {
                type: "integer",
                minimum: 1,
                maximum: 5
              },
              english_summary: {
                type: "string"
              }
            },
            required: ["category", "urgency", "english_summary"],
            additionalProperties: false
          }
        }
      },
      temperature: 0.1
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Empty response from OpenAI");
    }

    const result = JSON.parse(content) as AICategorizationResult;
    console.log(`[AI] OpenAI response:`, result);
    return result;
  } catch (error) {
    console.error("[AI] Error calling OpenAI API. Falling back to keyword parser:", error);
    return keywordFallback(complaint);
  }
}
