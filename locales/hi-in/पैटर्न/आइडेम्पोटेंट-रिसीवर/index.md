---
title: आइडेम्पोटेंट रिसीवर
slug: आइडेम्पोटेंट-रिसीवर
category: enterprise-integration
kind: pattern
summary: एक संदेश प्राप्तकर्ता को ऐसे डिज़ाइन करें कि एक ही संदेश को दो बार संसाधित करने का प्रभाव उसे एक बार संसाधित करने जैसा हो।
aliases:
  - आइडेम्पोटेंट रिसीवर
  - अपरिवर्ती प्राप्तकर्ता
  - Idempotent Receiver
  - Idempotent Consumer
  - Deduplicating consumer
tags:
  - messaging
  - idempotence
  - reliability
  - integration
related:
  - आइडेम्पोटेंसी-की
  - गारंटीड-डिलीवरी
  - डेड-लेटर-चैनल
  - प्रतिस्पर्धी-कंज़्यूमर
  - ट्रांज़ैक्शनल-क्लाइंट
  - कोरिलेशन-आइडेंटिफ़ायर
  - रीट्राई
  - मैसेज-स्टोर
---
# आइडेम्पोटेंट रिसीवर

## सारांश

एक Idempotent Receiver एक संदेश उपभोक्ता है जो एक ही संदेश को सुरक्षित रूप से एक से अधिक बार प्राप्त कर सकता है। यह या तो डुप्लिकेट पहचानकर फेंकता है, या ऐसे संदेश संभालता है जिनका अर्थ दोहराव को हानिरहित बनाता है। क्योंकि लगभग हर व्यावहारिक messaging सिस्टम “कम से कम एक बार” पहुँचाता है, यह सौदे का प्राप्तकर्ता वाला आधा हिस्सा है जो विश्वसनीय messaging को सही बनाता है।

## अन्य नाम

अपरिवर्ती उपभोक्ता (Idempotent Consumer, वह नाम जो Chris Richardson microservices.io पर उपयोग करते हैं और जो Apache Camel उपयोग करता है)। कुछ टीमें तंत्र को एक डुप्लिकेट-हटाने वाला उपभोक्ता या एक “inbox” कहती हैं।

## उद्देश्य

एक संदेश संभालने के प्रभाव को इससे स्वतंत्र बनाएँ कि वह संदेश कितनी बार आता है, ताकि messaging सिस्टम और प्रेषक जब भी अनिश्चित हों कि एक संदेश पहुँचा या नहीं, फिर से पहुँचाने के लिए स्वतंत्र हों।

## समस्या

एक बिलिंग सर्विस की कल्पना करें जो एक queue से `PaymentCaptured` संदेशों का उपभोग करती है और ग्राहक के खाते का शेष जमा करती है। उपभोक्ता एक संदेश पढ़ता है, अपने डेटाबेस में शेष अपडेट करता है, और फिर broker को संदेश की स्वीकृति देता है। एक दिन उपभोक्ता प्रक्रिया डेटाबेस commit और स्वीकृति के बीच एक deployment द्वारा मार दी जाती है। broker ने कभी स्वीकृति नहीं सुनी, इसलिए visibility timeout के बाद वह संदेश दूसरे उपभोक्ता इंस्टेंस को सौंप देता है। खाता दो बार जमा होता है।

यहाँ कुछ भी broker में एक बग नहीं। एक broker नहीं जान सकता कि चुप हो गए उपभोक्ता ने काम किया या नहीं, इसलिए वह एकमात्र सुरक्षित काम करता है और फिर से पहुँचाता है। प्रेषक भी वही अनिश्चितता झेलते हैं: एक प्रकाशन पुष्टि की प्रतीक्षा में timeout होने वाला निर्माता आमतौर पर फिर से भेजेगा, और अगर पहला प्रकाशन वास्तव में पहुँचा, तो queue में अब दो कॉपियाँ हैं। नेटवर्क में पुनःप्रयास, एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) से फिर से चलाना, और एक रुकावट के बाद replays सभी डुप्लिकेट भी बनाते हैं।

आप डिलीवरी को शुरू से अंत तक “ठीक एक बार” बनाकर इसे ठीक नहीं कर सकते। यह [Two Generals' Problem](https://en.wikipedia.org/wiki/Two_Generals%27_Problem) का एक संस्करण है: एक अविश्वसनीय लिंक पर, प्रेषक और प्राप्तकर्ता कभी निश्चित नहीं हो सकते कि दोनों पक्ष सहमत हैं कि एक संदेश संभाला गया। आप जो कर सकते हैं वह है उस जगह डुप्लिकेट को हानिरहित बनाना जहाँ साइड इफ़ेक्ट होता है।

## संदर्भ और प्रभावी कारक

- **कम-से-कम-एक-बार सामान्य है।** अधिकांश brokers (Amazon SQS मानक queues, RabbitMQ, Kafka consumer groups, peek-lock मोड में Azure Service Bus) अस्वीकृत संदेश फिर से पहुँचाते हैं। एक संदेश खोना आमतौर पर उसे दो बार देखने से बुरा है, इसलिए सिस्टम डुप्लिकेट की ओर tune होता है।
- **स्वीकृति और साइड इफ़ेक्ट अलग चरण हैं।** आप जो भी क्रम चुनें, उनके बीच एक crash एक पक्ष को पुराना छोड़ देता है।
- **कुछ ऑपरेशन स्वाभाविक रूप से idempotent हैं।** “shipping पता X सेट करो” दो बार सुरक्षित रूप से चल सकता है; “शेष में 50 डॉलर जोड़ो” नहीं।
- **याद रखने में भंडारण लगता है।** हर संसाधित संदेश ID को हमेशा ट्रैक करना महँगा है; बहुत जल्दी भूलना देर से आए डुप्लिकेट को अंदर आने देता है।
- **समवर्तिता जाँच को जटिल बनाती है।** [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के साथ, दो इंस्टेंस एक ही क्षण में एक ही संदेश प्राप्त कर सकते हैं, इसलिए “जाँचो फिर करो” को एक atomic रक्षक चाहिए।
- **प्राप्तकर्ता अक्सर अपने डेटाबेस में लिखने से अधिक करता है।** बाहरी सिस्टम को कॉल, ईमेल, और बाहर जाने वाले संदेश ऐसे साइड इफ़ेक्ट हैं जिन्हें एक स्थानीय ट्रांज़ैक्शन वापस नहीं ले सकता।

## समाधान

हर संदेश को एक स्थिर पहचान दें, और प्राप्तकर्ता द्वारा एक दी गई पहचान के प्रबंधन को प्रभाव में अधिकतम एक बार होने दें। वहाँ पहुँचने के दो व्यापक तरीक़े हैं, और Hohpe और Woolf दोनों का नाम लेते हैं।

1. **स्पष्ट डुप्लिकेट-निवारण।** प्राप्तकर्ता पहले से संसाधित संदेश पहचानकर्ताओं का एक रिकॉर्ड रखता है। आगमन पर वह रिकॉर्ड जाँचता है; अगर ID मौजूद है, तो वह संदेश की स्वीकृति देता है और कुछ और नहीं करता। अगर नहीं, तो वह संदेश संसाधित करता है और ID को बिज़नेस बदलाव के साथ काम की एक ही atomic इकाई में दर्ज करता है।
2. **Idempotent संदेश अर्थ।** संदेशों को ऐसे डिज़ाइन करें कि दोहराव हानिरहित हो: deltas (“50 जोड़ो”) के बजाय निरपेक्ष मान (“शेष अब 150 है”) या रक्षकों के साथ स्टेट संक्रमण (“invoice 77 को भुगतान किया चिह्नित करो अगर वह खुला है”) भेजें। वर्ज़न संख्याएँ और सशर्त अपडेट इसी श्रेणी में आते हैं।

व्यवहार में आप दोनों को मिलाते हैं। जहाँ domain अनुमति देता है वहाँ अर्थगत idempotence सस्ता और अधिक मज़बूत है; स्पष्ट डुप्लिकेट-निवारण बाक़ी को कवर करता है।

प्रतिभागी हैं:

- **प्रेषक**: एक अद्वितीय, स्थिर संदेश ID देता है, आदर्श रूप से बिज़नेस इवेंट से व्युत्पन्न (उदाहरण के लिए भुगतान ID) ताकि एक फिर से भेजा गया संदेश वही ID ढोए।
- **चैनल**: कम से कम एक बार पहुँचाता है और फिर से क्रमबद्ध या डुप्लिकेट कर सकता है।
- **Idempotent receiver**: बिज़नेस handler को डुप्लिकेट जाँच से लपेटता है।
- **संसाधित-संदेश भंडार**: संभाले गए IDs की एक तालिका, key-value भंडार, या log, सबसे लंबी संभावित फिर से डिलीवरी खिड़की से लंबी retention अवधि के साथ।
- **बिज़नेस handler**: वह कोड जो साइड इफ़ेक्ट करता है, डुप्लिकेट से अनजान।

मुख्य डिज़ाइन नियम atomicity है। “मैंने संदेश M संसाधित किया” दर्ज करना और M का प्रभाव लागू करना साथ commit होना चाहिए। अगर वे अलग commit होते हैं, तो उनके बीच एक crash मूल समस्या को फिर से बनाता है।

## संरचना

```mermaid
sequenceDiagram
    participant B as Broker
    participant R as Idempotent receiver
    participant S as Processed-message store
    participant H as Business handler
    B->>R: deliver message (id = m-42)
    R->>S: begin transaction; insert m-42
    alt id not seen before
        R->>H: handle(message)
        H-->>R: done
        R->>S: commit
        R->>B: acknowledge
    else id already present (unique violation)
        R->>S: rollback
        R->>B: acknowledge (duplicate, no effect)
    end
```

प्राप्तकर्ता एक डेटाबेस ट्रांज़ैक्शन खोलता है, संदेश ID को एक unique constraint वाली तालिका में डालने की कोशिश करता है, और उसी ट्रांज़ैक्शन में बिज़नेस लॉजिक चलाता है। एक डुप्लिकेट insert में विफल होता है, इसलिए प्राप्तकर्ता rollback करता है और साइड इफ़ेक्ट के बिना स्वीकृति देता है। एक ही संदेश की दो समवर्ती कॉपियाँ unique constraint पर दौड़ती हैं, और केवल एक जीत सकती है। स्वीकृति अंत में, commit के बाद आती है, इसलिए उससे पहले एक crash एक फिर से डिलीवरी करवाता है जिसे भंडार अस्वीकार करेगा।

## उदाहरण

नीचे की बिलिंग सर्विस `PaymentCaptured` संदेशों का उपभोग करती है। यह संसाधित IDs को `(consumer, message_id)` पर एक primary key वाली `processed_messages` तालिका में संग्रहीत करती है, उसी ट्रांज़ैक्शन के अंदर जो शेष जमा करता है। डेटाबेस client एक पतला interface है ताकि उदाहरण एक विशिष्ट driver से स्वतंत्र रहे।

```typescript
interface Tx {
  query<T = unknown>(sql: string, params: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface InboundMessage<T> {
  id: string;          // stable ID set by the sender
  type: string;
  body: T;
  ack(): Promise<void>;
  nack(): Promise<void>;
}

interface PaymentCaptured {
  paymentId: string;
  accountId: string;
  amountCents: number;
  currency: string;
}

type Handler<T> = (tx: Tx, message: InboundMessage<T>) => Promise<void>;

export class IdempotentReceiver<T> {
  constructor(
    private readonly db: Database,
    private readonly consumerName: string,
    private readonly handler: Handler<T>,
    private readonly log: (event: string, data: Record<string, unknown>) => void = () => {},
  ) {}

  async receive(message: InboundMessage<T>): Promise<void> {
    try {
      const processed = await this.db.transaction(async (tx) => {
        const insert = await tx.query(
          `INSERT INTO processed_messages (consumer, message_id, processed_at)
           VALUES ($1, $2, now())
           ON CONFLICT (consumer, message_id) DO NOTHING`,
          [this.consumerName, message.id],
        );
        if (insert.rowCount === 0) return false; // already handled
        await this.handler(tx, message);
        return true;
      });
      if (!processed) this.log("duplicate-discarded", { id: message.id, type: message.type });
      await message.ack();
    } catch (error) {
      // Transaction rolled back, so neither the effect nor the ID was stored.
      this.log("processing-failed", { id: message.id, error: String(error) });
      await message.nack();
    }
  }
}

const creditAccount: Handler<PaymentCaptured> = async (tx, { body }) => {
  const result = await tx.query(
    `UPDATE accounts SET balance_cents = balance_cents + $1
     WHERE id = $2 AND currency = $3`,
    [body.amountCents, body.accountId, body.currency],
  );
  if (result.rowCount !== 1) throw new Error(`Unknown account ${body.accountId}`);
  await tx.query(
    `INSERT INTO ledger_entries (account_id, payment_id, amount_cents) VALUES ($1, $2, $3)`,
    [body.accountId, body.paymentId, body.amountCents],
  );
};

declare const db: Database;
declare function subscribe<T>(queue: string, onMessage: (m: InboundMessage<T>) => Promise<void>): void;

const receiver = new IdempotentReceiver<PaymentCaptured>(db, "billing.credit-account", creditAccount, (event, data) =>
  console.info(JSON.stringify({ event, ...data })),
);

subscribe<PaymentCaptured>("payments.captured", (message) => receiver.receive(message));
```

कुछ चुनाव जानबूझकर हैं। `ON CONFLICT DO NOTHING` जाँच और दावे को एक अकेला atomic statement बनाता है, इसलिए एक ही संदेश पर दौड़ते दो उपभोक्ता इंस्टेंस दोनों आगे नहीं बढ़ सकते। उपभोक्ता नाम key का हिस्सा है, क्योंकि दो अलग सर्विस जो दोनों `PaymentCaptured` का उपभोग करती हैं, हर एक को उसे एक बार संसाधित करना होगा। स्वीकृति केवल commit के बाद होती है। ledger insert आपको रक्षा की एक दूसरी पंक्ति भी देता है: `ledger_entries.payment_id` पर एक unique index एक डुप्लिकेट जमा को अस्वीकार करेगा भले ही संदेश ID किसी तरह अलग हो, जो बिज़नेस key पर आधारित अर्थगत idempotence है।

एक आवधिक job retention खिड़की से पुरानी पंक्तियाँ `processed_messages` से हटाता है, उदाहरण के लिए 14 दिन जब broker की अधिकतम retention 7 दिन है।

## कब उपयोग करें

- आपका broker या transport कम-से-कम-एक-बार डिलीवरी की गारंटी देता है, जो लगभग हमेशा होता है।
- एक संदेश संभालने का एक साइड इफ़ेक्ट है जो दोहराना नहीं चाहिए: पैसा चलता है, स्टॉक आरक्षित होता है, एक ईमेल भेजा जाता है, एक ऑर्डर बनाया जाता है।
- आप एक dead letter queue से संदेश फिर से चलाते हैं या एक घटना के बाद एक stream replay करते हैं।
- प्रेषक timeout पर प्रकाशन का पुनःप्रयास करते हैं, इसलिए broker के कभी स्वीकृति देखने से पहले डुप्लिकेट चैनल में प्रवेश कर सकते हैं।
- आप [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) चलाते हैं और एक धीमा उपभोक्ता अपनी lease खो सकता है जबकि दूसरा इंस्टेंस वही संदेश उठाता है।

## कब उपयोग न करें

- handler पहले से स्वाभाविक रूप से idempotent है, उदाहरण के लिए वह एक cache प्रविष्टि ओवरराइट करता है या एक वर्ज़न जाँच के साथ key से एक projection upsert करता है। एक dedupe तालिका लाभ के बिना लागत जोड़ती है।
- डुप्लिकेट प्रभाव हानिरहित और सस्ते हैं, जैसे एक metric फिर से गणना करना या एक search index प्रविष्टि ताज़ा करना।
- broker ऐसा डुप्लिकेट-निवारण देता है जो आपकी पूरी विफलता खिड़की को कवर करता है और आपको केवल डुप्लिकेट प्रकाशनों की परवाह है (उदाहरण के लिए, अपनी पाँच-मिनट डुप्लिकेट-निवारण अवधि के भीतर Amazon SQS FIFO queues)। हालाँकि, उपभोक्ता-पक्ष फिर से डिलीवरी के बारे में ईमानदार रहें, जिसे broker-पक्ष डुप्लिकेट-निवारण आमतौर पर कवर नहीं करता।
- आप एक synchronous HTTP API डिज़ाइन कर रहे हैं जहाँ client पुनःप्रयास नियंत्रित करता है। वहाँ [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) पैटर्न, जो एक client-प्रदत्त key के लिए response संग्रहीत करता है और पुनःप्रयास पर उसे लौटाता है, बेहतर फ़िट है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्राप्तकर्ता की अपनी स्टेट के लिए कम-से-कम-एक-बार डिलीवरी को ठीक-एक-बार प्रसंस्करण जैसा बनाता है | एक स्थिर, प्रेषक-दिया संदेश ID चाहिए, जो हर निर्माता नहीं देता |
| brokers, प्रेषकों, और संचालकों को स्वतंत्र रूप से पुनःप्रयास और फिर से चलाने देता है | प्रति संदेश एक write और एक तालिका जोड़ता है जिसकी छँटाई करनी होगी |
| unique constraint से समर्थित होने पर समवर्ती डुप्लिकेट संभालता है | केवल dedupe रिकॉर्ड के साथ उसी ट्रांज़ैक्शन के अंदर के साइड इफ़ेक्ट कवर करता है |
| बिज़नेस handler को डिलीवरी अर्थ से अनजान रखता है | बहुत छोटी retention खिड़की देर से आए डुप्लिकेट को अंदर आने देती है |

केंद्रीय तनाव गारंटी के दायरे और उसकी लागत के बीच है। बिज़नेस बदलाव के साथ उसी डेटाबेस ट्रांज़ैक्शन में एक dedupe रिकॉर्ड सस्ता और पूरी तरह बंद है, लेकिन केवल उस डेटाबेस के लिए। जिस क्षण handler एक भुगतान प्रदाता को कॉल करता है, एक ईमेल भेजता है, या एक और संदेश प्रकाशित करता है, ट्रांज़ैक्शन अब प्रभाव को कवर नहीं कर सकता। फिर आपको idempotence को बाहर की ओर धकेलना होगा: संदेश ID को बाहरी API को एक idempotency key के रूप में दें, बाहर जाने वाले संदेशों को एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के ज़रिए प्रकाशित करें ताकि वे dedupe रिकॉर्ड के साथ commit हों, या सूचनाओं जैसे कम-दाँव वाले प्रभावों के लिए एक दस्तावेज़ित “शायद दो बार” स्वीकार करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **ID सावधानी से चुनें।** एक broker-दिया डिलीवरी ID हर प्रकाशन पर बदलता है, इसलिए यह डुप्लिकेट प्रकाशनों को नहीं पकड़ता। निर्माता द्वारा सेट एक ID को प्राथमिकता दें, आदर्श रूप से बिज़नेस इवेंट से व्युत्पन्न, और उसे एक header में ढोएँ। replies को requests से जोड़ने वाले IDs के संबंधित विचार के लिए [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) देखें।
- **commit के बाद स्वीकृति दें।** पहले स्वीकृति देना डुप्लिकेट को नुक़सान में बदल देता है।
- **ज़हरीले संदेश संभालें।** अगर handler निर्धारक रूप से विफल होता है, तो संदेश हमेशा वापस आता है। डिलीवरी सीमित करें और विफलताओं को एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर route करें।
- **क्रम के बारे में सोचें।** डुप्लिकेट-निवारण फिर से क्रमबद्ध नहीं करता। अगर एक पुराना अपडेट एक नए के बाद आ सकता है, तो वर्ज़न संख्याएँ उपयोग करें ताकि प्राप्तकर्ता बासी स्टेट अनदेखा करे, या upstream एक [रीसीक्वेंसर](../रीसीक्वेंसर/) रखें।
- **लंबे काम के लिए “प्रगति में” को “पूरा” से अलग करें।** जब प्रभाव एक ट्रांज़ैक्शन साझा नहीं कर सकता, तो कुछ कार्यान्वयन एक समाप्ति के साथ एक स्थिति (`in-progress`, `completed`) संग्रहीत करते हैं, ताकि बीच में एक crash बाद की डिलीवरी को पूरा माने जाने के बजाय पुनःप्रयास करने दे।
- **केवल एक cache पर निर्भर न रहें।** एक in-memory set या एक [Bloom filter](https://en.wikipedia.org/wiki/Bloom_filter) स्पष्ट डुप्लिकेट सस्ते में अस्वीकार कर सकता है, लेकिन evictions और restarts स्मृति खो देते हैं। उन्हें टिकाऊ जाँच के सामने एक अनुकूलन मानें।
- **crash खिड़कियों को टेस्ट करें।** commit के बाद और स्वीकृति से पहले उपभोक्ता को मारें, और एक ही संदेश को एक साथ दो इंस्टेंस को पहुँचाएँ। दोनों टेस्ट को ठीक एक ledger प्रविष्टि छोड़नी चाहिए।

## ज्ञात उपयोग

- अपाचे कैमल का Idempotent Consumer EIP, memory, फ़ाइलों, JDBC, Redis, और अन्य से समर्थित pluggable repositories के साथ।
- स्प्रिंग इंटीग्रेशन का `IdempotentReceiverInterceptor`, जो डुप्लिकेट फेंकने या चिह्नित करने के लिए एक metadata भंडार उपयोग करता है।
- एडब्ल्यूएस लैम्डा के लिए पावरटूल्स एक idempotency utility देता है जो इवेंट के एक hash से keyed DynamoDB में handler परिणाम दर्ज करती है।
- एनसर्विसबस Outbox डुप्लिकेट-निवारण के लिए आने वाले संदेश IDs और बाहर जाने वाले संदेशों को बिज़नेस डेटाबेस ट्रांज़ैक्शन में संग्रहीत करता है।
- एज़्योर सर्विस बस डुप्लिकेट पहचान और अमेज़न SQS FIFO डुप्लिकेट-निवारण broker पर एक समय खिड़की के भीतर डुप्लिकेट भेजे गए हटाते हैं; वे प्राप्तकर्ता-पक्ष idempotence की जगह लेने के बजाय उसके पूरक हैं।

## संबंधित पैटर्न

- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): request-response समकक्ष, जहाँ एक client-प्रदत्त key एक API को पुनःप्रयास पर मूल परिणाम लौटाने देती है।
- [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/): डुप्लिकेट के मौजूद होने का कारण; विश्वसनीय डिलीवरी और idempotent प्राप्ति एक जोड़ी के रूप में काम करते हैं।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): उससे फिर से चलाना केवल तब सुरक्षित है जब प्राप्तकर्ता idempotent हो।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): समवर्ती उपभोक्ता atomic डुप्लिकेट जाँच को आवश्यक बनाते हैं।
- [ट्रांज़ैक्शनल क्लाइंट](../ट्रांज़ैक्शनल-क्लाइंट/): जहाँ broker सपोर्ट करता है, प्राप्तकर्ता को dedupe रिकॉर्ड, प्रभाव, और स्वीकृति को एक इकाई के रूप में commit करने देता है।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): उसी ट्रांज़ैक्शन को प्राप्तकर्ता द्वारा भेजे संदेशों को कवर करने तक बढ़ाता है।
- [रीट्राई](../रीट्राई/): भेजने वाले पक्ष पर पुनःप्रयास केवल इसलिए सुरक्षित हैं क्योंकि प्राप्तकर्ता उन्हें सहता है।
- [मैसेज स्टोर](../मैसेज-स्टोर/): डुप्लिकेट-निवारण के लिए रखे IDs के बजाय, विश्लेषण के लिए रखे संदेशों का एक संबंधित भंडार।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 10, “Messaging Endpoints”, Idempotent Receiver का परिचय देता है। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Idempotent Receiver”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/IdempotentReceiver.html>
- Chris Richardson, “Pattern: Idempotent Consumer”, microservices.io। <https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018। <https://www.manning.com/books/microservices-patterns>
- Apache Camel दस्तावेज़ीकरण, “Idempotent Consumer”। <https://camel.apache.org/components/latest/eips/idempotentConsumer-eip.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Idempotent Receiver Enterprise Integration Pattern”। <https://docs.spring.io/spring-integration/reference/handler-advice/idempotent-receiver.html>
- Microsoft, “Duplicate detection”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Amazon Web Services, “Exactly-once processing in Amazon SQS”, Amazon SQS Developer Guide। <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-exactly-once-processing.html>
- Powertools for AWS Lambda (TypeScript), “Idempotency”। <https://docs.powertools.aws.dev/lambda/typescript/latest/features/idempotency/>
- Particular Software, “Outbox”, NServiceBus दस्तावेज़ीकरण। <https://docs.particular.net/nservicebus/outbox/>
