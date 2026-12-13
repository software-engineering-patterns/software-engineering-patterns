---
title: मैसेज हिस्ट्री
slug: मैसेज-हिस्ट्री
category: enterprise-integration
kind: pattern
summary: हर संदेश के साथ उन सभी घटकों की एक सूची जोड़ें जिनसे वह गुज़रा है, ताकि आप एक ढीले जुड़े सिस्टम में उसके पथ का पता लगा, debug, और ऑडिट कर सकें।
aliases:
  - मैसेज हिस्ट्री
  - संदेश इतिहास
  - Message History
  - Message trail
  - Hop list
tags:
  - messaging
  - system-management
  - observability
  - debugging
related:
  - वायर-टैप
  - मैसेज-स्टोर
  - डिस्ट्रिब्यूटेड-ट्रेसिंग
  - कोरिलेशन-आइडेंटिफ़ायर
  - रूटिंग-स्लिप
  - एग्रीगेटर
  - एनवेलप-रैपर
  - लॉग-एग्रीगेशन
---
# मैसेज हिस्ट्री

## सारांश

Message History हर संदेश के header में एक छोटा, बढ़ता रिकॉर्ड जोड़ता है: संदेश को संसाधित करने वाला हर घटक, उसे बनाने वाले से शुरू करके, स्वयं का नाम लेती एक प्रविष्टि जोड़ता है। जब कुछ ग़लत होता है, तो संदेश स्वयं बताता है कि वह कहाँ रहा है। यह पैटर्न उस दृश्यता का कुछ हिस्सा बहाल करता है जो ढीला जुड़ाव छीन लेता है, प्रेषकों और प्राप्तकर्ताओं को एक-दूसरे के बारे में जागरूक किए बिना।

## अन्य नाम

संदेश निशान (message trail) या hop सूची (hop list)। यह विचार enterprise messaging से पुराना है: ईमेल लंबे समय से हर relay के लिए एक `Received:` header ढोता रहा है जिससे वह गुज़रा, और HTTP proxies स्वयं को `Via` header में जोड़ते हैं।

## उद्देश्य

एक वितरित messaging सिस्टम में एक संदेश द्वारा लिया गया पथ संदेश से ही दृश्यमान बनाएँ, debugging, प्रभाव विश्लेषण, loop पहचान, और ऑडिटिंग का समर्थन करने के लिए।

## समस्या

एक invoicing सर्विस ऐसे `InvoiceRequested` संदेश प्राप्त करने लगती है जिनकी कर राशि कुछ सेंट से ग़लत है। उसके input चैनल पर संदेश केवल एक दस्तावेज़ है: एक ऑर्डर ID, पंक्ति आइटम, कुल। यह नहीं बताता कि किन घटकों ने उसे बनाया। इस सिस्टम में एक ऑर्डर एक क्षेत्रीय translator, देश के आधार पर तीन कर enrichers में से एक, आंशिक shipments को जोड़ने वाले एक aggregator, और कभी-कभी संचालन द्वारा उपयोग किए एक मैनुअल-सुधार उपकरण से गुज़र सकता है। उनमें से हर एक एक चैनल पर प्रकाशित करता है और संदेश के बारे में भूल जाता है।

वह ढीला जुड़ाव messaging का मुद्दा है। प्राप्तकर्ता को यह जानने की ज़रूरत नहीं कि संदेश किसने भेजा, और प्रेषक को यह जानने की ज़रूरत नहीं कि उसे कौन प्राप्त करता है। लेकिन अब आपको ठीक वही ज्ञान चाहिए। किस कर enricher ने यह invoice संभाला? क्या यह सुधार उपकरण से गुज़रा? क्या aggregator ने इसे एक बासी आंशिक shipment के साथ जोड़ा? एक रिकॉर्ड के बिना, आपके पास पाँच log समूहों में timestamps का मिलान करना बचता है, अगर वे एक ID साझा भी करते हैं।

वही अंधापन अन्य तरीक़ों से भी नुक़सान करता है। `OrderPlaced` फ़ॉर्मेट बदलने से पहले, आप जानना चाहते हैं कि कौन से घटक कभी उसे छूते हैं। और अगर एक routing ग़लती संदेशों को एक loop में घुमाती है, तो आप चाहते हैं कि संदेश ध्यान दे कि वह उसी router पर बारह बार गया है।

## संदर्भ और प्रभावी कारक

- **ढीला जुड़ाव पथ छिपाता है।** घटक अपने पड़ोसियों को नहीं जानते, इसलिए कोई भी एक संदेश के route की पूरी तस्वीर नहीं रखता।
- **logs बिखरे हैं।** हर घटक स्थानीय रूप से log करता है, संभवतः अलग फ़ॉर्मेट और retention अवधियों में, और उनमें एक साझा पहचानकर्ता की कमी हो सकती है।
- **संदेश अपने संदर्भ के साथ यात्रा करता है।** संदेश में जो भी जानकारी सवार है वह हर बाद के घटक और अंतिम प्राप्तकर्ता तक स्वचालित रूप से पहुँचती है।
- **headers की आकार सीमाएँ हैं।** brokers header आकार सीमित करते हैं, और बिना सीमा बढ़ने वाला इतिहास अंततः डिलीवरी तोड़ देगा।
- **इतिहास नियंत्रण डेटा है, बिज़नेस डेटा नहीं।** इसे body में मिलाना बिज़नेस schemas को इन्फ्रास्ट्रक्चर चिंताओं से बाँधता है।
- **संदेश विभाजित और विलय होते हैं।** एक splitter एक से कई संदेश बनाता है; एक aggregator कई से एक बनाता है। एक सपाट सूची एक विलय को ईमानदारी से नहीं पकड़ सकती।

## समाधान

संदेश के साथ एक Message History जोड़ें: अपने उत्पत्ति से संदेश जिन सभी घटकों से गुज़रा उनकी एक सूची। संदेश को संसाधित करने वाला हर घटक, उत्पत्तिकर्ता सहित, एक प्रविष्टि जोड़ता है। इतिहास को संदेश header में रखें, क्योंकि यह सिस्टम-स्तर नियंत्रण जानकारी है, body के application डेटा से अलग।

हर प्रविष्टि आमतौर पर दर्ज करती है:

- **घटक**: एक स्थिर नाम, जैसे `tax-enricher-eu`।
- **टाइप**: यह किस प्रकार का चरण था (router, translator, enricher, aggregator, endpoint)।
- **इंस्टेंस**: किस चलते इंस्टेंस ने उसे संभाला, उदाहरण के लिए एक host या pod नाम।
- **Timestamp**: घटक ने संदेश को कब संसाधित किया।

जब एक [एग्रीगेटर](../एग्रीगेटर/) कई संदेशों को जोड़ता है, हर एक का अपना इतिहास, तो आपके पास दो विकल्प हैं, जैसा Hohpe और Woolf नोट करते हैं। इतिहास को एक वृक्ष के रूप में संग्रहीत करें, ताकि aggregate की प्रविष्टि में उसके सभी inputs के इतिहास हों। या एक सरल सूची रखें और केवल एक इतिहास जारी रखें, आमतौर पर उस संदेश का जिसने aggregate पूरा किया, बाक़ी के लिए correlation IDs पर निर्भर रहते हुए।

प्रतिभागी हैं:

- **उत्पत्तिकर्ता**: संदेश और पहली इतिहास प्रविष्टि बनाता है।
- **मध्यवर्ती घटक**: routers, translators, enrichers, और aggregators जो हर एक प्रकाशित करने से पहले एक प्रविष्टि जोड़ते हैं।
- **इतिहास header**: संदेश के साथ ढोई जाने वाली serialized सूची (या वृक्ष)।
- **इतिहास के उपभोक्ता**: अंतिम प्राप्तकर्ता, त्रुटि handlers, एक [मैसेज स्टोर](../मैसेज-स्टोर/), या एक debugging उपकरण।

## संरचना

```mermaid
flowchart LR
    O[Order service] -->|history: order-service| T[Regional translator]
    T -->|"history: order-service, translator-us"| E[Tax enricher US]
    E -->|"history: ..., tax-enricher-us"| A[Shipment aggregator]
    A -->|"history: ..., aggregator (with child histories)"| I[Invoicing service]
    I -. on error .-> DLQ[(dead letters, history attached)]
```

हर तीर एक चैनल है, और हर लेबल इतिहास header दिखाता है जैसे वह उस घटक को छोड़ता है। जब तक invoice अनुरोध invoicing सर्विस तक पहुँचता है, उसका header हर चरण सूचीबद्ध करता है जो उसने लिया, विशिष्ट कर enricher सहित। अगर invoicing संदेश अस्वीकार करती है, तो इतिहास उसके साथ dead letter चैनल तक यात्रा करता है, इसलिए जो भी जाँच करे वह एक साथ पूरा पथ देखता है।

## उदाहरण

इतिहास पढ़ने और जोड़ने के लिए एक छोटी TypeScript library। यह एक आकार सीमा लागू करती है, aggregation के लिए नेस्टेड इतिहास सपोर्ट करती है, और loops का पता लगाती है।

```typescript
export interface HistoryEntry {
  component: string;
  type: "endpoint" | "router" | "translator" | "enricher" | "aggregator" | "splitter";
  instance: string;
  at: string;                    // ISO 8601 timestamp
  children?: HistoryEntry[][];   // histories of messages merged by an aggregator
}

export interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

const HISTORY_HEADER = "x-message-history";
const MAX_HEADER_BYTES = 8_192;
const MAX_VISITS_PER_COMPONENT = 5;

export class RoutingLoopError extends Error {
  constructor(public readonly component: string, public readonly history: HistoryEntry[]) {
    super(`Message visited ${component} more than ${MAX_VISITS_PER_COMPONENT} times`);
    this.name = "RoutingLoopError";
  }
}

export function readHistory(message: Message<unknown>): HistoryEntry[] {
  const raw = message.headers[HISTORY_HEADER];
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return []; // a corrupt history must never block delivery
  }
}

export function withHistory<T>(
  message: Message<T>,
  entry: Omit<HistoryEntry, "at">,
  previous: HistoryEntry[] = readHistory(message),
): Message<T> {
  const visits = previous.filter((e) => e.component === entry.component).length;
  if (visits >= MAX_VISITS_PER_COMPONENT) throw new RoutingLoopError(entry.component, previous);

  let history = [...previous, { ...entry, at: new Date().toISOString() }];
  let serialized = JSON.stringify(history);
  // Trim the oldest intermediate entries, keeping the originator, until it fits.
  while (new TextEncoder().encode(serialized).length > MAX_HEADER_BYTES && history.length > 2) {
    history = [history[0], { component: "...truncated", type: "endpoint", instance: "-", at: history[1].at }, ...history.slice(3)];
    serialized = JSON.stringify(history);
  }
  return { ...message, headers: { ...message.headers, [HISTORY_HEADER]: serialized } };
}

export function mergeHistories(inputs: Message<unknown>[]): HistoryEntry[][] {
  return inputs.map((m) => readHistory(m));
}
```

हर घटक प्रकाशित करने से पहले स्वयं को जोड़ता है। यहाँ कर enricher है, और वह aggregator जो आंशिक shipments को एक invoice अनुरोध में जोड़ता है जबकि हर input के पथ को एक child इतिहास के रूप में संरक्षित करता है।

```typescript
interface ShipmentLine { sku: string; quantity: number; netCents: number; taxCents?: number }
interface PartialShipment { orderId: string; shipmentId: string; lines: ShipmentLine[] }
interface InvoiceRequested { orderId: string; lines: ShipmentLine[]; totalTaxCents: number }

declare const instanceName: string;
declare function lookupTaxRate(sku: string, country: string): Promise<number>;
declare function publish<T>(channel: string, message: Message<T>): Promise<void>;

export async function enrichWithUsTax(message: Message<PartialShipment>): Promise<void> {
  const lines = await Promise.all(
    message.body.lines.map(async (line) => ({
      ...line,
      taxCents: Math.round(line.netCents * (await lookupTaxRate(line.sku, "US"))),
    })),
  );
  const enriched = withHistory(
    { ...message, body: { ...message.body, lines } },
    { component: "tax-enricher-us", type: "enricher", instance: instanceName },
  );
  await publish("shipments.taxed", enriched);
}

export async function aggregateShipments(orderId: string, parts: Message<PartialShipment>[]): Promise<void> {
  const lines = parts.flatMap((p) => p.body.lines);
  const invoice: Message<InvoiceRequested> = {
    id: crypto.randomUUID(),
    headers: { "correlation-id": orderId },
    body: { orderId, lines, totalTaxCents: lines.reduce((sum, l) => sum + (l.taxCents ?? 0), 0) },
  };
  const tracked = withHistory(
    invoice,
    { component: "shipment-aggregator", type: "aggregator", instance: instanceName, children: mergeHistories(parts) },
    [], // the aggregate starts a new top-level history; inputs live in children
  );
  await publish("invoices.requested", tracked);
}
```

जब invoicing सर्विस एक ग़लत कर राशि पाती है, तो वह त्रुटि के साथ `readHistory(message)` log करती है। log पंक्ति दिखाती है कि एक आंशिक shipment एक विशेष इंस्टेंस पर `tax-enricher-us` से गुज़रा, और दूसरा मैनुअल-सुधार उपकरण से गुज़रा, जहाँ से गोलाई का अंतर आया। सर्विस के पार कोई log मिलान आवश्यक नहीं था।

loop रक्षक एक मौन अनंत loop को एक स्पष्ट त्रुटि में बदलता है: एक ही router के पाँच बार दिखने के बाद, `withHistory` throw करता है और संदेश को उसके इतिहास के साथ एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर भेजा जा सकता है।

## कब उपयोग करें

- संदेश कई स्वतंत्र घटकों से गुज़रते हैं और आपको नियमित रूप से उत्तर देना होता है “यह संदेश कहाँ रहा है?”
- आपको एक संदेश फ़ॉर्मेट बदलाव के प्रभाव का आकलन करना है और जानना है कि कौन से घटक वास्तव में एक संदेश टाइप संभालते हैं।
- routing गतिशील है, एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/), [डायनेमिक राउटर](../डायनेमिक-राउटर/), या [रूटिंग स्लिप](../रूटिंग-स्लिप/) के ज़रिए, इसलिए पथ प्रति संदेश भिन्न होता है और एक आरेख से पढ़ा नहीं जा सकता।
- आप routing loops का उनके अनिश्चित काल तक संसाधन ख़र्च करने से पहले पता लगाना चाहते हैं।
- dead-letter किए या अस्वीकृत संदेशों को पर्याप्त संदर्भ चाहिए ताकि कोई हर log खोजे बिना उनका निदान कर सके।

## कब उपयोग न करें

- आप पहले से संदेश headers के ज़रिए प्रसारित trace संदर्भ के साथ [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/) चलाते हैं। एक trace आपको पथ और समय देता है, एक केंद्रीय collector को भेजा गया, और एक अलग इतिहास header उसे दोहराता है।
- प्रवाह छोटा और स्थिर है, जैसे एक निर्माता और एक उपभोक्ता। पथ ज्ञात है; logs में एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) पर्याप्त है।
- संदेश मात्रा अधिक है और संदेश छोटे हैं, इसलिए इतिहास header उनके आकार और लागत पर हावी होगा।
- आपको अनुपालन के लिए हर संदेश का पूरा इतिहास चाहिए, इससे स्वतंत्र कि संदेश बचता है या नहीं। उसे एक [वायर टैप](../वायर-टैप/) से डेटा पाने वाले एक [मैसेज स्टोर](../मैसेज-स्टोर/) में रखें, क्योंकि संदेश उपभोग होने पर एक header ग़ायब हो जाता है।
- घटक नाम स्वयं संवेदनशील हैं और संदेश आपकी विश्वास सीमा छोड़ते हैं, उदाहरण के लिए एक साझेदार सिस्टम तक।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पथ संदेश के साथ यात्रा करता है, इसलिए कोई भी प्राप्तकर्ता या त्रुटि handler उसे देख सकता है | हर संदेश में bytes जोड़ता है, हर hop के साथ बढ़ते हुए |
| एक केंद्रीय collector या साझा logging के बिना काम करता है | हर घटक को सहयोग करना होगा; एक जो नहीं जोड़ता वह एक अंतराल छोड़ता है |
| loop पहचान और प्रभाव विश्लेषण सक्षम करता है | header आकार सीमाएँ लंबे पथों के लिए छँटाई थोपती हैं |
| विफल संदेश के साथ dead letter queues में बचा रहता है | विलय और विभाजन को एक वृक्ष या एक हानिपूर्ण सरलीकरण चाहिए |
| कम-तकनीक और broker-अज्ञेय | distributed tracing से अतिव्याप्त है, जिसे अधिकांश टीमें अब वैसे भी चलाती हैं |

केंद्रीय तनाव स्व-निहित संदर्भ और केंद्रीकृत अवलोकन के बीच है। संदेश में एक इतिहास हमेशा वहाँ होता है जब आप संदेश को देखते हैं, और किसी अतिरिक्त इन्फ्रास्ट्रक्चर की ज़रूरत नहीं। लेकिन यह केवल उस एक संदेश का वर्णन करता है, हर hop के साथ बढ़ता है, और केवल उतना ही पूर्ण है जितना सबसे कम सहयोगी घटक। distributed tracing रिकॉर्ड को संदेश से बाहर एक केंद्रीय भंडार में ले जाता है, header में केवल एक छोटा trace ID रखते हुए, जो बेहतर scale करता है और समय जोड़ता है। कई सिस्टम एक संकर पर पहुँचते हैं: हर जगह trace संदर्भ प्रसारित करें, और loop पहचान के लिए और tracing backend तक जाए बिना dead letters का निदान करने के लिए header में घटक नामों की एक संक्षिप्त सूची रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **साझा कोड में जोड़ें।** इतिहास प्रबंधन को हर घटक के बिज़नेस लॉजिक में नहीं, एक messaging library या फ़्रेमवर्क interceptor में रखें, ताकि कोई न भूले।
- **आकार सीमित करें।** अपने broker की header सीमा से नीचे एक byte सीमा तय करें, और पूर्वानुमेय रूप से छाँटें, उत्पत्तिकर्ता और सबसे हाल की प्रविष्टियाँ रखते हुए।
- **ख़राब इतिहास पर कभी डिलीवरी विफल न करें।** एक भ्रष्ट या लापता header log किया और बदला जाना चाहिए, अस्वीकृति का कारण नहीं बनना चाहिए। loop रक्षक एकमात्र जानबूझकर अपवाद है।
- **स्थिर नाम उपयोग करें।** घटक नाम तार्किक सर्विस नाम होने चाहिए, हर deployment में बदलने वाले container IDs नहीं; इंस्टेंस को एक अलग फ़ील्ड में रखें।
- **translators के ज़रिए इतिहास कॉपी करें।** एक नया संदेश बनाने वाले एक [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) या [एनवेलप रैपर](../एनवेलप-रैपर/) को इतिहास header आगे ले जाना होगा, वरना निशान टूट जाता है।
- **tracing से जोड़ें।** अगर आप tracing भी चलाते हैं, तो हर इतिहास प्रविष्टि में या उसके साथ trace ID शामिल करें, ताकि आप एक dead letter के इतिहास से पूरे trace पर कूद सकें।

## ज्ञात उपयोग

- स्प्रिंग इंटीग्रेशन message history सक्षम होने पर एक `history` संदेश header बनाए रखता है, संदेश जिस हर ट्रैक किए घटक से गुज़रता है उसके लिए एक प्रविष्टि जोड़ते हुए।
- अपाचे कैमल एक Camel संदर्भ के भीतर एक exchange द्वारा देखे nodes के लिए message history दर्ज करता है और जब एक त्रुटि handler एक समाप्त exception log करता है तो उसे एक “route stack trace” के रूप में छापता है।
- ईमेल relays हर hop के लिए एक `Received:` trace header जोड़ते हैं, जैसा RFC 5321 में निर्दिष्ट है, और HTTP मध्यस्थ स्वयं को RFC 9110 में परिभाषित `Via` header में जोड़ते हैं।
- डब्ल्यू3सी Trace Context विनिर्देश trace पहचानकर्ताओं को प्रसारित करने के लिए headers मानकीकृत करता है, distributed-tracing विकल्प का आधार।

## संबंधित पैटर्न

- [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/): पथ और समय को केंद्रीय रूप से दर्ज करता है, संदेश के साथ केवल एक trace ID ढोते हुए; आधुनिक, भारी संबंधी।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): संबंधित संदेशों को जोड़ता है; इतिहास दर्ज करता है कि एक अकेला संदेश किन घटकों से गुज़रा।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): वे चरण ढोता है जो एक संदेश लेगा; Message History वे चरण ढोता है जो उसने पहले ही लिए।
- [वायर टैप](../वायर-टैप/): प्रवाह में एक बिंदु पर सारा ट्रैफ़िक दिखाता है, जबकि इतिहास सभी बिंदुओं पर एक संदेश दिखाता है।
- [मैसेज स्टोर](../मैसेज-स्टोर/): संदेशों की कॉपियाँ केंद्रीय रूप से रखता है, जिसमें बाद के विश्लेषण के लिए उनके इतिहास शामिल हो सकते हैं।
- [एग्रीगेटर](../एग्रीगेटर/): वह घटक जो इतिहासों को वृक्षों में शाखित करता है।
- [एनवेलप रैपर](../एनवेलप-रैपर/): लपेटते और खोलते समय इतिहास header संरक्षित करना होगा।
- [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/): प्रति-घटक logs से पथ फिर से बनाने का केंद्रीकृत विकल्प।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 11, “System Management”, Message History का परिचय देता है। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Message History”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageHistory.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Message History”। <https://docs.spring.io/spring-integration/reference/message-history.html>
- Apache Camel दस्तावेज़ीकरण, “Message History”। <https://camel.apache.org/components/latest/eips/message-history.html>
- J. Klensin, “Simple Mail Transfer Protocol”, RFC 5321, IETF, 2008, खंड 4.4, “Trace Information”। <https://www.rfc-editor.org/rfc/rfc5321>
- R. Fielding, M. Nottingham, और J. Reschke (संपादक), “HTTP Semantics”, RFC 9110, IETF, 2022, खंड 7.6.3, “Via”। <https://www.rfc-editor.org/rfc/rfc9110>
- W3C, “Trace Context”, W3C Recommendation। <https://www.w3.org/TR/trace-context/>
- OpenTelemetry दस्तावेज़ीकरण, “Context propagation”। <https://opentelemetry.io/docs/concepts/context-propagation/>
