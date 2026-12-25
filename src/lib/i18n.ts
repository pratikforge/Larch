import { SUPPORTED_LANGUAGE_CODES, type SupportedLanguageCode } from '../contracts/types';

export interface LanguageOption {
  code: SupportedLanguageCode;
  nativeLabel: string;
  englishLabel: string;
  shortTag: string;
  sampleGreeting: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  {
    code: 'en-IN',
    nativeLabel: 'English',
    englishLabel: 'English (India)',
    shortTag: 'EN',
    sampleGreeting: 'Hi',
  },
  {
    code: 'hi-IN',
    nativeLabel: 'हिन्दी',
    englishLabel: 'Hindi',
    shortTag: 'हिन्दी',
    sampleGreeting: 'नमस्ते',
  },
  {
    code: 'ta-IN',
    nativeLabel: 'தமிழ்',
    englishLabel: 'Tamil',
    shortTag: 'தமிழ்',
    sampleGreeting: 'வணக்கம்',
  },
  {
    code: 'te-IN',
    nativeLabel: 'తెలుగు',
    englishLabel: 'Telugu',
    shortTag: 'తెలుగు',
    sampleGreeting: 'నమస్కారం',
  },
  {
    code: 'kn-IN',
    nativeLabel: 'ಕನ್ನಡ',
    englishLabel: 'Kannada',
    shortTag: 'ಕನ್ನಡ',
    sampleGreeting: 'ನಮಸ್ಕಾರ',
  },
  {
    code: 'ml-IN',
    nativeLabel: 'മലയാളം',
    englishLabel: 'Malayalam',
    shortTag: 'മലയാളം',
    sampleGreeting: 'നമസ്കാരം',
  },
  {
    code: 'mr-IN',
    nativeLabel: 'मराठी',
    englishLabel: 'Marathi',
    shortTag: 'मराठी',
    sampleGreeting: 'नमस्कार',
  },
  {
    code: 'bn-IN',
    nativeLabel: 'বাংলা',
    englishLabel: 'Bengali',
    shortTag: 'বাংলা',
    sampleGreeting: 'নমস্কার',
  },
  {
    code: 'gu-IN',
    nativeLabel: 'ગુજરાતી',
    englishLabel: 'Gujarati',
    shortTag: 'ગુજરાતી',
    sampleGreeting: 'નમસ્તે',
  },
  {
    code: 'pa-IN',
    nativeLabel: 'ਪੰਜਾਬੀ',
    englishLabel: 'Punjabi',
    shortTag: 'ਪੰਜਾਬੀ',
    sampleGreeting: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ',
  },
  {
    code: 'od-IN',
    nativeLabel: 'ଓଡ଼ିଆ',
    englishLabel: 'Odia',
    shortTag: 'ଓଡ଼ିଆ',
    sampleGreeting: 'ନମସ୍କାର',
  },
] as const;

const PREFIX_MAP: Record<string, SupportedLanguageCode> = {
  en: 'en-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  ml: 'ml-IN',
  mr: 'mr-IN',
  bn: 'bn-IN',
  gu: 'gu-IN',
  pa: 'pa-IN',
  od: 'od-IN',
  or: 'od-IN',
};

export function normalizeLanguageCode(lang?: string): SupportedLanguageCode {
  if (!lang) return 'en-IN';
  const trimmed = lang.trim();
  if (!trimmed) return 'en-IN';

  const exact = SUPPORTED_LANGUAGE_CODES.find(
    (code) => code.toLowerCase() === trimmed.toLowerCase(),
  );
  if (exact) return exact;

  const prefix = trimmed.toLowerCase().split(/[-_]/)[0] ?? '';
  return PREFIX_MAP[prefix] ?? 'en-IN';
}

export function getLanguageOption(code?: string): LanguageOption {
  const normalized = normalizeLanguageCode(code);
  return (
    LANGUAGE_OPTIONS.find((option) => option.code === normalized) ?? LANGUAGE_OPTIONS[0]
  );
}

export interface UiCopy {
  tabYou: string;
  tabLog: string;
  tabClub: string;
  hiPrefix: string;
  todayTapToLog: string;
  checkpointsLabel: string;
  thisWeekLabel: string;
  welcomeHeadline: string;
  welcomeSub: string;
  beginCta: string;
  previewDemoCta: string;
  holdBreatheBegin: string;
  startsSimplePrefix: string;
  privateWeightsNote: string;
  onDevicePhotosNote: string;
  translateBtn: string;
  translatingBtn: string;
  originalBtn: string;
  dictateNoteLabel: string;
  voicePartnerBtn: string;
  generateWrapBtn: string;
  contentStudioBtn: string;
  selfLoggedBadge: string;
  languageLabel: string;
}

const COPY_BY_LANGUAGE: Record<SupportedLanguageCode, UiCopy> = {
  'en-IN': {
    tabYou: 'You',
    tabLog: 'Log',
    tabClub: 'Club',
    hiPrefix: 'Hi',
    todayTapToLog: 'Today · Tap to Log',
    checkpointsLabel: 'checkpoints',
    thisWeekLabel: 'this week',
    welcomeHeadline: 'Show up for your own journey.',
    welcomeSub: 'Calm logging, real friends, zero noise.',
    beginCta: 'Begin Together',
    previewDemoCta: 'Preview Demo Account',
    holdBreatheBegin: 'Hold. Breathe. Begin.',
    startsSimplePrefix: 'Starts are this simple',
    privateWeightsNote: 'Weights stay private by default. Remember, you only fool yourself.',
    onDevicePhotosNote: 'Stored only on your device. Never uploaded.',
    translateBtn: 'Translate',
    translatingBtn: 'Translating...',
    originalBtn: 'Original',
    dictateNoteLabel: 'Dictate note',
    voicePartnerBtn: 'Voice Partner Check-in',
    generateWrapBtn: 'Generate Journey Wrap',
    contentStudioBtn: 'Milestone Audio Studio',
    selfLoggedBadge: 'Self-logged',
    languageLabel: 'Language',
  },
  'hi-IN': {
    tabYou: 'आप',
    tabLog: 'लॉग',
    tabClub: 'क्लब',
    hiPrefix: 'नमस्ते',
    todayTapToLog: 'आज · लॉग करने के लिए टैप करें',
    checkpointsLabel: 'चेकपॉइंट',
    thisWeekLabel: 'इस सप्ताह',
    welcomeHeadline: 'अपनी यात्रा के लिए खुद आएं।',
    welcomeSub: 'शांत लॉगिंग, सच्चे दोस्त, कोई शोर नहीं।',
    beginCta: 'साथ शुरू करें',
    previewDemoCta: 'डेमो अकाउंट देखें',
    holdBreatheBegin: 'दबाएं। सांस लें। शुरू करें।',
    startsSimplePrefix: 'शुरुआत इतनी ही सरल है',
    privateWeightsNote: 'वजन डिफ़ॉल्ट रूप से निजी रहते हैं। याद रखें, आप केवल खुद को धोखा देते हैं।',
    onDevicePhotosNote: 'केवल आपके डिवाइस पर सहेजा गया। कभी अपलोड नहीं होता।',
    translateBtn: 'अनुवाद करें',
    translatingBtn: 'अनुवाद हो रहा है...',
    originalBtn: 'मूल पाठ',
    dictateNoteLabel: 'नोट बोलकर लिखें',
    voicePartnerBtn: 'वॉइस पार्टनर चेक-इन',
    generateWrapBtn: 'यात्रा सारांश बनाएं',
    contentStudioBtn: 'माइलस्टोन ऑडियो स्टूडियो',
    selfLoggedBadge: 'स्वयं लॉग किया',
    languageLabel: 'भाषा',
  },
  'ta-IN': {
    tabYou: 'நீங்கள்',
    tabLog: 'பதிவு',
    tabClub: 'குழு',
    hiPrefix: 'வணக்கம்',
    todayTapToLog: 'இன்று · பதிவு செய்ய தட்டவும்',
    checkpointsLabel: 'படிகள்',
    thisWeekLabel: 'இந்த வாரம்',
    welcomeHeadline: 'உங்கள் பயணத்திற்காக தொடர்ந்து வாருங்கள்.',
    welcomeSub: 'அமைதியான பதிவு, உண்மையான நண்பர்கள், சத்தமில்லை.',
    beginCta: 'ஒன்றாக தொடங்குவோம்',
    previewDemoCta: 'டெமோ கணக்கை பார்க்கவும்',
    holdBreatheBegin: 'அழுத்துங்கள். மூச்சு விடுங்கள். தொடங்குங்கள்.',
    startsSimplePrefix: 'தொடக்கம் இவ்வளவு எளிமையானது',
    privateWeightsNote: 'எடை விவரங்கள் இயல்பாக தனிப்பட்டவை. நினைவில் கொள்ளுங்கள், உங்களை மட்டுமே ஏமாற்ற முடியும்.',
    onDevicePhotosNote: 'உங்கள் சாதனத்தில் மட்டுமே சேமிக்கப்படும். பதிவேற்றப்படாது.',
    translateBtn: 'மொழிபெயர்',
    translatingBtn: 'மொழிபெயர்க்கிறது...',
    originalBtn: 'அசல்',
    dictateNoteLabel: 'குறிப்பை பேசி பதிவு செய்',
    voicePartnerBtn: 'குரல் துணை சரிபார்ப்பு',
    generateWrapBtn: 'பயண சுருக்கம் உருவாக்கு',
    contentStudioBtn: 'மைல்கல் ஆடியோ ஸ்டுடியோ',
    selfLoggedBadge: 'சுய பதிவு',
    languageLabel: 'மொழி',
  },
  'te-IN': {
    tabYou: 'మీరు',
    tabLog: 'లాగ్',
    tabClub: 'క్లబ్',
    hiPrefix: 'నమస్కారం',
    todayTapToLog: 'ఈరోజు · లాగ్ చేయడానికి తాకండి',
    checkpointsLabel: 'చెక్‌పాయింట్లు',
    thisWeekLabel: 'ఈ వారం',
    welcomeHeadline: 'మీ ప్రయాణం కోసం ప్రతిరోజూ రండి.',
    welcomeSub: 'ప్రశాంతమైన లాగింగ్, నిజమైన స్నేహితులు, గందరగోళం లేదు.',
    beginCta: 'కలిసి ప్రారంభిద్దాం',
    previewDemoCta: 'డెమో ఖాతా చూడండి',
    holdBreatheBegin: 'నొక్కి పట్టుకోండి. శ్వాస తీసుకోండి. ప్రారంభించండి.',
    startsSimplePrefix: 'ప్రారంభం ఇంత సులభం',
    privateWeightsNote: 'బరువులు డిఫాల్ట్‌గా ప్రైవేట్‌గా ఉంటాయి. గుర్తుంచుకోండి, మీరు మిమ్మల్ని మాత్రమే మోసం చేసుకుంటారు.',
    onDevicePhotosNote: 'మీ పరికరంలో మాత్రమే నిల్వ అవుతుంది. ఎప్పుడూ అప్‌లోడ్ కాదు.',
    translateBtn: 'అనువదించండి',
    translatingBtn: 'అనువదిస్తోంది...',
    originalBtn: 'అసలు',
    dictateNoteLabel: 'నోట్ చెప్పండి',
    voicePartnerBtn: 'వాయిస్ పార్ట్‌నర్ చెక్-ఇన్',
    generateWrapBtn: 'ప్రయాణ సారాంశం రూపొందించు',
    contentStudioBtn: 'మైల్‌స్టోన్ ఆడియో స్టూడియో',
    selfLoggedBadge: 'స్వయంగా లాగ్ చేసినది',
    languageLabel: 'భాష',
  },
  'kn-IN': {
    tabYou: 'ನೀವು',
    tabLog: 'ಲಾಗ್',
    tabClub: 'ಕ್ಲಬ್',
    hiPrefix: 'ನಮಸ್ಕಾರ',
    todayTapToLog: 'ಇಂದು · ಲಾಗ್ ಮಾಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ',
    checkpointsLabel: 'ಚೆಕ್‌ಪಾಯಿಂಟ್‌ಗಳು',
    thisWeekLabel: 'ಈ ವಾರ',
    welcomeHeadline: 'ನಿಮ್ಮ ಪಯಣಕ್ಕಾಗಿ ನೀವೇ ಹಾಜರಾಗಿ.',
    welcomeSub: 'ಶಾಂತ ದಾಖಲೆ, ನಿಜವಾದ ಸ್ನೇಹಿತರು, ಗದ್ದಲವಿಲ್ಲ.',
    beginCta: 'ಒಟ್ಟಿಗೆ ಪ್ರಾರಂಭಿಸಿ',
    previewDemoCta: 'ಡೆಮೊ ಖಾತೆ ನೋಡಿ',
    holdBreatheBegin: 'ಹಿಡಿದಿಡಿ. ಉಸಿರಾಡಿ. ಪ್ರಾರಂಭಿಸಿ.',
    startsSimplePrefix: 'ಆರಂಭ ಇಷ್ಟೇ ಸರಳ',
    privateWeightsNote: 'ತೂಕಗಳು ಪೂರ್ವನಿಯೋಜಿತವಾಗಿ ಖಾಸಗಿಯಾಗಿರುತ್ತವೆ. ನೆನಪಿಡಿ, ನೀವು ನಿಮ್ಮನ್ನು ಮಾತ್ರ ಮೋಸಗೊಳಿಸುತ್ತೀರಿ.',
    onDevicePhotosNote: 'ನಿಮ್ಮ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ ಸಂಗ್ರಹಿಸಲಾಗಿದೆ. ಎಂದಿಗೂ ಅಪ್‌ಲೋಡ್ ಆಗುವುದಿಲ್ಲ.',
    translateBtn: 'ಅನುವಾದಿಸಿ',
    translatingBtn: 'ಅನುವಾದಿಸಲಾಗುತ್ತಿದೆ...',
    originalBtn: 'ಮೂಲ',
    dictateNoteLabel: 'ಟಿಪ್ಪಣಿ ಹೇಳಿ',
    voicePartnerBtn: 'ಧ್ವನಿ ಸಂಗಾತಿ ಚೆಕ್-ಇನ್',
    generateWrapBtn: 'ಪಯಣದ ಸಾರಾಂಶ ರಚಿಸಿ',
    contentStudioBtn: 'ಮೈಲಿಗಲ್ಲು ಆಡಿಯೊ ಸ್ಟುಡಿಯೊ',
    selfLoggedBadge: 'ಸ್ವಯಂ ದಾಖಲೆ',
    languageLabel: 'ಭಾಷೆ',
  },
  'ml-IN': {
    tabYou: 'നിങ്ങൾ',
    tabLog: 'ലോഗ്',
    tabClub: 'ക്ലബ്',
    hiPrefix: 'നമസ്കാരം',
    todayTapToLog: 'ഇന്ന് · ലോഗ് ചെയ്യാൻ ടാപ്പ് ചെയ്യൂ',
    checkpointsLabel: 'ചെക്ക്‌പോയിന്റുകൾ',
    thisWeekLabel: 'ഈ ആഴ്ച',
    welcomeHeadline: 'നിങ്ങളുടെ യാത്രയ്ക്കായി മുന്നോട്ട് വരൂ.',
    welcomeSub: 'ശാന്തമായ രേഖപ്പെടുത്തൽ, യഥാർത്ഥ സുഹൃത്തുക്കൾ, ബഹളമില്ല.',
    beginCta: 'ഒന്നിച്ച് തുടങ്ങാം',
    previewDemoCta: 'ഡെമോ അക്കൗണ്ട് കാണുക',
    holdBreatheBegin: 'അമർത്തിപ്പിടിക്കൂ. ശ്വസിക്കൂ. തുടങ്ങൂ.',
    startsSimplePrefix: 'തുടക്കം ഇത്രയും ലളിതമാണ്',
    privateWeightsNote: 'ഭാരങ്ങൾ സ്ഥിരമായി സ്വകാര്യമാണ്. ഓർക്കുക, നിങ്ങൾ സ്വയം മാത്രമേ കബളിപ്പിക്കൂ.',
    onDevicePhotosNote: 'നിങ്ങളുടെ ഉപകരണത്തിൽ മാത്രം സൂക്ഷിക്കുന്നു. അപ്‌ലോഡ് ചെയ്യില്ല.',
    translateBtn: 'പരിഭാഷപ്പെടുത്തുക',
    translatingBtn: 'പരിഭാഷപ്പെടുത്തുന്നു...',
    originalBtn: 'യഥാർത്ഥം',
    dictateNoteLabel: 'കുറിപ്പ് പറയുക',
    voicePartnerBtn: 'വോയ്‌സ് പാർട്ണർ ചെക്ക്-ഇൻ',
    generateWrapBtn: 'യാത്രാ സംഗ്രഹം തയ്യാറാക്കുക',
    contentStudioBtn: 'മൈൽസ്റ്റോൺ ഓഡിയോ സ്റ്റുഡിയോ',
    selfLoggedBadge: 'സ്വയം രേഖപ്പെടുത്തിയത്',
    languageLabel: 'ഭാഷ',
  },
  'mr-IN': {
    tabYou: 'तुम्ही',
    tabLog: 'लॉग',
    tabClub: 'क्लब',
    hiPrefix: 'नमस्कार',
    todayTapToLog: 'आज · लॉग करण्यासाठी टॅप करा',
    checkpointsLabel: 'चेकपॉइंट्स',
    thisWeekLabel: 'या आठवड्यात',
    welcomeHeadline: 'तुमच्या प्रवासासाठी नियमित या.',
    welcomeSub: 'शांत नोंद, खरे मित्र, कोणताही गोंगाट नाही.',
    beginCta: 'एकत्र सुरू करूया',
    previewDemoCta: 'डेमो खाते पहा',
    holdBreatheBegin: 'धरा. श्वास घ्या. सुरू करा.',
    startsSimplePrefix: 'सुरुवात इतकी सोपी आहे',
    privateWeightsNote: 'वजने बाय डीफॉल्ट खाजगी राहतात. लक्षात ठेवा, आपण फक्त स्वतःलाच फसवतो.',
    onDevicePhotosNote: 'फक्त तुमच्या डिव्हाइसवर सेव्ह केलेले. कधीही अपलोड होत नाही.',
    translateBtn: 'भाषांतर करा',
    translatingBtn: 'भाषांतर सुरू आहे...',
    originalBtn: 'मूळ',
    dictateNoteLabel: 'नोंद बोलून लिहा',
    voicePartnerBtn: 'व्हॉइस पार्टनर चेक-इन',
    generateWrapBtn: 'प्रवास सारांश तयार करा',
    contentStudioBtn: 'माइलस्टोन ऑडिओ स्टुडिओ',
    selfLoggedBadge: 'स्वतः नोंदवलेले',
    languageLabel: 'भाषा',
  },
  'bn-IN': {
    tabYou: 'আপনি',
    tabLog: 'লগ',
    tabClub: 'ক্লাব',
    hiPrefix: 'নমস্কার',
    todayTapToLog: 'আজ · লগ করতে ট্যাপ করুন',
    checkpointsLabel: 'চেকপয়েন্ট',
    thisWeekLabel: 'এই সপ্তাহে',
    welcomeHeadline: 'নিজের যাত্রার জন্য এগিয়ে আসুন।',
    welcomeSub: 'শান্ত লগিং, আসল বন্ধু, কোনো কোলাহল নেই।',
    beginCta: 'একসাথে শুরু করুন',
    previewDemoCta: 'ডেমো অ্যাকাউন্ট দেখুন',
    holdBreatheBegin: 'ধরে রাখুন। শ্বাস নিন। শুরু করুন।',
    startsSimplePrefix: 'শুরুটা এতটাই সহজ',
    privateWeightsNote: 'ওজন ডিফল্টভাবে ব্যক্তিগত থাকে। মনে রাখবেন, আপনি কেবল নিজেকেই ফাঁকি দেন।',
    onDevicePhotosNote: 'শুধুমাত্র আপনার ডিভাইসে সংরক্ষিত। কখনো আপলোড হয় না।',
    translateBtn: 'অনুবাদ করুন',
    translatingBtn: 'অনুবাদ হচ্ছে...',
    originalBtn: 'মূল',
    dictateNoteLabel: 'নোট বলে লিখুন',
    voicePartnerBtn: 'ভয়েস পার্টনার চেক-ইন',
    generateWrapBtn: 'যাত্রার সারাংশ তৈরি করুন',
    contentStudioBtn: 'মাইলস্টোন অডিও স্টুডিও',
    selfLoggedBadge: 'নিজে লগ করা',
    languageLabel: 'ভাষা',
  },
  'gu-IN': {
    tabYou: 'તમે',
    tabLog: 'લોગ',
    tabClub: 'ક્લબ',
    hiPrefix: 'નમસ્તે',
    todayTapToLog: 'આજે · લોગ કરવા ટૅપ કરો',
    checkpointsLabel: 'ચેકપોઇન્ટ્સ',
    thisWeekLabel: 'આ અઠવાડિયે',
    welcomeHeadline: 'તમારી પોતાની સફર માટે નિયમિત આવો.',
    welcomeSub: 'શાંત લોગિંગ, સાચા મિત્રો, કોઈ ઘોંઘાટ નહીં.',
    beginCta: 'સાથે શરૂ કરો',
    previewDemoCta: 'ડેમો એકાઉન્ટ જુઓ',
    holdBreatheBegin: 'દબાવી રાખો. શ્વાસ લો. શરૂ કરો.',
    startsSimplePrefix: 'શરૂઆત આટલી જ સરળ છે',
    privateWeightsNote: 'વજન ડિફોલ્ટ રૂપે ખાનગી રહે છે. યાદ રાખો, તમે ફક્ત તમારી જાતને જ છેતરો છો.',
    onDevicePhotosNote: 'ફક્ત તમારા ઉપકરણમાં સંગ્રહિત. ક્યારેય અપલોડ થતું નથી.',
    translateBtn: 'અનુવાદ કરો',
    translatingBtn: 'અનુવાદ થઈ રહ્યો છે...',
    originalBtn: 'મૂળ',
    dictateNoteLabel: 'નોંધ બોલીને લખો',
    voicePartnerBtn: 'વોઇસ પાર્ટનર ચેક-ઇન',
    generateWrapBtn: 'સફરનો સારાંશ બનાવો',
    contentStudioBtn: 'માઇલસ્ટોન ઓડિયો સ્ટુડિયો',
    selfLoggedBadge: 'સ્વ-નોંધાયેલ',
    languageLabel: 'ભાષા',
  },
  'pa-IN': {
    tabYou: 'ਤੁਸੀਂ',
    tabLog: 'ਲੌਗ',
    tabClub: 'ਕਲੱਬ',
    hiPrefix: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ',
    todayTapToLog: 'ਅੱਜ · ਲੌਗ ਕਰਨ ਲਈ ਟੈਪ ਕਰੋ',
    checkpointsLabel: 'ਚੈੱਕਪੁਆਇੰਟ',
    thisWeekLabel: 'ਇਸ ਹਫ਼ਤੇ',
    welcomeHeadline: 'ਆਪਣੇ ਸਫ਼ਰ ਲਈ ਹਰ ਰੋਜ਼ ਆਓ।',
    welcomeSub: 'ਸ਼ਾਂਤ ਲੌਗਿੰਗ, ਸੱਚੇ ਦੋਸਤ, ਕੋਈ ਸ਼ੋਰ ਨਹੀਂ।',
    beginCta: 'ਇਕੱਠੇ ਸ਼ੁਰੂ ਕਰੀਏ',
    previewDemoCta: 'ਡੈਮੋ ਖਾਤਾ ਦੇਖੋ',
    holdBreatheBegin: 'ਦਬਾ ਕੇ ਰੱਖੋ। ਸਾਹ ਲਓ। ਸ਼ੁਰੂ ਕਰੋ।',
    startsSimplePrefix: 'ਸ਼ੁਰੂਆਤ ਇੰਨੀ ਹੀ ਸੌਖੀ ਹੈ',
    privateWeightsNote: 'ਭਾਰ ਡਿਫੌਲਟ ਤੌਰ ਤੇ ਨਿੱਜੀ ਰਹਿੰਦੇ ਹਨ। ਯਾਦ ਰੱਖੋ, ਤੁਸੀਂ ਸਿਰਫ਼ ਆਪਣੇ ਆਪ ਨੂੰ ਧੋਖਾ ਦਿੰਦੇ ਹੋ।',
    onDevicePhotosNote: 'ਸਿਰਫ਼ ਤੁਹਾਡੇ ਡਿਵਾਈਸ ਤੇ ਸੁਰੱਖਿਅਤ। ਕਦੇ ਅਪਲੋਡ ਨਹੀਂ ਹੁੰਦਾ।',
    translateBtn: 'ਅਨੁਵਾਦ ਕਰੋ',
    translatingBtn: 'ਅਨੁਵਾਦ ਹੋ ਰਿਹਾ ਹੈ...',
    originalBtn: 'ਅਸਲੀ',
    dictateNoteLabel: 'ਨੋਟ ਬੋਲ ਕੇ ਲਿਖੋ',
    voicePartnerBtn: 'ਵੌਇਸ ਪਾਰਟਨਰ ਚੈੱਕ-ਇਨ',
    generateWrapBtn: 'ਸਫ਼ਰ ਦਾ ਸਾਰ ਬਣਾਓ',
    contentStudioBtn: 'ਮਾਈਲਸਟੋਨ ਆਡੀਓ ਸਟੂਡੀਓ',
    selfLoggedBadge: 'ਖ਼ੁਦ ਲੌਗ ਕੀਤਾ',
    languageLabel: 'ਭਾਸ਼ਾ',
  },
  'od-IN': {
    tabYou: 'ଆପଣ',
    tabLog: 'ଲଗ୍',
    tabClub: 'କ୍ଲବ୍',
    hiPrefix: 'ନମସ୍କାର',
    todayTapToLog: 'ଆଜି · ଲଗ୍ କରିବାକୁ ଟ୍ୟାପ୍ କରନ୍ତୁ',
    checkpointsLabel: 'ଚେକପଏଣ୍ଟ',
    thisWeekLabel: 'ଏହି ସପ୍ତାହରେ',
    welcomeHeadline: 'ନିଜ ଯାତ୍ରା ପାଇଁ ନିୟମିତ ଆସନ୍ତୁ।',
    welcomeSub: 'ଶାନ୍ତ ଲଗିଂ, ପ୍ରକୃତ ବନ୍ଧୁ, କୌଣସି କୋଳାହଳ ନାହିଁ।',
    beginCta: 'ଏକାଠି ଆରମ୍ଭ କରନ୍ତୁ',
    previewDemoCta: 'ଡେମୋ ଆକାଉଣ୍ଟ ଦେଖନ୍ତୁ',
    holdBreatheBegin: 'ଧରି ରଖନ୍ତୁ। ଶ୍ୱାସ ନିଅନ୍ତୁ। ଆରମ୍ଭ କରନ୍ତୁ।',
    startsSimplePrefix: 'ଆରମ୍ଭ ଏତିକି ସରଳ',
    privateWeightsNote: 'ଓଜନ ସ୍ୱାଭାବିକ ଭାବେ ବ୍ୟକ୍ତିଗତ ରହେ। ମନେରଖନ୍ତୁ, ଆପଣ କେବଳ ନିଜକୁ ଠକିବେ।',
    onDevicePhotosNote: 'କେବଳ ଆପଣଙ୍କ ଡିଭାଇସରେ ସଞ୍ଚିତ। କେବେ ଅପଲୋଡ୍ ହୁଏ ନାହିଁ।',
    translateBtn: 'ଅନୁବାଦ କରନ୍ତୁ',
    translatingBtn: 'ଅନୁବାଦ ହେଉଛି...',
    originalBtn: 'ମୂଳ',
    dictateNoteLabel: 'ନୋଟ୍ କହି ଲେଖନ୍ତୁ',
    voicePartnerBtn: 'ଭଏସ୍ ପାର୍ଟନର୍ ଚେକ୍-ଇନ୍',
    generateWrapBtn: 'ଯାତ୍ରା ସାରାଂଶ ତିଆରି କରନ୍ତୁ',
    contentStudioBtn: 'ମାଇଲଷ୍ଟୋନ୍ ଅଡିଓ ଷ୍ଟୁଡିଓ',
    selfLoggedBadge: 'ସ୍ୱୟଂ ଲଗ୍',
    languageLabel: 'ଭାଷା',
  },
};

export function getCopy(lang?: string): UiCopy {
  const normalized = normalizeLanguageCode(lang);
  return COPY_BY_LANGUAGE[normalized] ?? COPY_BY_LANGUAGE['en-IN'];
}
