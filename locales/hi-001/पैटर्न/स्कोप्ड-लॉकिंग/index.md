---
title: स्कोप्ड लॉकिंग
slug: स्कोप्ड-लॉकिंग
category: concurrency
kind: pattern
summary: नियंत्रण के एक दायरे में प्रवेश करने पर एक lock प्राप्त करें और नियंत्रण के निकलने पर, चाहे वह कैसे भी निकले, उसे स्वचालित रूप से छोड़ें, lock को एक guard object के जीवनकाल से बाँधकर।
aliases:
  - स्कोप्ड लॉकिंग
  - दायरा-आधारित लॉकिंग
  - गार्ड
  - सिंक्रोनाइज़्ड ब्लॉक
  - Scoped Locking
  - Guard
  - Synchronized Block
tags:
  - posa2
  - locking
  - synchronization
  - idiom
related:
  - रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन
  - स्ट्रैटेजाइज़्ड-लॉकिंग
  - थ्रेड-सेफ़-इंटरफ़ेस
  - मॉनिटर-ऑब्जेक्ट
  - रीड-राइट-लॉक
  - इम्प्लिसिट-लॉक
  - डिस्ट्रिब्यूटेड-लॉक
---
# स्कोप्ड लॉकिंग

## सारांश

दायरा-आधारित लॉकिंग एक lock छोड़ने को कुछ ऐसा बनाती है जो भाषा आपके लिए करती है। आप एक खंड के शीर्ष पर एक guard object बनाकर lock प्राप्त करते हैं, और guard खंड समाप्त होने पर उसे छोड़ता है, चाहे अंत तक पहुँचकर, एक जल्दी `return`, एक `break`, या एक फेंकी गई exception से। यह locks पर लागू [रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन](../रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन/) है, और यह सबसे सामान्य locking bug को सीधे हटाती है: किसी पथ पर unlock करना भूलना।

## अन्य नाम

गार्ड (Guard), सिंक्रोनाइज़्ड ब्लॉक (Synchronized Block)। C++ programmers इसे `std::lock_guard` या `std::scoped_lock` के रूप में जानते हैं; Java और C# इसे भाषा में `synchronized` और `lock` खंडों के रूप में बनाते हैं।

## उद्देश्य

सुनिश्चित करें कि जब नियंत्रण एक critical section में प्रवेश करता है तो एक lock प्राप्त होता है और जब नियंत्रण उसे छोड़ता है तो स्वचालित रूप से छोड़ा जाता है, section से बाहर हर पथ पर।

## समस्या

Node.js में एक warehouse सर्विस एक online दुकान के लिए stock आरक्षण संभालती है। एक आरक्षण एक key-value store से वर्तमान मात्रा पढ़ता है, उसे जाँचता है, नई मात्रा लिखता है, और एक stock गतिविधि दर्ज करता है। उनमें से हर चरण एक `await` है। Node.js JavaScript को एक thread पर चलाता है, लेकिन हर `await` एक बिंदु है जहाँ दूसरे request का कोड चल सकता है। एक ही lamp की अंतिम दो इकाइयाँ ख़रीदने वाले दो ख़रीदार दोनों “2 उपलब्ध” पढ़ सकते हैं, दोनों अपनी मात्रा घटा सकते हैं, और दोनों सफल हो सकते हैं। यह multithreaded कोड में किसी भी जितनी वास्तविक एक [race condition](https://en.wikipedia.org/wiki/Race_condition) है, और दुकान ने अब एक ऐसे lamp का वादा किया है जो उसके पास नहीं है।

टीम एक mutex जोड़ती है। पहला version इस तरह दिखता है:

```typescript
await mutex.acquire();
const onHand = await store.getOnHand(sku);
if (onHand < quantity) throw new OutOfStockError(sku, quantity, onHand); // lock never released
await store.setOnHand(sku, onHand - quantity);
mutex.release();
```

stock-समाप्त पथ mutex पकड़े हुए विफल होता है, और उस SKU के लिए हर बाद का आरक्षण हमेशा प्रतीक्षा करता है। सुधार (`throw` से पहले `mutex.release()`) तब तक काम करता है जब तक कोई एक नए किनारे के मामले के लिए एक `return` न जोड़े, या store के timeout होने से `setOnHand` अस्वीकार न हो। हर निकास पथ lock लीक करने का एक मौक़ा है, और निकास पथों की संख्या केवल बढ़ती है। कोड समीक्षा उनमें से कुछ पकड़ती है। production बाक़ी खोजता है, आमतौर पर अटके requests के एक धीमे, मौन ढेर के रूप में।

## संदर्भ और प्रभावी कारक

- **critical sections के कई निकास हैं।** जल्दी returns, फेंकी गई exceptions, अस्वीकृत promises, और loop `break` सभी section छोड़ते हैं।
- **एक लीक हुआ lock एक मौन outage है।** कुछ crash नहीं होता; requests बस तब तक प्रतीक्षा करते हैं जब तक कुछ timeout न हो, और कारण लक्षण से दूर है।
- **दो बार छोड़ना भी एक bug है।** कुछ locks के साथ यह स्थिति दूषित करता है या एक ऐसा lock छोड़ता है जिसे अब कोई और पकड़े है।
- **हाथ से जोड़ी बनाना scale नहीं करता।** हर acquire को हाथ से एक release से मिलाना पहली बार लिखने के दौरान नहीं, रखरखाव के दौरान ग़लत होना आसान है।
- **lock दायरा दृश्यमान होना चाहिए।** पाठकों को एक नज़र में देखना चाहिए कि कौन से कथन lock के तहत चलते हैं।
- **भाषा को सहयोग करना होगा।** मुहावरा एक ऐसे निर्माण पर निर्भर करता है जो दायरे के निकास पर नियतात्मक रूप से सफ़ाई चलाता है।

## समाधान

एक guard परिभाषित करें जिसका निर्माण lock प्राप्त करता है और जिसका निपटान उसे छोड़ता है। critical section की शुरुआत में guard को एक ऐसे निर्माण का उपयोग करके घोषित करें जिसकी भाषा दायरे के निकास पर सफ़ाई की गारंटी देती है: C++ में एक stack object का destructor, Rust में `Drop`, Python में एक `with` कथन, C# में और आधुनिक JavaScript और TypeScript में एक `using` घोषणा। खंड का दायरा lock का दायरा बन जाता है।

प्रतिभागी हैं:

- **Lock**: अंतर्निहित समकालन तंत्र, जैसे एक mutex, एक [रीड-राइट लॉक](../रीड-राइट-लॉक/), या एक semaphore।
- **Guard**: एक छोटा object जो बनाए जाने पर lock प्राप्त करता है और अपने सफ़ाई hook में उसे छोड़ता है। यह याद रखता है कि क्या यह अभी भी lock पकड़े है, इसलिए एक दोहरा release हानिरहित है।
- **Critical section**: वह खंड जिसमें guard रहता है।

TypeScript 5.2 और बाद में, guard `Disposable` (एक `[Symbol.dispose]()` method) लागू करता है, और critical section उसे `using` से घोषित करता है। compiler उसे एक `try`/`finally` के समकक्ष में बदलता है जो हर निकास पर guard का निपटान करता है। अगर lock छोड़ने के लिए स्वयं asynchronous काम चाहिए, उदाहरण के लिए एक डेटाबेस advisory lock, तो guard इसके बजाय `AsyncDisposable` लागू करता है और आप `await using` लिखते हैं।

## संरचना

```mermaid
sequenceDiagram
    participant Caller
    participant Section as Critical section (block)
    participant Guard
    participant Lock
    Caller->>Section: enter block
    Section->>Lock: lock()
    Lock-->>Section: Guard (lock held)
    Section->>Section: work, may return or throw
    Section->>Guard: [Symbol.dispose]() at scope exit
    Guard->>Lock: release, or hand over to next waiter
    Section-->>Caller: result or exception
```

खंड lock से एक guard माँगता है और उसे एक `using` घोषणा में रखता है। अंदर जो भी हो, खंड छोड़ना guard के dispose method को कॉल करता है, जो lock छोड़ता है या उसे सीधे अगले प्रतीक्षक को सौंपता है। कॉलर मूल परिणाम या exception देखता है, अपरिवर्तित।

## उदाहरण

पहले, एक asynchronous mutex जिसका `lock` method एक guard लौटाता है। प्रतीक्षक क्रम में पंक्ति लगाते हैं, और release पर स्वामित्व सीधे अगले प्रतीक्षक को जाता है, इसलिए कोई नवागंतुक बीच में नहीं घुस सकता।

```typescript
export class AsyncMutex {
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async lock(): Promise<Disposable> {
    if (this.locked) {
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    } else {
      this.locked = true;
    }
    let held = true;
    return {
      [Symbol.dispose]: () => {
        if (!held) return; // a second release is a no-op
        held = false;
        const next = this.waiters.shift();
        if (next) next(); // ownership passes directly to the next waiter
        else this.locked = false;
      },
    };
  }

  get isLocked(): boolean {
    return this.locked;
  }
}

// One mutex per key, so reservations for different SKUs do not wait on each other.
export class KeyedMutex {
  private readonly mutexes = new Map<string, AsyncMutex>();

  for(key: string): AsyncMutex {
    let mutex = this.mutexes.get(key);
    if (!mutex) {
      mutex = new AsyncMutex();
      this.mutexes.set(key, mutex);
    }
    return mutex;
  }
}
```

अब आरक्षण सर्विस। critical section `reserve` का body है, और `using` घोषणा lock को उससे बाँधती है:

```typescript
export class OutOfStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly onHand: number) {
    super(`${sku}: requested ${requested}, only ${onHand} on hand`);
    this.name = "OutOfStockError";
  }
}

export interface StockMovement {
  sku: string;
  delta: number;
  orderId: string;
  at: Date;
}

export interface StockStore {
  getOnHand(sku: string): Promise<number>;
  setOnHand(sku: string, onHand: number): Promise<void>;
  appendMovement(movement: StockMovement): Promise<void>;
}

export class InventoryService {
  private readonly locks = new KeyedMutex();

  constructor(private readonly store: StockStore) {}

  async reserve(sku: string, quantity: number, orderId: string): Promise<number> {
    if (quantity <= 0) throw new RangeError("quantity must be positive"); // no lock needed yet

    using guard = await this.locks.for(sku).lock();

    const onHand = await this.store.getOnHand(sku);
    if (onHand < quantity) throw new OutOfStockError(sku, quantity, onHand); // guard released
    const remaining = onHand - quantity;
    await this.store.setOnHand(sku, remaining); // if this rejects, guard released
    await this.store.appendMovement({ sku, delta: -quantity, orderId, at: new Date() });
    return remaining; // guard released after the return value is computed
  }
}
```

यह जाँचने के लिए कि यह टिकता है, एक in-memory store के विरुद्ध समवर्ती आरक्षणों का एक उछाल चलाएँ जो हर कॉल पर नेटवर्क latency का अनुकरण करता है:

```typescript
class SlowMemoryStore implements StockStore {
  readonly movements: StockMovement[] = [];
  constructor(private readonly levels: Map<string, number>) {}

  private latency(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, Math.random() * 20));
  }
  async getOnHand(sku: string): Promise<number> {
    await this.latency();
    return this.levels.get(sku) ?? 0;
  }
  async setOnHand(sku: string, onHand: number): Promise<void> {
    await this.latency();
    this.levels.set(sku, onHand);
  }
  async appendMovement(movement: StockMovement): Promise<void> {
    await this.latency();
    this.movements.push(movement);
  }
}

const store = new SlowMemoryStore(new Map([["LAMP-ARC-01", 5]]));
const inventory = new InventoryService(store);

const attempts = Array.from({ length: 8 }, (_, i) => inventory.reserve("LAMP-ARC-01", 1, `ord-${2000 + i}`));
const results = await Promise.allSettled(attempts);

const sold = results.filter((r) => r.status === "fulfilled").length;
console.log({ sold, rejected: results.length - sold, onHand: await store.getOnHand("LAMP-ARC-01") });
// { sold: 5, rejected: 3, onHand: 0 }
```

`using` पंक्ति हटाएँ और इसे फिर से चलाएँ: कई आरक्षण एक ही मात्रा पढ़ते हैं, `sold` 8 तक चढ़ता है, और store फिर भी कुछ stock बचा होने का दावा करता है। guard के साथ, ठीक पाँच सफल होते हैं और तीन अस्वीकृतियाँ बाहर जाते समय lock छोड़ती हैं, इसलिए कोई हमेशा प्रतीक्षा नहीं करता। variable नाम `guard` का फिर कभी उल्लेख नहीं होता, और यही बात है: घोषणा का एकमात्र काम खंड के शेष के लिए lock का स्वामी होना है।

तुलना के लिए, `using` मोटे तौर पर इसमें compile होता है, जो इसके बिना आपको हर बार, सही ढंग से, लिखना होगा:

```typescript
async function reserveManually(mutex: AsyncMutex, work: () => Promise<number>): Promise<number> {
  const guard = await mutex.lock();
  try {
    return await work();
  } finally {
    guard[Symbol.dispose]();
  }
}
```

## कब उपयोग करें

- कोई भी critical section जिसके एक से अधिक निकास हों, उन सहित जो विफल हो सकते हैं या अस्वीकार हो सकते हैं।
- asynchronous कोड जहाँ एक read-check-write अनुक्रम एक `await` के पार फैला है और दूसरे tasks उसी स्थिति को छूते हैं।
- नियतात्मक सफ़ाई वाली भाषाओं (C++, Rust, C#, Python, `synchronized` या try-with-resources के साथ Java) में multithreaded कोड।
- कोड जिसे उसके लेखक के अलावा दूसरे लोग बनाए रखेंगे, यानी लगभग सारा कोड।
- जोड़ीदार acquire और release ऑपरेशनों वाला कोई भी संसाधन, केवल locks नहीं: फ़ाइल handles, डेटाबेस ट्रांज़ैक्शन, semaphores, connection leases।

## कब उपयोग न करें

- जब lock को उसे प्राप्त करने वाले खंड से अधिक जीना हो, उदाहरण के लिए callbacks के बीच सौंपा गया या कई requests के पार रखा गया lock। दायरा-आधारित release उसे बहुत जल्दी गिरा देगा; उस जीवनकाल को स्पष्ट रूप से और सावधानी से प्रबंधित करें, या फिर से डिज़ाइन करें।
- जब आपको hand-over-hand locking (A lock करें, B lock करें, A छोड़ें, C lock करें) चाहिए, जहाँ locks लिए जाने के क्रम से अलग क्रम में छोड़े जाते हैं। नेस्टेड दायरे इसे व्यक्त नहीं कर सकते।
- जब स्थिति प्रक्रियाओं या मशीनों के पार सुरक्षित हो। एक प्रक्रिया-स्थानीय mutex दो सर्विस instances के लिए कुछ नहीं करता; एक डेटाबेस ट्रांज़ैक्शन, आशावादी समवर्तिता, या एक [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/) उपयोग करें।
- दायरे के निकास पर नियतात्मक सफ़ाई के बिना भाषाओं या runtimes में, जहाँ finalizers एक अज्ञात समय पर चलते हैं। इसके बजाय `try`/`finally` या एक उच्च-क्रम “with lock” फ़ंक्शन उपयोग करें।
- जब एक lock पूरी तरह ग़लत उपकरण हो: single-writer डिज़ाइन, अपरिवर्तनीय डेटा, या संदेश भेजना lock की ज़रूरत हटा सकते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| lock हर निकास पथ पर छोड़ा जाता है, exceptions और जल्दी returns सहित | lock दायरा खंड दायरे के बराबर है, जो सुरक्षा की ज़रूरत वाली स्थिति से चौड़ा हो सकता है |
| lock दायरा कोड के indentation में दृश्यमान है | release छिपाता है, इसलिए पाठक ध्यान नहीं दे सकते कि एक lock कितनी देर रखा जाता है |
| दोहराव वाला `try`/`finally` boilerplate हटाता है | deadlock, lock क्रम, या धीमे I/O के पार lock रखने में मदद नहीं करता |
| जब guard स्थिति ट्रैक करता है तो दोहरा release हानिरहित हो जाता है | भाषा समर्थन (`using`, destructors, `with`) और, JavaScript में, `Symbol.dispose` वाला एक runtime या एक polyfill आवश्यक है |
| किसी भी जोड़ीदार acquire और release संसाधन के लिए काम करता है | खंड समाप्त होने से पहले जल्दी छोड़ने के लिए एक स्पष्ट method या एक अतिरिक्त नेस्टेड खंड चाहिए |

केंद्रीय तनाव सुरक्षा और सटीकता के बीच है। lock को एक खंड से बाँधना release को स्वचालित और सही बनाता है, लेकिन यह खंड को locking की इकाई भी बनाता है, और खंड बढ़ते रहते हैं। एक 60-पंक्ति फ़ंक्शन के शीर्ष पर घोषित एक guard सभी 60 पंक्तियों के लिए lock रखता है, logging कॉल और metrics अपडेट सहित जिन्हें कभी इसकी ज़रूरत नहीं थी। critical sections को छोटा रखें: guard लेने से पहले जो गणना कर सकते हैं करें, और जब किसी फ़ंक्शन के केवल हिस्से को lock चाहिए तो एक नेस्टेड खंड या एक सहायक फ़ंक्शन प्रस्तुत करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **release को idempotent बनाएँ।** guard को दर्ज करना चाहिए कि क्या वह अभी भी lock पकड़े है, जैसा ऊपर `held` करता है। तब स्पष्ट जल्दी release के बाद दायरा निकास कोई नुक़सान नहीं करता।
- **guard को भागने न दें।** एक guard लौटाना, उसे एक field में संग्रहीत करना, या उसे एक callback में पकड़ना दायरे की गारंटी तोड़ता है।
- **lock के अंदर `await` का ध्यान रखें।** एक guard के तहत हर `await` उस समय को बढ़ाता है जो दूसरे tasks प्रतीक्षा करते हैं। जब सहीपन अनुमति दे, तो lock प्राप्त करने से पहले आवश्यक read-only डेटा लाएँ।
- **स्व-deadlock का ध्यान रखें।** एक method द्वारा लिया गया एक non-reentrant lock जो फिर उसी lock को लेने वाले एक दूसरे method को कॉल करता है हमेशा प्रतीक्षा करता है। [थ्रेड-सेफ़ इंटरफ़ेस](../थ्रेड-सेफ़-इंटरफ़ेस/) मानक इलाज है।
- **toolchain सेट करें।** TypeScript को version 5.2 या बाद का और `esnext.disposable` library (या उसे शामिल करने वाली एक नई ECMAScript library) चाहिए। जब runtime में native `using` नहीं, तो TypeScript उसे `try`/`finally` में compile करता है, लेकिन `Symbol.dispose` को runtime पर फिर भी मौजूद होना चाहिए। `noUnusedLocals` सक्षम होने पर, compiler एक ऐसे guard की रिपोर्ट करता है जो कभी पढ़ा नहीं जाता; यह संकेत देने के लिए कि घोषणा केवल अपने दायरे के लिए मौजूद है, उसके नाम के आगे एक underscore (`_guard`) लगाएँ।
- **keyed locks साफ़ करें।** एक `KeyedMutex` जो कभी keys नहीं भूलता देखे गए SKUs की संख्या के साथ बढ़ता है। अगर key स्थान बड़ा है, तो एक key का mutex तब हटाएँ जब वह unlocked हो और उसके कोई प्रतीक्षक न हों।
- **दुखी पथों को टेस्ट करें।** ऐसे tests लिखें जो critical section के अंदर विफल हों, जल्दी लौटें, और अस्वीकार हों, फिर assert करें कि अगला कॉलर तुरंत lock प्राप्त करता है।

## ज्ञात उपयोग

- सी++ `std::lock_guard`, `std::scoped_lock`, और `std::unique_lock` अपने constructors में एक mutex प्राप्त करते हैं और अपने destructors में उसे छोड़ते हैं।
- रस्ट का `Mutex::lock` एक `MutexGuard` लौटाता है; सुरक्षित डेटा केवल guard के ज़रिए पहुँच योग्य है, और उसे गिराना mutex को unlock करता है।
- जावा के `synchronized` खंड और सी-शार्प का `lock` कथन exceptions सहित हर निकास पर monitor छोड़ते हैं।
- पाइथन का `threading.Lock` `with` कथन का समर्थन करता है, जो खंड से निकलने पर lock छोड़ता है।
- एसीई framework का `ACE_Guard` template मुहावरे का मूल POSA2 उदाहरण है।
- टाइपस्क्रिप्ट 5.2 ने `Symbol.dispose` और `Symbol.asyncDispose` लागू करने वाले objects के लिए `using` और `await using` घोषणाएँ प्रस्तुत कीं।

## संबंधित पैटर्न

- [रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन](../रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन/): सामान्य मुहावरा; दायरा-आधारित लॉकिंग locks पर इसका अनुप्रयोग है।
- [स्ट्रैटेजाइज़्ड लॉकिंग](../स्ट्रैटेजाइज़्ड-लॉकिंग/): एक guard द्वारा प्राप्त lock के प्रकार को pluggable बनाता है, ताकि एक component एक वास्तविक lock या बिना lock के चल सके।
- [थ्रेड-सेफ़ इंटरफ़ेस](../थ्रेड-सेफ़-इंटरफ़ेस/): तय करता है कि guards *कहाँ* जाएँ (केवल public methods) ताकि स्व-deadlock और अनावश्यक locking से बचा जा सके।
- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): एक object जिसके synchronized methods हर एक एक दायरा-आधारित lock उपयोग करते हैं, साथ में प्रतीक्षा के लिए condition variables।
- [रीड-राइट लॉक](../रीड-राइट-लॉक/): अलग read और write guards वाला एक lock, हर एक इस मुहावरे के साथ उपयोग योग्य।
- [इम्प्लिसिट लॉक](../इम्प्लिसिट-लॉक/): lock प्राप्ति को एक framework परत में ले जाता है ताकि application कोड उसे भूल न सके, एक मोटे स्तर पर वही लक्ष्य।
- [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/): जब स्थिति प्रक्रियाओं के पार साझा हो तो आपको जो चाहिए, जहाँ एक प्रक्रिया-स्थानीय guard नहीं पहुँचता।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। मानक catalog प्रविष्टि। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, “Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components”, *C++ Report*, 1999। <https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Bjarne Stroustrup, *The C++ Programming Language*, चौथा संस्करण, Addison-Wesley, 2013। constructors और destructors के ज़रिए संसाधन प्रबंधन समझाती है।
- TypeScript टीम, “TypeScript 5.2 release notes”, `using` घोषणाओं और स्पष्ट संसाधन प्रबंधन पर खंड। <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- MDN Web Docs, “using”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using>
- cppreference.com, “std::lock_guard”। <https://en.cppreference.com/w/cpp/thread/lock_guard>
- Rust मानक library दस्तावेज़ीकरण, “MutexGuard”। <https://doc.rust-lang.org/std/sync/struct.MutexGuard.html>
- Microsoft, “The lock statement”, C# भाषा संदर्भ। <https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/lock>
- Wikipedia, “Lock (computer science)”। <https://en.wikipedia.org/wiki/Lock_(computer_science)>
