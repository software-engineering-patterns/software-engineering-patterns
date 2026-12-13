---
title: फ़्यूचर और प्रॉमिस
slug: फ़्यूचर-और-प्रॉमिस
category: concurrency
kind: pattern
summary: एक ऐसे परिणाम को जो अभी मौजूद नहीं एक साधारण मान के रूप में प्रस्तुत करें जिसे आप इधर-उधर भेज सकें, संयोजित कर सकें, और जिसकी प्रतीक्षा कर सकें, जबकि एक अलग लेखक पक्ष उसे ठीक एक बार भरता है।
aliases:
  - फ़्यूचर और प्रॉमिस
  - भविष्य और वचन
  - फ़्यूचर
  - प्रॉमिस
  - डिफ़र्ड
  - टास्क
  - Future and Promise
  - Future
  - Promise
  - Deferred
  - Task
  - Eventual
tags:
  - asynchrony
  - async-await
  - composition
  - non-blocking
related:
  - कॉलबैक-हेल
  - एसिंक्रोनस-कम्प्लीशन-टोकन
  - एसिंक्रोनस-रिक्वेस्ट-रिप्लाई
  - इवेंट-लूप
  - स्ट्रक्चर्ड-कॉनकरेंसी
  - एक्टिव-ऑब्जेक्ट
  - रिक्वेस्ट-कोअलेसिंग
  - मोनाड
---
# फ़्यूचर और प्रॉमिस

## सारांश

एक future एक ऐसे मान के लिए एक प्लेसहोल्डर है जिसे कोई समवर्ती गणना बाद में उत्पन्न करेगी; एक promise वह लिखने योग्य पक्ष है जो उस मान, या एक त्रुटि, को ठीक एक बार देता है। क्योंकि प्लेसहोल्डर एक साधारण मान है, आप परिणाम मौजूद होने से पहले उसे लौटा सकते हैं, संग्रहीत कर सकते हैं, दूसरे कोड को सौंप सकते हैं, और दूसरे प्लेसहोल्डरों के साथ संयोजित कर सकते हैं। TypeScript में, `Promise<T>` दोनों भूमिकाएँ निभाता है, और [async/await](https://en.wikipedia.org/wiki/Async/await) उसके ऊपर बना syntax है।

## अन्य नाम

फ़्यूचर (Future), प्रॉमिस (Promise), डिफ़र्ड (Deferred; jQuery, Twisted), टास्क (Task; .NET), `CompletableFuture` (Java), और “eventual” (E भाषा)। शब्दों का उपयोग असंगत है। Java, C++, और Scala में, *future* read पक्ष है और *promise* write पक्ष है। JavaScript में, `Promise` नामक एक अकेला object read पक्ष है, और उसके executor को दिए गए `resolve` और `reject` फ़ंक्शन write पक्ष हैं।

## उद्देश्य

एक गणना शुरू करने को उसके परिणाम के उपभोग से अलग करें, ताकि कॉलर काम करता रहे, दूसरे ऑपरेशन समानांतर में शुरू करे, और callbacks नेस्ट किए बिना या प्रतीक्षा करते समय एक thread रोके बिना परिणाम संयोजित करे।

## समस्या

एक checkout पृष्ठ की कल्पना करें जिसे render होने से पहले तीन चीज़ें चाहिए: pricing सर्विस से एक मूल्य उद्धरण, inventory से stock स्तर, और एक shipping अनुमान। हर कॉल में लगभग 150 ms लगते हैं। [callbacks](https://en.wikipedia.org/wiki/Callback_(computer_programming)) के साथ, इसे लिखने का स्वाभाविक तरीक़ा उन्हें नेस्ट करना है: pricing कॉल करें, और उसके callback में inventory कॉल करें, और उस callback में shipping कॉल करें। पृष्ठ अब 150 ms के बजाय 450 ms लेता है, क्योंकि कुछ भी समानांतर में नहीं चलता। त्रुटि संचालन हर callback में कॉपी होता है। और जब product manager पूछता है “तीनों की प्रतीक्षा करें, लेकिन अगर shipping विफल हो तो उसके बिना पृष्ठ दिखाएँ”, तो नेस्टिंग counters और flags के साथ एक हाथ से बनी state machine में बदल जाती है। इसी तरह codebases [कॉलबैक हेल](../कॉलबैक-हेल/) में फिसलते हैं।

विपरीत तरीक़ा, प्रति कॉल एक thread रोकना, अच्छा पढ़ता है लेकिन प्रति in-flight request एक thread stack की लागत रखता है और Node.js या browser जैसे single-threaded runtime में बिल्कुल मौजूद नहीं।

नीचे एक दूसरी, शांत समस्या बैठी है। मान लें कि ये सर्विसें एक WebSocket connection के ज़रिए पहुँची जाती हैं जो requests को multiplex करता है। उत्तर एक अकेले `message` handler पर, किसी भी क्रम में वापस आते हैं। checkout प्रवाह में गहराई में कहीं “SKU 42 उद्धृत करें” भेजने वाले कोड को *उसका* उत्तर चाहिए, अगला उत्तर नहीं। “इस विशेष request के उत्तर” के लिए एक प्रथम-श्रेणी handle के बिना, हर कॉलर को किसी साझा तालिका में एक continuation पंजीकृत करना होगा, और timeouts और गिरे connections का लॉजिक उन सबमें बिखर जाता है।

## संदर्भ और प्रभावी कारक

- **प्रतीक्षा हावी है।** सर्विस कोड में बीता अधिकांश समय गणना के बजाय नेटवर्क या disk पर प्रतीक्षा में बीतता है।
- **कॉलर काम ओवरलैप करना चाहते हैं।** तीन स्वतंत्र कॉलें एक साथ शुरू करना एक शुरू करने जितना आसान होना चाहिए।
- **त्रुटियों को परिणामों के साथ यात्रा करनी होगी।** एक पृष्ठभूमि गणना में एक विफलता को मान चाहने वाले कोड तक, उसके stack और संदर्भ के साथ, पहुँचना होगा, एक log में ग़ायब नहीं होना।
- **एक परिणाम एक बार उत्पन्न होता है।** एक उत्तर, एक डेटाबेस row, या एक गणना किया गया मूल्य एक बार आता है; उसे अधिलेखित करने के बाद के प्रयास bugs हैं।
- **क्रमिक-दिखने वाला कोड पढ़ना आसान है।** developers callbacks के एक जाल की तुलना में “मूल्य लाएँ, फिर stock जाँचें” के बारे में बेहतर तर्क करते हैं।
- **समय मुफ़्त नहीं है।** आपको timeouts और रद्दीकरण चाहिए, और मूल abstraction उन्हें नहीं देता।
- **एक मान, stream नहीं।** कुछ स्रोत समय के साथ कई मान उत्पन्न करते हैं; एक एकल-असाइनमेंट प्लेसहोल्डर उनमें फ़िट नहीं होता।

## समाधान

परिणाम को एक साझा, एक-बार-लिखने वाले cell पर दो क्षमताओं में बाँटें:

- **future** (read पक्ष) इसे पकड़े किसी को भी यह पंजीकृत करने देता है कि मान आने पर क्या होना चाहिए, या उसके आने तक निलंबित रहने देता है (`then`, `await`)। इसे व्यापक रूप से साझा करना सुरक्षित है, क्योंकि इसे पकड़ना परिणाम बदलने की कोई शक्ति नहीं देता।
- **promise** (write पक्ष, या resolver) उत्पादक को cell को ठीक एक बार, एक मान या एक त्रुटि के साथ, निपटाने देता है। कोई भी बाद का प्रयास अनदेखा होता है।

cell *लंबित* से या तो *पूर्ण* या *अस्वीकृत* में जाता है, और एक बार निपटने के बाद कभी नहीं बदलता। निपटान से पहले पंजीकृत continuations उसके निपटने पर चलते हैं; बाद में पंजीकृत continuations संग्रहीत परिणाम के साथ तुरंत चलते हैं। वह एक नियम races के एक पूरे वर्ग को हटाता है: इससे कोई फ़र्क नहीं पड़ता कि उपभोक्ता उत्पादक के पूरा करने से पहले या बाद सदस्यता लेता है।

उस मूल के ऊपर **combinators** बैठते हैं: एक परिणाम बदलें (`then`), एक त्रुटि से उबरें (`catch`), कई futures में से सभी की प्रतीक्षा करें (`Promise.all`), जो पहले निपटे उसे लें (`Promise.race`), या तेज़ी से विफल हुए बिना हर परिणाम एकत्र करें (`Promise.allSettled`)। `then` से जोड़ना futures को एक [मोनाड](../मोनाड/) की तरह संयोजित करता है, जो ठीक वह है जिसमें `async`/`await` desugar होता है।

प्रतिभागी हैं:

- **उत्पादक**: काम शुरू करता है और resolver रखता है।
- **Promise (resolver)**: एक-बार-लिखने वाली क्षमता।
- **Future**: कॉलरों को लौटाया गया read-only handle।
- **उपभोक्ता**: future की प्रतीक्षा करता है या continuations जोड़ता है।
- **Combinators**: फ़ंक्शन जो मौजूदा futures से नए futures बनाते हैं।

विचार पुराना है। डैनियल फ़्रीडमैन और डेविड वाइज़ ने 1976 में “promise” शब्द का उपयोग किया, हेनरी बेकर और कार्ल हेविट ने 1977 में “futures” का वर्णन किया, और रॉबर्ट हैल्स्टेड ने 1985 में उन्हें Multilisp में बनाया। बारबरा लिस्कोव और ल्यूबा श्रीरा के 1988 के शोध-पत्र ने asynchronous दूरस्थ कॉलों के लिए typed promises प्रस्तुत किए और दिखाया कि वे एक program को हर उत्तर की प्रतीक्षा किए बिना कई कॉलें stream करने देते हैं, जो अभी भी कारण है कि पैटर्न वितरित सिस्टमों में मायने रखता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Consumer
    participant P as Producer
    participant R as Remote service
    C->>P: call("pricing.quote")
    P->>R: send request (id 7)
    P-->>C: future (pending)
    C->>C: start other calls, keep working
    R-->>P: reply (id 7)
    P->>P: resolver.resolve(value)
    P-->>C: future fulfilled, continuation runs
```

उपभोक्ता को एक future तुरंत वापस मिलता है, दूरस्थ सर्विस के कुछ भी करने से पहले। यह और काम शुरू कर सकता है या future आगे भेज सकता है। जब मेल खाते पहचानकर्ता वाला उत्तर आता है, तो उत्पादक उस पहचानकर्ता के लिए resolver खोजकर उसे निपटाता है, और उपभोक्ता का continuation [इवेंट लूप](../इवेंट-लूप/) के अगले turn पर चलता है। सही resolver खोजने के लिए उपयोग किया गया पहचानकर्ता एक [एसिंक्रोनस कम्प्लीशन टोकन](../एसिंक्रोनस-कम्प्लीशन-टोकन/) है।

## उदाहरण

यह RPC client एक WebSocket पर कॉलें multiplex करता है। हर कॉल `Promise.withResolvers` (ES2024) से एक promise बनाती है, write पक्ष को एक ताज़ा request पहचानकर्ता के तहत दर्ज करती है, और read पक्ष लौटाती है। message handler जिस भी promise का उत्तर है उसे निपटाता है। timeouts और connection हानि लंबित futures को अस्वीकार करते हैं, इसलिए कोई कॉलर हमेशा प्रतीक्षा नहीं करता।

```typescript
type RpcResponse =
  | { id: string; ok: true; result: unknown }
  | { id: string; ok: false; error: string };

export class RpcTimeoutError extends Error {
  constructor(public readonly method: string, public readonly timeoutMs: number) {
    super(`RPC ${method} timed out after ${timeoutMs} ms`);
    this.name = "RpcTimeoutError";
  }
}

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class RpcClient {
  private readonly pending = new Map<string, PendingCall>();

  constructor(private readonly socket: WebSocket) {
    socket.addEventListener("message", (event) => this.onMessage(String(event.data)));
    socket.addEventListener("close", () => this.failAll(new Error("connection closed")));
  }

  call<T>(method: string, params: unknown, timeoutMs = 2_000): Promise<T> {
    const id = crypto.randomUUID();
    const { promise, resolve, reject } = Promise.withResolvers<unknown>();
    const timer = setTimeout(() => {
      this.pending.delete(id);
      reject(new RpcTimeoutError(method, timeoutMs));
    }, timeoutMs);
    this.pending.set(id, { resolve, reject, timer });
    this.socket.send(JSON.stringify({ id, method, params }));
    return promise as Promise<T>; // the caller only ever sees the read side
  }

  private onMessage(raw: string): void {
    const message = JSON.parse(raw) as RpcResponse;
    const entry = this.pending.get(message.id);
    if (!entry) return; // a late reply after a timeout: nobody is waiting
    this.pending.delete(message.id);
    clearTimeout(entry.timer);
    if (message.ok) entry.resolve(message.result);
    else entry.reject(new Error(message.error));
  }

  private failAll(reason: Error): void {
    for (const [id, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(reason);
      this.pending.delete(id);
    }
  }
}
```

checkout कोड उनमें से किसी की प्रतीक्षा करने से पहले तीनों कॉलें शुरू करता है। मूल्य और stock अनिवार्य हैं, इसलिए उनमें से कोई भी विफल होने पर यह तेज़ी से विफल होता है। shipping वैकल्पिक है, इसलिए उसका परिणाम `allSettled` से एकत्र किया जाता है, और वह handler तुरंत जोड़ा जाता है ताकि एक shipping विफलता कभी एक unhandled rejection के रूप में सामने न आ सके जबकि कोड अभी भी दूसरे दो की प्रतीक्षा कर रहा है।

```typescript
interface PriceQuote { sku: string; unitPriceCents: number }
interface Availability { sku: string; inStock: number }
interface ShippingEstimate { carrier: string; days: number; costCents: number }

interface CheckoutSummary {
  sku: string;
  quantity: number;
  available: boolean;
  subtotalCents: number;
  shipping: ShippingEstimate | null;
}

async function buildCheckoutSummary(
  rpc: RpcClient,
  sku: string,
  quantity: number,
  postalCode: string,
): Promise<CheckoutSummary> {
  // Start everything first: each call returns a pending future immediately.
  const priceF = rpc.call<PriceQuote>("pricing.quote", { sku, quantity });
  const stockF = rpc.call<Availability>("inventory.check", { sku });
  const shippingF = Promise.allSettled([
    rpc.call<ShippingEstimate>("shipping.estimate", { sku, quantity, postalCode }, 800),
  ]);

  const [price, stock] = await Promise.all([priceF, stockF]);
  const [shipping] = await shippingF;

  return {
    sku,
    quantity,
    available: stock.inStock >= quantity,
    subtotalCents: price.unitPriceCents * quantity,
    shipping: shipping.status === "fulfilled" ? shipping.value : null,
  };
}
```

futures के साथ सबसे सामान्य ग़लती हर कॉल करते समय उसकी प्रतीक्षा करना है, जो चुपचाप समानांतर काम को वापस क्रमिक काम में बदल देती है:

```typescript
// Sequential by accident: inventory is not asked until pricing has answered.
const price = await rpc.call<PriceQuote>("pricing.quote", { sku, quantity });
const stock = await rpc.call<Availability>("inventory.check", { sku });
```

क्योंकि एक future एक मान है, आप उसे cache भी कर सकते हैं। अंतिम परिणाम के बजाय in-flight future संग्रहीत करने का मतलब है कि एक ही SKU के लिए दस एक साथ requests एक नेटवर्क कॉल साझा करते हैं। यह [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/) का मूल है:

```typescript
const inFlight = new Map<string, Promise<PriceQuote>>();

function quoteOnce(rpc: RpcClient, sku: string): Promise<PriceQuote> {
  let future = inFlight.get(sku);
  if (!future) {
    future = rpc
      .call<PriceQuote>("pricing.quote", { sku, quantity: 1 })
      .finally(() => inFlight.delete(sku));
    inFlight.set(sku, future);
  }
  return future;
}
```

## कब उपयोग करें

- आप दूरस्थ सर्विसों, डेटाबेसों, या file systems को कॉल करते हैं और प्रतीक्षाओं को क्रमबद्ध करने के बजाय ओवरलैप करना चाहते हैं।
- आपको कई asynchronous परिणाम संयोजित करने हैं: सभी, उनमें से पहला, या विफलता की परवाह किए बिना हर परिणाम।
- उत्तर एक साझा channel पर आते हैं और उन्हें पूछने वाले कॉलर तक वापस route करना होगा, जैसे WebSockets, संदेश कतारों, या worker threads पर RPC में।
- आप काम एक और thread, worker, या [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/) को सौंपते हैं और उसके अंतिम उत्तर का एक handle चाहते हैं।
- आप एक in-flight परिणाम साझा करके एक ही key के लिए समवर्ती requests को deduplicate करना चाहते हैं।
- आप एक single-threaded runtime पर हैं जहाँ blocking बिल्कुल विकल्प नहीं।

## कब उपयोग न करें

- ऑपरेशन समय के साथ कई मान उत्पन्न करता है (मूल्य ticks, log पंक्तियाँ, pages में query rows)। प्रति item एक future के बजाय एक async iterator, एक stream, या एक observable उपयोग करें।
- काम तेज़, synchronous, और CPU-बद्ध है। इसे एक promise में लपेटना एक microtask hop जोड़ता है और कोई समानांतरता नहीं।
- आपको रद्दीकरण एक प्रथम-श्रेणी ऑपरेशन के रूप में चाहिए। एक सादा future उसके पीछे का काम नहीं रोक सकता; इसे एक `AbortSignal` या [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/) के एक दायरे के साथ जोड़ें, या एक ऐसी library चुनें जिसके tasks रद्द करने योग्य हों।
- कॉलर को बिल्कुल प्रतीक्षा नहीं करनी चाहिए और परिणाम की परवाह नहीं करता। एक कतार के ज़रिए भेजो-और-भूलो इसे एक ऐसे future से अधिक ईमानदारी से कहता है जिसे कोई नहीं पढ़ता।
- “बाद में” मिनट या घंटे दूर है और उसे एक restart से बचना होगा। in-memory futures प्रक्रिया के साथ मर जाते हैं; एक स्थिति endpoint या एक स्थायी workflow के साथ [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/) उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| समानांतर काम शुरू करना और संयोजित करना छोटा और पठनीय है | एक जल्दी `await` से दुर्घटनावश काम क्रमबद्ध करना आसान |
| त्रुटियाँ exceptions की तरह श्रृंखला के साथ प्रसारित होती हैं | भूले futures विफलताओं को unhandled rejections या मौन हानियों में बदलते हैं |
| एक-बार-लिखने वाले अर्थ पहले-या-बाद-सदस्यता races हटाते हैं | कोई अंतर्निहित रद्दीकरण नहीं; छोड़ा गया काम चलता रहता है |
| futures मान हैं: cache करने योग्य, संग्रहीत करने योग्य, भेजने योग्य | उसके पीछे जो चलता है उसकी लागत छिपाता है; एक सस्ता-दिखने वाला `await` एक नेटवर्क round trip हो सकता है |
| `async`/`await` asynchronous कोड को क्रमिक कोड की तरह पढ़ाता है | फ़ंक्शन रंग: एक बार एक फ़ंक्शन एक future लौटाता है, उसके कॉलरों को आमतौर पर भी लौटाना पड़ता है |

केंद्रीय तनाव सुविधा और दृश्यता के बीच है। futures समवर्तिता को साधारण क्रमिक कोड जैसा दिखाते हैं, जो उनका बड़ा उपहार है, और वही सहजता छिपाती है कि प्रतीक्षाएँ कहाँ होती हैं, कौन सा काम समानांतर में चलता है, और उस काम का क्या होता है जिसकी अब कोई प्रतीक्षा नहीं कर रहा। उपहार रखें और दृश्यता वापस पाएँ स्वतंत्र कॉलों को जान-बूझकर एक साथ शुरू करके, हर future को एक स्वामी देकर जो उसकी प्रतीक्षा करे या उसे स्पष्ट रूप से अनदेखा करे, और नेटवर्क पार करने वाली किसी भी चीज़ से एक timeout या abort संकेत जोड़कर।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उत्सुक बनाम आलसी।** JavaScript promises और Java का `CompletableFuture` बनाए जाने पर काम शुरू करते हैं। Rust futures और कई effect libraries आलसी हैं और poll या run किए जाने तक कुछ नहीं करते। “बाद के लिए” उनकी एक सूची बनाने से पहले जानें कि आपके पास कौन सा है।
- **कभी एक अस्वीकृति को अनदेखा न जाने दें।** Node.js डिफ़ॉल्ट रूप से एक unhandled rejection पर प्रक्रिया समाप्त करता है। जिस future की आप बाद में प्रतीक्षा करने की योजना बनाते हैं उसे बनाते ही handlers जोड़ें, जैसा ऊपर `allSettled` कॉल करती है।
- **ठीक एक बार निपटाएँ।** अगर आप अपना resolver लॉजिक लिखते हैं, तो दोहरे निपटान से बचें; अंतर्निहित promise इसे चुपचाप अनदेखा करता है, जो एक ऐसा bug छिपा सकता है जहाँ दो कोड पथ दोनों सोचते हैं कि वे परिणाम के स्वामी हैं।
- **timeouts कॉल स्थल पर संबंधित हैं।** दूरस्थ कॉलों को एक समय-सीमा से लपेटें (`fetch` के लिए `AbortSignal.timeout`) और शेष बजट को downstream भेजने के लिए [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/) देखें।
- **हर पथ पर साफ़ करें।** उदाहरण में, एक timeout लंबित प्रविष्टि हटाता है और एक उत्तर timer साफ़ करता है। एक correlation तालिका में लीक प्रविष्टियाँ एक धीमा memory leak हैं।
- **Promise pipelining।** लिस्कोव और श्रीरा, और बाद में E भाषा और Cap'n Proto, एक कॉलर को एक ऐसी कॉल के परिणाम पर एक कॉल भेजने देते हैं जो अभी लौटी नहीं, round trips बचाते हुए। साधारण JavaScript promises नेटवर्क के पार ऐसा नहीं करते।
- **Testing।** transport और एक नक़ली घड़ी डालें ताकि tests किसी भी क्रम में futures निपटा सकें और सोए बिना timeouts ट्रिगर करने के लिए समय आगे बढ़ा सकें।

## ज्ञात उपयोग

- जावास्क्रिप्ट `Promise` (ECMAScript 2015 में मानकीकृत, community Promises/A+ विनिर्देश पर आधारित) और `async`/`await` (ECMAScript 2017)।
- जावा `Future` (Java 5) और `CompletableFuture` (Java 8), जो पूर्णता को उपभोग से अलग करता है।
- डॉटनेट `Task<T>` write पक्ष के रूप में `TaskCompletionSource<T>` के साथ, और उन पर बना Task-based Asynchronous Pattern।
- सी++ `std::future` और `std::promise` (C++11)।
- स्काला मानक library में `Future` और `Promise`।
- पाइथन `asyncio.Future` और `concurrent.futures.Future`।
- रस्ट का `Future` trait, `async fn` के पीछे का आलसी, poll-आधारित प्रकार।

## संबंधित पैटर्न

- [कॉलबैक हेल](../कॉलबैक-हेल/): वह anti-pattern जिससे बचने के लिए futures का बड़े पैमाने पर आविष्कार हुआ।
- [एसिंक्रोनस कम्प्लीशन टोकन](../एसिंक्रोनस-कम्प्लीशन-टोकन/): वह पहचानकर्ता जो एक उत्तर को सही resolver तक route करता है, जैसे उदाहरण के request IDs।
- [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/): सर्विस सीमाओं और लंबी अवधियों के पार वही विचार, एक in-memory cell के बजाय एक स्थायी स्थिति संसाधन के साथ।
- [इवेंट लूप](../इवेंट-लूप/): वह scheduler जो JavaScript में promise continuations चलाता है।
- [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/): अपने thread पर निष्पादित method कॉलों के लिए futures लौटाता है।
- [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/): futures को स्वामी और दायरे देता है ताकि कोई भी छोड़ा या चलता न छोड़ा जाए।
- [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/): कई कॉलरों में एक in-flight future साझा करता है।
- [मोनाड](../मोनाड/): `then` जोड़ने के पीछे की बीजगणितीय संरचना।
- [एक्टर मॉडल](../एक्टर-मॉडल/): actors अक्सर एक request का उत्तर एक ऐसे future को पूरा करके देते हैं जिसे पूछने वाला रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Barbara Liskov और Liuba Shrira, “Promises: Linguistic Support for Efficient Asynchronous Procedure Calls in Distributed Systems”, Proceedings of the ACM SIGPLAN Conference on Programming Language Design and Implementation (PLDI), 1988। <https://doi.org/10.1145/53990.54016>
- Henry G. Baker Jr. और Carl Hewitt, “The Incremental Garbage Collection of Processes”, Proceedings of the Symposium on Artificial Intelligence and Programming Languages, ACM, 1977।
- Daniel P. Friedman और David S. Wise, “The Impact of Applicative Programming on Multiprocessing”, International Conference on Parallel Processing, 1976।
- Robert H. Halstead Jr., “Multilisp: A Language for Concurrent Symbolic Computation”, ACM Transactions on Programming Languages and Systems, 1985।
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006।
- Promises/A+ विनिर्देश। <https://promisesaplus.com/>
- MDN Web Docs, “Promise”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise>
- Microsoft, “Task-based asynchronous pattern (TAP) in .NET”। <https://learn.microsoft.com/en-us/dotnet/standard/asynchronous-programming-patterns/task-based-asynchronous-pattern-tap>
- Wikipedia, “Futures and promises”। <https://en.wikipedia.org/wiki/Futures_and_promises>
