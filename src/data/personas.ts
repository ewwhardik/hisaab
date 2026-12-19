import type {
  AppState,
  BudgetCap,
  CategoryId,
  CoolingItem,
  PaymentRail,
  PersonaId,
  SavingsGoal,
  Transaction,
} from '../engine/types';
import { addDaysISO, computeFingerprintSync, createId, getISOWeekKey, rupeesToPaise } from '../engine/format';
import { CATEGORY_MAP } from '../engine/ledger';

export const ANCHOR_TODAY_ISO = '2026-12-19';

export interface PersonaInfo {
  id: PersonaId;
  name: string;
  subtitle: string;
  monthlyAllowanceINR: number;
  summary: string;
}

export const PERSONA_LIST: PersonaInfo[] = [
  {
    id: 'day_scholar',
    name: 'Aarav — Class 11 Commerce',
    subtitle: 'Day Scholar · ₹4,500/mo allowance',
    monthlyAllowanceINR: 4500,
    summary: 'Heavy chai/momos UPI drips, forgotten OTT autopay, weekend turf & Zomato.',
  },
  {
    id: 'hostel_student',
    name: 'Meera — Class 12 Hostel',
    subtitle: 'Hostel Boarder · ₹7,500/mo allowance',
    monthlyAllowanceINR: 7500,
    summary: 'Late-night Blinkit/Swiggy cravings, dual streaming plans & laundry/mess extras.',
  },
  {
    id: 'coaching_hustler',
    name: 'Rohan — Board + Side Tutoring',
    subtitle: '₹3,000 allowance + ₹2,800 tutoring',
    monthlyAllowanceINR: 5800,
    summary: 'Prints & stationery, rapid auto hops between tuition, disciplined goal saver.',
  },
];

// Deterministic Mulberry32 PRNG for reproducible realistic student datasets
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTx(
  date: string,
  time: string,
  rupees: number,
  category: CategoryId,
  merchant: string,
  note: string,
  rail: PaymentRail,
  seq: number,
  goalId?: string,
): Transaction {
  const meta = CATEGORY_MAP[category];
  const amountPaise = rupeesToPaise(rupees);
  return {
    id: `tx_seed_${seq}`,
    fingerprint: computeFingerprintSync(date, time, amountPaise, merchant, meta.kind),
    date,
    time,
    amountPaise,
    kind: meta.kind,
    category,
    nature: meta.defaultNature,
    merchant,
    note,
    rail,
    goalId,
    source: 'seed',
  };
}

export function buildSeedState(personaId: PersonaId = 'day_scholar'): AppState {
  const rng = mulberry32(personaId === 'day_scholar' ? 202611 : personaId === 'hostel_student' ? 202612 : 202613);
  const transactions: Transaction[] = [];
  let seq = 1;

  const startISO = addDaysISO(ANCHOR_TODAY_ISO, -89); // Full 90-day ledger ending Dec 19, 2026

  const allowance = personaId === 'day_scholar' ? 4500 : personaId === 'hostel_student' ? 7500 : 3000;
  const openingBal = personaId === 'day_scholar' ? 3600 : personaId === 'hostel_student' ? 8800 : 4200;

  // Monthly allowances & recurring subscriptions on predictable dates (so interval CV detects them!)
  for (let mOffset = 0; mOffset < 3; mOffset++) {
    const baseDay = mOffset === 0 ? 10 : mOffset === 1 ? 40 : 70;
    const payDate = addDaysISO(startISO, baseDay);
    if (payDate <= ANCHOR_TODAY_ISO) {
      transactions.push(
        makeTx(payDate, '09:15', allowance, 'allowance', 'Monthly Allowance (Papa)', 'Bank UPI pocket money credit', 'BankTransfer', seq++),
      );
    }

    if (personaId === 'coaching_hustler') {
      const tutorDate = addDaysISO(startISO, baseDay + 4);
      if (tutorDate <= ANCHOR_TODAY_ISO) {
        transactions.push(
          makeTx(tutorDate, '18:30', 2800, 'freelance_tutor', 'Class 8 Maths Tutoring', '2 students monthly batch fee', 'UPI', seq++),
        );
      }
    }

    const subDate = addDaysISO(startISO, baseDay + 5);
    if (subDate <= ANCHOR_TODAY_ISO) {
      if (personaId === 'day_scholar') {
        transactions.push(
          makeTx(subDate, '03:12', 119, 'subscriptions', 'Spotify Premium', 'UPI Autopay Student/Individual mandate', 'Autopay', seq++),
          makeTx(addDaysISO(subDate, 2), '04:05', 149, 'subscriptions', 'YouTube Premium', 'Auto-debit monthly mandate', 'Autopay', seq++),
          makeTx(addDaysISO(subDate, 6), '11:20', 299, 'recharge_data', 'Jio 5G Plan', '28-day prepaid mobile recharge', 'UPI', seq++),
        );
      } else if (personaId === 'hostel_student') {
        transactions.push(
          makeTx(subDate, '02:45', 199, 'subscriptions', 'Netflix Mobile+', 'UPI Autopay recurring OTT plan', 'Autopay', seq++),
          makeTx(addDaysISO(subDate, 3), '05:10', 299, 'subscriptions', 'JioHotstar Super', 'Monthly auto-debit mandate', 'Autopay', seq++),
          makeTx(addDaysISO(subDate, 5), '01:22', 149, 'subscriptions', 'Spotify', 'Auto-renew music plan', 'Autopay', seq++),
          makeTx(addDaysISO(subDate, 7), '10:15', 349, 'recharge_data', 'Airtel Prepaid', 'Monthly unlimited 5G plan', 'UPI', seq++),
        );
      } else {
        transactions.push(
          makeTx(subDate, '03:40', 59, 'subscriptions', 'Spotify Student', 'Verified student autopay', 'Autopay', seq++),
          makeTx(addDaysISO(subDate, 4), '10:00', 299, 'recharge_data', 'Jio Recharge', 'Monthly mobile data', 'UPI', seq++),
          makeTx(addDaysISO(subDate, 8), '17:00', 450, 'stationery_study', 'Commerce Mock Tests', 'Accounts & Eco practice series', 'UPI', seq++),
        );
      }
    }

    // Monthly goal transfer on the 18th/48th/78th
    const goalDate = addDaysISO(startISO, baseDay + 12);
    if (goalDate <= ANCHOR_TODAY_ISO) {
      const saveAmt = personaId === 'day_scholar' ? 600 : personaId === 'hostel_student' ? 900 : 1200;
      transactions.push(
        makeTx(goalDate, '20:05', saveAmt, 'goal_transfer', personaId === 'hostel_student' ? 'Kindle / Tablet Fund' : 'Sony Headphones Fund', 'Monthly goal reserve transfer', 'UPI', seq++, 'goal_1'),
      );
    }
  }

  // Daily realistic micro-spend transactions across 90 days
  for (let d = 0; d < 90; d++) {
    const dateISO = addDaysISO(startISO, d);
    const dt = new Date(`${dateISO}T12:00:00`);
    const dow = dt.getDay();
    const isWknd = dow === 0 || dow === 6;

    if (personaId === 'day_scholar') {
      // Frequent chai/tapri micro-leak
      if (!isWknd && rng() < 0.72) {
        const amt = 20 + Math.floor(rng() * 3) * 10; // ₹20, ₹30, ₹40
        transactions.push(
          makeTx(dateISO, `16:${15 + Math.floor(rng() * 40)}`, amt, 'snacks_chai', 'Sharma Tapri Chai', 'Post-school chai & bun maska', 'UPI', seq++),
        );
      }
      // Momos corner 2-3x/week
      if (rng() < 0.34) {
        const amt = 50 + Math.floor(rng() * 4) * 15;
        transactions.push(
          makeTx(dateISO, `17:${10 + Math.floor(rng() * 45)}`, amt, 'snacks_chai', 'Momos Corner', 'Half/full plate veg momos', 'UPI', seq++),
        );
      }
      // School canteen
      if (!isWknd && rng() < 0.55) {
        const amt = 35 + Math.floor(rng() * 4) * 10;
        transactions.push(
          makeTx(dateISO, `11:${20 + Math.floor(rng() * 25)}`, amt, 'food_canteen', 'School Canteen', 'Lunch patty / dosa / poha', rng() < 0.65 ? 'UPI' : 'Cash', seq++),
        );
      }
      // Local auto commute
      if (!isWknd && rng() < 0.45) {
        transactions.push(
          makeTx(dateISO, `08:${10 + Math.floor(rng() * 20)}`, 25, 'transport', 'Shared Auto', 'Coaching / school commute', rng() < 0.5 ? 'Cash' : 'UPI', seq++),
        );
      }
      // Late-night Zomato / Swiggy / Blinkit leak (mostly Fri/Sat/Sun or stress study nights)
      if ((isWknd && rng() < 0.42) || (!isWknd && rng() < 0.09)) {
        const late = rng() < 0.65;
        const app = rng() < 0.55 ? 'Zomato' : 'Blinkit';
        const amt = app === 'Zomato' ? 185 + Math.floor(rng() * 6) * 25 : 110 + Math.floor(rng() * 5) * 20;
        transactions.push(
          makeTx(
            dateISO,
            late ? `22:${15 + Math.floor(rng() * 40)}` : `19:${15 + Math.floor(rng() * 35)}`,
            amt,
            'delivery',
            app,
            app === 'Zomato' ? 'Late-night roll/fries + delivery fee' : 'Midnight snacks & cold coffee',
            'UPI',
            seq++,
          ),
        );
      }
      // Occasional stationery / xerox
      if (d % 13 === 4) {
        transactions.push(
          makeTx(dateISO, '15:40', 45 + Math.floor(rng() * 4) * 20, 'stationery_study', 'Xerox & Notes Hub', 'Accountancy ledger prints', 'UPI', seq++),
        );
      }
      // Weekend turf / gaming / movie
      if (isWknd && rng() < 0.22) {
        transactions.push(
          makeTx(dateISO, '18:20', 180 + Math.floor(rng() * 3) * 60, 'gaming_entertainment', rng() < 0.5 ? 'Box Cricket Turf' : 'Cinema / BMS', 'Weekend split with friends', 'UPI', seq++),
        );
      }
    } else if (personaId === 'hostel_student') {
      if (rng() < 0.78) {
        const hr = rng() < 0.55 ? '22' : '17';
        transactions.push(
          makeTx(dateISO, `${hr}:${10 + Math.floor(rng() * 48)}`, 65 + Math.floor(rng() * 4) * 15, 'snacks_chai', 'Night Canteen Maggi', 'Masala maggi + chai hostel run', 'UPI', seq++),
        );
      }
      if (rng() < 0.36) {
        const app = rng() < 0.5 ? 'Swiggy' : 'Zepto';
        transactions.push(
          makeTx(dateISO, `23:${Math.floor(rng() * 50)}`, app === 'Swiggy' ? 230 + Math.floor(rng() * 5) * 30 : 145 + Math.floor(rng() * 5) * 25, 'delivery', app, 'Late-night craving + surge fee', 'UPI', seq++),
        );
      }
      if (!isWknd && rng() < 0.6) {
        transactions.push(
          makeTx(dateISO, '13:05', 55 + Math.floor(rng() * 3) * 10, 'food_canteen', 'Mess Extras & Juice', 'Fresh lime / extra paneer', 'UPI', seq++),
        );
      }
      if (d % 7 === 3) {
        transactions.push(
          makeTx(dateISO, '19:00', 120, 'health_misc', 'Campus Laundry', 'Weekly wash & fold', 'UPI', seq++),
        );
      }
      if (isWknd && rng() < 0.3) {
        transactions.push(
          makeTx(dateISO, '16:40', 380 + Math.floor(rng() * 4) * 90, 'shopping_lifestyle', rng() < 0.5 ? 'Myntra' : 'Nykaa', 'Impulse weekend sale pick', 'UPI', seq++),
        );
      }
    } else {
      // coaching_hustler: disciplined, lots of small transport + prints, minimal delivery
      if (!isWknd && rng() < 0.85) {
        transactions.push(
          makeTx(dateISO, '07:50', 20, 'transport', 'City Bus / Auto', 'School + evening coaching hop', 'Cash', seq++),
        );
      }
      if (!isWknd && rng() < 0.45) {
        transactions.push(
          makeTx(dateISO, '16:05', 15 + Math.floor(rng() * 2) * 10, 'snacks_chai', 'Corner Chai', 'Between school & tuition tea', 'UPI', seq++),
        );
      }
      if (d % 9 === 2) {
        transactions.push(
          makeTx(dateISO, '14:20', 80 + Math.floor(rng() * 3) * 25, 'stationery_study', 'Shree Book Depot', 'Business Studies sample papers', 'UPI', seq++),
        );
      }
      if (isWknd && rng() < 0.25) {
        transactions.push(
          makeTx(dateISO, '20:30', 140, 'food_canteen', 'South Indian Tiffin', 'Masala dosa dinner', 'UPI', seq++),
        );
      }
      if (d % 30 === 21) {
        transactions.push(
          makeTx(dateISO, '18:00', 150, 'gift_cashback', 'UPI Cashback', 'Monthly reward credit', 'UPI', seq++),
        );
      }
    }
  }

  // Add one crisp shopping impulse last week for Day Scholar so Cool-Off feels immediate
  if (personaId === 'day_scholar') {
    transactions.push(
      makeTx(addDaysISO(ANCHOR_TODAY_ISO, -5), '21:48', 499, 'shopping_lifestyle', 'Zudio', 'Graphic hoodie impulse buy', 'UPI', seq++),
      makeTx(addDaysISO(ANCHOR_TODAY_ISO, -2), '10:30', 200, 'gift_cashback', 'Grandparent Gift', 'Small Diwali/winter leftover bonus', 'Cash', seq++),
    );
  }

  const goals: SavingsGoal[] =
    personaId === 'hostel_student'
      ? [
          {
            id: 'goal_1',
            name: 'iPad / Study Tablet',
            targetPaise: rupeesToPaise(24000),
            savedPaise: rupeesToPaise(8400),
            targetDate: '2027-06-15',
            monthlyPlannedPaise: rupeesToPaise(2200),
            priority: 1,
            note: 'Notes, PDF textbooks & Econ diagrams.',
            createdAt: '2026-09-20',
          },
          {
            id: 'goal_2',
            name: 'Emergency Buffer',
            targetPaise: rupeesToPaise(5000),
            savedPaise: rupeesToPaise(2100),
            targetDate: '2027-03-01',
            monthlyPlannedPaise: rupeesToPaise(900),
            priority: 2,
            note: '1-month hostel & medicine cushion.',
            createdAt: '2026-09-20',
          },
        ]
      : personaId === 'coaching_hustler'
        ? [
            {
              id: 'goal_1',
              name: 'Laptop Upgrade Fund',
              targetPaise: rupeesToPaise(35000),
              savedPaise: rupeesToPaise(14200),
              targetDate: '2027-07-01',
              monthlyPlannedPaise: rupeesToPaise(2600),
              priority: 1,
              note: 'Self-funded from tutoring income.',
              createdAt: '2026-09-20',
            },
            {
              id: 'goal_2',
              name: 'CA Foundation Books',
              targetPaise: rupeesToPaise(6000),
              savedPaise: rupeesToPaise(2800),
              targetDate: '2027-03-20',
              monthlyPlannedPaise: rupeesToPaise(900),
              priority: 2,
              note: 'Prep kit + calculator.',
              createdAt: '2026-09-20',
            },
          ]
        : [
            {
              id: 'goal_1',
              name: 'Sony WH-CH720N Headphones',
              targetPaise: rupeesToPaise(7990),
              savedPaise: rupeesToPaise(3200),
              targetDate: '2027-03-15',
              monthlyPlannedPaise: rupeesToPaise(1600),
              priority: 1,
              note: 'Noise-cancelling for study sessions & commute.',
              createdAt: '2026-09-20',
            },
            {
              id: 'goal_2',
              name: 'Class 12 Trip Reserve',
              targetPaise: rupeesToPaise(5000),
              savedPaise: rupeesToPaise(1450),
              targetDate: '2027-04-30',
              monthlyPlannedPaise: rupeesToPaise(800),
              priority: 2,
              note: 'Outstation excursion without asking parents extra.',
              createdAt: '2026-09-20',
            },
            {
              id: 'goal_3',
              name: 'Rainy-Day Cash Buffer',
              targetPaise: rupeesToPaise(2000),
              savedPaise: rupeesToPaise(900),
              targetDate: '2027-02-28',
              monthlyPlannedPaise: rupeesToPaise(400),
              priority: 3,
              note: 'Minimum emergency cushion in Cash A/c 1002.',
              createdAt: '2026-09-20',
            },
          ];

  const coolingVault: CoolingItem[] = [
    {
      id: 'cool_1',
      title: 'Limited-Edition Canvas Sneakers',
      merchant: 'Myntra',
      amountPaise: rupeesToPaise(1299),
      category: 'shopping_lifestyle',
      reason: 'Late-night reel impulse — wait 24h before unlocking.',
      createdAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
      unlockAt: new Date(Date.now() + 18 * 3600 * 1000).toISOString(),
      status: 'cooling',
      goalId: 'goal_1',
    },
  ];

  const budgetCaps: BudgetCap[] = [
    {
      id: 'cap_1',
      category: 'snacks_chai',
      monthlyCapPaise: rupeesToPaise(personaId === 'coaching_hustler' ? 350 : 650),
      source: 'user',
    },
    {
      id: 'cap_2',
      category: 'delivery',
      monthlyCapPaise: rupeesToPaise(personaId === 'hostel_student' ? 1200 : 750),
      source: 'user',
    },
  ];

  const sumGoalSaved = goals.reduce((s, g) => s + g.savedPaise, 0);
  const sumGoalTransfers = transactions
    .filter((t) => t.kind === 'goal_transfer')
    .reduce((s, t) => s + t.amountPaise, 0);
  const openingGoalReservePaise = Math.max(0, sumGoalSaved - sumGoalTransfers);

  const weekKey = getISOWeekKey();
  return {
    version: 1,
    profile: {
      studentName:
        personaId === 'day_scholar' ? 'Aarav' : personaId === 'hostel_student' ? 'Meera' : 'Rohan',
      gradeLabel:
        personaId === 'day_scholar'
          ? 'Class 11 Commerce'
          : personaId === 'hostel_student'
            ? 'Class 12 Humanities (Hostel)'
            : 'Class 12 Commerce + Tutoring',
      personaId,
      monthlyAllowancePaise: rupeesToPaise(
        personaId === 'coaching_hustler' ? 5800 : allowance,
      ),
      openingBalancePaise: rupeesToPaise(openingBal),
      openingGoalReservePaise,
      annualSipReturnPct: 12,
      aiMode: 'deterministic',
      geminiModel: 'gemini-2.5-flash',
    },
    transactions,
    goals,
    coolingVault,
    budgetCaps,
    subscriptionOverrides: {},
    reminders: {
      enabled: true,
      dayOfWeek: 0, // Sunday
      hour: 19,
      minute: 0,
      streakWeeks: 3,
      lastCompletedWeekKey: null,
      weeklyCommitments: [
        {
          id: createId('cmt'),
          weekKey,
          title: 'Carry water bottle & skip evening cold coffee 3 days',
          estimatedSavingPaise: rupeesToPaise(150),
          done: false,
        },
        {
          id: createId('cmt'),
          weekKey,
          title: 'No Zomato/Swiggy orders after 10 PM',
          estimatedSavingPaise: rupeesToPaise(250),
          done: false,
        },
      ],
    },
    coachMessages: [
      {
        id: 'msg_welcome',
        role: 'assistant',
        engine: 'deterministic',
        createdAt: '2026-12-19T12:00:00.000Z',
        content:
          `Welcome to **Hisaab** — your double-entry student budget coach. Ask me anything in English or Hinglish about your silent micro-leaks, autopay subscriptions, savings goals, affordability checks (*"Can I afford a ₹1,200 ticket?"*), or your live Trial Balance.\n\nEvery rupee cited comes directly from your account book — zero guesswork.`,
      },
    ],
    onboardingDismissed: false,
    lastUpdated: new Date().toISOString(),
  };
}
