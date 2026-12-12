---
title: मैसेज स्टोर
slug: मैसेज-स्टोर
category: enterprise-integration
kind: pattern
summary: हर संदेश की एक कॉपी, या उसके वे हिस्से जिनकी आपको परवाह है, एक केंद्रीय पूछताछ योग्य भंडार में पकड़ें, live संदेश प्रवाह को धीमा या बाँधे बिना।
aliases:
  - मैसेज स्टोर
  - संदेश भंडार
  - Message Store
  - Message Archive
  - Message Log
tags:
  - messaging
  - system-management
  - observability
  - auditing
related:
  - वायर-टैप
  - मैसेज-हिस्ट्री
  - कंट्रोल-बस
  - इवेंट-सोर्सिंग
  - डेड-लेटर-चैनल
  - गारंटीड-डिलीवरी
  - कोरिलेशन-आइडेंटिफ़ायर
  - क्लेम-चेक
---
# मैसेज स्टोर

## सारांश

एक message store एक integration समाधान से बहने वाले संदेशों का एक टिकाऊ, पूछताछ योग्य रिकॉर्ड रखता है। घटक (या एक [वायर टैप](../वायर-टैप/)) हर संदेश की एक कॉपी एक अलग चैनल पर भेजते हैं, और एक समर्पित उपभोक्ता उन कॉपियों को एक डेटाबेस में लिखता है। फिर आप live चैनलों या उन पर के घटकों को छुए बिना “ऑर्डर 4711 के साथ क्या हुआ?” या “पिछले मंगलवार हमने प्रति घंटे कितने दावे संसाधित किए?” जैसे प्रश्नों का उत्तर दे सकते हैं।

## अन्य नाम

संदेश संग्रह (Message Archive), संदेश log (Message Log)। cloud उत्पाद समान सुविधाओं को “archive”, “capture”, या “replay” भंडारण कहते हैं।

## उद्देश्य

संचालकों, auditors, और विश्लेषकों को संदेश ट्रैफ़िक पर रिपोर्ट करने के लिए एक केंद्रीय जगह दें, जबकि messaging सिस्टम स्वयं ढीला जुड़ा और क्षणिक रहे। एक चैनल पर संदेश उपभोग होते ही ग़ायब हो जाते हैं; message store वह जगह है जहाँ उनकी स्मृति रहती है।

## समस्या

एक बीमा कंपनी की कल्पना करें जो दावों को सर्विस की एक श्रृंखला से route करती है: intake, धोखाधड़ी scoring, निर्णय, और भुगतान। वे एक [message broker](https://en.wikipedia.org/wiki/Message-oriented_middleware) पर queues के ज़रिए बात करती हैं। एक ग्राहक कॉल करके कहता है कि तीन दिन पहले जमा किया दावा कभी भुगतान नहीं हुआ। सपोर्ट इंजीनियर broker console खोलता है और कुछ नहीं पाता, क्योंकि हर queue ख़ाली है। queues को ठीक ऐसा ही दिखना चाहिए: संदेश पहुँचाए, स्वीकृत, और गए।

इसलिए इंजीनियर grep करने लगता है। intake logs दिखाते हैं कि दावा आया। धोखाधड़ी scoring logs एक अलग cluster पर हैं और एक अलग पहचानकर्ता उपयोग करते हैं। निर्णय logs कल घूम गए। दो घंटे बाद, कोई खोजता है कि धोखाधड़ी scorer ने दावे को एक ऐसे स्थिति कोड के साथ भेजा जिसे निर्णयकर्ता ने चुपचाप अनदेखा किया।

वही अंतराल कहीं और भी दिखता है। वित्त प्रति क्षेत्र प्रति दिन भुगतान किए दावों की संख्या चाहता है। अनुपालन सबूत चाहता है कि भुगतान प्रोसेसर को ठीक कौन सा डेटा भेजा गया, और कब। एक आर्किटेक्ट जानना चाहता है कि एक दावा intake और भुगतान के बीच कितना माध्यिका समय बिताता है। इनमें से किसी भी प्रश्न का उत्तर एक चैनल से नहीं दिया जा सकता, क्योंकि चैनल संदेशों को केवल तब तक रखते हैं जब तक कोई उन्हें पढ़ न ले, और किसी का भी उत्तर पथ पर हर सर्विस में reporting कोड जोड़कर नहीं दिया जाना चाहिए।

## संदर्भ और प्रभावी कारक

- **चैनल डिज़ाइन से क्षणिक हैं।** एक broker जो हर संदेश हमेशा रखे वह एक डेटाबेस होगा, और एक धीमा। उपभोग किए संदेशों को चैनल छोड़ना चाहिए।
- **ढीला जुड़ाव बड़ी तस्वीर छिपाता है।** हर घटक केवल अपने inputs और outputs जानता है। कोई भी शुरू से अंत का दृश्य नहीं रखता।
- **reporting को मुख्य प्रवाह धीमा नहीं करना चाहिए।** हर handler के अंदर synchronous रूप से एक ऑडिट तालिका में लिखना latency और विफल होने का एक नया तरीक़ा जोड़ता है।
- **संदेश बड़े और संवेदनशील हो सकते हैं।** पूरे payloads संग्रहीत करना भंडारण लागत गुणा करता है और [व्यक्तिगत डेटा](https://en.wikipedia.org/wiki/Personal_data) को एक और जगह रखता है जिसे आपको सुरक्षित करना और अंततः हटाना होगा।
- **अलग प्रश्नों को अलग आकार चाहिए।** एक auditor सटीक bytes चाहता है। एक विश्लेषक कुछ indexed फ़ील्ड चाहता है। एक संचालक एक correlation पहचानकर्ता के लिए सब कुछ चाहता है।
- **भंडार को ग़लती से रिकॉर्ड का दूसरा सिस्टम नहीं बनना चाहिए।** एक बार लोग उससे पूछताछ कर सकें, तो वे उस पर सुविधाएँ बनाने लगेंगे।

## समाधान

हर दिलचस्प संदेश की एक डुप्लिकेट एक अलग चैनल पर भेजें और एक अकेले उपभोक्ता, message store, को उसे स्थायी करने दें। मूल संदेश अछूता अपने रास्ते जारी रहता है। क्योंकि कॉपी asynchronous रूप से, भेजो-और-भूल-जाओ ढंग से यात्रा करती है, भंडार में लिखना प्राथमिक प्रवाह में देरी नहीं करता।

प्रतिभागी हैं:

- **Instrumented चैनल या घटक।** या तो भेजने वाला घटक स्वयं एक कॉपी प्रकाशित करता है, या एक चैनल में डाला गया एक [वायर टैप](../वायर-टैप/) इसे पारदर्शी रूप से करता है।
- **भंडार चैनल।** एक समर्पित चैनल जो कॉपियाँ ढोता है। Hohpe और Woolf इसे [कंट्रोल बस](../कंट्रोल-बस/) का हिस्सा मानते हैं, सिस्टम का प्रबंधन पक्ष।
- **Message store उपभोक्ता।** भंडार चैनल पढ़ता है, वह निकालता है जो आपने रखने का तय किया, और उसे टिकाऊ भंडारण में लिखता है।
- **भंडारण।** एक relational तालिका, एक दस्तावेज़ डेटाबेस, एक object भंडार, या एक केवल-जोड़ने वाला log, इस आधार पर चुना कि आप उससे कैसे पूछताछ करेंगे।
- **पूछताछ और reporting interface।** dashboards, तदर्थ queries, या एक संचालक उपकरण जो एक संदेश को उसके [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) से खोजता है।

मुख्य डिज़ाइन निर्णय यह है कि क्या संग्रहीत करें। पूरा संदेश रखना आपको भंडारण और गोपनीयता जोखिम की क़ीमत पर replay और फ़ोरेंसिक विवरण देता है। केवल headers और कुछ बिज़नेस keys रखना सस्ती, तेज़ reporting देता है लेकिन payload फिर से बनाने का कोई तरीक़ा नहीं। कई टीमें एक सामान्य envelope (संदेश ID, correlation ID, चैनल, timestamp, संदेश टाइप) और payload को एक छोटी retention के साथ एक अपारदर्शी blob के रूप में संग्रहीत करती हैं, और मुट्ठी भर फ़ील्ड को indexed columns तक बढ़ाती हैं।

एक message store [मैसेज हिस्ट्री](../मैसेज-हिस्ट्री/) से अलग है। message history संदेश के अंदर यात्रा करता है और दर्ज करता है कि वह किन घटकों से गुज़रा; यह अगले घटक और अंतिम प्राप्तकर्ता की मदद करता है। एक message store प्रवाह के बाहर बैठता है और संदेशों को उनके जाने के बाद याद रखता है। दोनों अच्छी तरह जुड़ते हैं: अगर हर संदेश अपना इतिहास ढोता है, तो भंडार कई रिकॉर्ड जोड़े बिना पथ फिर से बना सकता है।

यह [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) से भी अलग है। event sourcing में, संग्रहीत इवेंट रिकॉर्ड का सिस्टम हैं और application उनसे अपनी स्टेट फिर से बनाता है। एक message store एक द्वितीयक, अवलोकनात्मक कॉपी है; अगर आप उसे हटा दें, तो बिज़नेस चलता रहेगा।

## संरचना

```mermaid
flowchart LR
    Intake[Claim intake] --> Q1[(claims.received)]
    Q1 --> WT1{Wire Tap}
    WT1 --> Fraud[Fraud scoring]
    WT1 -. copy .-> SC[(store channel)]
    Fraud --> Q2[(claims.scored)]
    Q2 --> WT2{Wire Tap}
    WT2 --> Adj[Adjudication]
    WT2 -. copy .-> SC
    SC --> MS[Message store consumer]
    MS --> DB[(Message database)]
    DB --> Ops[Operator lookup and reports]
```

हर wire tap संदेश को उसके सामान्य गंतव्य पर आगे भेजता है और एक कॉपी साझा भंडार चैनल पर भेजता है। message store उपभोक्ता उस चैनल का एकमात्र पाठक है। यह हर रिकॉर्ड डेटाबेस में लिखता है, जहाँ संचालक और रिपोर्ट उससे पूछताछ करते हैं। मुख्य पथ पर कुछ भी डेटाबेस की प्रतीक्षा नहीं करता।

## उदाहरण

application पक्ष के दो आधे हैं: एक छोटा प्रकाशक जो कॉपियाँ भेजता है, और वह उपभोक्ता जो उन्हें स्थायी करता है। broker client एक interface के पीछे अमूर्त है ताकि कोड विक्रेता-तटस्थ रहे।

```typescript
export interface Envelope<T = unknown> {
  messageId: string;
  correlationId: string;
  messageType: string;
  channel: string;
  sentAt: string; // ISO 8601
  headers: Record<string, string>;
  body: T;
}

export interface Publisher {
  publish(channel: string, message: Envelope): Promise<void>;
}

// A wire tap around a publisher: forward first, then copy without waiting.
export class TappedPublisher implements Publisher {
  constructor(
    private readonly inner: Publisher,
    private readonly storeChannel: string,
    private readonly onCopyError: (error: unknown) => void = () => {},
  ) {}

  async publish(channel: string, message: Envelope): Promise<void> {
    await this.inner.publish(channel, message);
    this.inner.publish(this.storeChannel, { ...message, channel }).catch(this.onCopyError);
  }
}
```

उपभोक्ता तय करता है कि क्या रखना है। यहाँ भंडार envelope रखता है, जो बिज़नेस keys मिल सकें उन्हें बढ़ाता है, उन फ़ील्ड को redact करता है जिन्हें रखा नहीं जाना चाहिए, और payload को एक समाप्ति तिथि के साथ संग्रहीत करता है।

```typescript
export interface StoredMessage {
  messageId: string;
  correlationId: string;
  messageType: string;
  channel: string;
  sentAt: Date;
  storedAt: Date;
  claimId: string | null;
  region: string | null;
  payload: string; // redacted JSON
  expiresAt: Date;
}

export interface MessageRepository {
  // Must be an upsert keyed by messageId so redelivered copies do not duplicate rows.
  upsert(record: StoredMessage): Promise<void>;
  findByCorrelationId(correlationId: string): Promise<StoredMessage[]>;
}

const REDACTED_FIELDS = new Set(["bankAccount", "dateOfBirth", "nationalId"]);
const PAYLOAD_RETENTION_DAYS = 90;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) =>
        REDACTED_FIELDS.has(key) ? [key, "[redacted]"] : [key, redact(inner)],
      ),
    );
  }
  return value;
}

function readString(body: unknown, key: string): string | null {
  if (body !== null && typeof body === "object" && key in body) {
    const value = (body as Record<string, unknown>)[key];
    return typeof value === "string" ? value : null;
  }
  return null;
}

export class MessageStoreConsumer {
  constructor(
    private readonly repository: MessageRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async handle(message: Envelope): Promise<void> {
    const storedAt = this.now();
    const expiresAt = new Date(storedAt.getTime() + PAYLOAD_RETENTION_DAYS * 86_400_000);

    await this.repository.upsert({
      messageId: message.messageId,
      correlationId: message.correlationId,
      messageType: message.messageType,
      channel: message.channel,
      sentAt: new Date(message.sentAt),
      storedAt,
      claimId: readString(message.body, "claimId"),
      region: readString(message.body, "region"),
      payload: JSON.stringify(redact(message.body)),
      expiresAt,
    });
  }
}
```

उपयोग टुकड़ों को जोड़ता है। intake टैप किए प्रकाशक के ज़रिए प्रकाशित करता है, और एक सपोर्ट उपकरण भंडार से एक दावे की पूरी कहानी पूछता है।

```typescript
declare const brokerPublisher: Publisher;
declare const repository: MessageRepository;

const publisher = new TappedPublisher(brokerPublisher, "ops.message-store", (error) =>
  console.warn("message store copy failed", error),
);

await publisher.publish("claims.received", {
  messageId: crypto.randomUUID(),
  correlationId: "claim-4711",
  messageType: "ClaimReceived",
  channel: "claims.received",
  sentAt: new Date().toISOString(),
  headers: { source: "web-intake" },
  body: { claimId: "4711", region: "midwest", amountCents: 182_500, bankAccount: "DE89..." },
});

async function traceClaim(claimId: string): Promise<string[]> {
  const records = await repository.findByCorrelationId(`claim-${claimId}`);
  return records
    .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime())
    .map((r) => `${r.sentAt.toISOString()} ${r.channel} ${r.messageType}`);
}
```

ध्यान दें कि कॉपी केवल वास्तविक प्रकाशन सफल होने के बाद भेजी जाती है, इसलिए भंडार कभी ऐसा संदेश दर्ज नहीं करता जो वास्तव में भेजा नहीं गया। कॉपी की स्वयं प्रतीक्षा नहीं की जाती, इसलिए एक धीमा भंडार चैनल intake को धीमा नहीं कर सकता। संदेश ID से keyed upsert उपभोक्ता को [idempotent](https://en.wikipedia.org/wiki/Idempotence) बनाता है, जो मायने रखता है क्योंकि अधिकांश brokers कम से कम एक बार पहुँचाते हैं।

## कब उपयोग करें

- संचालकों को नियमित रूप से कई asynchronous hops के पार एक बिज़नेस ट्रांज़ैक्शन का पता लगाना होता है।
- आपको एक साझेदार, नियामक, या भुगतान प्रोसेसर को भेजे या उससे प्राप्त का एक [audit trail](https://en.wikipedia.org/wiki/Audit_trail) रखना होगा।
- आप हर सर्विस को instrument किए बिना प्रति संदेश टाइप throughput, latency, और मात्रा रिपोर्ट चाहते हैं।
- आपको एक बग के बाद पिछले संदेशों की एक खिड़की को एक ठीक किए या नए उपभोक्ता में replay करना है।
- कई टीमें एक पथ के घटकों की मालिक हैं और कोई एक सर्विस शुरू से अंत का दृश्य नहीं दे सकती।

## कब उपयोग न करें

- आपका प्लेटफ़ॉर्म पहले से संदेशों को एक replay योग्य log में रखता है (उदाहरण के लिए, एक लंबी-retention Kafka topic) और उसकी retention और पूछताछ उपकरण आपकी ज़रूरतें पूरी करते हैं।
- संदेश रिकॉर्ड का सिस्टम हैं। तब आप अपने डिज़ाइन नियमों के साथ [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) चाहते हैं, एक अवलोकनात्मक कॉपी नहीं।
- distributed tracing और संरचित logs पहले से latency और पथों के बारे में आपके प्रश्नों का उत्तर देते हैं, और किसी को payloads की ज़रूरत नहीं।
- संदेश मात्रा विशाल है और payloads बड़े हैं, जबकि आप जो प्रश्न पूछते हैं वे सांख्यिकीय हैं। इसके बजाय metrics भेजें।
- payloads में ऐसा डेटा है जिसे रखने की आपको अनुमति नहीं, और आप विश्वसनीय रूप से redact नहीं कर सकते।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक जगह शुरू से अंत की दृश्यता, correlation पहचानकर्ता से keyed | टैप किए चैनलों पर संदेश ट्रैफ़िक दोगुना करता है |
| कॉपियाँ asynchronous रूप से भेजे जाने पर मुख्य प्रवाह धीमा नहीं करता | भंडार पीछे रह सकता है या कॉपियाँ चूक सकता है, इसलिए यह एक पूर्ण रिकॉर्ड नहीं |
| निर्माताओं या उपभोक्ताओं को छुए बिना ऑडिट, रिपोर्ट, और replay सक्षम करता है | मात्रा और retention के साथ भंडारण लागत बढ़ती है |
| reporting को परिचालन सिस्टम से अलग करता है | संवेदनशील डेटा को केंद्रित करता है, सुरक्षा और [data retention](https://en.wikipedia.org/wiki/Data_retention) दायित्व बढ़ाते हुए |
| wire taps के ज़रिए उन घटकों के साथ काम करता है जिन्हें आप संशोधित नहीं कर सकते | टीमों को एक द्वितीयक कॉपी पर बिज़नेस सुविधाएँ बनाने को लुभाता है |

केंद्रीय तनाव पूर्णता और स्वतंत्रता के बीच है। एक भेजो-और-भूल-जाओ कॉपी भंडार को live सिस्टम को नुक़सान पहुँचाने से रोकती है, लेकिन इसका मतलब है भंडार कभी-कभी एक संदेश चूक सकता है। कॉपी को मूल भेजने के साथ ट्रांज़ैक्शनल बनाना पूर्णता की गारंटी देता है, लेकिन मुख्य पथ को भंडार की उपलब्धता से बाँधता है। अधिकांश टीमें स्वतंत्रता चुनती हैं और एक छोटा, निगरानी वाला अंतराल स्वीकार करती हैं; विनियमित audit trails को कभी इसका उलटा चाहिए, और तब [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) जैसा एक पैटर्न उसे पाने का ईमानदार तरीक़ा है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **schema पहले से तय करें।** एक सामान्य envelope तालिका और कुछ बढ़ाई गई बिज़नेस keys अधिकांश ज़रूरतें पूरी करती हैं। हर संदेश टाइप को relational रूप से मॉडल करने की कोशिश न करें।
- **correlation पहचानकर्ता और समय से index करें।** वे दो lookups अधिकांश संचालक प्रश्नों को कवर करते हैं।
- **retention और हटाने की योजना बनाएँ।** payloads पर एक समाप्ति सेट करें, पुराने partitions गिराएँ या संग्रहीत करें, और सुनिश्चित करें कि [General Data Protection Regulation](https://en.wikipedia.org/wiki/General_Data_Protection_Regulation) जैसे नियमों के तहत एक डेटा-विषय हटाने का अनुरोध भंडार तक भी पहुँचे।
- **उपभोक्ता को idempotent बनाएँ।** फिर से पहुँचाई गई कॉपियाँ सामान्य हैं। संदेश ID से upsert करें।
- **अंतराल पर नज़र रखें।** मुख्य चैनलों पर संदेश और भंडार में पंक्तियाँ गिनें; जब वे अलग हों तो alert करें।
- **बड़े payloads।** [क्लेम चेक](../क्लेम-चेक/) की भावना में body के बजाय एक संदर्भ संग्रहीत करें, और body को सस्ते object भंडारण में रखें।
- **इसे केवल-पढ़ने योग्य रखें।** अगर कोई भंडार से व्यवहार चलाना चाहता है, तो यह संकेत है कि उन्हें एक उचित इवेंट stream या अपने अनुबंध वाली एक अलग सर्विस चाहिए।
- **टेस्टिंग।** उपभोक्ता को डुप्लिकेट, विकृत, और क्रम से बाहर कॉपियाँ दें, और assert करें कि संग्रहीत पंक्तियाँ सही रहें।

## ज्ञात उपयोग

- स्प्रिंग इंटीग्रेशन in-memory और JDBC (Java Database Connectivity) कार्यान्वयनों के साथ एक `MessageStore` अमूर्तता परिभाषित करता है, aggregators और claim checks जैसे stateful घटकों द्वारा उपयोग की जाती है।
- अमेज़न EventBridge एक event bus से इवेंट संग्रहीत कर सकता है और उन्हें बाद में replay कर सकता है।
- एज़्योर Event Hubs Capture बाद के प्रसंस्करण के लिए streaming डेटा को Azure Blob Storage या Azure Data Lake Storage में लिखता है।
- काफ़्का Connect sink connectors, जैसे Confluent का Amazon S3 sink, आमतौर पर दीर्घकालिक retention और विश्लेषण के लिए topic सामग्री को object भंडारण में स्थायी करने के लिए उपयोग होते हैं।
- अपाचे कैमल का Wire Tap enterprise integration पैटर्न एक archive route को संदेशों की कॉपियाँ देने का एक आम तरीक़ा है।

## संबंधित पैटर्न

- [वायर टैप](../वायर-टैप/): घटकों को बदले बिना भंडार चैनल पर कॉपियाँ पाने का सामान्य तरीक़ा।
- [मैसेज हिस्ट्री](../मैसेज-हिस्ट्री/): संदेश के अंदर पथ दर्ज करता है; भंडार प्रवाह के बाहर संदेश दर्ज करता है।
- [कंट्रोल बस](../कंट्रोल-बस/): प्रबंधन चैनल परिवार जिसका भंडार चैनल हिस्सा है।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): एक अवलोकनात्मक कॉपी के बजाय सत्य के स्रोत के रूप में संग्रहीत इवेंट।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): कार्रवाई के लिए अपहुँचाने योग्य संदेश रखता है; एक message store वह जगह है जहाँ आप उन्हें लंबे समय तक संग्रहीत करते हैं।
- [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/): पहुँचाए जाने तक संदेश स्थायी करता है, फिर उन्हें भूल जाता है; भंडार डिलीवरी के बाद याद रखता है।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): वह key जो संग्रहीत संदेशों के ढेर को एक पता लगाने योग्य कहानी में बदलती है।
- [क्लेम चेक](../क्लेम-चेक/): बड़े payloads को भंडार और चैनल से बाहर रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Message Store”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageStore.html>
- Gregor Hohpe और Bobby Woolf, “Wire Tap”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/WireTap.html>
- Spring Integration संदर्भ, “Message Store”। <https://docs.spring.io/spring-integration/reference/message-store.html>
- Amazon Web Services, “Archiving and replaying events in Amazon EventBridge”, Amazon EventBridge User Guide। <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-archive.html>
- Microsoft, “Capture Streaming Events”, Azure Event Hubs दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/event-hubs/event-hubs-capture-overview>
- Confluent दस्तावेज़ीकरण, “Amazon S3 Sink Connector for Confluent Platform”। <https://docs.confluent.io/kafka-connectors/s3-sink/current/overview.html>
- Martin Fowler, “Event Sourcing”, martinfowler.com, 2005। <https://martinfowler.com/eaaDev/EventSourcing.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। <https://dataintensive.net/>
