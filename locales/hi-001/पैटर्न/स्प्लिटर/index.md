---
title: स्प्लिटर
slug: स्प्लिटर
category: enterprise-integration
kind: pattern
summary: कई तत्वों वाले एक संदेश को छोटे संदेशों की एक श्रृंखला में तोड़ें, प्रति तत्व एक, ताकि हर एक को अलग से संसाधित किया जा सके।
aliases:
  - स्प्लिटर
  - संदेश विभाजक
  - Splitter
  - Message Splitter
  - Iterating Splitter
tags:
  - messaging
  - routing
  - integration
  - batch
related:
  - एग्रीगेटर
  - मैसेज-सीक्वेंस
  - कंपोज़्ड-मैसेज-प्रोसेसर
  - कोरिलेशन-आइडेंटिफ़ायर
  - रेसिपिएंट-लिस्ट
  - कंटेंट-फ़िल्टर
  - क्लेम-चेक
  - आइडेम्पोटेंट-रिसीवर
---
# स्प्लिटर

## सारांश

एक Splitter एक संयुक्त संदेश लेता है, जैसे बीस पंक्ति आइटम वाला एक ऑर्डर या पचास हज़ार भुगतान रिकॉर्ड वाली एक फ़ाइल, और हर तत्व के लिए एक अलग संदेश प्रकाशित करता है। हर नया संदेश स्वतंत्र रूप से संसाधित होने के लिए पर्याप्त संदर्भ ढोता है, साथ में metadata (एक correlation identifier, एक स्थिति, और एक गिनती या “अंतिम” flag) जो एक बाद के क़दम को परिणामों को वापस जोड़ने देता है। यह संदेश-आधारित एकीकरण में सबसे आम जोड़ी का पहला आधा है: विभाजित करें, संसाधित करें, एकत्र करें।

## अन्य नाम

संदेश विभाजक (Message Splitter)। Hohpe और Woolf संदेश के अंदर एक संग्रह पर चलने वाले आम रूप को Iterating Splitter कहते हैं, और हमेशा एक संदेश को भागों के एक ही स्थिर समूह में काटने वाले splitter को Static Splitter। stream प्रसंस्करण में वही ऑपरेशन एक “flat map” है।

## उद्देश्य

downstream घटकों को एक समय में एक तत्व पर, अपनी गति से और संभवतः समानांतर में काम करने दें, भले ही तत्व एक अकेले संदेश में साथ बँधे आए।

## समस्या

एक ऑनलाइन दुकान ऑर्डर को अकेले संदेशों के रूप में प्राप्त करती है। एक सामान्य ऑर्डर का एक header (ग्राहक, शिपिंग पता, भुगतान संदर्भ) और पंक्ति आइटम की एक सूची होती है। हालाँकि, पूर्ति प्रति आइटम काम करती है: हर आइटम एक अलग गोदाम से ship हो सकता है, उसे अपना inventory आरक्षण चाहिए, और बाकी ऑर्डर निकल जाने पर वह backorder हो सकता है।

अगर पूर्ति सर्विस पूरा ऑर्डर प्राप्त करती है, तो उसे स्वयं आइटम पर loop करना होगा। अब एक सर्विस हर गोदाम के लॉजिक की मालिक है। एक विफल आरक्षण पूरे संदेश को विफल करता है, इसलिए broker उसे फिर से पहुँचाता है और पहले से सफल आइटम दो बार आरक्षित होते हैं जब तक आप हिसाब-किताब न जोड़ें। एक थोक ग्राहक के 400 आइटम वाले ऑर्डर को संसाधित होने में मिनट लगते हैं जबकि छोटे ऑर्डर उसके पीछे प्रतीक्षा करते हैं। और आप आइटम प्रसंस्करण को कई उपभोक्ताओं में scale नहीं कर सकते, क्योंकि broker जो काम की इकाई देखता है वह ऑर्डर है।

वही आकार हर जगह दिखता है: एक बैंक हज़ारों लेन-देन वाली एक settlement फ़ाइल भेजता है; एक आपूर्तिकर्ता हर प्रोडक्ट वाली एक कैटलॉग feed भेजता है; एक API सौ commands वाला एक batch अनुरोध स्वीकार करती है। संदेश परिवहन की इकाई है, लेकिन यह काम की ग़लत इकाई है।

## संदर्भ और प्रभावी कारक

- **परिवहन इकाइयाँ और काम इकाइयाँ भिन्न हैं।** भेजने वाले दक्षता के लिए batch करते हैं; प्राप्तकर्ता छोटे, स्वतंत्र काम चाहते हैं।
- **हर तत्व को कुछ साझा संदर्भ चाहिए।** ग्राहक और शिपिंग पते के बिना एक पंक्ति आइटम downstream बेकार है, लेकिन पूरे ऑर्डर को हर भाग में कॉपी करना जगह बर्बाद करता है।
- **परिणामों को अक्सर वापस साथ आना होता है।** ग्राहक को एक पुष्टि ईमेल मिलता है, बीस नहीं, इसलिए भागों को बाद में सहसंबद्ध करने योग्य होना चाहिए।
- **विफलताएँ अलग होनी चाहिए।** पचास हज़ार की एक फ़ाइल में एक ख़राब रिकॉर्ड को बाकी 49,999 को नहीं रोकना चाहिए।
- **बड़े इनपुट memory में फ़िट नहीं हो सकते।** एक बहु-गीगाबाइट फ़ाइल को पहले से अंतिम गिनती जाने बिना एक stream के रूप में विभाजित करना होगा।
- **विभाजन atomic नहीं है।** अगर splitter बीस में से बारह भाग प्रकाशित करने के बाद crash होता है, तो एक पुनःप्रयास को पहले बारह की दूसरी कॉपी नहीं बनानी चाहिए।

## समाधान

संयुक्त संदेश के निर्माता और उसके तत्वों के उपभोक्ताओं के बीच एक Splitter डालें। हर आने वाले संदेश के लिए, Splitter:

1. **तत्व निकालता है**: पंक्ति आइटम, रिकॉर्ड, या उप-दस्तावेज़ जो काम की इकाई बनाते हैं।
2. **प्रति तत्व एक संदेश बनाता है**, हर तत्व को चाहिए साझा संदर्भ (उदाहरण के लिए, ग्राहक ID और शिपिंग पता) कॉपी करते हुए और बाकी छोड़ते हुए।
3. **क्रम metadata लगाता है**: मूल संदेश की ओर इशारा करता एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/), तत्व की स्थिति, और या तो कुल गिनती या एक “अंतिम तत्व” flag। यह वही metadata है जो एक [मैसेज सीक्वेंस](../मैसेज-सीक्वेंस/) उपयोग करता है।
4. **हर भाग को एक निर्धारक पहचान देता है**, जैसे `orderId:lineNumber`, ताकि अगर विभाजन पुनःप्रयास हो, तो downstream [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) डुप्लिकेट पहचानें।
5. **भागों को प्रकाशित करता है** एक आउटपुट चैनल पर, जहाँ से उन्हें route किया जा सकता है, [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) द्वारा समानांतर में संसाधित किया जा सकता है, या अलग गंतव्यों पर भेजा जा सकता है।

प्रतिभागी हैं:

- **संयुक्त संदेश**: इनपुट, जिसमें एक संग्रह या कई अलग भाग हैं।
- **Splitter**: इनपुट की संरचना और उसे काटने का तरीक़ा जानता है।
- **भाग संदेश**: आत्मनिर्भर, हर एक अपनी body और क्रम metadata के साथ।
- **Downstream processors**: एक समय में एक भाग पर काम करते हैं।
- **Aggregator** (अक्सर): correlation और क्रम metadata से परिणामों को फिर से जोड़ता है।

एक splitter एक [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/) से भिन्न है, जो फ़ील्ड हटाता है और एक संदेश रखता है, और एक [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/) से, जो पूरे संदेश को कई जगहों पर कॉपी करता है। एक splitter एक से कई अलग संदेश बनाता है।

## संरचना

```mermaid
flowchart LR
    O[Order service] --> IN[(orders)]
    IN --> S[[Splitter]]
    S -->|line 1 of 3| OUT[(order-lines)]
    S -->|line 2 of 3| OUT
    S -->|line 3 of 3| OUT
    OUT --> W1[Fulfillment worker]
    OUT --> W2[Fulfillment worker]
    W1 --> R[(line-results)]
    W2 --> R
    R --> A[[Aggregator]]
    A --> C[Order confirmation]
```

तीन पंक्तियों वाला एक ऑर्डर `orders` चैनल पर आता है। splitter तीन पंक्ति संदेश प्रकाशित करता है, हर एक ऑर्डर ID, अपनी स्थिति, और तीन के कुल से चिह्नित। कई पूर्ति workers उन संदेशों के लिए प्रतिस्पर्धा करते हैं, इसलिए पंक्तियाँ समानांतर में आरक्षित होती हैं। परिणाम एक [एग्रीगेटर](../एग्रीगेटर/) को जाते हैं जो तब तक प्रतीक्षा करता है जब तक उसने ऑर्डर के तीन परिणाम न देख लिए हों, फिर एक पुष्टि बनाता है। aggregator वैकल्पिक है; अगर किसी को संयुक्त उत्तर नहीं चाहिए, तो विभाजित भाग बस आगे बहते हैं।

## उदाहरण

उदाहरण दो splitters दिखाता है। पहला ऑर्डर के लिए एक iterating splitter है, जहाँ पूरा संदेश memory में है और गिनती ज्ञात है। दूसरा एक settlement फ़ाइल के लिए एक streaming splitter है, जहाँ गिनती अंत तक अज्ञात है, इसलिए हर भाग इसके बजाय एक “अंतिम” flag ढोता है।

```typescript
export interface Envelope<T> {
  messageId: string;
  correlationId: string;
  sequence?: { position: number; size?: number; last: boolean };
  body: T;
}

interface Address { line1: string; city: string; postalCode: string; country: string }
interface OrderLine { lineNumber: number; sku: string; quantity: number; unitPriceCents: number }
interface Order {
  orderId: string;
  customerId: string;
  shipTo: Address;
  paymentReference: string;
  lines: OrderLine[];
}

// What fulfillment needs per line: the line plus a little shared context.
export interface LineFulfillmentTask {
  orderId: string;
  customerId: string;
  shipTo: Address;
  line: OrderLine;
}

export function splitOrder(message: Envelope<Order>): Envelope<LineFulfillmentTask>[] {
  const { orderId, customerId, shipTo, lines } = message.body;
  if (lines.length === 0) return [];

  return lines.map((line, index) => ({
    messageId: `${orderId}:line:${line.lineNumber}`, // deterministic, so a retried split is deduplicated downstream
    correlationId: orderId,
    sequence: { position: index + 1, size: lines.length, last: index === lines.length - 1 },
    body: { orderId, customerId, shipTo, line },
  }));
}
```

streaming splitter एक async generator उपयोग करता है। यह एक रिकॉर्ड रोके रखता है ताकि बता सके कि वर्तमान वाला अंतिम है या नहीं, जो पहले से कुल जाने बिना एक “अंतिम” flag सेट करने का तरीक़ा है।

```typescript
export interface SettlementRecord {
  transactionId: string;
  merchantId: string;
  amountCents: number;
  currency: string;
}

function parseSettlementLine(line: string): SettlementRecord {
  const [transactionId, merchantId, amount, currency] = line.split(",");
  if (!transactionId || !merchantId || !amount || !currency) {
    throw new Error(`malformed settlement line: ${line}`);
  }
  return { transactionId, merchantId, amountCents: Number.parseInt(amount, 10), currency };
}

export async function* splitSettlementFile(
  batchId: string,
  lines: AsyncIterable<string>,
): AsyncGenerator<Envelope<SettlementRecord>> {
  let pending: SettlementRecord | undefined;
  let position = 0;

  for await (const raw of lines) {
    if (raw.trim() === "" || raw.startsWith("#")) continue;
    const record = parseSettlementLine(raw);
    if (pending) yield toPart(batchId, pending, ++position, false);
    pending = record;
  }
  if (pending) yield toPart(batchId, pending, ++position, true);
}

function toPart(batchId: string, record: SettlementRecord, position: number, last: boolean): Envelope<SettlementRecord> {
  return {
    messageId: `${batchId}:${record.transactionId}`,
    correlationId: batchId,
    sequence: { position, last },
    body: record,
  };
}
```

उपयोग: ऑर्डर splitter एक संदेश handler के अंदर चलता है, और फ़ाइल splitter object storage से broker तक कभी पूरी फ़ाइल रखे बिना stream करता है।

```typescript
declare function publish(channel: string, message: Envelope<unknown>): Promise<void>;
declare function readLines(objectKey: string): AsyncIterable<string>;

export async function onOrderPlaced(message: Envelope<Order>): Promise<void> {
  const parts = splitOrder(message);
  // Publish sequentially to keep ordering simple; a retry republishes the same deterministic IDs.
  for (const part of parts) await publish("order-lines", part);
}

export async function onSettlementFileArrived(objectKey: string, batchId: string): Promise<number> {
  let count = 0;
  for await (const part of splitSettlementFile(batchId, readLines(objectKey))) {
    await publish("settlement-records", part);
    count++;
  }
  return count;
}
```

ध्यान दें कि हर पंक्ति काम में क्या कॉपी होता है: ऑर्डर ID, ग्राहक ID, और शिपिंग पता, क्योंकि पूर्ति को उनकी ज़रूरत है। भुगतान संदर्भ छोड़ दिया गया है, क्योंकि पूर्ति को उसकी ज़रूरत नहीं, और आपके कॉपी किया हर फ़ील्ड एक ऐसा फ़ील्ड है जो बासी हो सकता है या लीक हो सकता है।

## कब उपयोग करें

- एक संदेश कई तत्वों को बाँधता है जिन्हें downstream क़दमों को एक समय में एक संभालना होगा।
- तत्वों को अलग उपचार या अलग गंतव्य चाहिए, उदाहरण के लिए अलग गोदामों से ship होने वाले आइटम।
- आप तत्वों को कई उपभोक्ताओं में समानांतर में संसाधित करना चाहते हैं, या विफलताओं को अलग करना चाहते हैं ताकि एक ख़राब तत्व batch को विफल न करे।
- एक बड़ी फ़ाइल या batch आता है और उसे एक संदेश-चालित सिस्टम में क्रमिक रूप से, एक stream के रूप में, डाला जाना चाहिए।
- आप बाद में परिणामों को एक [एग्रीगेटर](../एग्रीगेटर/) से फिर से जोड़ने की योजना बनाते हैं, संभवतः एक [कंपोज़्ड मैसेज प्रोसेसर](../कंपोज़्ड-मैसेज-प्रोसेसर/) के हिस्से के रूप में।

## कब उपयोग न करें

- तत्व केवल साथ में सार्थक हैं, उदाहरण के लिए एक ledger प्रविष्टि के debit और credit पक्ष। उन्हें विभाजित करना किसी ऐसी चीज़ के आंशिक प्रसंस्करण को आमंत्रित करता है जो atomic होनी चाहिए।
- downstream सिस्टम पहले से कुशलता से batches स्वीकार करता है, जैसे एक थोक डेटाबेस insert या एक थोक API। विभाजित करना और फिर फिर से batch करना बस ओवरहेड जोड़ता है।
- संदेश केवल एक attachment के कारण बड़ा है। इसके बजाय payload को संदेश से बाहर ले जाने के लिए एक [क्लेम चेक](../क्लेम-चेक/) उपयोग करें।
- आप अप्रासंगिक फ़ील्ड गिराना चाहते हैं, कई संदेश बनाना नहीं। वह एक [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/) है।
- आप एक ही पूरे संदेश को कई जगहों पर भेजना चाहते हैं। वह एक [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/) या एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| काम की छोटी, स्वतंत्र इकाइयाँ जिन्हें अलग-अलग पुनःप्रयास किया जा सकता है | अधिक संदेश, अधिक broker भार, और अधिक प्रति-संदेश ओवरहेड |
| competing consumers के साथ समानांतर प्रसंस्करण सक्षम करता है | भागों के पार क्रम खो जाता है जब तक आप एक [रीसीक्वेंसर](../रीसीक्वेंसर/) न जोड़ें |
| विफलताएँ उन्हें पैदा करने वाले तत्व तक अलग रहती हैं | फिर से जोड़ने को correlation metadata और स्टेट वाला एक aggregator चाहिए |
| streaming विभाजन memory से बड़े इनपुट संभालते हैं | एक crash के बाद आंशिक विभाजनों को निर्धारक IDs से सुरक्षित बनाना होगा |
| हर भाग केवल अपनी ज़रूरत का संदर्भ ढोता है | कॉपी किया संदर्भ सोर्स से भटक सकता है और सावधानी से चुना जाना चाहिए |

केंद्रीय तनाव स्वतंत्रता और सुसंगतता के बीच है। विभाजन आपको समानांतरता और विफलता अलगाव देता है, लेकिन यह मूल संदेश की स्वाभाविक transaction सीमा तोड़ता है: एक बार बीस पंक्ति आइटम अलग-अलग उड़ान में हों, “ऑर्डर” केवल एक correlation ID के रूप में मौजूद है। अगर बिज़नेस को सब-या-कुछ-नहीं परिणाम चाहिए, तो आपको अधूरे समूहों का पता लगाने के लिए एक aggregator और आंशिक काम को पूर्ववत करने के लिए संभवतः एक [सागा](../सागा/) या क्षतिपूर्ति क़दम चाहिए होंगे। तब विभाजित करें जब तत्व बिज़नेस स्तर पर सच में स्वतंत्र हों, केवल इसलिए नहीं कि वे डेटा में भौतिक रूप से अलग हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा क्रम metadata लगाएँ, भले ही आज कुछ फिर से न जोड़े।** इसे बाद में जोड़ने का मतलब हर उपभोक्ता बदलना है। एक correlation ID, स्थिति, और आकार या अंतिम flag की लागत कुछ bytes है।
- **child IDs निर्धारक बनाएँ।** उन्हें parent ID और एक स्थिर तत्व key से निकालें, एक random UUID से नहीं। यह एक पुनःप्रयास किए विभाजन को दोहरे काम के बजाय हानिरहित डुप्लिकेट में बदलता है।
- **ख़ाली मामला स्पष्ट रूप से संभालें।** शून्य पंक्तियों वाला एक ऑर्डर शून्य भाग बनाता है, इसलिए “size” भागों की प्रतीक्षा करने वाला aggregator कभी नहीं चलेगा। या तो एक अकेला “ख़ाली” marker संदेश भेजें या उस संदेश के लिए एकत्रीकरण छोड़ें।
- **ख़राब तत्वों के बारे में तय करें।** एक streaming विभाजन में, एक विकृत रिकॉर्ड या तो पूरा विभाजन रद्द कर सकता है या बाकी के जारी रहते एक [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) पर route किया जा सकता है। उदाहरण throw करता है; production feeds आमतौर पर मोड़ते हैं।
- **transaction सीमा का ध्यान रखें।** अगर इनपुट का उपभोग और भागों का प्रकाशन एक transaction में नहीं, तो एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करें या replays सहने के लिए idempotent उपभोक्ताओं पर भरोसा करें।
- **रूपांतर: पदानुक्रमित विभाजन।** नेस्टेड संरचनाएँ (ऑर्डर, फिर shipment समूह, फिर पंक्तियाँ) चरणों में विभाजित की जा सकती हैं। एक correlation श्रृंखला रखें ताकि हर स्तर बारी-बारी से फिर से जोड़ा जा सके।
- **टेस्टिंग।** विभाजन आमतौर पर एक संदेश से एक सूची तक एक शुद्ध फ़ंक्शन है। इसे वैसे ही टेस्ट करें: गिनती, स्थितियाँ, अंतिम flag, कॉपी किया संदर्भ, और ख़ाली और एक-तत्व मामले।

## ज्ञात उपयोग

- अपाचे कैमल का `split` processor streaming, समानांतर प्रसंस्करण, और एक वैकल्पिक एकत्रीकरण रणनीति सपोर्ट करता है, और हर भाग पर `CamelSplitIndex`, `CamelSplitSize`, और `CamelSplitComplete` जैसे headers सेट करता है।
- स्प्रिंग इंटीग्रेशन splitters, डिफ़ॉल्ट रूप से, क्रम विवरण (correlation ID, sequence number, और sequence size headers) लागू करते हैं जिन्हें उसके aggregators और resequencers समझते हैं।
- एडब्ल्यूएस Step Functions की Map स्टेट एक इनपुट array के हर तत्व के लिए क़दमों का एक समूह चलाती है, और इसका वितरित मोड Amazon S3 में संग्रहीत बड़े datasets पर दोहरा सकता है।
- काफ़्का Streams और Apache Flink जैसे stream processors वही विचार एक `flatMap` ऑपरेशन के रूप में उजागर करते हैं जो एक रिकॉर्ड को शून्य या अधिक रिकॉर्ड में बदलता है।

## संबंधित पैटर्न

- [एग्रीगेटर](../एग्रीगेटर/): उलटा; संबंधित संदेशों को वापस एक में इकट्ठा करता है।
- [मैसेज सीक्वेंस](../मैसेज-सीक्वेंस/): परिवहन के लिए एक अकेले बड़े payload को विभाजित करता है और प्राप्तकर्ता पर उसे फिर से जोड़ता है, जबकि एक splitter काम की स्वतंत्र इकाइयाँ बनाता है।
- [कंपोज़्ड मैसेज प्रोसेसर](../कंपोज़्ड-मैसेज-प्रोसेसर/): एक संयुक्त संदेश संसाधित करने के लिए splitter, router, और aggregator संयुक्त।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): वह metadata जो भागों को उनके parent से वापस बाँधता है।
- [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/): एक पूरे संदेश को भागों में काटने के बजाय कई गंतव्यों पर कॉपी करता है।
- [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/): कई संदेश बनाने के बजाय एक संदेश को कम फ़ील्ड में घटाता है।
- [क्लेम चेक](../क्लेम-चेक/): बड़े संदेशों को विभाजित करके नहीं, payload संग्रहीत करके संभालता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): एक पुनःप्रयास किए विभाजन से डुप्लिकेट भागों को हानिरहित बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। “Splitter” पैटर्न, iterating और static splitters सहित। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Splitter”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Sequencer.html>
- Gregor Hohpe और Bobby Woolf, “Message Sequence”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSequence.html>
- Apache Camel दस्तावेज़ीकरण, “Split”। <https://camel.apache.org/components/latest/eips/split-eip.html>
- Spring Integration संदर्भ, “Splitter”। <https://docs.spring.io/spring-integration/reference/splitter.html>
- AWS दस्तावेज़ीकरण, “Map workflow state”, AWS Step Functions Developer Guide। <https://docs.aws.amazon.com/step-functions/latest/dg/state-map.html>
- Claus Ibsen और Jonathan Anstey, *Camel in Action*, दूसरा संस्करण, Manning, 2018। <https://www.manning.com/books/camel-in-action-second-edition>
- Wikipedia, “Batch processing”। <https://en.wikipedia.org/wiki/Batch_processing>
