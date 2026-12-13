---
title: डेडलाइन प्रोपेगेशन
slug: डेडलाइन-प्रोपेगेशन
category: resilience
kind: pattern
summary: जहाँ एक request सिस्टम में प्रवेश करता है वहाँ एक समय-सीमा सेट करें और हर downstream कॉल के साथ शेष समय आगे भेजें, ताकि कोई सर्विस ऐसे उत्तर पर काम न करती रहे जिसकी कोई प्रतीक्षा नहीं कर रहा।
aliases:
  - समय-सीमा प्रसार
  - डेडलाइन प्रोपेगेशन
  - Deadline Propagation
  - Deadline Passing
  - Timeout Propagation
  - Time Budget Propagation
tags:
  - timeouts
  - distributed-systems
  - microservices
  - cancellation
related:
  - टाइमआउट
  - रीट्राई
  - हेज्ड-रिक्वेस्ट
  - सर्किट-ब्रेकर
  - लोड-शेडिंग
  - फ़ेल-फ़ास्ट
  - स्ट्रक्चर्ड-कॉनकरेंसी
---
# डेडलाइन प्रोपेगेशन

## सारांश

समय-सीमा प्रसार सिस्टम के किनारे पर एक request के लिए एक अकेली समय-सीमा सेट करता है और उसका जो बचा है उसे हर उस सर्विस तक भेजता है जिसे request छूता है। हर hop अपनी downstream कॉलों को केवल बचा हुआ समय देता है, महँगा काम शुरू करने से पहले समय-सीमा जाँचता है, और उसके समाप्त होने पर रुकता है। जो काम अब एक प्रतीक्षारत client तक नहीं पहुँच सकता वह पूरा होने के बजाय रद्द होता है।

## अन्य नाम

समय-सीमा भेजना (deadline passing), टाइमआउट प्रसार (timeout propagation), और समय बजट प्रसार (time budget propagation)। gRPC में यह बस “deadlines” है, और Go standard library इसे `context.WithDeadline` से लागू करती है।

## उद्देश्य

हर request को उन सभी सर्विसों में एक अकेला, साझा समय बजट दें जिनमें वह जाता है, ताकि मूल caller के हार मानते ही downstream काम रुके, और ताकि कोई hop पूरे request के पास वास्तव में मौजूद समय से अधिक प्रतीक्षा न करे।

## समस्या

एक mobile app checkout API को 2-सेकंड timeout के साथ कॉल करता है। checkout अपने 5-सेकंड timeout के साथ इन्वेंटरी को कॉल करता है, और इन्वेंटरी 10-सेकंड query timeout के साथ गोदाम डेटाबेस को कॉल करती है। उनमें से हर संख्या उसे चुनने वाली टीम को समझदार लगी।

अब डेटाबेस धीमा होता है। 2-सेकंड के निशान पर app हार मानता है और “कुछ ग़लत हुआ, फिर कोशिश करें” दिखाता है। checkout, हालाँकि, अभी भी इन्वेंटरी पर प्रतीक्षा कर रहा है, जो अभी भी डेटाबेस पर प्रतीक्षा कर रही है। query 7 सेकंड पर पूरी होती है, इन्वेंटरी 7.1 पर लौटती है, checkout 7.2 पर एक कुल की गणना करता है, और response को एक ऐसे socket पर लिखता है जो पाँच सेकंड पहले बंद हो चुका था। वह सारा काम बर्बाद था।

इससे भी बुरा, उपयोगकर्ता ने “फिर कोशिश करें” दबाया। अब उड़ान में दो checkout requests हैं, फिर तीन। हर छोड़ा request एक डेटाबेस connection, एक thread, और memory पकड़े रहता है, ठीक तब जब डेटाबेस संघर्ष कर रहा है। स्वतंत्र timeouts गारंटी देते हैं कि सिस्टम उन clients के लिए काम करता रहता है जो जा चुके हैं, जो एक [cascading failure](https://en.wikipedia.org/wiki/Cascading_failure) का एक विश्वसनीय नुस्ख़ा है।

एक दूसरी, सूक्ष्म समस्या है। कुछ भी धीमा न होने पर भी, checkout इन्वेंटरी को नहीं बता सकता कि उसके पास कितना समय है। इन्वेंटरी एक ताज़ा 5-सेकंड timeout के साथ एक पुनःप्रयास शुरू कर सकती है जब मूल 2 सेकंड में से केवल 300 ms बचे हैं। पुनःप्रयास संभवतः मदद नहीं कर सकता, लेकिन फिर भी ख़र्च करता है।

## संदर्भ और प्रभावी कारक

- **हर hop केवल अपना timeout जानता है।** अतिरिक्त जानकारी के बिना, एक सर्विस नहीं बता सकती कि उसका caller 50 ms प्रतीक्षा करेगा या 50 सेकंड।
- **छोड़ा काम महँगा है।** ऐसे requests जिनके callers जा चुके हैं फिर भी connections, CPU, locks, और कतार slots ख़र्च करते हैं।
- **पुनःप्रयासों को एक बजट चाहिए।** एक पुनःप्रयास केवल तभी करने लायक़ है जब उसके सफल होने के लिए समय बचा हो।
- **घड़ियाँ असहमत होती हैं।** मशीनों की घड़ियाँ भटकती हैं और सेकंडों अलग हो सकती हैं, इसलिए hosts के बीच एक निरपेक्ष timestamp भेजना जोखिम भरा है।
- **नेटवर्क और कतारबद्धता समय लेते हैं।** पारगमन में या एक सर्वर की कतार में प्रतीक्षा में बिताया समय बजट के विरुद्ध गिना जाता है, हालाँकि प्राप्त करने वाला कोड उसे कभी नहीं देखता।
- **कुछ काम को request से अधिक जीना चाहिए।** audit logging या सुसंगतता के लिए पूरा होना ज़रूरी एक write जानबूझकर caller की समय-सीमा से आगे चल सकता है।

## समाधान

समय-सीमा एक बार, किनारे पर, समय के एक निरपेक्ष बिंदु के रूप में तय करें: “इस request का उत्तर 12:00:01.500 तक देना होगा”। इसे request के निष्पादन में आगे ले जाएँ, आमतौर पर एक context object में। जब भी सर्विस एक downstream कॉल करती है, यह request के साथ शेष समय भेजती है, अपने पश्च-प्रसंस्करण के लिए एक छोटे आरक्षित को घटाकर। प्राप्त करने वाली सर्विस उस शेष समय को अपनी घड़ी पर वापस एक निरपेक्ष समय-सीमा में बदलती है, और प्रक्रिया दोहराती है।

हर hop पर, सर्विस यह भी:

- **काम शुरू करने से पहले जाँचती है।** अगर समय-सीमा पहले ही गुज़र चुकी है, या काम के उपयोगी होने के लिए बहुत कम समय बचा है, तो यह request को एक “deadline exceeded” त्रुटि के साथ तुरंत अस्वीकार करती है।
- **समाप्ति पर रद्द करती है।** जब समय-सीमा गुज़रती है, तो बकाया downstream कॉलें और queries रद्द होती हैं, केवल अनदेखी नहीं।
- **समय-सीमा को अपने timeouts की ऊपरी सीमा के रूप में उपयोग करती है।** एक स्थानीय [टाइमआउट](../टाइमआउट/) शेष समय-सीमा से छोटा हो सकता है, कभी लंबा नहीं।

प्रतिभागी हैं:

- **किनारा**: API gateway या पहली सर्विस, जो client के timeout या एक प्रति-endpoint डिफ़ॉल्ट से कुल समय-सीमा चुनती है।
- **समय-सीमा**: एक निरपेक्ष समाप्ति समय, एक request-दायरे वाले context में रखा।
- **प्रसार वाहक**: वह header या metadata फ़ील्ड जो शेष समय को नेटवर्क के पार ले जाता है, जैसे gRPC का `grpc-timeout`।
- **Downstream client**: बाहरी कॉलों को लपेटता है, समय-सीमा से हर कॉल का timeout व्युत्पन्न करता है, और वाहक जोड़ता है।
- **रद्दीकरण संकेत**: वह तंत्र जो समय-सीमा गुज़रने पर उड़ान-में काम को बाधित करता है।

एक निरपेक्ष timestamp के बजाय एक सापेक्ष अवधि (शेष मिलीसेकंड) भेजना मशीनों के बीच घड़ी विचलन से बचता है। हर hop थोड़ी सटीकता खोता है क्योंकि नेटवर्क समय घटाया नहीं जाता, इसलिए समय-सीमा हर hop के साथ थोड़ी देर से खिसकती है, जो काम को बहुत जल्दी काटने से बचने के पक्ष में ग़लती करती है।

Google की SRE पुस्तक अंकगणित स्पष्ट देती है: अगर सर्वर A 30-सेकंड की समय-सीमा चुनता है और सर्वर B को कॉल करने से पहले 7 सेकंड बिताता है, तो B पर कॉल को 23-सेकंड की समय-सीमा मिलती है, और इसी तरह tree में नीचे।

## संरचना

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant GW as API gateway
    participant CO as Checkout
    participant INV as Inventory
    participant DB as Database
    App->>GW: POST /checkout (client timeout 2 s)
    Note over GW: deadline = now + 1900 ms
    GW->>CO: x-deadline-ms: 1880
    Note over CO: 200 ms of local work
    CO->>INV: x-deadline-ms: 1630 (keeps 50 ms reserve)
    INV->>DB: query with statement timeout 1600 ms
    Note over DB: slow; deadline passes
    INV--xDB: cancel query
    INV-->>CO: 504 deadline exceeded
    CO-->>GW: 504 deadline exceeded
    GW-->>App: 504 within 2 s
```

gateway client के 2-सेकंड timeout को एक निरपेक्ष समय-सीमा में बदलता है, अपने अतिरिक्त बोझ के लिए 100 ms आरक्षित रखते हुए। हर hop शेष समय, अपना आरक्षित घटाकर, अगले को भेजता है। जब डेटाबेस बहुत धीमा है, तो इन्वेंटरी अपनी समय-सीमा गुज़रते ही query रद्द करती है, और त्रुटि जल्दी ऊपर लौटती है। app के हार मानने के बाद कुछ भी चलता नहीं रहता।

## उदाहरण

यह TypeScript कोड HTTP बोलने वाली Node.js सर्विसों के लिए समय-सीमाएँ लागू करता है। समय-सीमा `AsyncLocalStorage` में रहती है, इसलिए एक request के अंदर चलने वाला कोई भी कोड हर फ़ंक्शन से एक पैरामीटर पिरोए बिना उसे पा सकता है।

```typescript
import { AsyncLocalStorage } from "node:async_hooks";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export const DEADLINE_HEADER = "x-deadline-ms";

export class DeadlineExceededError extends Error {
  constructor(public readonly stage: string) {
    super(`deadline exceeded before ${stage}`);
    this.name = "DeadlineExceededError";
  }
}

export class Deadline {
  private constructor(public readonly expiresAt: number) {}

  static after(ms: number): Deadline {
    return new Deadline(performance.now() + ms);
  }

  /** Parse a relative budget from a header, clamped to this service's own limit. */
  static fromHeader(value: string | undefined, defaultMs: number, maxMs: number): Deadline {
    const parsed = value === undefined ? Number.NaN : Number.parseInt(value, 10);
    const ms = Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, maxMs) : defaultMs;
    return Deadline.after(ms);
  }

  remainingMs(): number {
    return Math.max(0, this.expiresAt - performance.now());
  }

  /** A tighter deadline for a downstream call, keeping a reserve for our own work afterward. */
  child(reserveMs: number, capMs = Number.POSITIVE_INFINITY): Deadline {
    return Deadline.after(Math.min(capMs, Math.max(0, this.remainingMs() - reserveMs)));
  }

  ensure(minUsefulMs: number, stage: string): void {
    if (this.remainingMs() < minUsefulMs) throw new DeadlineExceededError(stage);
  }

  signal(): AbortSignal {
    return AbortSignal.timeout(Math.ceil(this.remainingMs()));
  }

  toHeader(): string {
    return String(Math.floor(this.remainingMs()));
  }
}

const requestDeadline = new AsyncLocalStorage<Deadline>();

export function currentDeadline(): Deadline {
  return requestDeadline.getStore() ?? Deadline.after(5_000); // background work gets a default
}

export async function callService<T>(
  url: string,
  init: RequestInit & { reserveMs?: number; perCallCapMs?: number; minUsefulMs?: number } = {},
): Promise<T> {
  const { reserveMs = 20, perCallCapMs, minUsefulMs = 10, ...requestInit } = init;
  const deadline = currentDeadline().child(reserveMs, perCallCapMs);
  deadline.ensure(minUsefulMs, `call to ${new URL(url).host}`);

  const headers = new Headers(requestInit.headers);
  headers.set(DEADLINE_HEADER, deadline.toHeader());

  const response = await fetch(url, { ...requestInit, headers, signal: deadline.signal() });
  if (response.status === 504) throw new DeadlineExceededError(`response from ${url}`);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return (await response.json()) as T;
}

export function withDeadline(
  handler: (req: IncomingMessage, res: ServerResponse) => Promise<void>,
  options: { defaultMs: number; maxMs: number },
) {
  return (req: IncomingMessage, res: ServerResponse) => {
    const header = req.headers[DEADLINE_HEADER];
    const deadline = Deadline.fromHeader(
      Array.isArray(header) ? header[0] : header,
      options.defaultMs,
      options.maxMs,
    );

    requestDeadline.run(deadline, async () => {
      try {
        deadline.ensure(1, "handler start"); // reject work that expired in a queue
        await handler(req, res);
      } catch (error) {
        const expired =
          error instanceof DeadlineExceededError ||
          (error instanceof DOMException && error.name === "TimeoutError");
        if (!res.headersSent) {
          res.writeHead(expired ? 504 : 500, { "content-type": "application/json" });
        }
        res.end(JSON.stringify({ error: expired ? "deadline_exceeded" : "internal" }));
      }
    });
  };
}
```

यहाँ उन helpers पर बनी एक checkout सर्विस है। यह हर चरण से पहले समय-सीमा जाँचती है और वैकल्पिक recommendations कॉल को सीमित करती है, ताकि एक धीमा recommender इन्वेंटरी और pricing के लिए ज़रूरी बजट न खा सके।

```typescript
interface Reservation { reservationId: string }
interface Quote { totalCents: number; currency: string }
interface Recommendation { sku: string }

const checkout = withDeadline(
  async (req, res) => {
    const cart = (await readJson(req)) as { cartId: string; items: { sku: string; qty: number }[] };

    const [reservation, quote] = await Promise.all([
      callService<Reservation>("http://inventory.internal/v1/reservations", {
        method: "POST",
        body: JSON.stringify(cart.items),
        headers: { "content-type": "application/json", "idempotency-key": cart.cartId },
      }),
      callService<Quote>(`http://pricing.internal/v1/quotes/${cart.cartId}`),
    ]);

    // Optional: at most 150 ms, and skipped entirely if time is short.
    let recommendations: Recommendation[] = [];
    if (currentDeadline().remainingMs() > 300) {
      recommendations = await callService<Recommendation[]>(
        `http://recommender.internal/v1/for-cart/${cart.cartId}`,
        { perCallCapMs: 150 },
      ).catch(() => []);
    }

    currentDeadline().ensure(5, "writing response");
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ reservation, quote, recommendations }));
  },
  { defaultMs: 2_000, maxMs: 10_000 },
);

createServer(checkout).listen(8080);

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
```

डिज़ाइन विकल्पों पर ध्यान दें। सर्विस आने वाले बजट को `maxMs` तक सीमित करती है, ताकि एक caller उसे एक घंटे तक संसाधन पकड़ने के लिए न कह सके। हर बाहरी कॉल 20 ms आरक्षित रखती है ताकि checkout फिर भी एक त्रुटि या response जोड़ और भेज सके। `AbortSignal.timeout` समय-सीमा पर `fetch` रद्द करता है, जो connection बंद करता है और downstream सर्विस को बताता है, अगर वह disconnects पर नज़र रखती है, कि उसका काम अब नहीं चाहिए।

## कब उपयोग करें

- कई सर्विसों में फैले request trees, जहाँ एक उपयोगकर्ता या upstream caller की एक दृढ़ समय सीमा है।
- ऐसे सिस्टम जहाँ छोड़े काम ने अधिभार पैदा किया है या कर सकता है, विशेष रूप से जब उपयोगकर्ता पुनःप्रयास करते हैं।
- ऐसी सर्विसें जो requests को आंतरिक रूप से कतार में लगाती हैं; एक समय-सीमा उन्हें बासी काम देर से परोसने के बजाय त्यागने देती है।
- RPC frameworks जो पहले से समय-सीमाओं का समर्थन करते हैं, जैसे gRPC, जहाँ प्रसार सक्षम करना ज़्यादातर कॉन्फ़िगरेशन है।
- कोई भी स्थान जहाँ आप पुनःप्रयास या hedge करते हैं, क्योंकि उन निर्णयों को जानना है कि कितना समय बचा है।

## कब उपयोग न करें

- बिना प्रतीक्षारत caller के asynchronous jobs, जैसे रात्रिकालीन batch प्रोसेसिंग या कतार उपभोक्ता। एक सादा प्रति-task timeout बेहतर फ़िट है।
- ऐसा काम जो caller की परवाह किए बिना पूरा होना चाहिए, जैसे पहले से अधिकृत एक भुगतान commit करना। इसे जानबूझकर request समय-सीमा से अलग करें, और दस्तावेज़ित करें क्यों।
- तृतीय पक्षों पर कॉलें जो आपके headers अनदेखा करते हैं। आप फिर भी समय-सीमा से अपना client timeout व्युत्पन्न कर सकते हैं, लेकिन remote पक्ष काम बंद नहीं करेगा।
- बिना downstream कॉलों की एक अकेली प्रक्रिया, जहाँ एक सामान्य timeout पहले से सब कुछ ढकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| caller के हार मानते ही बर्बाद काम रोकता है | हर सर्विस, client library, और कतार को भाग लेना होगा |
| पुनःप्रयासों और hedges को एक यथार्थवादी बजट के भीतर रखता है | बहुत कसी समय-सीमाएँ stack में गहरे झूठी विफलताएँ पैदा करती हैं |
| समय पहले से कम होने पर तेज़ी से विफल होता है, संसाधन मुक्त करते हुए | “deadline exceeded” debug करने के लिए tracing चाहिए यह पता करने को कि किस hop ने समय ख़र्च किया |
| टीमों के पार timeouts समन्वित करने की ज़रूरत हटाता है | अविश्वसनीय callers भारी बजट भेज सकते हैं जब तक आप उन्हें सीमित न करें |
| कतारों को बासी requests त्यागने का एक स्पष्ट नियम देता है | नेटवर्क और कतार विलंब घटाए नहीं जाते, इसलिए बजट देर से खिसकते हैं |

केंद्रीय तनाव काम करने और उसे बर्बाद करने के बीच है। एक प्रसारित समय-सीमा एक अनुबंध है जो कहता है, “समय T के बाद कोई इस उत्तर का उपयोग नहीं करेगा।” इसका सख़्ती से सम्मान करना एक घटना के दौरान संसाधन मुक्त करता है, लेकिन इसका यह भी मतलब है कि कुछ requests अंतिम hop पर विफल होते हैं जो शायद निकल जाते। किनारे की समय-सीमा वास्तविक client व्यवहार से चुनें (app वास्तव में कौन सा timeout उपयोग करता है?), हर hop पर छोटे आरक्षित रखें, और trace करें कि बजट कहाँ जाता है ताकि आप एक धीमी सर्विस को एक कंजूस बजट से अलग बता सकें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **शेष समय प्रसारित करें, timestamps नहीं।** सापेक्ष अवधियाँ hosts के बीच घड़ी विचलन से बचती हैं। gRPC यह `grpc-timeout` header से करता है, जो एक मान और एक इकाई encode करता है।
- **जो प्राप्त करें उसे सीमित करें।** आने वाले बजट को एक अविश्वसनीय स्रोत से एक ऊपरी सीमा मानें, और उसे अपने अधिकतम पर सीमित करें।
- **कतार निकास पर जाँचें।** 2-सेकंड समय-सीमा के साथ एक work कतार में 3 सेकंड प्रतीक्षा कर चुका request कतार से निकालने पर गिराया जाना चाहिए, प्रोसेस नहीं। यह [लोड शेडिंग](../लोड-शेडिंग/) का एक सस्ता, प्रभावी रूप है।
- **पुनःप्रयासों को शेष बजट दें।** एक [रीट्राई](../रीट्राई/) loop को तब रुकना चाहिए जब अगला प्रयास समय-सीमा से पहले पूरा न हो सके। hedges भी: [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/) देखें।
- **रद्दीकरण पूरी तरह नीचे भेजें।** Node.js में, signal को `fetch` और उसे स्वीकार करने वाले डेटाबेस drivers को दें। Go में, `context.Context` हर कॉल को दें। एक समय-सीमा जिसे कोई नहीं जाँचता सजावट है।
- **समय-सीमा त्रुटियों को विफलताओं से अलग करें।** एक downstream कॉल से एक “deadline exceeded” आमतौर पर मतलब है कि caller का समय ख़त्म हुआ, यह नहीं कि निर्भरता टूटी है। इसे एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) की विफलता दर में न गिनने, या अलग से गिनने पर विचार करें।
- **जानबूझकर अलग करें।** उस काम के लिए जिसे request से अधिक जीना है, उसे एक ताज़ा समय-सीमा के साथ शुरू करें और इसे कोड में दिखाई देने योग्य बनाएँ, एक दुर्घटना नहीं।
- **इसे structured concurrency से जोड़ें।** समय-सीमाएँ और रद्दीकरण [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/) के स्वाभाविक साथी हैं, जहाँ child tasks उन्हें शुरू करने वाले दायरे से अधिक नहीं जी सकते।
- **एक छोटे बजट से टेस्ट करें।** `x-deadline-ms: 5` के साथ requests भेजें और सत्यापित करें कि हर सर्विस जल्दी अस्वीकार या रद्द करती है और समय-सीमा के बाद कुछ भी डेटाबेस में नहीं लिखता।

## ज्ञात उपयोग

- जीआरपीसी clients को एक समय-सीमा सेट करने देता है, शेष समय `grpc-timeout` header में भेजता है, और Go और Java जैसी भाषाओं में सर्वरों के आने वाले context को बाहर जाने वाली कॉलों को देने पर इसे स्वचालित रूप से प्रसारित करता है।
- गो का `context` package कॉल श्रृंखलाओं में समय-सीमाएँ और रद्दीकरण ढोता है; मानक `net/http` और `database/sql` packages उनका सम्मान करते हैं।
- गूगल की SRE पुस्तक Google के RPC सिस्टमों में cascading विफलताओं से बचने के लिए समय-सीमा प्रसार को मानक प्रथा के रूप में वर्णित करती है।
- फ़िनैगल, Twitter का RPC सिस्टम, अपने request context में सर्विसों के पार समय-सीमाएँ प्रसारित करता है।
- एनवॉय और दूसरे proxies timeout headers पढ़ और समायोजित कर सकते हैं, जैसे Envoy का `x-envoy-expected-rq-timeout-ms`, जो upstream सर्विसों को बताते हैं कि caller कितनी देर प्रतीक्षा करेगा।

## संबंधित पैटर्न

- [टाइमआउट](../टाइमआउट/): एक कॉल को स्थानीय रूप से सीमित करता है; समय-सीमा प्रसार पूरे request tree में timeouts का समन्वय करता है।
- [रीट्राई](../रीट्राई/): केवल तब चलना चाहिए जब प्रसारित समय-सीमा एक और प्रयास के लिए जगह छोड़े।
- [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/): तय करने के लिए शेष बजट चाहिए कि एक hedge अभी भी मदद कर सकता है या नहीं।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): काम शुरू करने से पहले समय-सीमा जाँचना तेज़ी से विफल होने का एक सीधा अनुप्रयोग है।
- [लोड शेडिंग](../लोड-शेडिंग/): कतार में रहते समय-सीमा गुज़र चुके requests गिराना shedding का एक सस्ता रूप है।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): caller-जनित समय-सीमा समाप्ति को निर्भरता विफलता से अलग मानना चाहिए।
- [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/): child tasks और उनके रद्दीकरण का दायरा उसी तरह तय करता है जैसे समय-सीमाएँ समय का।

## संदर्भ और आगे पढ़ने के लिए

- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 22, “Addressing Cascading Failures”, समय-सीमाओं और समय-सीमा प्रसार पर खंड। <https://sre.google/sre-book/addressing-cascading-failures/>
- gRPC, “Deadlines” मार्गदर्शिका। <https://grpc.io/docs/guides/deadlines/>
- Gráinne Sheerin, “gRPC and Deadlines”, gRPC blog, 2018। <https://grpc.io/blog/deadlines/>
- gRPC, “gRPC over HTTP2” protocol विनिर्देश, जो `grpc-timeout` header परिभाषित करता है। <https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md>
- Sameer Ajmani, “Go Concurrency Patterns: Context”, The Go Blog, 2014। <https://go.dev/blog/context>
- Go standard library, package `context`। <https://pkg.go.dev/context>
- MDN Web Docs, “AbortSignal: timeout() static method”। <https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static>
- Marc Brooker, “Timeouts, retries, and backoff with jitter”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018, timeouts और integration points पर। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
