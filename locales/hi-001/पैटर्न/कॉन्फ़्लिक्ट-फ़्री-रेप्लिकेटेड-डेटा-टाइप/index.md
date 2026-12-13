---
title: कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप
slug: कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप
category: distributed-systems
kind: pattern
summary: प्रतिकृत स्टेट को एक ऐसे डेटा टाइप के रूप में model करें जिसके समवर्ती अपडेट हमेशा एक ही परिणाम में विलय होते हैं, ताकि replicas स्वतंत्र रूप से अपडेट हो सकें और फिर भी समन्वय के बिना अभिसरित हों।
aliases:
  - विवाद-मुक्त प्रतिकृत डेटा टाइप
  - सीआरडीटी
  - Conflict-Free Replicated Data Type
  - CRDT
  - Convergent Replicated Data Type
  - Commutative Replicated Data Type
tags:
  - replication
  - eventual-consistency
  - offline-first
  - collaboration
  - data-structures
related:
  - मल्टी-लीडर-रेप्लिकेशन
  - लीडरलेस-रेप्लिकेशन
  - वर्ज़न-वेक्टर
  - गॉसिप-प्रसार
  - लैम्पोर्ट-क्लॉक
  - हाइब्रिड-लॉजिकल-क्लॉक
  - ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
---
# कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप

## सारांश

एक conflict-free replicated data type (CRDT) एक डेटा structure है, जैसे एक counter, set, map, या text sequence, ऐसे डिज़ाइन किया कि replicas समन्वय के बिना स्थानीय रूप से अपडेट लागू कर सकें और फिर भी एक ही अपडेट देखने के बाद एक ही स्थिति तक पहुँचें। विलय टाइप में अंतर्निहित है और गणितीय रूप से अभिसरण की गारंटी है, इसलिए ग़लत करने को कोई विवाद-समाधान चरण नहीं।

## अन्य नाम

सीआरडीटी (CRDT)। Shapiro और सहयोगी दो शैलियों में अंतर करते हैं: अभिसारी प्रतिकृत डेटा टाइप (CvRDTs), जो पूरी स्थितियाँ भेजते और उन्हें विलय करते हैं, और क्रमविनिमेय प्रतिकृत डेटा टाइप (CmRDTs), जो ऐसे ऑपरेशन भेजते हैं जो क्रमविनिमेय हैं। दोनों को CRDTs कहा जाता है।

## उद्देश्य

किसी भी replica को किसी भी समय writes स्वीकार करने दें, offline रहते हुए सहित, और गारंटी दें कि सभी replicas locks, सहमति, या application-विशिष्ट विवाद handlers के बिना एक ही सही मान पर अभिसरित हों।

## समस्या

एक retail श्रृंखला हर दुकान में point-of-sale terminals चलाती है। मुख्यालय तक नेटवर्क सप्ताह में कई बार गिरता है, और बिज़नेस नियम स्पष्ट है: tills को बेचते रहना होगा। हर terminal को दो चीज़ों की एक स्थानीय, लिखने योग्य कॉपी चाहिए: प्रति product बिकी इकाइयों की गिनती (पुनःपूर्ति के लिए) और सक्रिय promotional codes का समूह, जिन्हें प्रबंधक किसी भी दुकान पर जोड़ते और हटाते हैं।

[मल्टी-लीडर रेप्लिकेशन](../मल्टी-लीडर-रेप्लिकेशन/) और अंतिम लेखक जीतता है के साथ, दोनों ग़लत होते हैं। Disconnected रहते Store A एक product की 3 इकाइयाँ बेचता है और Store B 5; दोनों अपने नए कुल लिखते हैं, बाद का timestamp जीतता है, और मुख्यालय सोचता है कि 8 के बजाय 5 इकाइयाँ बिकीं। Store A में एक प्रबंधक code SPRING10 हटाता है जबकि Store B में एक प्रबंधक, अनजान, SUMMER15 जोड़ता है; पूरे-समूह पर अंतिम लेखक जीतता है एक दुकान का समूह रखता है और दूसरे का बदलाव मिटा देता है।

आप हर record प्रकार के लिए एक कस्टम विलय फ़ंक्शन लिख सकते हैं, लेकिन कस्टम विलय सूक्ष्म रूप से ग़लत करने में कुख्यात रूप से आसान हैं: उन्हें एक ही उत्तर देना होगा चाहे अपडेट किसी भी क्रम में पहुँचें, और चाहे एक अपडेट दो बार पहुँचे।

## संदर्भ और प्रभावी कारक

- **writes को स्थानीय रूप से सफल होना होगा।** offline clients, edge उपकरण, और बहु-क्षेत्र तैनातियाँ समन्वय की प्रतीक्षा नहीं कर सकतीं।
- **अपडेट किसी भी क्रम में आते हैं, संभवतः दोहराए।** gossip, पुनःप्रयास, और फिर जुड़ते उपकरण सभी संदेशों को पुनर्क्रमित और दोहराते हैं।
- **विलय को अभिसरित होना होगा।** एक ही अपडेट देख चुकी हर replica को एक ही स्थिति तक पहुँचना होगा, वरना सिस्टम हमेशा के लिए अलग भटकता है।
- **इरादा बचना होगा।** अभिसरित होना पर्याप्त नहीं; “8 इकाइयाँ बिकीं” सही है और “5 इकाइयाँ बिकीं” अभिसारी लेकिन ग़लत है।
- **metadata स्थान ख़र्च करता है।** एक सही विलय तक पहुँचने के लिए किसने क्या किया ट्रैक करना प्रति-replica या प्रति-तत्व अतिरिक्त भार जोड़ता है।
- **हर अपरिवर्तनीय नियम विलय नहीं हो सकता।** “स्टॉक कभी शून्य से नीचे नहीं” को समन्वय चाहिए; कोई डेटा टाइप इसे स्थानीय रूप से लागू नहीं कर सकता।

## समाधान

एक ऐसा डेटा टाइप चुनें, या डिज़ाइन करें, जिसके विलय में तीन गुण हों। state-आधारित CRDTs के लिए, विलय फ़ंक्शन होना चाहिए:

- **[Commutative](https://en.wikipedia.org/wiki/Commutative_property)**: merge(a, b) बराबर merge(b, a), इसलिए आगमन क्रम मायने नहीं रखता।
- **साहचर्य**: merge(merge(a, b), c) बराबर merge(a, merge(b, c)), इसलिए समूहन मायने नहीं रखता।
- **[Idempotent](https://en.wikipedia.org/wiki/Idempotence)**: merge(a, a) बराबर a, इसलिए दोहराव मायने नहीं रखते।

औपचारिक रूप से, स्थितियाँ एक join [semilattice](https://en.wikipedia.org/wiki/Semilattice) बनाती हैं और विलय न्यूनतम ऊपरी सीमा की गणना करता है। हर स्थानीय अपडेट को स्थिति को उस lattice में “ऊपर” ले जाना होगा। उन शर्तों के तहत, अपडेट के एक ही समूह को प्राप्त कर चुकी कोई भी दो replicas, किसी भी क्रम में और कितनी भी बार, एक ही स्थिति रखती हैं। Shapiro और सहयोगी इसे मज़बूत अंतिम सुसंगतता कहते हैं।

सिद्ध टाइपों की सूची पैटर्न का व्यावहारिक मूल्य है:

- **G-Counter** (केवल-बढ़ने वाला counter): प्रति replica एक slot; हर replica केवल अपना slot बढ़ाती है; विलय प्रति-slot अधिकतम लेता है; मान योग है।
- **PN-Counter**: दो G-Counters, एक वृद्धियों के लिए और एक कमियों के लिए; मान उनका अंतर है।
- **LWW-Register**: एक timestamp वाला एक अकेला मान; विलय ऊँचा timestamp रखता है। इसे केवल वहाँ उपयोग करें जहाँ एक समवर्ती write खोना स्वीकार्य है।
- **MV-Register** (बहु-मान register): सभी समवर्ती मान रखता है, siblings की तरह, application के चुनने के लिए।
- **OR-Set** (observed-remove set): हर जोड़ को एक अद्वितीय tag मिलता है; एक हटाना केवल उन tags को हटाता है जिन्हें उसने देखा है। इसलिए एक समवर्ती जोड़ एक हटाने से बचता है (“जोड़ जीतता है”)।
- **Sequence CRDTs** (RGA, Logoot, और Yjs और Automerge के अंदर की structures): सहयोगी text संपादन के लिए क्रमित सूचियाँ।
- ऊपर में से किसी के **Maps**, key दर key विलय किए।

प्रतिभागी हैं:

- **Replicas**: हर एक CRDT स्थिति की एक पूरी कॉपी रखती है और उसे स्थानीय रूप से अपडेट करती है।
- **CRDT टाइप**: स्थिति, स्थानीय अपडेट ऑपरेशन, query फ़ंक्शन, और विलय परिभाषित करता है।
- **प्रसार**: कोई भी channel जो अंततः हर स्थिति या ऑपरेशन को हर replica तक पहुँचाता है, जैसे [गॉसिप प्रसार](../गॉसिप-प्रसार/), एक message broker, या reconnect पर sync।

## संरचना

```mermaid
flowchart LR
    subgraph StoreA[Store A terminal]
      A1["sold: {A:3, B:0}"]
    end
    subgraph StoreB[Store B terminal]
      B1["sold: {A:0, B:5}"]
    end
    subgraph HQ[Headquarters]
      H["merge = per-slot max: {A:3, B:5}, value 8"]
    end
    A1 -->|sync when online| H
    B1 -->|sync when online| H
    H -->|merged state| A1
    H -->|merged state| B1
```

हर terminal offline रहते एक G-Counter में केवल अपना slot बढ़ाता है। जब भी स्थितियाँ मिलती हैं, किसी भी दिशा में, किसी भी क्रम में, और कितनी भी बार, वे प्रति-slot अधिकतम लेकर विलय होती हैं। हर replica एक ही स्थिति और 8 के सही कुल के साथ समाप्त होती है।

## उदाहरण

निम्न TypeScript बिकी इकाइयों के लिए एक PN-Counter (refunds को कमियों के रूप में अनुमति देते हुए) और promotion codes के लिए एक OR-Set लागू करता है। स्थितियाँ सादा JSON हैं ताकि उन्हें जैसा है वैसा संग्रहीत और wire पर भेजा जा सके।

```typescript
type ReplicaId = string;

// ---- PN-Counter ----
export interface PNCounterState {
  inc: Record<ReplicaId, number>;
  dec: Record<ReplicaId, number>;
}

export const PNCounter = {
  empty(): PNCounterState {
    return { inc: {}, dec: {} };
  },
  increment(s: PNCounterState, replica: ReplicaId, by = 1): PNCounterState {
    if (by < 0) throw new RangeError("use decrement for negative amounts");
    return { ...s, inc: { ...s.inc, [replica]: (s.inc[replica] ?? 0) + by } };
  },
  decrement(s: PNCounterState, replica: ReplicaId, by = 1): PNCounterState {
    if (by < 0) throw new RangeError("use increment for negative amounts");
    return { ...s, dec: { ...s.dec, [replica]: (s.dec[replica] ?? 0) + by } };
  },
  value(s: PNCounterState): number {
    const sum = (m: Record<ReplicaId, number>) => Object.values(m).reduce((a, b) => a + b, 0);
    return sum(s.inc) - sum(s.dec);
  },
  merge(a: PNCounterState, b: PNCounterState): PNCounterState {
    return { inc: maxMerge(a.inc, b.inc), dec: maxMerge(a.dec, b.dec) };
  },
};

function maxMerge(a: Record<ReplicaId, number>, b: Record<ReplicaId, number>): Record<ReplicaId, number> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

// ---- OR-Set (add-wins) ----
export interface ORSetState {
  adds: Record<string, string[]>; // element -> unique tags of adds
  removed: string[];               // tags whose adds were observed and removed
}

export const ORSet = {
  empty(): ORSetState {
    return { adds: {}, removed: [] };
  },
  add(s: ORSetState, element: string, replica: ReplicaId): ORSetState {
    const tag = `${replica}:${crypto.randomUUID()}`;
    return { ...s, adds: { ...s.adds, [element]: [...(s.adds[element] ?? []), tag] } };
  },
  remove(s: ORSetState, element: string): ORSetState {
    // Remove only the tags this replica has seen; concurrent adds elsewhere survive.
    return { ...s, removed: [...new Set([...s.removed, ...(s.adds[element] ?? [])])] };
  },
  has(s: ORSetState, element: string): boolean {
    const removed = new Set(s.removed);
    return (s.adds[element] ?? []).some((tag) => !removed.has(tag));
  },
  values(s: ORSetState): string[] {
    return Object.keys(s.adds).filter((e) => ORSet.has(s, e)).sort();
  },
  merge(a: ORSetState, b: ORSetState): ORSetState {
    const adds: Record<string, string[]> = { ...a.adds };
    for (const [element, tags] of Object.entries(b.adds)) {
      adds[element] = [...new Set([...(adds[element] ?? []), ...tags])];
    }
    return { adds, removed: [...new Set([...a.removed, ...b.removed])] };
  },
};
```

यहाँ दो दुकान terminals offline रहते भिन्न होते हैं और फिर sync करते हैं। विलय का क्रम मायने नहीं रखता, और दो बार विलय करना कुछ नहीं बदलता।

```typescript
interface TerminalState {
  unitsSold: Record<string, PNCounterState>; // sku -> counter
  promoCodes: ORSetState;
}

function mergeTerminal(a: TerminalState, b: TerminalState): TerminalState {
  const unitsSold: Record<string, PNCounterState> = { ...a.unitsSold };
  for (const [sku, counter] of Object.entries(b.unitsSold)) {
    unitsSold[sku] = PNCounter.merge(unitsSold[sku] ?? PNCounter.empty(), counter);
  }
  return { unitsSold, promoCodes: ORSet.merge(a.promoCodes, b.promoCodes) };
}

const shared: TerminalState = {
  unitsSold: { "SKU-1001": PNCounter.empty() },
  promoCodes: ORSet.add(ORSet.empty(), "SPRING10", "hq"),
};

// Offline in Store A: sell 3, a manager retires SPRING10.
const storeA = structuredClone(shared);
storeA.unitsSold["SKU-1001"] = PNCounter.increment(storeA.unitsSold["SKU-1001"], "store-a", 3);
storeA.promoCodes = ORSet.remove(storeA.promoCodes, "SPRING10");

// Offline in Store B: sell 5, refund 1, a manager adds SUMMER15.
const storeB = structuredClone(shared);
storeB.unitsSold["SKU-1001"] = PNCounter.increment(storeB.unitsSold["SKU-1001"], "store-b", 5);
storeB.unitsSold["SKU-1001"] = PNCounter.decrement(storeB.unitsSold["SKU-1001"], "store-b", 1);
storeB.promoCodes = ORSet.add(storeB.promoCodes, "SUMMER15", "store-b");

// Back online: sync both ways.
const atA = mergeTerminal(storeA, storeB);
const atB = mergeTerminal(storeB, mergeTerminal(storeB, storeA)); // duplicate delivery is harmless

console.log(PNCounter.value(atA.unitsSold["SKU-1001"]), ORSet.values(atA.promoCodes)); // 7 [ 'SUMMER15' ]
console.log(PNCounter.value(atB.unitsSold["SKU-1001"]), ORSet.values(atB.promoCodes)); // 7 [ 'SUMMER15' ]
```

दोनों terminals 7 शुद्ध इकाइयाँ और codes का एक ही समूह रिपोर्ट करते हैं। अगर Store B ने समवर्ती रूप से SPRING10 फिर से जोड़ा होता, तो वह वापस आता, क्योंकि उसका नया tag Store A के हटाने द्वारा कभी नहीं देखा गया। वह “जोड़ जीतता है” व्यवहार OR-Set का एक अर्थ चुनाव है, और आपको ऐसे टाइप चुनने चाहिए जिनके अर्थ आपके उपयोगकर्ताओं की अपेक्षा से मेल खाएँ।

## कब उपयोग करें

- clients को offline रहते लिखना और बाद में sync करना होगा, जैसे mobile apps, point-of-sale सिस्टम, और field उपकरणों में।
- बहु-क्षेत्र या [मल्टी-लीडर रेप्लिकेशन](../मल्टी-लीडर-रेप्लिकेशन/) जहाँ आप चाहते हैं कि विवाद निर्माण से सही हल हों।
- दस्तावेज़ों, whiteboards, या to-do सूचियों का सहयोगी संपादन, जहाँ हर उपयोगकर्ता एक replica है।
- counters, sets, flags, और maps जिन्हें कई replicas समवर्ती रूप से अपडेट करती हैं: likes, उपस्थिति, view गिनतियाँ, feature toggles।
- [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/) भंडार जहाँ siblings को अन्यथा हाथ से लिखे विलय चाहिए होते।

## कब उपयोग न करें

- आपको replicas के पार अपरिवर्तनीय नियम चाहिए: अद्वितीयता, गैर-ऋणात्मक शेष, “अधिकतम 100 टिकट बेचो”। एक CRDT बिक्री गिन सकता है, लेकिन 101वीं को रोक नहीं सकता। समन्वय उपयोग करें, जैसे एक अकेला leader, सहमति, या escrow-शैली आरक्षण।
- डेटा एक स्थान पर एक लेखक द्वारा अपडेट होता है। सादा [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/) सरल है।
- आपके इच्छित विलय अर्थ किसी सिद्ध टाइप से मेल नहीं खाते, और एक नया CRDT आविष्कार करना समन्वय से अधिक जोखिम भरा है।
- metadata अतिरिक्त भार अस्वीकार्य है, उदाहरण के लिए एक छोटे उपकरण पर लाखों तत्वों और tombstones वाला एक set।
- उपयोगकर्ता स्वचालित विलयों से भ्रमित होंगे और विवादों के बारे में बताए जाने की अपेक्षा करते हैं; इसके बजाय siblings रखने या [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/) उपयोग करने पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अभिसरण की गारंटी है, आशा नहीं | केवल कुछ डेटा आकारों के अच्छी तरह समझे CRDTs हैं |
| बिना समन्वय के स्थानीय writes, offline और बहु-क्षेत्र के लिए आदर्श | वैश्विक अपरिवर्तनीय नियम लागू नहीं कर सकता |
| पुनर्क्रमित और दोहराई डिलीवरी सहता है | metadata और tombstones replicas और इतिहास के साथ बढ़ते हैं |
| हाथ से लिखा, त्रुटि-प्रवण विलय कोड हटाता है | विलय अर्थ (जोड़ जीतता है, अंतिम लेखक जीतता है) उपयोगकर्ताओं को चौंका सकते हैं |
| जोड़ने योग्य: counters के maps, registers के sets, इत्यादि | tombstones के garbage collection को आख़िरकार कुछ समन्वय चाहिए |

केंद्रीय तनाव स्वतंत्रता और अभिव्यक्ति के बीच है। CRDTs आपको कहीं भी writes और मुफ़्त अभिसरण देते हैं, लेकिन केवल उन ऑपरेशनों के लिए जिन्हें क्रमविनिमेय बनाया जा सकता है। जिस क्षण एक नियम इस पर निर्भर हो कि दूसरी replicas अभी क्या कर रही हैं, जैसे एक सीमा, एक अद्वितीयता जाँच, या एक शेष, टाइप मदद नहीं कर सकता, और आप समन्वय पर लौट आते हैं। अधिकांश सिस्टम के उस बड़े हिस्से के लिए CRDTs उपयोग करें जो विलय हो सकता है, और केवल उस छोटे हिस्से का समन्वय करें जो नहीं हो सकता।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक library उपयोग करें।** Automerge, Yjs, Riak डेटा टाइप, और Akka Distributed Data के production-परीक्षित कार्यान्वयन हैं। sequence CRDTs विशेष रूप से सही और कुशलता से लिखना कठिन है।
- **टेस्ट में विलय नियम सिद्ध करें।** यादृच्छिक स्थितियों पर क्रमविनिमेयता, साहचर्य, और idempotence जाँचने वाले property-आधारित टेस्ट कस्टम टाइपों में अधिकांश बग पकड़ते हैं।
- **बड़ी स्थितियों के लिए delta-state CRDTs उपयोग करें।** हर बार पूरी स्थितियाँ भेजना व्यर्थ है; delta CRDTs state-आधारित विलय रखते हुए केवल हाल के बदलाव भेजते हैं।
- **tombstones की योजना बनाएँ।** OR-Set हटाने और हटाए text अक्षर metadata छोड़ते हैं। उसे केवल तब compact करें जब हर replica ने हटाना देखा हो, जिसके लिए एक कार्य-कारण-स्थिरता जाँच चाहिए, आमतौर पर एक [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/) उपयोग करते हुए।
- **replica IDs अद्वितीय और स्थिर होनी चाहिए।** एक उपकरण reset के बाद एक ID फिर से उपयोग करना एक G-Counter से कम गिनवा सकता है।
- **LWW टाइपों में timestamps को सावधानी चाहिए।** wall-clock समय के बजाय एक [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/) या [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/) को प्राथमिकता दें।

## ज्ञात उपयोग

- रियाक ने counters, sets, maps, और flags को अंतर्निहित CRDT डेटा टाइप के रूप में दिया।
- रेडिस Enterprise Active-Active डेटाबेस क्षेत्रों के पार प्रतिकृति बनाने के लिए CRDTs उपयोग करते हैं।
- ऑटोमर्ज और Yjs सहयोगी और local-first applications के लिए CRDTs देते हैं।
- अक्का Distributed Data एक cluster के पार CRDTs की प्रतिकृति बनाता है।
- एलिक्सिर Phoenix framework में फ़ीनिक्स Presence एक CRDT से online उपयोगकर्ताओं को ट्रैक करता है।

## संबंधित पैटर्न

- [मल्टी-लीडर रेप्लिकेशन](../मल्टी-लीडर-रेप्लिकेशन/): वह topology जहाँ CRDTs अधिकांश विवाद-समाधान कोड हटाते हैं।
- [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/): CRDTs उन siblings को विलय करते हैं जिन्हें quorum भंडार रखते हैं।
- [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/): निकट संबंधित कार्य-कारण metadata; G-Counters और version vectors एक ही आकार साझा करते हैं।
- [गॉसिप प्रसार](../गॉसिप-प्रसार/): replicas के बीच CRDT स्थितियाँ फैलाने का एक स्वाभाविक तरीक़ा।
- [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/) और [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/): LWW registers और sequence identifiers के लिए timestamps।
- [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/): विकल्प जब आप विवादों को विलय करने के बजाय पहचानना और अस्वीकार करना पसंद करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Marc Shapiro, Nuno Preguiça, Carlos Baquero, और Marek Zawirski, “Conflict-Free Replicated Data Types”, Stabilization, Safety, and Security of Distributed Systems (SSS 2011), Lecture Notes in Computer Science 6976, Springer, 2011। <https://doi.org/10.1007/978-3-642-24550-3_29>
- Marc Shapiro, Nuno Preguiça, Carlos Baquero, और Marek Zawirski, “A Comprehensive Study of Convergent and Commutative Replicated Data Types”, INRIA Research Report RR-7506, 2011। <https://inria.hal.science/inria-00555588>
- Martin Kleppmann और Alastair R. Beresford, “A Conflict-Free Replicated JSON Datatype”, IEEE Transactions on Parallel and Distributed Systems, 2017। <https://arxiv.org/abs/1608.03960>
- Martin Kleppmann, Adam Wiggins, Peter van Hardenberg, और Mark McGranaghan, “Local-First Software: You Own Your Data, in Spite of the Cloud”, Onward! 2019। <https://www.inkandswitch.com/local-first/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 5, “Replication”, खंड “Handling Write Conflicts”। <https://dataintensive.net/>
- CRDT.tech, CRDT पेपरों और कार्यान्वयनों का एक सामुदायिक index। <https://crdt.tech/>
- Automerge दस्तावेज़ीकरण। <https://automerge.org/>
- Yjs दस्तावेज़ीकरण। <https://yjs.dev/>
- Wikipedia, “Conflict-free replicated data type”। <https://en.wikipedia.org/wiki/Conflict-free_replicated_data_type>
