import type { EducationLevel, UserProfile } from '@/lib/types';

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

const STATE_ALIASES: Array<{ state: string; patterns: string[] }> = [
  { state: 'Uttar Pradesh', patterns: ['uttar pradesh', 'उत्तर प्रदेश', 'यूपी', ' up ', 'lucknow', 'varanasi', 'kanpur', 'noida'] },
  { state: 'Maharashtra', patterns: ['maharashtra', 'महाराष्ट्र', 'mumbai', 'pune', 'nagpur', 'nashik'] },
  { state: 'Karnataka', patterns: ['karnataka', 'कर्नाटक', 'bengaluru', 'bangalore', 'mysuru'] },
  { state: 'Bihar', patterns: ['bihar', 'बिहार', 'patna', 'gaya', 'muzaffarpur'] },
  { state: 'Rajasthan', patterns: ['rajasthan', 'राजस्थान', 'jaipur', 'jodhpur', 'udaipur', 'kota'] },
  { state: 'Tamil Nadu', patterns: ['tamil nadu', 'तमिलनाडु', 'chennai', 'coimbatore'] },
  { state: 'Madhya Pradesh', patterns: ['madhya pradesh', 'मध्य प्रदेश', 'bhopal', 'indore'] },
  { state: 'Gujarat', patterns: ['gujarat', 'गुजरात', 'ahmedabad', 'surat', 'vadodara'] },
  { state: 'West Bengal', patterns: ['west bengal', 'पश्चिम बंगाल', 'kolkata'] },
  { state: 'Delhi', patterns: ['delhi', 'दिल्ली', 'new delhi'] },
  { state: 'Telangana', patterns: ['telangana', 'तेलंगाना', 'hyderabad'] },
  { state: 'Kerala', patterns: ['kerala', 'केरल', 'kochi', 'thiruvananthapuram'] },
  { state: 'Odisha', patterns: ['odisha', 'ओडिशा', 'bhubaneswar'] },
  { state: 'Punjab', patterns: ['punjab', 'पंजाब', 'ludhiana', 'amritsar'] },
  { state: 'Haryana', patterns: ['haryana', 'हरियाणा', 'gurugram', 'faridabad'] },
  { state: 'Jharkhand', patterns: ['jharkhand', 'झारखंड', 'ranchi'] },
  { state: 'Assam', patterns: ['assam', 'असम', 'guwahati'] },
];

export function parseProfileOffline(rawText: string): Partial<UserProfile> {
  const padded = ` ${rawText.toLowerCase()} `;
  const profile: Partial<UserProfile> = {};

  // State
  for (const entry of STATE_ALIASES) {
    if (entry.patterns.some((p) => padded.includes(p))) {
      profile.state = entry.state;
      break;
    }
  }

  // Category
  if (/\b(sc|scheduled caste|दलित|अनुसूचित जाति)\b/i.test(rawText) || rawText.includes('अनुसूचित जाति')) {
    profile.category = 'SC';
  } else if (/\b(st|scheduled tribe|आदिवासी|अनुसूचित जनजाति)\b/i.test(rawText) || rawText.includes('अनुसूचित जनजाति')) {
    profile.category = 'ST';
  } else if (/\b(obc|other backward|ओबीसी|पिछड़ा वर्ग)\b/i.test(rawText) || rawText.includes('ओबीसी')) {
    profile.category = 'OBC';
  } else if (/\b(ews|economically weaker|ईडब्ल्यूएस)\b/i.test(rawText) || rawText.includes('ईडब्ल्यूएस')) {
    profile.category = 'EWS';
  } else if (/\b(minority|muslim|christian|sikh|buddhist|jain|parsi|अल्पसंख्यक)\b/i.test(rawText) || rawText.includes('अल्पसंख्यक')) {
    profile.category = 'Minority';
  } else if (/\b(general|gen|unreserved|सामान्य)\b/i.test(rawText) || rawText.includes('सामान्य')) {
    profile.category = 'General';
  }

  // Gender
  if (/\b(female|girl|woman|daughter|she|her|छात्रा|लड़की|महिला|बेटी|बालिका)\b/i.test(rawText) || rawText.includes('छात्रा') || rawText.includes('लड़की') || rawText.includes('महिला')) {
    profile.gender = 'Female';
  } else if (/\b(male|boy|man|son|he|him|छात्र|लड़का|पुरुष|बेटा)\b/i.test(rawText) || rawText.includes('लड़का') || rawText.includes('पुरुष')) {
    profile.gender = 'Male';
  } else if (/\b(other|non-binary|transgender|अन्य)\b/i.test(rawText)) {
    profile.gender = 'Other';
  }

  // Education
  const educPatterns: Array<[EducationLevel, RegExp]> = [
    ['Postgraduate', /\b(pg|postgraduate|post graduate|m\.?tech|m\.?sc|m\.?a|mba|mca|masters?|स्नातकोत्तर|एमए|एमटेक)\b/i],
    ['Undergraduate', /\b(ug|undergraduate|b\.?tech|b\.?e|b\.?sc|b\.?a|b\.?com|bca|bba|college|degree|engineering|स्नातक|बीटेक|बीए|बीएससी|कॉलेज)\b/i],
    ['Diploma/ITI', /\b(diploma|polytechnic|iti|डिप्लोमा|पॉलिटेक्निक)\b/i],
    ['Class 11-12', /\b(class\s*(11|12)|11th|12th|inter|intermediate|higher secondary|hsc|कक्षा\s*(11|12)|12वीं|11वीं|इंटर)\b/i],
    ['Class 9-10', /\b(class\s*(9|10)|9th|10th|matric|ssc|high school|कक्षा\s*(9|10)|10वीं|9वीं)\b/i],
  ];
  for (const [level, regex] of educPatterns) {
    if (regex.test(rawText)) {
      profile.educationLevel = level;
      break;
    }
  }

  // Income (supports lakh/lac/लाख, k/thousand/हजार, and raw INR numbers)
  const lakhMatch = rawText.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs|लाख)/i);
  const kMatch = rawText.match(/(\d+(?:\.\d+)?)\s*(?:k|thousand|हजार|हज़ार)/i);
  const rsMatch = rawText.match(/(?:rs\.?|inr|₹)?\s*([\d,]{5,8})(?:\s*(?:\/yr|per year|annual|yearly|सालाना|वार्षिक))?/i);

  if (lakhMatch) {
    profile.annualIncomeInr = Math.round(parseFloat(lakhMatch[1]) * 100000);
  } else if (kMatch) {
    profile.annualIncomeInr = Math.round(parseFloat(kMatch[1]) * 1000);
  } else if (rsMatch) {
    const num = parseInt(rsMatch[1].replace(/,/g, ''), 10);
    if (!Number.isNaN(num) && num >= 10000 && num <= 10000000) {
      profile.annualIncomeInr = num;
    }
  }

  // Marks %
  const marksMatch = rawText.match(/(\d{1,3}(?:\.\d+)?)\s*(?:%|percent|percentage|प्रतिशत|मार्क्स|अंक)/i);
  if (marksMatch) {
    const pct = parseFloat(marksMatch[1]);
    if (!Number.isNaN(pct) && pct >= 0 && pct <= 100) {
      profile.marksPercent = pct;
    }
  }

  return profile;
}
