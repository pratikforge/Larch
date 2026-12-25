import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  Camera,
  Flag,
  Images,
  Loader2,
  Lock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  CoworkPlanResponse,
  CoworkPlannedSession,
  JourneyWrapResponse,
  LocalProgressPhoto,
  MuscleGroup,
  SupportedLanguageCode,
  UserProfile,
  WorkoutCheckpoint,
} from '../../contracts/types';
import { getCopy, normalizeLanguageCode } from '../../lib/i18n';
import { fetchCoworkWeeklyPlan, fetchJourneyWrap } from '../../lib/sarvamClient';
import { aggregateMuscleIntensity, computeDaysOut } from '../../lib/workoutLogic';
import { ModalShell } from '../common/ModalShell';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export interface DeepJourneyViewProps {
  profile: UserProfile;
  checkpoints: WorkoutCheckpoint[];
  photos: LocalProgressPhoto[];
  onClose: () => void;
  onAddPhoto: (file: File) => Promise<void>;
  onDeletePhoto?: (photoId: string) => Promise<void>;
  onCreateStory?: (checkpointId: string) => void;
  onOpenStage2?: () => void;
  onLoadCoworkSession?: (session: CoworkPlannedSession) => void;
  onSeedDemoPhotos?: () => Promise<void>;
}

interface JourneyCopy {
  modalTitle: string;
  subtitleSuffix: string;
  cumulativeProgress: string;
  checkpoints: string;
  weeklyWrapTitle: string;
  weeklyWrapSub: string;
  generateWrapBtn: string;
  writingBtn: string;
  coworkTitle: string;
  coworkSub: string;
  askCoworkBtn: string;
  planningBtn: string;
  loadIntoLogBtn: string;
  muscleBalanceTitle: string;
  eventPrepTitle: string;
  visualVaultTitle: string;
  addPhotoBtn: string;
  savingBtn: string;
  previewDemoBtn: string;
  creatingDemoBtn: string;
}

const JOURNEY_COPY: Record<SupportedLanguageCode, JourneyCopy> = {
  'en-IN': {
    modalTitle: 'My Journey',
    subtitleSuffix: 'progress reflection',
    cumulativeProgress: 'Cumulative Progress',
    checkpoints: 'Checkpoints',
    weeklyWrapTitle: 'Weekly Consistency Wrap',
    weeklyWrapSub: 'Powered by Sarvam Token Factory',
    generateWrapBtn: 'Generate Weekly Wrap',
    writingBtn: 'Writing...',
    coworkTitle: 'Weekly Cowork Coach',
    coworkSub: 'Powered by Sarvam Cowork',
    askCoworkBtn: 'Ask Cowork Coach',
    planningBtn: 'Planning...',
    loadIntoLogBtn: 'Load into Log',
    muscleBalanceTitle: 'Muscle Balance',
    eventPrepTitle: 'Event Prep Timeline',
    visualVaultTitle: 'Visual Progress Vault',
    addPhotoBtn: 'Add Local Progress Photo',
    savingBtn: 'Saving...',
    previewDemoBtn: 'Preview Before/After Demo',
    creatingDemoBtn: 'Creating...',
  },
  'hi-IN': {
    modalTitle: 'मेरी यात्रा',
    subtitleSuffix: 'प्रगति समीक्षा',
    cumulativeProgress: 'कुल प्रगति',
    checkpoints: 'चेकपॉइंट',
    weeklyWrapTitle: 'साप्ताहिक निरंतरता सारांश',
    weeklyWrapSub: 'Sarvam Token Factory द्वारा संचालित',
    generateWrapBtn: 'साप्ताहिक सारांश बनाएं',
    writingBtn: 'लिख रहे हैं...',
    coworkTitle: 'साप्ताहिक कोवर्क कोच',
    coworkSub: 'Sarvam Cowork द्वारा संचालित',
    askCoworkBtn: 'कोवर्क कोच से पूछें',
    planningBtn: 'योजना बन रही है...',
    loadIntoLogBtn: 'लॉग में लोड करें',
    muscleBalanceTitle: 'मांसपेशी संतुलन',
    eventPrepTitle: 'इवेंट तैयारी समयरेखा',
    visualVaultTitle: 'विजुअल प्रोग्रेस वॉल्ट',
    addPhotoBtn: 'लोकल फोटो जोड़ें',
    savingBtn: 'सहेजा जा रहा है...',
    previewDemoBtn: 'पहले/बाद डेमो देखें',
    creatingDemoBtn: 'तैयार हो रहा है...',
  },
  'ta-IN': {
    modalTitle: 'என் பயணம்',
    subtitleSuffix: 'முன்னேற்றப் பார்வை',
    cumulativeProgress: 'மொத்த முன்னேற்றம்',
    checkpoints: 'படிகள்',
    weeklyWrapTitle: 'வாராந்திர தொடர்ச்சி சுருக்கம்',
    weeklyWrapSub: 'Sarvam Token Factory மூலம்',
    generateWrapBtn: 'வாராந்திர சுருக்கம்',
    writingBtn: 'எழுதுகிறது...',
    coworkTitle: 'வாராந்திர கோவொர்க் பயிற்சியாளர்',
    coworkSub: 'Sarvam Cowork மூலம்',
    askCoworkBtn: 'கோவொர்க் பயிற்சியாளரைக் கேளுங்கள்',
    planningBtn: 'திட்டமிடுகிறது...',
    loadIntoLogBtn: 'பதிவில் ஏற்றுக',
    muscleBalanceTitle: 'தசை சமநிலை',
    eventPrepTitle: 'நிகழ்வு தயாரிப்பு காலவரிசை',
    visualVaultTitle: 'காட்சி முன்னேற்றப் பெட்டகம்',
    addPhotoBtn: 'உள்ளூர் புகைப்படம் சேர்',
    savingBtn: 'சேமிக்கிறது...',
    previewDemoBtn: 'முன்/பின் டெமோ பார்க்கவும்',
    creatingDemoBtn: 'உருவாக்குகிறது...',
  },
  'te-IN': {
    modalTitle: 'నా ప్రయాణం',
    subtitleSuffix: 'పురోగతి సమీక్ష',
    cumulativeProgress: 'మొత్తం పురోగతి',
    checkpoints: 'చెక్‌పాయింట్లు',
    weeklyWrapTitle: 'వారపు నిలకడ సారాంశం',
    weeklyWrapSub: 'Sarvam Token Factory ద్వారా',
    generateWrapBtn: 'వారపు సారాంశం రూపొందించు',
    writingBtn: 'రాస్తోంది...',
    coworkTitle: 'వారపు కోవర్క్ కోచ్',
    coworkSub: 'Sarvam Cowork ద్వారా',
    askCoworkBtn: 'కోవర్క్ కోచ్‌ను అడగండి',
    planningBtn: 'ప్లాన్ చేస్తోంది...',
    loadIntoLogBtn: 'లాగ్‌లో లోడ్ చేయండి',
    muscleBalanceTitle: 'కండరాల సమతుల్యత',
    eventPrepTitle: 'ఈవెంట్ ప్రిపరేషన్ టైమ్‌లైన్',
    visualVaultTitle: 'విజువల్ ప్రోగ్రెస్ వాల్ట్',
    addPhotoBtn: 'లోకల్ ఫోటో జోడించండి',
    savingBtn: 'సేవ్ చేస్తోంది...',
    previewDemoBtn: 'ముందు/తర్వాత డెమో చూడండి',
    creatingDemoBtn: 'సిద్ధం చేస్తోంది...',
  },
  'kn-IN': {
    modalTitle: 'ನನ್ನ ಪಯಣ',
    subtitleSuffix: 'ಪ್ರಗತಿ ಅವಲೋಕನ',
    cumulativeProgress: 'ಒಟ್ಟು ಪ್ರಗತಿ',
    checkpoints: 'ಚೆಕ್‌ಪಾಯಿಂಟ್‌ಗಳು',
    weeklyWrapTitle: 'ವಾರದ ನಿರಂತರತೆ ಸಾರಾಂಶ',
    weeklyWrapSub: 'Sarvam Token Factory ಮೂಲಕ',
    generateWrapBtn: 'ವಾರದ ಸಾರಾಂಶ ರಚಿಸಿ',
    writingBtn: 'ಬರೆಯುತ್ತಿದೆ...',
    coworkTitle: 'ವಾರದ ಕೋವರ್ಕ್ ಕೋಚ್',
    coworkSub: 'Sarvam Cowork ಮೂಲಕ',
    askCoworkBtn: 'ಕೋವರ್ಕ್ ಕೋಚ್ ಕೇಳಿ',
    planningBtn: 'ಯೋಜಿಸುತ್ತಿದೆ...',
    loadIntoLogBtn: 'ಲಾಗ್‌ಗೆ ಲೋಡ್ ಮಾಡಿ',
    muscleBalanceTitle: 'ಸ್ನಾಯು ಸಮತೋಲನ',
    eventPrepTitle: 'ಈವೆಂಟ್ ಸಿದ್ಧತೆ ವೇಳಾಪಟ್ಟಿ',
    visualVaultTitle: 'ವಿಷುಯಲ್ ಪ್ರೋಗ್ರೆಸ್ ವಾಲ್ಟ್',
    addPhotoBtn: 'ಸ್ಥಳೀಯ ಫೋಟೋ ಸೇರಿಸಿ',
    savingBtn: 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...',
    previewDemoBtn: 'ಮೊದಲು/ನಂತರ ಡೆಮೊ ನೋಡಿ',
    creatingDemoBtn: 'ರಚಿಸಲಾಗುತ್ತಿದೆ...',
  },
  'ml-IN': {
    modalTitle: 'എന്റെ യാത്ര',
    subtitleSuffix: 'പുരോഗതി വിലയിരുത്തൽ',
    cumulativeProgress: 'ആകെ പുരോഗതി',
    checkpoints: 'ചെക്ക്‌പോയിന്റുകൾ',
    weeklyWrapTitle: 'പ്രതിവാര തുടർച്ചാ സംഗ്രഹം',
    weeklyWrapSub: 'Sarvam Token Factory പിന്തുണയോടെ',
    generateWrapBtn: 'പ്രതിവാര സംഗ്രഹം',
    writingBtn: 'എഴുതുന്നു...',
    coworkTitle: 'പ്രതിവാര കോവർക്ക് കോച്ച്',
    coworkSub: 'Sarvam Cowork പിന്തുണയോടെ',
    askCoworkBtn: 'കോവർക്ക് കോച്ചിനോട് ചോദിക്കൂ',
    planningBtn: 'പ്ലാൻ ചെയ്യുന്നു...',
    loadIntoLogBtn: 'ലോഗിലേക്ക് ലോഡ് ചെയ്യൂ',
    muscleBalanceTitle: 'പേശി സന്തുലനം',
    eventPrepTitle: 'ഇവന്റ് തയ്യാറെടുപ്പ് ടൈംലൈൻ',
    visualVaultTitle: 'വിഷ്വൽ പ്രോഗ്രസ് വോൾട്ട്',
    addPhotoBtn: 'ലോക്കൽ ഫോട്ടോ ചേർക്കുക',
    savingBtn: 'സേവ് ചെയ്യുന്നു...',
    previewDemoBtn: 'മുമ്പ്/ശേഷം ഡെമോ കാണുക',
    creatingDemoBtn: 'തയ്യാറാക്കുന്നു...',
  },
  'mr-IN': {
    modalTitle: 'माझा प्रवास',
    subtitleSuffix: 'प्रगती आढावा',
    cumulativeProgress: 'एकूण प्रगती',
    checkpoints: 'चेकपॉइंट्स',
    weeklyWrapTitle: 'साप्ताहिक सातत्य सारांश',
    weeklyWrapSub: 'Sarvam Token Factory द्वारे',
    generateWrapBtn: 'साप्ताहिक सारांश तयार करा',
    writingBtn: 'लिहित आहे...',
    coworkTitle: 'साप्ताहिक कोवर्क कोच',
    coworkSub: 'Sarvam Cowork द्वारे',
    askCoworkBtn: 'कोवर्क कोचला विचारा',
    planningBtn: 'नियोजन सुरू आहे...',
    loadIntoLogBtn: 'लॉगमध्ये लोड करा',
    muscleBalanceTitle: 'स्नायू संतुलन',
    eventPrepTitle: 'इव्हेंट तयारी वेळापत्रक',
    visualVaultTitle: 'व्हिज्युअल प्रोग्रेस व्हॉल्ट',
    addPhotoBtn: 'लोकल फोटो जोडा',
    savingBtn: 'सेव्ह होत आहे...',
    previewDemoBtn: 'आधी/नंतर डेमो पहा',
    creatingDemoBtn: 'तयार होत आहे...',
  },
  'bn-IN': {
    modalTitle: 'আমার যাত্রা',
    subtitleSuffix: 'অগ্রগতির প্রতিফলন',
    cumulativeProgress: 'মোট অগ্রগতি',
    checkpoints: 'চেকপয়েন্ট',
    weeklyWrapTitle: 'সাপ্তাহিক ধারাবাহিকতা সারাংশ',
    weeklyWrapSub: 'Sarvam Token Factory দ্বারা চালিত',
    generateWrapBtn: 'সাপ্তাহিক সারাংশ তৈরি করুন',
    writingBtn: 'লিখছে...',
    coworkTitle: 'সাপ্তাহিক কোওয়ার্ক কোচ',
    coworkSub: 'Sarvam Cowork দ্বারা চালিত',
    askCoworkBtn: 'কোওয়ার্ক কোচকে জিজ্ঞাসা করুন',
    planningBtn: 'পরিকল্পনা করছে...',
    loadIntoLogBtn: 'লগে লোড করুন',
    muscleBalanceTitle: 'পেশির ভারসাম্য',
    eventPrepTitle: 'ইভেন্ট প্রস্তুতি সময়রেখা',
    visualVaultTitle: 'ভিজ্যুয়াল প্রগ্রেস ভল্ট',
    addPhotoBtn: 'লোকাল ফটো যোগ করুন',
    savingBtn: 'সংরক্ষণ হচ্ছে...',
    previewDemoBtn: 'আগে/পরে ডেমো দেখুন',
    creatingDemoBtn: 'তৈরি হচ্ছে...',
  },
  'gu-IN': {
    modalTitle: 'મારી સફર',
    subtitleSuffix: 'પ્રગતિ સમીક્ષા',
    cumulativeProgress: 'કુલ પ્રગતિ',
    checkpoints: 'ચેકપોઇન્ટ્સ',
    weeklyWrapTitle: 'સાપ્તાહિક સાતત્ય સારાંશ',
    weeklyWrapSub: 'Sarvam Token Factory દ્વારા',
    generateWrapBtn: 'સાપ્તાહિક સારાંશ બનાવો',
    writingBtn: 'લખી રહ્યું છે...',
    coworkTitle: 'સાપ્તાહિક કોવર્ક કોચ',
    coworkSub: 'Sarvam Cowork દ્વારા',
    askCoworkBtn: 'કોવર્ક કોચને પૂછો',
    planningBtn: 'આયોજન ચાલુ છે...',
    loadIntoLogBtn: 'લોગમાં લોડ કરો',
    muscleBalanceTitle: 'સ્નાયુ સંતુલન',
    eventPrepTitle: 'ઇવેન્ટ તૈયારી સમયરેખા',
    visualVaultTitle: 'વિઝ્યુઅલ પ્રોગ્રેસ વોલ્ટ',
    addPhotoBtn: 'લોકલ ફોટો ઉમેરો',
    savingBtn: 'સાચવી રહ્યું છે...',
    previewDemoBtn: 'પહેલાં/પછી ડેમો જુઓ',
    creatingDemoBtn: 'બનાવી રહ્યું છે...',
  },
  'pa-IN': {
    modalTitle: 'ਮੇਰਾ ਸਫ਼ਰ',
    subtitleSuffix: 'ਤਰੱਕੀ ਸਮੀਖਿਆ',
    cumulativeProgress: 'ਕੁੱਲ ਤਰੱਕੀ',
    checkpoints: 'ਚੈੱਕਪੁਆਇੰਟ',
    weeklyWrapTitle: 'ਹਫ਼ਤਾਵਾਰੀ ਨਿਰੰਤਰਤਾ ਸਾਰ',
    weeklyWrapSub: 'Sarvam Token Factory ਦੁਆਰਾ',
    generateWrapBtn: 'ਹਫ਼ਤਾਵਾਰੀ ਸਾਰ ਬਣਾਓ',
    writingBtn: 'ਲਿਖ ਰਿਹਾ ਹੈ...',
    coworkTitle: 'ਹਫ਼ਤਾਵਾਰੀ ਕੋਵਰਕ ਕੋਚ',
    coworkSub: 'Sarvam Cowork ਦੁਆਰਾ',
    askCoworkBtn: 'ਕੋਵਰਕ ਕੋਚ ਨੂੰ ਪੁੱਛੋ',
    planningBtn: 'ਯੋਜਨਾ ਬਣ ਰਹੀ ਹੈ...',
    loadIntoLogBtn: 'ਲੌਗ ਵਿੱਚ ਲੋਡ ਕਰੋ',
    muscleBalanceTitle: 'ਮਾਸਪੇਸ਼ੀ ਸੰਤੁਲਨ',
    eventPrepTitle: 'ਇਵੈਂਟ ਤਿਆਰੀ ਸਮਾਂਰੇਖਾ',
    visualVaultTitle: 'ਵਿਜ਼ੂਅਲ ਪ੍ਰੋਗਰੈਸ ਵਾਲਟ',
    addPhotoBtn: 'ਲੋਕਲ ਫੋਟੋ ਜੋੜੋ',
    savingBtn: 'ਸੁਰੱਖਿਅਤ ਹੋ ਰਿਹਾ ਹੈ...',
    previewDemoBtn: 'ਪਹਿਲਾਂ/ਬਾਅਦ ਡੈਮੋ ਦੇਖੋ',
    creatingDemoBtn: 'ਤਿਆਰ ਹੋ ਰਿਹਾ ਹੈ...',
  },
  'od-IN': {
    modalTitle: 'ମୋର ଯାତ୍ରା',
    subtitleSuffix: 'ପ୍ରଗତି ସମୀକ୍ଷା',
    cumulativeProgress: 'ମୋଟ ପ୍ରଗତି',
    checkpoints: 'ଚେକପଏଣ୍ଟ',
    weeklyWrapTitle: 'ସାପ୍ତାହିକ ନିରନ୍ତରତା ସାରାଂଶ',
    weeklyWrapSub: 'Sarvam Token Factory ଦ୍ୱାରା',
    generateWrapBtn: 'ସାପ୍ତାହିକ ସାରାଂଶ ତିଆରି କରନ୍ତୁ',
    writingBtn: 'ଲେଖୁଛି...',
    coworkTitle: 'ସାପ୍ତାହିକ କୋୱାର୍କ କୋଚ୍',
    coworkSub: 'Sarvam Cowork ଦ୍ୱାରା',
    askCoworkBtn: 'କୋୱାର୍କ କୋଚ୍‌ଙ୍କୁ ପଚାରନ୍ତୁ',
    planningBtn: 'ଯୋଜନା ହେଉଛି...',
    loadIntoLogBtn: 'ଲଗ୍‌ରେ ଲୋଡ୍ କରନ୍ତୁ',
    muscleBalanceTitle: 'ମାଂସପେଶୀ ସନ୍ତୁଳନ',
    eventPrepTitle: 'ଇଭେଣ୍ଟ ପ୍ରସ୍ତୁତି ସମୟସାରଣୀ',
    visualVaultTitle: 'ଭିଜୁଆଲ୍ ପ୍ରୋଗ୍ରେସ୍ ଭଲ୍ଟ',
    addPhotoBtn: 'ଲୋକାଲ୍ ଫଟୋ ଯୋଡ଼ନ୍ତୁ',
    savingBtn: 'ସଞ୍ଚୟ ହେଉଛି...',
    previewDemoBtn: 'ପୂର୍ବ/ପରେ ଡେମୋ ଦେଖନ୍ତୁ',
    creatingDemoBtn: 'ପ୍ରସ୍ତୁତ ହେଉଛି...',
  },
};

export const DeepJourneyView: React.FC<DeepJourneyViewProps> = ({
  profile,
  checkpoints,
  photos,
  onClose,
  onAddPhoto,
  onDeletePhoto,
  onCreateStory,
  onOpenStage2,
  onLoadCoworkSession,
  onSeedDemoPhotos,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sliderPct, setSliderPct] = useState(50);
  const [isUploading, setIsUploading] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [wrapLoading, setWrapLoading] = useState(false);
  const [wrapData, setWrapData] = useState<JourneyWrapResponse | null>(null);
  const [wrapError, setWrapError] = useState<string | null>(null);
  const [coworkLoading, setCoworkLoading] = useState(false);
  const [coworkData, setCoworkData] = useState<CoworkPlanResponse | null>(null);
  const [coworkError, setCoworkError] = useState<string | null>(null);

  const languageCode = normalizeLanguageCode(profile.voiceLanguage);
  const copy = getCopy(languageCode);
  const journeyCopy = JOURNEY_COPY[languageCode] ?? JOURNEY_COPY['en-IN'];

  const sortedPhotos = useMemo(
    () => [...photos].sort((a, b) => a.createdAt - b.createdAt),
    [photos],
  );

  const allExercises = useMemo(
    () => checkpoints.flatMap((cp) => cp.exercises),
    [checkpoints],
  );

  const overallIntensity = useMemo(
    () => aggregateMuscleIntensity(allExercises),
    [allExercises],
  );

  const topMuscles = useMemo(() => {
    return (Object.keys(overallIntensity) as MuscleGroup[])
      .filter((m) => overallIntensity[m] > 0)
      .sort((a, b) => overallIntensity[b] - overallIntensity[a])
      .slice(0, 3);
  }, [overallIntensity]);

  const latestCheckpoint = useMemo(() => {
    if (checkpoints.length === 0) return null;
    return [...checkpoints].sort((a, b) => b.checkpointNumber - a.checkpointNumber)[0];
  }, [checkpoints]);

  const weeklyDone = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    return checkpoints.filter((cp) => now - cp.createdAt <= sevenDaysMs).length;
  }, [checkpoints]);

  const eventPrep = profile.activeEventPrep;
  const daysOut = eventPrep ? computeDaysOut(eventPrep.targetDateISO) : null;
  const eventPct = eventPrep
    ? Math.min(100, Math.round((eventPrep.completedSessions / Math.max(1, eventPrep.targetSessions)) * 100))
    : 0;

  const beforePhoto = sortedPhotos[0];
  const afterPhoto = sortedPhotos[sortedPhotos.length - 1];

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      await onAddPhoto(file);
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  };

  const handleGenerateWrap = async () => {
    if (wrapLoading) return;
    setWrapLoading(true);
    setWrapError(null);
    try {
      const res = await fetchJourneyWrap({
        userName: profile.name,
        totalCheckpoints: checkpoints.length,
        weeklyDone,
        weeklyRhythm: profile.weeklyRhythm,
        topMuscles,
        eventPrepName: eventPrep?.name,
        daysOut: daysOut ?? undefined,
        languageCode,
      });
      setWrapData(res);
    } catch {
      setWrapError('Could not generate your weekly wrap right now.');
    } finally {
      setWrapLoading(false);
    }
  };

  const handleAskCowork = async () => {
    if (coworkLoading) return;
    setCoworkLoading(true);
    setCoworkError(null);
    try {
      const res = await fetchCoworkWeeklyPlan({
        userName: profile.name,
        totalCheckpoints: checkpoints.length,
        weeklyDone,
        weeklyRhythm: profile.weeklyRhythm,
        topMuscles,
        eventPrepName: eventPrep?.name,
        daysOut: daysOut ?? undefined,
        languageCode,
      });
      setCoworkData(res);
    } catch {
      setCoworkError('Could not reach Cowork Coach right now.');
    } finally {
      setCoworkLoading(false);
    }
  };

  const handleSeedDemo = async () => {
    if (!onSeedDemoPhotos || seedingDemo) return;
    setSeedingDemo(true);
    try {
      await onSeedDemoPhotos();
    } finally {
      setSeedingDemo(false);
    }
  };

  return (
    <ModalShell
      title={journeyCopy.modalTitle}
      subtitle={`${profile.name} · ${journeyCopy.subtitleSuffix}`}
      onClose={onClose}
      variant="full"
    >
      <div className="flex flex-col gap-5 pb-8">
        {/* Hero Wrapped Checkpoints Card */}
        <section
          className="rounded-[24px] p-5 text-[var(--brand-primary-ink)]"
          style={{ backgroundColor: 'var(--brand-primary)' }}
        >
          <p className="text-[12px] font-bold uppercase tracking-[0.06em] opacity-80">
            {journeyCopy.cumulativeProgress}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="num-tabular font-display text-[44px] leading-none font-extrabold tracking-[-0.03em]">
              {checkpoints.length}
            </span>
            <span className="font-display text-[18px] font-bold">
              {journeyCopy.checkpoints}
            </span>
          </div>
          <p className="mt-2 text-[14px] leading-snug font-medium opacity-90">
            We showed up {weeklyDone} of {profile.weeklyRhythm} days this week. Checkpoints stay permanent, even after busy seasons.
          </p>

          {latestCheckpoint && onCreateStory && (
            <button
              type="button"
              onClick={() => onCreateStory(latestCheckpoint.id)}
              className="larch-flow-btn mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-[#1A1918]"
            >
              <Sparkles size={15} strokeWidth={2.3} />
              Create 9:16 Journey Story
            </button>
          )}
        </section>

        {/* Weekly Consistency Wrap (Sarvam Token Factory) */}
        <section
          aria-label={journeyCopy.weeklyWrapTitle}
          className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-[17px] font-bold text-[var(--ink-primary)]">
                {journeyCopy.weeklyWrapTitle}
              </h3>
              <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
                {journeyCopy.weeklyWrapSub}
              </p>
            </div>
            <button
              type="button"
              disabled={wrapLoading}
              onClick={() => void handleGenerateWrap()}
              className="larch-flow-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand-primary-soft)] px-3.5 text-[12px] font-bold text-[var(--brand-primary)]"
            >
              {wrapLoading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Sparkles size={14} />
              )}
              <span>{wrapLoading ? journeyCopy.writingBtn : journeyCopy.generateWrapBtn}</span>
            </button>
          </div>

          {wrapError && (
            <p className="mt-2.5 rounded-xl bg-[var(--state-warning-bg)] px-3 py-2 text-[12px] font-semibold text-[var(--state-warning-ink)]">
              {wrapError}
            </p>
          )}

          {wrapData && (
            <div
              aria-live="polite"
              className="mt-3 flex flex-col gap-2 divide-y divide-[var(--border-subtle)] rounded-2xl bg-[var(--bg-surface)] p-3.5"
            >
              <div className="flex flex-col gap-1">
                <p className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                  {wrapData.headline}
                </p>
                <p className="text-[13px] leading-relaxed font-medium text-[var(--ink-muted)]">
                  {wrapData.summary}
                </p>
              </div>
              <div className="flex flex-col gap-1 pt-2">
                <p className="text-[13px] font-semibold text-[var(--brand-primary)]">
                  {wrapData.pacingCue}
                </p>
                <span className="num-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
                  {wrapData.modelUsed} · {wrapData.latencyMs}ms
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Weekly Cowork Coach (Sarvam Cowork) */}
        <section
          aria-label={journeyCopy.coworkTitle}
          className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-[17px] font-bold text-[var(--ink-primary)]">
                {journeyCopy.coworkTitle}
              </h3>
              <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
                {journeyCopy.coworkSub}
              </p>
            </div>
            <button
              type="button"
              disabled={coworkLoading}
              onClick={() => void handleAskCowork()}
              className="larch-flow-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand-primary-soft)] px-3.5 text-[12px] font-bold text-[var(--brand-primary)]"
            >
              {coworkLoading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <CalendarCheck2 size={14} />
              )}
              <span>{coworkLoading ? journeyCopy.planningBtn : journeyCopy.askCoworkBtn}</span>
            </button>
          </div>

          {coworkError && (
            <p className="mt-2.5 rounded-xl bg-[var(--state-warning-bg)] px-3 py-2 text-[12px] font-semibold text-[var(--state-warning-ink)]">
              {coworkError}
            </p>
          )}

          {coworkData && (
            <div aria-live="polite" className="mt-3 flex flex-col gap-3">
              <div className="rounded-2xl bg-[var(--bg-surface)] p-3.5">
                <p className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                  {coworkData.coachHeadline}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed font-medium text-[var(--ink-muted)]">
                  {coworkData.encouragement}
                </p>
                <p className="num-tabular mt-2 text-[11px] font-semibold text-[var(--ink-muted)]">
                  {coworkData.modelUsed} · {coworkData.latencyMs}ms
                  {coworkData.cached ? ' · cached' : ''}
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                {coworkData.sessions.slice(0, 3).map((session, idx) => (
                  <div
                    key={`${session.dayLabel}-${idx}`}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--brand-primary)]">
                          {session.dayLabel}
                        </p>
                        <p className="font-display text-[14.5px] font-bold text-[var(--ink-primary)]">
                          {session.focus}
                        </p>
                      </div>
                    </div>

                    <ul className="mt-2 flex flex-col gap-1">
                      {session.exercises.map((ex, exIdx) => (
                        <li
                          key={`${ex.name}-${exIdx}`}
                          className="flex items-baseline justify-between gap-2 text-[12.5px] font-medium text-[var(--ink-primary)]"
                        >
                          <span className="truncate">{ex.name}</span>
                          <span className="num-tabular shrink-0 text-[11.5px] font-semibold text-[var(--ink-muted)]">
                            {ex.sets} x {ex.reps}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {onLoadCoworkSession && (
                      <button
                        type="button"
                        onClick={() => onLoadCoworkSession(session)}
                        className="larch-flow-btn mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-[12.5px] font-bold text-[var(--brand-primary-ink)]"
                      >
                        <span>{journeyCopy.loadIntoLogBtn}</span>
                        <ArrowRight size={14} strokeWidth={2.4} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Top Muscles Worked Across All Checkpoints */}
        <section className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[17px] font-bold text-[var(--ink-primary)]">
              {journeyCopy.muscleBalanceTitle}
            </h3>
            <span className="text-[12px] font-semibold text-[var(--ink-muted)]">
              All checkpoints
            </span>
          </div>
          <div className="mt-3 flex justify-center">
            <MuscleHeatmap intensity={overallIntensity} />
          </div>
        </section>

        {/* Event Prep Timeline */}
        <section className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flag size={17} style={{ color: 'var(--brand-accent)' }} />
              <h3 className="font-display text-[17px] font-bold text-[var(--ink-primary)]">
                {journeyCopy.eventPrepTitle}
              </h3>
            </div>
            {daysOut !== null && (
              <span
                className="num-tabular rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                style={{
                  backgroundColor: 'var(--brand-accent-soft)',
                  color: 'var(--brand-accent)',
                }}
              >
                {daysOut} days out
              </span>
            )}
          </div>

          {eventPrep ? (
            <div className="mt-3">
              <p className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                {eventPrep.name}
              </p>
              <p className="num-tabular mt-0.5 text-[12px] font-semibold text-[var(--ink-muted)]">
                Target {eventPrep.targetDateISO} · {eventPrep.completedSessions} of{' '}
                {eventPrep.targetSessions} prep sessions
              </p>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${eventPct}%`,
                    backgroundColor: 'var(--brand-accent)',
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="mt-2.5 flex items-center justify-between gap-3">
              <p className="text-[13px] font-medium text-[var(--ink-muted)]">
                Prepping for HYROX or a personal milestone? Add a countdown anytime.
              </p>
              {onOpenStage2 && (
                <button
                  type="button"
                  onClick={onOpenStage2}
                  className="larch-flow-btn min-h-[44px] shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-[12px] font-bold text-[var(--ink-primary)]"
                >
                  Set Event
                </button>
              )}
            </div>
          )}
        </section>

        {/* On-Device Visual Progress Vault */}
        <section className="rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-[18px] font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
                {journeyCopy.visualVaultTitle}
              </h3>
              <p className="mt-1 text-[13px] leading-snug font-semibold text-[var(--ink-muted)]">
                Get to know yourself, and see how you changed throughout YOUR OWN JOURNEY.
              </p>
            </div>
          </div>

          {/* Prominent Privacy Lock Badge */}
          <div
            className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-bold"
            style={{
              backgroundColor: 'var(--brand-primary-soft)',
              color: 'var(--brand-primary)',
            }}
          >
            <Lock size={13} strokeWidth={2.5} />
            <span>{copy.onDevicePhotosNote}</span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Before / After Slider when 2+ local photos exist */}
          {sortedPhotos.length >= 2 && beforePhoto && afterPhoto ? (
            <div className="mt-4">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {/* Latest (After) Base Layer */}
                <img
                  src={afterPhoto.dataUrl}
                  alt={`Latest progress photo from ${afterPhoto.dateISO}`}
                  className="absolute inset-0 h-full w-full object-cover"
                />

                {/* Earlier (Before) Clipped Layer */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
                >
                  <img
                    src={beforePhoto.dataUrl}
                    alt={`Earlier progress photo from ${beforePhoto.dateISO}`}
                    className="h-full w-full object-cover"
                  />
                </div>

                {/* Vertical Divider Line */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow"
                  style={{ left: `${sliderPct}%` }}
                />

                {/* Date Labels */}
                <span className="num-tabular absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white">
                  Earlier · {beforePhoto.dateISO}
                </span>
                <span className="num-tabular absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white">
                  Latest · {afterPhoto.dateISO}
                </span>
              </div>

              <div className="mt-3 px-1">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sliderPct}
                  onChange={(event) => setSliderPct(Number(event.target.value))}
                  aria-label="Compare before and after progress photos"
                  className="h-11 w-full cursor-pointer accent-[var(--brand-primary)]"
                />
              </div>
            </div>
          ) : sortedPhotos.length === 1 && beforePhoto ? (
            <div className="mt-4 overflow-hidden rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <img
                src={beforePhoto.dataUrl}
                alt={`Progress photo from ${beforePhoto.dateISO}`}
                className="aspect-[4/5] w-full object-cover"
              />
              <p className="px-3 py-2 text-[12px] font-semibold text-[var(--ink-muted)]">
                1 local photo saved ({beforePhoto.dateISO}). Add one more later to compare side by side.
              </p>
            </div>
          ) : (
            <div className="mt-4 flex flex-col items-center rounded-[18px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-6 text-center">
              <Camera size={24} className="text-[var(--brand-primary)]" />
              <p className="mt-2 font-display text-[14px] font-bold text-[var(--ink-primary)]">
                Your private progress mirror
              </p>
              <p className="mt-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
                Add photos anytime. They stay inside your browser vault and never leave your device.
              </p>
            </div>
          )}

          {/* Filmstrip + Add Button */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5 pt-2 pr-2 pb-1">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="larch-flow-btn flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-[13px] font-bold text-[var(--brand-primary-ink)]"
            >
              <Plus size={16} strokeWidth={2.5} />
              {isUploading ? journeyCopy.savingBtn : journeyCopy.addPhotoBtn}
            </button>

            {sortedPhotos.length < 2 && onSeedDemoPhotos && (
              <button
                type="button"
                disabled={seedingDemo}
                onClick={() => void handleSeedDemo()}
                className="larch-flow-btn flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[13px] font-bold text-[var(--ink-primary)]"
              >
                {seedingDemo ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Images size={15} strokeWidth={2.3} />
                )}
                <span>{seedingDemo ? journeyCopy.creatingDemoBtn : journeyCopy.previewDemoBtn}</span>
              </button>
            )}

            {sortedPhotos.map((photo) => (
              <div
                key={photo.id}
                className="group relative h-14 w-14 shrink-0 rounded-[12px] border border-[var(--border-subtle)]"
              >
                <img
                  src={photo.dataUrl}
                  alt={`Thumbnail ${photo.dateISO}`}
                  className="h-full w-full rounded-[11px] object-cover"
                />
                {onDeletePhoto && (
                  <button
                    type="button"
                    aria-label={`Delete photo from ${photo.dateISO}`}
                    onClick={() => void onDeletePhoto(photo.id)}
                    className="absolute -top-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full text-white opacity-95 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-95"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/80 bg-black/75 shadow-sm">
                      <Trash2 size={12} />
                    </span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </ModalShell>
  );
};
