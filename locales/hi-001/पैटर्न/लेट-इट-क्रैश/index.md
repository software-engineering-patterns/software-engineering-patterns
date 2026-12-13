---
title: लेट इट क्रैश
slug: लेट-इट-क्रैश
category: resilience
kind: pattern
summary: workers को सुखद पथ के लिए लिखें, उन्हें किसी भी अप्रत्याशित चीज़ पर ज़ोर से विफल होने दें, और उन्हें एक ज्ञात अच्छी स्थिति में restart करने के लिए एक अलग supervisor पर भरोसा करें।
aliases:
  - क्रैश होने दो
  - लेट इट क्रैश
  - विफल करो और फिर शुरू करो
  - Let It Crash
  - Fail and Restart
  - Crash and Restart
tags:
  - fault-tolerance
  - erlang
  - supervision
  - process-isolation
related:
  - सुपरवाइज़र-ट्री
  - फ़ेल-फ़ास्ट
  - एक्टर-मॉडल
  - वॉचडॉग-टाइमर
  - बल्कहेड
  - सर्किट-ब्रेकर
  - डेड-लेटर-चैनल
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
---
# लेट इट क्रैश

## सारांश

“क्रैश होने दो” अप्रत्याशित त्रुटियों को संभालने का एक तरीक़ा है: समस्या से टकराने वाले कोड के अंदर उबरने की कोशिश करने के बजाय, आप काम की उस इकाई को तुरंत और पूरी तरह विफल होने देते हैं, और एक अलग supervisor उसे एक साफ़ स्थिति से restart करता है। यह [Erlang](https://en.wikipedia.org/wiki/Erlang_(programming_language)) समुदाय और Joe Armstrong की 2003 की डॉक्टरेट थीसिस से आता है, और यह केवल तभी काम करता है जब विफल होने वाली इकाइयाँ एक-दूसरे से अलग हों और कुछ हमेशा उन पर नज़र रखे।

## अन्य नाम

विफल करो और फिर शुरू करो (fail and restart), क्रैश करो और फिर शुरू करो (crash and restart)। यह विचार [crash-only software](https://en.wikipedia.org/wiki/Crash-only_software) से मेल खाता है, जिसे George Candea और Armando Fox ने वर्णित किया, जिसमें एक component को रोकने का एकमात्र तरीक़ा उसे crash करना है और उसे शुरू करने का एकमात्र तरीक़ा उबरना है।

## उद्देश्य

काम करने वाले कोड को विफलता संभालने वाले कोड से अलग करें, हर संभव त्रुटि का पूर्वानुमान न लगाकर worker को सरल रखें, और अप्रत्याशित दोषों से एक संभवतः दूषित स्थिति को पैबंद लगाने के बजाय एक ज्ञात अच्छी स्थिति में restart करके उबरें।

## समस्या

एक सर्विस प्रति गोदाम एक दीर्घजीवी connection रखती है, स्टॉक अपडेट प्राप्त करती है और उन्हें इन्वेंटरी डेटाबेस पर लागू करती है। कोड सरल शुरू हुआ: एक संदेश पढ़ो, उसे parse करो, एक row अपडेट करो, acknowledge करो।

समय के साथ, रक्षात्मक संचालन घुस आया। अगर parse विफल हो, तो log करो और छोड़ो। अगर SKU अज्ञात है, तो दूसरी table में एक lookup आज़माओ, फिर छोड़ो। अगर डेटाबेस time out हो, तो तीन बार पुनःप्रयास करो, फिर connection को “degraded” चिह्नित करो और चलते रहो। अगर प्रगति-में batches का एक आंतरिक map ऐसे batch के साथ समाप्त होता है जिसका कोई start marker नहीं, तो उसका हिस्सा reset करो। हर शाखा एक घटना के बाद जोड़ी गई, और हर शाखा इस एक connection को जीवित रखने की कोशिश करती है।

परिणाम ऐसा कोड है जो ज़्यादातर त्रुटि संचालन है, उसका अधिकांश कभी परीक्षित नहीं, और कुछ ग़लत। इससे भी बुरा, कुछ आंशिक पुनर्प्राप्तियों के बाद worker की in-memory स्थिति अब वास्तविकता से मेल नहीं खाती। एक batch counter एक से भटका है, एक cached गोदाम कॉन्फ़िगरेशन बासी है, और कोई नहीं कह सकता कि worker किस स्थिति में है। जिन विफलताओं का यह पूर्वानुमान नहीं लगाता, वास्तव में अप्रत्याशित वाली, सबसे बुरी तरह संभाली जाती हैं: वे worker को अधमरा छोड़ती हैं, एक connection पकड़े और कुछ उपयोगी न करते हुए।

Armstrong का अवलोकन यह है कि आप हर त्रुटि का पूर्वानुमान नहीं लगा सकते, और ऐसा कोड जो एक ऐसी त्रुटि से अपनी जगह उबरने की कोशिश करता है जिसे वह नहीं समझता अनुमान लगा रहा है। इसके विपरीत, शुरुआत से restart हुई एक प्रक्रिया ऐसी स्थिति में है जो हर बार सिस्टम शुरू होने पर परीक्षित हुई है।

## संदर्भ और प्रभावी कारक

- **अप्रत्याशित त्रुटियाँ होती हैं।** bugs, दूषित input, और दुर्लभ timing समस्याएँ किसी भी लंबे चलने वाले सिस्टम में होंगी, टेस्ट coverage जो भी हो।
- **पुनर्प्राप्ति कोड शायद ही चलाया जाता है।** त्रुटि शाखाएँ कम चलती हैं, इसलिए वे सिस्टम का सबसे कम परीक्षित कोड हैं।
- **दूषित स्थिति फैलती है।** एक असंगति के बाद चलता रहने वाला एक component downstream ख़राब डेटा लिख सकता है या ग़लत निर्णय ले सकता है।
- **restart एक अच्छी तरह परीक्षित पथ है।** startup कोड हर तैनाती पर चलता है, इसलिए यह लगातार चलाया जाता है।
- **अलगाव की एक लागत है।** एक इकाई को सुरक्षित रूप से restart करने के लिए ज़रूरी है कि वह दूसरों के साथ परिवर्तनीय स्टेट साझा न करे।
- **कुछ त्रुटियाँ अपेक्षित हैं और उन्हें संभालना होगा।** validation त्रुटियाँ, “not found” परिणाम, और उपयोगकर्ता ग़लतियाँ सामान्य परिणाम हैं, crashes नहीं।

## समाधान

सिस्टम को काम की छोटी, अलग इकाइयों में बाँटें, और हर एक को एक supervisor दें जो उस पर नज़र रखे। फिर दो नियमों का पालन करें:

1. **workers अपेक्षित परिणाम संभालते हैं और बाकी सब पर crash होते हैं।** एक worker बाहर से प्राप्त input को सत्यापित करता है और उन बिज़नेस परिणामों को संभालता है जो उसके काम का हिस्सा हैं। किसी भी चीज़ के लिए जिसकी उसने अपेक्षा नहीं की, जैसे एक असंभव स्थिति, एक टूटा invariant, या एक निर्भरता का अजीब व्यवहार, यह स्वयं को सुधारने की कोशिश नहीं करता। यह throw करता है, बाहर निकलता है, या अन्यथा [fails fast](https://en.wikipedia.org/wiki/Fail-fast_system), और कारण को दिखाई देने योग्य बनाता है।
2. **supervisors restart करते हैं, कभी सुधार नहीं।** एक supervisor कोई बिज़नेस काम नहीं करता। यह अपने children शुरू करता है, नोटिस करता है जब एक मरता है, log करता है क्यों, और एक ताज़ा कॉपी शुरू करता है। अगर children एक छोटी खिड़की में बहुत बार crash होते हैं, तो supervisor हार मानता है और स्वयं crash होता है, समस्या को अपने supervisor तक बढ़ाते हुए।

प्रतिभागी हैं:

- **Worker**: एक अलग इकाई, जैसे एक Erlang प्रक्रिया, एक OS प्रक्रिया, या एक container, अपनी स्टेट के साथ।
- **Supervisor**: workers शुरू करता है, उनकी निगरानी करता है, और एक restart रणनीति और एक restart सीमा लागू करता है।
- **Restart रणनीति**: एक के विफल होने पर कौन से children restart करने हैं। Erlang/OTP में, `one_for_one` केवल विफल child को restart करता है, `one_for_all` सभी भाई-बहनों को restart करता है, और `rest_for_one` विफल child और उसके बाद शुरू हुए वालों को restart करता है।
- **Restart तीव्रता**: एक अवधि में अनुमत restarts की अधिकतम संख्या, ताकि लगातार विफल होने वाला एक child हमेशा loop न कर सके।
- **त्रुटि kernel**: छोटा, सावधानी से लिखा मूल जो विफल नहीं होना चाहिए, जैसे स्वयं supervisors और वह टिकाऊ स्टेट जिस पर वे निर्भर हैं।

पैटर्न अलगाव पर निर्भर है। Erlang में, प्रक्रियाएँ कोई memory साझा नहीं करतीं, और एक में crash दूसरे को दूषित नहीं कर सकता। दूसरे वातावरणों में, आप वही गारंटी operating-system प्रक्रियाओं, containers, या सावधानी से सीमित in-process tasks से पाते हैं जिनकी स्टेट restart पर पूरी तरह त्याग दी जाती है। टिकाऊ स्टेट worker के बाहर, एक डेटाबेस या log में रहती है, ताकि एक restart केवल प्रगति-में काम खोए, और वह काम फिर से दिया जाए।

“क्रैश होने दो” का मतलब “त्रुटियों को अनदेखा करो” नहीं। इसका मतलब है त्रुटियों को सही स्तर पर संभालो। worker रिपोर्ट करता है, supervisor उबारता है, और operator को बताया जाता है जब पुनर्प्राप्ति काम नहीं कर रही।

## संरचना

```mermaid
flowchart TD
    Root[Root supervisor] --> WS[Warehouse feed supervisor<br/>one_for_one, max 5 restarts / 60 s]
    Root --> API[HTTP API supervisor]
    WS --> W1[Feed worker: warehouse NYC]
    WS --> W2[Feed worker: warehouse DAL]
    WS --> W3[Feed worker: warehouse RNO]
    W2 -. crash: invariant violated .-> WS
    WS -. restart fresh W2 .-> W2
    WS -. too many restarts: escalate .-> Root
```

हर गोदाम का एक one-for-one रणनीति उपयोग करने वाले एक साझा supervisor के तहत अपना feed worker है। जब Dallas worker एक टूटे invariant से टकराता है, तो वह crash होता है। supervisor कारण log करता है और एक नया Dallas worker शुरू करता है, जो फिर से जुड़ता है और अंतिम acknowledged संदेश से फिर शुरू करता है। दूसरे दो गोदाम अछूते हैं। अगर Dallas एक मिनट में पाँच से अधिक बार crash होता रहता है, तो supervisor कोशिश करना बंद करता है और स्वयं विफल होता है, और root supervisor तय करता है कि आगे क्या करना है, उदाहरण के लिए पूरे feed उप-सिस्टम को restart करना या बंद होना ताकि orchestrator instance बदल सके।

## उदाहरण

Node.js में कोई Erlang-शैली प्रक्रियाएँ नहीं, इसलिए यह TypeScript supervisor in-process async tasks प्रबंधित करता है। हर child को हर शुरुआत पर एक ताज़ा स्टेट object और एक `AbortSignal` मिलता है, और जब restarts तीव्रता सीमा पार करते हैं तो supervisor बढ़ाता है।

```typescript
type RestartPolicy = "permanent" | "transient" | "temporary";

export interface ChildSpec {
  id: string;
  restart: RestartPolicy; // permanent: always; transient: only after a crash; temporary: never
  start(signal: AbortSignal): Promise<void>;
}

export class RestartIntensityExceeded extends Error {
  constructor(supervisor: string, public readonly lastError: unknown) {
    super(`supervisor "${supervisor}" exceeded its restart intensity`, { cause: lastError });
    this.name = "RestartIntensityExceeded";
  }
}

export class Supervisor {
  private readonly controllers = new Map<string, AbortController>();
  private readonly restarts: number[] = [];
  private stopped = false;
  private failure?: (error: RestartIntensityExceeded) => void;

  constructor(
    private readonly name: string,
    private readonly children: readonly ChildSpec[],
    private readonly intensity = { maxRestarts: 5, periodMs: 60_000 },
    private readonly log: (event: Record<string, unknown>) => void = (e) => console.log(JSON.stringify(e)),
  ) {}

  /** Resolves when stopped; rejects if restart intensity is exceeded (escalation). */
  run(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.failure = (error) => {
        this.stop();
        reject(error);
      };
      this.onStopped = resolve;
      for (const child of this.children) this.startChild(child);
    });
  }

  private onStopped?: () => void;

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    for (const controller of this.controllers.values()) controller.abort();
    this.onStopped?.();
  }

  private startChild(child: ChildSpec): void {
    const controller = new AbortController();
    this.controllers.set(child.id, controller);
    this.log({ supervisor: this.name, child: child.id, event: "started" });

    child.start(controller.signal).then(
      () => this.onExit(child, controller, undefined),
      (error: unknown) => this.onExit(child, controller, error ?? new Error("unknown crash")),
    );
  }

  private onExit(child: ChildSpec, controller: AbortController, error: unknown): void {
    if (this.stopped || controller.signal.aborted) return;
    const crashed = error !== undefined;
    this.log({
      supervisor: this.name,
      child: child.id,
      event: crashed ? "crashed" : "exited",
      reason: crashed ? String(error) : undefined,
    });

    const shouldRestart = child.restart === "permanent" || (child.restart === "transient" && crashed);
    if (!shouldRestart) return;

    const now = Date.now();
    this.restarts.push(now);
    while (this.restarts.length && this.restarts[0] <= now - this.intensity.periodMs) this.restarts.shift();
    if (this.restarts.length > this.intensity.maxRestarts) {
      this.failure?.(new RestartIntensityExceeded(this.name, error));
      return;
    }
    this.startChild(child);
  }
}
```

worker सुखद पथ के लिए लिखा है। यह एक schema जाँच से बाहरी input सत्यापित करता है, क्योंकि एक गोदाम से विकृत संदेश एक अपेक्षित परिणाम हैं। यह एक टूटे आंतरिक invariant को सुधारने की कोशिश नहीं करता; यह throw करता है, और unacknowledged संदेश ताज़ा worker को फिर से दिया जाता है।

```typescript
interface StockMessage { messageId: string; sku: string; warehouseId: string; delta: number; batchId: string }

interface FeedSubscription {
  next(signal: AbortSignal): Promise<{ body: unknown; ack(): Promise<void>; reject(): Promise<void> }>;
  close(): Promise<void>;
}

declare function subscribe(warehouseId: string): Promise<FeedSubscription>;
declare function applyStockDelta(message: StockMessage): Promise<void>; // idempotent by messageId

function parseStockMessage(body: unknown): StockMessage | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const m = body as Record<string, unknown>;
  const ok =
    typeof m.messageId === "string" &&
    typeof m.sku === "string" &&
    typeof m.warehouseId === "string" &&
    typeof m.batchId === "string" &&
    Number.isInteger(m.delta);
  return ok ? (m as unknown as StockMessage) : undefined;
}

function warehouseFeed(warehouseId: string): ChildSpec {
  return {
    id: `feed-${warehouseId}`,
    restart: "permanent",
    async start(signal) {
      const openBatches = new Set<string>(); // fresh state on every start
      const feed = await subscribe(warehouseId);
      try {
        while (!signal.aborted) {
          const delivery = await feed.next(signal);
          const message = parseStockMessage(delivery.body);
          if (!message) {
            await delivery.reject(); // expected: bad input goes to the dead-letter queue
            continue;
          }
          if (message.warehouseId !== warehouseId) {
            // Unexpected: routing is broken. Do not guess; crash and let the supervisor restart.
            throw new Error(`feed for ${warehouseId} received message for ${message.warehouseId}`);
          }
          openBatches.add(message.batchId);
          await applyStockDelta(message);
          await delivery.ack();
        }
      } finally {
        await feed.close();
      }
    },
  };
}

const feeds = new Supervisor(
  "warehouse-feeds",
  ["nyc", "dal", "rno"].map(warehouseFeed),
  { maxRestarts: 5, periodMs: 60_000 },
);

feeds.run().catch((error: unknown) => {
  // Escalation: this instance cannot heal itself. Exit so the orchestrator replaces it.
  console.error("fatal:", error);
  process.exit(1);
});

process.once("SIGTERM", () => feeds.stop());
```

ध्यान दें कि त्रुटि संचालन कहाँ रहता है। worker में एक अपेक्षित-त्रुटि शाखा है (विकृत input एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर जाता है) और एक जानबूझकर crash। पुनःप्रयास, backoff, और स्टेट reset सब supervisor के ज़रिए होते हैं, और `applyStockDelta` idempotent है ताकि एक crash के बाद फिर से दिया संदेश हानिरहित हो। अंतिम वृद्धि समस्या को अगले स्तर पर सौंपती है, यहाँ process manager, जो भी एक supervisor है।

## कब उपयोग करें

- काम की स्वतंत्र इकाइयों वाले लंबे चलने वाले workers: connections, sessions, प्रति-tenant उपभोक्ता, प्रति-device handlers।
- सस्ता अलगाव देने वाले runtimes, जैसे Erlang/OTP और Elixir, या Akka जैसे actor frameworks।
- ऐसे सिस्टम जहाँ टिकाऊ स्टेट worker के बाहर रहती है, इसलिए एक restart केवल उड़ान-में काम खोता है जिसे फिर से किया जा सकता है।
- क्षणिक या ख़राब in-memory स्थिति से बँधे दोष, जिन्हें एक साफ़ restart वास्तव में ठीक करता है।
- किसी भी भाषा में प्रक्रिया-स्तर डिज़ाइन: प्रति प्रक्रिया या container एक job, systemd, एक container orchestrator, या एक process manager द्वारा restart।

## कब उपयोग न करें

- अपेक्षित, उबरने योग्य परिणाम। एक “card declined” या “invalid email” बिज़नेस लॉजिक है, एक crash नहीं।
- जब इकाइयाँ परिवर्तनीय स्टेट साझा करती हैं, जैसे एक वैश्विक in-process cache, जिसे एक crash असंगत छोड़ सकता है। एक इकाई को restart करना वह साफ़ नहीं करता जो उसने कहीं और दूषित किया।
- जब एक crash ऐसा डेटा खोता है जिसे उबारा नहीं जा सकता: फिर से देने के बिना unacknowledged संदेश, ट्रांज़ैक्शनों के बिना writes, फिर शुरू करने के बिना आंशिक रूप से भेजी फ़ाइलें।
- जब कारण नियतात्मक और बाहरी है, उदाहरण के लिए एक ज़हरीला संदेश या एक अनुपस्थित कॉन्फ़िगरेशन मान। restarts बस तीव्रता सीमा तक loop करते हैं; इसके बजाय input संभालें या स्थायी रूप से विफल हों।
- अल्पकालिक request handlers जहाँ framework पहले से हर request को अलग करता है; वहाँ “crash” बस एक त्रुटि response है।
- embedded या सुरक्षा-महत्वपूर्ण कोड जो जल्दी restart नहीं हो सकता, जहाँ एक [वॉचडॉग टाइमर](../वॉचडॉग-टाइमर/) और औपचारिक पुनर्प्राप्ति प्रक्रियाएँ अधिक उपयुक्त हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| worker कोड छोटा और सुखद पथ पर केंद्रित रहता है | वास्तविक अलगाव चाहिए, जो कई runtimes सस्ते में नहीं देते |
| पुनर्प्राप्ति अच्छी तरह परीक्षित startup पथ उपयोग करती है | उड़ान-में काम खो जाता है और फिर से देना या करना होगा |
| दूषित in-memory स्थिति त्याग दी जाती है, पैबंद नहीं लगता | crash loops restarts के पीछे नियतात्मक bugs छिपा सकते हैं |
| विफलताएँ logs और metrics में स्पष्ट और दिखाई देने योग्य हैं | restart करने की एक लागत है: फिर से जुड़ना, caches गर्म करना, डेटा फिर load करना |
| दोष विफल इकाई तक सीमित रहते हैं | idempotent प्रोसेसिंग चाहिए ताकि फिर से देना सुरक्षित हो |

केंद्रीय तनाव स्थानीय पुनर्प्राप्ति और साफ़ restarts के बीच है। अपनी जगह उबरना काम को बिना रुकावट बहता रखता है, लेकिन यह उस स्थिति पर भरोसा करता है जो पहले से ग़लत हो सकती है। restart करना उस स्थिति को फेंक देता है और एक ज्ञात बिंदु से शुरू करता है, प्रगति-में काम और restart के समय की क़ीमत पर। “क्रैश होने दो” अप्रत्याशित के लिए restarts चुनता है और अपेक्षित के लिए स्थानीय संचालन रखता है। यह तब फल देता है जब restarts सस्ते हैं और अलगाव वास्तविक है; यह तब उल्टा पड़ता है जब एक crash साझा स्टेट दूषित करता है या डेटा खोता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अपेक्षित और अप्रत्याशित के बीच रेखा खींचें।** इसे प्रति worker लिखें। input validation और बिज़नेस परिणाम संभाले जाते हैं; टूटे invariants और असंभव स्थितियाँ crash होती हैं।
- **त्रुटि kernel छोटा रखें।** supervisors, कॉन्फ़िगरेशन loading, और टिकाऊ भंडारण सरल और ठोस होने चाहिए, क्योंकि बाकी सब उन पर निर्भर है।
- **restart तीव्रता जानबूझकर सेट करें।** बहुत कम और क्षणिक झटके बेवजह बढ़ते हैं; बहुत अधिक और एक crash loop संसाधन जलाता है। अगर फिर से जुड़ना महँगा है तो restarts के बीच backoff जोड़ें।
- **प्रोसेसिंग को idempotent बनाएँ।** काम पूरा होने के बाद acknowledge करें, और काम को दोहराने में सुरक्षित बनाएँ, अक्सर एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) से।
- **ज़हरीले संदेश संभालें।** एक संदेश जो उसे छूने वाले हर worker को crash करता है उसे एक फिर से देने की सीमा और एक dead-letter गंतव्य चाहिए, वरना supervisor ग़लत कारण से बढ़ाएगा।
- **हर बार कारण log करें।** एक stack trace और संदर्भ के बिना एक crash बस एक रहस्यमय restart है। प्रति child restarts गिनें और दर पर alert करें।
- **जब runtime में अलगाव की कमी हो तो प्लेटफ़ॉर्म से अलगाव पाएँ।** Node.js, Python, या Java में, अलग प्रक्रियाएँ, बिना साझा स्टेट वाले worker threads, या containers in-process tasks से मज़बूत अलगाव देते हैं। systemd का `Restart=on-failure` या एक container restart नीति बाहरी supervisor के रूप में कॉन्फ़िगर करें।
- **supervisors को trees में जोड़ें।** supervisors को supervisors के तहत समूहित करना परतदार पुनर्प्राप्ति देता है, जो [सुपरवाइज़र ट्री](../सुपरवाइज़र-ट्री/) का विषय है।
- **इसे पड़ोसियों से अलग करें।** [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/) पैटर्न का worker-पक्ष आधा है: त्रुटियाँ तुरंत पहचानो और रिपोर्ट करो। “क्रैश होने दो” supervisor-पक्ष आधा जोड़ता है: एक साफ़ स्थिति में restart करो। एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) callers को एक विफल निर्भरता से बचाता है; “क्रैश होने दो” विफल component को स्वयं उबारता है।

## ज्ञात उपयोग

- एर्लांग/OTP supervisors और behaviors, जो पैटर्न का मूल हैं और BEAM virtual machine पर बने telecom switches, messaging सिस्टमों, और डेटाबेस में उपयोग होते हैं।
- एलिक्सिर का `Supervisor` module, जो उसी runtime पर वही रणनीतियाँ (`:one_for_one`, `:one_for_all`, `:rest_for_one`) देता है।
- अक्का, जिसके actors अपने parents द्वारा supervise होते हैं और विफलता पर restart, फिर शुरू, या रोके जा सकते हैं।
- क्यूबरनेटीज़ pod की restart नीति के अनुसार विफल containers restart करता है, restarts के बीच बढ़ते back-off के साथ।
- सिस्टमडी `Restart=` settings के साथ विफल सर्विसें restart करता है और `StartLimitBurst` और `StartLimitIntervalSec` से restart उछाल सीमित करता है।

## संबंधित पैटर्न

- [सुपरवाइज़र ट्री](../सुपरवाइज़र-ट्री/): supervisors को पदानुक्रम में व्यवस्थित करता है ताकि विफलताएँ स्तर दर स्तर बढ़ें।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): सौदे का worker का आधा, चलते रहने के बजाय त्रुटियाँ तुरंत सामने लाना।
- [एक्टर मॉडल](../एक्टर-मॉडल/): संदेशों से संवाद करने वाली अलग इकाइयाँ, “क्रैश होने दो” का स्वाभाविक घर।
- [वॉचडॉग टाइमर](../वॉचडॉग-टाइमर/): crash होने के बजाय अटकने वाले component को restart करता है।
- [बल्कहेड](../बल्कहेड/): संसाधनों का अलगाव, जो “क्रैश होने दो” को विफलताएँ सीमित रखने के लिए चाहिए।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): निर्भरता के restart होने के दौरान callers को एक विफल निर्भरता से बचाता है।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): जहाँ ज़हरीले संदेश जाते हैं ताकि वे crashes पैदा करना बंद करें।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): restart गिनतियाँ और जीवंतता प्लेटफ़ॉर्म supervisor को उजागर करता है।

## संदर्भ और आगे पढ़ने के लिए

- Joe Armstrong, *Making reliable distributed systems in the presence of software errors*, PhD थीसिस, Royal Institute of Technology (KTH), Stockholm, 2003। <https://erlang.org/download/armstrong_thesis_2003.pdf>
- Joe Armstrong, *Programming Erlang: Software for a Concurrent World*, दूसरा संस्करण, Pragmatic Bookshelf, 2013। <https://pragprog.com/titles/jaerlang2/programming-erlang-2nd-edition/>
- Erlang/OTP दस्तावेज़ीकरण, “Supervisor Behaviour”, OTP Design Principles। <https://www.erlang.org/doc/system/sup_princ.html>
- Erlang/OTP दस्तावेज़ीकरण, `supervisor` module संदर्भ। <https://www.erlang.org/doc/apps/stdlib/supervisor.html>
- Elixir दस्तावेज़ीकरण, `Supervisor`। <https://hexdocs.pm/elixir/Supervisor.html>
- George Candea और Armando Fox, “Crash-Only Software”, 9th Workshop on Hot Topics in Operating Systems (HotOS IX), USENIX, 2003। <https://www.usenix.org/conference/hotos-ix/crash-only-software>
- Fred Hébert, *Learn You Some Erlang for Great Good!*, No Starch Press, 2013, अध्याय “Who Supervises The Supervisors?”। <https://learnyousomeerlang.com/supervisors>
- Fred Hébert, “The Zen of Erlang”, 2016। <https://ferd.ca/the-zen-of-erlang.html>
- Akka दस्तावेज़ीकरण, “Fault Tolerance”। <https://doc.akka.io/docs/akka/current/typed/fault-tolerance.html>
