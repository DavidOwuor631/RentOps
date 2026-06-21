import { db } from "./db.js";
import { Artisan } from "@prisma/client";

// Static distance matrix (in kms or relative weight) between Nairobi neighborhoods
const distanceMatrix: Record<string, Record<string, number>> = {
  kilimani: { kilimani: 0, westlands: 5, roysambu: 15, lavington: 3 },
  westlands: { kilimani: 5, westlands: 0, roysambu: 12, lavington: 4 },
  roysambu: { kilimani: 15, westlands: 12, roysambu: 0, lavington: 16 },
  lavington: { kilimani: 3, westlands: 4, roysambu: 16, lavington: 0 }
};

/**
 * Calculates a relative distance score between two locations.
 * Returns 0 for exact match, lookup value if configured, or 999 if unknown.
 */
function getDistance(loc1: string, loc2: string): number {
  const l1 = loc1.toLowerCase().trim();
  const l2 = loc2.toLowerCase().trim();

  if (l1 === l2) return 0;
  
  const d = distanceMatrix[l1]?.[l2];
  if (d !== undefined) return d;

  // Symmetric check
  const dSym = distanceMatrix[l2]?.[l1];
  if (dSym !== undefined) return dSym;

  return 999; // High penalty for unknown location matches
}

interface MatchResult {
  artisan: Artisan;
  distance: number;
}

/**
 * Queries the DB to find the best active artisan who has the matching skill.
 * Sorted primarily by proximity (closest first) and secondarily by trust score (highest first).
 */
export async function matchArtisan(
  skillCategory: string,
  locationName: string
): Promise<MatchResult | null> {
  console.log(`[Matching] Finding artisan for category: ${skillCategory} near: ${locationName}`);

  // Fetch active artisans with the correct skill category
  const candidates = await db.artisan.findMany({
    where: {
      skillCategory,
      isActive: true
    }
  });

  if (candidates.length === 0) {
    console.log(`[Matching] No active artisans found with skill category: ${skillCategory}`);
    return null;
  }

  // Calculate distance for each candidate
  const evaluatedCandidates: MatchResult[] = candidates.map((artisan) => {
    const dist = getDistance(locationName, artisan.locationBase);
    return {
      artisan,
      distance: dist
    };
  });

  // Sort: 
  // 1. Distance (ascending)
  // 2. Trust Score (descending)
  evaluatedCandidates.sort((a, b) => {
    if (a.distance !== b.distance) {
      return a.distance - b.distance; // closer is better
    }
    return b.artisan.trustScore - a.artisan.trustScore; // higher trust score is better
  });

  const bestMatch = evaluatedCandidates[0];
  console.log(
    `[Matching] Best match: ${bestMatch.artisan.name} (Base: ${bestMatch.artisan.locationBase}, Distance: ${bestMatch.distance}km, Trust: ${bestMatch.artisan.trustScore})`
  );

  return bestMatch;
}
