---
title: कम्पेन्सेटिंग ट्रांज़ैक्शन
slug: कम्पेन्सेटिंग-ट्रांज़ैक्शन
category: resilience
kind: pattern
summary: जब एक बहु-चरणीय ऑपरेशन atomic रूप से roll back नहीं हो सकता, तो पहले से commit हुए चरणों के प्रभावों को ऐसे नए ऑपरेशन चलाकर पलटें जो उन्हें अर्थपूर्ण रूप से उलटते हैं।
aliases:
  - क्षतिपूर्ति ट्रांज़ैक्शन
  - प्रतिपूरक लेन-देन
  - Compensating Transaction
  - Compensation
  - Compensating Action
tags:
  - distributed-systems
  - transactions
  - consistency
  - microservices
related:
  - सागा
  - टू-फ़ेज़-कमिट
  - आइडेम्पोटेंसी-की
  - रीट्राई
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - ऑर्केस्ट्रेशन
  - कोरियोग्राफ़ी
  - प्रोसेस-मैनेजर
---
# कम्पेन्सेटिंग ट्रांज़ैक्शन

## सारांश

एक क्षतिपूर्ति ट्रांज़ैक्शन पहले से commit हुए काम के बिज़नेस प्रभाव को उलटता है। जब एक बहु-चरणीय ऑपरेशन ऐसी सर्विसों या डेटा भंडारों में फैला है जो एक atomic ट्रांज़ैक्शन साझा नहीं कर सकते, और एक बाद का चरण विफल होता है, तो आप पहले के चरणों को roll back नहीं कर सकते। इसके बजाय, आप नए ऑपरेशन चलाते हैं जो उन्हें बिज़नेस शब्दों में पलटते हैं: शुल्क लौटाओ, आरक्षण मुक्त करो, shipment रद्द करो। सिस्टम सुसंगत समाप्त होता है, हालाँकि ऐसा नहीं मानो कुछ हुआ ही न हो।

## अन्य नाम

क्षतिपूर्ति (compensation), क्षतिपूर्ति क्रिया (compensating action), अर्थपूर्ण पलटाव (semantic undo)।

## उद्देश्य

एक आंशिक रूप से पूरे हुए, अंततः सुसंगत ऑपरेशन के विफल होने के बाद एक सिस्टम को एक सुसंगत स्थिति में बहाल करें, हर पूरे हुए चरण को रिकॉर्ड करके और हर एक के लिए एक परिभाषित उलटने वाली क्रिया निष्पादित करके।

## समस्या

एक online दुकान तीन चरणों में एक ऑर्डर देती है, हर एक अपने डेटाबेस वाली एक अलग सर्विस के स्वामित्व में: इन्वेंटरी में स्टॉक आरक्षित करो, payments के ज़रिए card से शुल्क लो, और shipping के ज़रिए एक courier बुक करो। हर चरण सफल होते ही स्थानीय रूप से commit होता है।

एक दोपहर, भुगतान सफल होता है और स्टॉक आरक्षित होता है, लेकिन shipping सर्विस booking अस्वीकार करती है क्योंकि delivery पता हर courier के क्षेत्र के बाहर है। ऑर्डर पूरा नहीं हो सकता। फिर भी ग्राहक के card से $84.00 शुल्क लिया गया है, और स्टॉक की तीन इकाइयाँ एक ऐसे ऑर्डर के लिए रखी हैं जो कभी ship नहीं होगा।

एक डेटाबेस rollback उपलब्ध नहीं। शुल्क कुछ मामलों में एक घंटा पहले एक अलग सिस्टम में commit हुआ था, और पहले से ग्राहक के banking app पर दिखता है। इन्वेंटरी का ट्रांज़ैक्शन बहुत पहले बंद हो गया। तीन सर्विसों और एक बाहरी भुगतान प्रदाता के पार एक [two-phase commit](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) यथार्थवादी नहीं: प्रदाता इसका समर्थन नहीं करता, और सर्विसों के पार सेकंडों या मिनटों तक locks पकड़ना throughput को अपंग कर देगा।

दुकान को जो चाहिए वह यह कहने का तरीक़ा है, हर उस चरण के लिए जो हुआ, कि विपरीत बिज़नेस क्रिया क्या है, और उन क्रियाओं को चलाने का एक विश्वसनीय तरीक़ा भले ही प्रक्रिया सफ़ाई के बीच में crash हो।

## संदर्भ और प्रभावी कारक

- **कोई वैश्विक ट्रांज़ैक्शन नहीं।** सर्विसें अपने डेटा की मालिक हैं, और बाहरी सिस्टम आपके ट्रांज़ैक्शनों से नहीं जुड़ते। [ACID](https://en.wikipedia.org/wiki/ACID) गारंटियाँ हर सर्विस सीमा पर समाप्त होती हैं।
- **प्रभाव तुरंत दिखाई देते हैं।** दूसरे उपयोगकर्ता और सिस्टम मध्यवर्ती स्थिति देख या उस पर कार्य कर चुके हो सकते हैं: स्टॉक गिनती गिरी, शुल्क email हुआ।
- **पलटाव हमेशा सटीक नहीं।** कुछ क्रियाएँ शाब्दिक रूप से उलटी नहीं जा सकतीं। भेजा email अनभेजा नहीं हो सकता; एक refund एक नया ट्रांज़ैक्शन है, पुराने का हटाना नहीं; एक रद्द booking एक शुल्क ढो सकती है।
- **क्षतिपूर्ति भी विफल हो सकती है।** refund कॉल time out हो सकती है। क्षतिपूर्ति चलाने वाली प्रक्रिया crash हो सकती है।
- **क्रम मायने रखता है।** चरण अक्सर पहले वालों पर निर्भर होते हैं, इसलिए उलटाव आमतौर पर उल्टे क्रम में चलते हैं।
- **ऑपरेशन समय लेते हैं।** एक लंबी चलने वाली बिज़नेस प्रक्रिया मिनटों या दिनों में फैल सकती है, किसी भी lock के पकड़े जाने से कहीं अधिक।

## समाधान

बहु-चरणीय ऑपरेशन के हर चरण के लिए, आगे की क्रिया के साथ एक क्षतिपूर्ति क्रिया परिभाषित करें। हर चरण पूरा होते ही उसे टिकाऊ रूप से रिकॉर्ड करें। अगर एक बाद का चरण विफल होता है, तो रिकॉर्ड से वापस चलें और पूरे हुए चरणों के लिए क्षतिपूर्तियाँ चलाएँ, आमतौर पर उल्टे क्रम में।

क्षतिपूर्ति क्रिया एक अर्थपूर्ण व्युत्क्रम है, भौतिक नहीं:

| आगे की क्रिया | क्षतिपूर्ति क्रिया |
| --- | --- |
| SKU-123 की 3 इकाइयाँ आरक्षित करो | आरक्षण मुक्त करो |
| $84.00 शुल्क लो | $84.00 refund करो (शुल्क का संदर्भ देने वाला एक नया ट्रांज़ैक्शन) |
| courier pickup बुक करो | booking रद्द करो (संभवतः एक शुल्क के साथ) |
| “ऑर्डर पुष्ट” email भेजो | “ऑर्डर रद्द” email भेजो |

प्रतिभागी हैं:

- **समन्वयक**: आगे के चरण चलाता है, प्रगति रिकॉर्ड करता है, विफलता पहचानता है, और क्षतिपूर्ति चलाता है। यह एक केंद्रीय orchestrator हो सकता है या इवेंट पर प्रतिक्रिया करते स्वयं भागीदार।
- **क्षतिपूर्ति log**: कौन से चरण पूरे हुए इसका एक टिकाऊ रिकॉर्ड, उस डेटा के साथ जो हर क्षतिपूर्ति को चाहिए, जैसे charge ID या reservation ID।
- **चरण handlers**: वे सर्विसें जो आगे की और क्षतिपूर्ति क्रियाएँ करती हैं।
- **क्षतिपूर्तियाँ**: idempotent, पुनःप्रयास योग्य ऑपरेशन जो हर चरण के बिज़नेस प्रभाव को उलटते हैं।

काम चरणों में फैले locks के बिना आगे बढ़ता है, जो इस दृष्टिकोण को बढ़ने योग्य बनाता है, और जो मध्यवर्ती स्थितियों को दिखाई देने योग्य बनाता है। Hector Garcia-Molina और Kenneth Salem ने sagas पर अपने 1987 के पेपर में इस विचार को औपचारिक बनाया: एक दीर्घजीवी ट्रांज़ैक्शन छोटे ट्रांज़ैक्शनों के एक अनुक्रम में बँटता है, हर एक एक क्षतिपूर्ति ट्रांज़ैक्शन के साथ जोड़ा। आज [सागा](../सागा/) पूरे अनुक्रम और उसके समन्वय का नाम है; क्षतिपूर्ति ट्रांज़ैक्शन उसके अंदर उलटने का तंत्र है। आप एक पूरे saga framework के बिना क्षतिपूर्ति उपयोग कर सकते हैं (उदाहरण के लिए, एक अन्यथा स्थानीय ऑपरेशन में एक अकेले दुष्प्रभाव को पलटने के लिए), और हर saga जो अपने पहले चरण के बाद विफल हो सकता है क्षतिपूर्ति पर निर्भर है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant L as Compensation log
    participant I as Inventory
    participant P as Payments
    participant S as Shipping
    C->>I: reserve stock
    I-->>C: reservation r-91
    C->>L: record step 1 (r-91)
    C->>P: charge card
    P-->>C: charge ch-55
    C->>L: record step 2 (ch-55)
    C->>S: book courier
    S-->>C: rejected
    C->>L: mark compensating
    C->>P: refund ch-55
    C->>L: step 2 compensated
    C->>I: release r-91
    C->>L: step 1 compensated, order failed
```

समन्वयक हर आगे के चरण के बाद और हर क्षतिपूर्ति के बाद log में लिखता है, इसलिए किसी भी बिंदु पर एक crash फिर शुरू करने के लिए पर्याप्त जानकारी छोड़ता है। विफलता पर, यह पूरे हुए चरणों की उल्टे क्रम में क्षतिपूर्ति करता है। अगर एक क्षतिपूर्ति विफल होती है, तो यह पुनःप्रयास करता है; अगर वह विफल होती रहती है, तो ऑपरेशन छोड़ने के बजाय मानव ध्यान के लिए रखा जाता है।

## उदाहरण

नीचे का orchestrator चरणों को क्रम में चलाता है, हर चरण के बाद प्रगति सहेजता है, विफलता पर उल्टे क्रम में क्षतिपूर्ति करता है, backoff के साथ क्षतिपूर्तियों का पुनःप्रयास करता है, और एक crash के बाद log से फिर शुरू कर सकता है। हर क्षतिपूर्ति अपने आगे के चरण का output प्राप्त करती है, जैसे charge ID।

```typescript
export interface Step<Ctx, Out> {
  name: string;
  execute: (ctx: Ctx) => Promise<Out>;
  compensate: (ctx: Ctx, output: Out) => Promise<void>;
}

type StepRecord = { name: string; output: unknown; compensated: boolean };

export interface OperationLog {
  id: string;
  status: "running" | "compensating" | "completed" | "compensated" | "needs-attention";
  steps: StepRecord[];
  failure?: string;
}

export interface LogStore {
  save(log: OperationLog): Promise<void>;
  load(id: string): Promise<OperationLog | undefined>;
}

export class CompensationFailedError extends Error {
  constructor(public readonly operationId: string, public readonly step: string, cause: unknown) {
    super(`Compensation of "${step}" failed for ${operationId}`, { cause });
    this.name = "CompensationFailedError";
  }
}

export class CompensatingOrchestrator<Ctx> {
  constructor(
    private readonly steps: ReadonlyArray<Step<Ctx, any>>,
    private readonly store: LogStore,
    private readonly maxCompensationAttempts = 5,
  ) {}

  async run(id: string, ctx: Ctx): Promise<OperationLog> {
    const log: OperationLog = (await this.store.load(id)) ?? { id, status: "running", steps: [] };
    if (log.status === "compensating") return this.compensate(log, ctx);
    if (log.status !== "running") return log; // already finished; running twice is safe

    for (const step of this.steps.slice(log.steps.length)) {
      try {
        const output = await step.execute(ctx);
        log.steps.push({ name: step.name, output, compensated: false });
        await this.store.save(log);
      } catch (error) {
        log.status = "compensating";
        log.failure = `${step.name}: ${String(error)}`;
        await this.store.save(log);
        return this.compensate(log, ctx);
      }
    }
    log.status = "completed";
    await this.store.save(log);
    return log;
  }

  private async compensate(log: OperationLog, ctx: Ctx): Promise<OperationLog> {
    for (const record of [...log.steps].reverse()) {
      if (record.compensated) continue;
      const step = this.steps.find((s) => s.name === record.name);
      if (!step) throw new Error(`Unknown step ${record.name}`);

      for (let attempt = 1; ; attempt++) {
        try {
          await step.compensate(ctx, record.output);
          record.compensated = true;
          await this.store.save(log);
          break;
        } catch (error) {
          if (attempt >= this.maxCompensationAttempts) {
            log.status = "needs-attention";
            await this.store.save(log);
            throw new CompensationFailedError(log.id, record.name, error);
          }
          await new Promise((r) => setTimeout(r, 2 ** attempt * 200 + Math.random() * 200));
        }
      }
    }
    log.status = "compensated";
    await this.store.save(log);
    return log;
  }
}
```

यहाँ ऑर्डर चरण हैं। हर कॉल ऑर्डर ID और चरण से व्युत्पन्न एक idempotency key देती है, इसलिए एक पुनःप्रयास किया आगे का चरण या क्षतिपूर्ति कभी दो बार शुल्क या refund नहीं करती।

```typescript
interface PlaceOrder {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
  totalCents: number;
  currency: string;
  address: { postalCode: string; country: string };
}

const placeOrderSteps = [
  {
    name: "reserve-stock",
    execute: (o: PlaceOrder) => inventory.reserve(o.lines, { idempotencyKey: `${o.orderId}:reserve` }),
    compensate: (o: PlaceOrder, r: { reservationId: string }) =>
      inventory.release(r.reservationId, { idempotencyKey: `${o.orderId}:release` }),
  } satisfies Step<PlaceOrder, { reservationId: string }>,
  {
    name: "charge-card",
    execute: (o: PlaceOrder) =>
      payments.charge(o.customerId, o.totalCents, o.currency, { idempotencyKey: `${o.orderId}:charge` }),
    // A refund is a new transaction that references the original charge.
    compensate: (o: PlaceOrder, c: { chargeId: string }) =>
      payments.refund(c.chargeId, { reason: "order_failed", idempotencyKey: `${o.orderId}:refund` }),
  } satisfies Step<PlaceOrder, { chargeId: string }>,
  {
    name: "book-courier",
    execute: (o: PlaceOrder) => shipping.book(o.orderId, o.address, { idempotencyKey: `${o.orderId}:book` }),
    compensate: (o: PlaceOrder, b: { bookingId: string }) =>
      shipping.cancel(b.bookingId, { idempotencyKey: `${o.orderId}:cancel` }),
  } satisfies Step<PlaceOrder, { bookingId: string }>,
];

const orchestrator = new CompensatingOrchestrator<PlaceOrder>(placeOrderSteps, postgresLogStore);

const order: PlaceOrder = {
  orderId: "ord_2024_0611_7731",
  customerId: "cus_4410",
  lines: [{ sku: "SKU-123", quantity: 3 }],
  totalCents: 8_400,
  currency: "USD",
  address: { postalCode: "99723", country: "US" },
};

const result = await orchestrator.run(order.orderId, order);
if (result.status === "compensated") {
  await notifications.send(order.customerId, "order-could-not-ship", { orderId: order.orderId, reason: result.failure });
}

type Opts = { idempotencyKey: string };
declare const inventory: {
  reserve(lines: PlaceOrder["lines"], opts: Opts): Promise<{ reservationId: string }>;
  release(reservationId: string, opts: Opts): Promise<void>;
};
declare const payments: {
  charge(customerId: string, cents: number, currency: string, opts: Opts): Promise<{ chargeId: string }>;
  refund(chargeId: string, opts: Opts & { reason: string }): Promise<void>;
};
declare const shipping: {
  book(orderId: string, address: PlaceOrder["address"], opts: Opts): Promise<{ bookingId: string }>;
  cancel(bookingId: string, opts: Opts): Promise<void>;
};
declare const notifications: { send(customerId: string, template: string, data: object): Promise<void> };
declare const postgresLogStore: LogStore;
```

समस्या वाला प्रवाह अब साफ़-सुथरा समाप्त होता है: shipping booking अस्वीकार करता है, orchestrator शुल्क लौटाता है और स्टॉक मुक्त करता है, और ग्राहक को एक चुप शुल्क के बजाय एक स्पष्ट संदेश मिलता है। अगर प्रक्रिया refund के बाद crash होती है, तो उसी ऑर्डर ID के साथ `run` कॉल करने वाला एक पुनर्प्राप्ति job log को `compensating` स्थिति में पाता है, पहले से पूरा चिह्नित refund छोड़ता है, और स्टॉक मुक्त करता है। ग्राहक-सामने सूचना क्षतिपूर्तियों के बाहर होती है, क्योंकि “आपका ऑर्डर ship नहीं हो सका” एक नया बिज़नेस इवेंट है, एक पहले वाले का उलटाव नहीं।

## कब उपयोग करें

- एक बिज़नेस ऑपरेशन कई सर्विसों, डेटाबेस, या बाहरी सिस्टमों में फैला है जो एक अकेले atomic ट्रांज़ैक्शन से नहीं जुड़ सकते।
- हर चरण का एक अर्थपूर्ण बिज़नेस उलटाव है: मुक्त करना, refund, रद्द करना, credit।
- सभी चरणों में locks पकड़ना बहुत धीमा होगा, या असंभव क्योंकि एक भागीदार एक बाहरी API है।
- ऑपरेशन अस्थायी रूप से असुसंगत और मध्यवर्ती स्थितियों में दिखाई देना सह सकता है।
- आपको support और audit के लिए क्या हुआ और क्या पलटा गया इसका एक भरोसेमंद रिकॉर्ड चाहिए।

## कब उपयोग न करें

- जब सारा डेटा ट्रांज़ैक्शनों का समर्थन करने वाले एक डेटाबेस में रहता है। एक स्थानीय ट्रांज़ैक्शन उपयोग करें; यह सरल और मज़बूत है।
- जब एक चरण किसी स्वीकार्य तरीक़े से उलटा नहीं जा सकता, जैसे एक भौतिक shipment छोड़ना या जानकारी प्रकाशित करना। चरणों को पुनर्क्रमित करें ताकि अपरिवर्तनीय वाले अंत में आएँ, हर विफल हो सकने वाले चरण के बाद, और उन्हें वापसी न होने वाले बिंदु के रूप में मानें।
- जब मध्यवर्ती स्थितियाँ कभी किसी को दिखाई नहीं देनी चाहिए, उदाहरण के लिए एक बही में जो हमेशा संतुलित होनी चाहिए। एक ट्रांज़ैक्शन या एक ऐसा डिज़ाइन उपयोग करें जो मध्यवर्ती स्थिति से बचे।
- जब चरण इतने कसकर जुड़े हैं कि हर विफलता को एक अलग, हाथ से गढ़ी पुनर्प्राप्ति चाहिए। हर चरण का एक सामान्य व्युत्क्रम होने का दिखावा करने के बजाय प्रक्रिया को एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) से स्पष्ट रूप से model करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बिना साझा ट्रांज़ैक्शन प्रबंधक के सर्विसों और बाहरी सिस्टमों के पार काम करता है | केवल अंतिम सुसंगतता; दूसरे मध्यवर्ती स्थितियाँ देख और उन पर कार्य कर सकते हैं |
| कोई लंबे पकड़े वितरित locks नहीं, इसलिए चरण स्वतंत्र रूप से बढ़ते हैं | हर चरण को एक डिज़ाइन की, परीक्षित क्षतिपूर्ति चाहिए, काम लगभग दोगुना करते हुए |
| बिज़नेस-अर्थपूर्ण उलटाव वास्तविक दुनिया के नियमों में फ़िट होते हैं (refunds, रद्दीकरण शुल्क) | कुछ क्रियाओं का कोई वास्तविक व्युत्क्रम नहीं, या दुष्प्रभाव रहते हैं |
| टिकाऊ log एक audit trail और crash पुनर्प्राप्ति देता है | क्षतिपूर्तियाँ विफल हो सकती हैं और उन्हें पुनःप्रयास, alerts, और हाथ से हस्तक्षेप पथ चाहिए |
| मिनटों या दिनों तक चलने वाली लंबी प्रक्रियाओं को model कर सकता है | एक ही डेटा पर समवर्ती ऑपरेशन आंशिक रूप से लागू काम से टकरा सकते हैं |

केंद्रीय तनाव स्वायत्तता और अलगाव के बीच है। क्षतिपूर्ति ट्रांज़ैक्शन हर सर्विस को स्वतंत्र रूप से commit करने और वैश्विक locks के बिना काम करते रहने देते हैं, और क़ीमत यह है कि दूसरे ऑपरेशन ऐसा काम देख सकते हैं, और उस पर निर्भर हो सकते हैं, जो बाद में पलटा जाता है। एक product कुछ सेकंड के लिए एक ऐसे आरक्षण के कारण out of stock दिख सकता है जो मुक्त होने वाला है। चरणों को सावधानी से क्रमबद्ध करके (उलटने योग्य और विफल होने की संभावना वाले चरण पहले, अपरिवर्तनीय वाले अंत में), लंबित या अस्थायी स्थितियाँ उपयोग करके जिन्हें दूसरे पाठक पहचान सकें, और हर आगे के चरण और क्षतिपूर्ति को idempotent बनाकर नुक़सान घटाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **क्षतिपूर्तियों को [idempotent](https://en.wikipedia.org/wiki/Idempotence) बनाएँ।** crashes और पुनःप्रयासों के बाद एक क्षतिपूर्ति एक से अधिक बार चल सकती है। उदाहरण की तरह, प्रति चरण एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) उपयोग करें।
- **परिणाम पर कार्य करने से पहले सहेजें।** अगला शुरू करने से पहले हर पूरा हुआ चरण रिकॉर्ड करें। एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करें जब एक चरण का स्थानीय write और उसका बाहर जाने वाला संदेश एक साथ commit होने चाहिए।
- **अज्ञात परिणामों की क्षतिपूर्ति संभालें।** अगर एक आगे की कॉल time out हुई, तो आप नहीं जानते कि वह हुई या नहीं। क्षतिपूर्तियों को “पलटने को कुछ नहीं” सहना चाहिए, उदाहरण के लिए एक ऐसे शुल्क का refund जो मौजूद नहीं।
- **धुरी चरणों को अंत में रखें।** वह चरण पहचानें जिसके बाद ऑपरेशन को पूरा होना ही चाहिए (जैसे भुगतान capture करना या माल भेजना), और सुनिश्चित करें कि उसके बाद सब कुछ केवल पुनःप्रयास किया जा सके, कभी क्षतिपूर्ति नहीं।
- **हाथ से समाधान की योजना बनाएँ।** कुछ क्षतिपूर्तियाँ स्थायी रूप से विफल होंगी। उन्हें एक कतार पर route करें जिसकी operators समीक्षा करें, कार्य करने के लिए log में पर्याप्त संदर्भ के साथ।
- **अर्थपूर्ण locks पर विचार करें।** records को लंबित चिह्नित करें (`PENDING` स्थिति में एक ऑर्डर, एक आरक्षण जो समाप्त होता है) ताकि दूसरे ऑपरेशन अस्थायी काम को अंतिम काम से अलग बता सकें।
- **एक समन्वय शैली चुनें।** एक केंद्रीय समन्वयक ([ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/)) क्षतिपूर्ति क्रम को स्पष्ट और अनुसरण में आसान बनाता है; इवेंट-चालित भागीदार ([कोरियोग्राफ़ी](../कोरियोग्राफ़ी/)) सर्विसों को अलग करते हैं लेकिन लॉजिक को बिखेरते हैं।

## ज्ञात उपयोग

- भुगतान प्लेटफ़ॉर्म refunds और voids को मूल शुल्क का संदर्भ देने वाले अलग ऑपरेशनों के रूप में model करते हैं, जो डिज़ाइन से क्षतिपूर्ति है।
- टेम्पोरल, Camunda, और AWS Step Functions जैसे workflow engines लंबे चलने वाले workflows में क्षतिपूर्ति चरणों का समर्थन करते हैं।
- बिज़नेस प्रोसेस मॉडल एंड नोटेशन (BPMN) मानक में क्षतिपूर्ति इवेंट और क्षतिपूर्ति handlers शामिल हैं।
- माइक्रोसॉफ़्ट का Azure Architecture Center cloud workflows के लिए Compensating Transaction पैटर्न दस्तावेज़ित करता है, और Axon Framework और Eventuate Tram Java में saga समर्थन देते हैं।
- अलग प्रदाताओं से उड़ानें, होटल, और कारें आरक्षित करने वाले यात्रा booking सिस्टम एक बाद की booking विफल होने पर पूरे हुए आरक्षण रद्द करते हैं।

## संबंधित पैटर्न

- [सागा](../सागा/): स्थानीय ट्रांज़ैक्शनों और क्षतिपूर्तियों का अनुक्रम, और उसके चारों ओर का समन्वय।
- [टू-फ़ेज़ कमिट](../टू-फ़ेज़-कमिट/): atomic विकल्प, केवल तब व्यवहार्य जब सभी भागीदार इसका समर्थन करें और रुकना स्वीकार्य हो।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): आगे के चरणों और क्षतिपूर्तियों को पुनःप्रयास करने में सुरक्षित बनाता है।
- [रीट्राई](../रीट्राई/): क्षतिपूर्ति का निर्णय लेने से पहले, एक क्षणिक विफलता की पहली प्रतिक्रिया।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): प्रगति को विश्वसनीय रूप से रिकॉर्ड करता है और चरण इवेंट एक साथ प्रकाशित करता है।
- [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/): एक केंद्रीय समन्वयक जो चरण और क्षतिपूर्तियाँ चलाता है।
- [कोरियोग्राफ़ी](../कोरियोग्राफ़ी/): भागीदार इवेंट पर प्रतिक्रिया करते हैं, क्षतिपूर्ति ट्रिगर करने वाले विफलता इवेंट सहित।
- [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/): पुनर्प्राप्ति लॉजिक जटिल होने पर स्पष्ट स्टेट के साथ एक बहु-चरणीय प्रक्रिया model करता है।

## संदर्भ और आगे पढ़ने के लिए

- Hector Garcia-Molina और Kenneth Salem, “Sagas”, *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*, ACM, 1987। <https://doi.org/10.1145/38713.38742>
- Jim Gray और Andreas Reuter, *Transaction Processing: Concepts and Techniques*, Morgan Kaufmann, 1992।
- Microsoft, “Compensating Transaction pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Microsoft, “Saga design pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Chris Richardson, “Pattern: Saga”, microservices.io। <https://microservices.io/patterns/data/saga.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 4, “Managing transactions with sagas”। <https://www.manning.com/books/microservices-patterns>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017।
- Wikipedia, “Compensating transaction”। <https://en.wikipedia.org/wiki/Compensating_transaction>
