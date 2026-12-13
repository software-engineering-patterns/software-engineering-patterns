---
title: ऑर्केस्ट्रेशन
slug: ऑर्केस्ट्रेशन
category: cloud
kind: pattern
summary: एक बहु-चरणीय प्रक्रिया का प्रभारी एक समन्वयक रखें, ताकि वह हर सर्विस को बताए कि क्या करना है, प्रगति ट्रैक करे, और तय करे कि आगे क्या होगा, क्षतिपूर्ति सहित।
aliases:
  - ऑर्केस्ट्रेशन
  - वाद्यवृंद-संचालन
  - सर्विस ऑर्केस्ट्रेशन
  - Orchestration
  - Service orchestration
  - Workflow orchestration
  - Orchestration-based saga
tags:
  - microservices
  - workflow
  - distributed-systems
  - messaging
related:
  - कोरियोग्राफ़ी
  - सागा
  - प्रोसेस-मैनेजर
  - शेड्यूलर-एजेंट-सुपरवाइज़र
  - कम्पेन्सेटिंग-ट्रांज़ैक्शन
  - रूटिंग-स्लिप
  - कोरिलेशन-आइडेंटिफ़ायर
  - आइडेम्पोटेंट-रिसीवर
---
# ऑर्केस्ट्रेशन

## सारांश

ऑर्केस्ट्रेशन में, एक समर्पित समन्वयक एक बहु-चरणीय बिज़नेस प्रक्रिया की परिभाषा का मालिक है। यह भाग लेने वाली सर्विसों को एक बार में एक चरण commands भेजता है, हर परिणाम रिकॉर्ड करता है, और तय करता है कि आगे क्या करना है, जिसमें यह भी शामिल है कि एक बाद का चरण विफल होने पर पहले के चरणों को कैसे पलटना है। भागीदार अपना काम करते हैं और वापस रिपोर्ट करते हैं; उन्हें जानने की ज़रूरत नहीं कि एक बड़ी प्रक्रिया मौजूद है।

## अन्य नाम

सर्विस ऑर्केस्ट्रेशन (service orchestration), workflow ऑर्केस्ट्रेशन (workflow orchestration)। वितरित ट्रांज़ैक्शनों पर लागू, यह एक ऑर्केस्ट्रेशन-आधारित saga है। समन्वयक को विभिन्न रूप से एक orchestrator, एक workflow, या एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) कहा जाता है।

## उद्देश्य

एक लंबी चलने वाली, cross-service प्रक्रिया को एक स्थान पर स्पष्ट, पठनीय, और नियंत्रणीय बनाएँ, ताकि उसका अनुक्रम, शाखाएँ, timeouts, पुनःप्रयास, और क्षतिपूर्तियाँ हर भागीदार को संपादित किए बिना समझी, निगरानी, और बदली जा सकें।

## समस्या

एक बीमा कंपनी एक दावे को कई चरणों में संभालती है। एक दावा आता है; सिस्टम पॉलिसी जाँचता है, एक धोखाधड़ी अंक चलाता है, और, राशि के आधार पर, या तो स्वचालित रूप से भुगतान करता है या एक adjuster के अनुमोदन की प्रतीक्षा करता है, जिसमें तीन दिन लग सकते हैं। अगर adjuster दावा अस्वीकार करता है, तो एक पत्र जाता है। अगर bank खाता बंद होने के कारण भुगतान विफल होता है, तो ग्राहक से नए विवरण माँगे जाते हैं और भुगतान का पुनःप्रयास होता है। नियामक आवश्यक करते हैं कि कंपनी किसी भी दावे के लिए दिखा सके कि कौन से चरण चले, कब, और किस परिणाम के साथ।

टीम ने पहले इसे हर सर्विस के पिछली के इवेंट पर प्रतिक्रिया करने से बनाया। यह सुखद पथ के लिए काम किया। फिर शाखाएँ आईं। धोखाधड़ी सर्विस को यह तय करने के लिए अनुमोदन सीमाओं के बारे में जानना पड़ा कि कौन सा इवेंट जारी करना है; भुगतान सर्विस को “auto-approved” और “adjuster-approved” दोनों सुनने पड़े; कोई नहीं कह सकता था कि तीन-दिन का timeout कहाँ रहता है। जब एक auditor ने दावा 88213 का इतिहास माँगा, तो एक इंजीनियर ने छह सर्विसों के logs जोड़ने में एक दोपहर बिताई।

प्रक्रिया वास्तविक और महत्वपूर्ण थी, फिर भी वह कोड में कहीं एक अकेली चीज़ के रूप में मौजूद नहीं थी।

## संदर्भ और प्रभावी कारक

- **प्रक्रिया जटिलता।** शाखाएँ, loops, timeouts, मनुष्यों की प्रतीक्षा, और क्षतिपूर्तियाँ बिखरे इवेंट handlers के रूप में व्यक्त करना कठिन है।
- **दृश्यता और audit।** बिज़नेस प्रति प्रक्रिया instance एक स्थिति और हर चरण का एक इतिहास चाहता है।
- **बदलाव आवृत्ति।** चरण क्रम और नियम चरण करने वाली सर्विसों से अधिक बार बदलते हैं।
- **भागीदार सरलता।** एक चरण करने वाली सर्विसों को पूरी प्रक्रिया समझने की ज़रूरत नहीं होनी चाहिए।
- **समन्वयक से युग्मन।** सबको जानने वाला एक केंद्रीय component एक युग्मन बिंदु और एक संभावित bottleneck है।
- **टिकाऊपन।** घंटों या दिनों चलने वाली प्रक्रियाओं को स्वयं समन्वयक के restarts और तैनातियों को झेलना होगा।

## समाधान

एक orchestrator लाएँ जो प्रक्रिया परिभाषा और हर चल रहे instance की स्थिति का मालिक हो। हर instance के लिए, orchestrator एक भागीदार को एक command भेजता है (“इस दावे का धोखाधड़ी के लिए अंक दो”), उत्तर की प्रतीक्षा करता है, परिणाम संग्रहित करता है, अगले चरण का मूल्यांकन करता है, और अगला command भेजता है। जब एक चरण ऐसे तरीक़े से विफल होता है जिसका पुनःप्रयास नहीं हो सकता, तो orchestrator पहले से सफल हुए चरणों के लिए क्षतिपूर्ति क्रियाएँ उल्टे क्रम में चलाता है।

प्रतिभागी हैं:

- **Orchestrator**: प्रक्रिया परिभाषा रखता है और हर instance चलाता है। यह हर चरण के बाद instance स्थिति सहेजता है ताकि एक crash के बाद फिर शुरू कर सके।
- **भागीदार**: सर्विसें जो commands उजागर करती हैं (APIs या command चैनलों के ज़रिए) और परिणाम रिपोर्ट करती हैं। वे नहीं जानतीं कि आगे कौन सा चरण है।
- **प्रक्रिया instance स्थिति**: वर्तमान चरण, एकत्रित डेटा, इतिहास, और समय-सीमाएँ, एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) से keyed।
- **क्षतिपूर्तियाँ**: कुछ बदलने वाले हर चरण के लिए, एक क्रिया जो उसे अर्थपूर्ण रूप से पलटती है ([कम्पेन्सेटिंग ट्रांज़ैक्शन](../कम्पेन्सेटिंग-ट्रांज़ैक्शन/) देखें)।
- **Timers**: टिकाऊ समय-सीमाएँ जो orchestrator को जगाती हैं जब एक उत्तर या एक मानव निर्णय समय पर नहीं आता।

परिभाषित गुण, [कोरियोग्राफ़ी](../कोरियोग्राफ़ी/) की तुलना में, यह है कि प्रवाह एक स्थान पर लिखा है। भागीदार commands पर प्रतिक्रिया करते हैं, एक-दूसरे के इवेंट पर नहीं। यह orchestrator को प्रक्रिया पढ़ने, टेस्ट करने, और बदलने का स्थान बनाता है, और एक ऐसा component भी जिस पर सब निर्भर हैं।

ऑर्केस्ट्रेशन container प्लेटफ़ॉर्मों के लिए भी एक शब्द है (Kubernetes containers को “orchestrate” करता है)। वह infrastructure scheduling है, एक अलग विषय। यह प्रविष्टि बिज़नेस प्रक्रियाओं के समन्वय के बारे में है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant O as Claim orchestrator
    participant P as Policy service
    participant F as Fraud service
    participant A as Adjuster inbox
    participant Pay as Payment service
    C->>O: Submit claim
    O->>P: VerifyCoverage
    P-->>O: Covered
    O->>F: ScoreClaim
    F-->>O: Score 0.12
    alt amount above threshold
        O->>A: RequestApproval (timeout 3 days)
        A-->>O: Approved
    end
    O->>Pay: PayOut
    Pay-->>O: Paid
    O-->>C: Claim settled
```

हर तीर orchestrator पर शुरू या समाप्त होता है। भागीदार कभी एक-दूसरे से बात नहीं करते। शाखाएँ (अनुमोदन चरण) और समय-सीमाएँ orchestrator में रहती हैं, जो अगला command चुनने से पहले हर उत्तर रिकॉर्ड करता है। अगर भुगतान स्थायी रूप से विफल होता है, तो orchestrator स्टेट बदलने वाले पहले के चरणों के लिए क्षतिपूर्तियाँ चलाएगा, उदाहरण के लिए पॉलिसी के विरुद्ध रखा एक आरक्षित मुक्त करना।

## उदाहरण

नीचे का orchestrator एक ऑर्डर-पूर्ति saga चलाता है। यह हर चरण के बाद स्थिति सहेजता है, क्षणिक विफलताओं का पुनःप्रयास करता है, और स्थायी विफलता पर उल्टे क्रम में क्षतिपूर्ति करता है। भागीदार सादे async clients हैं; production में वे HTTP कॉलें या request-reply संदेश हो सकते हैं।

```typescript
class PermanentStepError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentStepError";
  }
}

interface OrderContext {
  orderId: string;
  customerId: string;
  sku: string;
  quantity: number;
  amountCents: number;
  reservationId?: string;
  paymentId?: string;
  shipmentId?: string;
}

interface Step {
  name: string;
  run(ctx: OrderContext): Promise<Partial<OrderContext>>;
  compensate?(ctx: OrderContext): Promise<void>;
}

type InstanceStatus = "running" | "completed" | "compensating" | "failed";

interface InstanceState {
  ctx: OrderContext;
  status: InstanceStatus;
  completedSteps: string[];
  history: { at: string; step: string; outcome: string }[];
}

interface StateStore {
  load(orderId: string): Promise<InstanceState | undefined>;
  save(state: InstanceState): Promise<void>;
}

class OrderFulfillmentOrchestrator {
  constructor(
    private readonly steps: Step[],
    private readonly store: StateStore,
    private readonly maxAttempts = 3,
  ) {}

  // Start or resume. Safe to call again after a crash: completed steps are skipped.
  async run(initial: OrderContext): Promise<InstanceState> {
    const state: InstanceState = (await this.store.load(initial.orderId)) ?? {
      ctx: initial,
      status: "running",
      completedSteps: [],
      history: [],
    };
    if (state.status === "completed" || state.status === "failed") return state;

    for (const step of this.steps) {
      if (state.completedSteps.includes(step.name)) continue;
      try {
        const output = await this.withRetries(() => step.run(state.ctx));
        state.ctx = { ...state.ctx, ...output };
        state.completedSteps.push(step.name);
        this.record(state, step.name, "succeeded");
        await this.store.save(state);
      } catch (error) {
        this.record(state, step.name, `failed: ${(error as Error).message}`);
        await this.compensate(state);
        return state;
      }
    }
    state.status = "completed";
    await this.store.save(state);
    return state;
  }

  private async compensate(state: InstanceState): Promise<void> {
    state.status = "compensating";
    await this.store.save(state);
    for (const name of [...state.completedSteps].reverse()) {
      const step = this.steps.find((s) => s.name === name);
      if (!step?.compensate) continue;
      await this.withRetries(() => step.compensate!(state.ctx)); // compensations must eventually succeed
      state.completedSteps = state.completedSteps.filter((s) => s !== name);
      this.record(state, name, "compensated");
      await this.store.save(state);
    }
    state.status = "failed";
    await this.store.save(state);
  }

  private async withRetries<T>(action: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await action();
      } catch (error) {
        if (error instanceof PermanentStepError || attempt >= this.maxAttempts) throw error;
        await new Promise((r) => setTimeout(r, 100 * 2 ** attempt));
      }
    }
  }

  private record(state: InstanceState, step: string, outcome: string): void {
    state.history.push({ at: new Date().toISOString(), step, outcome });
  }
}
```

प्रक्रिया परिभाषा अब एक सूची है जिसे आप ऊपर से नीचे पढ़ सकते हैं। हर भागीदार client दूसरों से अनजान है।

```typescript
interface InventoryClient {
  reserve(orderId: string, sku: string, qty: number): Promise<string>;
  release(reservationId: string): Promise<void>;
}
interface PaymentClient {
  capture(orderId: string, customerId: string, cents: number): Promise<string>;
  refund(paymentId: string): Promise<void>;
}
interface ShippingClient {
  book(orderId: string, sku: string, qty: number): Promise<string>;
}

function fulfillmentSteps(inventory: InventoryClient, payments: PaymentClient, shipping: ShippingClient): Step[] {
  return [
    {
      name: "reserve-stock",
      run: async (ctx) => ({ reservationId: await inventory.reserve(ctx.orderId, ctx.sku, ctx.quantity) }),
      compensate: async (ctx) => inventory.release(ctx.reservationId!),
    },
    {
      name: "capture-payment",
      run: async (ctx) => ({ paymentId: await payments.capture(ctx.orderId, ctx.customerId, ctx.amountCents) }),
      compensate: async (ctx) => payments.refund(ctx.paymentId!),
    },
    {
      name: "book-shipment",
      run: async (ctx) => ({ shipmentId: await shipping.book(ctx.orderId, ctx.sku, ctx.quantity) }),
    },
  ];
}

class InMemoryStateStore implements StateStore {
  private readonly data = new Map<string, string>();
  async load(orderId: string) {
    const raw = this.data.get(orderId);
    return raw ? (JSON.parse(raw) as InstanceState) : undefined;
  }
  async save(state: InstanceState) {
    this.data.set(state.ctx.orderId, JSON.stringify(state));
  }
}

const orchestrator = new OrderFulfillmentOrchestrator(
  fulfillmentSteps(
    { reserve: async (id) => `res-${id}`, release: async (r) => console.log("released", r) },
    { capture: async (id) => `pay-${id}`, refund: async (p) => console.log("refunded", p) },
    { book: async () => { throw new PermanentStepError("no courier serves this postcode"); } },
  ),
  new InMemoryStateStore(),
);

const result = await orchestrator.run({ orderId: "ord-4711", customerId: "cust-9", sku: "KB-101", quantity: 1, amountCents: 12_900 });
console.log(result.status); // "failed", after "refunded pay-ord-4711" and "released res-ord-4711"
console.table(result.history);
```

दो विवरण मायने रखते हैं। हर भागीदार कॉल ऑर्डर id को अपनी स्वाभाविक key के रूप में उपयोग करती है, इसलिए एक crash के बाद पुनःप्रयास किया एक चरण दो बार आरक्षित या शुल्क नहीं करता; भागीदारों को [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) होना चाहिए। और history array वह audit trail है जो समस्या कथन में दावा टीम के पास नहीं था। एक production workflow engine उसी विचार के ऊपर टिकाऊ timers, versioned प्रक्रिया परिभाषाएँ, और एक उपयोगकर्ता interface जोड़ता है।

## कब उपयोग करें

- प्रक्रिया में कई चरण, सशर्त शाखाएँ, loops, या समानांतर विभाजन हैं जिन्हें फिर से जुड़ना होगा।
- चरण घंटों या दिनों तक मनुष्यों या बाहरी पक्षों की प्रतीक्षा करते हैं, इसलिए आपको टिकाऊ timers और वृद्धि चाहिए।
- बिज़नेस, auditors, या support कर्मचारियों को हर प्रक्रिया instance की वर्तमान स्थिति और पूरा इतिहास चाहिए।
- चरणों का क्रम या बिज़नेस नियम भाग लेने वाली सर्विसों से अधिक बार बदलते हैं।
- एक टीम शुरू से अंत तक की प्रक्रिया की मालिक है और उसे एक स्थान पर बदलना चाहती है।
- क्षतिपूर्ति लॉजिक पेचीदा है और एक सटीक क्रम में चलना चाहिए।

## कब उपयोग न करें

- प्रक्रिया दो या तीन चरण है जो शायद ही बदलते हैं। इवेंट की एक [कोरियोग्राफ़ी](../कोरियोग्राफ़ी/), या एक सीधी कॉल भी, सरल है।
- कई स्वतंत्र टीमें उन्हीं बिज़नेस तथ्यों पर अपने तरीक़े से प्रतिक्रिया करना चाहती हैं। एक orchestrator जिसे उन सबको जानना हो बदलाव के लिए एक साझा bottleneck बनता है।
- आप किसी भागीदार से संबंधित बिज़नेस नियम orchestrator में डालने के लालच में हैं। यह सर्विसों का एक रक्तहीन समूह और एक “god” orchestrator पैदा करता है; [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) देखें।
- आप एक अत्यधिक उपलब्ध, टिकाऊ समन्वयक संचालित नहीं कर सकते। एक अस्थिर orchestrator अपनी चलाई हर प्रक्रिया रोकता है।
- आपको केवल containers या batch jobs schedule करने हैं। वह infrastructure ऑर्केस्ट्रेशन है, यह पैटर्न नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रक्रिया एक स्थान पर स्पष्ट, पठनीय, और परीक्षण योग्य है | orchestrator एक केंद्रीय निर्भरता है जिसे अत्यधिक उपलब्ध होना चाहिए |
| प्रति instance स्पष्ट स्थिति और audit इतिहास | भागीदारों के APIs orchestrator के commands से जुड़ते हैं |
| शाखाएँ, timeouts, पुनःप्रयास, और क्षतिपूर्तियाँ व्यक्त करना सीधा है | orchestrator के कहीं और संबंधित domain लॉजिक सोखने का जोखिम |
| भागीदार सरल और बड़े प्रवाह से अनजान रहते हैं | एक प्रतिक्रिया जोड़ने का मतलब orchestrator बदलना है, केवल सदस्यता लेना नहीं |
| चरण क्रम बदलना एक अकेला बदलाव है | परिभाषा बदलावों के पार लंबे चलने वाले instances को version करना कठिन है |
| विफलता संचालन के बारे में तर्क करना आसान | चलाने, scale करने, और सुरक्षित करने को एक और component (या workflow engine) |

केंद्रीय तनाव पठनीयता और युग्मन के बीच है। ऑर्केस्ट्रेशन प्रक्रिया को एक प्रथम-श्रेणी, दिखाई देने वाली कलाकृति बनाता है, जो ठीक वही है जिसकी जटिल और विनियमित workflows को ज़रूरत है। क़ीमत एक component है जो हर भागीदार को जानता है और बदलाव का एक केंद्र बनता है। orchestrator को पतला रखें: यह तय करता है कि *कब* *क्या* होता है, जबकि भागीदार तय करते हैं *कैसे*। जब संगठन के अलग हिस्से उसी परिणाम पर प्रतिक्रिया करना चाहते हैं, तो orchestrator को अंत में एक इवेंट प्रकाशित करने दें और उन उपभोक्ताओं को वहाँ से कोरियोग्राफ़ करने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कार्य करने से पहले, और बाद में सहेजें।** हर चरण के बाद instance स्थिति सहेजें। restart पर, अंतिम सहेजे चरण से फिर शुरू करें। workflow engines इसी तरह प्रक्रिया के बीच तैनातियाँ झेलते हैं।
- **idempotent भागीदार आवश्यक करें।** orchestrator कभी-कभी एक command फिर भेजेगा क्योंकि वह भेजने के बाद लेकिन सहेजने से पहले crash हुआ। हर command के साथ एक स्थिर key (ऑर्डर id और चरण नाम) दें।
- **पुनःप्रयास योग्य को स्थायी विफलताओं से अलग करें।** timeouts और `503` responses backoff के साथ [रीट्राई](../रीट्राई/) पर जाते हैं; बिज़नेस अस्वीकृतियाँ (“card declined”) सीधे क्षतिपूर्ति पर जाती हैं।
- **क्षतिपूर्तियों को अंततः सफल होना होगा।** alerting के साथ उनका अनिश्चित काल तक पुनःप्रयास करें, या उन्हें एक हाथ की कतार पर route करें। एक विफल refund एक विफल शुल्क से बदतर है।
- **प्रक्रिया परिभाषाएँ version करें।** वर्ज़न 3 के तहत शुरू हुए instances को आमतौर पर वर्ज़न 3 के तहत समाप्त होना चाहिए। Temporal और Camunda जैसे engines इसके लिए स्पष्ट versioning तंत्र देते हैं।
- **लंबी प्रक्रियाओं के लिए हाथ से न बनाएँ।** उदाहरण मिनटों-लंबे प्रवाहों के लिए पर्याप्त है। timers और मानव tasks वाली बहु-दिवसीय प्रक्रियाओं के लिए, एक workflow engine उपयोग करें।
- **जहाँ संभव हो asynchronous commands उपयोग करें।** कतारों पर commands भेजना और उत्तरों को संदेशों के रूप में प्राप्त करना orchestrator को उत्तरदायी रखता है और भागीदारों को संक्षेप में बंद रहने देता है।

## ज्ञात उपयोग

- टेम्पोरल (और उसका पूर्ववर्ती, Uber का Cadence) टिकाऊ स्टेट और timers के साथ सामान्य कोड के रूप में लिखे workflows चलाता है।
- एडब्ल्यूएस Step Functions Amazon States Language में परिभाषित स्टेट मशीनों का उपयोग करके सर्विसों और Lambda फ़ंक्शनों का ऑर्केस्ट्रेशन करता है।
- एज़्योर Durable Functions orchestrator फ़ंक्शन लागू करता है जो स्थिति फिर से बनाने के लिए एक इवेंट इतिहास से दोहराते हैं।
- कैमुंडा [BPMN](https://en.wikipedia.org/wiki/Business_Process_Model_and_Notation) (Business Process Model and Notation) में modeled प्रक्रियाएँ निष्पादित करता है।
- नेटफ़्लिक्स Conductor, अब Conductor OSS के रूप में रखा, Netflix में microservice workflows का ऑर्केस्ट्रेशन करने के लिए बनाया गया था।

## संबंधित पैटर्न

- [कोरियोग्राफ़ी](../कोरियोग्राफ़ी/): विकेंद्रीकृत विकल्प, जहाँ सर्विसें बिना समन्वयक के एक-दूसरे के इवेंट पर प्रतिक्रिया करती हैं।
- [सागा](../सागा/): स्थानीय ट्रांज़ैक्शनों और क्षतिपूर्तियों से बना एक वितरित ट्रांज़ैक्शन; ऑर्केस्ट्रेशन इसे चलाने का एक तरीक़ा है।
- [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/): एक stateful केंद्रीय समन्वयक का Enterprise Integration Patterns सूत्रीकरण।
- [शेड्यूलर एजेंट सुपरवाइज़र](../शेड्यूलर-एजेंट-सुपरवाइज़र/): एक supervisor जोड़ता है जो अटके या विफल चरण पहचानता और उबारता है।
- [कम्पेन्सेटिंग ट्रांज़ैक्शन](../कम्पेन्सेटिंग-ट्रांज़ैक्शन/): orchestrator पूरे चरणों को कैसे पलटता है।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): एक हल्का विकल्प जहाँ यात्रा-कार्यक्रम एक समन्वयक में रहने के बजाय संदेश के साथ यात्रा करता है।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): उत्तरों को सही प्रक्रिया instance से बाँधता है।
- [मीडिएटर](../मीडिएटर/): object-स्तर पूर्वज, सहयोगियों के बीच अंतःक्रिया को केंद्रीकृत करते हुए।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 4, “Managing transactions with sagas”। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Saga”, microservices.io। <https://microservices.io/patterns/data/saga.html>
- Microsoft, “Saga distributed transactions pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Microsoft, “Choreography pattern”, Azure Architecture Center, जो कोरियोग्राफ़ी की एक केंद्रीय orchestrator से तुलना करता है। <https://learn.microsoft.com/en-us/azure/architecture/patterns/choreography>
- Microsoft, “Scheduler Agent Supervisor pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/scheduler-agent-supervisor>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, दूसरा संस्करण, O'Reilly, 2021, अध्याय 6, “Workflow”।
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, “Process Manager”। <https://www.enterpriseintegrationpatterns.com/>
- Bernd Ruecker, *Practical Process Automation*, O'Reilly, 2021।
- Hector Garcia-Molina और Kenneth Salem, “Sagas”, Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data, 1987। <https://doi.org/10.1145/38713.38742>
- Temporal दस्तावेज़ीकरण। <https://docs.temporal.io/>
- AWS, “What is Step Functions?”, AWS Step Functions Developer Guide। <https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html>
