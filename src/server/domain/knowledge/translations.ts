/** Static translations for the three supported output languages. */

import type { Language } from '../../../shared/types.js';

type TranslationMap = Record<string, string>;

/** All translatable keys used by the fallback plan and UI chrome. */
export const TRANSLATIONS: Record<Language, TranslationMap> = {
  en: {
    'fallback.banner':
      'Basic plan (AI is unavailable). The numbers and safety steps below are still checked.',
    'chat.unavailable': 'The assistant is unavailable right now. Your plan above is still valid.',
    'chat.offTopic': 'I can only help with air quality, indoor air and low-emission choices.',
    'chat.medical':
      "I can't give medical advice. Please speak to a doctor. If you have chest pain or severe breathlessness, get urgent care.",
    'disclaimer.general': 'General wellness guidance only — not medical advice.',
    'disclaimer.redFlag':
      'Red-flag symptoms — chest pain, severe breathlessness, wheezing not relieved by usual medicine, or fainting — need urgent medical care.',
    'windows.unavailable': 'Forecast not available. Use general timing guidance.',
    'plan.morning': 'Morning',
    'plan.daytime': 'Daytime',
    'plan.evening': 'Evening',
    'plan.anytime': 'Anytime',
    'source.openMeteo': 'Air-quality data by Open-Meteo.com (CC BY 4.0)',
    'impact.qualitative': 'Qualitative benefit',
    'confidence.high': 'High confidence',
    'confidence.medium': 'Medium confidence',
    'confidence.low': 'Low confidence',
  },
  hi: {
    'fallback.banner':
      'बुनियादी योजना (AI अनुपलब्ध है)। नीचे दिए गए आँकड़े और सुरक्षा चरण अभी भी जाँचे गए हैं।',
    'chat.unavailable': 'सहायक अभी उपलब्ध नहीं है। ऊपर दी गई आपकी योजना अभी भी मान्य है।',
    'chat.offTopic': 'मैं केवल वायु गुणवत्ता, इनडोर वायु और कम-उत्सर्जन विकल्पों में मदद कर सकता हूँ।',
    'chat.medical':
      'मैं चिकित्सा सलाह नहीं दे सकता। कृपया डॉक्टर से बात करें। यदि आपको सीने में दर्द या गंभीर सांस की तकलीफ हो, तो तुरंत उपचार लें।',
    'disclaimer.general': 'सामान्य स्वास्थ्य मार्गदर्शन — चिकित्सा सलाह नहीं।',
    'disclaimer.redFlag':
      'चेतावनी के लक्षण — सीने में दर्द, गंभीर सांस की तकलीफ, सामान्य दवाई से ठीक न होने वाली घरघराहट, या बेहोशी — तुरंत चिकित्सा सहायता लें।',
    'windows.unavailable': 'पूर्वानुमान उपलब्ध नहीं। सामान्य समय मार्गदर्शन का उपयोग करें।',
    'plan.morning': 'सुबह',
    'plan.daytime': 'दिन',
    'plan.evening': 'शाम',
    'plan.anytime': 'किसी भी समय',
    'source.openMeteo': 'वायु-गुणवत्ता डेटा: Open-Meteo.com (CC BY 4.0)',
    'impact.qualitative': 'गुणात्मक लाभ',
    'confidence.high': 'उच्च विश्वसनीयता',
    'confidence.medium': 'मध्यम विश्वसनीयता',
    'confidence.low': 'कम विश्वसनीयता',
  },
  te: {
    'fallback.banner':
      'ప్రాథమిక ప్రణాళిక (AI అందుబాటులో లేదు). దిగువ ఉన్న సంఖ్యలు మరియు భద్రతా దశలు ఇంకా తనిఖీ చేయబడ్డాయి.',
    'chat.unavailable': 'సహాయకుడు ఇప్పుడు అందుబాటులో లేడు. మీ పైన ఉన్న ప్రణాళిక ఇంకా చెల్లుతుంది.',
    'chat.offTopic': 'నేను కేవలం వాయు నాణ్యత, ఇంటి వాయువు మరియు తక్కువ-ఉద్గారాల ఎంపికలలో సహాయం చేయగలను.',
    'chat.medical':
      'నేను వైద్య సలహా ఇవ్వలేను. దయచేసి వైద్యుడిని సంప్రదించండి. మీకు గుండె నొప్పి లేదా తీవ్రమైన శ్వాస కష్టం ఉంటే, తక్షణ వైద్య సహాయం పొందండి.',
    'disclaimer.general': 'సాధారణ ఆరోగ్య మార్గదర్శకత్వం మాత్రమే — వైద్య సలహా కాదు.',
    'disclaimer.redFlag':
      'హెచ్చరిక లక్షణాలు — గుండె నొప్పి, తీవ్రమైన శ్వాస కష్టం, సాధారణ మందులతో తగ్గని శ్వాస శబ్దం, లేదా మూర్ఛ — తక్షణ వైద్య సహాయం అవసరం.',
    'windows.unavailable': 'అంచనా అందుబాటులో లేదు. సాధారణ సమయ మార్గదర్శకత్వాన్ని ఉపయోగించండి.',
    'plan.morning': 'ఉదయం',
    'plan.daytime': 'పగలు',
    'plan.evening': 'సాయంత్రం',
    'plan.anytime': 'ఎప్పుడైనా',
    'source.openMeteo': 'వాయు-నాణ్యత డేటా: Open-Meteo.com (CC BY 4.0)',
    'impact.qualitative': 'గుణాత్మక ప్రయోజనం',
    'confidence.high': 'అధిక విశ్వాసం',
    'confidence.medium': 'మధ్యమ విశ్వాసం',
    'confidence.low': 'తక్కువ విశ్వాసం',
  },
};

/**
 * Look up a translation key for a language, falling back to English.
 * @param key - Translation key.
 * @param lang - Target language.
 */
export function t(key: string, lang: Language): string {
  const map = TRANSLATIONS[lang];
  const value = map[key];
  if (value !== undefined) return value;
  const fallback = TRANSLATIONS.en[key];
  return fallback ?? key;
}
