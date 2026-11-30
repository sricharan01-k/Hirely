// Job category keywords (te/hi/en mixed)
const CATEGORY_KEYWORDS = {
  security: ['security', 'guard', 'గార్డ్', 'సెక్యూరిటీ', 'గురాడు', 'suraksha', 'सुरक्षा', 'गार्ड', 'watchman'],
  driver: ['driver', 'డ్రైవర్', 'drive', 'driving', 'ड्राइवर', 'car', 'vehicle', 'vahana'],
  cook: ['cook', 'కుక్', 'cooking', 'chef', 'hotel', 'kitchen', 'रसोई', 'रसोइया', 'khana', 'bhojan'],
  helper: ['helper', 'హెల్పర్', 'help', 'assistant', 'सहायक', 'मदद', 'sahayak', 'labour', 'labor'],
  delivery: ['delivery', 'డెలివరీ', 'deliver', 'डिलीवरी', 'parcel', 'package', 'courier', 'swiggy', 'zomato'],
};

// Telugu/Hindi digit words
const TE_DIGITS = { 'సున్న': 0, 'ఒకటి': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'అయిదు': 5, 'ఆరు': 6, 'ఏడు': 7, 'ఎనిమిది': 8, 'తొమ్మిది': 9, 'పది': 10, 'పదిహేను': 15, 'పంతొమ్మిది': 19, 'ఇరవై': 20 };
const HI_DIGITS = { 'शून्य': 0, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5, 'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10, 'पंद्रह': 15, 'बीस': 20 };
// Telugu script digits ౦-౯
const TE_SCRIPT_DIGITS = { '౦': 0, '౧': 1, '౨': 2, '౩': 3, '౪': 4, '౫': 5, '౬': 6, '౭': 7, '౮': 8, '౯': 9 };
// Hindi/Devanagari digits ०-९
const HI_SCRIPT_DIGITS = { '०': 0, '१': 1, '२': 2, '३': 3, '४': 4, '५': 5, '६': 6, '७': 7, '८': 8, '९': 9 };

const AREAS = ['Gachibowli', 'Madhapur', 'Kukatpally', 'Ameerpet', 'Secunderabad', 'LB Nagar', 'Uppal', 'Hitech City'];

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1] : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
  }
  return dp[m][n];
}

export function extractCategory(text) {
  const lower = text.toLowerCase();
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some(k => lower.includes(k.toLowerCase()))) {
      return { value: cat, confidence: 0.9 };
    }
  }
  return { value: null, confidence: 0 };
}

export function extractYears(text) {
  // Try Arabic numerals first
  const arabicMatch = text.match(/\b(\d{1,2})\b/);
  if (arabicMatch) {
    const n = parseInt(arabicMatch[1], 10);
    if (n >= 0 && n <= 60) return { value: n, confidence: 0.95 };
  }
  // Try Telugu script digits — scan left-to-right to preserve digit order
  let teDigit = '';
  for (const ch of text) {
    if (ch in TE_SCRIPT_DIGITS) teDigit += TE_SCRIPT_DIGITS[ch];
  }
  if (teDigit) {
    const n = parseInt(teDigit, 10);
    if (n >= 0 && n <= 60) return { value: n, confidence: 0.9 };
  }
  // Try Hindi script digits — scan left-to-right to preserve digit order
  let hiDigit = '';
  for (const ch of text) {
    if (ch in HI_SCRIPT_DIGITS) hiDigit += HI_SCRIPT_DIGITS[ch];
  }
  if (hiDigit) {
    const n = parseInt(hiDigit, 10);
    if (n >= 0 && n <= 60) return { value: n, confidence: 0.9 };
  }
  // Try Telugu number words
  for (const [word, val] of Object.entries(TE_DIGITS)) {
    if (text.includes(word)) return { value: val, confidence: 0.85 };
  }
  // Try Hindi number words
  for (const [word, val] of Object.entries(HI_DIGITS)) {
    if (text.toLowerCase().includes(word)) return { value: val, confidence: 0.85 };
  }
  return { value: null, confidence: 0 };
}

export function extractArea(text) {
  const lower = text.toLowerCase();
  // Exact match first
  for (const area of AREAS) {
    if (lower.includes(area.toLowerCase())) return { value: area, confidence: 0.95 };
  }
  // Fuzzy match (Levenshtein <= 2 on each word)
  const words = lower.split(/\s+/);
  let best = null, bestDist = 3;
  for (const area of AREAS) {
    const aLower = area.toLowerCase();
    for (const word of words) {
      if (word.length < 3) continue;
      const dist = levenshtein(word, aLower);
      if (dist < bestDist) { bestDist = dist; best = area; }
      // Also try against each word in multi-word areas
      for (const aPart of aLower.split(' ')) {
        const d = levenshtein(word, aPart);
        if (d < bestDist) { bestDist = d; best = area; }
      }
    }
  }
  if (best) return { value: best, confidence: bestDist === 0 ? 0.9 : 0.75 };
  return { value: null, confidence: 0 };
}
