---
title: सागा
slug: सागा
category: distributed-systems
kind: pattern
summary: कई सर्विसों में फैले एक बिज़नेस ट्रांज़ैक्शन को स्थानीय ट्रांज़ैक्शनों के एक अनुक्रम के रूप में चलाएँ, एक बाद के चरण के विफल होने पर पूरे हुए चरणों को क्षतिपूर्ति क्रियाओं से पलटते हुए।
aliases:
  - सागा
  - गाथा
  - Saga
  - Long-running transaction
  - Long-lived transaction
tags:
  - distributed-systems
  - microservices
  - consistency
  - transactions
  - workflow
related:
  - कम्पेन्सेटिंग-ट्रांज़ैक्शन
  - टू-फ़ेज़-कमिट
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - ऑर्केस्ट्रेशन
  - कोरियोग्राफ़ी
  - प्रोसेस-मैनेजर
  - आइडेम्पोटेंट-रिसीवर
  - रूटिंग-स्लिप
---
# सागा

## सारांश

एक saga एक बिज़नेस ट्रांज़ैक्शन को स्थानीय ट्रांज़ैक्शनों के एक अनुक्रम में बाँटता है, हर एक को एक अकेली सर्विस अपने डेटाबेस के विरुद्ध commit करती है। अगर एक चरण विफल होता है, तो saga पहले से commit हुए चरणों के लिए क्षतिपूर्ति ट्रांज़ैक्शन उल्टे क्रम में चलाता है, ताकि सिस्टम कभी सर्विसों के पार एक lock पकड़े बिना एक सुसंगत स्थिति में समाप्त हो। आप एक वितरित ट्रांज़ैक्शन की तत्काल, सब-या-कुछ-नहीं atomicity का व्यापार [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) और स्पष्ट undo लॉजिक के लिए करते हैं।

## अन्य नाम

लंबे समय तक चलने वाला ट्रांज़ैक्शन (long-running transaction), दीर्घजीवी ट्रांज़ैक्शन (long-lived transaction, LLT)। Hector Garcia-Molina और Kenneth Salem ने 1987 में एक अकेले डेटाबेस के अंदर दीर्घजीवी ट्रांज़ैक्शनों के लिए “saga” शब्द गढ़ा; microservices समुदाय ने बाद में सर्विस सीमाएँ पार करने वाले workflows के लिए यह शब्द उधार लिया।

## उद्देश्य

कई सर्विसों के पार, हर एक अपने डेटाबेस का मालिक, डेटा को एक ऐसे बिज़नेस ऑपरेशन के लिए सुसंगत रखें जो या तो पूरा होना चाहिए या अर्थपूर्ण रूप से पलटा जाना चाहिए, एक वितरित lock या एक वैश्विक commit protocol उपयोग किए बिना।

## समस्या

एक online दुकान की कल्पना करें जो एक ऑर्डर सर्विस, एक इन्वेंटरी सर्विस, एक भुगतान सर्विस, और एक shipping सर्विस में बँटी है, हर एक अपने डेटाबेस के साथ ([डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) देखें)। एक ऑर्डर देने को चार चीज़ें करनी हैं: ऑर्डर बनाना, स्टॉक आरक्षित करना, ग्राहक के card से शुल्क लेना, और एक courier बुक करना। एक relational डेटाबेस वाले एक monolith में आप सभी चार writes को एक [ACID](https://en.wikipedia.org/wiki/ACID) ट्रांज़ैक्शन में लपेटते और courier booking विफल होने पर डेटाबेस को सब कुछ roll back करने देते।

चार डेटाबेस के साथ, उन्हें लपेटने के लिए कोई अकेला ट्रांज़ैक्शन नहीं। पाठ्यपुस्तक उत्तर [टू-फ़ेज़ कमिट](../टू-फ़ेज़-कमिट/) (2PC) है, लेकिन यह यहाँ ख़राब फ़िट है। भुगतान प्रदाता एक तृतीय-पक्ष HTTP API है जो कभी आपके ट्रांज़ैक्शन समन्वयक से नहीं जुड़ेगा। आपका message broker और आपका NoSQL इन्वेंटरी भंडार शायद XA protocol का समर्थन ही न करें। और 2PC हर भागीदार में तब तक locks पकड़ता है जब तक सबसे धीमा वोट न करे, इसलिए एक सुस्त सर्विस सबके लिए स्टॉक और भुगतान rows रोकती है।

कुछ अनुशासन के बिना, विफलताएँ गड़बड़ छोड़ती हैं। card से शुल्क लिया गया, courier booking विफल हुई, और अब एक ग्राहक ने ऐसे स्टॉक के लिए भुगतान किया है जो अभी भी आरक्षित है और एक ऐसा ऑर्डर जो कभी ship नहीं होगा। किसी को नोटिस करना, शुल्क लौटाना, और स्टॉक मुक्त करना होगा। एक saga उस “किसी” को एक support ticket के बजाय सिस्टम का एक डिज़ाइन किया, परीक्षित हिस्सा बनाता है।

## संदर्भ और प्रभावी कारक

- **हर सर्विस अपने डेटा की मालिक है।** कोई सर्विस सीधे दूसरी की tables में नहीं लिख सकती, इसलिए सर्विस-पार atomicity संदेशों या कॉलों से बनानी होगी।
- **वैश्विक locks नहीं बढ़ते।** एक remote कॉल की अवधि तक सर्विसों के पार locks पकड़ना उपलब्धता और throughput को चोट पहुँचाता है, और कुछ भागीदार (बाहरी APIs) locks पकड़ ही नहीं सकते।
- **कुछ चरण roll back नहीं हो सकते।** भेजा email या लिया गया शुल्क किया हुआ रहता है। आप सबसे अच्छा एक अर्थपूर्ण undo कर सकते हैं: एक अनुवर्ती email, एक refund।
- **बिज़नेस ऑपरेशन अक्सर लंबा समय लेते हैं।** एक fraud जाँच, एक मानव स्वीकृति, या एक गोदाम की प्रतीक्षा मिनटों या दिनों तक ले सकती है, किसी भी डेटाबेस ट्रांज़ैक्शन के खुले रहने से कहीं अधिक।
- **विफलताएँ बीच में होती हैं।** workflow चलाने वाली प्रक्रिया चरणों के बीच crash हो सकती है, इसलिए प्रगति टिकाऊ रूप से रिकॉर्ड होनी चाहिए और workflow को फिर से शुरू होना चाहिए।
- **मध्यवर्ती स्थितियाँ दिखाई देती हैं।** अलगाव के बिना, दूसरे requests एक “भुगतान लंबित” ऑर्डर देख सकते हैं और उन्हें समझदारी से व्यवहार करना होगा।

## समाधान

बिज़नेस ट्रांज़ैक्शन को चरणों की एक क्रमित सूची के रूप में model करें। हर चरण एक सर्विस में एक स्थानीय ट्रांज़ैक्शन है, और जिस चरण को पलटने की ज़रूरत पड़ सकती है उसका एक मेल खाता क्षतिपूर्ति ट्रांज़ैक्शन है जो उसे अर्थपूर्ण रूप से पलटता है। चरणों को एक-एक करके चलाएँ। अगर हर चरण सफल होता है, तो saga पूरा है। अगर चरण *n* विफल होता है, तो चरण *n - 1* से 1 तक की क्षतिपूर्तियाँ चलाएँ, और saga एक सुसंगत, भले ही असफल, स्थिति में समाप्त होता है।

Chris Richardson का चरणों का वर्गीकरण एक को डिज़ाइन करने का सबसे उपयोगी उपकरण है:

- **क्षतिपूर्ति योग्य ट्रांज़ैक्शन** एक क्षतिपूर्ति से पलटे जा सकते हैं: स्टॉक आरक्षित करना (क्षतिपूर्ति: उसे मुक्त करना), एक लंबित स्थिति में एक ऑर्डर बनाना (क्षतिपूर्ति: उसे अस्वीकृत चिह्नित करना)।
- **धुरी ट्रांज़ैक्शन** (pivot) जाओ या न-जाओ बिंदु है। एक बार यह commit हो जाए, saga समाप्त करने के लिए प्रतिबद्ध है। भुगतान अधिकृत करना एक विशिष्ट धुरी है।
- **पुनःप्रयास योग्य ट्रांज़ैक्शन** धुरी के बाद आते हैं और पर्याप्त पुनःप्रयासों से अंततः सफल होने की गारंटी रखते हैं: ऑर्डर की पुष्टि करना, एक वैकल्पिक courier के साथ shipping बुक करना।

चरणों को ऐसे क्रमबद्ध करें कि जोखिम भरा, आसानी से पलटा जाने वाला काम पहले आए, धुरी बीच में बैठे, और केवल वह काम उसके बाद आए जिसे हमेशा सफलता तक पुनःप्रयास किया जा सके।

चरणों का समन्वय करने के दो तरीक़े हैं:

- **[ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/):** एक saga orchestrator हर भागीदार को बताता है कि क्या करना है और उसके उत्तर पर प्रतिक्रिया करता है। प्रवाह एक स्थान पर रहता है, जो इसे पढ़ने, टेस्ट करने, और निगरानी करने में आसान बनाता है।
- **[कोरियोग्राफ़ी](../कोरियोग्राफ़ी/):** कोई समन्वयक नहीं। हर सर्विस पिछले चरण के इवेंट सुनती है और अपने प्रकाशित करती है। यह सर्विसों को अलग रखता है लेकिन प्रवाह को कई codebases में बिखेरता है।

प्रतिभागी हैं:

- **Saga परिभाषा**: क्रमित चरण, उनकी क्षतिपूर्तियाँ, और उनका वर्गीकरण।
- **Saga समन्वयक** (orchestrator, या choreography में सामूहिक इवेंट handlers): चरण चलाता है और तय करता है कि कब क्षतिपूर्ति करनी है।
- **Saga log**: टिकाऊ स्टेट जो रिकॉर्ड करती है कि कौन से चरण commit हुए, ताकि एक crash हुआ समन्वयक फिर शुरू कर सके।
- **भागीदार**: वे सर्विसें जो स्थानीय ट्रांज़ैक्शन और क्षतिपूर्तियाँ, idempotent रूप से, निष्पादित करती हैं।

## संरचना

```mermaid
sequenceDiagram
    participant O as Order saga orchestrator
    participant I as Inventory service
    participant P as Payment service
    participant S as Shipping service
    O->>I: reserveStock(orderId)
    I-->>O: reserved
    O->>P: authorizePayment(orderId) (pivot)
    P-->>O: declined
    Note over O: payment failed, compensate
    O->>I: releaseStock(orderId)
    I-->>O: released
    Note over O: saga ends as "compensated", order rejected
```

orchestrator हर चरण के बाद अपनी प्रगति सहेजता है। यहाँ इन्वेंटरी एक आरक्षण commit करती है, फिर भुगतान (धुरी) विफल होता है। orchestrator commit हुए चरणों से पीछे चलता है और उनकी क्षतिपूर्तियाँ चलाता है, ताकि स्टॉक shelf पर लौटे। अगर भुगतान सफल हुआ होता, तो saga धुरी पार कर चुका होता और shipping चरण एक rollback ट्रिगर करने के बजाय सफल होने तक पुनःप्रयास किया जाता।

## उदाहरण

यह orchestrator चरणों को क्रम में चलाता है, प्रगति को एक saga log में सहेजता है, धुरी से पहले विफलता पर उल्टे क्रम में क्षतिपूर्ति करता है, और धुरी के बाद क्षतिपूर्ति करने के बजाय चरणों का पुनःप्रयास करता है। saga ID हर भागीदार कॉल के लिए एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) के रूप में भी काम करती है, इसलिए एक crash के बाद पुनःप्रयास और replays सुरक्षित हैं।

```typescript
type StepKind = "compensatable" | "pivot" | "retriable";
type SagaStatus = "running" | "compensating" | "completed" | "compensated" | "stuck";

interface SagaStep<C> {
  name: string;
  kind: StepKind;
  execute(ctx: C): Promise<void>;
  compensate?(ctx: C): Promise<void>; // required for compensatable steps
}

interface SagaRecord {
  sagaId: string;
  sagaType: string;
  status: SagaStatus;
  completedSteps: string[];
  failure?: string;
  updatedAt: Date;
}

interface SagaLog {
  save(record: SagaRecord): Promise<void>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function withRetries(action: () => Promise<void>, attempts: number): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await action();
    } catch (error) {
      if (attempt >= attempts) throw error;
      await sleep(Math.min(30_000, 200 * 2 ** attempt) * Math.random());
    }
  }
}

export class SagaOrchestrator<C extends { sagaId: string }> {
  constructor(
    private readonly sagaType: string,
    private readonly steps: readonly SagaStep<C>[],
    private readonly log: SagaLog,
  ) {
    for (const step of steps) {
      if (step.kind === "compensatable" && !step.compensate) {
        throw new Error(`Step "${step.name}" is compensatable but has no compensation`);
      }
    }
  }

  async run(ctx: C): Promise<SagaRecord> {
    const record: SagaRecord = {
      sagaId: ctx.sagaId,
      sagaType: this.sagaType,
      status: "running",
      completedSteps: [],
      updatedAt: new Date(),
    };
    await this.persist(record);

    let pastPivot = false;
    for (const step of this.steps) {
      try {
        // After the pivot there is no going back: retry hard instead of compensating.
        await withRetries(() => step.execute(ctx), pastPivot ? 10 : 1);
      } catch (error) {
        record.failure = `${step.name}: ${String(error)}`;
        if (pastPivot) {
          record.status = "stuck"; // needs an operator; never silently compensate past the pivot
          await this.persist(record);
          return record;
        }
        return this.compensate(ctx, record);
      }
      record.completedSteps.push(step.name);
      if (step.kind === "pivot") pastPivot = true;
      await this.persist(record);
    }

    record.status = "completed";
    await this.persist(record);
    return record;
  }

  private async compensate(ctx: C, record: SagaRecord): Promise<SagaRecord> {
    record.status = "compensating";
    await this.persist(record);
    for (const name of [...record.completedSteps].reverse()) {
      const step = this.steps.find((s) => s.name === name);
      if (!step?.compensate) continue;
      // Compensations must eventually succeed, so they get generous retries.
      await withRetries(() => step.compensate!(ctx), 20);
    }
    record.status = "compensated";
    await this.persist(record);
    return record;
  }

  private persist(record: SagaRecord): Promise<void> {
    record.updatedAt = new Date();
    return this.log.save({ ...record, completedSteps: [...record.completedSteps] });
  }
}
```

यहाँ ऑर्डर देने का saga है। लंबित स्थिति में ऑर्डर बनाना और स्टॉक आरक्षित करना क्षतिपूर्ति योग्य हैं, भुगतान अधिकृत करना धुरी है, और ऑर्डर की पुष्टि और shipping बुक करना पुनःप्रयास योग्य हैं।

```typescript
interface PlaceOrderContext {
  sagaId: string;
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
  totalCents: number;
}

declare const orders: {
  createPending(orderId: string, customerId: string): Promise<void>;
  reject(orderId: string, reason: string): Promise<void>;
  confirm(orderId: string): Promise<void>;
};
declare const inventory: {
  reserve(key: string, lines: PlaceOrderContext["lines"]): Promise<void>;
  release(key: string): Promise<void>;
};
declare const payments: {
  authorize(key: string, customerId: string, amountCents: number): Promise<void>;
};
declare const shipping: { book(key: string, orderId: string): Promise<void> };
declare const sagaLog: SagaLog;

const placeOrder = new SagaOrchestrator<PlaceOrderContext>(
  "place-order",
  [
    {
      name: "create-order",
      kind: "compensatable",
      execute: (c) => orders.createPending(c.orderId, c.customerId),
      compensate: (c) => orders.reject(c.orderId, "saga compensated"),
    },
    {
      name: "reserve-stock",
      kind: "compensatable",
      execute: (c) => inventory.reserve(c.sagaId, c.lines),
      compensate: (c) => inventory.release(c.sagaId),
    },
    {
      name: "authorize-payment",
      kind: "pivot",
      execute: (c) => payments.authorize(c.sagaId, c.customerId, c.totalCents),
    },
    { name: "confirm-order", kind: "retriable", execute: (c) => orders.confirm(c.orderId) },
    { name: "book-shipping", kind: "retriable", execute: (c) => shipping.book(c.sagaId, c.orderId) },
  ],
  sagaLog,
);

const result = await placeOrder.run({
  sagaId: crypto.randomUUID(),
  orderId: "ord-10482",
  customerId: "cus-311",
  lines: [{ sku: "KB-TKL-RED", quantity: 1 }],
  totalCents: 12_900,
});
console.log(`Saga ${result.sagaId} finished as ${result.status}`);
```

तीन विवरण अधिकांश भार उठाते हैं। ऑर्डर पहले “लंबित” के रूप में बनाया जाता है, ताकि ग्राहक और दूसरी सर्विसें एक पुष्ट ऑर्डर जो ग़ायब हो सकता है के बजाय एक ईमानदार मध्यवर्ती स्थिति देखें। हर भागीदार saga ID को एक idempotency key के रूप में प्राप्त करता है, जो दोहराई कॉलों को हानिरहित बनाती है। और saga धुरी के बाद कभी क्षतिपूर्ति नहीं करता: वहाँ एक booking विफलता का पुनःप्रयास होता है, और अगर पुनःप्रयास ख़त्म हो जाएँ तो saga एक ऐसे ग्राहक को refund करने के बजाय जिसका भुगतान हो गया, एक मानव के लिए “अटका” के रूप में रखा जाता है।

production में आप इसे केवल memory में नहीं चलाएँगे। भागीदारों को एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) से लिखे संदेशों के ज़रिए कॉल किया जाएगा, और एक पुनर्प्राप्ति job एक crash के बाद “running” या “compensating” में छोड़े records को फिर से load करेगा और उन्हें `completedSteps` से आगे जारी रखेगा।

## कब उपयोग करें

- एक बिज़नेस ऑपरेशन को दो या अधिक सर्विसों के स्वामित्व वाला डेटा अपडेट करना होगा, और हर सर्विस का अपना डेटाबेस है।
- एक या अधिक भागीदार एक वितरित ट्रांज़ैक्शन में भाग नहीं ले सकते: तृतीय-पक्ष APIs, message brokers, या XA समर्थन के बिना NoSQL भंडार।
- ऑपरेशन सेकंडों से दिनों तक ले सकता है (स्वीकृतियाँ, fraud जाँच, गोदाम picking), इसलिए उसकी अवधि तक locks पकड़ना असंभव है।
- हर चरण जिसे पलटने की ज़रूरत पड़ सकती है उसका एक अर्थपूर्ण बिज़नेस-स्तर उलटाव है: मुक्त करना, रद्द करना, refund, credit।
- आप “लंबित” या “प्रक्रिया में” जैसी मध्यवर्ती स्थितियों को सह सकते हैं, और उनके चारों ओर उपयोगकर्ता अनुभव डिज़ाइन कर सकते हैं।

## कब उपयोग न करें

- सारा डेटा एक डेटाबेस में रहता है। एक स्थानीय ACID ट्रांज़ैक्शन उपयोग करें; यह सरल और मज़बूत है।
- आपको सख़्त अलगाव चाहिए, जैसे एक बैंक बही जहाँ कोई पाठक कभी आधा-लागू हस्तांतरण न देखे। एक saga आपको वह नहीं दे सकता।
- एक चरण की कोई समझदार क्षतिपूर्ति नहीं और उसे एक धुरी के बाद नहीं रखा जा सकता। प्रवाह फिर से डिज़ाइन करें, या वह काम एक सर्विस के अंदर रखें।
- “सर्विसें” वास्तव में संगठनात्मक कारणों से बँटी एक तैनाती योग्य इकाई हैं। उनके बीच sagas बनाने से डेटा विलय करना सस्ता हो सकता है।
- ऑपरेशन एक सर्विस पर एक अकेली कॉल है जो आंतरिक रूप से पुनःप्रयास करती है। एक idempotency key के साथ [रीट्राई](../रीट्राई/) पर्याप्त है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई वितरित locks नहीं, इसलिए सर्विसें उपलब्ध और स्वतंत्र रहती हैं | कोई अलगाव नहीं: दूसरे ट्रांज़ैक्शन मध्यवर्ती स्थितियाँ देखते हैं |
| ऐसे भागीदारों के साथ काम करता है जो 2PC से नहीं जुड़ सकते, जैसे बाहरी APIs | हर क्षतिपूर्ति योग्य चरण को एक हाथ से लिखी, परीक्षित क्षतिपूर्ति चाहिए |
| मिनटों या दिनों की लंबी बिज़नेस प्रक्रियाओं का समर्थन करता है | क्षतिपूर्ति अर्थपूर्ण है, सटीक नहीं: एक refund एक न-भेजा शुल्क नहीं |
| प्रगति saga log में स्पष्ट और अवलोकनीय है | अधिक चलते हिस्से: एक समन्वयक या इवेंट श्रृंखला, एक log, पुनर्प्राप्ति jobs |
| विफलता प्रबंधन domain का एक डिज़ाइन किया हिस्सा बन जाता है | एक choreographed saga debug करने का मतलब सर्विसों के पार इवेंट सहसंबंधित करना है |

केंद्रीय तनाव स्वायत्तता और अलगाव के बीच है। sagas हर सर्विस को स्थानीय रूप से commit करने और आगे बढ़ने की स्वतंत्रता ख़रीदते हैं, और वे ACID के “I” से भुगतान करते हैं। पहले चरण और अंतिम के बीच, दुनिया एक आरक्षित-लेकिन-अभुगतानित ऑर्डर देख सकती है, और एक समवर्ती saga उस स्थिति पर कार्य कर सकता है। इसे एक बग नहीं, एक डिज़ाइन समस्या मानें। अर्थपूर्ण locks (एक “लंबित” flag जिसका दूसरे ऑपरेशन सम्मान करें), क्रमविनिमेय अपडेट, धुरी से पहले मान फिर से पढ़ना, और चरणों को ऐसे क्रमबद्ध करना कि सबसे जोखिम भरा काम कुछ भी दिखाई देने वाला commit होने से पहले हो, जैसे प्रतिउपाय उपयोग करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर चरण और हर क्षतिपूर्ति को idempotent बनाएँ।** संदेश कम से कम एक बार डिलीवर होते हैं और समन्वयक एक crash के बाद एक चरण replay कर सकता है। भागीदारों को दोहराव हटाना चाहिए, उदाहरण के लिए एक [ट्रांज़ैक्शनल इनबॉक्स](../ट्रांज़ैक्शनल-इनबॉक्स/) या एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) से।
- **क्षतिपूर्तियाँ स्थायी रूप से विफल नहीं होनी चाहिए।** उन्हें backoff के साथ पुनःप्रयास करें, लगातार विफल होने पर alert करें, और operators को उन्हें हाथ से पूरा करने का तरीक़ा दें।
- **“निष्पादन से पहले क्षतिपूर्ति” race संभालें।** asynchronous messaging के साथ, एक रद्द request मूल आरक्षण request से पहले पहुँच सकता है। भागीदारों को एक tombstone रिकॉर्ड करना चाहिए ताकि देर से आया आरक्षण एक no-op बने।
- **विश्वसनीय रूप से प्रकाशित करें।** एक चरण जो अपना डेटाबेस अपडेट करता है और फिर एक संदेश भेजता है, बीच में crash होने पर संदेश नहीं खोना चाहिए। sagas को [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के साथ जोड़ें।
- **सब कुछ सहसंबंधित करें।** saga ID हर संदेश और log line पर रखें ([कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) देखें); यह सर्विसों के पार एक saga trace करने का एकमात्र तरीक़ा है।
- **जटिलता से शैली चुनें।** एक टीम के स्वामित्व वाले तीन या चार चरणों के लिए choreography ठीक है। उससे आगे, एक orchestrator प्रवाह को समझने योग्य रखता है। एक orchestrated saga enterprise integration से [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) पैटर्न का एक विशिष्ट उपयोग है।
- **पड़ोसियों से अलग करें।** [कम्पेन्सेटिंग ट्रांज़ैक्शन](../कम्पेन्सेटिंग-ट्रांज़ैक्शन/) वर्णित करता है कि काम के एक टुकड़े को कैसे पलटें; एक saga पूरा अनुक्रम है जो तय करता है कि उन undos को कब बुलाना है। एक [रूटिंग स्लिप](../रूटिंग-स्लिप/) संदेश के साथ चरणों की एक सूची देता है, जो केंद्रीय स्टेट के बिना रैखिक प्रवाहों के लिए उपयुक्त है लेकिन क्षतिपूर्ति को कठिन बनाता है।
- **हर चरण पर विफलता टेस्ट करें।** एक टेस्ट को पैरामीटराइज़ करें जो चरण 1 विफल करे, फिर चरण 2, इत्यादि, और हर भागीदार की अंतिम स्थिति assert करें।

## ज्ञात उपयोग

- टेम्पोरल और Cadence workflow engines हैं जो अक्सर orchestrated sagas लागू करने के लिए उपयोग होते हैं, टिकाऊ निष्पादन saga log की जगह लेता है।
- एडब्ल्यूएस Step Functions दस्तावेज़ीकरण state machines और catch-and-compensate शाखाओं से sagas लागू करना वर्णित करता है।
- इवेंचुएट Tram Sagas framework, Chris Richardson द्वारा, Java और Spring के लिए orchestrated sagas लागू करता है।
- एनसर्विसबस और MassTransit saga समर्थन देते हैं (MassTransit अपने orchestrators को “state machine sagas” कहता है)।
- एक्सॉन Framework इवेंट-चालित Java applications के लिए saga समर्थन देता है।

## संबंधित पैटर्न

- [कम्पेन्सेटिंग ट्रांज़ैक्शन](../कम्पेन्सेटिंग-ट्रांज़ैक्शन/): एक अकेले चरण के लिए undo क्रिया; sagas उनमें से कई को जोड़ते हैं।
- [टू-फ़ेज़ कमिट](../टू-फ़ेज़-कमिट/): atomic, locking विकल्प जिसे sagas भागीदारों के स्वायत्त होने पर बदलते हैं।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): हर saga चरण को अपनी स्टेट और अपना बाहर जाने वाला संदेश atomic रूप से commit करने देता है।
- [ट्रांज़ैक्शनल इनबॉक्स](../ट्रांज़ैक्शनल-इनबॉक्स/): भागीदारों को फिर से डिलीवर हुए saga commands के विरुद्ध सुरक्षित बनाता है।
- [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/): sagas के लिए केंद्रीय समन्वय शैली।
- [कोरियोग्राफ़ी](../कोरियोग्राफ़ी/): sagas के लिए इवेंट-चालित समन्वय शैली।
- [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/): वह messaging पैटर्न जिस पर एक orchestrated saga बना है।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): चरणों को क्रमबद्ध करने का एक हल्का तरीक़ा, कमज़ोर विफलता प्रबंधन के साथ।

## संदर्भ और आगे पढ़ने के लिए

- Hector Garcia-Molina और Kenneth Salem, “Sagas”, *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*, 1987। मूल पेपर। <https://doi.org/10.1145/38713.38742>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 4, “Managing transactions with sagas”। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Saga”, microservices.io। <https://microservices.io/patterns/data/saga.html>
- Microsoft, “Saga design pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Microsoft, “Compensating Transaction pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, “Process Manager”। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Pat Helland, “Life beyond Distributed Transactions: an Apostate's Opinion”, Conference on Innovative Data Systems Research (CIDR), 2007।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 9, “Consistency and Consensus”।
- Wikipedia, “Long-running transaction”। <https://en.wikipedia.org/wiki/Long-running_transaction>
- Wikipedia, “Compensating transaction”। <https://en.wikipedia.org/wiki/Compensating_transaction>
