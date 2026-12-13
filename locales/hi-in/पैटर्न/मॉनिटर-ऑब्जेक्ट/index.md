---
title: मॉनिटर ऑब्जेक्ट
slug: मॉनिटर-ऑब्जेक्ट
category: concurrency
kind: pattern
summary: एक object को समवर्ती कॉलरों के लिए सुरक्षित बनाएँ, एक समय में उनमें से केवल एक को उसके methods चलाने देकर, उन कॉलरों के लिए condition variables के साथ जिन्हें object की स्थिति बदलने की प्रतीक्षा करनी है।
aliases:
  - मॉनिटर ऑब्जेक्ट
  - निगरानी वस्तु
  - थ्रेड-सुरक्षित निष्क्रिय वस्तु
  - मॉनिटर
  - Monitor Object
  - Thread-Safe Passive Object
  - Monitor
tags:
  - concurrency
  - synchronization
  - posa2
  - condition-variables
related:
  - एक्टिव-ऑब्जेक्ट
  - स्कोप्ड-लॉकिंग
  - थ्रेड-सेफ़-इंटरफ़ेस
  - गार्डेड-सस्पेंशन
  - प्रोड्यूसर-कंज़्यूमर
  - रीड-राइट-लॉक
  - बॉकिंग
---
# मॉनिटर ऑब्जेक्ट

## सारांश

एक मॉनिटर ऑब्जेक्ट साझा स्थिति को उसकी रक्षा करने वाले lock और उन conditions के साथ बाँधता है जिन पर कॉलर प्रतीक्षा कर सकते हैं। हर public method प्रवेश पर object का lock प्राप्त करता है और निकास पर उसे छोड़ता है, इसलिए एक समय में object के अंदर अधिकतम एक कॉलर होता है। जब एक कॉलर आगे नहीं बढ़ सकता (buffer भरा है, कोई संसाधन मुक्त नहीं), तो वह एक condition पर प्रतीक्षा करता है, जो lock को तब तक छोड़ता है जब तक दूसरा method संकेत न दे कि स्थिति बदल गई है।

## अन्य नाम

थ्रेड-सुरक्षित निष्क्रिय वस्तु (Thread-Safe Passive Object), POSA2 से। अंतर्निहित भाषा निर्माण बस एक [monitor](https://en.wikipedia.org/wiki/Monitor_(synchronization)) है, और `wait` और `notify` के साथ जावा के `synchronized` methods सबसे परिचित कार्यान्वयन हैं।

## उद्देश्य

समवर्ती method निष्पादन को समकालित करें ताकि एक object के अंदर एक समय में केवल एक method चले, और methods को object की स्थिति में बदलावों की प्रतीक्षा करके और संकेत देकर अपने निष्पादन को सहयोगी रूप से schedule करने दें।

## समस्या

एक वितरण केंद्र में छह loading docks हैं। कई carriers के trucks दिन भर आते हैं, और yard management सर्विस हर truck को एक dock सौंपती है। सर्विस `acquireDock(truckId)` और `releaseDock(dockId)` उजागर करती है। हर असाइनमेंट एक audit log में भी लिखा जाता है, क्योंकि carrier अनुबंध प्रतीक्षा समय के लिए शुल्क लेते हैं।

पहला version मुक्त docks का एक समूह रखता था और हर method में उसे जाँचता था। भार के तहत यह दो तरह से ग़लत हुआ। दो trucks को कभी-कभी एक ही dock मिला, क्योंकि असाइनमेंट ने मुक्त समूह पढ़ा, audit write की प्रतीक्षा की, और तभी dock हटाया; उस अंतराल में एक और request चला। और yard भरे होने पर आने वाले trucks को एक त्रुटि मिली, इसलिए कॉल करने वाला app हर कुछ सेकंड में पुनःप्रयास करता था, logs भरते हुए और बाद के trucks को पंक्ति तोड़ने का मौक़ा देते हुए।

आपको दो चीज़ें चाहिए: पारस्परिक बहिष्करण, ताकि जाँच और अपडेट एक चरण के रूप में हों, और एक कॉलर के लिए घूमे बिना dock मुक्त होने तक प्रतीक्षा करने का एक तरीक़ा। कॉलरों में locks फैलाना (“इन तीन methods को कॉल करने से पहले yard को lock करना याद रखें”) पहले विफल हो चुका है; सुरक्षा object में संबंधित है।

## संदर्भ और प्रभावी कारक

- **कई कॉलर, साझा स्थिति का एक टुकड़ा।** सहीपन के लिए आवश्यक है कि स्थिति संक्रमण आपस में न मिलें।
- **कॉलरों को locking के बारे में जानना नहीं चाहिए।** अगर हर कॉलर को सही ढंग से lock करना है, तो एक नहीं करेगा।
- **कुछ कॉलरों को एक स्थिति बदलाव की प्रतीक्षा करनी होगी** जिसे दूसरा कॉलर करेगा, और उन्हें poll करने के बजाय सोना चाहिए।
- **प्रतीक्षा को lock नहीं रखना चाहिए,** वरना कोई और वह बदलाव नहीं कर सकता जिसकी प्रतीक्षा हो रही है।
- **हर method के अंदर का काम छोटा है,** और कॉलर उसे सौंपने के बजाय अपने thread पर चलाने में ख़ुश हैं।

## समाधान

object को स्वयं समकालन के लिए ज़िम्मेदार बनाएँ। इसके प्रतिभागी हैं:

- **मॉनिटर ऑब्जेक्ट**: साझा स्थिति और public methods वाली class। यह निष्क्रिय है; इसका अपना कोई thread नहीं और यह उस कॉलर के thread में चलती है जो इसे invoke करता है।
- **Synchronized methods**: हर एक प्रवेश पर monitor lock प्राप्त करता है और exceptions सहित हर निकास पथ पर उसे छोड़ता है।
- **Monitor lock**: एक [mutual exclusion](https://en.wikipedia.org/wiki/Mutual_exclusion) lock, प्रति object एक, जो synchronized methods को क्रमबद्ध करता है।
- **Monitor conditions**: lock से बँधे [condition variables](https://en.wikipedia.org/wiki/Condition_variable)। `wait()` परमाणु रूप से lock छोड़ता है और कॉलर को निलंबित करता है; `signal()` एक प्रतीक्षक को जगाता है और `broadcast()` सबको जगाता है। एक जागा कॉलर जारी रखने से पहले lock फिर से प्राप्त करता है।

हमेशा एक लूप में प्रतीक्षा करें जो condition को फिर से जाँचे। अधिकांश वास्तविक monitors “मेसा” अर्थों का पालन करते हैं: एक संकेत एक इशारा है कि स्थिति बदली हो सकती है, और जब तक प्रतीक्षक को lock वापस मिलता है, दूसरे कॉलर ने उसे फिर से बदल दिया हो सकता है। होर के मूल monitors lock सीधे जागे प्रतीक्षक को सौंपते थे, जो गारंटी देता था कि condition अभी भी सत्य है, लेकिन वह शायद ही आज आपको मिलता है।

## संरचना

```mermaid
sequenceDiagram
    participant T1 as Truck A caller
    participant M as LoadingDocks monitor
    participant T2 as Truck B caller
    T1->>M: acquireDock() (lock)
    Note over M: no dock free
    M-->>M: dockFreed.wait() releases lock
    T2->>M: releaseDock(3) (lock)
    M-->>M: dockFreed.signal()
    M-->>T2: return (unlock)
    M-->>M: Truck A reacquires lock, re-checks
    M-->>T1: dock 3 (unlock)
```

Truck A monitor में प्रवेश करता है, कोई मुक्त dock नहीं पाता, और `dockFreed` condition पर प्रतीक्षा करता है, जो lock छोड़ता है। Truck B तब प्रवेश करके dock 3 छोड़ सकता है, और संकेत दे सकता है। जब Truck B निकलता है, तो Truck A lock फिर से प्राप्त करता है, अपने लूप में condition फिर से जाँचता है, dock 3 पाता है, और उसे लौटाता है। किसी भी बिंदु पर दो कॉलर एक साथ monitor के अंदर नहीं होते।

## उदाहरण

JavaScript में प्रति event loop एक अकेला thread है, इसलिए आप अपेक्षा कर सकते हैं कि monitors अनावश्यक हैं। वे उसी क्षण आवश्यक हैं जब एक method एक स्थिति बदलाव के बीच में किसी चीज़ की प्रतीक्षा करता है, क्योंकि कोई भी `await` दूसरे कॉलरों को चलने देता है। यह उदाहरण एक async monitor lock और condition बनाता है, फिर उनका उपयोग loading docks लागू करने के लिए करता है।

```typescript
class MonitorLock {
  private held = false;
  private readonly queue: Array<() => void> = [];

  async acquire(): Promise<void> {
    if (!this.held) {
      this.held = true;
      return;
    }
    // Ownership is handed over directly in release(), so no re-check is needed.
    await new Promise<void>((resolve) => this.queue.push(resolve));
  }

  release(): void {
    const next = this.queue.shift();
    if (next) next();
    else this.held = false;
  }
}

class MonitorCondition {
  private readonly waiters: Array<() => void> = [];

  constructor(private readonly lock: MonitorLock) {}

  // Caller must hold the lock. Releases it while waiting, reacquires before returning.
  async wait(): Promise<void> {
    const signaled = new Promise<void>((resolve) => this.waiters.push(resolve));
    this.lock.release();
    await signaled;
    await this.lock.acquire();
  }

  signal(): void {
    this.waiters.shift()?.();
  }

  broadcast(): void {
    for (const wake of this.waiters.splice(0)) wake();
  }
}

abstract class MonitorObject {
  protected readonly lock = new MonitorLock();

  protected async synchronized<T>(body: () => Promise<T> | T): Promise<T> {
    await this.lock.acquire();
    try {
      return await body();
    } finally {
      this.lock.release();
    }
  }
}
```

`synchronized` सहायक [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/) है: `finally` खंड हर पथ पर lock छोड़े जाने की गारंटी देता है। अब मॉनिटर ऑब्जेक्ट स्वयं:

```typescript
interface AuditLog {
  record(event: { type: "assigned" | "released"; dockId: number; truckId: string; at: Date }): Promise<void>;
}

export class LoadingDocks extends MonitorObject {
  private readonly free: number[];
  private readonly occupiedBy = new Map<number, string>();
  private readonly dockFreed = new MonitorCondition(this.lock);
  private readonly allIdle = new MonitorCondition(this.lock);
  private closed = false;

  constructor(dockCount: number, private readonly audit: AuditLog) {
    super();
    this.free = Array.from({ length: dockCount }, (_, i) => i + 1);
  }

  acquireDock(truckId: string): Promise<number> {
    return this.synchronized(async () => {
      while (this.free.length === 0 && !this.closed) {
        await this.dockFreed.wait(); // Mesa semantics: always re-check in a loop
      }
      if (this.closed) throw new Error("yard is closed for the day");
      const dockId = this.free.shift()!;
      this.occupiedBy.set(dockId, truckId);
      // Safe to await while holding the lock: nobody else can see a half-made change.
      await this.audit.record({ type: "assigned", dockId, truckId, at: new Date() });
      return dockId;
    });
  }

  releaseDock(dockId: number): Promise<void> {
    return this.synchronized(async () => {
      const truckId = this.occupiedBy.get(dockId);
      if (truckId === undefined) throw new Error(`dock ${dockId} is not occupied`);
      this.occupiedBy.delete(dockId);
      this.free.push(dockId);
      await this.audit.record({ type: "released", dockId, truckId, at: new Date() });
      this.dockFreed.signal();
      if (this.occupiedBy.size === 0) this.allIdle.broadcast();
    });
  }

  // End of day: refuse new trucks, wake waiters so they fail, wait for docks to empty.
  closeAndDrain(): Promise<void> {
    return this.synchronized(async () => {
      this.closed = true;
      this.dockFreed.broadcast();
      while (this.occupiedBy.size > 0) {
        await this.allIdle.wait();
      }
    });
  }

  snapshot(): Promise<{ free: number; occupied: number }> {
    return this.synchronized(() => ({ free: this.free.length, occupied: this.occupiedBy.size }));
  }
}
```

और उपयोग में, docks से अधिक trucks के साथ:

```typescript
const audit: AuditLog = {
  async record(event) {
    await new Promise((r) => setTimeout(r, 5)); // simulated I/O
    console.log(`${event.type} dock ${event.dockId} for ${event.truckId}`);
  },
};

const docks = new LoadingDocks(2, audit);

async function unloadTruck(truckId: string, minutes: number): Promise<void> {
  const dockId = await docks.acquireDock(truckId); // waits if the yard is full
  try {
    await new Promise((r) => setTimeout(r, minutes * 10)); // compressed time
  } finally {
    await docks.releaseDock(dockId);
  }
}

await Promise.all([
  unloadTruck("TRK-ACME-17", 3),
  unloadTruck("TRK-NORTH-02", 1),
  unloadTruck("TRK-ACME-18", 2), // waits for the first free dock
  unloadTruck("TRK-FAST-44", 1), // waits too
]);
await docks.closeAndDrain();
console.log(await docks.snapshot()); // { free: 2, occupied: 0 }
```

दो विवरण मायने रखते हैं। पहला, `wait()` के चारों ओर `while` लूप: जब एक प्रतीक्षक जागता है, तो दूसरे कॉलर ने dock पहले ही ले लिया हो सकता है, इसलिए उसे फिर से देखना होगा। दूसरा, `closeAndDrain` `broadcast` उपयोग करता है क्योंकि हर प्रतीक्षारत truck को बंद flag देखना है, जबकि `releaseDock` `signal` उपयोग करता है क्योंकि एक मुक्त dock अधिकतम एक प्रतीक्षक को संतुष्ट कर सकता है।

## कब उपयोग करें

- कई threads या async कॉलर परिवर्तनशील स्थिति का एक छोटा टुकड़ा साझा करते हैं, और हर ऑपरेशन छोटा है।
- ऑपरेशनों को कभी-कभी दूसरे कॉलर द्वारा किए स्थिति बदलाव की प्रतीक्षा करनी होगी: एक सीमित buffer, एक संसाधन pool, एक दर द्वार, एक latch।
- आप चाहते हैं कि समकालन object का काम हो, ताकि कॉलर उसे भूल न सकें।
- कॉलर ऑपरेशन को अपने thread पर चलाने और lock की प्रतीक्षा करने का ख़र्च उठा सकते हैं; उन्हें एक future की ज़रूरत नहीं।

## कब उपयोग न करें

- methods लंबा या रोकने वाला काम करते हैं। उसके पार monitor lock रखना हर कॉलर को सबसे धीमे के पीछे क्रमबद्ध करता है; एक [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/) पर विचार करें या पुनर्गठन करें ताकि धीमा हिस्सा lock के बाहर हो।
- reads writes से बहुत अधिक हैं। सब कुछ के लिए एक lock समवर्तिता बर्बाद करता है; एक [रीड-राइट लॉक](../रीड-राइट-लॉक/) या [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/) बेहतर फ़िट होता है।
- object के methods अपना lock रखते हुए दूसरे monitors को कॉल करते हैं। नेस्टेड monitor कॉलें deadlock का एक क्लासिक स्रोत हैं।
- स्थिति एक डेटाबेस या दूसरी प्रक्रिया में रहती है। एक in-process monitor दूसरा instance चलाते ही कुछ भी नहीं बचाता; ट्रांज़ैक्शन, [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/), या एक [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/) उपयोग करें।
- एक कॉलर जो object को ग़लत स्थिति में पाता है उसे प्रतीक्षा करने के बजाय हार मान लेनी चाहिए। वह [बॉकिंग](../बॉकिंग/) है, जिसे केवल lock चाहिए, conditions नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कॉलरों को कोई locking कोड लिखे बिना thread सुरक्षा मिलती है | एक समय में object के अंदर केवल एक कॉलर चलता है, स्वतंत्र ऑपरेशनों के लिए भी |
| condition variables कॉलरों को polling के बिना प्रतीक्षा करने देते हैं | ग़लत उपयोग आसान: `while` के बजाय `if` से प्रतीक्षा, ग़लत condition पर संकेत, संकेत देना भूलना |
| synchronous कॉल शैली; कोई futures या callbacks नहीं | धीमे काम के दौरान lock रखना सबको क्रमबद्ध करता है |
| तर्क करना सरल: जब भी lock मुक्त हो invariants सत्य रहते हैं | नेस्टेड monitor कॉलें deadlock कर सकती हैं |
| काम को दूसरे thread को सौंपने की तुलना में कम ओवरहेड | निष्पक्षता lock और scheduler पर निर्भर करती है; प्रतीक्षक भूखे रह सकते हैं |

केंद्रीय तनाव मोटी सुरक्षा और समवर्तिता के बीच है। पूरे object के चारों ओर एक lock सहीपन का तर्क आसान बनाता है, क्योंकि हर method एक सुसंगत स्थिति देखता है, लेकिन इसका मतलब है कि असंबंधित काम करने वाले दो कॉलर भी एक-दूसरे के लिए पंक्ति में लगते हैं। प्रति object एक lock से शुरू करें; इसे तभी बाँटें जब profiling विवाद दिखाए, और जब बाँटें, तो लिखें कि कौन सा lock किस field की रक्षा करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा एक लूप में फिर से जाँचें।** झूठे जागरण ([spurious wakeup](https://en.wikipedia.org/wiki/Spurious_wakeup) देखें) और खोई दौड़ें अधिकांश runtimes में `if (!ready) wait()` को एक bug बनाती हैं।
- **lock रखते हुए, स्थिति बदलने के बाद संकेत दें।** बदलाव से पहले, या lock के बाहर संकेत देना ऐसी खिड़कियाँ खोलता है जहाँ एक प्रतीक्षक जागता है, पुरानी स्थिति देखता है, और हमेशा के लिए वापस सो जाता है।
- **जब ठीक एक प्रतीक्षक आगे बढ़ सकता है तो `signal` को प्राथमिकता दें,** और `broadcast` तब जब बदलाव कई को आगे बढ़ने दे या जब अलग प्रतीक्षक एक ही condition पर अलग predicates की प्रतीक्षा करते हों।
- **lock रखते हुए अज्ञात कोड को कॉल न करें।** एक listener callback जो monitor में वापस कॉल करता है एक non-reentrant lock के साथ deadlock करेगा और एक reentrant lock के साथ invariants को दूषित करेगा। [थ्रेड-सेफ़ इंटरफ़ेस](../थ्रेड-सेफ़-इंटरफ़ेस/) पैटर्न स्व-deadlock से बचने के लिए locked public methods को unlocked आंतरिक methods से अलग करता है।
- **JavaScript में,** lock केवल `await` के पार मायने रखता है। अगर एक method में स्थिति पढ़ने और लिखने के बीच कोई `await` नहीं, तो वह event loop पर पहले से परमाणु है।
- **सोची-समझी interleavings के साथ टेस्ट करें।** दौड़ खिड़कियों को चौड़ा करने के लिए एक धीमा `AuditLog` डालें, और हज़ारों यादृच्छिक runs के बाद invariants (कोई dock दो बार नहीं सौंपा गया) assert करें।

## ज्ञात उपयोग

- जावा हर object में monitors बनाता है: `synchronized` methods object का आंतरिक lock लेते हैं, और `wait`, `notify`, और `notifyAll` उसकी अकेली condition पर कार्य करते हैं। `Condition` के साथ `java.util.concurrent.locks.ReentrantLock` कई नामित conditions देता है।
- सी-शार्प `lock` कथन और `Wait`, `Pulse`, और `PulseAll` के साथ `System.Threading.Monitor` class देता है।
- पॉज़िक्स threads `pthread_mutex_t` और `pthread_cond_t` देते हैं, C और C++ में मॉनिटर ऑब्जेक्ट्स के निर्माण खंड।
- कॉन्करेंट पास्कल, पर ब्रिंच हैन्सन द्वारा डिज़ाइन, monitors को एक अंतर्निहित निर्माण के रूप में रखने वाली पहली भाषा थी।
- गो का `sync.Cond` के साथ `sync.Mutex`, और पाइथन का `threading.Condition`, उसी मॉडल का पालन करते हैं।

## संबंधित पैटर्न

- [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/): asynchronous विकल्प; object कॉलों को एक lock के तहत कॉलर के thread पर चलाने के बजाय अपने thread पर चलाता है और futures लौटाता है।
- [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/): सुनिश्चित करता है कि monitor lock हर निकास पथ पर छोड़ा जाए।
- [थ्रेड-सेफ़ इंटरफ़ेस](../थ्रेड-सेफ़-इंटरफ़ेस/): monitor methods के एक-दूसरे को कॉल करने पर स्व-deadlock से बचाता है।
- [गार्डेड सस्पेंशन](../गार्डेड-सस्पेंशन/): एक monitor का “condition सत्य होने तक प्रतीक्षा करें” हिस्सा, अपने आप में एक पैटर्न के रूप में।
- [बॉकिंग](../बॉकिंग/): स्थिति ग़लत होने पर प्रतीक्षा करने के बजाय तुरंत लौटता है।
- [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/): एक सीमित buffer पाठ्यपुस्तकीय मॉनिटर ऑब्जेक्ट है।
- [रीड-राइट लॉक](../रीड-राइट-लॉक/): पाठकों के लिए एक-समय-में-एक-कॉलर नियम को शिथिल करता है।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> अध्याय 5 Monitor Object को कवर करता है।
- C. A. R. Hoare, “Monitors: An Operating System Structuring Concept”, *Communications of the ACM* 17(10), 1974। <https://doi.org/10.1145/355620.361161>
- Per Brinch Hansen, “The Programming Language Concurrent Pascal”, *IEEE Transactions on Software Engineering* SE-1(2), 1975।
- Butler W. Lampson और David D. Redell, “Experience with Processes and Monitors in Mesa”, *Communications of the ACM* 23(2), 1980।
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, अध्याय 14, “Building Custom Synchronizers”। <https://jcip.net/>
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, दूसरा संस्करण, Addison-Wesley, 1999।
- Wikipedia, “Monitor (synchronization)”। <https://en.wikipedia.org/wiki/Monitor_(synchronization)>
