---
title: चेन ऑफ़ रिस्पॉन्सिबिलिटी
slug: चेन-ऑफ़-रिस्पॉन्सिबिलिटी
category: object-oriented-design
kind: pattern
summary: किसी रिक्वेस्ट को हैंडलर ऑब्जेक्ट की एक श्रृंखला में तब तक आगे बढ़ाएँ जब तक उनमें से कोई एक उस पर निर्णय न ले ले, ताकि भेजने वाले को कभी यह जानने की ज़रूरत न पड़े कि कौन-सा हैंडलर कार्रवाई करेगा।
aliases:
  - कमांड की श्रृंखला
  - मिडलवेयर श्रृंखला
  - Chain of Command
  - Middleware chain
tags:
  - gof
  - behavioral
  - decoupling
  - middleware
related:
  - डेकोरेटर
  - कंपोज़िट
  - कमांड
  - इंटरसेप्टर
  - पाइप-और-फ़िल्टर
  - रूटिंग-स्लिप
  - कंटेंट-आधारित-राउटर
  - स्ट्रैटेजी
---
# चेन ऑफ़ रिस्पॉन्सिबिलिटी

## सारांश

चेन ऑफ़ रिस्पॉन्सिबिलिटी एक इंटरफ़ेस साझा करने वाले हैंडलर ऑब्जेक्ट की एक कतार बनाता है। एक रिक्वेस्ट श्रृंखला के शीर्ष पर प्रवेश करती है, और हर हैंडलर या तो उससे निपटता है या उसे अगले को सौंप देता है। भेजने वाला केवल पहले हैंडलर से बात करता है, इसलिए आप रिक्वेस्ट भेजने वाले कोड को छुए बिना उन नियमों को जोड़, हटा और पुनर्व्यवस्थित कर सकते हैं जो किसी रिक्वेस्ट पर निर्णय लेते हैं।

## अन्य नाम

कमांड की श्रृंखला (Chain of Command) एक पुराना अनौपचारिक नाम है। वेब फ़्रेमवर्क में यही विचार मिडलवेयर, मिडलवेयर श्रृंखला (Middleware chain) या फ़िल्टर श्रृंखला के नाम से जाना जाता है, हालाँकि ये रूप आमतौर पर रिक्वेस्ट का दावा करने वाले पहले हैंडलर पर रुकने के बजाय हर हैंडलर को कुछ काम करने देते हैं।

## उद्देश्य

किसी रिक्वेस्ट को संभालने का मौक़ा एक से अधिक ऑब्जेक्ट को देकर रिक्वेस्ट भेजने वाले को उसके प्राप्तकर्ता से कपल होने से बचाना। प्राप्त करने वाले ऑब्जेक्ट को श्रृंखला में जोड़ें और रिक्वेस्ट को श्रृंखला में तब तक आगे बढ़ाएँ जब तक कोई ऑब्जेक्ट उसे संभाल न ले। यह [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) पुस्तक के शब्दों के क़रीब है, और यह उन दो विचारों को पकड़ता है जो मायने रखते हैं: भेजने वाला प्राप्तकर्ता नहीं चुनता, और प्राप्तकर्ता एक ऐसे क्रम में व्यवस्थित होते हैं जो प्राथमिकता व्यक्त करता है।

## समस्या

किसी ऑनलाइन दुकान की रिफ़ंड सर्विस की कल्पना करें। एक ग्राहक पैसे वापस माँगता है, और किसी व्यक्ति या चीज़ को निर्णय लेना होता है। पहला संस्करण एक अकेला नियम था: $25 से कम के रिफ़ंड स्वचालित रूप से स्वीकृत होते हैं, बाकी सब एक सपोर्ट एजेंट के पास जाता है। फिर व्यवसाय बढ़ा।

- “मेरा मन बदल गया” वाले रिफ़ंड 30-दिन की वापसी अवधि के बाद अस्वीकार किए जाते हैं, लेकिन क्षतिग्रस्त सामान किसी भी समय रिफ़ंड योग्य है।
- फ़्रॉड टीम द्वारा चिह्नित ग्राहकों को राशि चाहे जो हो, फ़ाइनेंस कतार के लिए रोका जाना चाहिए।
- सपोर्ट एजेंट अपने स्तर पर $150 तक स्वीकृत कर सकते हैं। उससे ऊपर, एक मैनेजर स्वीकृति देता है।
- छुट्टियों के मौसम में वापसी अवधि 60 दिन तक बढ़ जाती है।

इससे जो कोड पनपा वह एक दर्जन नेस्टेड शर्तों वाला एक फ़ंक्शन है:

```typescript
async function decideRefund(req: RefundRequest): Promise<Decision> {
  if (req.reason === "changed-mind" && req.daysSinceDelivery > returnWindowDays()) {
    return { outcome: "rejected", by: "policy", note: "outside return window" };
  }
  const risk = await riskService.score(req.customerId);
  if (risk > 0.8) return { outcome: "escalated", queue: "finance", note: "risk hold" };
  if (req.amountCents <= 2_500 && req.reason !== "not-received") return { outcome: "approved", by: "auto" };
  if (req.amountCents <= 15_000) return { outcome: "approved", by: "support-agent" };
  // ...and the manager rules, the seasonal rules, the marketplace-seller rules
  return { outcome: "escalated", queue: "manager", note: "over agent limit" };
}
```

हर नियम सरल है, लेकिन फ़ंक्शन नहीं। जाँचों का क्रम बिज़नेस नीति है (फ़्रॉड को स्वतः-स्वीकृति से पहले चलना चाहिए), फिर भी वह कंट्रोल फ़्लो में दबा हुआ है। मार्केटप्लेस टीम चाहती है कि विक्रेता अपना पहला चरण स्वयं कॉन्फ़िगर करें। एजेंट सीमा का टेस्ट करने का मतलब है रिस्क सर्विस को स्टब करना। एक प्रोडक्ट मैनेजर पूछता है “दिसंबर में किसी चिह्नित ग्राहक के $200 के क्षतिग्रस्त-सामान रिफ़ंड का क्या होता है?” और पूरा कोड पढ़े बिना कोई जवाब नहीं दे सकता।

## संदर्भ और प्रभावी कारक

- **कई ऑब्जेक्ट किसी रिक्वेस्ट को संभाल सकते हैं, और किसे संभालना चाहिए यह रन टाइम पर तय होता है।** राशि, कारण, ग्राहक और मौसम सभी मायने रखते हैं।
- **क्रम नीति व्यक्त करता है।** कुछ नियमों को दूसरों से पहले चलना चाहिए, और व्यवसाय वह क्रम बदलता है।
- **भेजने वाले को प्राप्तकर्ताओं को नहीं जानना चाहिए।** रिफ़ंड एंडपॉइंट को इसकी परवाह नहीं होनी चाहिए कि कोई नियम इन-प्रोसेस रहता है, किसी रिस्क सर्विस को कॉल करता है, या अगली तिमाही में बदल दिया जाएगा।
- **नियम स्वतंत्र रूप से आते-जाते हैं।** एक मौसमी नियम दिसंबर में जोड़ा और जनवरी में हटाया जाना चाहिए, दूसरों को संपादित किए बिना।
- **कुछ रिक्वेस्ट शायद बिल्कुल न संभाली जाएँ।** आपको “किसी ने इसका दावा नहीं किया” के लिए एक स्पष्ट जवाब चाहिए।
- **इनडायरेक्शन रास्ते को छिपाता है।** जब कोई निर्णय कई ऑब्जेक्ट में फैला हो, तो यह पता लगाना कि किसने निर्णय लिया, अपने आप में एक डीबगिंग काम बन जाता है।

## समाधान

हर नियम को एक साझा इंटरफ़ेस के पीछे उसका अपना हैंडलर ऑब्जेक्ट दें, जिसमें एक मेथड हो, जैसे `handle(request)`। हर हैंडलर अपने उत्तराधिकारी का रेफ़रेंस रखता है। जब कोई रिक्वेस्ट आती है, तो हैंडलर जाँचता है कि क्या वह ज़िम्मेदार है। अगर हाँ, तो वह एक परिणाम लौटाता है। अगर नहीं, तो वह रिक्वेस्ट को अपने उत्तराधिकारी को आगे भेजता है। क्लाइंट श्रृंखला एक बार बनाता है, स्टार्टअप पर या कॉन्फ़िगरेशन से, और हर रिक्वेस्ट शीर्ष को भेजता है।

प्रतिभागी हैं:

- **हैंडलर**: रिक्वेस्ट संभालने का इंटरफ़ेस, साथ में (वैकल्पिक रूप से) उत्तराधिकारी की कड़ी।
- **कंक्रीट हैंडलर**: अलग-अलग नियम। हर एक उन रिक्वेस्ट को संभालता है जिनके लिए वह ज़िम्मेदार है और बाकी को आगे भेजता है।
- **क्लाइंट**: श्रृंखला को जोड़ता है और रिक्वेस्ट उसके पहले हैंडलर को सौंपता है।

श्रृंखला निर्णय लेने वालों की एक [लिंक्ड लिस्ट](https://en.wikipedia.org/wiki/Linked_list) है, और यह पैटर्न एक बड़ी शर्त के बदले कई छोटी शर्तें देता है जिनमें से हर एक केवल अपना काम जानती है। भेजने वाले और प्राप्तकर्ता के बीच [कपलिंग](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) घटकर श्रृंखला के शीर्ष के एक अकेले रेफ़रेंस तक रह जाती है।

व्यवहार में दो आकार आम हैं। **पारंपरिक** आकार में, रिक्वेस्ट का दावा करने वाला पहला हैंडलर यात्रा समाप्त कर देता है, जैसा रिफ़ंड उदाहरण में है। **पाइपलाइन** आकार में, जिसका उपयोग HTTP [मिडलवेयर](https://en.wikipedia.org/wiki/Middleware) करता है, हर हैंडलर कुछ काम कर सकता है और फिर अगले को कॉल कर सकता है, और कोई भी हैंडलर जल्दी रुक सकता है (उदाहरण के लिए, एक ऑथेंटिकेशन जाँच जो रिक्वेस्ट को अस्वीकार करती है)। दोनों एक ही पैटर्न हैं; वे इस बात में अलग हैं कि आगे भेजना अपवाद है या नियम।

## संरचना

```mermaid
classDiagram
    class Client
    class RefundHandler {
        <<interface>>
        +setNext(handler) RefundHandler
        +handle(request) Promise~Decision~
    }
    class BaseRefundHandler {
        <<abstract>>
        -next: RefundHandler
        #passOn(request) Promise~Decision~
    }
    class ReturnWindowPolicy
    class FraudScreen
    class AutoApprove
    class AgentApproval
    class ManagerEscalation
    Client --> RefundHandler : sends to head
    RefundHandler <|.. BaseRefundHandler
    BaseRefundHandler <|-- ReturnWindowPolicy
    BaseRefundHandler <|-- FraudScreen
    BaseRefundHandler <|-- AutoApprove
    BaseRefundHandler <|-- AgentApproval
    BaseRefundHandler <|-- ManagerEscalation
    BaseRefundHandler o--> RefundHandler : next
```

क्लाइंट केवल पहले हैंडलर का रेफ़रेंस रखता है। हर कंक्रीट हैंडलर एक छोटी बेस क्लास को विस्तारित करता है जो उत्तराधिकारी को संग्रहीत करती है और एक `passOn` सहायक देती है। एक रिक्वेस्ट `ReturnWindowPolicy` से `FraudScreen` तक, फिर `AutoApprove` तक, और इसी तरह आगे तब तक जाती है जब तक उनमें से कोई एक निर्णय न लौटाए। `ManagerEscalation` अंत में सब कुछ पकड़ने वाले के रूप में बैठता है, ताकि हर रिक्वेस्ट को जवाब मिले।

## उदाहरण

पहले डोमेन टाइप आते हैं। एक डिस्क्रिमिनेटेड यूनियन हर संभावित परिणाम को स्पष्ट बनाता है:

```typescript
type RefundReason = "damaged" | "late" | "changed-mind" | "not-received";

interface RefundRequest {
  id: string;
  orderId: string;
  customerId: string;
  amountCents: number;
  reason: RefundReason;
  daysSinceDelivery: number;
}

type Decision =
  | { outcome: "approved"; by: string }
  | { outcome: "rejected"; by: string; note: string }
  | { outcome: "escalated"; queue: "manager" | "finance"; note: string };

interface RefundHandler {
  setNext(next: RefundHandler): RefundHandler;
  handle(request: RefundRequest): Promise<Decision>;
}

abstract class BaseRefundHandler implements RefundHandler {
  private next?: RefundHandler;

  setNext(next: RefundHandler): RefundHandler {
    this.next = next;
    return next; // returning the successor allows a.setNext(b).setNext(c)
  }

  protected passOn(request: RefundRequest): Promise<Decision> {
    if (this.next) return this.next.handle(request);
    return Promise.resolve({ outcome: "escalated", queue: "manager", note: "no rule matched" });
  }

  abstract handle(request: RefundRequest): Promise<Decision>;
}
```

हर नियम एक छोटी क्लास है जो केवल अपनी शर्त जानती है:

```typescript
class ReturnWindowPolicy extends BaseRefundHandler {
  constructor(private readonly windowDays: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    if (req.reason === "changed-mind" && req.daysSinceDelivery > this.windowDays) {
      return { outcome: "rejected", by: "policy", note: `outside ${this.windowDays}-day return window` };
    }
    return this.passOn(req);
  }
}

interface RiskService { score(customerId: string): Promise<number> }

class FraudScreen extends BaseRefundHandler {
  constructor(private readonly risk: RiskService, private readonly threshold: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    const score = await this.risk.score(req.customerId);
    if (score >= this.threshold) {
      return { outcome: "escalated", queue: "finance", note: `risk score ${score.toFixed(2)}` };
    }
    return this.passOn(req);
  }
}

class AutoApprove extends BaseRefundHandler {
  constructor(private readonly limitCents: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    // "Not received" needs a carrier check, so it never auto-approves.
    if (req.amountCents <= this.limitCents && req.reason !== "not-received") {
      return { outcome: "approved", by: "auto" };
    }
    return this.passOn(req);
  }
}

class AgentApproval extends BaseRefundHandler {
  constructor(private readonly limitCents: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    if (req.amountCents <= this.limitCents) return { outcome: "approved", by: "support-agent" };
    return this.passOn(req);
  }
}

class ManagerEscalation extends BaseRefundHandler {
  async handle(req: RefundRequest): Promise<Decision> {
    return { outcome: "escalated", queue: "manager", note: `${req.amountCents / 100} USD needs sign-off` };
  }
}
```

क्लाइंट श्रृंखला को एक बार जोड़ता है। इस कोड में क्रम ही नीति है, और यह ऊपर से नीचे पढ़ा जाता है:

```typescript
const risk: RiskService = {
  score: async (customerId) => (customerId.startsWith("watch-") ? 0.93 : 0.12),
};

function buildRefundChain(season: "regular" | "holiday"): RefundHandler {
  const head = new ReturnWindowPolicy(season === "holiday" ? 60 : 30);
  head
    .setNext(new FraudScreen(risk, 0.8))
    .setNext(new AutoApprove(2_500))
    .setNext(new AgentApproval(15_000))
    .setNext(new ManagerEscalation());
  return head;
}

const refunds = buildRefundChain("regular");

console.log(await refunds.handle({
  id: "rf-1001", orderId: "ord-77", customerId: "c-42",
  amountCents: 1_899, reason: "damaged", daysSinceDelivery: 3,
})); // { outcome: "approved", by: "auto" }

console.log(await refunds.handle({
  id: "rf-1002", orderId: "ord-78", customerId: "watch-9",
  amountCents: 9_000, reason: "late", daysSinceDelivery: 1,
})); // { outcome: "escalated", queue: "finance", note: "risk score 0.93" }
```

छुट्टियों की नीति पर स्विच करना एक अलग श्रृंखला है, `if` स्टेटमेंट का अलग सेट नहीं। प्रोडक्ट मैनेजर के प्रश्न का जवाब अब एक ही जगह है: सूची पर चलें।

TypeScript में अक्सर आपको क्लासों की ज़रूरत ही नहीं होती। एक फ़ंक्शन जो रिक्वेस्ट और एक `next` कॉलबैक प्राप्त करता है, उसी पैटर्न का पाइपलाइन आकार है, और Express, Koa और इसी तरह के फ़्रेमवर्क ऐसे ही काम करते हैं:

```typescript
type Next<Req, Res> = (req: Req) => Promise<Res>;
type Middleware<Req, Res> = (req: Req, next: Next<Req, Res>) => Promise<Res>;

function compose<Req, Res>(handlers: Middleware<Req, Res>[], last: Next<Req, Res>): Next<Req, Res> {
  return handlers.reduceRight<Next<Req, Res>>((next, handler) => (req) => handler(req, next), last);
}

const timing: Middleware<RefundRequest, Decision> = async (req, next) => {
  const started = performance.now();
  const decision = await next(req);
  console.log(`refund ${req.id}: ${decision.outcome} in ${(performance.now() - started).toFixed(1)} ms`);
  return decision;
};

const autoApprove = (limitCents: number): Middleware<RefundRequest, Decision> =>
  async (req, next) => (req.amountCents <= limitCents ? { outcome: "approved", by: "auto" } : next(req));

const decide = compose<RefundRequest, Decision>(
  [timing, autoApprove(2_500)],
  async (req) => ({ outcome: "escalated", queue: "manager", note: `review ${req.id}` }),
);
```

`timing` हमेशा आगे भेजता है और परिणाम को लपेटता है, जबकि `autoApprove` निर्णय ले पाने पर यात्रा रोक देता है। दोनों एक ही सिग्नेचर में फ़िट होते हैं, और यही बात मिडलवेयर को मिलाना और पुनर्व्यवस्थित करना इतना आसान बनाती है।

## कब उपयोग करें

- एक से अधिक ऑब्जेक्ट किसी रिक्वेस्ट को संभाल सकते हैं, और सही ऑब्जेक्ट रिक्वेस्ट की सामग्री या रन-टाइम स्थितियों पर निर्भर करता है।
- नियमों को आज़माने का क्रम स्वयं एक बदलने वाली नीति है, जैसे स्वीकृति सीमाएँ, छूट की प्राथमिकता, या सपोर्ट टिकट की छँटाई।
- आप भेजने वाले या दूसरे नियमों को संपादित किए बिना नियम (मौसमी, हर टेनेंट के लिए, हर फ़ीचर फ़्लैग के लिए) जोड़ना या हटाना चाहते हैं।
- आप एक रिक्वेस्ट पाइपलाइन बना रहे हैं जहाँ क्रॉस-कटिंग चरण (ऑथेंटिकेशन, लॉगिंग, दर जाँच, कम्प्रेशन) एक कोर हैंडलर को लपेटते हैं, जैसे HTTP मिडलवेयर में।
- इवेंट को किसी विशिष्ट ऑब्जेक्ट से अधिक सामान्य ऑब्जेक्ट तक तब तक ऊपर उठना चाहिए जब तक कोई उन्हें संभाल न ले, जैसे UI का एक क्लिक जो बटन से उसके पैनल और फिर उसकी विंडो तक जाता है।

## कब उपयोग न करें

- एक फ़ील्ड ठीक एक हैंडलर चुनता है। एक लुकअप टेबल या एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) हर उम्मीदवार से बारी-बारी पूछे बिना प्राप्तकर्ता को सीधे चुनता है।
- हर रिक्वेस्ट को एक तय क्रम में हर चरण द्वारा संसाधित होना चाहिए और कोई भी जल्दी नहीं रुक सकता। वह [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) है, और उसे एक श्रृंखला के रूप में मॉडल करना बिना लाभ के आगे भेजने का बॉयलरप्लेट जोड़ता है।
- चरणों का क्रम हर संदेश के लिए अलग है और उसके साथ यात्रा करना चाहिए। एक [रूटिंग स्लिप](../रूटिंग-स्लिप/) यात्रा कार्यक्रम को वायरिंग में तय करने के बजाय संदेश से जोड़ देता है।
- दो या तीन स्थिर नियम हैं। एक छोटा `if`/`else` क्रम अधिक स्पष्ट है, डीबग करना आसान है, और पूरी नीति एक स्क्रीन पर दिखाता है।
- आपको एक निश्चित जवाब चाहिए और “अंत से गिर गया” आप सह नहीं सकते। अगर आप एक अंतिम हैंडलर या डिफ़ॉल्ट डिज़ाइन नहीं कर सकते, तो पैटर्न का मुख्य जोखिम आपका मुख्य जोखिम बन जाता है।
- विलंबता मायने रखती है और श्रृंखला लंबी है। बीस हैंडलर पर चलना, जिनमें से कुछ रिमोट सेवाओं को कॉल करते हैं, जुड़ता जाता है; इसके बजाय पहले से गणना करें या इंडेक्स बनाएँ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भेजने वाला केवल श्रृंखला का शीर्ष जानता है, प्राप्तकर्ताओं को नहीं | जब तक आप एक अंतिम हैंडलर न जोड़ें, कोई गारंटी नहीं कि रिक्वेस्ट संभाली जाएगी |
| हर नियम अपनी छोटी, टेस्ट योग्य इकाई में रहता है | निर्णय का रास्ता कई ऑब्जेक्ट में फैला है और डीबगर में देखना कठिन है |
| वायरिंग बदलकर नियम जोड़े, हटाए या पुनर्व्यवस्थित किए जा सकते हैं | क्रम के बग सूक्ष्म होते हैं: जल्दी रखा गया एक व्यापक नियम बाद वालों को चुपचाप ढक देता है |
| श्रृंखलाएँ कॉन्फ़िगरेशन से, हर टेनेंट या हर मौसम के लिए बनाई जा सकती हैं | लंबी श्रृंखलाएँ विलंबता और स्टैक गहराई जोड़ती हैं |
| पाइपलाइन रूप क्रॉस-कटिंग सरोकारों को साफ़-सुथरे ढंग से जोड़ता है | रिक्वेस्ट को बदलने वाले हैंडलर श्रृंखला को ऐसे तरीकों से क्रम-निर्भर बना देते हैं जिनके बारे में तर्क करना कठिन है |

केंद्रीय तनाव व्यवस्था के लचीलेपन और परिणाम की दृश्यता के बीच है। एक अकेला फ़ंक्शन हर नियम और उसका क्रम एक साथ दिखाता है; एक श्रृंखला हर नियम को स्वतंत्र रूप से विकसित होने देती है लेकिन “यह किसने तय किया?” को एक ऐसा प्रश्न बना देती है जिसका जवाब आपको लॉगिंग या ट्रेसिंग से देना पड़ता है। पैटर्न तब फ़ायदेमंद है जब नियम उतनी बार बदलते हैं जितनी बार लोगों को पूरी नीति पढ़ने की ज़रूरत नहीं पड़ती, और जब आप श्रृंखला जोड़ने वाले कोड को वह पठनीय जगह बनाते हैं जहाँ नीति का क्रम रहता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा एक अंतिम हैंडलर रखें।** अंत में सब कुछ पकड़ने वाला (एस्केलेट करना, अस्वीकार करना, या “नहीं संभाला गया” परिणाम लौटाना) रिक्वेस्ट को गायब होने से रोकता है। अगर आप एक सेंटिनल पसंद करते हैं, तो डिफ़ॉल्ट उत्तराधिकारी के रूप में एक [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) का उपयोग करें।
- **दर्ज करें कि किसने निर्णय लिया।** परिणाम में हैंडलर का नाम शामिल करें, जैसा ऊपर `by` और `queue` फ़ील्ड करते हैं, या हर हैंडलर के लिए एक लॉग लाइन या ट्रेसिंग स्पैन उत्पन्न करें। इसके बिना श्रृंखला को डीबग करना अनुमान लगाना है।
- **जोड़ने को एक जगह रखें।** श्रृंखलाएँ एक फ़ैक्टरी फ़ंक्शन में या कॉन्फ़िगरेशन से बनाएँ। जिस श्रृंखला की कड़ियाँ कई मॉड्यूल में सेट की गई हों, उसे पढ़ना असंभव है।
- **तय करें कि हैंडलर रिक्वेस्ट को बदल सकते हैं या नहीं।** केवल-पढ़ने योग्य रिक्वेस्ट हैंडलर को स्वतंत्र बनाती हैं। अगर बाद के हैंडलर को पहले वालों द्वारा गणना किया गया डेटा चाहिए, तो साझा स्टेट बदलने के बजाय उसे स्पष्ट रूप से जोड़ें (उदाहरण के लिए, टाइप किए गए फ़ील्ड वाला एक कॉन्टेक्स्ट ऑब्जेक्ट)।
- **चक्रों पर नज़र रखें।** `setNext` से श्रृंखला बनाने पर किसी हैंडलर को स्वयं से या किसी पहले वाले से जोड़ना संभव हो जाता है, जो हमेशा के लिए लूप करता है। एक ऐरे से बनाना, जैसा `compose` करता है, इससे बचाता है।
- **पैरेंट को उत्तराधिकारी के रूप में उपयोग करें।** ट्री-आकार की संरचनाओं में, GoF पुस्तक सुझाव देती है कि किसी कंपोनेंट का पैरेंट उसके उत्तराधिकारी का काम करे, और UI इवेंट बबलिंग और हेल्प सिस्टम ऐसे ही काम करते हैं। यह पैटर्न को [कंपोज़िट](../कंपोज़िट/) के साथ जोड़ता है।
- **हर हैंडलर को अकेले और श्रृंखला को पूरी तरह टेस्ट करें।** एक हैंडलर को एक नकली उत्तराधिकारी के साथ टेस्ट किया जा सकता है जो दर्ज करता है कि क्या उसे कॉल किया गया। क्रम को पक्का करने के लिए जोड़ी गई श्रृंखला पर कुछ टेबल-संचालित टेस्ट रखें।
- **इसे डेकोरेटर से अलग करें।** एक [डेकोरेटर](../डेकोरेटर/) हमेशा डेलिगेट करता है और कॉल के चारों ओर व्यवहार जोड़ता है; एक श्रृंखला हैंडलर डेलिगेट न करने का निर्णय ले सकता है। मिडलवेयर बीच में बैठता है, इसीलिए उसे अक्सर दोनों नामों से वर्णित किया जाता है।

## ज्ञात उपयोग

- Node.js वेब फ़्रेमवर्क Express और Koa रिक्वेस्ट संभालने को मिडलवेयर फ़ंक्शन की एक श्रृंखला के रूप में संरचित करते हैं जो एक `next` कॉलबैक प्राप्त करते हैं।
- ASP.NET Core अपनी रिक्वेस्ट पाइपलाइन मिडलवेयर कंपोनेंट से बनाता है, जिनमें से हर एक रिक्वेस्ट को आगे भेज सकता है या उसे बीच में रोक सकता है।
- Jakarta (पहले Java) Servlet API `Filter` और `FilterChain` परिभाषित करता है, जहाँ हर फ़िल्टर जारी रखने के लिए `chain.doFilter` कॉल करता है।
- [DOM इवेंट](https://en.wikipedia.org/wiki/DOM_events) लक्ष्य एलिमेंट से उसके पूर्वजों तक ऊपर उठते हैं जब तक कोई लिसनर प्रसार को रोक न दे।
- अधिकांश भाषाओं में [एक्सेप्शन हैंडलिंग](https://en.wikipedia.org/wiki/Exception_handling) कॉल स्टैक में तब तक ऊपर चलती है जब तक कोई मेल खाने वाला हैंडलर एक्सेप्शन को पकड़ न ले, यह रनटाइम द्वारा बनाई गई एक श्रृंखला है।
- Design Patterns पुस्तक यूज़र इंटरफ़ेस टूलकिट में संदर्भ-संवेदी हेल्प का हवाला देती है, जहाँ एक हेल्प रिक्वेस्ट किसी विजेट से उसके कंटेनरों तक तब तक जाती है जब तक किसी के पास दिखाने के लिए हेल्प न हो।

## संबंधित पैटर्न

- [डेकोरेटर](../डेकोरेटर/): संरचना में समान, लेकिन एक डेकोरेटर हमेशा आगे भेजता है और व्यवहार जोड़ता है; एक श्रृंखला हैंडलर रिक्वेस्ट को रोक सकता है।
- [कंपोज़िट](../कंपोज़िट/): किसी कंपोनेंट का पैरेंट अक्सर उसके उत्तराधिकारी का काम करता है, जो एक ट्री में बबलिंग व्यवहार देता है।
- [कमांड](../कमांड/): श्रृंखला में आगे बढ़ाई गई रिक्वेस्ट अक्सर कमांड ऑब्जेक्ट होती हैं, जिससे उन्हें लॉग, कतारबद्ध या रीट्राई करना आसान हो जाता है।
- [इंटरसेप्टर](../इंटरसेप्टर/): फ़्रेमवर्क इंटरसेप्शन बिंदु उपलब्ध कराते हैं जो आमतौर पर हैंडलर की एक श्रृंखला के रूप में लागू होते हैं।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): हर फ़िल्टर हर आइटम को क्रम से संसाधित करता है; एक श्रृंखला आमतौर पर एक हैंडलर को रिक्वेस्ट का दावा करने देती है।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): संदेश अपने चरणों की सूची स्वयं साथ रखता है, बजाय इसके कि चरण सिस्टम में वायर किए जाएँ।
- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): संदेश की एक बार जाँच करता है और उसे हर हैंडलर को बारी-बारी पेश करने के बजाय सीधे एक प्राप्तकर्ता को भेजता है।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): एक क्लाइंट पहले से एक एल्गोरिद्म चुनता है; एक श्रृंखला उम्मीदवारों को आपस में तय करने देती है।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Chain of Responsibility की मूल कैटलॉग प्रविष्टि।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। बचे हुए पैटर्न वाले परिशिष्ट में Chain of Responsibility को कवर करती है।
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। Routing Slip और Content-Based Router, इस पैटर्न के मैसेजिंग वाले चचेरे भाई। <https://www.enterpriseintegrationpatterns.com/>
- Microsoft, “ASP.NET Core Middleware”, Microsoft Learn। <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/>
- Express, “Using middleware”। <https://expressjs.com/en/guide/using-middleware.html>
- Refactoring.Guru, “Chain of Responsibility”। <https://refactoring.guru/design-patterns/chain-of-responsibility>
- Wikipedia, “Chain-of-responsibility pattern”। <https://en.wikipedia.org/wiki/Chain-of-responsibility_pattern>
