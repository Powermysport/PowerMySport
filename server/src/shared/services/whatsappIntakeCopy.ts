import type { EnquiryCategory } from "../../client/models/WhatsAppEnquiry";
import { currentLanguage, type Language } from "./whatsappLanguage";

/**
 * What the adaptive intake says to a parent, in English, Hindi and Punjabi: the questions, the
 * summary, the buttons and the line that says the team has the request. The intake's logic stays in
 * whatsappAdaptiveIntake.ts; only words live here, and the English is the source for the English
 * constants that file still exports.
 *
 * The team's own summary of a request is always English, whatever language the parent chose: it
 * does not use this file.
 *
 * Hindi is in Devanagari and Punjabi in Gurmukhi; PowerMySport, CBSE and the like stay in Latin
 * letters. The Hindi and Punjabi are first drafts for a native speaker's review.
 */

export type IntakeField =
  | "sport"
  | "age"
  | "city"
  | "area"
  | "timing"
  | "format"
  | "budget"
  | "grade"
  | "admission"
  | "targets"
  | "state"
  | "support"
  | "hours"
  | "experience"
  | "goal";

type ByCategory = Partial<Record<EnquiryCategory, string>>;

export interface IntakeCopy {
  /** The word between two example places ("Kothrud or Baner"), in the language of the sentence. */
  or: string;
  question: Record<Exclude<IntakeField, "area">, string>;
  /** The area question, with an example from the parent's own city when one is known. */
  area: (example: string | undefined) => string;
  questionFor: Partial<Record<EnquiryCategory, Partial<Record<IntakeField, string>>>>;
  intro: ByCategory;
  fix: string;
  nothingChanged: string;
  whoIsItFor: string;
  notFor: (name: string) => string;
  forSomeoneElse: string;
  whichChild: (names: string) => string;
  profile: (name: string, taken: string[], city: string | undefined) => string;
  acknowledgement: (reference: string, extra: string) => string;
  ackExtra: ByCategory;
  ackExtraDefault: string;
  lateInfo: (reference: string) => string;
  alreadyDone: string;
  yes: string;
  change: string;
  skip: string;
  summary: {
    header: string;
    child: string;
    yearsOld: (age: number) => string;
    sport: string;
    location: string;
    playingContext: string;
    request: string;
    correct: string;
  };
  labels: Record<string, string>;
  display: Record<string, string>;
  taps: Record<string, string>;
}

const en: IntakeCopy = {
  or: "or",
  question: {
    sport: "Which sport does your child play?",
    age: "How old is your child?",
    city: "Which city are you based in?",
    timing: "What days and times work best? For example weekday evenings or weekend mornings.",
    format: "Would you prefer group sessions or one-to-one?",
    budget: "Do you have a monthly budget in mind? You can skip this.",
    grade: "Which class is your child in, and which board? For example Class 9, CBSE.",
    admission: "Is this for school admission, college admission, or both?",
    targets: "Are there any schools or colleges you already have in mind? You can skip this.",
    state: "Which state does your child compete or train in?",
    support: "What kind of support are you looking for? For example fees, kit or travel.",
    hours: "How many hours a week does your child train?",
    experience: "What has your child played or achieved so far, and how do they train?",
    goal: "Is there anything specific you would like us to help with?",
  },
  area: (example) =>
    `Which area or locality would suit for training?${example ? ` For example ${example}.` : ""}`,
  questionFor: {
    tournaments: {
      experience:
        "Has your child played any competitive tournaments before, or would this be the first?",
    },
    start: { experience: "Is your child just starting out, or already training somewhere?" },
    coaching: {
      experience:
        "Where is your child at in the sport: just starting, playing regularly, or competing?",
      goal: "What kind of coaching are you looking for, for example timings, budget or a coach for a tournament?",
    },
    sport: {
      experience: "Which sports does your child play or enjoy at the moment?",
      goal: "What would you like sport to do for your child, for example fitness, fun or a competitive path?",
      hours: "How many hours a week could your child give to sport?",
      budget: "Do you have a monthly budget for sport in mind? You can skip this.",
    },
    pathway: {
      experience: "How far has your child come in the sport so far?",
      goal: "What are you hoping your child's sporting path looks like?",
    },
    scholarships: {
      experience:
        "What has your child achieved so far in the sport, such as rankings, medals or state-level play?",
      goal: "Is there a particular scholarship, sponsor or institution you have in mind?",
    },
    admissions: {
      experience:
        "What level does your child play at in the sport, and what have they achieved so far?",
      goal: "What are you looking for, for example admission to a school or college through sport?",
    },
    fitness: {
      goal: "What would you like help with, for example fitness, an injury or conditioning?",
    },
    other: { goal: "What would you like help with?" },
  },
  intro: {
    tournaments: "That's great! We can help you understand the tournament pathway.",
    sport: "Happy to help you choose the right sport.",
    start: "Happy to help your child get started or improve.",
    coaching:
      "Happy to help you find a coach or book a trial. Our team will match you personally, so a few details first.",
    pathway: "Happy to help you understand the sports pathway.",
    scholarships:
      "Happy to help with scholarships and sponsorships. A few details first so our team can look at the right options.",
    admissions:
      "Happy to help with school and college admissions through sport. A few details first so our team can guide you properly.",
    fitness: "Happy to help with fitness and sports support.",
  },
  fix: "No problem. What should I change? Tell me in your own words.",
  nothingChanged:
    "I could not find anything to change in that. Tap Change something and tell me what to change, or tap Yes, correct to send it to our team.",
  whoIsItFor:
    "Who is it for? Tell me their name, age, the sport and whether they have played before.",
  notFor: (name) => `Got it, this is not for ${name}.`,
  forSomeoneElse: "Got it, this is for someone else.",
  whichChild: (names) => `Which child is this for: ${names}?`,
  profile: (name, taken, city) =>
    `From ${name}'s profile:${taken.length ? ` ${taken.join(", ")}.` : ""}${city ? ` Area: ${city}.` : ""} I'll pass these on.`,
  acknowledgement: (reference, extra) =>
    `Thank you for sharing this with PowerMySport! We've captured your request (${reference}). Our team will review the details and get back to you within 24 hours.\n\n${extra}`,
  ackExtra: {
    coaching:
      "If you have a preferred academy or any other details you'd like us to consider, you can share them here too.",
    tournaments:
      "If you have any recent tournament results or other details you'd like us to consider, you can share them here too.",
    scholarships:
      "If you have achievements, certificates or rankings you'd like us to consider, you can share them here too.",
    admissions:
      "If you have report cards, certificates or tournament results you'd like us to consider, you can share them here too.",
  },
  ackExtraDefault:
    "If there is anything else you'd like us to consider, you can share it here too.",
  lateInfo: (reference) =>
    `Thanks, I've added that to your request (${reference}). Our team will see it with the rest.`,
  alreadyDone: "That's done already. Ask me anything else, or tap Talk to our team any time.",
  yes: "Yes, correct",
  change: "Change something",
  skip: "Skip",
  summary: {
    header: "Here's what we've captured:",
    child: "Child",
    yearsOld: (age) => `${age} years old`,
    sport: "Sport",
    location: "Location",
    playingContext: "Playing context",
    request: "Your request",
    correct: "Is this summary correct?",
  },
  labels: {
    timing: "Timing",
    budget: "Budget",
    grade: "Class and board",
    targets: "Institutions in mind",
    state: "State",
    supportType: "Support wanted",
    trainingHours: "Training hours",
    sessionFormat: "Format",
    admission: "Admission",
  },
  display: {
    group: "Group",
    individual: "One-to-one",
    either: "Either",
    school: "School",
    college: "College",
    both: "School and college",
  },
  taps: {
    intake_support_fees: "Fees",
    intake_support_kit: "Kit",
    intake_support_travel: "Travel",
    intake_format_group: "Group",
    intake_format_individual: "One-to-one",
    intake_format_either: "Either",
    intake_admission_school: "School",
    intake_admission_college: "College",
    intake_admission_both: "Both",
  },
};

const hi: IntakeCopy = {
  or: "या",
  question: {
    sport: "आपका बच्चा कौन सा खेल खेलता है?",
    age: "आपके बच्चे की उम्र कितनी है?",
    city: "आप किस शहर में रहते हैं?",
    timing: "कौन से दिन और समय ठीक रहेंगे? जैसे हफ़्ते के दिन शाम को या वीकेंड की सुबह।",
    format: "आप ग्रुप क्लास पसंद करेंगे या वन-टू-वन?",
    budget: "क्या महीने का कोई बजट सोचा है? आप इसे छोड़ भी सकते हैं।",
    grade: "आपका बच्चा किस कक्षा और बोर्ड में है? जैसे कक्षा 9, CBSE।",
    admission: "यह स्कूल एडमिशन के लिए है, कॉलेज एडमिशन के लिए, या दोनों?",
    targets: "क्या आपके मन में कोई स्कूल या कॉलेज हैं? आप इसे छोड़ भी सकते हैं।",
    state: "आपका बच्चा किस राज्य में खेलता या ट्रेनिंग करता है?",
    support: "आप किस तरह की मदद चाहते हैं? जैसे फ़ीस, किट या यात्रा।",
    hours: "आपका बच्चा हफ़्ते में कितने घंटे ट्रेनिंग करता है?",
    experience: "आपके बच्चे ने अब तक क्या खेला या हासिल किया है, और वह कैसे ट्रेनिंग करता है?",
    goal: "क्या कोई ख़ास बात है जिसमें आप हमसे मदद चाहते हैं?",
  },
  area: (example) =>
    `ट्रेनिंग के लिए कौन सा इलाका या मोहल्ला ठीक रहेगा?${example ? ` जैसे ${example}।` : ""}`,
  questionFor: {
    tournaments: {
      experience: "क्या आपके बच्चे ने पहले कोई प्रतियोगी टूर्नामेंट खेला है, या यह पहला होगा?",
    },
    start: {
      experience: "क्या आपका बच्चा अभी शुरुआत कर रहा है, या कहीं पहले से ट्रेनिंग ले रहा है?",
    },
    coaching: {
      experience:
        "खेल में आपका बच्चा किस स्तर पर है: अभी शुरुआत, नियमित खेलना, या प्रतियोगिताओं में?",
      goal: "आप किस तरह की कोचिंग ढूँढ रहे हैं? जैसे समय, बजट या किसी टूर्नामेंट के लिए कोच।",
    },
    sport: {
      experience: "आपका बच्चा इस समय कौन से खेल खेलता है या उसे कौन से खेल पसंद हैं?",
      goal: "आप खेल से अपने बच्चे के लिए क्या चाहते हैं? जैसे फ़िटनेस, मज़ा या प्रतियोगी रास्ता।",
      hours: "आपका बच्चा खेल को हफ़्ते में कितने घंटे दे सकता है?",
      budget: "क्या खेल के लिए महीने का कोई बजट सोचा है? आप इसे छोड़ भी सकते हैं।",
    },
    pathway: {
      experience: "आपका बच्चा खेल में अब तक कहाँ तक पहुँचा है?",
      goal: "आप अपने बच्चे का खेल का रास्ता कैसा देखना चाहते हैं?",
    },
    scholarships: {
      experience:
        "आपके बच्चे ने खेल में अब तक क्या हासिल किया है, जैसे रैंकिंग, मेडल या राज्य स्तर का खेल?",
      goal: "क्या कोई ख़ास स्कॉलरशिप, स्पॉन्सर या संस्था आपके मन में है?",
    },
    admissions: {
      experience: "आपका बच्चा खेल में किस स्तर पर खेलता है, और अब तक उसने क्या हासिल किया है?",
      goal: "आप क्या ढूँढ रहे हैं? जैसे खेल के ज़रिए स्कूल या कॉलेज में दाख़िला।",
    },
    fitness: { goal: "आप किस बारे में मदद चाहते हैं? जैसे फ़िटनेस, चोट या कंडीशनिंग।" },
    other: { goal: "आप किस बारे में मदद चाहते हैं?" },
  },
  intro: {
    tournaments: "बहुत बढ़िया! हम आपको टूर्नामेंट का रास्ता समझाने में मदद कर सकते हैं।",
    sport: "सही खेल चुनने में आपकी मदद करके ख़ुशी होगी।",
    start: "आपके बच्चे को शुरुआत करने या बेहतर होने में मदद करके ख़ुशी होगी।",
    coaching:
      "कोच ढूँढने या ट्रायल बुक करने में आपकी मदद करके ख़ुशी होगी। हमारी टीम आपके लिए ख़ुद मिलान करेगी, इसलिए पहले कुछ जानकारी चाहिए।",
    pathway: "खेल का रास्ता समझाने में आपकी मदद करके ख़ुशी होगी।",
    scholarships:
      "स्कॉलरशिप और स्पॉन्सरशिप में मदद करके ख़ुशी होगी। पहले कुछ जानकारी दीजिए ताकि हमारी टीम सही विकल्प देख सके।",
    admissions:
      "खेल के ज़रिए स्कूल और कॉलेज दाख़िले में मदद करके ख़ुशी होगी। पहले कुछ जानकारी दीजिए ताकि हमारी टीम आपको सही मार्गदर्शन दे सके।",
    fitness: "फ़िटनेस और खेल सहायता में मदद करके ख़ुशी होगी।",
  },
  fix: "कोई बात नहीं। मुझे क्या बदलना चाहिए? अपने शब्दों में बताइए।",
  nothingChanged:
    'मुझे इसमें बदलने लायक कुछ नहीं मिला। "कुछ बदलें" पर टैप करके बताइए क्या बदलना है, या "हाँ, सही है" पर टैप करके इसे हमारी टीम को भेजें।',
  whoIsItFor: "यह किसके लिए है? उनका नाम, उम्र, खेल और क्या उन्होंने पहले खेला है, बताइए।",
  notFor: (name) => `ठीक है, यह ${name} के लिए नहीं है।`,
  forSomeoneElse: "ठीक है, यह किसी और के लिए है।",
  whichChild: (names) => `यह किस बच्चे के लिए है: ${names}?`,
  profile: (name, taken, city) =>
    `${name} की प्रोफ़ाइल से:${taken.length ? ` ${taken.join(", ")}।` : ""}${city ? ` शहर: ${city}।` : ""} मैं ये आगे भेज दूँगा।`,
  acknowledgement: (reference, extra) =>
    `PowerMySport के साथ यह साझा करने के लिए धन्यवाद! हमने आपका अनुरोध (${reference}) दर्ज कर लिया है। हमारी टीम जानकारी देखेगी और 24 घंटे के भीतर आपसे संपर्क करेगी।\n\n${extra}`,
  ackExtra: {
    coaching:
      "अगर आपके मन में कोई पसंदीदा अकादमी है या कोई और जानकारी जो आप चाहते हैं कि हम ध्यान में रखें, तो आप उसे यहाँ भी बता सकते हैं।",
    tournaments:
      "अगर आपके पास हाल के टूर्नामेंट के नतीजे या कोई और जानकारी है जो आप चाहते हैं कि हम ध्यान में रखें, तो आप उसे यहाँ भी बता सकते हैं।",
    scholarships:
      "अगर आपके पास उपलब्धियाँ, प्रमाणपत्र या रैंकिंग हैं जो आप चाहते हैं कि हम ध्यान में रखें, तो आप उन्हें यहाँ भी बता सकते हैं।",
    admissions:
      "अगर आपके पास रिपोर्ट कार्ड, प्रमाणपत्र या टूर्नामेंट के नतीजे हैं जो आप चाहते हैं कि हम ध्यान में रखें, तो आप उन्हें यहाँ भी बता सकते हैं।",
  },
  ackExtraDefault: "अगर आप चाहते हैं कि हम कुछ और ध्यान में रखें, तो आप उसे यहाँ भी बता सकते हैं।",
  lateInfo: (reference) =>
    `धन्यवाद, मैंने इसे आपके अनुरोध (${reference}) में जोड़ दिया है। हमारी टीम इसे बाकी जानकारी के साथ देखेगी।`,
  alreadyDone: 'यह हो चुका है। आप कुछ भी और पूछ सकते हैं, या कभी भी "टीम से बात करें" पर टैप करें।',
  yes: "हाँ, सही है",
  change: "कुछ बदलें",
  skip: "छोड़ें",
  summary: {
    header: "हमने यह दर्ज किया है:",
    child: "बच्चा",
    yearsOld: (age) => `${age} साल`,
    sport: "खेल",
    location: "जगह",
    playingContext: "अब तक का खेल",
    request: "आपका अनुरोध",
    correct: "क्या यह सारांश सही है?",
  },
  labels: {
    timing: "समय",
    budget: "बजट",
    grade: "कक्षा और बोर्ड",
    targets: "मन में संस्थाएँ",
    state: "राज्य",
    supportType: "ज़रूरी मदद",
    trainingHours: "ट्रेनिंग के घंटे",
    sessionFormat: "तरीका",
    admission: "दाख़िला",
  },
  display: {
    group: "ग्रुप",
    individual: "वन-टू-वन",
    either: "कोई भी",
    school: "स्कूल",
    college: "कॉलेज",
    both: "स्कूल और कॉलेज",
  },
  taps: {
    intake_support_fees: "फ़ीस",
    intake_support_kit: "किट",
    intake_support_travel: "यात्रा",
    intake_format_group: "ग्रुप",
    intake_format_individual: "वन-टू-वन",
    intake_format_either: "कोई भी",
    intake_admission_school: "स्कूल",
    intake_admission_college: "कॉलेज",
    intake_admission_both: "दोनों",
  },
};

const pa: IntakeCopy = {
  or: "ਜਾਂ",
  question: {
    sport: "ਤੁਹਾਡਾ ਬੱਚਾ ਕਿਹੜੀ ਖੇਡ ਖੇਡਦਾ ਹੈ?",
    age: "ਤੁਹਾਡੇ ਬੱਚੇ ਦੀ ਉਮਰ ਕਿੰਨੀ ਹੈ?",
    city: "ਤੁਸੀਂ ਕਿਸ ਸ਼ਹਿਰ ਵਿੱਚ ਰਹਿੰਦੇ ਹੋ?",
    timing: "ਕਿਹੜੇ ਦਿਨ ਅਤੇ ਸਮਾਂ ਠੀਕ ਰਹਿਣਗੇ? ਜਿਵੇਂ ਹਫ਼ਤੇ ਦੇ ਦਿਨ ਸ਼ਾਮ ਨੂੰ ਜਾਂ ਵੀਕੈਂਡ ਦੀ ਸਵੇਰ।",
    format: "ਤੁਸੀਂ ਗਰੁੱਪ ਕਲਾਸ ਪਸੰਦ ਕਰੋਗੇ ਜਾਂ ਵਨ-ਟੂ-ਵਨ?",
    budget: "ਕੀ ਮਹੀਨੇ ਦਾ ਕੋਈ ਬਜਟ ਸੋਚਿਆ ਹੈ? ਤੁਸੀਂ ਇਸ ਨੂੰ ਛੱਡ ਵੀ ਸਕਦੇ ਹੋ।",
    grade: "ਤੁਹਾਡਾ ਬੱਚਾ ਕਿਹੜੀ ਜਮਾਤ ਅਤੇ ਬੋਰਡ ਵਿੱਚ ਹੈ? ਜਿਵੇਂ ਜਮਾਤ 9, CBSE।",
    admission: "ਇਹ ਸਕੂਲ ਦਾਖ਼ਲੇ ਲਈ ਹੈ, ਕਾਲਜ ਦਾਖ਼ਲੇ ਲਈ, ਜਾਂ ਦੋਵਾਂ ਲਈ?",
    targets: "ਕੀ ਤੁਹਾਡੇ ਮਨ ਵਿੱਚ ਕੋਈ ਸਕੂਲ ਜਾਂ ਕਾਲਜ ਹਨ? ਤੁਸੀਂ ਇਸ ਨੂੰ ਛੱਡ ਵੀ ਸਕਦੇ ਹੋ।",
    state: "ਤੁਹਾਡਾ ਬੱਚਾ ਕਿਸ ਰਾਜ ਵਿੱਚ ਖੇਡਦਾ ਜਾਂ ਟ੍ਰੇਨਿੰਗ ਕਰਦਾ ਹੈ?",
    support: "ਤੁਸੀਂ ਕਿਸ ਤਰ੍ਹਾਂ ਦੀ ਮਦਦ ਚਾਹੁੰਦੇ ਹੋ? ਜਿਵੇਂ ਫ਼ੀਸ, ਕਿੱਟ ਜਾਂ ਯਾਤਰਾ।",
    hours: "ਤੁਹਾਡਾ ਬੱਚਾ ਹਫ਼ਤੇ ਵਿੱਚ ਕਿੰਨੇ ਘੰਟੇ ਟ੍ਰੇਨਿੰਗ ਕਰਦਾ ਹੈ?",
    experience: "ਤੁਹਾਡੇ ਬੱਚੇ ਨੇ ਹੁਣ ਤੱਕ ਕੀ ਖੇਡਿਆ ਜਾਂ ਹਾਸਲ ਕੀਤਾ ਹੈ, ਅਤੇ ਉਹ ਕਿਵੇਂ ਟ੍ਰੇਨਿੰਗ ਕਰਦਾ ਹੈ?",
    goal: "ਕੀ ਕੋਈ ਖ਼ਾਸ ਗੱਲ ਹੈ ਜਿਸ ਵਿੱਚ ਤੁਸੀਂ ਸਾਡੇ ਤੋਂ ਮਦਦ ਚਾਹੁੰਦੇ ਹੋ?",
  },
  area: (example) =>
    `ਟ੍ਰੇਨਿੰਗ ਲਈ ਕਿਹੜਾ ਇਲਾਕਾ ਜਾਂ ਮੁਹੱਲਾ ਠੀਕ ਰਹੇਗਾ?${example ? ` ਜਿਵੇਂ ${example}।` : ""}`,
  questionFor: {
    tournaments: {
      experience:
        "ਕੀ ਤੁਹਾਡੇ ਬੱਚੇ ਨੇ ਪਹਿਲਾਂ ਕੋਈ ਮੁਕਾਬਲੇ ਵਾਲਾ ਟੂਰਨਾਮੈਂਟ ਖੇਡਿਆ ਹੈ, ਜਾਂ ਇਹ ਪਹਿਲਾ ਹੋਵੇਗਾ?",
    },
    start: {
      experience:
        "ਕੀ ਤੁਹਾਡਾ ਬੱਚਾ ਹੁਣੇ ਸ਼ੁਰੂਆਤ ਕਰ ਰਿਹਾ ਹੈ, ਜਾਂ ਕਿਤੇ ਪਹਿਲਾਂ ਤੋਂ ਟ੍ਰੇਨਿੰਗ ਲੈ ਰਿਹਾ ਹੈ?",
    },
    coaching: {
      experience:
        "ਖੇਡ ਵਿੱਚ ਤੁਹਾਡਾ ਬੱਚਾ ਕਿਸ ਪੱਧਰ 'ਤੇ ਹੈ: ਹੁਣੇ ਸ਼ੁਰੂਆਤ, ਨਿਯਮਿਤ ਖੇਡਣਾ, ਜਾਂ ਮੁਕਾਬਲਿਆਂ ਵਿੱਚ?",
      goal: "ਤੁਸੀਂ ਕਿਸ ਤਰ੍ਹਾਂ ਦੀ ਕੋਚਿੰਗ ਲੱਭ ਰਹੇ ਹੋ? ਜਿਵੇਂ ਸਮਾਂ, ਬਜਟ ਜਾਂ ਕਿਸੇ ਟੂਰਨਾਮੈਂਟ ਲਈ ਕੋਚ।",
    },
    sport: {
      experience: "ਤੁਹਾਡਾ ਬੱਚਾ ਇਸ ਸਮੇਂ ਕਿਹੜੀਆਂ ਖੇਡਾਂ ਖੇਡਦਾ ਹੈ ਜਾਂ ਉਸ ਨੂੰ ਕਿਹੜੀਆਂ ਖੇਡਾਂ ਪਸੰਦ ਹਨ?",
      goal: "ਤੁਸੀਂ ਖੇਡ ਤੋਂ ਆਪਣੇ ਬੱਚੇ ਲਈ ਕੀ ਚਾਹੁੰਦੇ ਹੋ? ਜਿਵੇਂ ਫਿਟਨੈਸ, ਮਜ਼ਾ ਜਾਂ ਮੁਕਾਬਲੇ ਵਾਲਾ ਰਸਤਾ।",
      hours: "ਤੁਹਾਡਾ ਬੱਚਾ ਖੇਡ ਨੂੰ ਹਫ਼ਤੇ ਵਿੱਚ ਕਿੰਨੇ ਘੰਟੇ ਦੇ ਸਕਦਾ ਹੈ?",
      budget: "ਕੀ ਖੇਡ ਲਈ ਮਹੀਨੇ ਦਾ ਕੋਈ ਬਜਟ ਸੋਚਿਆ ਹੈ? ਤੁਸੀਂ ਇਸ ਨੂੰ ਛੱਡ ਵੀ ਸਕਦੇ ਹੋ।",
    },
    pathway: {
      experience: "ਤੁਹਾਡਾ ਬੱਚਾ ਖੇਡ ਵਿੱਚ ਹੁਣ ਤੱਕ ਕਿੱਥੋਂ ਤੱਕ ਪਹੁੰਚਿਆ ਹੈ?",
      goal: "ਤੁਸੀਂ ਆਪਣੇ ਬੱਚੇ ਦਾ ਖੇਡ ਦਾ ਰਸਤਾ ਕਿਹੋ ਜਿਹਾ ਵੇਖਣਾ ਚਾਹੁੰਦੇ ਹੋ?",
    },
    scholarships: {
      experience:
        "ਤੁਹਾਡੇ ਬੱਚੇ ਨੇ ਖੇਡ ਵਿੱਚ ਹੁਣ ਤੱਕ ਕੀ ਹਾਸਲ ਕੀਤਾ ਹੈ, ਜਿਵੇਂ ਰੈਂਕਿੰਗ, ਮੈਡਲ ਜਾਂ ਰਾਜ ਪੱਧਰ ਦੀ ਖੇਡ?",
      goal: "ਕੀ ਕੋਈ ਖ਼ਾਸ ਸਕਾਲਰਸ਼ਿਪ, ਸਪਾਂਸਰ ਜਾਂ ਸੰਸਥਾ ਤੁਹਾਡੇ ਮਨ ਵਿੱਚ ਹੈ?",
    },
    admissions: {
      experience: "ਤੁਹਾਡਾ ਬੱਚਾ ਖੇਡ ਵਿੱਚ ਕਿਸ ਪੱਧਰ 'ਤੇ ਖੇਡਦਾ ਹੈ, ਅਤੇ ਹੁਣ ਤੱਕ ਉਸ ਨੇ ਕੀ ਹਾਸਲ ਕੀਤਾ ਹੈ?",
      goal: "ਤੁਸੀਂ ਕੀ ਲੱਭ ਰਹੇ ਹੋ? ਜਿਵੇਂ ਖੇਡ ਰਾਹੀਂ ਸਕੂਲ ਜਾਂ ਕਾਲਜ ਵਿੱਚ ਦਾਖ਼ਲਾ।",
    },
    fitness: { goal: "ਤੁਸੀਂ ਕਿਸ ਬਾਰੇ ਮਦਦ ਚਾਹੁੰਦੇ ਹੋ? ਜਿਵੇਂ ਫਿਟਨੈਸ, ਸੱਟ ਜਾਂ ਕੰਡੀਸ਼ਨਿੰਗ।" },
    other: { goal: "ਤੁਸੀਂ ਕਿਸ ਬਾਰੇ ਮਦਦ ਚਾਹੁੰਦੇ ਹੋ?" },
  },
  intro: {
    tournaments: "ਬਹੁਤ ਵਧੀਆ! ਅਸੀਂ ਤੁਹਾਨੂੰ ਟੂਰਨਾਮੈਂਟ ਦਾ ਰਸਤਾ ਸਮਝਾਉਣ ਵਿੱਚ ਮਦਦ ਕਰ ਸਕਦੇ ਹਾਂ।",
    sport: "ਸਹੀ ਖੇਡ ਚੁਣਨ ਵਿੱਚ ਤੁਹਾਡੀ ਮਦਦ ਕਰਕੇ ਖ਼ੁਸ਼ੀ ਹੋਵੇਗੀ।",
    start: "ਤੁਹਾਡੇ ਬੱਚੇ ਨੂੰ ਸ਼ੁਰੂਆਤ ਕਰਨ ਜਾਂ ਬਿਹਤਰ ਹੋਣ ਵਿੱਚ ਮਦਦ ਕਰਕੇ ਖ਼ੁਸ਼ੀ ਹੋਵੇਗੀ।",
    coaching:
      "ਕੋਚ ਲੱਭਣ ਜਾਂ ਟ੍ਰਾਇਲ ਬੁੱਕ ਕਰਨ ਵਿੱਚ ਤੁਹਾਡੀ ਮਦਦ ਕਰਕੇ ਖ਼ੁਸ਼ੀ ਹੋਵੇਗੀ। ਸਾਡੀ ਟੀਮ ਤੁਹਾਡੇ ਲਈ ਆਪ ਮਿਲਾਨ ਕਰੇਗੀ, ਇਸ ਲਈ ਪਹਿਲਾਂ ਕੁਝ ਜਾਣਕਾਰੀ ਚਾਹੀਦੀ ਹੈ।",
    pathway: "ਖੇਡ ਦਾ ਰਸਤਾ ਸਮਝਾਉਣ ਵਿੱਚ ਤੁਹਾਡੀ ਮਦਦ ਕਰਕੇ ਖ਼ੁਸ਼ੀ ਹੋਵੇਗੀ।",
    scholarships:
      "ਸਕਾਲਰਸ਼ਿਪ ਅਤੇ ਸਪਾਂਸਰਸ਼ਿਪ ਵਿੱਚ ਮਦਦ ਕਰਕੇ ਖ਼ੁਸ਼ੀ ਹੋਵੇਗੀ। ਪਹਿਲਾਂ ਕੁਝ ਜਾਣਕਾਰੀ ਦਿਓ ਤਾਂ ਜੋ ਸਾਡੀ ਟੀਮ ਸਹੀ ਵਿਕਲਪ ਵੇਖ ਸਕੇ।",
    admissions:
      "ਖੇਡ ਰਾਹੀਂ ਸਕੂਲ ਅਤੇ ਕਾਲਜ ਦਾਖ਼ਲੇ ਵਿੱਚ ਮਦਦ ਕਰਕੇ ਖ਼ੁਸ਼ੀ ਹੋਵੇਗੀ। ਪਹਿਲਾਂ ਕੁਝ ਜਾਣਕਾਰੀ ਦਿਓ ਤਾਂ ਜੋ ਸਾਡੀ ਟੀਮ ਤੁਹਾਨੂੰ ਸਹੀ ਅਗਵਾਈ ਦੇ ਸਕੇ।",
    fitness: "ਫਿਟਨੈਸ ਅਤੇ ਖੇਡ ਸਹਾਇਤਾ ਵਿੱਚ ਮਦਦ ਕਰਕੇ ਖ਼ੁਸ਼ੀ ਹੋਵੇਗੀ।",
  },
  fix: "ਕੋਈ ਗੱਲ ਨਹੀਂ। ਮੈਨੂੰ ਕੀ ਬਦਲਣਾ ਚਾਹੀਦਾ ਹੈ? ਆਪਣੇ ਸ਼ਬਦਾਂ ਵਿੱਚ ਦੱਸੋ।",
  nothingChanged:
    'ਮੈਨੂੰ ਇਸ ਵਿੱਚ ਬਦਲਣ ਵਾਲਾ ਕੁਝ ਨਹੀਂ ਮਿਲਿਆ। "ਕੁਝ ਬਦਲੋ" \'ਤੇ ਟੈਪ ਕਰਕੇ ਦੱਸੋ ਕੀ ਬਦਲਣਾ ਹੈ, ਜਾਂ "ਹਾਂ, ਸਹੀ ਹੈ" \'ਤੇ ਟੈਪ ਕਰਕੇ ਇਸ ਨੂੰ ਸਾਡੀ ਟੀਮ ਨੂੰ ਭੇਜੋ।',
  whoIsItFor: "ਇਹ ਕਿਸ ਲਈ ਹੈ? ਉਨ੍ਹਾਂ ਦਾ ਨਾਮ, ਉਮਰ, ਖੇਡ ਅਤੇ ਕੀ ਉਨ੍ਹਾਂ ਨੇ ਪਹਿਲਾਂ ਖੇਡਿਆ ਹੈ, ਦੱਸੋ।",
  notFor: (name) => `ਠੀਕ ਹੈ, ਇਹ ${name} ਲਈ ਨਹੀਂ ਹੈ।`,
  forSomeoneElse: "ਠੀਕ ਹੈ, ਇਹ ਕਿਸੇ ਹੋਰ ਲਈ ਹੈ।",
  whichChild: (names) => `ਇਹ ਕਿਸ ਬੱਚੇ ਲਈ ਹੈ: ${names}?`,
  profile: (name, taken, city) =>
    `${name} ਦੀ ਪ੍ਰੋਫ਼ਾਈਲ ਤੋਂ:${taken.length ? ` ${taken.join(", ")}।` : ""}${city ? ` ਸ਼ਹਿਰ: ${city}।` : ""} ਮੈਂ ਇਹ ਅੱਗੇ ਭੇਜ ਦਿਆਂਗਾ।`,
  acknowledgement: (reference, extra) =>
    `PowerMySport ਨਾਲ ਇਹ ਸਾਂਝਾ ਕਰਨ ਲਈ ਧੰਨਵਾਦ! ਅਸੀਂ ਤੁਹਾਡੀ ਬੇਨਤੀ (${reference}) ਦਰਜ ਕਰ ਲਈ ਹੈ। ਸਾਡੀ ਟੀਮ ਜਾਣਕਾਰੀ ਵੇਖੇਗੀ ਅਤੇ 24 ਘੰਟਿਆਂ ਦੇ ਅੰਦਰ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰੇਗੀ।\n\n${extra}`,
  ackExtra: {
    coaching:
      "ਜੇ ਤੁਹਾਡੇ ਮਨ ਵਿੱਚ ਕੋਈ ਪਸੰਦੀਦਾ ਅਕੈਡਮੀ ਹੈ ਜਾਂ ਕੋਈ ਹੋਰ ਜਾਣਕਾਰੀ ਜੋ ਤੁਸੀਂ ਚਾਹੁੰਦੇ ਹੋ ਕਿ ਅਸੀਂ ਧਿਆਨ ਵਿੱਚ ਰੱਖੀਏ, ਤਾਂ ਤੁਸੀਂ ਉਹ ਇੱਥੇ ਵੀ ਦੱਸ ਸਕਦੇ ਹੋ।",
    tournaments:
      "ਜੇ ਤੁਹਾਡੇ ਕੋਲ ਹਾਲ ਦੇ ਟੂਰਨਾਮੈਂਟ ਦੇ ਨਤੀਜੇ ਜਾਂ ਕੋਈ ਹੋਰ ਜਾਣਕਾਰੀ ਹੈ ਜੋ ਤੁਸੀਂ ਚਾਹੁੰਦੇ ਹੋ ਕਿ ਅਸੀਂ ਧਿਆਨ ਵਿੱਚ ਰੱਖੀਏ, ਤਾਂ ਤੁਸੀਂ ਉਹ ਇੱਥੇ ਵੀ ਦੱਸ ਸਕਦੇ ਹੋ।",
    scholarships:
      "ਜੇ ਤੁਹਾਡੇ ਕੋਲ ਪ੍ਰਾਪਤੀਆਂ, ਸਰਟੀਫਿਕੇਟ ਜਾਂ ਰੈਂਕਿੰਗ ਹਨ ਜੋ ਤੁਸੀਂ ਚਾਹੁੰਦੇ ਹੋ ਕਿ ਅਸੀਂ ਧਿਆਨ ਵਿੱਚ ਰੱਖੀਏ, ਤਾਂ ਤੁਸੀਂ ਉਹ ਇੱਥੇ ਵੀ ਦੱਸ ਸਕਦੇ ਹੋ।",
    admissions:
      "ਜੇ ਤੁਹਾਡੇ ਕੋਲ ਰਿਪੋਰਟ ਕਾਰਡ, ਸਰਟੀਫਿਕੇਟ ਜਾਂ ਟੂਰਨਾਮੈਂਟ ਦੇ ਨਤੀਜੇ ਹਨ ਜੋ ਤੁਸੀਂ ਚਾਹੁੰਦੇ ਹੋ ਕਿ ਅਸੀਂ ਧਿਆਨ ਵਿੱਚ ਰੱਖੀਏ, ਤਾਂ ਤੁਸੀਂ ਉਹ ਇੱਥੇ ਵੀ ਦੱਸ ਸਕਦੇ ਹੋ।",
  },
  ackExtraDefault:
    "ਜੇ ਤੁਸੀਂ ਚਾਹੁੰਦੇ ਹੋ ਕਿ ਅਸੀਂ ਕੁਝ ਹੋਰ ਧਿਆਨ ਵਿੱਚ ਰੱਖੀਏ, ਤਾਂ ਤੁਸੀਂ ਉਹ ਇੱਥੇ ਵੀ ਦੱਸ ਸਕਦੇ ਹੋ।",
  lateInfo: (reference) =>
    `ਧੰਨਵਾਦ, ਮੈਂ ਇਹ ਤੁਹਾਡੀ ਬੇਨਤੀ (${reference}) ਵਿੱਚ ਜੋੜ ਦਿੱਤਾ ਹੈ। ਸਾਡੀ ਟੀਮ ਇਸ ਨੂੰ ਬਾਕੀ ਜਾਣਕਾਰੀ ਨਾਲ ਵੇਖੇਗੀ।`,
  alreadyDone:
    'ਇਹ ਹੋ ਚੁੱਕਾ ਹੈ। ਤੁਸੀਂ ਕੁਝ ਵੀ ਹੋਰ ਪੁੱਛ ਸਕਦੇ ਹੋ, ਜਾਂ ਕਦੇ ਵੀ "ਟੀਮ ਨਾਲ ਗੱਲ ਕਰੋ" \'ਤੇ ਟੈਪ ਕਰੋ।',
  yes: "ਹਾਂ, ਸਹੀ ਹੈ",
  change: "ਕੁਝ ਬਦਲੋ",
  skip: "ਛੱਡੋ",
  summary: {
    header: "ਅਸੀਂ ਇਹ ਦਰਜ ਕੀਤਾ ਹੈ:",
    child: "ਬੱਚਾ",
    yearsOld: (age) => `${age} ਸਾਲ`,
    sport: "ਖੇਡ",
    location: "ਥਾਂ",
    playingContext: "ਹੁਣ ਤੱਕ ਦੀ ਖੇਡ",
    request: "ਤੁਹਾਡੀ ਬੇਨਤੀ",
    correct: "ਕੀ ਇਹ ਸਾਰ ਸਹੀ ਹੈ?",
  },
  labels: {
    timing: "ਸਮਾਂ",
    budget: "ਬਜਟ",
    grade: "ਜਮਾਤ ਅਤੇ ਬੋਰਡ",
    targets: "ਮਨ ਵਿੱਚ ਸੰਸਥਾਵਾਂ",
    state: "ਰਾਜ",
    supportType: "ਲੋੜੀਂਦੀ ਮਦਦ",
    trainingHours: "ਟ੍ਰੇਨਿੰਗ ਦੇ ਘੰਟੇ",
    sessionFormat: "ਤਰੀਕਾ",
    admission: "ਦਾਖ਼ਲਾ",
  },
  display: {
    group: "ਗਰੁੱਪ",
    individual: "ਵਨ-ਟੂ-ਵਨ",
    either: "ਕੋਈ ਵੀ",
    school: "ਸਕੂਲ",
    college: "ਕਾਲਜ",
    both: "ਸਕੂਲ ਅਤੇ ਕਾਲਜ",
  },
  taps: {
    intake_support_fees: "ਫ਼ੀਸ",
    intake_support_kit: "ਕਿੱਟ",
    intake_support_travel: "ਯਾਤਰਾ",
    intake_format_group: "ਗਰੁੱਪ",
    intake_format_individual: "ਵਨ-ਟੂ-ਵਨ",
    intake_format_either: "ਕੋਈ ਵੀ",
    intake_admission_school: "ਸਕੂਲ",
    intake_admission_college: "ਕਾਲਜ",
    intake_admission_both: "ਦੋਵੇਂ",
  },
};

export const INTAKE_COPY: Record<Language, IntakeCopy> = { en, hi, pa };

/** The intake's words in the language of the answer being written (English when none was chosen). */
export const intakeCopy = (language: Language = currentLanguage()): IntakeCopy =>
  INTAKE_COPY[language];
