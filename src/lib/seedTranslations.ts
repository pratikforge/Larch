import type { SupportedLanguageCode } from '../contracts/types.js';

export const SEED_POST_NOTES = {
  meera: {
    lang: 'ml-IN' as SupportedLanguageCode,
    original:
      'മഞ്ഞുകാലത്തെ തണുപ്പിൽ അലാറം ഓഫ് ചെയ്യാൻ തോന്നി, പക്ഷേ ജിമ്മിൽ എത്തി വർക്കൗട്ട് പൂർത്തിയാക്കി.',
    translations: {
      'en-IN':
        'Almost hit snooze in the winter fog, glad I just laced up and finished steady.',
      'hi-IN':
        'सर्दियों की धुंध में अलार्म बंद करने का मन था, पर जिम पहुंचकर सेशन शांत मन से पूरा किया।',
      'ta-IN':
        'குளிர்கால பனியில் அலாரத்தை அணைக்கத் தோன்றியது, ஆனால் ஜிம்மிற்கு வந்து நிதானமாக முடித்தேன்.',
      'mr-IN':
        'हिवाळ्याच्या धुक्यात अलार्म बंद करावासा वाटला, पण जिममध्ये येऊन शांतपणे सेशन पूर्ण केले.',
      'te-IN':
        'చలికాలం పొగమంచులో అలారం ఆపాలనిపించింది, కానీ జిమ్‌కు వచ్చి ప్రశాంతంగా పూర్తి చేశాను.',
    } as Partial<Record<SupportedLanguageCode, string>>,
  },
  rohan: {
    lang: 'mr-IN' as SupportedLanguageCode,
    original:
      'आज स्लेड टर्फ जड वाटत होता, प्रत्येक राऊंडमध्ये ३० सेकंद जास्त थांबून शांतपणे पूर्ण केले.',
    translations: {
      'en-IN':
        'Sled turf felt heavier today, took 30 extra seconds between rounds and finished clean.',
      'hi-IN':
        'आज स्लेड टर्फ भारी लगा, हर राउंड के बीच 30 सेकंड अतिरिक्त रुककर साफ-सुथरा पूरा किया।',
      'ta-IN':
        'இன்று ஸ்லெட் டர்ஃப் கனமாக இருந்தது, சுற்றுகளுக்கு இடையில் 30 வினாடிகள் கூடுதலாக எடுத்து நிதானமாக முடித்தேன்.',
      'ml-IN':
        'ഇന്ന് സ്ലെഡ് ടർഫ് കൂടുതൽ ഭാരമുള്ളതായി തോന്നി, റൗണ്ടുകൾക്കിടയിൽ 30 സെക്കൻഡ് അധികം എടുത്ത് വൃത്തിയായി പൂർത്തിയാക്കി.',
    } as Partial<Record<SupportedLanguageCode, string>>,
  },
  priya: {
    lang: 'ta-IN' as SupportedLanguageCode,
    original:
      'நேற்று தூக்கம் குறைவு, அதனால் ஒரு செட் குறைத்து நிதானமாக முடித்தேன். இப்போது புத்துணர்ச்சியாக இருக்கிறது.',
    translations: {
      'en-IN':
        'Short sleep last night, so I trimmed a set and finished calm. Feeling energized now.',
      'hi-IN':
        'कल रात नींद कम थी, इसलिए एक सेट कम करके आराम से पूरा किया। अब तरोताज़ा लग रहा है।',
      'ml-IN':
        'ഇന്നലെ ഉറക്കം കുറവായിരുന്നു, അതിനാൽ ഒരു സെറ്റ് കുറച്ച് ശാന്തമായി പൂർത്തിയാക്കി. ഇപ്പോൾ ഉന്മേഷം തോന്നുന്നു.',
      'mr-IN':
        'काल रात्री झोप कमी झाली होती, म्हणून एक सेट कमी करून शांतपणे पूर्ण केले. आता ताजेतवाने वाटत आहे.',
    } as Partial<Record<SupportedLanguageCode, string>>,
  },
  kabir: {
    lang: 'hi-IN' as SupportedLanguageCode,
    original: 'महीनों बाद आज स्क्वाट की गहराई में घुटने बिल्कुल आरामदायक और मजबूत लगे।',
    translations: {
      'en-IN':
        'First time in months my knees felt completely steady and quiet at squat depth.',
      'mr-IN': 'अनेक महिन्यांनंतर आज स्क्वाटच्या खोलीत गुडघे अगदी स्थिर आणि मजबूत वाटले.',
      'ta-IN':
        'பல மாதங்களுக்குப் பிறகு இன்று ஸ்குவாட் ஆழத்தில் முழங்கால்கள் மிகவும் உறுதியாகவும் சௌகரியமாகவும் இருந்தன.',
      'ml-IN':
        'മാസങ്ങൾക്ക് ശേഷം ഇന്ന് സ്ക്വാട്ടിന്റെ ആഴത്തിൽ മുട്ടുകൾ വളരെ സ്ഥിരതയുള്ളതും സുഖകരവുമായി തോന്നി.',
    } as Partial<Record<SupportedLanguageCode, string>>,
  },
  ananya: {
    lang: 'hi-IN' as SupportedLanguageCode,
    original:
      'सुबह घर पर डंबल के साथ 35 मिनट का शांत फुल-बॉडी सेशन, दिन की बेहतरीन शुरुआत।',
    translations: {
      'en-IN':
        '35 focused minutes with dumbbells at home before the morning gets busy.',
      'mr-IN': 'सकाळी घरी डंबेलसोबत ३५ मिनिटांचे शांत फुल-बॉडी सेशन, दिवसाची छान सुरुवात.',
      'ta-IN':
        'காலை வீட்டில் டம்பல் உடன் 35 நிமிட அமைதியான முழு-உடல் பயிற்சி, நாளுக்கு அருமையான தொடக்கம்.',
    } as Partial<Record<SupportedLanguageCode, string>>,
  },
  dev: {
    lang: 'te-IN' as SupportedLanguageCode,
    original:
      'సెట్స్ మధ్యలో వాయిస్ ద్వారా లాగ్ చేశాను. ఫోన్ పట్టుకునే శ్రమ లేకుండా ప్రశాంతంగా పూర్తయింది.',
    translations: {
      'en-IN': 'Logged by voice between sets. Zero phone fiddling, finished calm.',
      'hi-IN':
        'सेट्स के बीच वॉइस से लॉग किया। फोन छेड़े बिना शांत मन से सेशन पूरा हुआ।',
      'ta-IN':
        'செட்களுக்கு இடையில் குரல் மூலம் பதிவு செய்தேன். போனைத் தொடாமல் அமைதியாக முடித்தேன்.',
      'mr-IN': 'सेट्सच्या मध्ये आवाजाने लॉग केले. फोन न हाताळता शांतपणे पूर्ण झाले.',
    } as Partial<Record<SupportedLanguageCode, string>>,
  },
} as const;

const OFFLINE_LOOKUP = new Map<
  string,
  Partial<Record<SupportedLanguageCode, string>>
>();

for (const entry of Object.values(SEED_POST_NOTES)) {
  OFFLINE_LOOKUP.set(entry.original.trim(), {
    [entry.lang]: entry.original,
    ...entry.translations,
  });
}

export function lookupOfflineSeedTranslation(
  input: string,
  targetLanguageCode: SupportedLanguageCode,
): string | null {
  const entry = OFFLINE_LOOKUP.get(input.trim());
  if (!entry) return null;
  return entry[targetLanguageCode] ?? entry['en-IN'] ?? null;
}
