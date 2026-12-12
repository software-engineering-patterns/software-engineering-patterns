---
title: मल्टी-लीडर रेप्लिकेशन
slug: मल्टी-लीडर-रेप्लिकेशन
category: distributed-systems
kind: pattern
summary: कई nodes को स्वतंत्र रूप से writes स्वीकार करने दें और अपने बदलावों की asynchronous रूप से एक-दूसरे तक प्रतिकृति बनाने दें, परिणामी विवादों का पता लगाते और हल करते हुए।
aliases:
  - मल्टी-लीडर प्रतिकृति
  - बहु-नेता प्रतिकृति
  - Multi-Leader Replication
  - Multi-Master Replication
  - Active-Active Replication
  - Multi-Primary Replication
tags:
  - replication
  - databases
  - geo-distribution
  - offline-first
  - conflict-resolution
related:
  - प्राइमरी-रेप्लिका-रेप्लिकेशन
  - लीडरलेस-रेप्लिकेशन
  - कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप
  - वर्ज़न-वेक्टर
  - हाइब्रिड-लॉजिकल-क्लॉक
  - लैम्पोर्ट-क्लॉक
  - चेंज-डेटा-कैप्चर
---
# मल्टी-लीडर रेप्लिकेशन

## सारांश

multi-leader प्रतिकृति में, एक से अधिक node writes स्वीकार करता है। हर leader writes को स्थानीय रूप से लागू करता है, उन्हें तुरंत स्वीकृत करता है, और उन्हें asynchronous रूप से दूसरे leaders को अग्रेषित करता है। क्योंकि दो leaders एक ही समय में एक ही record बदल सकते हैं, सिस्टम को विवादों का पता लगाने और हल करने का एक सोचा-समझा तरीक़ा चाहिए।

## अन्य नाम

बहु-master प्रतिकृति (multi-master replication), सक्रिय-सक्रिय प्रतिकृति (active-active replication), और बहु-primary प्रतिकृति (multi-primary replication)। बाद में sync होने वाले offline-सक्षम client apps एक विशेष मामला हैं, जहाँ हर उपकरण एक leader है।

## उद्देश्य

हर स्थान में writes को तेज़ और उपलब्ध रखें, भले ही स्थान दूर हों या अस्थायी रूप से disconnected हों, हर स्थान को अपना leader देकर और बाद में उनके इतिहासों का मिलान करके।

## समस्या

एक logistics कंपनी Frankfurt, Chicago, और Singapore में गोदामों के लिए एक dispatch सिस्टम चलाती है। [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/) के साथ primary Chicago में बैठता है। Singapore में एक dispatcher जो एक truck फिर से सौंपता है, हर write के Pacific पार जाने और वापस आने के लिए लगभग 200 मिलीसेकंड प्रतीक्षा करता है, और दस फ़ील्ड सहेजने वाली एक screen सुस्त लगती है। इससे भी बुरा, जब trans-Pacific link बिगड़ता है, Singapore बिल्कुल नहीं लिख सकता, और trucks निष्क्रिय बैठे रहते हैं।

कंपनी चाहती है कि हर क्षेत्र स्थानीय latency पर स्थानीय रूप से लिखे, और दूसरे क्षेत्र के अपहुँच होने पर काम करता रहे। इसका मतलब है हर क्षेत्र को अपना leader चाहिए। लागत उस दिन दिखती है जब एक Frankfurt dispatcher और एक Chicago dispatcher दोनों एक ही सेकंड के भीतर shipment 4417 संपादित करते हैं: एक delivery window मंगलवार पर सेट करता है, दूसरा carrier बदलता है। दोनों writes स्थानीय रूप से सफल होते हैं। जब बदलाव पार होते हैं, तो हर क्षेत्र एक अलग वर्ज़न रखता है, और किसी को तय करना होगा कि shipment कैसा दिखता है।

## संदर्भ और प्रभावी कारक

- **दूरी के पार write latency।** प्रकाश की गति महाद्वीप-पार round trips को दसियों से सैकड़ों मिलीसेकंड का बनाती है; स्थानीय writes कुछ ख़र्च करते हैं।
- **विभाजनों के दौरान उपलब्धता।** एक क्षेत्र जो केवल दूसरे क्षेत्र के ज़रिए लिख सकता है उनके बीच के link के साथ गिरता है। [CAP theorem](https://en.wikipedia.org/wiki/CAP_theorem) कहता है कि विभाजित रहते आपको उपलब्धता और सुसंगतता के बीच चुनना होगा।
- **विवाद अपरिहार्य हैं।** अगर दो leaders समन्वय के बिना एक ही key पर writes स्वीकार करते हैं, तो कभी वे असहमत होंगे। प्रश्न केवल यह है कि आप उसे कैसे हल करते हैं।
- **कुछ अपरिवर्तनीय नियमों को समन्वय चाहिए।** “हर सीट एक बार बिकती है” की गारंटी उन leaders द्वारा नहीं दी जा सकती जो स्वीकृत करने से पहले बात नहीं करते।
- **घड़ियाँ भटकती हैं।** wall-clock timestamp से विवाद हल करना लुभावना है और घड़ियों के असहमत होने पर चुपचाप डेटा खोता है।
- **परिचालन जटिलता।** प्रतिकृति topologies, loops, schema बदलाव, और विवाद निगरानी सब आपकी समस्या बन जाते हैं।

## समाधान

हर स्थान (डेटा केंद्र, क्षेत्र, या उपकरण) में एक leader चलाएँ। हर leader अक्सर स्वयं अपनी स्थानीय replicas वाला एक primary है। clients अपने निकटतम leader पर लिखते हैं। leader स्थानीय रूप से commit करता है, फिर बदलाव को, समवर्तिता पहचानने लायक़ metadata से टैग करके, एक प्रतिकृति channel के ज़रिए हर दूसरे leader को भेजता है। हर प्राप्त करने वाला leader तय करता है कि आने वाला बदलाव उसकी वर्तमान स्टेट को अधिक्रमित करता है, उससे अधिक्रमित है, या उससे टकराता है।

विवादों का पता लगाने को कार्य-कारण metadata चाहिए। एक [version vector](https://en.wikipedia.org/wiki/Version_vector) प्रति leader रिकॉर्ड करता है कि उस leader ने एक record के कितने अपडेट देखे हैं। अगर एक vector हर स्थान में दूसरे से बड़ा या बराबर है, तो एक वर्ज़न दूसरे से उतरता है और कोई विवाद नहीं। अगर हर एक किसी स्थान में आगे है, तो writes समवर्ती थे।

विवाद हल करने के विकल्पों का एक मेनू है, अपरिष्कृत से सावधान तक:

- **उनसे बचें।** एक दिए record के सभी writes को एक “घर” leader पर route करें (उदाहरण के लिए, एक ग्राहक का घर क्षेत्र)। यह सबसे प्रभावी रणनीति है, और यह केवल तब विफल होती है जब घर बदले या अपहुँच हो।
- **अंतिम लेखक जीतता है (LWW)।** सबसे ऊँचे timestamp वाला वर्ज़न चुनें और दूसरा त्यागें। सरल और अभिसारी, लेकिन यह चुपचाप समवर्ती writes गिराता है।
- **फ़ील्ड-स्तर विलय।** record फ़ील्डों को स्वतंत्र रूप से विलय करें, ताकि एक carrier बदलाव और एक delivery-window बदलाव दोनों बचें।
- **डेटा-टाइप विलय।** एक [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/) उपयोग करें जिसका विलय उस प्रकार के मान के लिए सही परिभाषित है, जैसे एक समूह या counter।
- **रिकॉर्ड करें और टालें।** दोनों वर्ज़न को siblings के रूप में रखें और application कोड या एक व्यक्ति को बाद में चुनने दें।

प्रतिभागी हैं:

- **Leaders**: स्थानीय रूप से writes स्वीकार करते हैं और बदलावों का आदान-प्रदान करते हैं।
- **प्रतिकृति channel**: leaders के बीच बदलाव ढोता है, आमतौर पर डेटाबेस log या [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) से बना।
- **कार्य-कारण metadata**: version vectors, या क्रम के लिए [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/) timestamps।
- **विवाद समाधानकर्ता**: वह नीति जो समवर्ती वर्ज़न को एक में बदलती है।

## संरचना

```mermaid
sequenceDiagram
    participant FRA as Frankfurt leader
    participant CHI as Chicago leader
    Note over FRA: set window = Tue
    Note over CHI: set carrier = DHL
    FRA->>CHI: change {window}, vector {FRA:3, CHI:5}
    CHI->>FRA: change {carrier}, vector {FRA:2, CHI:6}
    Note over CHI: vectors concurrent, merge fields
    Note over FRA: vectors concurrent, merge fields
    Note over FRA,CHI: both hold window = Tue, carrier = DHL
```

दोनों leaders shipment 4417 के एक ही वर्ज़न से शुरू करते हैं और एक स्थानीय write स्वीकार करते हैं। हर एक अपना बदलाव अपने version vector के साथ भेजता है। आगमन पर, कोई भी vector दूसरे पर हावी नहीं, इसलिए हर leader एक ही निर्धारक विलय चलाता है, और दोनों एक ही परिणाम पर अभिसरित होते हैं। मुख्य गुण यह है कि समाधानकर्ता निर्धारक है और एक ही उत्तर देता है चाहे कौन सा बदलाव पहले पहुँचे।

## उदाहरण

यह TypeScript कोड shipments के लिए एक प्रतिकृति channel का प्राप्त करने वाला पक्ष है। यह version vectors की तुलना करता है, स्थानीय वर्ज़न से उतरने वाले बदलाव लागू करता है, बासी वालों को अनदेखा करता है, और समवर्ती वालों को फ़ील्ड दर फ़ील्ड विलय करता है। दोनों पक्षों पर संपादित फ़ील्डों के लिए यह एक hybrid logical timestamp उपयोग करता है, leader ID को बराबरी-तोड़क के रूप में, ताकि हर leader एक ही विजेता चुने।

```typescript
type LeaderId = string;
type VersionVector = Record<LeaderId, number>;

interface FieldVersion<T> {
  value: T;
  hlc: number;        // hybrid logical clock timestamp of the last write to this field
  writer: LeaderId;
}

interface Shipment {
  id: string;
  vector: VersionVector;
  fields: {
    carrier: FieldVersion<string>;
    deliveryWindow: FieldVersion<string>;
    status: FieldVersion<"booked" | "in-transit" | "delivered">;
  };
}

type Ordering = "before" | "after" | "equal" | "concurrent";

export function compare(a: VersionVector, b: VersionVector): Ordering {
  let aAhead = false;
  let bAhead = false;
  for (const leader of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[leader] ?? 0;
    const y = b[leader] ?? 0;
    if (x > y) aAhead = true;
    if (y > x) bAhead = true;
  }
  if (aAhead && bAhead) return "concurrent";
  if (aAhead) return "after";
  if (bAhead) return "before";
  return "equal";
}

function mergeVectors(a: VersionVector, b: VersionVector): VersionVector {
  const out: VersionVector = { ...a };
  for (const [leader, n] of Object.entries(b)) out[leader] = Math.max(out[leader] ?? 0, n);
  return out;
}

function newerField<T>(a: FieldVersion<T>, b: FieldVersion<T>): FieldVersion<T> {
  if (a.hlc !== b.hlc) return a.hlc > b.hlc ? a : b;
  return a.writer > b.writer ? a : b; // deterministic tiebreak
}

export function applyRemote(local: Shipment | undefined, remote: Shipment): { result: Shipment; conflict: boolean } {
  if (!local) return { result: remote, conflict: false };

  switch (compare(local.vector, remote.vector)) {
    case "before":
      return { result: remote, conflict: false };
    case "after":
    case "equal":
      return { result: local, conflict: false };
    case "concurrent": {
      const fields = {
        carrier: newerField(local.fields.carrier, remote.fields.carrier),
        deliveryWindow: newerField(local.fields.deliveryWindow, remote.fields.deliveryWindow),
        status: newerField(local.fields.status, remote.fields.status),
      };
      return {
        result: { id: local.id, vector: mergeVectors(local.vector, remote.vector), fields },
        conflict: true,
      };
    }
  }
}
```

हर क्षेत्र में चलने वाला उपभोक्ता दूसरे क्षेत्रों की बदलाव streams से बदलाव पढ़ता है और उन्हें लागू करता है:

```typescript
interface ShipmentStore {
  get(id: string): Promise<Shipment | undefined>;
  put(shipment: Shipment): Promise<void>;
}

interface ConflictLog {
  record(entry: { shipmentId: string; local?: Shipment; remote: Shipment; merged: Shipment }): Promise<void>;
}

export async function onRemoteChange(store: ShipmentStore, conflicts: ConflictLog, remote: Shipment) {
  const local = await store.get(remote.id);
  const { result, conflict } = applyRemote(local, remote);
  if (result !== local) await store.put(result);
  if (conflict) {
    // Merged automatically, but keep evidence so you can audit how often this happens.
    await conflicts.record({ shipmentId: remote.id, local, remote, merged: result });
  }
}
```

दो विवरण मायने रखते हैं। स्थानीय leader हर स्थानीय write पर vector में अपनी प्रविष्टि बढ़ाता है, जो प्राप्तकर्ता को “उससे उतरता है” को “उसके साथ समवर्ती” से अलग बताने देता है। और क्योंकि `applyRemote` निर्धारक है और आगमन क्रम पर निर्भर नहीं, तीनों क्षेत्र अभिसरित होते हैं भले ही बदलाव अलग क्रम में पहुँचें। production में, `get` और `put` जोड़ी को स्थानीय writes के विरुद्ध atomic होना चाहिए (एक ट्रांज़ैक्शन या vector पर एक compare-and-set), वरना एक स्थानीय write उनके बीच घुस सकता है।

## कब उपयोग करें

- कई क्षेत्रों में उपयोगकर्ताओं को कम-latency writes चाहिए, और cross-region round trips बहुत धीमे हैं।
- हर स्थान को दूसरों से disconnected रहते writes स्वीकार करते रहना होगा, जैसे दुकानें, जहाज़, field उपकरण, या offline-first mobile apps।
- अधिकांश records का एक स्वाभाविक घर (एक ग्राहक, एक tenant, एक दस्तावेज़ मालिक) है, इसलिए वास्तविक विवाद दुर्लभ हैं।
- डेटा के विलय अर्थ हैं जिन्हें आप परिभाषित कर सकते हैं: समूह, counters, स्वतंत्र फ़ील्ड, append-only logs।
- सहयोगी संपादन, जहाँ हर client प्रभावी रूप से एक leader है, और विलय ही उत्पाद है।

## कब उपयोग न करें

- आपको लेखकों में फैले अपरिवर्तनीय नियम चाहिए, जैसे अद्वितीय usernames, गैर-ऋणात्मक शेष, या सीट इन्वेंटरी। समन्वय न करने वाले leaders इन्हें लागू नहीं कर सकते; उस डेटा के लिए एक अकेला leader या सहमति उपयोग करें।
- सभी उपयोगकर्ता एक क्षेत्र में हैं। [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/) आपको बिना विवाद प्रबंधन के उपलब्धता देता है।
- आप हर विवाद को अंतिम लेखक जीतता है से हल करेंगे और किसी ने स्वीकार नहीं किया कि कुछ writes खोएँगे।
- आपके डेटाबेस का multi-leader समर्थन एक add-on है जिसे टीम ने कभी संचालित नहीं किया; विफलता मोड सूक्ष्म हैं और tooling अक्सर कमज़ोर है।
- आप एक क्षेत्र के भीतर node विफलताओं के दौरान उपलब्धता चाहते हैं। [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/) या सहमति-आधारित प्रतिकृति कम चलते हिस्सों के साथ उसे संभालती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर स्थान में स्थानीय write latency | समवर्ती writes टकराते हैं और हल करने होंगे |
| हर स्थान नेटवर्क विभाजनों के दौरान लिखता रहता है | स्थान-पार अपरिवर्तनीय नियम लागू नहीं किए जा सकते |
| एक पूरे डेटा केंद्र की हानि सहता है | विवाद समाधान लॉजिक सूक्ष्म और टेस्ट करना कठिन है |
| offline clients और सहयोगी संपादन का समर्थन करता है | प्रतिकृति topology, loops, और schema बदलाव परिचालन बोझ जोड़ते हैं |
| बदलाव पृष्ठभूमि में फैलते हैं, क्षेत्रों को अलग करते हुए | अलग क्षेत्रों में पाठक कुछ समय के लिए अलग डेटा देखते हैं |

केंद्रीय तनाव उपलब्धता और सहमति के बीच है। हर leader दूसरों से पूछे बिना writes स्वीकृत करता है, जो ठीक वही है जो सिस्टम को तेज़ और विभाजन सहिष्णु बनाता है, और ठीक यही कारण है कि यह कभी वादा नहीं कर सकता कि अभी सब सहमत हैं। आप विवादों से उपलब्धता ख़रीदते हैं। बिल छोटा रखें घर-क्षेत्र routing से विवादों से बचकर, जो टकरा सकता है उसे स्वतंत्र फ़ील्डों तक सिकोड़कर, और ऐसे डेटा टाइप उपयोग करके जिनके विलय निर्माण से सही हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **विवाद से बचाव को प्राथमिकता दें।** हर record के writes को उसके घर leader पर route करना अधिकांश विवाद समाप्त करता है; वास्तविक multi-leader writes तब केवल failover के दौरान होते हैं।
- **wall-clock अंतिम लेखक जीतता है से बचें।** leaders के बीच घड़ी विचलन एक पुराने write को जिता सकता है। अगर आपको एक विजेता चुनना ही है तो एक [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/) या एक [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/) और एक बराबरी-तोड़क उपयोग करें।
- **प्रति record कार्य-कारण ट्रैक करें।** प्रति record एक [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/) वह है जो “नया” को “समवर्ती” से अलग करता है।
- **प्रतिकृति loops रोकें।** वृत्ताकार या सब-से-सब topologies में, हर बदलाव को उसके मूल और उन leaders से टैग करें जिनसे वह गुज़रा, ताकि कोई leader एक ही बदलाव दो बार लागू या अग्रेषित न करे।
- **deletes को tombstones चाहिए।** अगर आप एक record को सीधे हटाते हैं, तो एक देर से आया समवर्ती अपडेट उसे फिर से जीवित कर सकता है। हर leader के delete देखने तक एक tombstone रखें।
- **विवाद गिनें।** हर स्वचालित विलय log करें। एक बढ़ती विवाद दर अक्सर मतलब है कि एक routing बग एक ग्राहक के writes ग़लत क्षेत्र पर भेजता है।
- **विभाजनों के साथ टेस्ट करें।** टेस्ट में विलंब inject करें और बदलावों को पुनर्क्रमित करें; जाँचें कि सभी leaders एक ही स्टेट पर अभिसरित होते हैं।

## ज्ञात उपयोग

- एज़्योर Cosmos DB बहु-क्षेत्र writes के साथ last-writer-wins और कस्टम विवाद समाधान नीतियाँ देता है।
- अपाचे काउचडीबी किसी भी दिशा में साथियों के बीच प्रतिकृति बनाता है और application के हल करने के लिए विरोधी revisions रखता है; PouchDB वही model browsers में लाता है।
- माईएसक्यूएल Group Replication एक बहु-primary mode का समर्थन करता है।
- ईडीबी Postgres Distributed (पहले BDR) बहु-master PostgreSQL प्रतिकृति देता है।
- गूगल Docs-शैली applications जैसे सहयोगी संपादक हर client को एक leader मानते हैं और operational transformation या CRDTs से विलय करते हैं।

## संबंधित पैटर्न

- [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/): एक leader हर write क्रमबद्ध करता है, इसलिए कोई विवाद नहीं; डिफ़ॉल्ट चुनाव।
- [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/): कोई leaders बिल्कुल नहीं; clients एक quorum पर लिखते हैं, और विवाद समान कार्य-कारण metadata से संभाले जाते हैं।
- [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/): डेटा टाइप जिनके विलय हमेशा अभिसरित होते हैं, multi-leader डेटा के लिए आदर्श।
- [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/): वह कार्य-कारण metadata जो समवर्ती writes को क्रमिक से अलग बताता है।
- [हाइब्रिड लॉजिकल क्लॉक](../हाइब्रिड-लॉजिकल-क्लॉक/): ऐसे timestamps जो wall-clock समय के क़रीब रहते हुए कार्य-कारण का सम्मान करते हैं, निर्धारक बराबरी-तोड़ों के लिए।
- [लैम्पोर्ट क्लॉक](../लैम्पोर्ट-क्लॉक/): इवेंट के पूर्ण क्रम के लिए सबसे सरल तार्किक घड़ी।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): leaders के बीच प्रतिकृति channel बनाने का एक आम तरीक़ा।

## संदर्भ और आगे पढ़ने के लिए

- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 5, “Replication”, खंड “Multi-Leader Replication”। <https://dataintensive.net/>
- Douglas B. Terry, Marvin M. Theimer, Karin Petersen, Alan J. Demers, Mike J. Spreitzer, और Carl H. Hauser, “Managing Update Conflicts in Bayou, a Weakly Connected Replicated Storage System”, Proceedings of the 15th ACM Symposium on Operating Systems Principles (SOSP), 1995।
- Yasushi Saito और Marc Shapiro, “Optimistic Replication”, ACM Computing Surveys 37(1), 2005।
- Microsoft, “Conflict resolution types and resolution policies”, Azure Cosmos DB दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/cosmos-db/conflict-resolution-policies>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; “Version Vector” पैटर्न martinfowler.com पर online है। <https://martinfowler.com/articles/patterns-of-distributed-systems/version-vector.html>
- Martin Kleppmann, Adam Wiggins, Peter van Hardenberg, और Mark McGranaghan, “Local-First Software: You Own Your Data, in Spite of the Cloud”, Onward! 2019। <https://www.inkandswitch.com/local-first/>
- Wikipedia, “Multi-master replication”। <https://en.wikipedia.org/wiki/Multi-master_replication>
- Wikipedia, “Optimistic replication”। <https://en.wikipedia.org/wiki/Optimistic_replication>
