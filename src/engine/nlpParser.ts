import type { CategoryId, PaymentRail, Transaction, TransactionKind } from './types';
import { computeFingerprintSync, createId, rupeesToPaise, toISODate } from './format';
import { CATEGORY_MAP } from './ledger';

export interface ParsedDraft {
  id: string;
  date: string;
  time: string;
  amountPaise: number;
  kind: TransactionKind;
  category: CategoryId;
  merchant: string;
  note: string;
  rail: PaymentRail;
  confidence: number;
  reason: string;
  isDuplicate: boolean;
  fingerprint: string;
}

interface KeywordRule {
  category: CategoryId;
  merchantFallback: string;
  patterns: RegExp[];
  weight: number;
}

const KEYWORD_RULES: KeywordRule[] = [
  {
    category: 'allowance',
    merchantFallback: 'Family Allowance',
    patterns: [/\b(pocket\s*money|allowance|papa|mummy|mom|dad|ghar|home\s*transfer|monthly\s*fund|stipend)\b/i],
    weight: 0.95,
  },
  {
    category: 'freelance_tutor',
    merchantFallback: 'Tuition / Freelance',
    patterns: [/\b(tuition|tutoring|freelance|gig|project\s*pay|commission|salary|earned)\b/i],
    weight: 0.92,
  },
  {
    category: 'gift_cashback',
    merchantFallback: 'Cashback / Gift',
    patterns: [/\b(cashback|reward|refund|gift|bday|birthday|shagun|bonus)\b/i],
    weight: 0.9,
  },
  {
    category: 'snacks_chai',
    merchantFallback: 'Chai & Snacks Stall',
    patterns: [/\b(chai|tea|coffee|momos?|samosa|puff|maggi|vada\s*pav|cold\s*drink|coke|pepsi|biscuit|chips|kurkure|ice\s*cream|juice|shake|boba|pastry|cake|snacks?|tapri|roll|panipuri|chaat|fries|burger)\b/i],
    weight: 0.93,
  },
  {
    category: 'delivery',
    merchantFallback: 'Food Delivery',
    patterns: [/\b(zomato|swiggy|blinkit|zepto|instamart|dominos|pizza\s*hut|mcdonalds|kfc|eatsure|magicpin|delivery)\b/i],
    weight: 0.96,
  },
  {
    category: 'food_canteen',
    merchantFallback: 'College Canteen',
    patterns: [/\b(canteen|mess|lunch|dinner|breakfast|thali|dosa|idli|paratha|khana|meal|biryani|rice|roti|tiffin|poha)\b/i],
    weight: 0.9,
  },
  {
    category: 'transport',
    merchantFallback: 'Local Auto / Metro',
    patterns: [/\b(auto|rickshaw|cab|uber|ola|rapido|metro|bus|train|petrol|fuel|ticket|pass|commute|travel|irctc)\b/i],
    weight: 0.93,
  },
  {
    category: 'subscriptions',
    merchantFallback: 'Subscription Autopay',
    patterns: [/\b(spotify|netflix|youtube\s*premium|yt\s*premium|prime\s*video|hotstar|jiohotstar|icloud|google\s*one|chatgpt|claude|gemini|canva|notion|adobe|membership|subscription|autopay|ott|apple\s*music)\b/i],
    weight: 0.96,
  },
  {
    category: 'stationery_study',
    merchantFallback: 'Stationery & Prints',
    patterns: [/\b(xerox|photocopy|print|printout|notebook|register|pen|pencil|book|ncert|stationery|coaching|notes|exam|form\s*fee|tuition\s*fee|calculator|diary|project\s*file)\b/i],
    weight: 0.92,
  },
  {
    category: 'shopping_lifestyle',
    merchantFallback: 'Online Store',
    patterns: [/\b(myntra|ajio|amazon|flipkart|meesho|nykaa|zudio|westside|h&m|shoes|sneakers|shirt|jeans|clothes|hoodie|perfume|watch|bag|earphones|headphones|electronics)\b/i],
    weight: 0.91,
  },
  {
    category: 'gaming_entertainment',
    merchantFallback: 'Entertainment',
    patterns: [/\b(movie|cinema|pvr|inox|bookmyshow|turf|bowling|valorant|bgmi|steam|playstation|ps5|roblox|game|gaming|concert|arcade|pool)\b/i],
    weight: 0.92,
  },
  {
    category: 'recharge_data',
    merchantFallback: 'Mobile Recharge',
    patterns: [/\b(jio|airtel|vi\s*recharge|vodafone|bsnl|recharge|data\s*pack|wifi|broadband|sim|mobile\s*bill)\b/i],
    weight: 0.94,
  },
  {
    category: 'health_misc',
    merchantFallback: 'Medical / Misc',
    patterns: [/\b(medicine|pharmacy|apollo|medplus|doctor|clinic|haircut|salon|barber|gym|laundry|dhobi|detergent|toothpaste|soap)\b/i],
    weight: 0.87,
  },
];

const KNOWN_MERCHANTS: Array<[RegExp, string]> = [
  [/\bspotify\b/i, 'Spotify'],
  [/\bnetflix\b/i, 'Netflix'],
  [/\b(youtube\s*premium|yt\s*premium)\b/i, 'YouTube Premium'],
  [/\b(prime\s*video|amazon\s*prime)\b/i, 'Amazon Prime'],
  [/\b(jiohotstar|hotstar)\b/i, 'JioHotstar'],
  [/\bzomato\b/i, 'Zomato'],
  [/\bswiggy\b/i, 'Swiggy'],
  [/\bblinkit\b/i, 'Blinkit'],
  [/\bzepto\b/i, 'Zepto'],
  [/\binstamart\b/i, 'Swiggy Instamart'],
  [/\buber\b/i, 'Uber'],
  [/\bola\b/i, 'Ola'],
  [/\brapido\b/i, 'Rapido'],
  [/\bmetro\b/i, 'City Metro'],
  [/\bmyntra\b/i, 'Myntra'],
  [/\bamazon\b/i, 'Amazon'],
  [/\bflipkart\b/i, 'Flipkart'],
  [/\bajio\b/i, 'AJIO'],
  [/\bmeesho\b/i, 'Meesho'],
  [/\bdominos\b/i, "Domino's"],
  [/\bkfc\b/i, 'KFC'],
  [/\bmcdonalds\b/i, "McDonald's"],
  [/\bbookmyshow|pvr|inox\b/i, 'Cinema / BMS'],
  [/\bsteam\b/i, 'Steam'],
  [/\bcanva\b/i, 'Canva'],
  [/\bchatgpt\b/i, 'ChatGPT Plus'],
  [/\bgoogle\s*one\b/i, 'Google One'],
  [/\bicloud\b/i, 'iCloud+'],
  [/\bjio\b/i, 'Jio Recharge'],
  [/\bairtel\b/i, 'Airtel Recharge'],
  [/\bzudio\b/i, 'Zudio'],
  [/\bchai\s*point\b/i, 'Chai Point'],
  [/\bmomos?\b/i, 'Momos Corner'],
  [/\bchai\b/i, 'Tapri Chai'],
  [/\bcanteen\b/i, 'School Canteen'],
  [/\bauto\b/i, 'Local Auto'],
  [/\bxerox|printout|print\b/i, 'Xerox Shop'],
];

const INCOME_VERB_RE = /\b(got|received|credited|credit|earned|from\s+papa|from\s+mom|from\s+dad|mila|aaya|came\s+in|refund|cashback)\b/i;

function detectRail(text: string): PaymentRail {
  if (/\b(autopay|auto-?debit|mandate|si\s*debit|nach)\b/i.test(text)) return 'Autopay';
  if (/\b(cash|nakad|chutta|note|coins?)\b/i.test(text)) return 'Cash';
  if (/\b(card|debit\s*card|credit\s*card|visa|rupay|mastercard)\b/i.test(text)) return 'Card';
  if (/\b(neft|imps|rtgs|bank\s*transfer|allowance)\b/i.test(text)) return 'BankTransfer';
  return 'UPI';
}

function classifyText(clause: string, explicitKind?: TransactionKind): {
  category: CategoryId;
  kind: TransactionKind;
  merchant: string;
  confidence: number;
  reason: string;
} {
  let matchedRule: KeywordRule | null = null;
  for (const rule of KEYWORD_RULES) {
    if (rule.patterns.some((p) => p.test(clause))) {
      matchedRule = rule;
      break;
    }
  }

  let kind: TransactionKind = explicitKind ?? (INCOME_VERB_RE.test(clause) ? 'income' : 'expense');
  if (matchedRule && CATEGORY_MAP[matchedRule.category].kind === 'income' && !explicitKind) {
    kind = 'income';
  }

  let category: CategoryId = matchedRule
    ? matchedRule.category
    : kind === 'income'
      ? 'allowance'
      : 'health_misc';

  // Ensure kind/category alignment
  if (kind === 'income' && CATEGORY_MAP[category].kind !== 'income') {
    category = 'gift_cashback';
  } else if (kind === 'expense' && CATEGORY_MAP[category].kind === 'income') {
    kind = 'income';
  }

  let merchant = matchedRule?.merchantFallback ?? (kind === 'income' ? 'Allowance / Transfer' : 'Local Merchant');
  for (const [regex, label] of KNOWN_MERCHANTS) {
    if (regex.test(clause)) {
      merchant = label;
      break;
    }
  }

  const confidence = matchedRule ? matchedRule.weight : 0.62;
  const reason = matchedRule
    ? `Matched "${CATEGORY_MAP[category].shortLabel}" rule (${Math.round(confidence * 100)}%)`
    : 'Defaulted to Misc — edit category if needed';

  return { category, kind, merchant, confidence, reason };
}

/**
 * Splits Hinglish/English quick log strings into one or more drafts:
 * Example: "45 momos aur 20 chai upi, paid 149 spotify autopay"
 */
export function parseQuickLog(
  input: string,
  existingFingerprints: Set<string> = new Set(),
  nowDate?: Date,
): ParsedDraft[] {
  const ref = nowDate ?? new Date();
  const dateISO = toISODate(ref);
  const timeStr = `${String(ref.getHours()).padStart(2, '0')}:${String(ref.getMinutes()).padStart(2, '0')}`;

  const rawClauses = input
    .split(/\s*(?:,|;|\n|\baur\b|\band\b|\+|\bthen\b|\bphir\b)\s*/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const drafts: ParsedDraft[] = [];
  for (const clause of rawClauses) {
    const amtMatch = clause.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:,\d{2,3})*(?:\.\d{1,2})?)\s*(?:rs\.?|rupees?|\/-|bucks)?/i);
    if (!amtMatch) continue;
    const rawNum = Number((amtMatch[1] ?? '').replace(/,/g, ''));
    if (!Number.isFinite(rawNum) || rawNum <= 0 || rawNum > 1000000) continue;

    const amountPaise = rupeesToPaise(rawNum);
    const rail = detectRail(clause);
    const cls = classifyText(clause);
    const fingerprint = computeFingerprintSync(dateISO, timeStr, amountPaise, cls.merchant, cls.kind);

    drafts.push({
      id: createId('drf'),
      date: dateISO,
      time: timeStr,
      amountPaise,
      kind: cls.kind,
      category: cls.category,
      merchant: cls.merchant,
      note: clause,
      rail,
      confidence: cls.confidence,
      reason: cls.reason,
      isDuplicate: existingFingerprints.has(fingerprint),
      fingerprint,
    });
  }

  return drafts;
}

function parseFlexDate(raw: string, fallbackISO: string): string {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (dmy) {
    const day = String(dmy[1]).padStart(2, '0');
    const mon = String(dmy[2]).padStart(2, '0');
    const yr = String(dmy[3]).length === 2 ? `20${dmy[3]}` : String(dmy[3]);
    return `${yr}-${mon}-${day}`;
  }
  const dMonY = s.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{2,4})$/);
  if (dMonY) {
    const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
    const mIdx = months.indexOf((dMonY[2] ?? '').toLowerCase());
    if (mIdx >= 0) {
      const yr = String(dMonY[3]).length === 2 ? `20${dMonY[3]}` : String(dMonY[3]);
      return `${yr}-${String(mIdx + 1).padStart(2, '0')}-${String(dMonY[1]).padStart(2, '0')}`;
    }
  }
  return fallbackISO;
}

/**
 * Parses Indian UPI / Bank SMS alerts pasted line-by-line.
 * Supports formats like:
 *  - "Rs. 45.00 debited from a/c **1234 via UPI to CHAI POINT on 19-12-26"
 *  - "Sent Rs.199.00 from Kotak Bank AC X1234 to Spotify on 15/12/2026"
 *  - "INR 2500.00 credited to a/c XX4321 by NEFT/PAPA on 01-12-2026"
 */
export function parseBankSmsBatch(
  text: string,
  existingFingerprints: Set<string> = new Set(),
  nowDate?: Date,
): ParsedDraft[] {
  const ref = nowDate ?? new Date();
  const fallbackISO = toISODate(ref);
  const lines = text
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 8);

  const drafts: ParsedDraft[] = [];
  for (const line of lines) {
    const amtMatch = line.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
    if (!amtMatch) continue;
    const rawNum = Number((amtMatch[1] ?? '').replace(/,/g, ''));
    if (!Number.isFinite(rawNum) || rawNum <= 0) continue;

    const isCredit = /\b(credited|received|deposited|refund|cr\.)\b/i.test(line) && !/\bdebited\b/i.test(line);
    const kind: TransactionKind = isCredit ? 'income' : 'expense';

    const dateMatch = line.match(/\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]{3}\s+\d{2,4})\b/);
    const dateISO = dateMatch ? parseFlexDate(dateMatch[1]!, fallbackISO) : fallbackISO;

    const timeMatch = line.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    const time = timeMatch
      ? `${String(timeMatch[1]).padStart(2, '0')}:${timeMatch[2]}`
      : '13:30';

    const merchantMatch = line.match(
      /(?:to|at|via\s+upi\s+to|info\s*:\s*|vpa\s+|by\s+[a-z]+\/)\s*([A-Za-z0-9@._&\-\s]{2,36}?)(?:\s+(?:on|ref|upi|avl|bal|not\s+you|\.|$))/i,
    );
    const rawMerchant = merchantMatch?.[1]?.trim().replace(/[@].*$/, '').trim();

    const cls = classifyText(`${rawMerchant ?? ''} ${line}`, kind);
    const merchant =
      rawMerchant && rawMerchant.length >= 2 && !/^(a\/c|ac|bank|upi|rs|inr)$/i.test(rawMerchant)
        ? rawMerchant
            .split(/\s+/)
            .map((w) => (w.length > 2 ? w[0]!.toUpperCase() + w.slice(1).toLowerCase() : w.toUpperCase()))
            .join(' ')
            .slice(0, 32)
        : cls.merchant;

    const amountPaise = rupeesToPaise(rawNum);
    const rail: PaymentRail = /\b(autopay|mandate|si)\b/i.test(line) ? 'Autopay' : detectRail(line);
    const fingerprint = computeFingerprintSync(dateISO, time, amountPaise, merchant, kind);

    drafts.push({
      id: createId('sms'),
      date: dateISO,
      time,
      amountPaise,
      kind,
      category: cls.category,
      merchant,
      note: line.slice(0, 120),
      rail,
      confidence: 0.9,
      reason: `Parsed ${kind === 'income' ? 'credit' : 'debit'} SMS alert`,
      isDuplicate: existingFingerprints.has(fingerprint),
      fingerprint,
    });
  }

  return drafts;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseCsvStatement(
  csvText: string,
  existingFingerprints: Set<string> = new Set(),
  nowDate?: Date,
): { drafts: ParsedDraft[]; detectedColumns: string[] } {
  const ref = nowDate ?? new Date();
  const fallbackISO = toISODate(ref);
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { drafts: [], detectedColumns: [] };

  const headerLine = lines[0]!;
  const delimiter = (headerLine.match(/;/g)?.length ?? 0) > (headerLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const headers = splitCsvLine(headerLine, delimiter).map((h) => h.toLowerCase());

  const findIdx = (re: RegExp) => headers.findIndex((h) => re.test(h));
  const dateIdx = findIdx(/date|txn.*dt|timestamp/);
  const descIdx = findIdx(/desc|narration|merchant|particular|note|remark|payee|name/);
  const amtIdx = findIdx(/^(amount|amt|value|txn.*amt)$|amount/);
  const debitIdx = findIdx(/debit|withdrawal|dr\b|out/);
  const creditIdx = findIdx(/credit|deposit|cr\b|in\b/);
  const typeIdx = findIdx(/type|kind|dr\/cr/);
  const railIdx = findIdx(/rail|mode|method|channel/);

  const drafts: ParsedDraft[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]!, delimiter);
    if (cols.length < 2) continue;

    const rawDate = dateIdx >= 0 ? (cols[dateIdx] ?? '') : '';
    const dateISO = rawDate ? parseFlexDate(rawDate, fallbackISO) : fallbackISO;
    const rawDesc = descIdx >= 0 ? (cols[descIdx] ?? 'Imported Entry') : (cols[1] ?? 'Imported Entry');

    let amountRupees = 0;
    let kind: TransactionKind = 'expense';

    if (debitIdx >= 0 || creditIdx >= 0) {
      const dr = Number((cols[debitIdx] ?? '').replace(/[^0-9.\-]/g, ''));
      const cr = Number((cols[creditIdx] ?? '').replace(/[^0-9.\-]/g, ''));
      if (Number.isFinite(dr) && dr > 0) {
        amountRupees = Math.abs(dr);
        kind = 'expense';
      } else if (Number.isFinite(cr) && cr > 0) {
        amountRupees = Math.abs(cr);
        kind = 'income';
      }
    }
    if (amountRupees === 0 && amtIdx >= 0) {
      const rawAmt = Number((cols[amtIdx] ?? '').replace(/[^0-9.\-]/g, ''));
      if (Number.isFinite(rawAmt) && rawAmt !== 0) {
        amountRupees = Math.abs(rawAmt);
        const typeStr = typeIdx >= 0 ? (cols[typeIdx] ?? '') : '';
        if (rawAmt > 0 && /cr|credit|inc|in/i.test(typeStr)) kind = 'income';
        else if (rawAmt < 0) kind = 'expense';
        else if (/inc|credit|cr/i.test(typeStr)) kind = 'income';
        else kind = 'expense';
      }
    }
    if (amountRupees <= 0) continue;

    const railRaw = railIdx >= 0 ? (cols[railIdx] ?? '') : '';
    const rail = railRaw ? detectRail(railRaw) : detectRail(rawDesc);
    const cls = classifyText(rawDesc, kind);
    const merchant = rawDesc.trim().slice(0, 32) || cls.merchant;
    const amountPaise = rupeesToPaise(amountRupees);
    const fingerprint = computeFingerprintSync(dateISO, '12:00', amountPaise, merchant, kind);

    drafts.push({
      id: createId('csv'),
      date: dateISO,
      time: '12:00',
      amountPaise,
      kind,
      category: cls.category,
      merchant,
      note: rawDesc.slice(0, 120),
      rail,
      confidence: 0.85,
      reason: `Mapped from CSV (${headers[descIdx] ?? 'row'})`,
      isDuplicate: existingFingerprints.has(fingerprint),
      fingerprint,
    });
  }

  return { drafts, detectedColumns: headers };
}

export function materializeDraft(
  draft: ParsedDraft,
  source: Transaction['source'],
): Transaction {
  return {
    id: createId('tx'),
    fingerprint: draft.fingerprint,
    date: draft.date,
    time: draft.time,
    amountPaise: Math.max(100, Math.round(draft.amountPaise)),
    kind: draft.kind,
    category: draft.category,
    nature: CATEGORY_MAP[draft.category].defaultNature,
    merchant: draft.merchant.trim() || 'Merchant',
    note: draft.note.trim(),
    rail: draft.rail,
    source,
    parseConfidence: draft.confidence,
  };
}
