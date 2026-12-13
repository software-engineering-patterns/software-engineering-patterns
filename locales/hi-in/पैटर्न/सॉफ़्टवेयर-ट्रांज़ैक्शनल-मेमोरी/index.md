---
title: सॉफ़्टवेयर ट्रांज़ैक्शनल मेमोरी
slug: सॉफ़्टवेयर-ट्रांज़ैक्शनल-मेमोरी
category: concurrency
kind: pattern
summary: साझा memory के reads और writes को ऐसे लेन-देनों में समूहित करें जो परमाणु रूप से commit हों या फिर से प्रयास करें, memory को locks से सुरक्षित करने के बजाय।
aliases:
  - सॉफ़्टवेयर ट्रांज़ैक्शनल मेमोरी
  - सॉफ़्टवेयर लेन-देन मेमोरी
  - एसटीएम
  - लेन-देन मेमोरी
  - Software Transactional Memory
  - STM
  - Transactional memory
tags:
  - concurrency
  - transactions
  - lock-free
  - composability
related:
  - ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
  - मॉनिटर-ऑब्जेक्ट
  - रीड-राइट-लॉक
  - एक्टर-मॉडल
  - कॉपी-ऑन-राइट
  - यूनिट-ऑफ़-वर्क
  - कम्युनिकेटिंग-सीक्वेंशियल-प्रोसेस
---
# सॉफ़्टवेयर ट्रांज़ैक्शनल मेमोरी

## सारांश

सॉफ़्टवेयर लेन-देन मेमोरी (STM) साधारण in-memory चरों में डेटाबेस-शैली के लेन-देन लाती है। आप कोड के एक block को `atomically` में लपेटते हैं, उसके अंदर विशेष लेन-देन चर पढ़ते और लिखते हैं, और runtime पूरे block को एक अकेले क्षण में होता हुआ दिखाता है। अगर किसी दूसरे लेन-देन ने कुछ बदला जो आपने पढ़ा, तो आपका वापस लिया जाता है और फिर से चलाया जाता है, ताकि आप कभी एक lock न लिखें और छोटे परमाणु ऑपरेशन बड़े में संयोजित हों।

## अन्य नाम

एसटीएम (STM)। लेन-देन मेमोरी (transactional memory, TM) व्यापक शब्द है जो Intel के Transactional Synchronization Extensions (TSX) जैसे hardware कार्यान्वयनों को भी शामिल करता है।

## उद्देश्य

programmers को घोषित करने दें कि कौन से ऑपरेशन परमाणु होने चाहिए, और उन्हें समवर्ती रूप से चलाने, टकराव पहचानने, और फिर से प्रयास करने का काम runtime पर छोड़ें, ताकि सही समवर्ती कोड वैसे ही संयोजित हो जैसे क्रमिक कोड होता है।

## समस्या

एक ticketing सर्विस प्रति इवेंट seats और प्रति ग्राहक एक prepaid wallet ट्रैक करती है। tickets ख़रीदने को wallet से debit और seats लेना एक साथ करना होगा: कभी एक दूसरे के बिना नहीं। एक refund उल्टा करता है, और एक transfer दो इवेंट्स के बीच seats ले जाता है जब एक शो का समय बदला जाता है।

locks के साथ, उनमें से हर ऑपरेशन को कई locks प्राप्त करने होंगे। अगर `buy` wallet फिर इवेंट को lock करता है, और `reschedule` इवेंट फिर wallet को lock करता है, तो दो समवर्ती कॉल [deadlock](https://en.wikipedia.org/wiki/Deadlock) कर सकते हैं। आप इसे एक वैश्विक lock क्रम से ठीक करते हैं, जिसे हर developer को हमेशा याद रखना होगा। इससे बुरा, locks संयोजित नहीं होते: आपके पास एक सही, thread-safe `debit` और एक सही, thread-safe `takeSeats` है, लेकिन एक के बाद एक को कॉल करना परमाणु नहीं है, और दोनों को खोले और उनकी locking फिर से लिखे बिना उन्हें संयोजित करने का कोई तरीक़ा नहीं।

वही मुद्दा single-threaded asynchronous कोड में मौजूद है। एक ख़रीद जो wallet पढ़ती है, एक fee quote का `await` करती है, और फिर नया शेष लिखती है, `await` पर दूसरी ख़रीद के साथ interleave कर सकती है, और एक debit खो जाता है।

## संदर्भ और प्रभावी कारक

- **कई चरों के पार परमाणुता।** व्यावसायिक invariants स्थिति के एक से अधिक टुकड़े तक फैले हैं।
- **locks संयोजित नहीं होते।** दो सही lock-आधारित ऑपरेशन संयोजित होकर स्वचालित रूप से सही नहीं होते, और lock क्रम एक वैश्विक, अलागू परिपाटी है।
- **मोटे locks समवर्तिता को मारते हैं।** एक बड़ा lock सुरक्षित है और सब कुछ क्रमबद्ध करता है।
- **टकराव आमतौर पर दुर्लभ हैं।** अधिकांश समवर्ती ऑपरेशन अलग डेटा छूते हैं।
- **एक शर्त की प्रतीक्षा सामान्य है।** “seats उपलब्ध होने तक रुकें” को locks और condition variables के साथ सही ढंग से व्यक्त करना कठिन है।
- **दुष्प्रभाव पूर्ववत नहीं किए जा सकते।** memory छोड़ने वाली कोई भी चीज़ (I/O, नेटवर्क कॉल) runtime द्वारा वापस नहीं ली जा सकती।

## समाधान

साझा परिवर्तनशील चरों को लेन-देन चरों (TVars, या refs) से बदलें और उन्हें केवल एक लेन-देन के अंदर छूने की अनुमति दें।

1. एक लेन-देन पढ़े हर चर को, देखे version के साथ, एक **read set** में दर्ज करता है, और हर write को साझा memory छुए बिना एक **write set** में buffer करता है।
2. commit पर, runtime **मान्य** करता है: read set में हर चर का अभी भी वही version होना चाहिए जो लेन-देन ने देखा। अगर हाँ, तो यह write set को परमाणु रूप से प्रकाशित करता है और versions बढ़ाता है। अगर नहीं, तो यह write set को त्यागता है और लेन-देन को शुरू से फिर से चलाता है।
3. एक लेन-देन यह कहने के लिए **retry** कॉल कर सकता है कि “स्थिति अभी मेरे लिए सही नहीं है”। runtime उसे छोड़ता है और उसे केवल तब फिर से चलाता है जब उसके पढ़े चरों में से एक बदल गया हो, जो condition variables को बदलता है।

प्रतिभागी हैं:

- **लेन-देन चर**: एक मान और एक version संख्या रखता है।
- **लेन-देन**: read set, write set, और वह snapshot version जिससे यह शुरू हुआ।
- **परमाणु block**: वह कोड जो एक लेन-देन के रूप में चलता है और कई बार फिर से चलाया जा सकता है।
- **Runtime**: सत्यापन, commit, टकराव संचालन, और retry के लिए जगाना करता है।

यह memory पर लागू [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/) है, भाषा समर्थन के साथ। STM जो जोड़ता है वह संयोजन है: कोई भी फ़ंक्शन जो एक लेन-देन लेता है किसी भी दूसरे से कॉल किया जा सकता है, और संयुक्त काम एक के रूप में commit होता है। टिम हैरिस, साइमन मार्लो, साइमन पेटन जोन्स, और मॉरिस हर्लिही ने 2005 में दिखाया कि `retry` और `orElse` कैसे blocking ऑपरेशनों को भी संयोजन योग्य बनाते हैं।

## संरचना

```mermaid
flowchart TD
    Start([atomically]) --> Run[run block: reads logged, writes buffered]
    Run --> Retry{called retry?}
    Retry -- yes --> Wait[wait until a variable in the read set changes]
    Wait --> Start
    Retry -- no --> Validate{read set unchanged?}
    Validate -- no --> Start
    Validate -- yes --> Commit[publish write set, bump versions, wake waiters]
    Commit --> Done([return result])
```

हर प्रयास block को एक सुसंगत snapshot के विरुद्ध चलाता है, reads log करते हुए और writes buffer करते हुए। अगर block फिर से प्रयास करने को कहता है, तो runtime उसे तब तक park करता है जब तक उसका पढ़ा कुछ न बदले। अन्यथा runtime read set को मान्य करता है। एक टकराव लेन-देन को एक ताज़ा snapshot के साथ शुरू में वापस भेजता है; एक साफ़ read set buffered writes को एक साथ दृश्यमान होने देता है।

## उदाहरण

यह संक्षिप्त STM Transactional Locking II (TL2) algorithm की भावना में एक वैश्विक version घड़ी उपयोग करता है। JavaScript में commit चरण synchronously चलता है, इसलिए यह बिना किसी lock के event loop पर परमाणु है। रोचक टकराव उन लेन-देनों से आते हैं जो `await` बिंदुओं तक फैले हैं।

```typescript
let globalClock = 0;

export class TVar<T> {
  version = 0;
  readonly waiters = new Set<() => void>();
  constructor(public value: T) {} // touch only through a Transaction
}

class ConflictSignal extends Error {}
class RetrySignal extends Error {}

export class Transaction {
  private readonly readVersion = globalClock;
  private readonly reads = new Map<TVar<unknown>, number>();
  private readonly writes = new Map<TVar<unknown>, unknown>();

  read<T>(tvar: TVar<T>): T {
    if (this.writes.has(tvar)) return this.writes.get(tvar) as T;
    // Changed since we started: reading it would mix two snapshots.
    if (tvar.version > this.readVersion) throw new ConflictSignal();
    this.reads.set(tvar, tvar.version);
    return tvar.value;
  }

  write<T>(tvar: TVar<T>, value: T): void {
    this.writes.set(tvar, value);
  }

  modify<T>(tvar: TVar<T>, change: (current: T) => T): void {
    this.write(tvar, change(this.read(tvar)));
  }

  retry(): never {
    throw new RetrySignal();
  }

  commit(): boolean {
    for (const [tvar, seen] of this.reads) if (tvar.version !== seen) return false;
    if (this.writes.size === 0) return true;
    const writeVersion = ++globalClock;
    const toWake = new Set<() => void>();
    for (const [tvar, value] of this.writes) {
      tvar.value = value;
      tvar.version = writeVersion;
      tvar.waiters.forEach((w) => toWake.add(w));
    }
    toWake.forEach((wake) => wake());
    return true;
  }

  waitForChange(signal?: AbortSignal): Promise<void> {
    if (this.reads.size === 0) throw new Error("retry() without reads would wait forever");
    return new Promise((resolve, reject) => {
      const vars = [...this.reads.keys()];
      const cleanup = () => {
        vars.forEach((v) => v.waiters.delete(wake));
        signal?.removeEventListener("abort", onAbort);
      };
      const wake = () => { cleanup(); resolve(); };
      const onAbort = () => { cleanup(); reject(signal?.reason); };
      if ([...this.reads].some(([v, seen]) => v.version !== seen)) return resolve();
      vars.forEach((v) => v.waiters.add(wake));
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
}

export async function atomically<T>(
  block: (tx: Transaction) => T | Promise<T>,
  options: { maxConflicts?: number; signal?: AbortSignal } = {},
): Promise<T> {
  const maxConflicts = options.maxConflicts ?? 100;
  for (let conflicts = 0; conflicts < maxConflicts; ) {
    options.signal?.throwIfAborted();
    const tx = new Transaction();
    try {
      const result = await block(tx);
      if (tx.commit()) return result;
      conflicts++;
    } catch (error) {
      if (error instanceof ConflictSignal) conflicts++;
      else if (error instanceof RetrySignal) await tx.waitForChange(options.signal);
      else throw error; // business error: abort, nothing was written
    }
  }
  throw new Error(`transaction gave up after ${maxConflicts} conflicts`);
}
```

छोटे ऑपरेशन एक लेन-देन लेते हैं और स्वतंत्र रूप से संयोजित होते हैं। `buyTickets` परमाणु है क्योंकि दोनों सहायक एक ही लेन-देन के अंदर चलते हैं, और कोई भी सहायक इसके बारे में नहीं जानता या परवाह नहीं करता।

```typescript
class InsufficientFundsError extends Error {}
class SoldOutError extends Error {}

function debit(tx: Transaction, wallet: TVar<number>, cents: number): void {
  const balance = tx.read(wallet);
  if (balance < cents) throw new InsufficientFundsError(`balance ${balance} < ${cents}`);
  tx.write(wallet, balance - cents);
}

function takeSeats(tx: Transaction, seats: TVar<number>, count: number): void {
  const available = tx.read(seats);
  if (available < count) throw new SoldOutError(`only ${available} seats left`);
  tx.write(seats, available - count);
}

const wallets = new Map([["cus_77", new TVar(20_000)], ["cus_91", new TVar(9_000)]]);
const concertSeats = new TVar(2);
const priceCents = 4_500;

async function buyTickets(customerId: string, count: number): Promise<number> {
  const wallet = wallets.get(customerId);
  if (!wallet) throw new Error(`unknown customer ${customerId}`);
  return atomically(async (tx) => {
    takeSeats(tx, concertSeats, count);
    const feeCents = await quoteServiceFee(count); // must be a pure, repeatable read
    const total = count * priceCents + feeCents;
    debit(tx, wallet, total);
    return total;
  });
}

// Waits (without polling) until a refund or a new release frees seats.
function waitForSeats(tx: Transaction, minimum: number): void {
  if (tx.read(concertSeats) < minimum) tx.retry();
}

const results = await Promise.allSettled([buyTickets("cus_77", 2), buyTickets("cus_91", 2)]);
// One purchase commits; the other reruns, sees 0 seats, and rejects with SoldOutError.

declare function quoteServiceFee(ticketCount: number): Promise<number>;
```

दोनों ख़रीदें version 0 पर `concertSeats` पढ़ती हैं और फिर fee quote पर रुकती हैं। फिर से शुरू होने वाली पहली commit करती है और version बढ़ाती है। दूसरी सत्यापन में विफल होती है, नए snapshot के विरुद्ध फिर से चलती है, और wallet को अछूता छोड़ते हुए `SoldOutError` फेंकती है। एक प्रतीक्षा-सूची worker `atomically((tx) => { waitForSeats(tx, 2); takeSeats(tx, concertSeats, 2); })` कॉल कर सकता है और seats दिखने तक सो सकता है।

## कब उपयोग करें

- कई साझा चरों को एक साथ बदलना होगा, और ऑपरेशनों के संयोजन खुले-अंत वाले हैं।
- विवाद निम्न से मध्यम है: कई लेन-देन समवर्ती रूप से चलते हैं, लेकिन वे शायद ही एक ही चर छूते हैं।
- आपको संयोजन योग्य blocking चाहिए, जैसे “इस कतार से लें, वरना उससे”, जो locks और condition variables के साथ अटपटा है।
- आपकी भाषा या runtime में परिपक्व STM समर्थन है, जैसे Haskell, Clojure, या Scala libraries।
- सहीपन और रखरखाव अंतिम nanosecond निचोड़ने से अधिक मायने रखते हैं।

## कब उपयोग न करें

- लेन-देनों को I/O करना, संदेश भेजना, या दुष्प्रभावों वाली बाहरी सर्विसों को कॉल करना होगा। वे वापस नहीं लिए जा सकते, और एक पुनः चलाना उन्हें दोहराएगा।
- कुछ चर अत्यधिक गर्म हैं। लगातार टकराव बार-बार पुनः चलाने, बर्बाद काम, और लंबे लेन-देनों की संभावित [starvation](https://en.wikipedia.org/wiki/Starvation_(computer_science)) का कारण बनते हैं; एक lock या एक अकेला स्वामी, जैसे [एक्टर मॉडल](../एक्टर-मॉडल/) में, बेहतर काम करता है।
- स्थिति वैसे भी एक thread या एक actor के स्वामित्व में है। संदेश भेजना साझाकरण से पूरी तरह बचता है।
- आपके runtime में कोई STM नहीं है और आप production के लिए अपना बना रहे होंगे। सूक्ष्मताएँ (opacity, memory पुनः प्राप्ति, निष्पक्षता) पर्याप्त हैं।
- डेटा एक डेटाबेस में रहता है। डेटाबेस के लेन-देन या पंक्तियों पर [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/) उपयोग करें, न कि एक in-memory परत जो उससे असहमत हो सकती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| lock क्रम से कोई deadlocks नहीं | जब लेन-देन टकराते और फिर से चलते हैं तो बर्बाद काम |
| परमाणु ऑपरेशन बड़े परमाणु ऑपरेशनों में संयोजित होते हैं | लेन-देनों के अंदर कोई I/O या अपरिवर्तनीय दुष्प्रभाव नहीं |
| `retry` condition variables के बिना blocking देता है | हर read और write पर लेखा-जोखा ओवरहेड |
| असंबद्ध डेटा के पाठक और लेखक पूरी तरह समानांतर में चलते हैं | लंबे लेन-देन विवाद के तहत भूखे रह सकते हैं |
| कोड बताता है कि क्या परमाणु होना चाहिए, न कि उसे कैसे lock करें | प्रदर्शन का अनुमान locks की तुलना में कठिन है |

केंद्रीय तनाव संयोजनीयता और पूर्वानुमेयता के बीच है। locks आपको लागत और क्रम पर सटीक नियंत्रण देते हैं, और जब आप उन्हें संयोजित करने की कोशिश करते हैं तो बिखर जाते हैं। STM आपको संयोजन और deadlock से मुक्ति देता है, और बदले में आप ऐसे पुनः चलाने स्वीकार करते हैं जिनकी लागत उस विवाद पर निर्भर करती है जिसे आप कोड में नहीं देख सकते। STM उन भाषाओं में चमकता है जो “लेन-देन के अंदर कोई दुष्प्रभाव नहीं” नियम लागू कर सकती हैं, यही कारण है कि Haskell के type system ने, जहाँ `STM` क्रियाएँ `IO` नहीं कर सकतीं, इसे वहाँ इतना सफल बनाया।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **लेन-देनों को छोटा और शुद्ध रखें।** I/O पहले या बाद में करें। अगर आपको अंदर बाहरी डेटा पढ़ना ही है, जैसे fee quote करता है, तो उसे idempotent बनाएँ और स्वीकार करें कि वह कई बार चल सकता है।
- **सुसंगत snapshots की गारंटी दें।** एक लेन-देन जो दूसरे के आधे writes देखता है, सत्यापन के पकड़ने से पहले हमेशा लूप कर सकता है या शून्य से भाग दे सकता है। एक वैश्विक version घड़ी, जैसे उदाहरण में, यह गुण देती है, जिसे opacity कहा जाता है।
- **अपरिवर्तनीय मान संग्रहीत करें।** एक परिवर्तनशील object रखने वाला एक `TVar` runtime के ध्यान दिए बिना बदला जा सकता है। [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/) या अपरिवर्तनीय डेटा के साथ संयोजित करें।
- **पुनः चलाने सीमित करें और backoff जोड़ें।** विवाद के तहत, प्रयासों के बीच पीछे हटें और बहुत अधिक टकरावों के बाद एक स्पष्ट त्रुटि सामने लाएँ।
- **संकर का ध्यान रखें।** STM-सुरक्षित स्थिति को lock-सुरक्षित या असुरक्षित स्थिति के साथ मिलाना उन races को फिर से लाता है जिन्हें आपने हटाया।
- **ज़बरदस्ती टकरावों के साथ टेस्ट करें।** tests में पुनः चलाने कराने के लिए reads और commit के बीच `await` बिंदु या यादृच्छिक देरी डालें।

## ज्ञात उपयोग

- ग्लासगो हैस्केल कंपाइलर (GHC) `stm` package में STM देता है, `TVar`, `retry`, और `orElse` के साथ।
- क्लोज़र के refs और `dosync` कई संदर्भों में समन्वित बदलावों के लिए multiversion STM लागू करते हैं।
- ज़ियो और कैट्स इफ़ेक्ट Scala के लिए STM libraries देते हैं।
- इंटेल TSX और IBM POWER processors ने hardware लेन-देन मेमोरी लागू की, और कुछ runtimes ने इसका उपयोग locks हटाने के लिए किया।
- शोधकर्ताओं ने STM को C++, Java, और .NET पर port किया; Microsoft का प्रायोगिक STM.NET बंद कर दिया गया, जो स्वयं अशुद्ध भाषाओं में कठिनाई पर एक उपयोगी तथ्य है।

## संबंधित पैटर्न

- [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/): सामान्य पढ़ें, मान्य करें, लिखें योजना जिसे STM memory चरों पर लागू करता है।
- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): lock-आधारित विकल्प जो एक समय में एक object की रक्षा करता है और objects के पार संयोजित नहीं होता।
- [रीड-राइट लॉक](../रीड-राइट-लॉक/): एक संसाधन के लिए read समवर्तिता सुधारता है, लेकिन कई के पार अभी भी lock क्रम की ज़रूरत है।
- [एक्टर मॉडल](../एक्टर-मॉडल/): स्थिति के हर टुकड़े को एक स्वामी देकर साझा memory से पूरी तरह बचता है।
- [कम्युनिकेटिंग सीक्वेंशियल प्रोसेस](../कम्युनिकेटिंग-सीक्वेंशियल-प्रोसेस/): साझा चरों के बजाय channels के ज़रिए समन्वय करता है।
- [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/): लेन-देन चरों में संग्रहीत मानों को सुरक्षित रूप से अपरिवर्तनीय रखता है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): enterprise समकक्ष जो domain objects में बदलावों को buffer करता है और उन्हें एक साथ एक डेटाबेस में commit करता है।

## संदर्भ और आगे पढ़ने के लिए

- Nir Shavit और Dan Touitou, “Software Transactional Memory”, *Proceedings of the 14th ACM Symposium on Principles of Distributed Computing (PODC)*, 1995। <https://doi.org/10.1145/224964.224987>
- Tim Harris, Simon Marlow, Simon Peyton Jones, और Maurice Herlihy, “Composable Memory Transactions”, *Proceedings of the 10th ACM SIGPLAN Symposium on Principles and Practice of Parallel Programming (PPoPP)*, 2005। <https://doi.org/10.1145/1065944.1065952>
- Maurice Herlihy और J. Eliot B. Moss, “Transactional Memory: Architectural Support for Lock-Free Data Structures”, *Proceedings of the 20th Annual International Symposium on Computer Architecture (ISCA)*, 1993। <https://doi.org/10.1145/165123.165164>
- Dave Dice, Ori Shalev, और Nir Shavit, “Transactional Locking II”, *Distributed Computing (DISC 2006)*, Lecture Notes in Computer Science 4167, Springer, 2006।
- Simon Peyton Jones, “Beautiful Concurrency”, Andy Oram और Greg Wilson (संपादक), *Beautiful Code*, O'Reilly, 2007 में।
- Maurice Herlihy और Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008। लेन-देन मेमोरी पर एक अध्याय शामिल है।
- Calin Cascaval और सहयोगी, “Software Transactional Memory: Why Is It Only a Research Toy?”, *ACM Queue*, 2008।
- Haskell `stm` package दस्तावेज़ीकरण। <https://hackage.haskell.org/package/stm>
- Clojure दस्तावेज़ीकरण, “Refs and Transactions”। <https://clojure.org/reference/refs>
- Wikipedia, “Software transactional memory”। <https://en.wikipedia.org/wiki/Software_transactional_memory>
