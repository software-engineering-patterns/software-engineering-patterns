---
title: स्ट्रक्चर्ड कॉनकरेंसी
slug: स्ट्रक्चर्ड-कॉनकरेंसी
category: concurrency
kind: pattern
summary: हर समवर्ती task को एक शाब्दिक दायरे से बाँधें जो तब तक बाहर नहीं निकल सकता जब तक उसके सभी tasks पूरे न हो जाएँ, ताकि त्रुटियाँ और रद्दीकरण कॉल पेड़ के साथ बहें।
aliases:
  - संरचित समवर्तिता
  - स्ट्रक्चर्ड कॉनकरेंसी
  - नर्सरी
  - टास्क समूह
  - टास्क दायरे
  - Structured Concurrency
  - Nurseries
  - Task groups
  - Task scopes
tags:
  - concurrency
  - cancellation
  - error-handling
  - async
related:
  - फ़ोर्क-जॉइन
  - फ़्यूचर-और-प्रॉमिस
  - डेडलाइन-प्रोपेगेशन
  - टाइमआउट
  - रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन
  - लेट-इट-क्रैश
  - हेज्ड-रिक्वेस्ट
  - थ्रेड-पूल
---
# स्ट्रक्चर्ड कॉनकरेंसी

## सारांश

संरचित समवर्तिता कहती है कि समवर्ती tasks के, साधारण फ़ंक्शन कॉलों की तरह, एक स्पष्ट parent और एक स्पष्ट अंत होना चाहिए। आप tasks एक दायरे के अंदर शुरू करते हैं, और दायरा तब तक नहीं लौटता जब तक उसके शुरू किए हर task पूरे न हो जाएँ। अगर एक task विफल होता है, तो दायरा उसके भाइयों को रद्द करता है, उनके रुकने की प्रतीक्षा करता है, और कॉलर को त्रुटि की रिपोर्ट करता है, ताकि कोई task अपने parent से अधिक न जिए और कोई विफलता अनदेखी न जाए।

## अन्य नाम

नर्सरी (nurseries; Trio नाम), टास्क समूह (task groups; पाइथन `asyncio`, स्विफ़्ट), टास्क दायरे (task scopes; जावा का `StructuredTaskScope`), और कोरूटीन दायरे (coroutine scopes; कोटलिन)।

## उद्देश्य

समवर्ती काम के जीवनकाल को कोड की संरचना के अनुसार बनाएँ, ताकि रद्दीकरण, त्रुटि प्रसार, और संसाधन सफ़ाई tasks के लिए वैसे ही काम करें जैसे वे nested फ़ंक्शन कॉलों के लिए करते हैं।

## समस्या

आपका product पृष्ठ handler समानांतर में तीन चीज़ें load करता है: catalog विवरण, stock स्तर, और समीक्षाएँ। पहला version ऐसा दिखता है: तीन promises शुरू करें, फिर एक-एक करके उनका `await` करें। यह तेज़ है और demo में काम करता है।

फिर inventory सर्विस बंद हो जाती है। stock पर `await` फेंकता है, handler एक 503 त्रुटि लौटाता है, और request समाप्त है। सिवाय इसके कि यह नहीं है: catalog और समीक्षा कॉल अभी भी चल रहे हैं। किसी ने उन्हें रद्द नहीं किया, इसलिए वे जब भी पूरे हों पूरे होते हैं, sockets और connection pool slots पकड़े हुए। अगर समीक्षा कॉल फिर भी विफल होता है, तो उसके rejection का कोई handler नहीं बचा, और Node.js सेटिंग्स के आधार पर एक unhandled rejection log करता है या प्रक्रिया को crash करता है। एक बीमार inventory सर्विस के साथ एक traffic उछाल के तहत, अनाथ कॉल ख़ाली होने से तेज़ जमा होते हैं।

गहरा मुद्दा यह है कि “एक task शुरू करें” एक `goto` है। नथानिएल जे. स्मिथ ने इस विषय पर अपने 2018 के निबंध में यह तर्क दिया: एक fire-and-forget `spawn`, `go` statement, या बिना await किया promise नियंत्रण प्रवाह को शून्य में कुदा देता है, इस गारंटी के बिना कि वह कभी वापस आएगा। जैसे [structured programming](https://en.wikipedia.org/wiki/Structured_programming) ने यह आग्रह करके jumps को वश में किया कि हर block का एक प्रवेश और एक निकास हो, संरचित समवर्तिता यह आग्रह करके task spawning को वश में करती है कि हर task उस block के अंत में वापस जुड़े जिसने उसे शुरू किया।

## संदर्भ और प्रभावी कारक

- **समानांतरता latency बचाती है।** स्वतंत्र कॉल एक ही समय पर चलने चाहिए।
- **त्रुटियाँ ग़ायब नहीं होनी चाहिए।** किसी भी child में एक विफलता को एक ऐसे कॉलर तक पहुँचना चाहिए जो उसे संभाल सके।
- **छोड़ा गया काम संसाधन बर्बाद करता है।** जब परिणाम की अब ज़रूरत न हो, तो काम रुकना चाहिए।
- **सफ़ाई विश्वसनीय होनी चाहिए।** काम के एक block के लिए एक संसाधन खोलने वाला कोड अपेक्षा करता है कि block से बाहर निकलने के बाद कुछ भी उसका उपयोग न करे।
- **रद्दीकरण सहयोगी होना चाहिए।** अधिकांश runtimes एक task को सुरक्षित रूप से मार नहीं सकते; उसे एक संकेत देखना और एक सुरक्षित बिंदु पर रुकना होगा।
- **कुछ काम वास्तव में request से अधिक जीना चाहिए।** background jobs, caches, और server loops मौजूद हैं, और उन्हें एक सोचा-समझा घर चाहिए।

## समाधान

एक दायरा object (एक nursery या task समूह) पेश करें और उसे समवर्ती काम शुरू करने का एकमात्र तरीक़ा बनाएँ।

1. एक दायरा खोलें। यह अपने सभी tasks द्वारा साझा एक रद्दीकरण token का स्वामी है, और यह स्वयं कॉलर के रद्दीकरण token का एक child है।
2. tasks को दायरे में spawn करें। हर एक दायरे का रद्दीकरण token प्राप्त करता है।
3. जब कोई task विफल होता है, तो दायरा त्रुटि दर्ज करता है और हर दूसरे task को रद्द करता है।
4. block के अंत में, दायरा हर task के पूरा होने की प्रतीक्षा करता है, सफलतापूर्वक, एक त्रुटि के साथ, या रद्दीकरण स्वीकार करके।
5. केवल तब दायरा अपना परिणाम लौटाता है या त्रुटि (या त्रुटियों का एक समूह) फिर से फेंकता है।

प्रतिभागी हैं:

- **दायरा**: tasks, रद्दीकरण token, और एकत्रित त्रुटियों का स्वामी। यह join बिंदु है।
- **Child tasks**: समवर्ती काम की इकाइयाँ जो रद्दीकरण token देखती हैं।
- **रद्दीकरण token**: JavaScript में, एक `AbortSignal`; यह parent दायरे से child दायरे तक श्रृंखलित होता है।
- **Body**: दायरे के अंदर का कोड जो tasks spawn करता है और आमतौर पर उनके परिणाम संयोजित करता है।

परिणाम tasks का एक पेड़ है जो कॉल पेड़ को प्रतिबिंबित करता है। एक node रद्द करना उसके उप-पेड़ को रद्द करता है, एक पत्ते पर एक त्रुटि निकटतम handler तक ऊपर जाती है, और जब एक फ़ंक्शन लौटता है, तो आप जानते हैं कि उसने कुछ भी चलता नहीं छोड़ा। वह अंतिम गुण वह है जो पैटर्न को संयोजित होने लायक बनाता है: एक फ़ंक्शन जो आंतरिक रूप से समवर्तिता उपयोग करता है, बाहर से, ठीक उस फ़ंक्शन जैसा दिखता है जो नहीं करता।

संरचित समवर्तिता दूसरे तंत्रों पर एक अनुशासन है। [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/) एक परिणाम के लिए handle है; [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/) गणना को समानांतर हिस्सों में बाँटने और उन्हें जोड़ने की एक रणनीति है। संरचित समवर्तिता जीवनकाल, विफलता, और रद्दीकरण के बारे में वे नियम जोड़ती है जो उनमें से किसी को भी हर जगह उपयोग करने के लिए सुरक्षित बनाते हैं।

## संरचना

```mermaid
flowchart TD
    Caller[caller with request signal] --> Scope[task group scope]
    Scope --> A[task: load product]
    Scope --> B[task: load stock]
    Scope --> C[task: load reviews]
    B -. fails .-> Scope
    Scope -. cancels .-> A
    Scope -. cancels .-> C
    Scope --> Join{all tasks settled?}
    Join -- yes --> Result[return value or rethrow error to caller]
```

कॉलर एक दायरा खोलता है जो उसका रद्दीकरण संकेत विरासत में लेता है। दायरा तीन tasks शुरू करता है। जब stock task विफल होता है, तो दायरा अन्य दो को रद्द करता है और फिर join बिंदु पर तब तक प्रतीक्षा करता है जब तक तीनों वास्तव में रुक न जाएँ। केवल तब नियंत्रण stock त्रुटि लेकर कॉलर को लौटता है। अगर कॉलर का अपना संकेत पहले चलता है, उदाहरण के लिए क्योंकि HTTP client disconnect हुआ, तो रद्दीकरण दायरे के ज़रिए हर task तक नीचे बहता है।

## उदाहरण

JavaScript में कोई अंतर्निहित task समूह नहीं है, लेकिन `AbortController` और promises एक बनाने के लिए पर्याप्त हैं। यह version वास्तविक विफलताएँ एकत्र करता है, स्वयं द्वारा कराई रद्दीकरण त्रुटियों को अनदेखा करता है, और एक वैकल्पिक parent संकेत से श्रृंखलित होता है।

```typescript
export class TaskGroup {
  private readonly controller = new AbortController();
  private readonly running = new Set<Promise<void>>();
  private readonly errors: unknown[] = [];
  private readonly detachParent: () => void;
  private closed = false;

  constructor(parent?: AbortSignal) {
    const onParentAbort = () => this.cancel(parent?.reason);
    if (parent?.aborted) onParentAbort();
    else parent?.addEventListener("abort", onParentAbort, { once: true });
    this.detachParent = () => parent?.removeEventListener("abort", onParentAbort);
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  spawn<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (this.closed) throw new Error("cannot spawn into a closed task group");
    const result = (async () => task(this.signal))();
    const settled = result.then(
      () => undefined,
      (error: unknown) => {
        if (this.isCancellation(error)) return;
        this.errors.push(error);
        this.cancel(error); // first real failure cancels the siblings
      },
    );
    this.running.add(settled);
    void settled.finally(() => this.running.delete(settled));
    return result;
  }

  cancel(reason: unknown = new Error("task group canceled")): void {
    if (!this.controller.signal.aborted) this.controller.abort(reason);
  }

  async drain(): Promise<unknown[]> {
    while (this.running.size > 0) await Promise.all(this.running); // tasks may spawn tasks
    this.closed = true;
    this.detachParent();
    return this.errors;
  }

  private isCancellation(error: unknown): boolean {
    const signal = this.controller.signal;
    return signal.aborted && (error === signal.reason || (error instanceof Error && error.name === "AbortError"));
  }
}

export async function withTaskGroup<T>(
  body: (group: TaskGroup) => Promise<T>,
  parent?: AbortSignal,
): Promise<T> {
  const group = new TaskGroup(parent);
  let outcome: { ok: true; value: T } | { ok: false; error: unknown };
  try {
    outcome = { ok: true, value: await body(group) };
  } catch (error) {
    outcome = { ok: false, error };
    group.cancel(error);
  }
  const childErrors = await group.drain(); // never return while children run
  if (childErrors.length === 1) throw childErrors[0];
  if (childErrors.length > 1) throw new AggregateError(childErrors, "several tasks failed");
  if (!outcome.ok) throw outcome.error;
  return outcome.value;
}
```

यहाँ इसके साथ फिर से लिखा गया product पृष्ठ handler है। समीक्षाएँ वैकल्पिक हैं, इसलिए वह task अपनी विफलता को एक ख़ाली सूची में बदलता है, लेकिन विफलता एक रद्दीकरण होने पर अभी भी फिर से फेंकता है।

```typescript
interface Product { sku: string; name: string; priceCents: number }
interface StockLevel { sku: string; available: number }
interface Review { author: string; rating: number; body: string }
interface ProductPage { product: Product; stock: StockLevel; reviews: Review[] }

async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(new URL(path, "https://internal.example.com"), { signal });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return (await response.json()) as T;
}

export function loadProductPage(sku: string, signal: AbortSignal): Promise<ProductPage> {
  return withTaskGroup(async (group) => {
    const product = group.spawn((s) => getJson<Product>(`/catalog/${sku}`, s));
    const stock = group.spawn((s) => getJson<StockLevel>(`/inventory/${sku}`, s));
    const reviews = group.spawn(async (s) => {
      try {
        return await getJson<Review[]>(`/reviews/${sku}?limit=20`, s);
      } catch (error) {
        if (s.aborted) throw error; // cancellation is not ours to swallow
        return []; // reviews are optional
      }
    });
    return { product: await product, stock: await stock, reviews: await reviews };
  }, signal);
}

// In the HTTP handler: one deadline for the whole tree of work.
const page = await loadProductPage("KB-101", AbortSignal.timeout(800));
```

अगर inventory कॉल विफल होता है, तो catalog और समीक्षा requests रद्द होते हैं, `loadProductPage` उनके रुकने की प्रतीक्षा करता है, और कॉलर inventory त्रुटि प्राप्त करता है। अगर 800 millisecond की समय-सीमा बीत जाती है, तो तीनों एक साथ रद्द होते हैं। दोनों मामलों में, जब फ़ंक्शन लौटता है, तो उसका शुरू किया कुछ भी अभी भी नहीं चल रहा।

## कब उपयोग करें

- request handlers जो कई सर्विसों में फैलते हैं और परिणाम संयोजित करते हैं।
- कोई भी कोड जो tasks शुरू करता है और जिसे उन tasks में विफलताओं को एक कॉलर तक पहुँचाना है।
- काम जो तब रुकना चाहिए जब उपयोगकर्ता दूर नेविगेट करे, client disconnect हो, या एक समय-सीमा बीत जाए।
- racing या hedging: कई प्रयास शुरू करें, पहला अच्छा उत्तर लें, और बाक़ी रद्द करें ([हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/) देखें)।
- libraries जो आंतरिक रूप से समवर्तिता उपयोग करती हैं लेकिन अपने कॉलरों को साधारण फ़ंक्शनों की तरह दिखना चाहती हैं।

## कब उपयोग न करें

- वास्तव में लंबे समय तक जीवित background काम, जैसे एक server का accept लूप या एक cache refresher। यह अभी भी एक दायरे में आता है, लेकिन वह दायरा application का जीवनकाल है, request का नहीं; इसे एक request दायरे में ज़बरदस्ती न डालें।
- fire-and-forget दुष्प्रभाव जिन्हें request से बचना होगा, जैसे checkout के बाद एक रसीद email भेजना। उन्हें एक task के बजाय एक टिकाऊ कतार को सौंपें।
- runtimes या libraries जो रद्दीकरण को अनदेखा करती हैं। एक दायरा जो एक अरद्द करने योग्य task की प्रतीक्षा करता है बस प्रतीक्षा करता है; पहले रद्दीकरण समर्थन ठीक करें या कॉल को अलग करें।
- एकल क्रमिक ऑपरेशन। एक task वाला एक दायरा औपचारिकता जोड़ता है और कुछ नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई अनाथ tasks नहीं: एक फ़ंक्शन की समवर्तिता उसके लौटने पर समाप्त होती है | दायरा सबसे धीमे child के रद्दीकरण स्वीकार करने की प्रतीक्षा करता है |
| त्रुटियाँ हमेशा एक कॉलर तक पहुँचती हैं, कभी एक unhandled rejection नहीं | नीचे तक सहयोगी रद्दीकरण आवश्यक है |
| रद्दीकरण और समय-सीमाएँ पेड़ में नीचे स्वचालित रूप से प्रसारित होती हैं | background काम को एक स्पष्ट, लंबे समय तक जीवित दायरा चाहिए |
| सफ़ाई विश्वसनीय है क्योंकि संसाधन उनका उपयोग करने वाले हर task से अधिक जीते हैं | कई समवर्ती विफलताओं को एकत्रीकरण चाहिए, जैसे `AggregateError` |
| समवर्ती कोड क्रमिक कोड की तरह संयोजित होता है | स्वतंत्र रूप से spawn करने की आदी टीमों के लिए अपरिचित; कुछ APIs इसका विरोध करते हैं |

केंद्रीय तनाव नियंत्रण और सुविधा के बीच है। असंरचित spawning लिखना आसान और ग़लत करना आसान है, क्योंकि हर task का जीवनकाल एक निजी समझौता है जिसे कोई लागू नहीं करता। संरचित समवर्तिता समझौते को लागू करती है, जो कभी-कभी आपको एक धीमे रद्दीकरण की प्रतीक्षा कराती है या वास्तविक background काम के लिए एक application-स्तरीय दायरा बनवाती है। वह लागत एक ऐसे request को debug करने की तुलना में छोटी है जो “पूरा” हो गया जबकि उसके tasks एक बंद डेटाबेस connection में लिखते रहे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **संकेत हर जगह पास करें।** एक task के अंदर हर I/O कॉल को task का `AbortSignal` लेना चाहिए। एक कॉल जो इसे अनदेखा करता है पूरे दायरे को प्रतीक्षा कराता है।
- **रद्दीकरण को विफलता से अलग करें।** एक task में त्रुटियाँ निगलना केवल तब ठीक है जब त्रुटि रद्दीकरण न हो, जैसा समीक्षा task दिखाता है। अन्यथा आप “रुको” को “जारी रखो” में बदल देते हैं।
- **समय-सीमाएँ शीर्ष पर रखें।** बाहरी संकेत पर एक समय-सीमा हर task तक पहुँचती है, जो [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/) का in-process आधा है। व्यक्तिगत tasks एक सख़्त [टाइमआउट](../टाइमआउट/) जोड़ सकते हैं।
- **त्रुटि नीति तय करें।** “पहली त्रुटि पर विफल हों, बाक़ी रद्द करें” सामान्य डिफ़ॉल्ट है। कुछ दायरे इसके बजाय सभी परिणाम एकत्र करते हैं, या पहली सफलता पर सफल होते हैं; Java का structured task scope इन्हें joiner नीतियों के रूप में देता है।
- **दायरों के साथ सफ़ाई करें।** एक task समूह को [रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन](../रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन/) शैली की सफ़ाई के साथ संयोजित करें, जैसे `try`/`finally` या `await using`, ताकि संसाधन केवल उनके tasks पूरे होने के बाद बंद हों।
- **ढीले promises के लिए lint करें।** `@typescript-eslint/no-floating-promises` जैसे नियम किसी भी दायरे के बाहर शुरू किए tasks को पकड़ते हैं।

## ज्ञात उपयोग

- ट्रायो, Python async library, ने nurseries पेश कीं, और Python 3.11 ने उसी तर्ज़ पर `asyncio.TaskGroup` जोड़ा।
- कोटलिन coroutines के लिए हर coroutine को एक `CoroutineScope` में launch करना आवश्यक है, और एक parent अपने children की प्रतीक्षा करता है।
- स्विफ़्ट समवर्तिता child tasks के स्वचालित रद्दीकरण के साथ `withTaskGroup` और `async let` देती है।
- जावा ने `StructuredTaskScope` को एक preview API के रूप में जोड़ा, पहले JDK 21 (JEP 453) में और बाद के releases में संशोधित।
- टोकियो, Rust में, `JoinSet` देता है, जो drop होने पर अपने tasks को रद्द करता है।
- मार्टिन सुस्त्रिक की libdill, एक C library, एक प्रारंभिक कार्यान्वयन थी जिसने 2016 में इस शब्द का उपयोग किया।

## संबंधित पैटर्न

- [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/): एक समानांतर विघटन रणनीति; संरचित समवर्तिता fork और join के चारों ओर जीवनकाल और विफलता नियम देती है।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): हर child के परिणाम के लिए handle; अपने आप में यह कुछ नहीं कहता कि उसकी प्रतीक्षा कौन करता है।
- [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/): सर्विस सीमाओं के पार समय-सीमाएँ ले जाता है, जैसे रद्दीकरण संकेत उन्हें task पेड़ के पार ले जाते हैं।
- [टाइमआउट](../टाइमआउट/): एक task पर एक स्थानीय सीमा, अक्सर दायरे की समग्र समय-सीमा के साथ संयोजित।
- [रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन](../रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन/): वही दायरा-बद्ध जीवनकाल विचार, tasks के बजाय संसाधनों पर लागू।
- [लेट इट क्रैश](../लेट-इट-क्रैश/): Erlang के supervision पेड़ भी एक पदानुक्रम में task जीवनकालों को जोड़ते हैं, लेकिन parent को विफल करने के बजाय विफल children को फिर से शुरू करते हैं।
- [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/): एक संरचित race जहाँ हारने वाले रद्द होते हैं।
- [थ्रेड पूल](../थ्रेड-पूल/): tasks के लिए एक executor; संरचित समवर्तिता task जीवनकालों को नियंत्रित करती है चाहे कोई भी pool उन्हें चलाए।

## संदर्भ और आगे पढ़ने के लिए

- Nathaniel J. Smith, “Notes on structured concurrency, or: Go statement considered harmful”, 2018। <https://vorpus.org/blog/notes-on-structured-concurrency-or-go-statement-considered-harmful/>
- Martin Sústrik, “Structured Concurrency”, 250bpm, 2016। <https://250bpm.com/p/structured-concurrency>
- Wikipedia, “Structured concurrency”। <https://en.wikipedia.org/wiki/Structured_concurrency>
- OpenJDK, “JEP 453: Structured Concurrency (Preview)”। <https://openjdk.org/jeps/453>
- Python दस्तावेज़ीकरण, “Coroutines and Tasks”, खंड “Task Groups”। <https://docs.python.org/3/library/asyncio-task.html>
- Trio दस्तावेज़ीकरण, “Trio's core functionality”। <https://trio.readthedocs.io/en/stable/reference-core.html>
- Kotlin दस्तावेज़ीकरण, “Coroutines basics”। <https://kotlinlang.org/docs/coroutines-basics.html>
- Apple Developer Documentation, “TaskGroup”। <https://developer.apple.com/documentation/swift/taskgroup>
- Edsger W. Dijkstra, “Go To Statement Considered Harmful”, *Communications of the ACM*, 11(3), 1968। वह तर्क जिसे संरचित समवर्तिता tasks तक विस्तारित करती है।
