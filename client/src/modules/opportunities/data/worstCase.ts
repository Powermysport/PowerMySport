import type { Opportunity } from "../services/opportunities";

// ─── Worst-case fixtures for /dev/break-ui/scholarships ─────────────────
//
// Every value is a realistic pattern or the real limit from
// server/src/shared/validation/opportunityFormat.ts (title 160, owner name 160,
// benefit summary 300, amount note 200, eligibility level 600, sports 20).
// Mixed across rows on purpose: real lists never break in one place at once.

export type FixtureKey = "demo" | "worst" | "empty" | "one" | "many";

export const FIXTURE_KEYS: FixtureKey[] = ["demo", "worst", "empty", "one", "many"];

const base = (
  overrides: Partial<Opportunity> & Pick<Opportunity, "slug" | "title">
): Opportunity => ({
  track: "scholarship",
  category: "government",
  summary: "A summary.",
  owner: { name: "Sports Authority of India", type: "government" },
  sports: [],
  allSports: true,
  geography: { scope: "india" },
  selection: "apply",
  benefit: { summary: "Fee support for the year." },
  cycle: { keyDates: [] },
  lastVerifiedOn: "2026-10-29",
  cycleState: "rolling",
  stale: false,
  ...overrides,
});

export const TODAY = "2026-11-28";

export const CATEGORIES = ["government", "federation", "international", "company", "university"];

export const DEMO: Opportunity[] = [
  base({ slug: "d1", title: "Khelo India Athlete Scheme", category: "government" }),
  base({ slug: "d2", title: "State Sports Quota", category: "government" }),
  base({ slug: "d3", title: "ITF Junior Grant", category: "international" }),
  base({ slug: "d4", title: "Foundation Award", category: "company" }),
  base({ slug: "d5", title: "Tata Sports Fund", category: "company" }),
  base({ slug: "d6", title: "Indira University Scholarship", category: "university" }),
  base({ slug: "d7", title: "Lovely Professional Grant", category: "university" }),
  base({ slug: "d8", title: "MIT-WPU Elite", category: "university" }),
  base({ slug: "d9", title: "Amity Sports Waiver", category: "university" }),
];

const LONG_TITLE =
  "Maharaja Ranjit Singh Punjab Technical University Chancellor's Merit-cum-Sports Excellence Scholarship for Outstanding Junior Tennis Players, 2026-27";
const LONG_OWNER =
  "Dr. A.P.J. Abdul Kalam Technological University, Directorate of Sports and Youth Welfare, Thiruvananthapuram, Kerala";
const LONG_NOTE =
  "Paid in two instalments directly to the college fee account, subject to the athlete keeping a minimum of 75% attendance and a state-level ranking in the preceding season";
const TWENTY_SPORTS = [
  "tennis",
  "badminton",
  "chess",
  "table-tennis",
  "cricket",
  "football",
  "hockey",
  "athletics",
  "swimming",
  "squash",
  "golf",
  "boxing",
  "wrestling",
  "archery",
  "shooting",
  "weightlifting",
  "kabaddi",
  "kho-kho",
  "volleyball",
  "basketball",
];

export const WORST: Opportunity[] = [
  // Government: a long list, so the sidebar and sections have something to scroll past.
  base({
    slug: "w1",
    title: LONG_TITLE,
    category: "government",
    owner: { name: LONG_OWNER, type: "government" },
    benefit: {
      summary: LONG_NOTE,
      amount: { value: 12345678, currency: "INR", period: "year", note: LONG_NOTE },
    },
    eligibility: { ageMin: 3, ageMax: 40, gender: "female", level: "National level" },
    sports: TWENTY_SPORTS,
    allSports: false,
    geography: { scope: "state", state: "Dadra and Nagar Haveli and Daman and Diu" },
    cycleState: "open",
    cycle: { label: "2026-27", closesOn: "2026-11-29", keyDates: [] },
  }),
  base({ slug: "w2", title: "J", category: "government", benefit: { summary: "A" } }),
  base({
    slug: "w3",
    title: "AITA-U14-Girls-Nationals-Scholarship-2026-27-Tier-1-Merit-Based-Fee-Waiver-Programme",
    category: "government",
    owner: {
      name: "bartholomew.fitzgerald@northwind-industries-holdings.example.com",
      type: "company",
    },
  }),
  base({
    slug: "w4",
    title: "भारतीय खेल प्राधिकरण खेलो इंडिया एथलीट छात्रवृत्ति योजना",
    category: "government",
    owner: { name: "खेल मंत्रालय, भारत सरकार", type: "government" },
  }),
  base({
    slug: "w5",
    title: "<b>Sports</b> & Games Quota **2026** &amp; <script>alert(1)</script>",
    category: "government",
  }),
  base({ slug: "w6", title: "Same Title", category: "government", cycleState: "closed" }),
  base({ slug: "w7", title: "Same Title", category: "government", cycleState: "upcoming" }),
  {
    slug: "w8",
    track: "scholarship",
    category: "government",
    title: "No optional fields at all",
    sports: [],
    allSports: false,
    cycleState: "rolling",
    stale: false,
  },
  // International: exactly one entry, with the smallest amount.
  base({
    slug: "w9",
    title: "ITF World Tennis Tour Junior Support Grant for Players Ranked Outside the Top 500",
    category: "international",
    owner: { name: "ITF", type: "international" },
    benefit: { summary: "Travel.", amount: { value: 1, currency: "USD", period: "one-time" } },
    geography: { scope: "abroad" },
  }),
  // Companies: a plain rupee amount in lakh grouping, a two-letter title, diacritics.
  base({
    slug: "w10",
    title: "Reliance Foundation Youth Sports Scholarship",
    category: "company",
    benefit: {
      summary:
        "Up to ₹6,00,000 a year for tuition, coaching, equipment and travel across a full academic cycle, renewable for four years on performance review",
      amount: { value: 600000, currency: "INR", period: "year" },
    },
  }),
  base({ slug: "w11", title: "Jo", category: "company", owner: { name: "Jo", type: "company" } }),
  base({
    slug: "w12",
    title: "Đặng Thị Ngọc Hân Memorial Fund, Hà Nội, Vietnamese Diaspora Athletes Support",
    category: "company",
  }),
  // Universities: where a user actually lands from the sidebar.
  base({
    slug: "w13",
    title: "🦊 Fox University Sports Scholarship",
    category: "university",
    owner: { name: "👩🏽‍💻 Priya Foundation", type: "company" },
  }),
  base({
    slug: "w14",
    title: "نور الهدى عبد الرحمن، منحة رياضية للجامعات",
    category: "university",
  }),
  base({
    slug: "w15",
    title: "Benachrichtigungseinstellungen-Sportstipendium-der-Universität-Heidelberg",
    category: "university",
  }),
  base({
    slug: "w16",
    title: LONG_TITLE,
    category: "university",
    benefit: { summary: LONG_NOTE, amount: { value: 100, currency: "INR", period: "month" } },
    eligibility: {
      ageNote: "Age on 1 January of the admission year, as measured by the Board certificate",
    },
  }),
  base({
    slug: "w17",
    title: "Full waiver",
    category: "university",
    benefit: {
      summary: "Fee waiver",
      amount: { value: 1000000000, currency: "INR", period: "total" },
    },
  }),
  base({ slug: "w18", title: "  Spaced   Out  ", category: "university" }),
];

export const ONE: Opportunity[] = [WORST[0]!];

const MANY_CATEGORIES = ["government", "company", "university", "international"] as const;

export const MANY: Opportunity[] = Array.from({ length: 1000 }, (_, index) =>
  base({
    slug: `m${index}`,
    title: `Entry ${index + 1}: ${index % 3 === 0 ? LONG_TITLE : "Sports scholarship"}`,
    category: MANY_CATEGORIES[index % MANY_CATEGORIES.length]!,
  })
);

export function fixtureFor(key: FixtureKey): Opportunity[] {
  switch (key) {
    case "worst":
      return WORST;
    case "empty":
      return [];
    case "one":
      return ONE;
    case "many":
      return MANY;
    default:
      return DEMO;
  }
}
