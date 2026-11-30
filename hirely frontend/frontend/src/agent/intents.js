// Telugu yes words
const TE_YES = ['అవును', 'అవు', 'సరే', 'ఆ', 'హా', 'yes', 'ha', 'avu', 'avunu', 'sare'];
// Telugu no words
const TE_NO = ['కాదు', 'లేదు', 'వద్దు', 'no', 'kadu', 'ledu', 'vaddu'];
// Telugu next words
const TE_NEXT = ['తదుపరి', 'మరొకటి', 'next', 'thadupari', 'maroka'];
// Telugu stop words
const TE_STOP = ['ఆపు', 'చాలు', 'ఆగు', 'stop', 'chaalu', 'aagu', 'apu'];

// Hindi yes words
const HI_YES = ['हां', 'हाँ', 'हा', 'जी', 'ठीक', 'ठीक है', 'सही', 'yes', 'ha', 'ji', 'theek', 'sahi'];
// Hindi no words
const HI_NO = ['नहीं', 'ना', 'नही', 'no', 'nahi', 'na'];
// Hindi next words
const HI_NEXT = ['अगला', 'दूसरा', 'next', 'agla', 'doosra'];
// Hindi stop words
const HI_STOP = ['रुको', 'बस', 'stop', 'ruko', 'bas'];

// English
const EN_YES = ['yes', 'yeah', 'yep', 'correct', 'right', 'ok', 'okay', 'sure', 'fine', 'good'];
const EN_NO = ['no', 'nope', 'wrong', 'incorrect', 'not'];
const EN_NEXT = ['next', 'another', 'more', 'skip'];
const EN_STOP = ['stop', 'end', 'quit', 'done', 'finish', 'no more'];

function normalize(text) {
  return text.toLowerCase().trim();
}

function containsAny(text, words) {
  const n = normalize(text);
  return words.some(w => n.includes(normalize(w)));
}

export function detectIntent(text, language = 'te') {
  const allYes = [...TE_YES, ...HI_YES, ...EN_YES];
  const allNo = [...TE_NO, ...HI_NO, ...EN_NO];
  const allNext = [...TE_NEXT, ...HI_NEXT, ...EN_NEXT];
  const allStop = [...TE_STOP, ...HI_STOP, ...EN_STOP];

  if (containsAny(text, allStop)) return 'stop';
  if (containsAny(text, allNext)) return 'next';
  if (containsAny(text, allNo)) return 'no';
  if (containsAny(text, allYes)) return 'yes';
  return null;
}

export function detectYesNo(text) {
  if (containsAny(text, [...TE_YES, ...HI_YES, ...EN_YES])) return 'yes';
  if (containsAny(text, [...TE_NO, ...HI_NO, ...EN_NO])) return 'no';
  return null;
}
