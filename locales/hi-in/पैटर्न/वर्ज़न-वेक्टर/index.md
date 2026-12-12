---
title: वर्ज़न वेक्टर
slug: वर्ज़न-वेक्टर
category: distributed-systems
kind: pattern
summary: हर संग्रहीत मान से replica ID से अपडेट counter तक एक map जोड़ें, ताकि दो maps की तुलना बताए कि एक वर्ज़न दूसरे को अधिक्रमित करता है या वे समवर्ती रूप से लिखे गए और टकराते हैं।
aliases:
  - वर्ज़न वेक्टर
  - संस्करण सदिश
  - Version Vector
  - Version vectors
  - Vector clock
tags:
  - logical-time
  - causality
  - conflict-detection
  - replication
  - distributed-systems
related:
  - लैम्पोर्ट-क्लॉक
  - हाइब्रिड-लॉजिकल-क्लॉक
  - लीडरलेस-रेप्लिकेशन
  - मल्टी-लीडर-रेप्लिकेशन
  - कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप
  - वर्ज़न्ड-वैल्यू
  - गॉसिप-प्रसार
  - कोरम
---
# वर्ज़न वेक्टर

## सारांश

एक version vector एक छोटा map है, प्रति replica एक counter, जो एक डेटा आइटम के हर वर्ज़न से जुड़ा है। एक write स्वीकार करने वाली replica अपनी प्रविष्टि बढ़ाती है। दो vectors की प्रविष्टि-दर-प्रविष्टि तुलना आपको तीन में से एक बात बताती है: एक वर्ज़न दूसरे से उतरता है और उसे बदल सकता है, वे समान हैं, या कोई भी दूसरे से नहीं उतरता, जिसका मतलब है वे समवर्ती रूप से लिखे गए और आपके पास हल करने को एक विवाद है। वह तीसरा उत्तर वह है जो एक अकेला timestamp कभी नहीं दे सकता।

## अन्य नाम

संस्करण सदिश (version vectors)। लोग अक्सर “vector clock” कहते हैं, और डेटा structure वही है, लेकिन उद्देश्य भिन्न है: एक [vector clock](https://en.wikipedia.org/wiki/Vector_clock) प्रक्रियाओं में इवेंट और संदेशों के बीच कार्य-कारण ट्रैक करता है, जबकि एक version vector प्रतिकृत डेटा आइटमों का अपडेट इतिहास ट्रैक करता है। Parker और सहयोगियों ने 1983 में प्रतिकृत फ़ाइलों की विरोधी कॉपियों का पता लगाने के लिए version vectors प्रस्तुत किए।

## उद्देश्य

स्वतंत्र रूप से writes स्वीकार करने वाली replicas को, समन्वय के बिना, यह तय करने दें कि एक ही आइटम के दो वर्ज़न क्रमित हैं या विवाद में, ताकि वे अप्रचलित वर्ज़न सुरक्षित रूप से फेंक सकें और वास्तविक विवादों को खोने के बजाय सतह पर ला सकें।

## समस्या

एक field-सर्विस कंपनी तकनीशियनों को tablets देती है जो तहख़ानों और ग्रामीण स्थलों पर offline काम करते हैं। हर tablet उसे सौंपे work orders की एक स्थानीय कॉपी रखता है और signal मिलने पर मुख्यालय से sync करता है। Work order WO-5512 दो तकनीशियनों को सौंपा गया है।

दोनों tablets ऑर्डर तब डाउनलोड करते हैं जब वह “निर्धारित” कहता है। तहख़ाने में, तकनीशियन A उसे “प्रगति में” चिह्नित करता है और “फ़िल्टर बदला” नोट करता है। शहर के दूसरी ओर, तकनीशियन B, जिसके पास भी signal नहीं, उसे “रोका गया” चिह्नित करता है और “पुर्ज़ा लापता” नोट करता है। बाद में दोनों tablets sync करते हैं।

अगर मुख्यालय बाद के timestamp वाला write रखता है, तो एक तकनीशियन के नोट्स बिना निशान के ग़ायब हो जाते हैं। एक [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/) या [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/) बेहतर नहीं करता: दोनों एक total order देते हैं, इसलिए एक write फिर भी “जीतता” है और दूसरा चुपचाप फेंका जाता है। और फिर भी कभी बाद का वास्तव में नया होता है: अगर तकनीशियन A ऑर्डर दो बार संपादित करता है, तो दूसरे संपादन को बस पहले को बदलना चाहिए।

आपको एक वर्ज़न मुहर चाहिए जो “यह संपादन उसकी जानकारी के साथ किया गया” को “इन दो संपादनों ने कभी एक-दूसरे को नहीं देखा” से अलग बता सके।

## संदर्भ और प्रभावी कारक

- **replicas स्वतंत्र रूप से writes स्वीकार करती हैं।** offline उपकरण, [मल्टी-लीडर रेप्लिकेशन](../मल्टी-लीडर-रेप्लिकेशन/), और [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/) सभी दो वर्ज़न को उनके बीच बिना किसी संवाद के बनने देते हैं।
- **अधिकांश writes विवाद नहीं।** क्रमिक संपादनों को किसी को परेशान किए बिना स्वचालित रूप से एक-दूसरे को बदलना चाहिए।
- **वास्तविक विवाद खोने नहीं चाहिए।** दो लोगों के स्वतंत्र संपादन जानकारी हैं, और बिज़नेस को दोनों चाहिए।
- **कोई वैश्विक घड़ी या समन्वयक नहीं।** तुलना अकेले दो वर्ज़न से काम करनी चाहिए।
- **metadata की लागत है।** आप हर मान से जो भी जोड़ते हैं वह हर sync पर संग्रहीत, प्रेषित, और तुलना किया जाता है।
- **replicas का समूह बदलता है।** उपकरण जोड़े और सेवानिवृत्त किए जाते हैं; सर्वर बदले जाते हैं।

## समाधान

हर replica को एक अद्वितीय ID दें। हर संग्रहीत वर्ज़न से replica ID से counter तक एक map जोड़ें। लापता प्रविष्टियाँ शून्य गिनी जाती हैं।

- **स्थानीय write**: आइटम के लिए यह replica वर्तमान में जो कुछ रखती है उस सबका vector लें (विलय किया, नीचे देखें), इस replica की प्रविष्टि बढ़ाएँ, और नए वर्ज़न पर परिणाम की मुहर लगाएँ। नया वर्ज़न लेखक द्वारा देखी हर चीज़ को अधिक्रमित करता है।
- **तुलना** दो vectors `a` और `b` की:
  - `a` `b` से **पहले** है अगर `a` की हर प्रविष्टि `b` की मेल खाती प्रविष्टि से कम या बराबर है, और कम से कम एक सख़्ती से कम। तब `b` `a` को अधिक्रमित करता है।
  - वे **बराबर** हैं अगर हर प्रविष्टि मेल खाती है।
  - वे **समवर्ती** हैं अगर `a` की कोई प्रविष्टि `b` की से बड़ी है और `b` की कोई प्रविष्टि `a` की से बड़ी।
- **विलय** दो vectors का हर प्रविष्टि का अधिकतम लेकर करें। विलय किया vector एक ऐसे वर्ज़न का वर्णन करता है जिसने दोनों इतिहास देखे हैं।
- **Sync**: जब replicas वर्ज़न का आदान-प्रदान करती हैं, तो हर एक हर वह वर्ज़न रखती है जो किसी दूसरे से अधिक्रमित नहीं। समवर्ती वर्ज़न “siblings” के रूप में साथ-साथ रखे जाते हैं।
- **हल करें**: एक application, एक उपयोगकर्ता, या एक विलय फ़ंक्शन siblings को एक मान में जोड़ता है और उसे विलय किए vector के साथ लिखता है, जो उन सभी को अधिक्रमित करता है।

ये तुलनाएँ एक [partial order](https://en.wikipedia.org/wiki/Partially_ordered_set) परिभाषित करती हैं, total नहीं, और यही मुद्दा है: “समवर्ती” एक वास्तविक उत्तर है।

प्रतिभागी हैं:

- **Replica**: कोई भी node या उपकरण जो writes स्वीकार करता है और जिसके पास एक ID है।
- **Version vector**: replica ID से counter का प्रति-वर्ज़न map।
- **Sibling समूह**: परस्पर समवर्ती वर्ज़न का संग्रह जो एक replica एक आइटम के लिए रखती है।
- **समाधानकर्ता**: वह कोड या व्यक्ति जो siblings को एक अकेले नए वर्ज़न में बदलता है।

## संरचना

```mermaid
flowchart LR
    HQ1["HQ writes 'scheduled'<br/>{hq:1}"] --> A1["Tablet A: 'in progress'<br/>{hq:1, tabA:1}"]
    HQ1 --> B1["Tablet B: 'on hold'<br/>{hq:1, tabB:1}"]
    A1 --> S["HQ after sync: two siblings<br/>concurrent"]
    B1 --> S
    S --> R["Resolved at HQ<br/>{hq:2, tabA:1, tabB:1}"]
```

मुख्यालय ऑर्डर को `{hq:1}` के साथ लिखता है। हर tablet अपनी कॉपी offline संपादित करता है, `{hq:1, tabA:1}` और `{hq:1, tabB:1}` बनाते हुए। कोई भी vector हर प्रविष्टि में दूसरे जितना बड़ा नहीं, इसलिए जब दोनों मुख्यालय पहुँचते हैं तो उन्हें siblings के रूप में रखा जाता है। एक dispatcher दोनों नोट्स की समीक्षा करता है और एक विलय किया ऑर्डर लिखता है। इसका vector `{hq:2, tabA:1, tabB:1}` दोनों siblings पर हावी है, इसलिए जब यह tablets पर वापस sync होता है तो वे स्वचालित रूप से अपनी कॉपियाँ इससे बदल देते हैं।

## उदाहरण

vector ऑपरेशन सादे objects पर शुद्ध फ़ंक्शन हैं।

```typescript
export type VersionVector = Readonly<Record<string, number>>;
export type Causality = "before" | "after" | "equal" | "concurrent";

export function compareVersions(a: VersionVector, b: VersionVector): Causality {
  let aAhead = false;
  let bAhead = false;
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[id] ?? 0;
    const y = b[id] ?? 0;
    if (x > y) aAhead = true;
    else if (y > x) bAhead = true;
  }
  if (aAhead && bAhead) return "concurrent";
  if (aAhead) return "after";
  if (bAhead) return "before";
  return "equal";
}

export function mergeVersions(a: VersionVector, b: VersionVector): VersionVector {
  const merged: Record<string, number> = { ...a };
  for (const [id, counter] of Object.entries(b)) merged[id] = Math.max(merged[id] ?? 0, counter);
  return merged;
}

export function increment(v: VersionVector, replicaId: string): VersionVector {
  return { ...v, [replicaId]: (v[replicaId] ?? 0) + 1 };
}
```

हर replica, सर्वर या tablet, प्रति आइटम siblings का एक समूह संग्रहीत करती है। एक स्थानीय write replica द्वारा वर्तमान में रखी हर चीज़ को अधिक्रमित करता है, क्योंकि लिखने वाले व्यक्ति ने उसे देखा है। sync करना केवल वे वर्ज़न रखता है जिन्हें कुछ और अधिक्रमित नहीं करता।

```typescript
export interface Sibling<T> {
  value: T;
  version: VersionVector;
}

function reconcile<T>(candidates: Sibling<T>[]): Sibling<T>[] {
  const kept: Sibling<T>[] = [];
  for (const c of candidates) {
    const superseded = candidates.some((o) => compareVersions(c.version, o.version) === "before");
    const duplicate = kept.some((k) => compareVersions(c.version, k.version) === "equal");
    if (!superseded && !duplicate) kept.push(c);
  }
  return kept;
}

export class OfflineReplica<T> {
  private readonly items = new Map<string, Sibling<T>[]>();

  constructor(readonly replicaId: string) {}

  read(key: string): readonly Sibling<T>[] {
    return this.items.get(key) ?? [];
  }

  write(key: string, value: T): Sibling<T> {
    const seen = this.read(key).reduce<VersionVector>((acc, s) => mergeVersions(acc, s.version), {});
    const sibling = { value, version: increment(seen, this.replicaId) };
    this.items.set(key, [sibling]);
    return sibling;
  }

  syncFrom(other: OfflineReplica<T>): void {
    for (const [key, theirs] of other.items) {
      this.items.set(key, reconcile([...this.read(key), ...theirs]));
    }
  }
}
```

अब समस्या का परिदृश्य:

```typescript
interface WorkOrder {
  status: "scheduled" | "in-progress" | "on-hold" | "done";
  notes: string[];
}

const hq = new OfflineReplica<WorkOrder>("hq");
const tabletA = new OfflineReplica<WorkOrder>("tab-17");
const tabletB = new OfflineReplica<WorkOrder>("tab-22");

hq.write("WO-5512", { status: "scheduled", notes: [] });
tabletA.syncFrom(hq);
tabletB.syncFrom(hq);

// Both technicians work offline.
tabletA.write("WO-5512", { status: "in-progress", notes: ["Replaced filter"] });
tabletB.write("WO-5512", { status: "on-hold", notes: ["Part missing"] });

hq.syncFrom(tabletA);
hq.syncFrom(tabletB);
const siblings = hq.read("WO-5512");
console.log(siblings.length); // 2: the edits were concurrent, both are kept

// A dispatcher (or a merge function) resolves the conflict.
const resolved = hq.write("WO-5512", {
  status: "on-hold",
  notes: siblings.flatMap((s) => s.value.notes),
});
console.log(resolved.version); // { hq: 2, "tab-17": 1, "tab-22": 1 }

tabletA.syncFrom(hq);
console.log(tabletA.read("WO-5512").length); // 1: the resolution supersedes the tablet's edit
```

अगर तकनीशियन A ने sync करने से पहले दो बार संपादित किया होता, तो दूसरे संपादन के vector `{hq:1, "tab-17":2}` ने बस पहले को बदल दिया होता। केवल वे संपादन siblings बनाते हैं जिन्होंने कभी एक-दूसरे को नहीं देखा।

## कब उपयोग करें

- कई replicas समन्वय के बिना writes स्वीकार करती हैं: offline-first apps, बहु-क्षेत्र multi-leader डेटाबेस, Dynamo-शैली leaderless भंडार।
- एक समवर्ती write खोना अस्वीकार्य है, और आप उसे गिराने के बजाय एक विवाद दिखाना या विलय करना पसंद करेंगे।
- आपको तय करने के लिए “नया” को “समवर्ती” से अलग बताना है कि anti-entropy या sync क्या फेंक सकता है।
- एक दिए आइटम को लिखने वाली replicas की संख्या मामूली है (सर्वर, क्षेत्र, या एक उपयोगकर्ता के कुछ उपकरण), इसलिए vectors छोटे रहते हैं।
- आप फ़ाइलों, दस्तावेज़ों, या रिकॉर्ड के लिए सिंक्रनाइज़ेशन बना रहे हैं, वह परिवेश जिसके लिए Parker और सहयोगियों ने version vectors डिज़ाइन किए।

## कब उपयोग न करें

- सभी writes एक अकेले leader से गुज़रते हैं; leader का log क्रम पहले से सब कुछ तय करता है। [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/) देखें।
- डेटा के लिए अंतिम-लेखक-जीतता है स्वीकार्य है (cache प्रविष्टियाँ, उपस्थिति स्थिति, sensor readings)। एक [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/) या [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/) कहीं सस्ता है।
- डेटा टाइप स्वयं को स्वचालित रूप से विलय कर सकता है। एक [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/) siblings और मैनुअल समाधान की ज़रूरत हटाता है, हालाँकि कई CRDTs आंतरिक रूप से version vectors उपयोग करते हैं।
- हज़ारों अल्पकालिक clients को हर एक प्रविष्टि मिलेगी। vectors असीमित बढ़ते हैं; इसके बजाय सर्वर-पक्ष IDs या dotted version vectors उपयोग करें।
- कोई भी कभी siblings हल नहीं करेगा। विवादों का पता लगाना केवल तभी उपयोगी है जब कुछ उन पर कार्य करे।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| घड़ियों या समन्वय के बिना समवर्ती writes का ठीक पता लगाता है | metadata एक आइटम लिखने वाली replicas की संख्या के साथ बढ़ता है |
| क्रमिक अपडेट स्वचालित रूप से एक-दूसरे को अधिक्रमित करते हैं | applications को siblings संभालने और समाधान लॉजिक देना होगा |
| sync और anti-entropy को अप्रचलित वर्ज़न सुरक्षित रूप से फेंकने देता है | सेवानिवृत्त replica IDs को सुरक्षित रूप से हटाने में सावधानी चाहिए |
| तुलना और विलय सरल, स्थानीय ऑपरेशन हैं | प्रति-सर्वर vectors एक सर्वर से लिखने वाले समवर्ती clients को अलग नहीं कर सकते |
| विभाजनों, offline अवधियों, और बहु-क्षेत्र links के पार काम करता है | अगर clients पहले पढ़े बिना लिखते हैं तो siblings जमा हो सकते हैं |

केंद्रीय तनाव सटीकता और लागत के बीच है। एक Lamport timestamp एक संख्या है और आपके लिए एक निर्णय लेता है; एक version vector एक map है और आपसे निर्णय करवाता है। यह एक अच्छा व्यापार है जब समवर्ती writes दुर्लभ लेकिन क़ीमती हों, और एक बुरा जब वे बार-बार और फेंकने योग्य हों। प्रविष्टियों को हर client के बजाय स्थिर replicas को सौंपकर vectors छोटे रखें, और समाधान में निवेश करें: आम मामलों के लिए एक विलय फ़ंक्शन और बाक़ी के लिए एक स्पष्ट उपयोगकर्ता interface।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्थिर, अद्वितीय replica IDs उपयोग करें।** एक उपकरण मिटाए जाने के बाद एक ID फिर से उपयोग करना नए writes को पुराने जैसा दिखा सकता है।
- **लिखने से पहले पढ़ें।** एक write को लेखक द्वारा देखी चीज़ का विलय किया vector ढोना होगा, वरना वह हर चीज़ के साथ समवर्ती दिखेगा।
- **सर्वर-मध्यस्थ भंडारों में प्रति-सर्वर vectors से सावधान रहें।** अगर दो clients एक ही सर्वर से लिखते हैं, तो एक सादा version vector उनके writes को अलग नहीं बता सकता। Almeida, Baquero, और सहयोगियों के dotted version vectors इसे ठीक करते हैं और Riak द्वारा अपनाए गए।
- **सावधानी से छाँटें।** vectors छोटे रखने के लिए प्रविष्टियाँ गिराना वंशजों को समवर्ती दिखा सकता है या, बदतर, समवर्ती वर्ज़न को क्रमित दिखा सकता है। केवल उन प्रविष्टियों को छाँटना पसंद करें जो उड़ान में अभी भी हो सकने वाले किसी भी वर्ज़न से पुरानी हैं।
- **संक्षिप्त रूप से encode करें।** एक canonical रूप के लिए प्रविष्टियों को ID से क्रमबद्ध करें, जो समानता जाँच और hashing को भी सीधा बनाता है।
- **partial order को टेस्ट करें।** property-आधारित टेस्ट को जाँचना चाहिए कि विलय क्रमविनिमेय, साहचर्य, और idempotent है, और कि एक लिखा वर्ज़न हमेशा अपने inputs के “बाद” है।

## ज्ञात उपयोग

- पार्कर और सहयोगियों ने, UCLA में Gerald Popek के समूह में (जिसने LOCUS वितरित ऑपरेटिंग सिस्टम भी बनाया), नेटवर्क विभाजनों के बाद प्रतिकृत फ़ाइलों की विरोधी कॉपियों का पता लगाने के लिए version vectors प्रस्तुत किए।
- अमेज़न का Dynamo पेपर objects से जुड़े vector clocks का वर्णन करता है, मिलान के लिए client को लौटाए siblings के साथ (shopping cart उदाहरण)।
- रियाक objects से एक कार्य-कारण संदर्भ जोड़ता है, vector clocks और बाद में dotted version vectors का उपयोग करते हुए, और clients को siblings उजागर करता है।
- जोशी की सूची एक leaderless key-value भंडार के लिए version vectors का वर्णन करती है, client के हल करने के लिए समवर्ती मान रखते हुए।

## संबंधित पैटर्न

- [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/): पूरे सिस्टम के लिए एक counter; सब कुछ क्रमबद्ध करता है लेकिन समवर्तिता का पता नहीं लगा सकता।
- [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/): एक Lamport clock में भौतिक समय जोड़ता है; फिर भी एक total order, इसलिए फिर भी कोई विवाद पहचान नहीं।
- [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/): version vectors का एक आम घर, जहाँ कोई भी replica एक write स्वीकार कर सकती है।
- [मल्टी-लीडर रेप्लिकेशन](../मल्टी-लीडर-रेप्लिकेशन/): अलग क्षेत्रों में leaders स्वतंत्र रूप से writes स्वीकार करते हैं और विवाद पहचान चाहिए।
- [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/): siblings रखने के बजाय समवर्ती अपडेट स्वचालित रूप से विलय करता है।
- [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/): मानों को वर्ज़न के तहत रखता है; एक version vector एक समृद्ध प्रकार का वर्ज़न है।
- [गॉसिप प्रसार](../गॉसिप-प्रसार/): gossip पर anti-entropy यह तय करने के लिए version vectors की तुलना करता है कि क्या भेजना है।
- [कोरम](../कोरम/): leaderless भंडारों में quorum reads समवर्ती siblings लौटा सकते हैं जिन्हें version vectors पहचानते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Douglas Parker, Gerald J. Popek, Gerard Rudisin, Allen Stoughton, Bruce J. Walker, Evelyn Walton, Johanna M. Chow, David Edwards, Stephen Kiser, और Charles Kline, “Detection of Mutual Inconsistency in Distributed Systems”, *IEEE Transactions on Software Engineering* SE-9(3), 1983।
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। अध्याय “Version Vector”। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Version Vector”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/version-vector.html>
- Giuseppe DeCandia और सहयोगी, “Dynamo: Amazon's Highly Available Key-value Store”, SOSP, 2007। <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Paulo Sérgio Almeida, Carlos Baquero, Ricardo Gonçalves, Nuno Preguiça, और Victor Fonte, “Scalable and Accurate Causality Tracking for Eventually Consistent Stores”, Distributed Applications and Interoperable Systems (DAIS), 2014।
- Carlos Baquero और Nuno Preguiça, “Why Logical Clocks Are Easy”, *ACM Queue* 14(1), 2016।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 5, “Detecting Concurrent Writes”। <https://dataintensive.net/>
- Riak KV दस्तावेज़ीकरण, “Causal Context”। <https://docs.riak.com/riak/kv/latest/learn/concepts/causal-context/index.html>
- Wikipedia, “Version vector”। <https://en.wikipedia.org/wiki/Version_vector>
