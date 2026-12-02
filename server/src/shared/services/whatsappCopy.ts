import { pick } from "./whatsappLanguage";

/**
 * Every fixed line a parent reads on WhatsApp outside the intake questions, in English, Hindi and
 * Punjabi. This file is the one place the words live: the English constants elsewhere (the welcome
 * text, the notices) are taken from here, so a line cannot be changed in one language and forgotten
 * in the others, and a missing translation fails to compile.
 *
 * Hindi is in Devanagari and Punjabi in Gurmukhi. Brand and federation names (PowerMySport, AITA,
 * WhatsApp, PDF, STOP) stay in Latin letters. WhatsApp limits shape the short ones: a button title is
 * at most 20 characters and a list row title at most 24 (checked by the copy test).
 *
 * The Hindi and Punjabi were drafted for a first review. They want a native speaker's read before
 * launch, above all the privacy notices, which say what is kept and for how long.
 */
export interface Words {
  en: string;
  hi: string;
  pa: string;
}

export const TEXT = {
  welcomeBody: {
    en: "Hi! Welcome to PowerMySport 👋\nWe help parents understand and guide their child's sporting journey.\n\nWhat would you like help with today? You can pick below or just type your question.",
    hi: "नमस्ते! PowerMySport में आपका स्वागत है 👋\nहम माता-पिता को उनके बच्चे के खेल सफ़र को समझने और सही दिशा देने में मदद करते हैं।\n\nआज आपको किस बारे में मदद चाहिए? नीचे से चुनें या अपना सवाल सीधे लिख दें।",
    pa: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! PowerMySport ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ 👋\nਅਸੀਂ ਮਾਪਿਆਂ ਨੂੰ ਉਨ੍ਹਾਂ ਦੇ ਬੱਚੇ ਦੇ ਖੇਡ ਸਫ਼ਰ ਨੂੰ ਸਮਝਣ ਅਤੇ ਸਹੀ ਦਿਸ਼ਾ ਦੇਣ ਵਿੱਚ ਮਦਦ ਕਰਦੇ ਹਾਂ।\n\nਅੱਜ ਤੁਹਾਨੂੰ ਕਿਸ ਬਾਰੇ ਮਦਦ ਚਾਹੀਦੀ ਹੈ? ਹੇਠਾਂ ਤੋਂ ਚੁਣੋ ਜਾਂ ਆਪਣਾ ਸਵਾਲ ਸਿੱਧਾ ਲਿਖ ਦਿਓ।",
  },
  welcomeButton: { en: "Choose a topic", hi: "विषय चुनें", pa: "ਵਿਸ਼ਾ ਚੁਣੋ" },
  topicMenuBody: {
    en: "What would you like help with? Pick a topic below, or just type your question.",
    hi: "आपको किस बारे में मदद चाहिए? नीचे से कोई विषय चुनें या अपना सवाल लिख दें।",
    pa: "ਤੁਹਾਨੂੰ ਕਿਸ ਬਾਰੇ ਮਦਦ ਚਾਹੀਦੀ ਹੈ? ਹੇਠਾਂ ਤੋਂ ਕੋਈ ਵਿਸ਼ਾ ਚੁਣੋ ਜਾਂ ਆਪਣਾ ਸਵਾਲ ਲਿਖ ਦਿਓ।",
  },
  nextStepsBody: {
    en: "Would you like help taking the next step?",
    hi: "क्या आप अगला कदम उठाने में मदद चाहेंगे?",
    pa: "ਕੀ ਤੁਸੀਂ ਅਗਲਾ ਕਦਮ ਚੁੱਕਣ ਲਈ ਮਦਦ ਚਾਹੋਗੇ?",
  },
  nextStepsButton: { en: "Next steps", hi: "अगले कदम", pa: "ਅਗਲੇ ਕਦਮ" },
  feedbackBody: {
    en: "Glad I could help. Was this useful?",
    hi: "मदद करके अच्छा लगा। क्या यह उपयोगी था?",
    pa: "ਮਦਦ ਕਰਕੇ ਚੰਗਾ ਲੱਗਿਆ। ਕੀ ਇਹ ਲਾਭਦਾਇਕ ਸੀ?",
  },
  feedbackYes: { en: "Yes, helpful", hi: "हाँ, काम आया", pa: "ਹਾਂ, ਕੰਮ ਆਇਆ" },
  feedbackNo: { en: "Not really", hi: "ज़्यादा नहीं", pa: "ਬਹੁਤਾ ਨਹੀਂ" },
  feedbackThanksHelpful: {
    en: "Thank you! Message me any time you have another question about your child's sport.",
    hi: "धन्यवाद! अपने बच्चे के खेल से जुड़ा कोई और सवाल हो तो कभी भी मुझे संदेश भेजें।",
    pa: "ਧੰਨਵਾਦ! ਆਪਣੇ ਬੱਚੇ ਦੀ ਖੇਡ ਬਾਰੇ ਕੋਈ ਹੋਰ ਸਵਾਲ ਹੋਵੇ ਤਾਂ ਕਦੇ ਵੀ ਮੈਨੂੰ ਸੁਨੇਹਾ ਭੇਜੋ।",
  },
  feedbackThanksNotHelpful: {
    en: "Sorry that didn't help. I've noted it so we can improve. You can ask me again in your own words, or tap below and someone from our team will get back to you here.",
    hi: "माफ़ कीजिए, इससे मदद नहीं मिली। मैंने इसे नोट कर लिया है ताकि हम बेहतर हो सकें। आप अपने शब्दों में दोबारा पूछ सकते हैं, या नीचे टैप करें और हमारी टीम का कोई व्यक्ति यहीं आपसे संपर्क करेगा।",
    pa: "ਮਾਫ਼ ਕਰਨਾ, ਇਸ ਨਾਲ ਮਦਦ ਨਹੀਂ ਮਿਲੀ। ਮੈਂ ਇਸ ਨੂੰ ਨੋਟ ਕਰ ਲਿਆ ਹੈ ਤਾਂ ਜੋ ਅਸੀਂ ਬਿਹਤਰ ਹੋ ਸਕੀਏ। ਤੁਸੀਂ ਆਪਣੇ ਸ਼ਬਦਾਂ ਵਿੱਚ ਦੁਬਾਰਾ ਪੁੱਛ ਸਕਦੇ ਹੋ, ਜਾਂ ਹੇਠਾਂ ਟੈਪ ਕਰੋ ਅਤੇ ਸਾਡੀ ਟੀਮ ਦਾ ਕੋਈ ਮੈਂਬਰ ਇੱਥੇ ਹੀ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰੇਗਾ।",
  },
  askTeamButton: { en: "Talk to our team", hi: "टीम से बात करें", pa: "ਟੀਮ ਨਾਲ ਗੱਲ ਕਰੋ" },
  teamOfferBody: {
    en: "Is there anything this did not cover? Our team can follow up with you here.",
    hi: "क्या कुछ ऐसा रह गया जो इसमें शामिल नहीं था? हमारी टीम यहीं आपसे संपर्क कर सकती है।",
    pa: "ਕੀ ਕੁਝ ਅਜਿਹਾ ਰਹਿ ਗਿਆ ਜੋ ਇਸ ਵਿੱਚ ਸ਼ਾਮਲ ਨਹੀਂ ਸੀ? ਸਾਡੀ ਟੀਮ ਇੱਥੇ ਹੀ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰ ਸਕਦੀ ਹੈ।",
  },

  // ─── Asking the team to get back ──────────────────────────────────────────
  alreadyWithTeam: {
    en: "This is already with our team. They will get back to you here on WhatsApp with the next steps.",
    hi: "यह पहले से हमारी टीम के पास है। वे अगले कदमों के साथ यहीं WhatsApp पर आपसे संपर्क करेंगे।",
    pa: "ਇਹ ਪਹਿਲਾਂ ਹੀ ਸਾਡੀ ਟੀਮ ਕੋਲ ਹੈ। ਉਹ ਅਗਲੇ ਕਦਮਾਂ ਨਾਲ ਇੱਥੇ ਹੀ WhatsApp 'ਤੇ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰਨਗੇ।",
  },
  teamWillReply: {
    en: "Our team will review your request and get back to you here on WhatsApp with the next steps.",
    hi: "हमारी टीम आपके अनुरोध को देखेगी और अगले कदमों के साथ यहीं WhatsApp पर आपसे संपर्क करेगी।",
    pa: "ਸਾਡੀ ਟੀਮ ਤੁਹਾਡੀ ਬੇਨਤੀ ਨੂੰ ਵੇਖੇਗੀ ਅਤੇ ਅਗਲੇ ਕਦਮਾਂ ਨਾਲ ਇੱਥੇ ਹੀ WhatsApp 'ਤੇ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰੇਗੀ।",
  },
  yourReference: { en: "Your reference:", hi: "आपका रेफ़रेंस:", pa: "ਤੁਹਾਡਾ ਰੈਫ਼ਰੈਂਸ:" },
  noted: {
    en: "Thank you! We have noted",
    hi: "धन्यवाद! हमने नोट किया है",
    pa: "ਧੰਨਵਾਦ! ਅਸੀਂ ਨੋਟ ਕੀਤਾ ਹੈ",
  },
  expertLinkIntro: {
    en: "If you would rather not wait, you can see their open times and book here:",
    hi: "अगर आप इंतज़ार नहीं करना चाहते, तो यहाँ उनके खाली समय देखकर बुक कर सकते हैं:",
    pa: "ਜੇ ਤੁਸੀਂ ਉਡੀਕ ਨਹੀਂ ਕਰਨਾ ਚਾਹੁੰਦੇ, ਤਾਂ ਇੱਥੇ ਉਨ੍ਹਾਂ ਦੇ ਖਾਲੀ ਸਮੇਂ ਵੇਖ ਕੇ ਬੁੱਕ ਕਰ ਸਕਦੇ ਹੋ:",
  },

  // ─── Booking messages sent with an answer ─────────────────────────────────
  payBody: {
    en: "Tap below to pay. The time is held for 15 minutes and is booked once the payment goes through.",
    hi: "भुगतान करने के लिए नीचे टैप करें। यह समय 15 मिनट के लिए रोका गया है और भुगतान होते ही बुक हो जाएगा।",
    pa: "ਭੁਗਤਾਨ ਕਰਨ ਲਈ ਹੇਠਾਂ ਟੈਪ ਕਰੋ। ਇਹ ਸਮਾਂ 15 ਮਿੰਟ ਲਈ ਰੋਕਿਆ ਗਿਆ ਹੈ ਅਤੇ ਭੁਗਤਾਨ ਹੁੰਦੇ ਹੀ ਬੁੱਕ ਹੋ ਜਾਵੇਗਾ।",
  },
  slotsBodyBefore: { en: "Open times with", hi: "खाली समय:", pa: "ਖਾਲੀ ਸਮੇਂ:" },
  slotsBodyAfter: {
    en: "(Indian time). Pick one to book.",
    hi: "(भारतीय समय)। बुक करने के लिए एक चुनें।",
    pa: "(ਭਾਰਤੀ ਸਮਾਂ)। ਬੁੱਕ ਕਰਨ ਲਈ ਇੱਕ ਚੁਣੋ।",
  },
  slotsButton: { en: "See open times", hi: "खाली समय देखें", pa: "ਖਾਲੀ ਸਮੇਂ ਵੇਖੋ" },

  // ─── Notices and fixed replies ────────────────────────────────────────────
  firstContactNotice: {
    en: "Hi, I'm PowerMySport's AI assistant. Ask me anything about youth sports: tournaments, pathways, experts or choosing a sport. If you tell me about your child, I'll remember the basics (first name, age, sport, goal) so you don't have to repeat them. I keep this chat for 90 days and these notes for a year. Our team can read your questions and my answers, with your number, for up to 6 months, so we can improve PowerMySport and follow up with you. Say \"what do you remember\" to see them, \"forget\" to remove them, or STOP to delete everything.",
    hi: 'नमस्ते, मैं PowerMySport का AI असिस्टेंट हूँ। युवा खेलों के बारे में कुछ भी पूछें: टूर्नामेंट, करियर के रास्ते, विशेषज्ञ या सही खेल चुनना। अगर आप अपने बच्चे के बारे में बताएँगे, तो मैं मूल बातें (पहला नाम, उम्र, खेल, लक्ष्य) याद रखूँगा ताकि आपको बार-बार न बताना पड़े। मैं यह चैट 90 दिन और ये नोट्स एक साल तक रखता हूँ। हमारी टीम आपके सवाल और मेरे जवाब, आपके नंबर के साथ, 6 महीने तक पढ़ सकती है, ताकि हम PowerMySport को बेहतर बना सकें और आपसे संपर्क कर सकें। उन्हें देखने के लिए "आपको क्या याद है" पूछें, हटाने के लिए "भूल जाओ" कहें, या सब कुछ मिटाने के लिए STOP भेजें।',
    pa: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ, ਮੈਂ PowerMySport ਦਾ AI ਅਸਿਸਟੈਂਟ ਹਾਂ। ਨੌਜਵਾਨ ਖੇਡਾਂ ਬਾਰੇ ਕੁਝ ਵੀ ਪੁੱਛੋ: ਟੂਰਨਾਮੈਂਟ, ਕਰੀਅਰ ਦੇ ਰਾਹ, ਮਾਹਰ ਜਾਂ ਸਹੀ ਖੇਡ ਚੁਣਨਾ। ਜੇ ਤੁਸੀਂ ਆਪਣੇ ਬੱਚੇ ਬਾਰੇ ਦੱਸੋਗੇ, ਤਾਂ ਮੈਂ ਮੁੱਢਲੀਆਂ ਗੱਲਾਂ (ਪਹਿਲਾ ਨਾਮ, ਉਮਰ, ਖੇਡ, ਟੀਚਾ) ਯਾਦ ਰੱਖਾਂਗਾ ਤਾਂ ਜੋ ਤੁਹਾਨੂੰ ਵਾਰ-ਵਾਰ ਨਾ ਦੱਸਣਾ ਪਵੇ। ਮੈਂ ਇਹ ਚੈਟ 90 ਦਿਨ ਅਤੇ ਇਹ ਨੋਟ ਇੱਕ ਸਾਲ ਤੱਕ ਰੱਖਦਾ ਹਾਂ। ਸਾਡੀ ਟੀਮ ਤੁਹਾਡੇ ਸਵਾਲ ਅਤੇ ਮੇਰੇ ਜਵਾਬ, ਤੁਹਾਡੇ ਨੰਬਰ ਸਮੇਤ, 6 ਮਹੀਨੇ ਤੱਕ ਪੜ੍ਹ ਸਕਦੀ ਹੈ, ਤਾਂ ਜੋ ਅਸੀਂ PowerMySport ਨੂੰ ਬਿਹਤਰ ਬਣਾ ਸਕੀਏ ਅਤੇ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰ ਸਕੀਏ। ਉਨ੍ਹਾਂ ਨੂੰ ਵੇਖਣ ਲਈ "ਤੁਹਾਨੂੰ ਕੀ ਯਾਦ ਹੈ" ਪੁੱਛੋ, ਹਟਾਉਣ ਲਈ "ਭੁੱਲ ਜਾਓ" ਕਹੋ, ਜਾਂ ਸਭ ਕੁਝ ਮਿਟਾਉਣ ਲਈ STOP ਭੇਜੋ।',
  },
  firstContactNoticeMember: {
    en: "Hi, I'm PowerMySport's AI assistant. I can see the children on your PowerMySport account, so ask me about tournaments, your plan, rankings or experts. If you tell me about a child who is not on it yet, I can note the basics and send a link to add them. I keep this chat for 90 days and any notes for a year. Our team can read your questions and my answers, with your number, for up to 6 months, so we can improve PowerMySport and follow up with you. Send STOP at any time and I will delete everything.",
    hi: "नमस्ते, मैं PowerMySport का AI असिस्टेंट हूँ। मैं आपके PowerMySport खाते में जुड़े बच्चों को देख सकता हूँ, इसलिए टूर्नामेंट, आपकी योजना, रैंकिंग या विशेषज्ञों के बारे में पूछें। अगर आप किसी ऐसे बच्चे के बारे में बताएँगे जो अभी खाते में नहीं है, तो मैं मूल बातें नोट कर सकता हूँ और उसे जोड़ने के लिए लिंक भेज सकता हूँ। मैं यह चैट 90 दिन और कोई भी नोट्स एक साल तक रखता हूँ। हमारी टीम आपके सवाल और मेरे जवाब, आपके नंबर के साथ, 6 महीने तक पढ़ सकती है, ताकि हम PowerMySport को बेहतर बना सकें और आपसे संपर्क कर सकें। कभी भी STOP भेजें और मैं सब कुछ मिटा दूँगा।",
    pa: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ, ਮੈਂ PowerMySport ਦਾ AI ਅਸਿਸਟੈਂਟ ਹਾਂ। ਮੈਂ ਤੁਹਾਡੇ PowerMySport ਖਾਤੇ ਨਾਲ ਜੁੜੇ ਬੱਚਿਆਂ ਨੂੰ ਵੇਖ ਸਕਦਾ ਹਾਂ, ਇਸ ਲਈ ਟੂਰਨਾਮੈਂਟ, ਤੁਹਾਡੀ ਯੋਜਨਾ, ਰੈਂਕਿੰਗ ਜਾਂ ਮਾਹਰਾਂ ਬਾਰੇ ਪੁੱਛੋ। ਜੇ ਤੁਸੀਂ ਕਿਸੇ ਅਜਿਹੇ ਬੱਚੇ ਬਾਰੇ ਦੱਸੋਗੇ ਜੋ ਅਜੇ ਖਾਤੇ ਵਿੱਚ ਨਹੀਂ ਹੈ, ਤਾਂ ਮੈਂ ਮੁੱਢਲੀਆਂ ਗੱਲਾਂ ਨੋਟ ਕਰ ਸਕਦਾ ਹਾਂ ਅਤੇ ਉਸ ਨੂੰ ਜੋੜਨ ਲਈ ਲਿੰਕ ਭੇਜ ਸਕਦਾ ਹਾਂ। ਮੈਂ ਇਹ ਚੈਟ 90 ਦਿਨ ਅਤੇ ਕੋਈ ਵੀ ਨੋਟ ਇੱਕ ਸਾਲ ਤੱਕ ਰੱਖਦਾ ਹਾਂ। ਸਾਡੀ ਟੀਮ ਤੁਹਾਡੇ ਸਵਾਲ ਅਤੇ ਮੇਰੇ ਜਵਾਬ, ਤੁਹਾਡੇ ਨੰਬਰ ਸਮੇਤ, 6 ਮਹੀਨੇ ਤੱਕ ਪੜ੍ਹ ਸਕਦੀ ਹੈ, ਤਾਂ ਜੋ ਅਸੀਂ PowerMySport ਨੂੰ ਬਿਹਤਰ ਬਣਾ ਸਕੀਏ ਅਤੇ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰ ਸਕੀਏ। ਕਿਸੇ ਵੀ ਸਮੇਂ STOP ਭੇਜੋ ਅਤੇ ਮੈਂ ਸਭ ਕੁਝ ਮਿਟਾ ਦਿਆਂਗਾ।",
  },
  optOutReply: {
    en: "Done. I have deleted this chat and anything I had noted about your children, and I will not message you again unless you write to us. You can start a new chat any time.",
    hi: "हो गया। मैंने यह चैट और आपके बच्चों के बारे में जो भी नोट किया था, सब हटा दिया है। जब तक आप खुद हमें संदेश नहीं भेजेंगे, मैं आपको दोबारा संदेश नहीं भेजूँगा। आप कभी भी नई चैट शुरू कर सकते हैं।",
    pa: "ਹੋ ਗਿਆ। ਮੈਂ ਇਹ ਚੈਟ ਅਤੇ ਤੁਹਾਡੇ ਬੱਚਿਆਂ ਬਾਰੇ ਜੋ ਵੀ ਨੋਟ ਕੀਤਾ ਸੀ, ਸਭ ਹਟਾ ਦਿੱਤਾ ਹੈ। ਜਦੋਂ ਤੱਕ ਤੁਸੀਂ ਆਪ ਸਾਨੂੰ ਸੁਨੇਹਾ ਨਹੀਂ ਭੇਜਦੇ, ਮੈਂ ਤੁਹਾਨੂੰ ਦੁਬਾਰਾ ਸੁਨੇਹਾ ਨਹੀਂ ਭੇਜਾਂਗਾ। ਤੁਸੀਂ ਕਦੇ ਵੀ ਨਵੀਂ ਚੈਟ ਸ਼ੁਰੂ ਕਰ ਸਕਦੇ ਹੋ।",
  },
  fallbackReply: {
    en: "Sorry, I couldn't put an answer together just now. Please try again in a minute, or tap below and someone from our team will get back to you here.",
    hi: "माफ़ कीजिए, अभी मैं जवाब तैयार नहीं कर पाया। कृपया एक मिनट बाद फिर कोशिश करें, या नीचे टैप करें और हमारी टीम का कोई व्यक्ति यहीं आपसे संपर्क करेगा।",
    pa: "ਮਾਫ਼ ਕਰਨਾ, ਹੁਣੇ ਮੈਂ ਜਵਾਬ ਤਿਆਰ ਨਹੀਂ ਕਰ ਸਕਿਆ। ਕਿਰਪਾ ਕਰਕੇ ਇੱਕ ਮਿੰਟ ਬਾਅਦ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ, ਜਾਂ ਹੇਠਾਂ ਟੈਪ ਕਰੋ ਅਤੇ ਸਾਡੀ ਟੀਮ ਦਾ ਕੋਈ ਮੈਂਬਰ ਇੱਥੇ ਹੀ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰੇਗਾ।",
  },
  unsupportedReply: {
    en: "I can read text, voice notes, photos and PDFs for now. Could you send your question as one of those?",
    hi: "अभी मैं टेक्स्ट, वॉइस नोट, फ़ोटो और PDF पढ़ सकता हूँ। क्या आप अपना सवाल इनमें से किसी रूप में भेज सकते हैं?",
    pa: "ਹੁਣ ਲਈ ਮੈਂ ਟੈਕਸਟ, ਵੌਇਸ ਨੋਟ, ਫ਼ੋਟੋ ਅਤੇ PDF ਪੜ੍ਹ ਸਕਦਾ ਹਾਂ। ਕੀ ਤੁਸੀਂ ਆਪਣਾ ਸਵਾਲ ਇਨ੍ਹਾਂ ਵਿੱਚੋਂ ਕਿਸੇ ਰੂਪ ਵਿੱਚ ਭੇਜ ਸਕਦੇ ਹੋ?",
  },
  dailyLimitReply: {
    en: "You've reached today's limit of messages with me. Please message again tomorrow, or tap below and someone from our team will get back to you here.",
    hi: "आज के लिए मुझसे संदेशों की सीमा पूरी हो गई है। कृपया कल फिर संदेश भेजें, या नीचे टैप करें और हमारी टीम का कोई व्यक्ति यहीं आपसे संपर्क करेगा।",
    pa: "ਅੱਜ ਲਈ ਮੇਰੇ ਨਾਲ ਸੁਨੇਹਿਆਂ ਦੀ ਸੀਮਾ ਪੂਰੀ ਹੋ ਗਈ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਕੱਲ੍ਹ ਦੁਬਾਰਾ ਸੁਨੇਹਾ ਭੇਜੋ, ਜਾਂ ਹੇਠਾਂ ਟੈਪ ਕਰੋ ਅਤੇ ਸਾਡੀ ਟੀਮ ਦਾ ਕੋਈ ਮੈਂਬਰ ਇੱਥੇ ਹੀ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰੇਗਾ।",
  },
  intakeCancelled: {
    en: "No problem, I've stopped there. Ask me anything else, or tap Find a coach or academy again any time.",
    hi: 'कोई बात नहीं, मैंने यहीं रोक दिया है। आप कुछ भी और पूछ सकते हैं, या कभी भी फिर से "कोच या अकादमी खोजें" पर टैप करें।',
    pa: 'ਕੋਈ ਗੱਲ ਨਹੀਂ, ਮੈਂ ਇੱਥੇ ਹੀ ਰੋਕ ਦਿੱਤਾ ਹੈ। ਤੁਸੀਂ ਕੁਝ ਵੀ ਹੋਰ ਪੁੱਛ ਸਕਦੇ ਹੋ, ਜਾਂ ਕਦੇ ਵੀ ਦੁਬਾਰਾ "ਕੋਚ ਜਾਂ ਅਕੈਡਮੀ ਲੱਭੋ" \'ਤੇ ਟੈਪ ਕਰੋ।',
  },
  heard: { en: "I heard:", hi: "मैंने सुना:", pa: "ਮੈਂ ਸੁਣਿਆ:" },
} satisfies Record<string, Words>;

export type TextKey = keyof typeof TEXT;

/** A fixed line in the language of the answer being written. */
export const t = (key: TextKey): string => pick(TEXT[key]);

/** A menu row: the id the tap carries, and its title in each language. */
export interface RowWords {
  id: string;
  title: Words;
}

export const WELCOME_ROW_WORDS: RowWords[] = [
  {
    id: "menu_sport",
    title: { en: "Choosing the right sport", hi: "सही खेल चुनना", pa: "ਸਹੀ ਖੇਡ ਚੁਣਨਾ" },
  },
  {
    id: "menu_start",
    title: {
      en: "Start or improve a sport",
      hi: "खेल शुरू या बेहतर करें",
      pa: "ਖੇਡ ਸ਼ੁਰੂ ਜਾਂ ਬਿਹਤਰ ਕਰੋ",
    },
  },
  {
    id: "menu_tournaments",
    title: {
      en: "Tournaments & rankings",
      hi: "टूर्नामेंट और रैंकिंग",
      pa: "ਟੂਰਨਾਮੈਂਟ ਅਤੇ ਰੈਂਕਿੰਗ",
    },
  },
  {
    id: "menu_pathway",
    title: {
      en: "Sports career pathways",
      hi: "खेल करियर के रास्ते",
      pa: "ਖੇਡ ਕਰੀਅਰ ਦੇ ਰਾਹ",
    },
  },
  {
    id: "menu_scholarships",
    title: {
      en: "Scholarships & sponsors",
      hi: "स्कॉलरशिप और स्पॉन्सर",
      pa: "ਸਕਾਲਰਸ਼ਿਪ ਅਤੇ ਸਪਾਂਸਰ",
    },
  },
  {
    id: "menu_admissions",
    title: {
      en: "School & college entry",
      hi: "स्कूल-कॉलेज में दाख़िला",
      pa: "ਸਕੂਲ-ਕਾਲਜ ਵਿੱਚ ਦਾਖ਼ਲਾ",
    },
  },
  {
    id: "menu_fitness",
    title: {
      en: "Fitness & sports support",
      hi: "फ़िटनेस और खेल सहायता",
      pa: "ਫਿਟਨੈਸ ਤੇ ਖੇਡ ਸਹਾਇਤਾ",
    },
  },
  { id: "menu_other", title: { en: "Something else", hi: "कुछ और", pa: "ਕੁਝ ਹੋਰ" } },
];

export const NEXT_STEP_ROW_WORDS: RowWords[] = [
  {
    id: "next_coach",
    title: {
      en: "Find a coach or academy",
      hi: "कोच या अकादमी खोजें",
      pa: "ਕੋਚ ਜਾਂ ਅਕੈਡਮੀ ਲੱਭੋ",
    },
  },
  {
    id: "next_tournaments",
    title: { en: "Explore tournaments", hi: "टूर्नामेंट देखें", pa: "ਟੂਰਨਾਮੈਂਟ ਵੇਖੋ" },
  },
  {
    id: "next_expert",
    title: {
      en: "Speak to a sports expert",
      hi: "खेल विशेषज्ञ से बात करें",
      pa: "ਖੇਡ ਮਾਹਰ ਨਾਲ ਗੱਲ ਕਰੋ",
    },
  },
  {
    id: "next_question",
    title: {
      en: "Ask another question",
      hi: "एक और सवाल पूछें",
      pa: "ਇੱਕ ਹੋਰ ਸਵਾਲ ਪੁੱਛੋ",
    },
  },
  {
    id: "next_done",
    title: { en: "I'm good for now", hi: "अभी के लिए ठीक है", pa: "ਹੁਣ ਲਈ ਠੀਕ ਹੈ" },
  },
];

/** The rows in one language, ready to send. */
export const rowsIn = (
  rows: RowWords[],
  language: keyof Words
): Array<{ id: string; title: string }> =>
  rows.map((r) => ({ id: r.id, title: r.title[language] }));

/** The label on the button that opens a PowerMySport page, by the page the link points at. */
export const LINK_LABEL_WORDS: Array<[RegExp, Words]> = [
  [
    /\/experts\/[^/\s]+/,
    { en: "View expert profile", hi: "प्रोफ़ाइल देखें", pa: "ਪ੍ਰੋਫ਼ਾਈਲ ਵੇਖੋ" },
  ],
  [/\/experts\b/, { en: "Browse experts", hi: "विशेषज्ञ देखें", pa: "ਮਾਹਰ ਵੇਖੋ" }],
  [/\/guidance\b/, { en: "Open guidance tool", hi: "मार्गदर्शन खोलें", pa: "ਗਾਈਡੈਂਸ ਖੋਲ੍ਹੋ" }],
  [/\/planner\b/, { en: "Open the planner", hi: "प्लानर खोलें", pa: "ਪਲਾਨਰ ਖੋਲ੍ਹੋ" }],
  [/\/tournaments\b/, { en: "See tournaments", hi: "टूर्नामेंट देखें", pa: "ਟੂਰਨਾਮੈਂਟ ਵੇਖੋ" }],
  [/\/roadmap\b/, { en: "View the roadmap", hi: "रोडमैप देखें", pa: "ਰੋਡਮੈਪ ਵੇਖੋ" }],
  [/\/assessment\b/, { en: "Take the assessment", hi: "आकलन करें", pa: "ਮੁਲਾਂਕਣ ਕਰੋ" }],
  [/\/start\b/, { en: "Continue on website", hi: "वेबसाइट पर जाएँ", pa: "ਵੈੱਬਸਾਈਟ 'ਤੇ ਜਾਓ" }],
  [/\/contact\b/, { en: "Contact the team", hi: "टीम से संपर्क करें", pa: "ਟੀਮ ਨਾਲ ਸੰਪਰਕ ਕਰੋ" }],
  [/\/ask\b/, { en: "Ask on the website", hi: "वेबसाइट पर पूछें", pa: "ਵੈੱਬਸਾਈਟ 'ਤੇ ਪੁੱਛੋ" }],
];
export const LINK_LABEL_DEFAULT: Words = {
  en: "Open on PowerMySport",
  hi: "PowerMySport खोलें",
  pa: "PowerMySport ਖੋਲ੍ਹੋ",
};

/** What the team was asked for, in the parent's terms, as the end of "We have noted ...". */
export const FOLLOW_UP_WHAT_WORDS = {
  coach: {
    en: "that you are looking for a coach or academy",
    hi: "कि आप कोच या अकादमी ढूँढ रहे हैं",
    pa: "ਕਿ ਤੁਸੀਂ ਕੋਚ ਜਾਂ ਅਕੈਡਮੀ ਲੱਭ ਰਹੇ ਹੋ",
  },
  expert: {
    en: "that you would like to speak to a sports expert",
    hi: "कि आप किसी खेल विशेषज्ञ से बात करना चाहते हैं",
    pa: "ਕਿ ਤੁਸੀਂ ਕਿਸੇ ਖੇਡ ਮਾਹਰ ਨਾਲ ਗੱਲ ਕਰਨਾ ਚਾਹੁੰਦੇ ਹੋ",
  },
  team: {
    en: "that you would like to talk to someone from our team",
    hi: "कि आप हमारी टीम के किसी व्यक्ति से बात करना चाहते हैं",
    pa: "ਕਿ ਤੁਸੀਂ ਸਾਡੀ ਟੀਮ ਦੇ ਕਿਸੇ ਮੈਂਬਰ ਨਾਲ ਗੱਲ ਕਰਨਾ ਚਾਹੁੰਦੇ ਹੋ",
  },
  tournaments: {
    en: "that you want help with tournaments",
    hi: "कि आपको टूर्नामेंट के बारे में मदद चाहिए",
    pa: "ਕਿ ਤੁਹਾਨੂੰ ਟੂਰਨਾਮੈਂਟਾਂ ਬਾਰੇ ਮਦਦ ਚਾਹੀਦੀ ਹੈ",
  },
  other: { en: "your request", hi: "आपका अनुरोध", pa: "ਤੁਹਾਡੀ ਬੇਨਤੀ" },
} satisfies Record<string, Words>;
