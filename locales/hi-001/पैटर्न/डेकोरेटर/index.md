---
title: डेकोरेटर
slug: डेकोरेटर
category: object-oriented-design
kind: pattern
summary: किसी ऑब्जेक्ट को समान इंटरफ़ेस वाले दूसरे ऑब्जेक्ट में लपेटें जो डेलिगेट करने से पहले या बाद में व्यवहार जोड़ता है, ताकि सबक्लासिंग के बिना रन टाइम पर ज़िम्मेदारियाँ परत-दर-परत जोड़ी जा सकें।
aliases:
  - रैपर
  - Wrapper
tags:
  - gof
  - structural
  - composition
  - cross-cutting-concerns
related:
  - प्रॉक्सी
  - अडैप्टर
  - कंपोज़िट
  - स्ट्रैटेजी
  - चेन-ऑफ़-रिस्पॉन्सिबिलिटी
  - इंटरसेप्टर
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - ओपन-क्लोज़्ड-सिद्धांत
---
# डेकोरेटर

## सारांश

एक डेकोरेटर उसी इंटरफ़ेस को लागू करता है जो उस ऑब्जेक्ट का है जिसे वह लपेटता है, हर कॉल को उसे आगे भेजता है, और अंदर जाते या बाहर आते समय कुछ जोड़ता है: लॉगिंग, रीट्राई, कैशिंग, मेट्रिक्स, सत्यापन, कम्प्रेशन। चूँकि डेकोरेटर बिल्कुल उसी चीज़ जैसा दिखता है जिसे वह लपेटता है, इसलिए डेकोरेटर नेस्ट किए जा सकते हैं, और हर परत छोटी और दूसरी परतों से अनजान रहती है। यह कंपाइल के समय पूरी क्लास के बजाय रन टाइम पर एक ऑब्जेक्ट में ज़िम्मेदारियाँ जोड़ने का ऑब्जेक्ट-ओरिएंटेड तरीका है।

## अन्य नाम

रैपर (Wrapper), Design Patterns पुस्तक द्वारा दिया गया उपनाम। यह नाम [अडैप्टर](../अडैप्टर/) के साथ साझा है, जिसे भी रैपर कहा जाता है, इसलिए स्पष्ट रहें कि आपका आशय किससे है। TypeScript का `@decorator` सिंटैक्स और Python का `@decorator` सिंटैक्स एक संबंधित विचार (किसी फ़ंक्शन या क्लास को लपेटना) वाली भाषा सुविधाएँ हैं, लेकिन वे इस पैटर्न के समान नहीं हैं।

## उद्देश्य

किसी ऑब्जेक्ट से गतिशील रूप से अतिरिक्त ज़िम्मेदारियाँ जोड़ना। डेकोरेटर कार्यक्षमता बढ़ाने के लिए सबक्लासिंग का एक लचीला विकल्प देते हैं। “गतिशील रूप से” मायने रखता है: आप यह तय करते हैं कि कौन-सी परतें लागू होंगी जब आप ऑब्जेक्ट को जोड़ते हैं, न कि जब आप क्लास घोषित करते हैं।

## समस्या

आपकी चेकआउट सर्विस एक `PaymentGateway` इंटरफ़ेस के ज़रिए एक पेमेंट प्रोवाइडर को कॉल करती है, जिसमें एक मेथड है, `charge`। एक साल में आवश्यकताएँ जमा होती गईं। ऑपरेशंस चाहता है कि हर चार्ज उसकी अवधि और परिणाम के साथ लॉग हो। फ़ाइनेंस टीम हर प्रोवाइडर के लिए एक मेट्रिक चाहती है। प्रोवाइडर कभी-कभी 503 (सर्विस अनुपलब्ध) लौटाता है, इसलिए इस तरह विफल होने वाले चार्ज को रीट्राई किया जाना चाहिए, लेकिन केवल एक आइडेम्पोटेंसी की के साथ ताकि किसी ग्राहक से कभी दो बार शुल्क न लिया जाए। फ़्रॉड टीम चाहती है कि एक सीमा से ऊपर के चार्ज एक अतिरिक्त जाँच से गुज़रें। और स्टेजिंग एनवायरनमेंट में इनमें से कुछ भी नेटवर्क तक नहीं पहुँचना चाहिए।

पहला प्रयास सबक्लासिंग था: `LoggingStripeGateway`, फिर `RetryingLoggingStripeGateway`, फिर दूसरे प्रोवाइडर के लिए वही जोड़ी। हर संयोजन एक क्लास है, और सरोकारों का क्रम पदानुक्रम में पक्का हो जाता है। दूसरे प्रयास ने सब कुछ फ़्लैग (`if (config.retry)`, `if (config.log)`) से सुरक्षित एक `StripeGateway.charge` मेथड में डाल दिया, जिससे मेथड 200 पंक्तियों का हो गया और प्रोवाइडर-विशिष्ट कोड ढूँढना असंभव हो गया। अब रीट्राई लॉजिक के टेस्ट को एक नकली HTTP सर्वर चाहिए क्योंकि रीट्राई और HTTP एक ही मेथड में रहते हैं।

आप चाहते हैं कि हर सरोकार अपना एक छोटा ऑब्जेक्ट हो जिसे आप हर एनवायरनमेंट के लिए जोड़, हटा या पुनर्व्यवस्थित कर सकें, प्रोवाइडर क्लाइंट को छुए बिना और हर संयोजन के लिए एक क्लास के बिना।

## संदर्भ और प्रभावी कारक

- **ज़िम्मेदारियाँ वैकल्पिक और जोड़ने योग्य हैं।** प्रोडक्शन लॉगिंग, मेट्रिक्स और रीट्राई चाहता है; टेस्ट कुछ भी नहीं चाहते; एक बैच जॉब रीट्राई चाहता है लेकिन फ़्रॉड जाँच नहीं।
- **क्रम मायने रखता है।** रीट्राई लूप के बाहर लॉगिंग हर चार्ज के लिए एक प्रविष्टि दर्ज करती है; उसके भीतर लॉगिंग हर प्रयास के लिए एक दर्ज करती है। आप चाहते हैं कि यह चुनाव दिखाई दे और बदलना आसान हो।
- **कोर ऑब्जेक्ट को केंद्रित रहना चाहिए।** प्रोवाइडर क्लाइंट को HTTP और प्रोवाइडर के API के बारे में जानना चाहिए, और कुछ नहीं।
- **सबक्लासिंग बड़े पैमाने पर काम नहीं करती।** हर वैकल्पिक सरोकार सबक्लास की संख्या दोगुनी कर देता है, और इनहेरिटेंस संयोजन को कंपाइल के समय तय कर देता है।
- **कॉलर को पता नहीं चलना चाहिए।** चेकआउट `PaymentGateway` पर निर्भर है और एक परत जोड़ने पर उसे नहीं बदलना चाहिए।
- **हर परत की एक लागत होती है।** हर रैपर एक स्टैक फ़्रेम, डीबगिंग के समय देखने के लिए एक जगह, और संभवतः विलंबता जोड़ता है।

## समाधान

हर डेकोरेटर को उसी कंपोनेंट का इंटरफ़ेस दें जिसे वह डेकोरेट करता है, और उस कंपोनेंट का एक रेफ़रेंस। डेकोरेटर का हर मेथड अपना अतिरिक्त काम करता है और लपेटे गए कंपोनेंट को डेलिगेट करता है। क्लाइंट अपनी ज़रूरत का स्टैक एक कंक्रीट कंपोनेंट को एक डेकोरेटर में लपेटकर, उसे दूसरे में लपेटकर, और इसी तरह आगे, बनाता है, फिर सबसे बाहरी ऑब्जेक्ट को उस कोड को पास करता है जिसे `PaymentGateway` चाहिए।

प्रतिभागी हैं:

- **कंपोनेंट**: सबके द्वारा साझा इंटरफ़ेस, उदाहरण के लिए `PaymentGateway`।
- **कंक्रीट कंपोनेंट**: वह ऑब्जेक्ट जो असली काम करता है, जैसे `HttpPaymentGateway`।
- **डेकोरेटर**: एक ऑब्जेक्ट जो कंपोनेंट इंटरफ़ेस को लागू करता है और किसी दूसरे कंपोनेंट का रेफ़रेंस रखता है। जब इंटरफ़ेस में कई मेथड हों, तो एक बेस डेकोरेटर क्लास आम है जो डिफ़ॉल्ट रूप से हर मेथड को आगे भेजती है।
- **कंक्रीट डेकोरेटर**: `LoggingGateway`, `RetryingGateway`, `MetricsGateway`, हर एक एक ज़िम्मेदारी जोड़ता है।

डेकोरेटर [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) पर निर्भर हैं और कंपोनेंट को [विस्तार के लिए खुला और संशोधन के लिए बंद](../ओपन-क्लोज़्ड-सिद्धांत/) रखते हैं: आप प्रोवाइडर क्लाइंट को संपादित करके नहीं, बल्कि एक क्लास जोड़कर व्यवहार बढ़ाते हैं।

## संरचना

```mermaid
classDiagram
    class PaymentGateway {
        <<interface>>
        +charge(request) Promise~ChargeResult~
    }
    class HttpPaymentGateway {
        +charge(request) Promise~ChargeResult~
    }
    class LoggingGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    class RetryingGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    class MetricsGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    PaymentGateway <|.. HttpPaymentGateway
    PaymentGateway <|.. LoggingGateway
    PaymentGateway <|.. RetryingGateway
    PaymentGateway <|.. MetricsGateway
    LoggingGateway o--> PaymentGateway : wraps
    RetryingGateway o--> PaymentGateway : wraps
    MetricsGateway o--> PaymentGateway : wraps
```

हर डेकोरेटर एक `PaymentGateway` *है* भी और उसके *पास* एक `PaymentGateway` भी है। रन टाइम पर ऑब्जेक्ट एक श्रृंखला बनाते हैं: `Logging → Metrics → Retrying → Http`। एक कॉल सबसे बाहरी डेकोरेटर में प्रवेश करती है, हर परत अपना हिस्सा करती है और कॉल को अंदर भेजती है, और परिणाम उन्हीं परतों से उलटे क्रम में बाहर लौटता है।

## उदाहरण

कंपोनेंट इंटरफ़ेस और कंक्रीट कंपोनेंट। प्रोवाइडर क्लाइंट अपना API जानता है और कुछ नहीं।

```typescript
interface ChargeRequest {
  orderId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  paymentMethodToken: string;
  idempotencyKey: string;
}

type ChargeResult =
  | { status: "succeeded"; chargeId: string }
  | { status: "declined"; reason: string };

interface PaymentGateway {
  charge(request: ChargeRequest): Promise<ChargeResult>;
}

class TransientPaymentError extends Error {}

class HttpPaymentGateway implements PaymentGateway {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const res = await fetch(new URL("/v1/charges", this.baseUrl), {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
        "idempotency-key": req.idempotencyKey,
      },
      body: JSON.stringify({ amount: req.amountCents, currency: req.currency, source: req.paymentMethodToken }),
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status >= 500 || res.status === 429) throw new TransientPaymentError(`provider returned ${res.status}`);
    const body = (await res.json()) as { id?: string; error?: { message: string } };
    return res.ok && body.id
      ? { status: "succeeded", chargeId: body.id }
      : { status: "declined", reason: body.error?.message ?? "unknown" };
  }
}
```

हर डेकोरेटर एक काम करता है और बाकी डेलिगेट करता है:

```typescript
interface Logger { info(msg: string, data: object): void; warn(msg: string, data: object): void }
interface Metrics { timing(name: string, ms: number, tags: Record<string, string>): void }

class LoggingGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly log: Logger) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const started = performance.now();
    try {
      const result = await this.inner.charge(req);
      this.log.info("charge finished", { orderId: req.orderId, status: result.status, ms: performance.now() - started });
      return result;
    } catch (err) {
      this.log.warn("charge failed", { orderId: req.orderId, error: String(err), ms: performance.now() - started });
      throw err;
    }
  }
}

class MetricsGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly metrics: Metrics, private readonly provider: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const started = performance.now();
    let outcome = "error";
    try {
      const result = await this.inner.charge(req);
      outcome = result.status;
      return result;
    } finally {
      this.metrics.timing("payments.charge", performance.now() - started, { provider: this.provider, outcome });
    }
  }
}

class RetryingGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly attempts = 3, private readonly baseDelayMs = 200) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.inner.charge(req); // same idempotency key on every attempt
      } catch (err) {
        if (!(err instanceof TransientPaymentError) || attempt >= this.attempts) throw err;
        const delay = this.baseDelayMs * 2 ** (attempt - 1) * (0.5 + Math.random());
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
}
```

जोड़ना एक ही जगह होता है, हर एनवायरनमेंट के लिए। क्रम स्पष्ट है और बदलना आसान है:

```typescript
function buildGateway(env: "production" | "test", deps: { log: Logger; metrics: Metrics }): PaymentGateway {
  if (env === "test") {
    return { charge: async (req) => ({ status: "succeeded", chargeId: `test_${req.orderId}` }) };
  }
  const http = new HttpPaymentGateway("https://api.payments.example", "sk_live_from_secret_store");
  // Log once per charge (outside), measure per attempt (inside retry).
  return new LoggingGateway(new RetryingGateway(new MetricsGateway(http, deps.metrics, "acme-pay")), deps.log);
}

const gateway = buildGateway("production", {
  log: { info: (m, d) => console.log(m, d), warn: (m, d) => console.warn(m, d) },
  metrics: { timing: () => {} },
});

const result = await gateway.charge({
  orderId: "ord_8812",
  amountCents: 4_999,
  currency: "USD",
  paymentMethodToken: "pm_card_visa",
  idempotencyKey: crypto.randomUUID(),
});
```

हर डेकोरेटर को दो पंक्तियों के एक नकली आंतरिक गेटवे के साथ अकेले टेस्ट किया जा सकता है: एक नकली जो दो बार `TransientPaymentError` फेंकता है और फिर सफल होता है, रीट्राई टेस्ट को बस इतना ही चाहिए। किसी HTTP सर्वर की ज़रूरत नहीं।

एक-फ़ंक्शन वाले इंटरफ़ेस के लिए, एक डेकोरेटर एक [हायर-ऑर्डर फ़ंक्शन](https://en.wikipedia.org/wiki/Higher-order_function) भी हो सकता है जो एक फ़ंक्शन लेता है और उसी सिग्नेचर वाला एक फ़ंक्शन लौटाता है:

```typescript
type Charge = PaymentGateway["charge"];

const withTiming = (name: string, fn: Charge): Charge => async (req) => {
  const t = performance.now();
  try { return await fn(req); } finally { console.log(name, Math.round(performance.now() - t), "ms"); }
};
```

## कब उपयोग करें

- आपको किसी इंटरफ़ेस के पीछे के ऑब्जेक्ट में वैकल्पिक, जोड़ने योग्य ज़िम्मेदारियाँ (लॉगिंग, मेट्रिक्स, कैशिंग, रीट्राई, ऑथराइज़ेशन, सत्यापन, कम्प्रेशन, एन्क्रिप्शन) जोड़नी हैं।
- अलग-अलग एनवायरनमेंट या ग्राहकों को उन्हीं सरोकारों के अलग-अलग संयोजन चाहिए।
- सबक्लासिंग हर संयोजन के लिए एक क्लास बनाएगी, या जिस क्लास को विस्तारित करना है वह सील्ड, थर्ड-पार्टी या जनरेटेड है।
- आप एक कोर ऑब्जेक्ट को उसके डोमेन पर केंद्रित रखना चाहते हैं और क्रॉस-कटिंग सरोकारों को अलग, अलग-अलग टेस्ट योग्य क्लासों में धकेलना चाहते हैं।
- आप उसी क्लास के दूसरे इंस्टेंस को प्रभावित किए बिना एक इंस्टेंस में व्यवहार जोड़ना चाहते हैं।

## कब उपयोग न करें

- जोड़ा गया व्यवहार इंटरफ़ेस बदलता है (मेथड के नाम बदलता है, आर्गुमेंट बदलता है)। वह [अडैप्टर](../अडैप्टर/) है।
- आपको किसी ऑब्जेक्ट तक पहुँच नियंत्रित करनी है, उसे आलस्य से बनाना है, या किसी रिमोट ऑब्जेक्ट की जगह खड़ा होना है, और क्लाइंट को परतें नहीं जोड़नी चाहिए। वह [प्रॉक्सी](../प्रॉक्सी/) है, जिसका आकार वही है लेकिन उद्देश्य अलग।
- सरोकार किसी फ़्रेमवर्क पाइपलाइन में हर रिक्वेस्ट पर लागू होता है (हर HTTP रिक्वेस्ट, हर संदेश)। एक बार रजिस्टर किया गया मिडलवेयर या एक [इंटरसेप्टर](../इंटरसेप्टर/) हर ऑब्जेक्ट को लपेटने से अधिक सरल है।
- इंटरफ़ेस चौड़ा है (बीस मेथड) और डेकोरेटर को एक की परवाह है। हर डेकोरेटर को बाकी सब आगे भेजने पड़ते हैं, जो उबाऊ और त्रुटि-प्रवण है; पहले इंटरफ़ेस को संकीर्ण करें।
- कॉलर ऑब्जेक्ट की पहचान या कंक्रीट टाइप (`instanceof HttpPaymentGateway`) पर निर्भर हैं। एक रैपर दोनों को तोड़ देता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| ज़िम्मेदारियाँ रन टाइम पर, हर इंस्टेंस के लिए जोड़ी और मिलाई जाती हैं | कई छोटे ऑब्जेक्ट; स्टैक को एक क्लास की तुलना में देखना कठिन है |
| हर सरोकार छोटा, केंद्रित और यूनिट-टेस्ट योग्य है | लपेटने का क्रम व्यवहार बदलता है, और गलत क्रम सूक्ष्म बग होते हैं |
| कोर कंपोनेंट अछूता रहता है | लपेटे गए ऑब्जेक्ट अपनी पहचान और कंक्रीट टाइप खो देते हैं |
| संयोजनों से होने वाले सबक्लास विस्फोट से बचाता है | चौड़े इंटरफ़ेस का हर मेथड आगे भेजना पड़ता है |
| इंटरफ़ेस वही है, इसलिए कॉलर नहीं बदलते | स्टैक ट्रेस और डीबगर डेलिगेशन की परतें दिखाते हैं |

केंद्रीय तनाव संयोजनीयता और दृश्यता के बीच है। डेकोरेटर आपको सरोकारों को स्वतंत्र रूप से मिलाने देते हैं, लेकिन अब किसी कॉल का व्यवहार कहीं और लिए गए जोड़ने के निर्णय पर निर्भर करता है। उस जोड़ने को हर एनवायरनमेंट के लिए एक फ़ंक्शन में रखें, डेकोरेटरों को उस अकेली ज़िम्मेदारी के नाम पर रखें जो वे जोड़ते हैं, और जोड़े गए स्टैक को कम से कम एक बार टेस्ट करें, क्योंकि क्रम (उदाहरण के लिए, कैशिंग ऑथराइज़ेशन के अंदर बैठती है या बाहर) सही और असुरक्षित के बीच का अंतर हो सकता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **डेकोरेटर को पारदर्शी रखें।** एक डेकोरेटर को कंपोनेंट के अनुबंध का सम्मान करना चाहिए। अगर वह एरर निगल जाता है या परिणाम का टाइप बदल देता है, तो कॉलर चौंक जाएँगे। इसके बजाय ऐसे व्यवहार को इंटरफ़ेस में स्पष्ट करें।
- **क्रम पर सोचें।** [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) के अंदर रीट्राई हर कॉल पर एक विफलता गिनता है; उसके बाहर रीट्राई हर प्रयास पर एक गिनता है। ऑथराइज़ेशन के बाहर कैशिंग एक उपयोगकर्ता का डेटा दूसरे को दे सकती है। इच्छित क्रम को जोड़ने वाले कोड के ठीक बगल में लिख दें।
- **सब कुछ आगे भेजें।** कई मेथड वाले इंटरफ़ेस के साथ, एक बेस क्लास लिखें जो हर मेथड को `inner` को आगे भेजे, और कंक्रीट डेकोरेटर को केवल वही ओवरराइड करने दें जो वे बदलते हैं। TypeScript किसी छूटे हुए मेथड को तभी पकड़ेगा जब क्लास इंटरफ़ेस को `implements` करे।
- **रीट्राई को आइडेम्पोटेंसी चाहिए।** एक रीट्राई करने वाले डेकोरेटर को केवल उन ऑपरेशन को लपेटना चाहिए जिन्हें दोहराना सुरक्षित हो, या उसे एक आइडेम्पोटेंसी की साथ रखनी चाहिए, जैसा उदाहरण में है। [रीट्राई](../रीट्राई/) देखें।
- **भाषा के डेकोरेटर से भ्रमित न करें।** TypeScript 5.0 मानक ECMAScript डेकोरेटर (किसी क्लास या मेथड पर `@logged`) का समर्थन करता है, जो परिभाषा के समय लागू होने वाले मेटाप्रोग्रामिंग हुक हैं। वे पूरी क्लास के लिए इस पैटर्न को लागू कर सकते हैं, लेकिन पैटर्न स्वयं रन टाइम पर ऑब्जेक्ट को लपेटने के बारे में है।
- **अपने DI कंटेनर का उपयोग करें।** कई डिपेंडेंसी इंजेक्शन कंटेनर किसी सर्विस के चारों ओर डेकोरेटर रजिस्टर कर सकते हैं, जो जोड़ने को घोषणात्मक बनाए रखता है।
- **स्ट्रैटेजी से अलग करें।** Design Patterns पुस्तक इसे बड़ी सफ़ाई से कहती है: एक डेकोरेटर किसी ऑब्जेक्ट की त्वचा बदलता है, जबकि [स्ट्रैटेजी](../स्ट्रैटेजी/) उसकी अंतड़ियाँ बदलती है।

## ज्ञात उपयोग

- Java I/O: `BufferedInputStream`, `DataInputStream` और `GZIPInputStream` किसी भी `InputStream` को लपेटते हैं और बफ़रिंग, टाइप किए गए रीड या डीकम्प्रेशन जोड़ते हैं।
- .NET स्ट्रीम: `BufferedStream`, `GZipStream` और `CryptoStream` किसी दूसरे `Stream` को लपेटते हैं।
- .NET `HttpClient` पाइपलाइन `DelegatingHandler` इंस्टेंस से बनती हैं, जिनमें से हर एक रीट्राई, लॉगिंग या ऑथेंटिकेशन जोड़ने के लिए एक आंतरिक हैंडलर को लपेटता है।
- Python का फ़ंक्शन डेकोरेटर सिंटैक्स (PEP 318) `functools.lru_cache` जैसे रैपर के लिए व्यापक रूप से उपयोग होता है, जो किसी फ़ंक्शन का सिग्नेचर बदले बिना उसमें मेमोइज़ेशन जोड़ता है।
- Design Patterns पुस्तक के उदाहरण: InterViews और ET++ टूलकिट में दृश्य कंपोनेंट में जोड़े गए बॉर्डर और स्क्रॉल बार।

## संबंधित पैटर्न

- [प्रॉक्सी](../प्रॉक्सी/): वही संरचना, अलग उद्देश्य; एक प्रॉक्सी अपने सब्जेक्ट तक पहुँच नियंत्रित करता है और आमतौर पर उसे प्रबंधित करता है, जबकि डेकोरेटर ज़िम्मेदारियाँ जोड़ते हैं और क्लाइंट द्वारा परत-दर-परत लगाए जाते हैं।
- [अडैप्टर](../अडैप्टर/): किसी ऑब्जेक्ट का इंटरफ़ेस बदलता है; एक डेकोरेटर इंटरफ़ेस बनाए रखता है और व्यवहार बदलता है।
- [कंपोज़िट](../कंपोज़िट/): एक डेकोरेटर ठीक एक चाइल्ड वाले कंपोज़िट जैसा है, जिसका उपयोग एकत्र करने के बजाय व्यवहार जोड़ने के लिए होता है।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): किसी ऑब्जेक्ट को एक हिस्सा बदलकर अंदर से बदलती है; एक डेकोरेटर उसे लपेटकर बाहर से बदलता है।
- [चेन ऑफ़ रिस्पॉन्सिबिलिटी](../चेन-ऑफ़-रिस्पॉन्सिबिलिटी/): यह भी एक कॉल को आगे बढ़ाने वाले ऑब्जेक्ट की एक श्रृंखला है, लेकिन हर कड़ी रिक्वेस्ट को संभालकर रुक सकती है; डेकोरेटर हमेशा डेलिगेट करते हैं।
- [इंटरसेप्टर](../इंटरसेप्टर/): फ़्रेमवर्क-स्तर के हुक जो कई ऑब्जेक्ट पर क्रॉस-कटिंग व्यवहार लागू करते हैं, अक्सर डेकोरेटर या प्रॉक्सी पर बने।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): वह सिद्धांत जो डेकोरेटर को सबक्लास संयोजनों से बेहतर बनाता है।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): डेकोरेटर डेकोरेट की गई क्लास को संशोधित किए बिना व्यवहार बढ़ाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Decorator की मूल कैटलॉग प्रविष्टि।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। अध्याय 3 डेकोरेटर समझाने के लिए पेय पदार्थों के मसालों और Java I/O का उपयोग करता है।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Move Embellishment to Decorator” देखें।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। आइटम 18, “Favor composition over inheritance”, एक फ़ॉरवर्डिंग रैपर क्लास बनाता है।
- PEP 318, “Decorators for Functions and Methods”। <https://peps.python.org/pep-0318/>
- TypeScript Handbook, “Decorators”। <https://www.typescriptlang.org/docs/handbook/decorators.html>
- Refactoring.Guru, “Decorator”। <https://refactoring.guru/design-patterns/decorator>
- Wikipedia, “Decorator pattern”। <https://en.wikipedia.org/wiki/Decorator_pattern>
