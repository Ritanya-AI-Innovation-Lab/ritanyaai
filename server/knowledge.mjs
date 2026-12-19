import { readFileSync } from 'node:fs'
const cards = [
  [
    'SEAM',
    'stitches stitch seam sewing thread loose সেলাই সুতা সুতার সেলাইয়ের সেলাইয়ে सिलाई धागा',
    'ঢিলা সুতা বা ফাঁকা সেলাই দেখলে অংশটি চিহ্নিত করে সংশ্লিষ্ট ইউনিট আলাদা রাখুন। লাইনের দায়িত্বপ্রাপ্ত ব্যক্তিকে সুঁই, সুতার টান ও অনুমোদিত সেলাইয়ের নমুনা যাচাই করতে বলুন। মেরামতের পর একই অংশ আবার পরীক্ষা করে ফল লিখুন।',
    'Mark the loose thread or skipped stitch and isolate the unit. Ask the line lead to compare needle condition, thread tension and the seam with the approved sample. Reinspect the repair and record the outcome.',
    'ढीला धागा या छूटी सिलाई चिह्नित करके इकाई अलग रखें। लाइन प्रभारी से सुई, धागे के तनाव और स्वीकृत नमूने की जाँच कराएँ। मरम्मत के बाद दोबारा जाँच दर्ज करें।',
  ],
  [
    'STAIN',
    'spot stain stains oil shade colour fabric দাগ তেল তেলের রং কাপড় দাগের रंग दाग तेल कपड़ा',
    'দাগযুক্ত পোশাক আলাদা করে একই আলোতে অনুমোদিত নমুনার সঙ্গে তুলনা করুন। লট ও লাইনের নম্বর লিখুন। একই স্থানে আরও দাগ আছে কি না পাশের ইউনিটে দেখুন। সংশোধনের পর আবার পরীক্ষা করুন।',
    'Isolate the stained garment. Compare with the approved sample under consistent lighting. Record the lot and line, check adjacent units for the same pattern and inspect again after correction.',
    'दाग वाला परिधान अलग करें। समान रोशनी में स्वीकृत नमूने से तुलना करें। लॉट और लाइन दर्ज करें, आसपास की इकाइयाँ देखें और सुधार के बाद फिर जाँचें।',
  ],
  [
    'AQL',
    'aql sample shipment final cartons audit চূড়ান্ত নমুনা অডিট শিপমেন্ট কার্টন लॉट नमूना कार्टन अंतिम',
    'এই অ্যাপে উৎপাদন ও প্যাকিং অন্তত ৮০% হলে চূড়ান্ত অডিট খোলে। ক্রেতার অনুমোদিত প্ল্যান আইডি, নমুনার আকার ও গ্রহণসীমা যাচাই করুন। এলোমেলোভাবে কার্টন বাছুন। গুরুতর ত্রুটি পেলে অডিট ফেল হবে।',
    'This workflow opens final audit at 80% production and packing. Verify the buyer-approved plan ID, sample size and acceptance limits. Draw cartons randomly. Any critical defect fails the audit.',
    'इस प्रक्रिया में उत्पादन और पैकिंग 80% होने पर अंतिम ऑडिट खुलता है। स्वीकृत योजना आईडी, नमूना आकार और सीमा की पुष्टि करें। रैंडम कार्टन चुनें। किसी भी गंभीर दोष से ऑडिट फेल होता है।',
  ],
  [
    'SIZE',
    'size measurement tolerance pom dimensions মাপ সাইজ পরিমাপ মাপের মাপে माप आकार लंबाई',
    'মাপের আগে পোশাক সমতল করে রাখুন। ক্রেতার মাপের তালিকা অনুযায়ী বুক, হাতা ও দৈর্ঘ্য মাপুন। একক, প্রকৃত মান ও অনুমোদিত সীমা নথিভুক্ত করুন। সীমার বাইরে গেলে পুনঃপরীক্ষায় পাঠান।',
    'Lay the garment flat. Measure chest, sleeve and length at the buyer’s specified points. Record units, readings and approved tolerances. Refer out-of-tolerance items for review.',
    'परिधान समतल रखें। स्वीकृत स्थानों पर छाती, आस्तीन और लंबाई मापें। इकाई, वास्तविक माप और सीमा दर्ज करें। सीमा से बाहर के परिधान दोबारा जाँचें।',
  ],
  [
    'LABEL',
    'label barcode tag packing origin লেবেল বারকোড ট্যাগ প্যাকিং लेबल बारकोड टैग पैकिंग',
    'অর্ডারের সঙ্গে লেবেলের সাইজ, উপাদান, উৎপত্তি, পরিচর্যার চিহ্ন ও বারকোড মিলিয়ে দেখুন। অমিল থাকলে সংশ্লিষ্ট কার্টন আলাদা রেখে ক্রেতার স্পেসিফিকেশন যাচাই করুন।',
    'Compare size, fibre, origin, care symbols and barcode to the order. Isolate mismatched cartons and verify the buyer specification.',
    'ऑर्डर से आकार, सामग्री, मूल देश, देखभाल चिह्न और बारकोड मिलाएँ। बेमेल कार्टन अलग रखें और खरीदार के निर्देश जाँचें।',
  ],
  [
    'CAPA',
    'capa corrective action root cause repair rework সংশোধন পদক্ষেপ সমস্যা সমাধান পুনঃপরীক্ষা सुधार कार्रवाई मरम्मत',
    'ত্রুটি ব্যবস্থাপনা থেকে রেকর্ড খুলুন। সংশ্লিষ্ট ইউনিট, সম্ভাব্য কারণ, দায়িত্বপ্রাপ্ত ব্যক্তি, সংশোধন ও পুনঃপরীক্ষার প্রমাণ লিখুন। পদক্ষেপ বন্ধ করলেও মূল পরীক্ষার ফল অপরিবর্তিত থাকবে।',
    'Open the record in Defect management. Document affected units, suspected cause, owner, correction and recheck evidence. Closing the action preserves the original inspection result.',
    'दोष प्रबंधन में रिकॉर्ड खोलें। इकाइयाँ, संभावित कारण, ज़िम्मेदार व्यक्ति, सुधार और दोबारा जाँच के प्रमाण दर्ज करें। कार्रवाई बंद करने पर मूल परिणाम सुरक्षित रहता है।',
  ],
]
const langs = ['bn', 'en', 'hi']
const terms = (s) =>
  new Set(
    s
      .normalize('NFC')
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu)
      ?.filter(
        (x) =>
          x.length >= 3 &&
          ![
            'কি',
            'করব',
            'কীভাবে',
            'কী',
            'কিভাবে',
            'করতে',
            'হবে',
            'হলে',
            'করে',
            'the',
            'how',
            'and',
            'what',
            'for',
            'can',
            'have',
            'should',
            'with',
            'कैसे',
            'क्या',
            'करें',
          ].includes(x),
      ) || [],
  )
export function library(path) {
  const approved = path ? JSON.parse(readFileSync(path, 'utf8')) : []
  if (
    !Array.isArray(approved) ||
    approved.length > 1500 ||
    approved.some(
      (c) =>
        !/^SOP-[A-Za-z0-9_-]{1,45}$/.test(c.id) ||
        !langs.includes(c.lang) ||
        !['dhaka', 'la'].includes(c.site) ||
        typeof c.text !== 'string' ||
        !c.text.trim() ||
        c.text.length > 2400 ||
        typeof c.keywords !== 'string',
    )
  )
    throw Error('Check approved SOP file')
  const built = cards.flatMap(([id, keywords, ...translations]) =>
    translations.map((text, i) => ({ id, keywords, text, lang: langs[i] })),
  )
  return [...approved, ...built].map((c) => ({
    ...c,
    index: terms(c.keywords + ' ' + c.text),
    tags: terms(c.keywords),
  }))
}
export function retrieve(corpus, site, lang, question) {
  const docs = corpus.filter((d) => d.lang === lang && (!d.site || site === d.site))
  const query = [...terms(question)]
  const weights = query.map((q) =>
    Math.log(1 + docs.length / (1 + docs.filter((d) => d.index.has(q)).length)),
  )
  const candidates = docs
    .map((d) => ({
      d,
      score: query.reduce((s, q, i) => s + weights[i] * (d.tags.has(q) ? 3 : d.index.has(q) ? 1 : 0), 0),
    }))
    .filter((d) => d.score > 0)
  const scoped = candidates.some((x) => x.d.site) ? candidates.filter((x) => x.d.site) : candidates
  return scoped
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ d }) => ({ id: d.id, text: d.text }))
}
export async function ask(corpus, site, { lang, question }, env = process.env, request = fetch) {
  if (!langs.includes(lang) || typeof question !== 'string' || !question.trim() || question.length > 600)
    return null
  const sources = retrieve(corpus, site, lang, question)
  if (!sources.length) return { mode: 'empty', answer: '', sources }
  if (env.RQC_ASSISTANT_URL) {
    try {
      const resp = await request(new URL('/v1/answer', env.RQC_ASSISTANT_URL), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.RQC_SERVICE_TOKEN },
        redirect: 'error',
        signal: AbortSignal.timeout(48000),
        body: JSON.stringify({ lang, question, sources }),
      })
      if (!resp.ok) throw Error()
      const { mode, answer } = await resp.json()
      if (
        ['retrieval', 'fallback', 'llm'].includes(mode) &&
        typeof answer === 'string' &&
        answer.length <= 6000
      )
        return { mode, answer, sources }
    } catch {}
  }
  return { mode: env.RQC_ASSISTANT_URL ? 'fallback' : 'retrieval', answer: sources[0].text, sources }
}
