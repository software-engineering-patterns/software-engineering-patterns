---
title: स्ट्रैटेजाइज़्ड लॉकिंग
slug: स्ट्रैटेजाइज़्ड-लॉकिंग
category: concurrency
kind: pattern
summary: एक component के समकालन तंत्र को एक pluggable parameter बनाएँ, ताकि एक ही कोड इस पर निर्भर करते हुए कि उसका उपयोग कैसे होता है बिना lock, एक mutex, या एक read-write lock के साथ चल सके।
aliases:
  - स्ट्रैटेजाइज़्ड लॉकिंग
  - रणनीतिक लॉकिंग
  - Strategized Locking
tags:
  - posa2
  - locking
  - synchronization
  - policy
related:
  - स्ट्रैटेजी
  - स्कोप्ड-लॉकिंग
  - थ्रेड-सेफ़-इंटरफ़ेस
  - रीड-राइट-लॉक
  - नल-ऑब्जेक्ट
  - मॉनिटर-ऑब्जेक्ट
  - डिपेंडेंसी-इंजेक्शन
---
# स्ट्रैटेजाइज़्ड लॉकिंग

## सारांश

रणनीतिक लॉकिंग lock को एक component के source कोड से बाहर निकालकर उसे एक parameter के रूप में देती है। component उसे दी गई जो भी lock रणनीति है उस पर “पढ़ने के लिए प्राप्त करें” और “लिखने के लिए प्राप्त करें” कॉल करता है, और कॉलर तय करता है कि उसका मतलब एक no-op, एक mutex, एक read-write lock, या कुछ और विदेशी है। तब एक कार्यान्वयन single-threaded tools, अत्यधिक समवर्ती सर्वरों, और tests की सेवा करता है, बिना ऐसी प्रतियों के जो अलग भटकती हैं।

## उद्देश्य

एक component के समकालन तंत्र को parameterize करें ताकि उसे उस समवर्तिता के लिए कॉन्फ़िगर किया जा सके जिसका वह वास्तव में सामना करेगा, जबकि उसके कार्यात्मक लॉजिक का एक अकेला कार्यान्वयन रखते हुए।

## समस्या

एक भुगतान प्लेटफ़ॉर्म विदेशी मुद्रा दरों को एक key-value store में रखता है, प्रति मुद्रा एक key। एक छोटा `ExchangeRateTable` component उस store को लपेटता है: `convert` दो दरें पढ़ता है और एक राशि गणना करता है, `replaceAll` 160 मुद्राओं का एक ताज़ा snapshot लिखता है, एक समय में एक key। क्योंकि हर store कॉल asynchronous है, एक `replaceAll` के बीच में शुरू होने वाला एक `convert` एक नई यूरो दर और एक पुरानी येन दर पढ़ सकता है और एक ऐसा रूपांतरण उत्पन्न कर सकता है जिसे किसी ने कभी उद्धृत नहीं किया। checkout सर्विस में, जो एक मिनट में हज़ारों राशियाँ बदलती है जबकि एक refresh job हर कुछ मिनट में चलता है, वह असंगति एक वास्तविक bug है।

टीम का पहला सुधार `ExchangeRateTable` के अंदर एक mutex है। वह checkout को सही बनाता है, लेकिन रूपांतरण अब एक-दूसरे की प्रतीक्षा करते हैं भले ही reads कभी reads से टकराते नहीं, और checkout की p99 latency बढ़ जाती है। इस बीच वित्त टीम का रात का reconciliation job, जो उसी component को एक अकेले क्रमिक लूप से उपयोग करता है, एक ऐसे lock के लिए भुगतान करता है जिसकी उसे कभी ज़रूरत नहीं। कोई batch job के लिए एक प्रति, `ExchangeRateTableUnsafe`, प्रस्तावित करता है, और कोई और checkout के लिए एक read-write lock के साथ `ExchangeRateTableRW` प्रस्तावित करता है। अब रूपांतरण अंकगणित के तीन versions हैं, और अगला rounding सुधार उनमें से एक में उतरेगा।

कार्यात्मक लॉजिक हर मामले में एक जैसा है। केवल समकालन भिन्न है, और यह *तैनाती संदर्भ* से भिन्न है, व्यावसायिक नियम से नहीं।

## संदर्भ और प्रभावी कारक

- **एक component, कई समवर्तिता संदर्भ।** एक ही कोड एक single-threaded batch, एक व्यस्त समवर्ती सर्वर, और unit tests में चलता है।
- **locking की एक लागत है।** अनावश्यक locks latency और विवाद जोड़ते हैं; ग़लत प्रकार का lock (जहाँ साझा काम करता वहाँ अनन्य) समवर्तिता बर्बाद करता है।
- **दोहराया लॉजिक भटकता है।** केवल locking में भिन्न प्रतियाँ जैसे ही एक को ऐसा bug सुधार मिलता है जो दूसरों से छूट जाए, अलग हो जाती हैं।
- **समकालन एक सहीपन चिंता है।** “कोई lock नहीं” चुनना किसी ऐसे व्यक्ति का सोचा-समझा निर्णय होना चाहिए जो जानता है कि component साझा नहीं है।
- **lock प्राप्ति सुरक्षित रहनी चाहिए।** रणनीति जो भी हो, release को फिर भी हर निकास पथ पर होना चाहिए।
- **अप्रत्यक्षता मुफ़्त नहीं है।** एक pluggable lock एक interface और एक constructor parameter जोड़ता है, और कुछ भाषाओं में एक छोटी runtime लागत।

## समाधान

एक lock रणनीति interface परिभाषित करें जो component को आवश्यक ऑपरेशनों का वर्णन करे (आमतौर पर reads के लिए साझा प्राप्ति और writes के लिए अनन्य प्राप्ति) और एक guard लौटाए जो lock छोड़ता है। component को उसके constructor के ज़रिए एक lock रणनीति दें और उसे, [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/) के साथ, हर critical section के चारों ओर उपयोग करें। ठोस रणनीतियों का एक समूह दें:

- **Null lock**: प्राप्त करना और छोड़ना कुछ नहीं करते। यह समकालन के लिए एक [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) है, जब component एक task या thread तक सीमित हो तब उपयोग होता है।
- **Mutex lock**: हर प्राप्ति अनन्य है।
- **Read-write lock**: reads साझा करते हैं, writes सबको बाहर रखते हैं; [रीड-राइट लॉक](../रीड-राइट-लॉक/) देखें।
- **विशेष locks**: recursive locks, फ़ाइल locks, worker threads के बीच साझा memory पर locks, या tests के लिए instrumented locks।

प्रतिभागी हैं:

- **Component**: critical sections वाला कोड, lock रणनीति interface के विरुद्ध एक बार लिखा गया।
- **Lock रणनीति**: guards प्राप्त करने के लिए interface।
- **ठोस lock रणनीतियाँ**: null, mutex, read-write, और अन्य।
- **Guard**: वह object जो दायरे के निकास पर lock छोड़ता है, ताकि release रणनीति पर निर्भर न हो।
- **Configurer**: वह client या composition root जो component के हर उपयोग के लिए एक रणनीति चुनता है।

यह समकालन के लिए विशेषीकृत [स्ट्रैटेजी](../स्ट्रैटेजी/) है, और विशेषीकरण मायने रखता है। एक व्यवहारिक Strategy बदलती है कि एक component *क्या* गणना करता है। एक lock रणनीति को बिल्कुल नहीं बदलना चाहिए कि component क्या गणना करता है; यह केवल बदलती है कि कौन सी interleavings संभव हैं। इसीलिए हर रणनीति को एक ही अनुबंध का सम्मान करना होगा: एक read guard writers को बाहर रखता है, एक write guard सबको बाहर रखता है, और null lock तभी वैध है जब कोई interleaving नहीं हो सकती।

## संरचना

```mermaid
classDiagram
    class ExchangeRateTable {
        -store: RateStore
        -lock: LockStrategy
        +convert(amount, from, to)
        +replaceAll(snapshot)
    }
    class LockStrategy {
        <<interface>>
        +acquireRead() Guard
        +acquireWrite() Guard
    }
    class NullLock
    class MutexLock
    class ReadWriteLock
    class Guard {
        <<Disposable>>
        +[Symbol.dispose]()
    }
    ExchangeRateTable --> LockStrategy : uses
    LockStrategy <|.. NullLock
    LockStrategy <|.. MutexLock
    LockStrategy <|.. ReadWriteLock
    LockStrategy ..> Guard : returns
```

`ExchangeRateTable` केवल `LockStrategy` interface जानता है। हर critical section में यह एक read या write guard माँगता है और उसे एक `using` घोषणा से रखता है। composition root तय करता है कि कौन सी ठोस रणनीति देनी है: checkout सर्विस में एक `ReadWriteLock`, रात के job में एक `NullLock`।

## उदाहरण

lock रणनीतियाँ पहले आती हैं। हर एक एक `Disposable` guard लौटाती है, या तो सीधे या एक promise के ज़रिए, ताकि components हमेशा `using guard = await lock.acquireRead()` लिख सकें।

```typescript
export interface LockStrategy {
  readonly name: string;
  acquireRead(): Disposable | Promise<Disposable>;
  acquireWrite(): Disposable | Promise<Disposable>;
}

function guardFor(release: () => void): Disposable {
  let held = true;
  return {
    [Symbol.dispose]() {
      if (!held) return;
      held = false;
      release();
    },
  };
}

// For components confined to a single task: no synchronization at all.
export class NullLock implements LockStrategy {
  readonly name = "none";
  private static readonly guard: Disposable = { [Symbol.dispose]() {} };
  acquireRead(): Disposable {
    return NullLock.guard;
  }
  acquireWrite(): Disposable {
    return NullLock.guard;
  }
}

// Every acquisition is exclusive.
export class MutexLock implements LockStrategy {
  readonly name = "mutex";
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async acquireRead(): Promise<Disposable> {
    return this.acquireWrite();
  }

  async acquireWrite(): Promise<Disposable> {
    if (this.locked) await new Promise<void>((grant) => this.waiters.push(grant));
    else this.locked = true;
    return guardFor(() => {
      const next = this.waiters.shift();
      if (next) next();
      else this.locked = false;
    });
  }
}

// Readers share; a writer excludes everyone. Requests are granted in arrival order.
export class ReadWriteLock implements LockStrategy {
  readonly name = "read-write";
  private readers = 0;
  private writing = false;
  private readonly queue: Array<{ mode: "read" | "write"; grant: () => void }> = [];

  async acquireRead(): Promise<Disposable> {
    if (!this.writing && this.queue.length === 0) this.readers++;
    else await new Promise<void>((grant) => this.queue.push({ mode: "read", grant }));
    return guardFor(() => {
      this.readers--;
      this.drain();
    });
  }

  async acquireWrite(): Promise<Disposable> {
    if (!this.writing && this.readers === 0 && this.queue.length === 0) this.writing = true;
    else await new Promise<void>((grant) => this.queue.push({ mode: "write", grant }));
    return guardFor(() => {
      this.writing = false;
      this.drain();
    });
  }

  private drain(): void {
    while (!this.writing && this.queue.length > 0) {
      const next = this.queue[0]!;
      if (next.mode === "write") {
        if (this.readers > 0) return;
        this.queue.shift();
        this.writing = true;
        next.grant();
        return;
      }
      this.queue.shift();
      this.readers++;
      next.grant();
    }
  }
}
```

component एक बार लिखा जाता है। यह कभी एक ठोस lock का उल्लेख नहीं करता:

```typescript
export interface RateStore {
  get(currency: string): Promise<number | undefined>; // units per 1 USD
  set(currency: string, rate: number): Promise<void>;
}

export interface RateSnapshot {
  asOf: Date;
  rates: Record<string, number>;
}

export class ExchangeRateTable {
  private asOf: Date | null = null;

  constructor(private readonly store: RateStore, private readonly lock: LockStrategy) {}

  async convert(amountMinor: number, from: string, to: string): Promise<number> {
    using guard = await this.lock.acquireRead();
    const [fromRate, toRate] = await Promise.all([this.store.get(from), this.store.get(to)]);
    if (fromRate === undefined) throw new Error(`no rate for ${from}`);
    if (toRate === undefined) throw new Error(`no rate for ${to}`);
    return Math.round((amountMinor / fromRate) * toRate);
  }

  async replaceAll(snapshot: RateSnapshot): Promise<void> {
    using guard = await this.lock.acquireWrite();
    for (const [currency, rate] of Object.entries(snapshot.rates)) {
      await this.store.set(currency, rate);
    }
    this.asOf = snapshot.asOf;
  }

  get ratesAsOf(): Date | null {
    return this.asOf;
  }
}
```

कॉन्फ़िगरेशन वहाँ होता है जहाँ हर program जोड़ा जाता है। checkout सर्विस सभी requests में एक तालिका साझा करती है, इसलिए उसे वास्तविक locking चाहिए, और क्योंकि रूपांतरण refreshes से बहुत अधिक हैं, एक read-write lock उन्हें साथ-साथ चलने देता है:

```typescript
class LatentStore implements RateStore {
  private readonly rates = new Map<string, number>();
  private pause(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 5));
  }
  async get(currency: string): Promise<number | undefined> {
    await this.pause();
    return this.rates.get(currency);
  }
  async set(currency: string, rate: number): Promise<void> {
    await this.pause();
    this.rates.set(currency, rate);
  }
}

// Checkout service: shared by every request.
const checkoutRates = new ExchangeRateTable(new LatentStore(), new ReadWriteLock());
await checkoutRates.replaceAll({ asOf: new Date("2026-03-02T08:00:00Z"), rates: { USD: 1, EUR: 0.9, JPY: 150 } });

const refresh = checkoutRates.replaceAll({
  asOf: new Date("2026-03-02T08:05:00Z"),
  rates: { USD: 1, EUR: 0.8, JPY: 120 },
});
const quotes = await Promise.all([
  checkoutRates.convert(10_000, "EUR", "JPY"), // queued behind the refresh
  checkoutRates.convert(10_000, "EUR", "JPY"),
]);
await refresh;
console.log(quotes, await checkoutRates.convert(10_000, "EUR", "JPY"));
// [ 1500000, 1500000 ] 1500000: new rates only, never a mix such as 0.8 with 150

// Nightly reconciliation: one sequential loop owns its own table.
const nightlyRates = new ExchangeRateTable(new LatentStore(), new NullLock());
```

refresh ने पहले write guard लिया, इसलिए उसके लंबित रहते जारी दो उद्धरण उसकी प्रतीक्षा करते हैं और फिर पूरे नए snapshot से परोसे जाते हैं। अगर वे पहले आते, तो वे पुराने snapshot पर साथ चलते और refresh उनकी प्रतीक्षा करता। किसी भी तरह हर उद्धरण दरों का एक सुसंगत समूह देखता है, और उद्धरण कभी एक-दूसरे को नहीं रोकते। checkout सर्विस में `ReadWriteLock` को `NullLock` से बदलें और कुछ भी refresh से ओवरलैप होने वाले एक उद्धरण को नई यूरो दर को पुरानी येन दर से मिलाने से नहीं रोकता। यह वह जोखिम है जो पैटर्न प्रस्तुत करता है: null lock केवल वहीं सही है जहाँ component साझा नहीं है, और इसे एक साझा component में कॉन्फ़िगर करना मूल bug वापस लाता है।

testing को अपनी एक रणनीति मिलती है। एक recording lock किसी भी दूसरी रणनीति को लपेटता है और log करता है कि component क्या प्राप्त करता है, ताकि एक टेस्ट assert कर सके, उदाहरण के लिए, कि `replaceAll` एक write guard लेता है और `convert` केवल read guards लेता है:

```typescript
export class RecordingLock implements LockStrategy {
  readonly name: string;
  readonly events: string[] = [];

  constructor(private readonly inner: LockStrategy) {
    this.name = `recording(${inner.name})`;
  }

  async acquireRead(): Promise<Disposable> {
    return this.record("read", await this.inner.acquireRead());
  }

  async acquireWrite(): Promise<Disposable> {
    return this.record("write", await this.inner.acquireWrite());
  }

  private record(mode: string, guard: Disposable): Disposable {
    this.events.push(`acquire ${mode}`);
    return guardFor(() => {
      this.events.push(`release ${mode}`);
      guard[Symbol.dispose]();
    });
  }
}
```

## कब उपयोग करें

- एक पुनः उपयोग योग्य component, library, या डेटा संरचना साझा, समवर्ती परिवेशों और सीमित, एकल-स्वामी परिवेशों दोनों में उपयोग होगी।
- एक ही component की अलग तैनातियाँ अलग विवाद पैटर्नों का सामना करती हैं, जैसे एक सर्विस में अधिकतर-read और दूसरी में write-भारी।
- आप “thread-safe” और “unsafe” प्रकार बनाने के लिए एक class कॉपी करने को ललचाते हैं।
- आप कार्यात्मक लॉजिक छुए बिना समकालन तंत्रों (in-process mutex, साझा memory पर cross-worker lock, फ़ाइल lock) को बदलना चाहते हैं।
- tests को locking का अवलोकन या नियंत्रण करना है, उदाहरण के लिए lock अनुशासन assert करने या एक विशेष interleaving बलपूर्वक करने के लिए।

## कब उपयोग न करें

- component का ठीक एक उपयोग संदर्भ है और हमेशा रहेगा। सही lock hard-code करें; एक parameter जिसे कोई नहीं बदलता [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है।
- ग़लत रणनीति चुनना आसान और ख़तरनाक होगा, और component को कॉन्फ़िगर करने वाले लोग उचित रूप से नहीं जान सकते कि वह साझा है या नहीं। हमेशा सुरक्षित एक component एक ऐसे लचीले से बेहतर है जो कभी-कभी ग़लत हो।
- component का सहीपन एक विशिष्ट lock के अर्थों पर निर्भर करता है, जैसे reentrancy या condition variables। तब “रणनीति” वास्तव में अदला-बदली योग्य नहीं है।
- समकालन component में बिल्कुल नहीं होना चाहिए। अपरिवर्तनीय डेटा, [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/), संदेश भेजना, या स्थिति को एक स्वामी तक सीमित करना locking पूरी तरह हटा सकता है।
- जब locking को कई components में फैलना हो, तो हर एक पर एक lock parameter आपको उनके पार परमाणुता नहीं देता; एक उच्च स्तर पर समन्वय करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर समवर्तिता संदर्भ के लिए कार्यात्मक लॉजिक का एक कार्यान्वयन | किसी को सही रणनीति चुननी होगी, और एक ग़लत चुनाव एक मौन race है |
| ठीक उतने समकालन के लिए भुगतान करें जितना हर तैनाती को चाहिए | हर locked component पर एक अतिरिक्त parameter और interface |
| नए lock प्रकार component संपादित किए बिना जुड़ते हैं | सभी रणनीतियों को एक ही अर्थ संबंधी अनुबंध का सम्मान करना होगा, जिसका उल्लंघन आसान है |
| instrumented रणनीतियों के ज़रिए lock अनुशासन परीक्षण योग्य बनता है | runtime अप्रत्यक्षता; JavaScript में एक null lock भी प्रति कॉल एक `await` जोड़ता है |
| एक interface के विरुद्ध एक बार लिखे स्पष्ट critical sections को प्रोत्साहित करता है | ऐसी रणनीतियाँ जो वास्तव में अदला-बदली योग्य नहीं (reentrant बनाम नहीं) deadlocks पैदा करती हैं |

केंद्रीय तनाव लचीलेपन और सुरक्षा के बीच है। lock को एक parameter बनाने का मतलब है कि एक component हर संदर्भ में फ़िट होता है, लेकिन यह component बनाने वाले को एक सहीपन निर्णय भी सौंपता है। एक सुरक्षित रणनीति (एक mutex या read-write lock) को डिफ़ॉल्ट बनाएँ और बाहर निकलने के लिए एक स्पष्ट, दृश्यमान रूप से नामित चुनाव आवश्यक करें, जैसे composition root में `new NullLock()`। सुनिश्चित करें कि component का दस्तावेज़ीकरण बताता है कि हर रणनीति को कौन सा अनुबंध पूरा करना होगा।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **दायरा-आधारित लॉकिंग के साथ मिलाएँ।** रणनीतियाँ guards लौटाती हैं, और components उन्हें हमेशा `using` घोषणाओं में रखते हैं, इसलिए release रणनीति की परवाह किए बिना सही है।
- **थ्रेड-सुरक्षित इंटरफ़ेस के साथ मिलाएँ।** केवल public methods में lock करें और वहाँ से unlocked आंतरिक methods कॉल करें। अन्यथा एक non-reentrant रणनीति component को स्वयं पर deadlock करती है। [थ्रेड-सेफ़ इंटरफ़ेस](../थ्रेड-सेफ़-इंटरफ़ेस/) देखें।
- **compile-time बनाम runtime कॉन्फ़िगरेशन।** C++ अक्सर lock को एक template parameter के रूप में देता है, [policy-based design](https://en.wikipedia.org/wiki/Policy-based_design) का एक रूप, इसलिए एक null lock compile होकर कुछ नहीं रह जाता। TypeScript generics मिटा दिए जाते हैं, इसलिए रणनीति runtime पर चुना गया एक object है; लागत छोटी है लेकिन शून्य नहीं।
- **interface को न्यूनतम रखें।** read और write प्राप्ति अधिकांश components को कवर करती है। try-acquire या timeouts तभी जोड़ें जब एक component को उनकी ज़रूरत हो, क्योंकि तब हर रणनीति को उन्हें लागू करना होगा।
- **null lock का नाम ज़ोर से रखें।** `NullLock` खोजने से हर वह स्थान मिलना चाहिए जहाँ किसी ने तय किया कि एक component साझा नहीं है।
- **एक संसाधन पर रणनीतियों को मिलाने से बचें।** अलग lock instances के साथ एक ही अंतर्निहित store की रक्षा करने वाले दो components कुछ भी नहीं बचाते। जब वे स्थिति साझा करते हैं तो रणनीति instance साझा करें।
- **एक प्रक्रिया से आगे।** worker threads `SharedArrayBuffer` और `Atomics` पर बना एक lock साझा कर सकते हैं, जो एक और रणनीति के रूप में फ़िट होता है। प्रक्रियाओं या मशीनों के पार locks एक अलग समस्या है; [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/) देखें।

## ज्ञात उपयोग

- एसीई framework कई components, जैसे उसकी संदेश कतारें और memory allocators, को lock प्रकार से parameterize करता है, null रणनीति के रूप में `ACE_Null_Mutex` के साथ।
- बूच कंपोनेंट्स, एक प्रारंभिक C++ class library, ने templates से locking नीतियों को parameterize किया; पैटर्न का मूल शोध-पत्र उन्हें उद्धृत करता है।
- आंद्रेई अलेक्ज़ेंड्रेस्कु की लोकी library उसी उद्देश्य के लिए एक threading मॉडल नीति class (`SingleThreaded`, `ClassLevelLockable`, `ObjectLevelLockable`) उपयोग करती है।
- जावा के `java.util.concurrent.locks.Lock` और `ReadWriteLock` interfaces components को किसी भी lock कार्यान्वयन को स्वीकार करने देते हैं, `ReentrantReadWriteLock` और `StampedLock` द्वारा दिए lock views सहित।

## संबंधित पैटर्न

- [स्ट्रैटेजी](../स्ट्रैटेजी/): सामान्य पैटर्न; रणनीतिक लॉकिंग इसे समकालन पर लागू करती है, जहाँ हर प्रकार को component का व्यवहार संरक्षित करना होगा।
- [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/): guard मुहावरा जो किसी भी रणनीति को सही ढंग से छोड़ने देता है।
- [थ्रेड-सेफ़ इंटरफ़ेस](../थ्रेड-सेफ़-इंटरफ़ेस/): सहयोगी पैटर्न जो रणनीति के reentrant न होने पर स्व-deadlock रोकता है।
- [रीड-राइट लॉक](../रीड-राइट-लॉक/): अधिकतर-read components के लिए सबसे उपयोगी ठोस रणनीतियों में से एक।
- [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/): null lock एक Null Object है जो conditionals के बिना समकालन बंद करता है।
- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): समकालन का एक निश्चित, अंतर्निहित रूप, विपरीत डिज़ाइन चुनाव।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): configurer component को चुनी गई रणनीति कैसे देता है।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। मानक catalog प्रविष्टि। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, “Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components”, *C++ Report*, 1999। <https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Andrei Alexandrescu, *Modern C++ Design: Generic Programming and Design Patterns Applied*, Addison-Wesley, 2001। threading नीतियों सहित policy-based design प्रस्तुत करती है।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Strategy पैटर्न जिसे यह विशेषीकृत करता है।
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006। अध्याय 13 स्पष्ट और read-write locks को कवर करता है।
- MDN Web Docs, “Atomics”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics>
- Wikipedia, “Readers-writer lock”। <https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock>
