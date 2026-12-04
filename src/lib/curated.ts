
/** Hand-checked structures derived from the supplied notes (every value below was copied from
 *  the dataset; `src` names the chapter id prefix it came from so the UI can link back). */

export const FINANCIAL_CATEGORIES = ["Banking & Finance", "Economy", "Government Schemes", "Reports & Rankings", "Appointments"];
export const CATEGORY_BASE: Record<string, number> = {
  "Banking & Finance": 4, Economy: 3, "Government Schemes": 3, "Reports & Rankings": 3, Appointments: 3,
  "International Affairs": 2, "Awards & Honours": 2, Sports: 2, "Science & Technology": 2, "Other Developments": 1, "Important Days": 0,
};
export const CATEGORIES = Object.keys(CATEGORY_BASE);

export const SCHEME_TOPIC_IDS: Record<string, string> = {
  "pmjdy-financial-inclusion-saturation-campaign": "pmjdy",
  "pmjjby-pmsby-atal-pension-yojana-apy": "pmjjby-pmsby-apy",
  "pradhan-mantri-mudra-yojana-pmmy": "mudra",
  "nsap-renamed-pradhan-mantri-samajik-sahayata-yojana": "nsap-pmsy",
  "ayushman-bharat-pm-jay": "pm-jay",
  "abdm-abha-nhcx-digital-health": "abdm",
  "pm-surya-ghar-muft-bijli-yojana": "pm-surya-ghar",
  "pm-surya-sarovar-yojana-pm-ssy": "pm-surya-sarovar",
  "pm-kisan-pradhan-mantri-kisan-samman-nidhi": "pm-kisan",
  "pmfby-pradhan-mantri-fasal-bima-yojana": "pmfby",
};
export const SCHEME_EXTRA_ALIASES: Record<string, string[]> = {
  "nsap-renamed-pradhan-mantri-samajik-sahayata-yojana": ["NSAP", "PMSY", "Samajik Sahayata", "National Social Assistance Programme"],
  "pmjdy-financial-inclusion-saturation-campaign": ["PMJDY", "Financial Inclusion Saturation Campaign", "Jan Dhan"],
  "pmjjby-pmsby-atal-pension-yojana-apy": ["PMJJBY", "PMSBY", "APY", "Atal Pension Yojana"],
  "pradhan-mantri-mudra-yojana-pmmy": ["MUDRA", "PMMY", "Mudra"],
  "ayushman-bharat-pm-jay": ["PM-JAY", "Ayushman Bharat"],
  "abdm-abha-nhcx-digital-health": ["ABDM", "ABHA", "NHCX", "NHA"],
  "pm-vidyalaxmi-pm-usp-csis-do-not-confuse": ["PM-Vidyalaxmi", "PM-USP CSIS", "CSIS"],
  "navya-pmkvy-4-0": ["NAVYA", "PMKVY"],
  "shipbuilding-development-porbandar-vs-vadinar": ["Shipbuilding Development", "Vadinar", "Porbandar"],
  "mission-for-cotton-productivity-kapas-kranti": ["Cotton Productivity", "Kapas Kranti"],
  "modified-udan-regional-connectivity": ["Modified UDAN", "UDAN"],
  "indiaai-mission": ["IndiaAI"],
  "jal-jeevan-mission-jjm": ["Jal Jeevan Mission", "JJM"],
  "mobile-phone-manufacturing-scheme": ["Mobile Phone Manufacturing Scheme", "Mobile Phone Scheme"],
  "national-green-hydrogen-mission-sight": ["NGHM", "SIGHT", "Green Hydrogen"],
  "pm-vikas-pradhan-mantri-virasat-ka-samvardhan": ["PM VIKAS"],
  "samudra-manthan-offshore-oil-gas-exploration": ["Samudra Manthan"],
  "pm-surya-ghar-muft-bijli-yojana": ["PM Surya Ghar", "Surya Ghar"],
  "pm-surya-sarovar-yojana-pm-ssy": ["PM Surya Sarovar", "Surya Sarovar"],
  "pmay-g-pradhan-mantri-awaas-yojana-gramin": ["PMAY-G"],
  "pmay-u-2-0-urban-housing": ["PMAY-U"],
  "day-nrlm-national-rural-livelihoods-mission": ["DAY-NRLM", "SHE-LEAPS", "SHE-Marts", "Lakhpati Didi"],
  "smile-support-for-marginalized-individuals": ["SMILE"],
  "disha-2-0-access-to-justice": ["DISHA", "Tele-Law", "Nyaya Bandhu"],
  "pmsma": ["PMSMA"],
};

// ---- charts: values copied from the notes --------------------------------
export interface ChartSpec {
  id: string;
  title: string;
  kind: "bar" | "grouped" | "stacked" | "line" | "split";
  unit: string;
  source: string; // human-readable source line
  sectionId?: string;
  topics: string[];
  note?: string;
  series?: { name: string; color?: string }[];
  data: { label: string; values: number[]; flag?: string; display?: string[] }[];
  max?: number;
}
export const CHARTS: ChartSpec[] = [
  {
    id: "imf-weo", title: "IMF World Economic Outlook: global growth forecast", kind: "grouped", unit: "% real GDP growth",
    source: "Notes: Economy, Tax and Public Finance (IMF July vs October WEO); PIB-cited release dates 8 Jul and 13 Oct 2026",
    sectionId: "banking-economy-tax-and-public-finance", topics: ["imf", "reports"],
    series: [{ name: "July 2026 update" }, { name: "October 2026 edition" }],
    data: [{ label: "2026", values: [3.0, 3.1] }, { label: "2027", values: [3.4, 3.4] }], max: 4,
  },
  {
    id: "outlays", title: "Scheme outlays approved or discussed in the notes", kind: "bar", unit: "Rs crore",
    source: "Notes: Government Schemes chapters and lecture notes. Bars marked 'recheck' are flagged in the source notes.",
    sectionId: "schemes-scheme-comparisons-and-exam-traps", topics: ["monetary-policy"],
    note: "PM-KISAN: Rs 3.15 lakh crore = Rs 315,000 crore (unit conversion only).",
    data: [
      { label: "PM-KISAN (FY27-31)", values: [315000], display: ["Rs 3.15 lakh cr"] },
      { label: "Semicon 2.0", values: [127500], flag: "recheck", display: ["Rs 1,27,500 cr"] },
      { label: "PM-VBRY", values: [99446], display: ["Rs 99,446 cr"] },
      { label: "Samudra Manthan", values: [84084], display: ["Rs 84,084 cr"] },
      { label: "PM Surya Ghar", values: [75021], display: ["Rs 75,021 cr"] },
      { label: "PM-SETU", values: [60000], display: ["Rs 60,000 cr"] },
      { label: "NSAP / PMSY", values: [53428], display: ["Rs 53,428 cr"] },
      { label: "GOBARdhan", values: [23731], display: ["Rs 23,731 cr"] },
      { label: "Green Hydrogen Mission", values: [19744], display: ["Rs 19,744 cr"] },
      { label: "IndiaAI Mission", values: [10371.92], display: ["Rs 10,371.92 cr"] },
      { label: "SME Growth Fund", values: [10000], display: ["Rs 10,000 cr"] },
      { label: "PM Surya Sarovar", values: [5070], display: ["Rs 5,070 cr"] },
    ],
  },
  {
    id: "medals", title: "India at multi-sport Games: medal split", kind: "stacked", unit: "medals",
    source: "Notes: Sports, Awards and Important Days (Asian Games 2026, Commonwealth Games 2026, Paris 2024)",
    sectionId: "banking-sports-awards-and-important-days", topics: ["sports"],
    series: [{ name: "Gold", color: "var(--chart-4)" }, { name: "Silver", color: "var(--chart-3)" }, { name: "Bronze", color: "var(--chart-2)" }],
    data: [
      { label: "Asian Games 2026 (4th)", values: [21, 27, 37] },
      { label: "Commonwealth Games 2026 (4th)", values: [13, 17, 9] },
      { label: "Paris Olympics 2024", values: [0, 1, 5] },
    ],
  },
  {
    id: "savings", title: "Small-savings interest rates, Q3 FY 2026-27 (1 Oct - 31 Dec 2026)", kind: "bar", unit: "% per annum",
    source: "Notes: Small-savings update, late Sep 2026 (rates unchanged)", sectionId: "insurance-pension-small-savings-elss-and-epfo",
    topics: ["small-savings"], max: 10,
    data: [
      { label: "SCSS", values: [8.2] }, { label: "Sukanya Samriddhi", values: [8.2] }, { label: "NSC", values: [7.7] },
      { label: "MIS", values: [7.4] }, { label: "PPF", values: [7.1] },
    ],
  },
  {
    id: "msp-margin", title: "Rabi MSP 2027-28: margin over all-India weighted average cost", kind: "bar", unit: "% margin",
    source: "Lecture notes Part 1A (MSP margin table); approved 30 Sep 2026", sectionId: "lectures-part-1a-cabinet-decisions-msp-and-extensions",
    topics: ["msp"], note: "Wheat MSP Rs 2,610 per quintal. The margin can never be below 50%.", max: 120,
    data: [
      { label: "Wheat", values: [106] }, { label: "Rapeseed & mustard", values: [96] }, { label: "Lentil (masur)", values: [92] },
      { label: "Gram (chana)", values: [59] }, { label: "Barley", values: [58] }, { label: "Safflower", values: [50] },
    ],
  },
  {
    id: "psb", title: "Public sector banks: asset quality (as heard in lectures)", kind: "grouped", unit: "%",
    source: "Lecture notes Part 1B (H1, 1 Apr - 30 Sep 2026, flagged 'check') and Part 3C (full-year figures quoted in lecture)",
    sectionId: "lectures-part-1b-banking-data-rbi-rules-and-economy", topics: ["basel-npa", "rbi"],
    series: [{ name: "Half-year (Part 1B)" }, { name: "Full-year (Part 3C)" }],
    note: "Both are figures read from spoken lectures; confirm before quoting.",
    data: [{ label: "Gross NPA", values: [1.69, 1.93] }, { label: "Net NPA", values: [0.33, 0.39] }, { label: "CRAR", values: [16.89, 16.6] }], max: 20,
  },
  {
    id: "ramsar", title: "India's Ramsar site tally in the notes", kind: "line", unit: "sites",
    source: "Notes: Current Affairs (Surha Tal 100th, June; Glaw Lake 101st, Aug; Sukhna + Sauj Jheel to 103, 15 Oct 2026)",
    sectionId: "current-october-2026", topics: ["ramsar"],
    data: [{ label: "Jun 2026", values: [100] }, { label: "Aug 2026", values: [101] }, { label: "15 Oct 2026", values: [103] }],
  },
  {
    id: "pmjdy", title: "PMJDY accounts as of 19 Aug 2026", kind: "split", unit: "crore accounts",
    source: "Notes: Current Affairs, August 2026 (PMJDY 12-year milestone)", sectionId: "current-august-2026", topics: ["pmjdy"],
    note: "Men / others = total minus women (derived: 59.09 - 32.92 = 26.17).",
    data: [{ label: "Women", values: [32.92] }, { label: "Others", values: [26.17], flag: "derived" }],
  },
];

// ---- map pins (coordinates are public geography; the facts come from the notes) -----
export interface Pin { id: string; label: string; lat: number; lon: number; fact: string; topic?: string; article?: string; region: "world" | "india" | "both" }
export const PINS: Pin[] = [
  { id: "sarnath", label: "Sarnath (Varanasi), UP", lat: 25.38, lon: 83.02, region: "both", fact: "India's 45th UNESCO World Heritage Site, inscribed 25 Jul 2026; Dhamek Stupa is here.", topic: "unesco" },
  { id: "mumbai", label: "Mumbai", lat: 19.08, lon: 72.88, region: "india", fact: "NABARD (1982) and EXIM Bank (1982) are headquartered here; RBI regulates from Mumbai.", topic: "rbi" },
  { id: "lucknow", label: "Lucknow", lat: 26.85, lon: 80.95, region: "india", fact: "SIDBI HQ (set up 2 Apr 1990). Lucknow ranked first in Swachh Vayu Survekshan 2026 (>10 lakh category).", topic: "sidbi" },
  { id: "hyderabad", label: "Hyderabad", lat: 17.39, lon: 78.49, region: "india", fact: "IRDAI and IIBI are both headquartered in Hyderabad, Telangana.", topic: "irdai" },
  { id: "delhi", label: "New Delhi", lat: 28.61, lon: 77.21, region: "india", fact: "PFRDA (est. 2003), EPFO and NHB headquarters.", topic: "pfrda" },
  { id: "bhogapuram", label: "Bhogapuram, Andhra Pradesh", lat: 18.07, lon: 83.5, region: "india", fact: "Alluri Sitarama Raju International Airport: inaugurated 1 Aug 2026; commercial operations 17 Aug 2026.", article: "2026-08-01-alluri-sitarama-raju-international-airport-inaugurated" },
  { id: "ekta", label: "Ekta Nagar (Kevadia), Gujarat", lat: 21.84, lon: 73.72, region: "india", fact: "72nd National Film Awards ceremony, 22 Sep 2026 (Dadasaheb Phalke Award 2024: Anant Nag).", topic: "awards" },
  { id: "ahmedabad", label: "Ahmedabad", lat: 23.02, lon: 72.57, region: "india", fact: "Host of the 2030 Commonwealth Games (centenary edition).", topic: "sports" },
  { id: "chandigarh", label: "Chandigarh", lat: 30.73, lon: 76.78, region: "india", fact: "Sukhna Wetland added as a Ramsar site on 15 Oct 2026 (India's tally: 103).", topic: "ramsar" },
  { id: "glasgow", label: "Glasgow", lat: 55.86, lon: -4.25, region: "world", fact: "Commonwealth Games 2026 (23 Jul - 2 Aug): India 4th, 39 medals.", topic: "sports" },
  { id: "nagoya", label: "Aichi-Nagoya", lat: 35.18, lon: 136.91, region: "world", fact: "Asian Games 2026 (19 Sep - 4 Oct): India 4th, 85 medals.", topic: "sports" },
  { id: "manila", label: "Manila", lat: 14.6, lon: 120.98, region: "world", fact: "ADB headquarters. ADB approved USD 850 million for PM Surya Ghar on 28 Jul 2026.", topic: "adb" },
  { id: "paris", label: "Paris", lat: 48.86, lon: 2.35, region: "world", fact: "UNESCO headquarters; France hosted the Inaugural International Space Summit 2026 (notes recall); CNES is France's space agency (TRISHNA partner).", topic: "unesco" },
  { id: "tashkent", label: "Tashkent, Uzbekistan", lat: 41.3, lon: 69.24, region: "world", fact: "UPI-Uzbekistan link (UZQR) via NIPL and NIPC: agreement 30 Aug 2026.", topic: "upi" },
  { id: "tokyo", label: "Japan (Mizuho Bank)", lat: 35.68, lon: 139.69, region: "world", fact: "Bank of Baroda signed an MoU with Japan's Mizuho Bank for M&A financing (July 2026 recall).", topic: "banks" },
  { id: "saltillo", label: "Saltillo, Mexico", lat: 25.43, lon: -100.99, region: "world", fact: "Archery World Cup Final 2026: Dhiraj Bommadevara men's recurve gold (memory-based recall).", topic: "people" },
];

// ---- process flows ----------------------------------------------------------
export interface FlowSpec { id: string; title: string; steps: { label: string; sub?: string; topic?: string }[]; source: string; topics: string[] }
export const FLOWS: FlowSpec[] = [
  { id: "mp-chain", title: "From RBI decision to inflation: how the monetary-policy chain reads", topics: ["rbi", "monetary-policy", "inflation"],
    source: "Notes: RBI and Monetary Policy; lecture Part 1B",
    steps: [{ label: "RBI", sub: "Central bank", topic: "rbi" }, { label: "MPC", sub: "Decides policy rate", topic: "monetary-policy" }, { label: "Repo rate", sub: "5.50% after +25 bp", topic: "monetary-policy" }, { label: "Inflation", sub: "CPI 6.1% (band 2-6%)", topic: "inflation" }, { label: "Banking Awareness", sub: "CRR, SLR, SDF, LAF", topic: "monetary-policy" }] },
  { id: "upi-abroad", title: "How UPI goes abroad", topics: ["upi", "npci"],
    source: "Notes: Digital Banking and Payment Systems; Current Affairs, Aug 2026",
    steps: [{ label: "RBI", sub: "Oversight", topic: "rbi" }, { label: "NPCI", sub: "Operates UPI", topic: "npci" }, { label: "NIPL", sub: "International arm", topic: "npci" }, { label: "Partner (e.g. NIPC, Uzbekistan)", sub: "Agreement 30 Aug 2026", topic: "upi" }, { label: "UZQR", sub: "Merchant QR payments", topic: "upi" }] },
  { id: "cabinet-rule", title: "Cabinet scheme: the three things to remember", topics: ["ministry-of-finance"],
    source: "Lecture notes Part 1A (tip from the lecturer)",
    steps: [{ label: "Purpose", sub: "What the scheme does" }, { label: "Outlay", sub: "Rs crore" }, { label: "Years", sub: "Usually 2026-27 to 2030-31 (16th FC cycle)" }] },
  { id: "digital-pairs", title: "Owner, operator, developer: platform pairs", topics: ["dpi", "payment-systems"],
    source: "Notes: Banking Mains rapid revision - institution pairs",
    steps: [{ label: "RBI", sub: "Owns NDS-OM; issues CBDC", topic: "rbi" }, { label: "CCIL", sub: "Operates NDS-OM", topic: "payment-systems" }, { label: "RBIH", sub: "Develops ULI", topic: "dpi" }, { label: "CERSAI", sub: "Maintains CKYCR", topic: "dpi" }] },
];

// ---- personalities directory ---------------------------------------------------
export const PEOPLE: { name: string; role: string; context: string; topic?: string; search: string }[] = [
  { name: "Sanjay Malhotra", role: "RBI Governor (26th)", context: "Lecture notes Part 1A; Global Fintech Fest 2026", topic: "rbi", search: "Sanjay Malhotra" },
  { name: "Tuhin Kanta Pandey", role: "SEBI Chairman (11th)", context: "Lecture notes Part 2B", topic: "sebi", search: "Tuhin Kanta Pandey" },
  { name: "Nirmala Sitharaman", role: "Finance Minister (21 Oct 2026 snapshot)", context: "Ministries and ministers table", topic: "ministry-of-finance", search: "Nirmala Sitharaman" },
  { name: "NS Raja Subramani", role: "Chief of Defence Staff; assumed charge 31 May 2026", context: "CDS sequence: Bipin Rawat, Anil Chauhan, NS Raja Subramani", search: "NS Raja Subramani" },
  { name: "Suresh N. Patel", role: "Chair, High Level Committee on Banking for Viksit Bharat (former CVC)", context: "Constituted 30 Oct 2026; six months", search: "High Level Committee on Banking" },
  { name: "Manoj Mittal", role: "CMD, SIDBI", context: "Financial institutions chapter", topic: "sidbi", search: "Manoj Mittal" },
  { name: "K.V. Shaji", role: "Head of NABARD (as stated in lecture)", context: "Lecture notes Part 2B", topic: "nabard", search: "Shaji" },
  { name: "Sivasubramanian Ramann", role: "Chairperson, PFRDA", context: "Pension notes", topic: "pfrda", search: "Sivasubramanian" },
  { name: "Anant Nag", role: "Dadasaheb Phalke Award 2024", context: "Announced 16 Sep; conferred 22 Sep 2026", topic: "awards", search: "Anant Nag" },
  { name: "Lovlina Borgohain", role: "Women's 75 kg boxing gold, Asian Games 2026", context: "Final on 2 Oct 2026 (5-0)", topic: "sports", search: "Lovlina" },
  { name: "Neeraj Chopra", role: "Silver, javelin, Paris Olympics 2024", context: "India's 6-medal Paris tally", topic: "sports", search: "Neeraj Chopra" },
  { name: "Dhiraj Bommadevara", role: "Men's recurve gold, Archery World Cup Final 2026 (Saltillo)", context: "Memory-based recall (IBPS PO Mains)", topic: "sports", search: "Dhiraj" },
  { name: "Christine Sinclair", role: "Women's international football goals record: 190 (Canada)", context: "SBI Clerk backlog recall", search: "Sinclair" },
  { name: "Shivraj Singh Chouhan", role: "Minister: Agriculture & Farmers Welfare; Rural Development", context: "21 Oct 2026 snapshot - verify before the exam", topic: "pm-kisan", search: "Shivraj" },
];

