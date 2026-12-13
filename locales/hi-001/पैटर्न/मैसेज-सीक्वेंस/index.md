---
title: मैसेज सीक्वेंस
slug: मैसेज-सीक्वेंस
category: enterprise-integration
kind: pattern
summary: एक बड़े तार्किक payload को संदेशों की एक क्रमांकित श्रृंखला के रूप में भेजें जिसे प्राप्तकर्ता पहचान, क्रमबद्ध, और फिर से जोड़ सके।
aliases:
  - मैसेज सीक्वेंस
  - संदेश अनुक्रम
  - Message Sequence
  - Message Group
  - Chunked Message
tags:
  - messaging
  - integration
  - large-payloads
  - ordering
related:
  - स्प्लिटर
  - एग्रीगेटर
  - रीसीक्वेंसर
  - क्लेम-चेक
  - कोरिलेशन-आइडेंटिफ़ायर
  - मैसेज
  - आइडेम्पोटेंट-रिसीवर
  - सीक्वेंशियल-कॉन्वॉय
---
# मैसेज सीक्वेंस

## सारांश

एक Message Sequence डेटा के एक तार्किक टुकड़े को एक messaging सिस्टम के पार कई भौतिक संदेशों के रूप में ढोता है। हर संदेश पूरे समूह द्वारा साझा एक sequence identifier, समूह के भीतर अपनी स्थिति, और या तो कुल गिनती या एक अंत चिह्न ढोता है। प्राप्तकर्ता उन तीन फ़ील्ड से बताता है कि उसके पास हर हिस्सा कब है, उन्हें क्रम में रखता है, और मूल payload फिर से बनाता है।

## अन्य नाम

संदेश समूह (Message Group, Java Message Service (JMS) properties और कई brokers द्वारा उपयोग किया शब्द), खंडित संदेश (Chunked Message), बहु-भाग संदेश (Multi-part Message)।

## उद्देश्य

ऐसे डेटा को ले जाएँ जो एक अकेले संदेश के लिए बहुत बड़ा, या बहुत स्वाभाविक रूप से क्रमिक, है, जबकि हर हिस्से पर पर्याप्त metadata रखें कि प्राप्तकर्ता हिस्सों को एक इकाई मान सके और पहचान सके कि कब कुछ लापता है।

## समस्या

मान लीजिए एक गोदाम सिस्टम एक pricing सर्विस को एक रात्रिकालीन स्टॉक snapshot प्रकाशित करता है: 400,000 पंक्तियाँ, JSON के रूप में लगभग 60 MB। आपका broker संदेशों को लगभग एक megabyte पर सीमित करता है, और जहाँ सीमा कॉन्फ़िगर योग्य है वहाँ भी, विशाल संदेश brokers को धीमा करते हैं, हर hop पर memory उपभोग करते हैं, और एक अकेली नेटवर्क अड़चन को एक पूर्ण पुनः भेजने में बदल देते हैं।

स्पष्ट क़दम snapshot को 200-पंक्ति टुकड़ों में काटना और हर एक को अपने संदेश के रूप में भेजना है। अब pricing सर्विस टुकड़ों की एक stream प्राप्त करती है, बिना किसी अंदाज़े के कि वे किस रात के हैं, क्या वे क्रम में आए, या क्या उसके पास सभी हैं। अगर यह टुकड़े आते ही क़ीमतें फिर से तय करती है, तो यह आधे snapshot पर कार्य कर सकती है। अगर दो रातों के snapshots अतिव्यापी हैं क्योंकि कल का run देर से हुआ, तो दोनों के टुकड़े आपस में मिल जाते हैं। अगर 2,000 में से टुकड़ा 1,412 खो जाता है या एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर पहुँचता है, तो कुछ भी प्राप्तकर्ता को प्रतीक्षा करने या हार मानने को नहीं बताता।

Messaging सिस्टम जानबूझकर हर संदेश को स्वतंत्र मानते हैं, जो scaling के लिए बढ़िया है और ऐसे डेटा के लिए भयानक जो केवल समग्र रूप में अर्थ रखता है। आपको एक परिपाटी चाहिए जो स्वतंत्र संदेशों के ऊपर “समग्र” को पुनर्स्थापित करे।

## संदर्भ और प्रभावी कारक

- **आकार सीमाएँ वास्तविक हैं।** brokers, queues, और HTTP gateways सभी अधिकतम संदेश आकार लगाते हैं, और प्रदर्शन कठोर सीमा से काफ़ी पहले गिरता है।
- **संदेश डिफ़ॉल्ट रूप से स्वतंत्र हैं।** brokers उन्हें क्रम से बाहर, अलग उपभोक्ताओं को, या एक से अधिक बार पहुँचा सकते हैं।
- **आंशिक डेटा ख़तरनाक हो सकता है।** एक क़ीमत सूची या एक वेतन फ़ाइल के 70 प्रतिशत पर कार्य करना अक्सर उसमें से किसी पर भी कार्य न करने से बदतर है।
- **प्राप्तकर्ता को जानना होगा कि वह कब पूरा है।** एक गिनती या एक अंत चिह्न के बिना, “अभी और संदेश नहीं” “कभी और संदेश नहीं” से अलग नहीं बताया जा सकता।
- **पुनः प्रसारण सस्ता होना चाहिए।** एक हिस्सा खोने के लिए पूरा payload फिर से भेजना ज़रूरी नहीं होना चाहिए।
- **स्टेट की एक लागत है।** प्राप्तकर्ता को समूह पूरा होने तक हिस्सों को buffer करना होगा, जिसका मतलब है memory, भंडारण, और कभी पूरे न होने वाले समूहों की सफ़ाई।

## समाधान

समूह के हर संदेश को metadata के तीन टुकड़ों से टैग करें, आमतौर पर body के बजाय headers में:

- **Sequence identifier**: एक तार्किक payload के हर हिस्से द्वारा साझा एक अद्वितीय मान, जैसे एक UUID या एक बिज़नेस key और एक run टाइमस्टैम्प।
- **स्थिति**: समूह के भीतर हिस्से का index (0-आधारित या 1-आधारित; एक चुनें और दस्तावेज़ित करें)।
- **आकार या अंत संकेतक**: या तो हर संदेश पर कुल हिस्सा गिनती, या अंतिम संदेश पर एक flag जो कहता है “यह अंत है”। कुल गिनती के साथ काम करना आसान है, क्योंकि प्राप्तकर्ता किसी भी क्षण पूर्णता जाँच सकता है; एक अंत flag भेजने वाले को लंबाई पहले से जाने बिना stream करने देता है।

प्रतिभागी हैं:

- **भेजने वाला**: payload को हिस्सों में काटता है, sequence metadata लगाता है, और हर हिस्सा एक ही चैनल पर भेजता है।
- **चैनल**: हिस्से पहुँचाता है, संभवतः क्रम से बाहर या एक से अधिक बार।
- **प्राप्तकर्ता (पुनः संयोजक)**: हिस्सों को sequence identifier से समूहबद्ध करता है, उन्हें स्थिति से संग्रहीत करता है, डुप्लिकेट अनदेखा करता है, और हर स्थिति मौजूद होने पर फिर से जोड़ा payload जारी करता है। यह एक समय-सीमा भी लागू करता है ताकि अधूरे समूह हमेशा के लिए न रहें।

प्राप्तकर्ता पक्ष एक विशेषीकृत [एग्रीगेटर](../एग्रीगेटर/) है जिसका पूर्णता नियम है “सभी स्थितियाँ 0 से n-1 मौजूद हैं”। अगर payload को क्रम में संसाधित होना है लेकिन समग्र रूप में नहीं, तो प्राप्तकर्ता इसके बजाय एक [रीसीक्वेंसर](../रीसीक्वेंसर/) के रूप में कार्य कर सकता है, अंतराल बंद होते ही हिस्सों को क्रम में जारी करते हुए।

## संरचना

```mermaid
sequenceDiagram
    participant S as Sender
    participant C as Channel
    participant R as Reassembler
    participant H as Handler
    S->>C: part 0 of 3 (seq=snap-42)
    S->>C: part 2 of 3 (seq=snap-42)
    S->>C: part 1 of 3 (seq=snap-42)
    C->>R: part 0
    C->>R: part 2
    Note over R: buffer, wait for gap at position 1
    C->>R: part 1
    Note over R: all 3 positions present
    R->>H: reassembled payload
```

भेजने वाला हिस्सों को क्रम में भेजता है, लेकिन चैनल उनका क्रम बदल सकता है। पुनः संयोजक अपने buffer को sequence identifier से key करता है, हर हिस्से को उसकी स्थिति में रखता है, और पूरा payload बिज़नेस handler को केवल तब सौंपता है जब गिनती मेल खाती है। एक अलग sequence identifier के हिस्से एक अलग buffer में जाते हैं, इसलिए अतिव्यापी runs एक-दूसरे को दूषित नहीं कर सकते।

## उदाहरण

एक गोदाम अपना स्टॉक snapshot टुकड़ों में प्रकाशित करता है; pricing सर्विस उसे फिर से जोड़ती है। भेजने वाला headers लगाता है, प्राप्तकर्ता डुप्लिकेट, क्रम से बाहर आगमन, और अधूरे समूहों की समाप्ति संभालता है।

```typescript
import { randomUUID } from "node:crypto";

interface SequenceHeaders {
  sequenceId: string;
  position: number; // 0-based
  size: number;     // total parts in this sequence
}

interface Envelope<T> {
  headers: SequenceHeaders & { messageId: string; sentAt: string };
  body: T;
}

interface StockRow { sku: string; warehouse: string; onHand: number }

interface Publisher {
  publish(channel: string, message: Envelope<StockRow[]>): Promise<void>;
}

export async function publishSnapshot(
  publisher: Publisher,
  rows: StockRow[],
  chunkSize = 200,
): Promise<string> {
  const sequenceId = `snapshot-${new Date().toISOString().slice(0, 10)}-${randomUUID()}`;
  const size = Math.max(1, Math.ceil(rows.length / chunkSize));
  for (let position = 0; position < size; position++) {
    const body = rows.slice(position * chunkSize, (position + 1) * chunkSize);
    await publisher.publish("inventory.snapshots", {
      headers: { sequenceId, position, size, messageId: randomUUID(), sentAt: new Date().toISOString() },
      body,
    });
  }
  return sequenceId;
}
```

पुनः संयोजक प्रति sequence एक buffer रखता है। production में आप इस स्टेट को एक डेटाबेस या एक key-value भंडार में रखेंगे ताकि एक restart आधे-प्राप्त sequences न खोए; एक इन-मेमोरी map उदाहरण को छोटा रखता है।

```typescript
interface PartialSequence<T> {
  size: number;
  parts: Map<number, T>;
  firstSeenAt: number;
}

export class SequenceReassembler<T> {
  private readonly pending = new Map<string, PartialSequence<T>>();
  private readonly completed = new Set<string>(); // guards against late duplicates

  constructor(
    private readonly onComplete: (sequenceId: string, parts: T[]) => Promise<void>,
    private readonly onAbandoned: (sequenceId: string, received: number, size: number) => void,
    private readonly maxAgeMs = 15 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async accept(message: Envelope<T>): Promise<void> {
    const { sequenceId, position, size } = message.headers;
    if (this.completed.has(sequenceId)) return; // redelivery after completion
    if (!Number.isInteger(position) || position < 0 || position >= size) {
      throw new Error(`Invalid position ${position} for sequence ${sequenceId} of size ${size}`);
    }

    let seq = this.pending.get(sequenceId);
    if (!seq) {
      seq = { size, parts: new Map(), firstSeenAt: this.now() };
      this.pending.set(sequenceId, seq);
    } else if (seq.size !== size) {
      throw new Error(`Inconsistent size for sequence ${sequenceId}: ${seq.size} vs ${size}`);
    }

    if (!seq.parts.has(position)) seq.parts.set(position, message.body); // duplicates are ignored

    if (seq.parts.size === seq.size) {
      const ordered = Array.from({ length: seq.size }, (_, i) => seq.parts.get(i)!);
      this.pending.delete(sequenceId);
      this.completed.add(sequenceId);
      await this.onComplete(sequenceId, ordered);
    }
  }

  sweepExpired(): void {
    const cutoff = this.now() - this.maxAgeMs;
    for (const [id, seq] of this.pending) {
      if (seq.firstSeenAt < cutoff) {
        this.pending.delete(id);
        this.onAbandoned(id, seq.parts.size, seq.size);
      }
    }
  }
}

// Usage in the pricing service
const reassembler = new SequenceReassembler<StockRow[]>(
  async (sequenceId, chunks) => {
    const rows = chunks.flat();
    await repriceFromSnapshot(rows); // runs only on a complete snapshot
    console.info(`Repriced from ${sequenceId}: ${rows.length} rows`);
  },
  (sequenceId, received, size) =>
    console.error(`Abandoned ${sequenceId}: ${received}/${size} parts after timeout`),
);

setInterval(() => reassembler.sweepExpired(), 60_000);
subscribe("inventory.snapshots", (message: Envelope<StockRow[]>) => reassembler.accept(message));

declare function repriceFromSnapshot(rows: StockRow[]): Promise<void>;
declare function subscribe<T>(channel: string, handler: (message: T) => Promise<void>): void;
```

तीन विवरण मायने रखते हैं। आकार हर हिस्से पर यात्रा करता है, इसलिए प्राप्तकर्ता पूर्णता का निर्णय कर सकता है चाहे कोई भी हिस्सा पहले आए। डुप्लिकेट हिस्से स्थिति से गिराए जाते हैं, जो पुनः डिलीवरी को हानिरहित बनाता है (एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) जैसा ही विचार)। और sweeper “एक हिस्सा कभी नहीं आया” को एक चुपचाप memory leak के बजाय एक स्पष्ट, लॉग किए इवेंट में बदल देता है।

## कब उपयोग करें

- एक payload broker की संदेश आकार सीमा से अधिक है, या throughput को नुक़सान पहुँचाने के लिए पर्याप्त बड़ा है, और आप उसे कहीं और संग्रहीत नहीं कर सकते या नहीं करना चाहते।
- डेटा क्रमिक रूप से बनता है (एक लंबा query परिणाम, blocks में पढ़ी एक फ़ाइल) और आप उसके पूरा होने से पहले भेजना शुरू करना चाहते हैं।
- प्राप्तकर्ता को केवल एक पूर्ण समूह पर कार्य करना होगा, जैसे एक पूर्ण क़ीमत सूची, एक वेतन batch, या एक पूर्ण मिलान फ़ाइल।
- आपको सस्ता आंशिक पुनः प्रसारण चाहिए: एक टुकड़ा खोने की लागत एक टुकड़ा होनी चाहिए।
- कई संदेश एक तार्किक समूह बनाते हैं जिसे एक उपभोक्ता द्वारा क्रम में संभाला जाना चाहिए, और आपका broker group या session अर्थ सपोर्ट करता है।

## कब उपयोग न करें

- payload blob storage में रह सकता है और एक संदर्भ के रूप में यात्रा कर सकता है। एक [क्लेम चेक](../क्लेम-चेक/) आमतौर पर टुकड़े करने और फिर से जोड़ने से सरल है।
- हिस्से अपने आप में सार्थक हैं। अगर हर ऑर्डर पंक्ति स्वतंत्र रूप से संसाधित हो सकती है, तो एक [स्प्लिटर](../स्प्लिटर/) उपयोग करें और हर संदेश को अकेला खड़ा रहने दें, बिना पुनः संयोजन क़दम के।
- डेटा बिना स्वाभाविक अंत की एक निरंतर stream है। इसे इवेंट की एक stream मानें, ऐसा sequence नहीं जिसके पूरा होने की आप प्रतीक्षा करें।
- उपभोक्ता group affinity के बिना [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के रूप में scale किए गए हैं, और आपके पास आंशिक sequences के लिए कोई साझा भंडार नहीं। हिस्से उन इंस्टेंस में बिखर जाएँगे जो एक-दूसरे के buffers नहीं देख सकते।
- प्राप्तकर्ता स्टेट रखने का ख़र्च नहीं उठा सकता, उदाहरण के लिए कड़ी memory सीमाओं वाला एक stateless फ़ंक्शन।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बाहरी भंडारण के बिना broker आकार सीमाओं के भीतर काम करता है | प्राप्तकर्ता को आंशिक sequences के लिए स्टेट रखना होगा |
| खोए या विफल हिस्से व्यक्तिगत रूप से फिर से भेजे जा सकते हैं | एक timeout नीति और अधूरे समूहों के लिए प्रबंधन चाहिए |
| प्राप्तकर्ता कार्य करने से पहले पूर्णता सत्यापित कर सकता है | क्रम और पूर्णता लॉजिक को सूक्ष्म रूप से ग़लत करना आसान है |
| भेजने वाला अपना पूरा आकार जाने बिना डेटा stream कर सकता है (एक अंत चिह्न के साथ) | अकेला एक अंत चिह्न कुल गिनती से अंतराल पहचान को कठिन बनाता है |
| brokers में group अर्थ सभी हिस्सों को एक उपभोक्ता तक route कर सकते हैं | group affinity competing consumers की समानांतरता घटाती है |

केंद्रीय तनाव संदेशों को छोटा रखने और डेटा को समग्र रखने के बीच है। आपका जोड़ा हर टुकड़ा एक और संदेश है जिसमें देरी, दोहराव, या हानि हो सकती है, और प्राप्तकर्ता उसकी क़ीमत स्टेट और timeouts से चुकाता है। अगर टुकड़े करने का एकमात्र कारण आकार है, तो एक claim check आमतौर पर जीतता है। एक Message Sequence की ओर तब हाथ बढ़ाएँ जब डेटा वास्तव में हिस्सों में बनता हो, जब messaging सिस्टम के बाहर भंडारण विकल्प न हो, या जब आपको broker से एक group को साथ रखवाना हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक अंत flag से कुल गिनती को प्राथमिकता दें।** केवल एक अंत flag के साथ, प्राप्तकर्ता कुल केवल अंतिम हिस्से के आने के बाद जानता है, और अगर वह जल्दी आया तो प्रतीक्षा करते रहना होगा। अगर आप stream करते हैं और गिनती पहले से नहीं जान सकते, तो अंतिम स्थिति के साथ अंत flag भेजें ताकि प्राप्तकर्ता फिर भी अंतराल जाँच सके।
- **sequence identifier को प्रति run अद्वितीय बनाएँ।** “inventory-snapshot” एक आइडेंटिफ़ायर नहीं; “inventory-snapshot-2026-12-11-<uuid>” है। पुनः उपयोग किए आइडेंटिफ़ायर runs को मिला देते हैं।
- **आंशिक स्टेट स्थायी रखें।** अगर प्राप्तकर्ता restart होता है, तो एक इन-मेमोरी buffer हर आंशिक sequence खो देता है। हिस्सों को sequence और स्थिति से keyed एक डेटाबेस टेबल में संग्रहीत करें, या ऐसी broker सुविधाएँ उपयोग करें जो groups को अक्षुण्ण रखें।
- **तय करें कि एक अधूरे sequence का क्या मतलब है।** छोड़ें और alert करें, भेजने वाले से लापता स्थितियाँ फिर से भेजने को कहें, या जो आपके पास है उसे संसाधित करें और उसे आंशिक चिह्नित करें। चुनाव लिखें।
- **जहाँ मौजूद हो broker group सपोर्ट उपयोग करें।** जो brokers एक ही group key वाले सभी संदेशों को एक उपभोक्ता तक route करते हैं, वे अंतर-इंस्टेंस buffering समस्या हटाते हैं, समानांतरता की क़ीमत पर।
- **संगति सत्यापित करें।** उस हिस्से को अस्वीकार करें जिसका आकार पहले से प्राप्त हिस्सों से असहमत है; इसका आमतौर पर मतलब है कि दो runs एक आइडेंटिफ़ायर साझा करते हैं।
- **फेंटे गए, डुप्लिकेट, और लापता हिस्सों के साथ टेस्ट करें।** एक property-आधारित टेस्ट जो डिलीवरी क्रम बदलता है, अधिकांश पुनः संयोजन बग पकड़ता है।

## ज्ञात उपयोग

- जेएमएस विनिर्देश एक message group और उसमें एक संदेश की स्थिति पहचानने के लिए वैकल्पिक properties `JMSXGroupID` और `JMSXGroupSeq` परिभाषित करता है, और Apache ActiveMQ जैसे brokers एक group के सभी संदेशों को एक ही उपभोक्ता तक भेजने के लिए group ID उपयोग करते हैं।
- एज़्योर सर्विस बस sessions संबंधित संदेशों को एक session ID के अंतर्गत समूहबद्ध करते हैं और उन्हें एक अकेले प्राप्तकर्ता को क्रम में पहुँचाते हैं।
- अमेज़न SQS FIFO queues एक group में संदेशों को क्रमबद्ध और एक-एक करके संसाधित रखने के लिए एक message group ID उपयोग करती हैं।
- अपाचे कैमल और स्प्रिंग इंटीग्रेशन दोनों एक संदेश को विभाजित करते समय sequence headers सेट करते हैं (उदाहरण के लिए Camel की `CamelSplitIndex` और `CamelSplitSize` exchange properties, Spring Integration के `sequenceNumber` और `sequenceSize` headers) ताकि एक downstream aggregator समूह को फिर से जोड़ सके।
- नेटवर्क protocols वही विचार निचले स्तर पर उपयोग करते हैं: [IP fragmentation](https://en.wikipedia.org/wiki/IP_fragmentation) एक आइडेंटिफ़ायर, offset, और more-fragments flag ढोता है, और TCP हर byte को क्रमांकित करता है ताकि प्राप्तकर्ता क्रम बदल सके और अंतराल पहचान सके।

## संबंधित पैटर्न

- [स्प्लिटर](../स्प्लिटर/): एक संयुक्त संदेश को स्वतंत्र संदेशों में तोड़ता है; एक sequence एक payload को आश्रित हिस्सों में तोड़ता है।
- [एग्रीगेटर](../एग्रीगेटर/): संबंधित संदेशों को जोड़ने का सामान्य पैटर्न; एक sequence पुनः संयोजक एक स्थितिगत पूर्णता नियम वाला aggregator है।
- [रीसीक्वेंसर](../रीसीक्वेंसर/): पूरे समूह की प्रतीक्षा किए बिना एक stream में क्रम पुनर्स्थापित करता है।
- [क्लेम चेक](../क्लेम-चेक/): बड़े payloads के लिए सामान्य विकल्प, डेटा संग्रहीत करना और एक संदर्भ भेजना।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): एक उत्तर को उसके अनुरोध से जोड़ता है; sequence identifier हिस्सों के लिए समान जोड़ने की भूमिका निभाता है।
- [मैसेज](../मैसेज/): वह इकाई जिसमें एक sequence एक payload को फैलाता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): फिर से पहुँचाए हिस्सों को हानिरहित बनाता है।
- [सीक्वेंशियल कॉन्वॉय](../सीक्वेंशियल-कॉन्वॉय/): असंबंधित groups के पार scale करते हुए भी संबंधित संदेशों को क्रम में संसाधित करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> वह पुस्तक जो पैटर्न को नाम देती है।
- Gregor Hohpe, “Message Sequence”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSequence.html>
- Gregor Hohpe, “Aggregator”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Aggregator.html>
- Jakarta Messaging 3.1 विनिर्देश, Eclipse Foundation। `JMSXGroupID` और `JMSXGroupSeq` properties परिभाषित करता है। <https://jakarta.ee/specifications/messaging/3.1/>
- Microsoft, “Message sessions”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- Amazon Web Services, “Amazon SQS FIFO queues”, Amazon SQS Developer Guide। <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues.html>
- Microsoft, “Sequential Convoy pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 11 message brokers में क्रम और विभाजन कवर करता है।
- Wikipedia, “Enterprise Integration Patterns”। <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
