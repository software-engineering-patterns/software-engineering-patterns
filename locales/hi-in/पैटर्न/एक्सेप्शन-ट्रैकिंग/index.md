---
title: एक्सेप्शन ट्रैकिंग
slug: एक्सेप्शन-ट्रैकिंग
category: devops
kind: pattern
summary: हर अनसंभाले या अप्रत्याशित exception को एक केंद्रीय सर्विस को रिपोर्ट करें जो duplicates को समूहित करती है, उन्हें debug करने के लिए ज़रूरी context रखती है, और कुछ नया टूटने पर स्वामी टीम को बताती है।
aliases:
  - एक्सेप्शन ट्रैकिंग
  - अपवाद ट्रैकिंग
  - त्रुटि ट्रैकिंग
  - क्रैश रिपोर्टिंग
  - Exception Tracking
  - Error Tracking
  - Crash Reporting
tags:
  - observability
  - microservices
  - debugging
  - production
related:
  - लॉग-एग्रीगेशन
  - स्ट्रक्चर्ड-लॉगिंग
  - एप्लिकेशन-मेट्रिक्स
  - डिस्ट्रिब्यूटेड-ट्रेसिंग
  - सर्विस-लेवल-ऑब्जेक्टिव
  - कैनरी-रिलीज़
  - दोषरहित-पोस्टमॉर्टम
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
---
# एक्सेप्शन ट्रैकिंग

## सारांश

Exception tracking हर अप्रत्याशित exception को, इसके stack trace और अनुरोध context के साथ, एक log file में दबा छोड़ने के बजाय एक समर्पित सर्विस को भेजता है। सर्विस एक जैसे exceptions को एक अकेले issue में समूहित करती है, गिनती है कि हर एक कितनी बार होता है, दर्ज करती है कि किस release ने इसे प्रस्तुत किया, और कोड की स्वामी टीम को सूचित करती है। आप “क्या कुछ टूटा?” पूछना बंद करते हैं और वास्तविक समस्याओं की एक छोटी, क्रमित सूची पर काम करना शुरू करते हैं।

## अन्य नाम

त्रुटि ट्रैकिंग (Error Tracking), और क्रैश रिपोर्टिंग (Crash Reporting) जब कोड एक client जैसे एक mobile app, desktop app, या browser पर चलता है।

## उद्देश्य

production में हर अप्रत्याशित विफलता को दृश्य, deduplicated, एक release और एक स्वामी को श्रेय योग्य, और इसे पुनरुत्पादित किए बिना debug योग्य बनाएँ, ताकि टीमें वे त्रुटियाँ ठीक करें जिनके बारे में वे अन्यथा कभी नहीं सुनतीं।

## समस्या

एक online किराना अपने checkout के पीछे एक दर्जन सर्विसें चलाता है। हर सर्विस `ERROR failed to apply promotion` जैसी एक पंक्ति और उसके बाद एक stack trace के साथ त्रुटियाँ log करती है, और वे logs एक [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/) सिस्टम में जाते हैं। एक व्यस्त शनिवार को, promotions सर्विस की एक नई release जब भी एक cart में एक साथ एक bundle छूट और एक gift card हो एक `TypeError` throw करती है। ग्राहक एक सामान्य “कुछ ग़लत हुआ” पृष्ठ देखते हैं और उनमें से कुछ चले जाते हैं।

दो दिन तक कोई नोटिस नहीं करता। त्रुटि वास्तविक है, लेकिन यह लाखों में एक पंक्ति है। इसे खोजने वाली log खोज किसी ऐसे व्यक्ति द्वारा लिखी जानी चाहिए जिसे पहले से संदेह हो। समग्र त्रुटि दर मुश्किल से हिलती है, क्योंकि संयोजन दुर्लभ है, इसलिए [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/) पर बने dashboards हरे रहते हैं। जब एक support ticket अंततः टीम तक पहुँचता है, on call engineer के पास एक ग्राहक का विवरण और एक timestamp है, और stack trace, release, और इसे ट्रिगर करने वाली cart सामग्री खोजने के लिए सर्विसों में logs सहसंबंधित करने में एक घंटा बिताता है।

उसी सप्ताह, एक दूसरी सर्विस एक साल से दिन में चालीस हज़ार बार वही हानिरहित `ECONNRESET` चेतावनी throw कर रही है। सबने इसे अनदेखा करना सीख लिया है, जो इस बात का हिस्सा है कि नई त्रुटि अनदेखी क्यों रही। समस्या के दो हिस्से हैं: महत्वपूर्ण exceptions अदृश्य हैं, और महत्वहीन इतने शोरगुल वाले हैं कि लोग देखना बंद कर देते हैं।

## संदर्भ और प्रभावी कारक

- **exceptions उच्च-मूल्य संकेत हैं।** एक uncaught exception का लगभग हमेशा मतलब है कि कोड ने कुछ ऐसा किया जिसकी इसके लेखक ने अपेक्षा नहीं की। हर अलग एक निर्णय का हक़दार है: इसे ठीक करें, इसे संभालें, या इसे स्पष्ट रूप से अनदेखा करें।
- **मात्रा नवीनता छिपाती है।** एक अकेला bug वही exception लाखों बार throw कर सकता है, और लाखों log पंक्तियाँ आपको नहीं बतातीं कि उनके पीछे एक bug है या पचास।
- **context तेज़ी से क्षय होता है।** एक त्रुटि को समझाने वाले अनुरोध, उपयोगकर्ता, release, और हाल की कार्रवाइयाँ इसके होने के क्षण पकड़ना आसान और बाद में पुनर्निर्माण करना महँगा है।
- **स्वामित्व वितरित है।** कई सर्विसों और टीमों के एक सिस्टम में, एक त्रुटि को उन लोगों तक पहुँचना है जो इसे ठीक कर सकते हैं, न कि एक साझा channel तक जिसे सब mute करते हैं।
- **production कोड अक्सर रूपांतरित होता है।** संक्षिप्त किया जावास्क्रिप्ट, रूपांतरित टाइपस्क्रिप्ट, और प्रतीक-रहित नेटिव बाइनरी ऐसे stack traces उत्पन्न करते हैं जो [source maps](https://en.wikipedia.org/wiki/Source_map) या डीबग प्रतीकों के बिना अपठनीय हैं।
- **त्रुटि payloads डेटा लीक कर सकते हैं।** अनुरोध bodies, headers, और स्थानीय variables में passwords, tokens, या [personal data](https://en.wikipedia.org/wiki/Personal_data) हो सकते हैं।
- **रिपोर्टिंग को कभी चीज़ें बदतर नहीं बनानी चाहिए।** tracker को अनुरोध नहीं रोकने चाहिए, process crash नहीं करनी चाहिए, या एक incident के दौरान network में बाढ़ नहीं लानी चाहिए।

## समाधान

हर सर्विस exceptions को एक केंद्रीय exception tracking सर्विस को रिपोर्ट करती है। Chris Richardson अपने microservices पैटर्न catalog में इसका वर्णन करते हैं: सर्विसें exceptions को एक केंद्रीय सर्विस को रिपोर्ट करती हैं जो उन्हें de-duplicate करती है, दर्ज करती है, और developers को सूचित करती है। मुख्य विचार यह है कि काम की इकाई **issue** (एक जैसे exceptions का एक समूह) है, व्यक्तिगत घटना नहीं।

प्रतिभागी हैं:

- **Tracking client (SDK)**: हर सर्विस या client app के अंदर एक library। यह runtime की वैश्विक [exception handling](https://en.wikipedia.org/wiki/Exception_handling) (uncaught exceptions, unhandled promise rejections, framework error middleware) में hook करती है, कोड को संभाली-लेकिन-अप्रत्याशित त्रुटियाँ स्पष्ट रूप से रिपोर्ट करने देती है, और context संलग्न करती है: release, वातावरण, अनुरोध, उपयोगकर्ता पहचानकर्ता, trace पहचानकर्ता, और हाल के breadcrumbs।
- **Scrubber**: एक घटना के process छोड़ने से पहले secrets और व्यक्तिगत डेटा हटाता है।
- **Ingestion endpoint**: घटनाएँ स्वीकार करता है, rate limits और sampling लागू करता है, और उन्हें processing के लिए queue करता है।
- **Grouping engine**: हर घटना के लिए एक fingerprint गणना करता है, आमतौर पर exception प्रकार और सामान्यीकृत [stack trace](https://en.wikipedia.org/wiki/Stack_trace) से, और घटना को एक मौजूदा issue से जोड़ता है या एक नया खोलता है।
- **Symbolication**: uploaded source maps या debug symbols उपयोग करके minified या compiled frames को वापस source files और पंक्तियों पर map करता है।
- **Issue store और workflow**: हर issue की पहली और अंतिम घटना, गिनती, प्रभावित उपयोगकर्ता, releases, assignee, और status (unresolved, resolved, ignored) ट्रैक करता है।
- **Notifier**: नए issues, regressions (एक resolved issue जो वापस आता है), और उछालों पर स्वामी टीम को alert करता है।

## संरचना

```mermaid
flowchart LR
    subgraph Service["Order service"]
        Code[Application code] -->|throws| Hook[Global handlers]
        Code -->|captureException| Client[Tracking client]
        Hook --> Client
        Client --> Scrub[Scrubber]
    end
    Scrub -->|batched events| Ingest[Ingestion and rate limits]
    Ingest --> Group[Grouping by fingerprint]
    Symbols[(Source maps and symbols)] --> Group
    Group --> Issues[(Issues: count, releases, users)]
    Issues --> Notify[Notifier]
    Notify --> Team[Owning team]
```

application कोड या तो throw करता है (और एक वैश्विक handler exception पकड़ता है) या स्पष्ट रूप से रिपोर्ट करता है। client context जोड़ता है, संवेदनशील fields साफ़ करता है, और पृष्ठभूमि में घटनाएँ भेजता है। tracking सर्विस हर घटना का fingerprint बनाती है, इसे एक issue में मोड़ती है, और टीम को केवल तब सूचित करती है जब कुछ बदलता है: एक नया issue, एक regression, या एक असामान्य उछाल। engineers issue से शुरू करते हैं, जो stack trace, release, नमूना अनुरोधों, और [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/) में trace से link होता है।

## उदाहरण

अधिकांश टीमें अपने SDK के साथ एक hosted या open-source tracker उपयोग करती हैं। नीचे का खाका दिखाता है कि ऐसा एक client क्या करता है, Node.js के लिए सादे TypeScript में, ताकि चलते हिस्से दृश्य हों: fingerprinting, scrubbing, प्रति-issue throttling, batching, और वैश्विक hooks।

```typescript
import { createHash } from "node:crypto";

interface TrackedEvent {
  fingerprint: string;
  type: string;
  message: string;
  stack: string[];
  release: string;
  environment: string;
  timestamp: string;
  tags: Record<string, string>;
  context: Record<string, unknown>;
}

interface TrackerOptions {
  endpoint: string;
  release: string;
  environment: string;
  maxEventsPerIssuePerMinute: number;
  flushIntervalMs: number;
}

const SECRET_KEYS = /pass(word)?|secret|token|authorization|cookie|card|cvv|ssn/i;

function scrub(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.test(k) ? "[scrubbed]" : scrub(v, depth + 1)]),
  );
}

function parseFrames(error: Error): string[] {
  return (error.stack ?? "")
    .split("\n")
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("at "));
}

// Group by exception type plus the top in-app frames, ignoring line and column
// numbers so that unrelated edits elsewhere in a file do not split the issue.
function fingerprint(type: string, frames: string[]): string {
  const inApp = frames.filter((f) => !f.includes("node_modules") && !f.includes("node:")).slice(0, 5);
  const normalized = inApp.map((f) => f.replace(/:\d+:\d+\)?$/, ""));
  return createHash("sha256").update([type, ...normalized].join("|")).digest("hex").slice(0, 16);
}

export class ExceptionTracker {
  private queue: TrackedEvent[] = [];
  private perIssue = new Map<string, { windowStart: number; count: number }>();
  private timer: NodeJS.Timeout;

  constructor(private readonly options: TrackerOptions) {
    this.timer = setInterval(() => void this.flush(), options.flushIntervalMs);
    this.timer.unref(); // never keep the process alive just to report
  }

  captureException(error: unknown, context: Record<string, unknown> = {}, tags: Record<string, string> = {}): void {
    try {
      const err = error instanceof Error ? error : new Error(String(error));
      const frames = parseFrames(err);
      const fp = fingerprint(err.name, frames);
      if (!this.allow(fp)) return;
      this.queue.push({
        fingerprint: fp,
        type: err.name,
        message: err.message,
        stack: frames,
        release: this.options.release,
        environment: this.options.environment,
        timestamp: new Date().toISOString(),
        tags,
        context: scrub(context) as Record<string, unknown>,
      });
    } catch {
      // Reporting must never throw into application code.
    }
  }

  installGlobalHandlers(): void {
    process.on("unhandledRejection", (reason) => this.captureException(reason, {}, { handled: "no" }));
    process.on("uncaughtException", async (error) => {
      this.captureException(error, {}, { handled: "no", fatal: "yes" });
      await this.flush();
      process.exit(1); // state is unknown after an uncaught exception
    });
  }

  async flush(): Promise<void> {
    if (this.queue.length === 0) return;
    const batch = this.queue.splice(0, this.queue.length);
    try {
      await fetch(this.options.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(2_000),
      });
    } catch {
      // Drop the batch: an unreachable tracker must not become an outage.
    }
  }

  private allow(fp: string): boolean {
    const now = Date.now();
    const entry = this.perIssue.get(fp);
    if (!entry || now - entry.windowStart > 60_000) {
      this.perIssue.set(fp, { windowStart: now, count: 1 });
      return true;
    }
    entry.count++;
    return entry.count <= this.options.maxEventsPerIssuePerMinute;
  }
}
```

सर्विस startup पर एक बार tracker जोड़ती है, और handlers उन त्रुटियों को रिपोर्ट करते हैं जिनकी उन्होंने अपेक्षा नहीं की जबकि caller को फिर भी एक समझदार response लौटाते हैं। अपेक्षित परिणाम, जैसे एक अस्वीकृत card, ट्रैक करने के लिए exceptions नहीं हैं।

```typescript
class PaymentDeclinedError extends Error {
  override name = "PaymentDeclinedError";
}

interface CheckoutRequest { cartId: string; customerId: string; traceId: string; paymentToken: string }
interface CheckoutResponse { status: number; body: { message: string; orderId?: string } }

const tracker = new ExceptionTracker({
  endpoint: "https://errors.internal.example/api/events",
  release: process.env.RELEASE_SHA ?? "unknown",
  environment: process.env.DEPLOY_ENV ?? "development",
  maxEventsPerIssuePerMinute: 20,
  flushIntervalMs: 5_000,
});
tracker.installGlobalHandlers();

async function handleCheckout(request: CheckoutRequest): Promise<CheckoutResponse> {
  try {
    const orderId = await placeOrder(request.cartId, request.paymentToken);
    return { status: 201, body: { message: "Order placed", orderId } };
  } catch (error) {
    if (error instanceof PaymentDeclinedError) {
      return { status: 402, body: { message: "Your card was declined" } }; // business outcome, not a bug
    }
    tracker.captureException(
      error,
      { cartId: request.cartId, customerId: request.customerId, paymentToken: request.paymentToken },
      { service: "checkout", route: "POST /checkout", traceId: request.traceId },
    );
    return { status: 500, body: { message: "Something went wrong. Please try again." } };
  }
}

declare function placeOrder(cartId: string, paymentToken: string): Promise<string>;
```

`paymentToken` key scrubber के पैटर्न से मेल खाती है, इसलिए यह कभी process नहीं छोड़ती। `traceId` tag एक engineer को issue से पूरे अनुरोध trace तक कूदने देता है। `release` field tracker को “पहली बार `a41f9c2` में देखा” कहने देता है, जो आमतौर पर दोषी बदलाव तक सबसे तेज़ रास्ता है।

## कब उपयोग करें

- आप production में ऐसा कोड चलाते हैं जिससे आप एक debugger संलग्न नहीं कर सकते: servers, serverless functions, browsers, mobile apps।
- कई सर्विसें या टीमें एक platform साझा करती हैं, और त्रुटियों को स्वचालित रूप से सही स्वामी तक पहुँचना है।
- आप अक्सर deploy करते हैं और मिनटों में जानना चाहते हैं कि एक release ने एक नया exception प्रस्तुत किया या नहीं, उदाहरण के लिए एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) के दौरान।
- दुर्लभ विफलताएँ मायने रखती हैं: दस हज़ार में एक checkout को प्रभावित करने वाला एक bug एकत्रित metrics में अदृश्य है लेकिन वास्तविक पैसा खर्च करता है।
- आप client-पक्ष कोड (single-page apps, mobile apps) ship करते हैं जहाँ एक crash का एकमात्र सबूत वह है जो client रिपोर्ट करता है।

## कब उपयोग न करें

- उपयोगकर्ता-सामने स्वास्थ्य पर metrics और alerting के प्रतिस्थापन के रूप में। एक tracker आपको बताता है कि क्या टूटा; एक [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) आपको बताता है कि उपयोगकर्ता अभी कार्य करने के लिए पर्याप्त पीड़ित हैं या नहीं।
- अपेक्षित परिणामों के लिए: सत्यापन विफलताएँ, अस्वीकृत भुगतान, अज्ञात संसाधनों के लिए `404 Not Found`। उन्हें रिपोर्ट करना वास्तविक bugs को दबाता है और लोगों को tracker अनदेखा करना सिखाता है।
- आपके logging सिस्टम के रूप में। exception घटनाएँ विफलताओं के नमूने हैं, सिस्टम ने क्या किया इसका पूर्ण record नहीं; उसके लिए [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/) रखें।
- विनियमित वातावरणों में जहाँ आप scrubbing की गारंटी नहीं दे सकते और tracker संवेदनशील डेटा को स्वीकृत सीमाओं के बाहर संग्रहीत करेगा। इसे चालू करने से पहले स्व-host करें, या जो आप भेजते हैं उसे सीमित करें।
- छोटी आंतरिक scripts के लिए जहाँ script चलाने वाला व्यक्ति वैसे भी terminal पर stack trace पढ़ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लाखों त्रुटि पंक्तियों को अलग issues की एक छोटी सूची में बदलता है | समूहन heuristics कभी-कभी अलग bugs को मिलाते या एक bug को कई issues में बाँटते हैं |
| विफलता के क्षण debugging context पकड़ता है | चलाने या भुगतान करने के लिए एक और सिस्टम, पैमाने पर प्रति-घटना लागतों के साथ |
| हर issue को उस release से जोड़ता है जिसने इसे प्रस्तुत किया | scrubbing अधूरी होने पर secrets या व्यक्तिगत डेटा लीक होने का जोखिम |
| deploys के बाद regressions और नए issues का स्वचालित रूप से पता लगाता है | शोरगुल वाली सर्विसें quotas समाप्त कर सकती हैं और वास्तविक issues को डुबो सकती हैं |
| त्रुटियों को एक साझा channel के बजाय स्वामी टीमों तक भेजता है | triage अनुशासन चाहिए; एक untriaged tracker एक और अनदेखा inbox बन जाता है |

केंद्रीय तनाव पूर्णता और ध्यान के बीच है। आप हर अप्रत्याशित exception पकड़ना चाहते हैं, क्योंकि दुर्लभ वाला अक्सर महँगा होता है। फिर भी tracker में हर issue एक मनुष्य के ध्यान के लिए प्रतिस्पर्धा करता है, और तीन हज़ार अनसुलझे issues वाला एक inbox एक log file से बेहतर नहीं। इसे इस बारे में सख़्त होकर हल करें कि exception क्या गिना जाता है (अपेक्षित व्यावसायिक परिणाम नहीं), नए issues का triage वैसे करके जैसे आप bugs का करते हैं, और उन्हें स्पष्ट रूप से, एक कारण के साथ, अनदेखा करके जिनके साथ आप जीने का निर्णय लेते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **build में source maps और symbols upload करें।** [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) को release पहचानकर्ता से tagged source maps या debug symbols upload करने दें। अपठनीय stack traces टीमों के एक tracker छोड़ने का सबसे सामान्य कारण हैं।
- **हर घटना को release से tag करें।** commit SHA या build संख्या उपयोग करें, वही पहचानकर्ता जो आपका deployment सिस्टम उपयोग करता है। यह “इस release में नया” और regression पहचान सक्षम करता है।
- **ग़लत व्यवहार करने पर grouping अनुकूलित करें।** एक साझा helper (उदाहरण के लिए, एक सामान्य HTTP client) से throw किए exceptions अक्सर एक साथ समूहित होते हैं हालाँकि उनके कारण भिन्न हैं। अधिकांश trackers आपको custom fingerprint हिस्से जोड़ने देते हैं, जैसे upstream सर्विस नाम।
- **traces और logs से link करें।** हर घटना पर trace पहचानकर्ता रखें, और log पंक्ति में issue पहचानकर्ता रखें, ताकि engineers उपकरणों के बीच घूम सकें।
- **uncaught exceptions के बाद बाहर निकलें।** Node.js में, `process.on("uncaughtException")` का दस्तावेज़ीकरण चेतावनी देता है कि इसके बाद process एक अपरिभाषित state में है। रिपोर्ट करें, flush करें, और बाहर निकलें; अपने process manager को इसे फिर से शुरू करने दें।
- **client और server पर rate limit करें।** throw करता एक तंग loop network या आपके quota को संतृप्त नहीं करना चाहिए। उदाहरण प्रति issue प्रति मिनट घटनाओं को सीमित करता है; server को भी अपनी सीमाएँ लागू करनी चाहिए।
- **default रूप से scrub करें।** स्पष्ट keys को deny-list करें, और अनुरोध bodies के लिए एक allow-list पसंद करें। समीक्षा करें कि tracker में वास्तव में क्या आता है, क्योंकि नए fields किसी के भेजने का निर्णय लिए बिना दिखते हैं।
- **स्वामित्व द्वारा route करें।** सर्विसों, कोड पथों, या URL prefixes को टीमों पर map करें ताकि issues स्वचालित रूप से सौंपे जाएँ।
- **integration परखें।** हर वातावरण में एक छिपा endpoint या एक command जोड़ें जो एक ज्ञात exception throw करे, और जाँचें कि यह समूहित, symbolicated, और scrubbed पहुँचता है।
- **सीखने के loop को खिलाएँ।** बड़े incidents अक्सर एक tracker issue के रूप में शुरू होते हैं; issue को [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/) में link करें।

## ज्ञात उपयोग

- सेंट्री, अधिकांश भाषाओं के लिए SDKs के साथ एक open-source और hosted error tracker, fingerprint द्वारा घटनाओं को issues में समूहित करता है और source map upload का समर्थन करता है।
- रोलबार, बगस्नैग, हनीबैजर, और एयरब्रेक web, server, और mobile applications के लिए hosted exception tracking प्रदान करते हैं।
- फ़ायरबेस Crashlytics Android और iOS apps के लिए crash reporting प्रदान करता है।
- माइक्रोसॉफ़्ट Application Insights (Azure Monitor का हिस्सा) instrumented applications से exceptions इकट्ठा और समूहित करता है।
- ओपनटेलीमेट्री spans और logs पर exceptions दर्ज करने के लिए semantic conventions परिभाषित करता है, ताकि tracking vendor-तटस्थ instrumentation पर बन सके।
- डेस्कटॉप operating systems [crash reporters](https://en.wikipedia.org/wiki/Crash_reporter) ship करते हैं, जैसे Windows Error Reporting, जो लाखों machines से crashes इकट्ठा और bucket करते हैं।

## संबंधित पैटर्न

- [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/): सिस्टम जो कुछ कहता है वह सब संग्रहीत करता है; exception tracking उन विफलताओं को निकालता और समूहित करता है जिन्हें एक मनुष्य चाहिए।
- [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/): log पंक्तियों को query योग्य बनाता है; एक tracker घटना log पंक्ति की एक श्रेणी का एक समृद्ध, deduplicated record है।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): त्रुटियों को समग्र रूप से गिनता है; tracker समझाता है कि कौन सी त्रुटियाँ और क्यों।
- [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/): विफल अनुरोध का पथ दिखाता है; issues और traces को दोनों तरह link करें।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): तय करता है कि त्रुटियाँ उपयोगकर्ताओं को किसी को page करने के लिए पर्याप्त चोट पहुँचा रही हैं या नहीं; tracker कारण खोजने में मदद करता है।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): canary समूह में नए issues एक rollout रोकने का एक मज़बूत संकेत हैं।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): रिपोर्ट करता है कि एक instance जीवित है या नहीं; tracker रिपोर्ट करता है कि इसके अंदर क्या ग़लत हुआ।
- [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/): क्या हुआ और कब इसका पुनर्निर्माण करने के लिए tracker डेटा उपयोग करता है।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, “Pattern: Exception tracking”, microservices.io। <https://microservices.io/patterns/observability/exception-tracking.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018। अध्याय 11, “Developing production-ready services”, observability पैटर्न को शामिल करता है, उनमें exception tracking। <https://www.manning.com/books/microservices-patterns>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Sentry दस्तावेज़ीकरण, “Issue Grouping”। <https://docs.sentry.io/concepts/data-management/event-grouping/>
- Sentry दस्तावेज़ीकरण, JavaScript के लिए “Source Maps”। <https://docs.sentry.io/platforms/javascript/sourcemaps/>
- OpenTelemetry, “Semantic conventions for exceptions”। <https://opentelemetry.io/docs/specs/semconv/exceptions/>
- Node.js दस्तावेज़ीकरण, “Event: 'uncaughtException'”। <https://nodejs.org/api/process.html#event-uncaughtexception>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 6, “Monitoring Distributed Systems”। <https://sre.google/sre-book/monitoring-distributed-systems/>
- Wikipedia, “Crash reporter”। <https://en.wikipedia.org/wiki/Crash_reporter>
