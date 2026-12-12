---
title: रिएक्टिव सिस्टम
slug: रिएक्टिव-सिस्टम
category: architecture
kind: pattern
summary: ऐसे कंपोनेंट से सिस्टम बनाएँ जो एसिंक्रोनस संदेशों से संवाद करते हैं, ताकि पूरा सिस्टम लचीला, इलास्टिक और संदेश-संचालित होकर लोड और विफलता के तहत प्रतिक्रियाशील रहे।
aliases:
  - रिएक्टिव सिस्टम
  - रिएक्टिव आर्किटेक्चर
  - Reactive architecture
  - Reactive Manifesto
tags:
  - distributed-systems
  - resilience
  - scalability
  - messaging
related:
  - एक्टर-मॉडल
  - बैकप्रेशर
  - सुपरवाइज़र-ट्री
  - लेट-इट-क्रैश
  - बल्कहेड
  - सर्किट-ब्रेकर
  - इवेंट-ड्रिवन-आर्किटेक्चर
  - क्यू-आधारित-लोड-लेवलिंग
---
# रिएक्टिव सिस्टम

## सारांश

एक रिएक्टिव सिस्टम एक ऐसा आर्किटेक्चर है जिसके कंपोनेंट केवल एसिंक्रोनस संदेशों के ज़रिए बात करते हैं, अपनी विफलताओं को सीमित रखते हैं, और लोड बदलने पर क्षमता जोड़ते या हटाते हैं, ताकि पूरा सिस्टम उपयोगकर्ताओं को तुरंत उत्तर देता रहे। Reactive Manifesto चार गुणों का नाम देता है: responsive, resilient, elastic, और message-driven। संदेश भेजना साधन है, इलास्टिसिटी और लचीलापन रूप हैं, और प्रतिक्रियाशीलता वह मूल्य है जो उपयोगकर्ता देखता है।

## अन्य नाम

रिएक्टिव आर्किटेक्चर। इस शैली को अक्सर उसके संस्थापक दस्तावेज़, Reactive Manifesto, के नाम से संदर्भित किया जाता है।

## उद्देश्य

एक सिस्टम को प्रतिक्रियाशील रखें, यानी वह एक सीमित समय में उत्तर दे, तब भी जब उसके हिस्से विफल हों और जब लोड तेज़ी से बढ़े या घटे, हर कंपोनेंट को अलग, एसिंक्रोनस, पर्यवेक्षित, और अपने कॉलर पर वापस दबाव डालने में सक्षम डिज़ाइन करके।

## समस्या

एक पेमेंट प्लेटफ़ॉर्म ऑनलाइन दुकानों के लिए कार्ड ट्रांज़ैक्शन अधिकृत करता है। इसे सामान्य सिंक्रोनस शैली में बनाया गया था: हर आने वाली HTTP रिक्वेस्ट एक थ्रेड लेती है, धोखाधड़ी सर्विस को कॉल करती है, कार्ड नेटवर्क गेटवे को कॉल करती है, डेटाबेस में लिखती है, और लौटती है। सामान्य लोड के तहत, यह 150 मिलीसेकंड में उत्तर देता है।

एक बड़ी सेल की पहली शाम, ट्रैफ़िक तिगुना हो जाता है। हर व्यापारी द्वारा साझा किया गया कार्ड नेटवर्क गेटवे हर कॉल पर 80 मिलीसेकंड से दो सेकंड तक धीमा हो जाता है। हर रिक्वेस्ट थ्रेड अब दो सेकंड प्रतीक्षा करता है, थ्रेड पूल भर जाता है, रिक्वेस्ट उसके सामने क्यू में लगती हैं, और क्यू बिना सीमा के बढ़ती है। विलंब दुकानों के 10-सेकंड टाइमआउट से ऊपर चढ़ता है, इसलिए दुकानें फिर से कोशिश करती हैं, जो और लोड जोड़ता है। धोखाधड़ी सर्विस, जो ठीक थी, भी टाइमआउट होने लगती है, क्योंकि उसके कॉलर सब अटके हैं। ऑटोस्केलिंग इंस्टेंस जोड़ता है, लेकिन हर नया इंस्टेंस भी उसी धीमे गेटवे पर अटकता है और ढेर में शामिल हो जाता है। एक वर्कर प्रोसेस असीमित क्यू से एक out-of-memory त्रुटि का शिकार होता है और 4,000 चल रही रिक्वेस्ट को अपने साथ गिरा देता है।

यहाँ कुछ भी एक विचित्र बग नहीं। सिस्टम तब काम करने के लिए डिज़ाइन किया गया था जब सब कुछ तेज़ और स्वस्थ हो, और उसकी सिंक्रोनस, कसकर जुड़ी, असीमित संरचना ने एक धीमी निर्भरता को एक प्लेटफ़ॉर्म-व्यापी आउटेज में बदल दिया।

## संदर्भ और प्रभावी कारक

- **उपयोगकर्ता प्रतिक्रियाशीलता से आँकते हैं।** एक धीमा उत्तर अक्सर एक तेज़, ईमानदार “थोड़ी देर में फिर कोशिश करें” से बुरा है।
- **विफलता सामान्य है।** नेटवर्क विभाजित होते हैं, निर्भरताएँ धीमी होती हैं, प्रोसेस क्रैश होते हैं। इसके विपरीत मानने वाला डिज़ाइन बुरी तरह विफल होता है।
- **लोड असमान है।** सेल, बैच जॉब, और वायरल क्षण औसत से कई गुना उछाल पैदा करते हैं।
- **ब्लॉक करना संसाधन बाँध देता है।** प्रतीक्षा करते समय रखे थ्रेड, कनेक्शन, और मेमोरी किसी और की सेवा नहीं कर सकते।
- **असीमित क्यू ओवरलोड छिपाती हैं** जब तक मेमोरी ख़त्म न हो, और फिर सब एक साथ विफल होती हैं।
- **एसिंक्रोनी प्रोग्राम और डीबग करने में कठिन है** सीधी-रेखा कॉल से, और संदेश क्रम, डिलीवरी, और ट्रेसिंग सभी को जानबूझकर डिज़ाइन चाहिए।

## समाधान

Jonas Bonér, Dave Farley, Roland Kuhn, और Martin Thompson द्वारा 2014 में प्रकाशित Reactive Manifesto चार गुणों का वर्णन करता है जो एक-दूसरे को मज़बूत करते हैं:

- **Responsive (प्रतिक्रियाशील)।** सिस्टम जब भी संभव हो, सुसंगत विलंब सीमाओं के साथ, समय पर प्रतिक्रिया देता है। यह लक्ष्य है।
- **Resilient (लचीला)।** सिस्टम विफलता के सामने प्रतिक्रियाशील रहता है। विफलताएँ कंपोनेंट के भीतर सीमित होती हैं, एक-दूसरे से अलग, और कॉलर के बजाय पर्यवेक्षकों द्वारा ठीक की जाती हैं।
- **Elastic (इलास्टिक)।** सिस्टम संसाधन जोड़कर और हटाकर बदलते लोड के तहत प्रतिक्रियाशील रहता है, जिसके लिए ज़रूरी है कि कंपोनेंट में कोई केंद्रीय बाधा न हो और उनकी प्रतिकृति बन सके।
- **Message-driven (संदेश-संचालित)।** कंपोनेंट एसिंक्रोनस [message passing](https://en.wikipedia.org/wiki/Message_passing) के ज़रिए परस्पर क्रिया करते हैं। यह ढीली कपलिंग, स्थान पारदर्शिता, अलगाव, और संदेश क्यू का अवलोकन और सीमित करके [बैकप्रेशर](../बैकप्रेशर/) लागू करने की क्षमता देता है।

व्यवहार में, प्रतिभागी ये हैं:

- **कंपोनेंट** (अक्सर actors या सर्विस) जो अपनी स्टेट के मालिक हैं और एक सीमित mailbox से एक समय में एक संदेश प्रोसेस करते हैं, जैसा [एक्टर मॉडल](../एक्टर-मॉडल/) में।
- **सीमित mailboxes या क्यू** जो ओवरलोड को दृश्यमान बनाते हैं और एक कंपोनेंट को आने वाला काम अस्वीकार करने या धीमा करने देते हैं।
- **पर्यवेक्षक** जो कंपोनेंट पर नज़र रखते हैं और विफल होने पर उन्हें एक ज्ञात अच्छी स्टेट में फिर से शुरू करते हैं, [लेट इट क्रैश](../लेट-इट-क्रैश/) का पालन करते हुए और एक [सुपरवाइज़र ट्री](../सुपरवाइज़र-ट्री/) में व्यवस्थित।
- **टाइमआउट और fail-fast प्रतिक्रियाएँ**, ताकि हर रिक्वेस्ट या तो समय पर पूरी हो या एक स्पष्ट उत्तर पाए।
- **इलास्टिक पूल** प्रतिकृत वर्कर के जो क्यू गहराई के साथ बढ़ते और सिकुड़ते हैं।

रिएक्टिव सिस्टम को [reactive programming](https://en.wikipedia.org/wiki/Reactive_programming) से भ्रमित न करें। रिएक्टिव प्रोग्रामिंग एसिंक्रोनस डेटा स्ट्रीम के साथ कोड लिखने की एक शैली है, जैसे RxJS या Project Reactor में। यह एक कंपोनेंट के *अंदर* एक उपयोगी टूल है, लेकिन observables से लिखी एक अकेली सर्विस एक रिएक्टिव सिस्टम नहीं है अगर उसमें असीमित बफ़र, कोई पर्यवेक्षण नहीं, और एक साझा डेटाबेस है जिस पर सब कुछ अटकता है। एक रिएक्टिव सिस्टम [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/) से भी अधिक विशिष्ट है: इवेंट एक प्रकार के संदेश हैं, लेकिन रिएक्टिव डिज़ाइन सीमित संसाधनों, विफलता नियंत्रण, और इलास्टिसिटी के बारे में स्पष्ट माँगें जोड़ता है।

## संरचना

```mermaid
flowchart LR
    Client -->|request| Edge[Edge: timeout, admission]
    Edge -->|message| MB[[Bounded mailbox]]
    MB --> W1[Worker 1]
    MB --> W2[Worker 2]
    MB -.->|scale out on depth| W3[Worker n]
    SUP[Supervisor] -. restarts .-> W1
    SUP -. restarts .-> W2
    W1 --> GW[Card gateway, behind circuit breaker]
    W2 --> GW
    Edge -->|full: reject fast| Client
```

किनारा हर रिक्वेस्ट को एक समय सीमा वाले संदेश में बदलता है और उसे एक सीमित mailbox को पेश करता है। अगर mailbox भरा है, तो किनारा तुरंत एक स्पष्ट “व्यस्त” प्रतिक्रिया के साथ अस्वीकार करता है, जो क्लाइंट तक पहुँचता backpressure है। वर्कर संदेश लेते हैं, उन्हें प्रोसेस करते हैं, और एसिंक्रोनस रूप से उत्तर देते हैं। जब mailbox गहरा होता है, तो पूल एक सीमा तक वर्कर जोड़ता है; जब वह ख़ाली होता है, तो अतिरिक्त वर्कर सेवानिवृत्त होते हैं। एक पर्यवेक्षक क्रैश होने वाले किसी भी वर्कर को बदल देता है, ताकि एक ख़राब संदेश या एक दूषित कनेक्शन बाकी को ज़हरीला न करे। धीमी निर्भरता को कॉल एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) के पीछे बैठते हैं, ताकि एक विफल गेटवे ढेर लगी प्रतीक्षाओं के बजाय तेज़, स्पष्ट विफलताएँ पैदा करे।

## उदाहरण

यह कंपोनेंट चारों गुणों को एक प्रोसेस में एक साथ लाता है: backpressure के लिए एक सीमित mailbox, प्रतिक्रियाशीलता के लिए हर-संदेश समय सीमाएँ, एक इलास्टिक वर्कर पूल, और पर्यवेक्षित वर्कर जो एक क्रैश के बाद बदले जाते हैं। एक प्रोडक्शन सिस्टम में हर टुकड़ा आमतौर पर Akka या Erlang/OTP जैसे रनटाइम से, या एक संदेश ब्रोकर और एक ऑटोस्केलर जैसे इन्फ्रास्ट्रक्चर से आएगा; कोड का आकार वही रहता है।

```typescript
export class OverloadedError extends Error {}
export class DeadlineExceededError extends Error {}
export class EscalatedError extends Error {}

interface Envelope<T, R> {
  message: T;
  deadline: number;
  resolve: (result: R) => void;
  reject: (error: Error) => void;
}

interface Worker<T, R> {
  handle(message: T): Promise<R>;
}

interface ComponentOptions<T, R> {
  name: string;
  mailboxCapacity: number;
  minWorkers: number;
  maxWorkers: number;
  maxRestartsPerMinute: number;
  createWorker: () => Worker<T, R>; // a fresh worker has clean state
  onEscalate: (name: string, error: Error) => void;
}

export class ReactiveComponent<T, R> {
  private readonly mailbox: Envelope<T, R>[] = [];
  private readonly idle: Array<() => void> = [];
  private liveWorkers = 0;
  private restarts: number[] = [];
  private escalated = false;

  constructor(private readonly options: ComponentOptions<T, R>) {
    for (let i = 0; i < options.minWorkers; i++) this.spawn();
  }

  ask(message: T, timeoutMs: number): Promise<R> {
    if (this.escalated) return Promise.reject(new EscalatedError(`${this.options.name} is down`));
    if (this.mailbox.length >= this.options.mailboxCapacity) {
      return Promise.reject(new OverloadedError(`${this.options.name} is busy`)); // backpressure
    }
    return new Promise<R>((resolve, reject) => {
      const timer = setTimeout(() => reject(new DeadlineExceededError(`${this.options.name} timed out`)), timeoutMs);
      this.mailbox.push({
        message,
        deadline: Date.now() + timeoutMs,
        resolve: (r) => { clearTimeout(timer); resolve(r); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      if (this.mailbox.length > this.liveWorkers && this.liveWorkers < this.options.maxWorkers) this.spawn();
      this.idle.shift()?.();
    });
  }

  private spawn(): void {
    this.liveWorkers++;
    void this.run(this.options.createWorker());
  }

  private async run(initialWorker: Worker<T, R>): Promise<void> {
    let worker = initialWorker;
    for (;;) {
      const envelope = this.mailbox.shift();
      if (!envelope) {
        if (this.liveWorkers > this.options.minWorkers) { this.liveWorkers--; return; } // scale in
        await new Promise<void>((wake) => this.idle.push(wake));
        continue;
      }
      if (Date.now() > envelope.deadline) continue; // the caller has given up; skip the work
      try {
        envelope.resolve(await worker.handle(envelope.message));
      } catch (error) {
        const failure = error instanceof Error ? error : new Error(String(error));
        envelope.reject(failure);
        if (!this.recordRestart()) { this.escalate(failure); return; }
        worker = this.options.createWorker(); // let it crash: replace, do not repair
      }
    }
  }

  private recordRestart(): boolean {
    const now = Date.now();
    this.restarts = this.restarts.filter((t) => now - t < 60_000);
    this.restarts.push(now);
    return this.restarts.length <= this.options.maxRestartsPerMinute;
  }

  private escalate(error: Error): void {
    this.escalated = true;
    for (const envelope of this.mailbox.splice(0)) envelope.reject(new EscalatedError(error.message));
    this.options.onEscalate(this.options.name, error);
  }
}
```

यहाँ यह कार्ड प्राधिकरण की रक्षा कर रहा है। HTTP परत कंपोनेंट की स्पष्ट विफलताओं को तेज़, ईमानदार प्रतिक्रियाओं में बदलती है, ताकि दुकानों को लटकने के बजाय मिलीसेकंड में `Retry-After` के साथ एक `503` मिले।

```typescript
interface AuthorizationRequest { merchantId: string; paymentId: string; amountCents: number; cardToken: string }
interface AuthorizationResult { paymentId: string; approved: boolean; authCode?: string }

declare function connectToCardGateway(): {
  authorize(req: AuthorizationRequest): Promise<AuthorizationResult>;
};
declare function alertOnCall(message: string): void;

const authorizer = new ReactiveComponent<AuthorizationRequest, AuthorizationResult>({
  name: "card-authorizer",
  mailboxCapacity: 500,
  minWorkers: 4,
  maxWorkers: 32,
  maxRestartsPerMinute: 20,
  createWorker: () => {
    const gateway = connectToCardGateway(); // each worker owns its connection
    return { handle: (req) => gateway.authorize(req) };
  },
  onEscalate: (name, error) => alertOnCall(`${name} escalated: ${error.message}`),
});

async function handleAuthorize(req: AuthorizationRequest): Promise<{ status: number; body: unknown; headers?: Record<string, string> }> {
  try {
    return { status: 200, body: await authorizer.ask(req, 3_000) };
  } catch (error) {
    if (error instanceof OverloadedError) return { status: 503, body: { error: "busy" }, headers: { "retry-after": "1" } };
    if (error instanceof DeadlineExceededError) return { status: 504, body: { error: "timeout", paymentId: req.paymentId } };
    if (error instanceof EscalatedError) return { status: 503, body: { error: "unavailable" }, headers: { "retry-after": "30" } };
    return { status: 502, body: { error: "gateway error" } };
  }
}
```

इसकी तुलना समस्या परिदृश्य से करें। mailbox सीमित है, इसलिए ओवरलोड मेमोरी समाप्ति के बजाय तेज़ अस्वीकृतियाँ पैदा करता है। हर रिक्वेस्ट की एक समय सीमा है, और उन कॉलरों का काम छोड़ दिया जाता है जो पहले ही हार मान चुके हैं। पूल लोड के तहत 32 वर्कर की ओर बढ़ता है और वापस 4 तक सिकुड़ता है। जिस वर्कर का कनेक्शन टूटता है उसे मरम्मत के बजाय बदल दिया जाता है, और अगर प्रतिस्थापन विफल होते रहें, तो कंपोनेंट छटपटाने के बजाय काम स्वीकार करना बंद करता है और एक इंसान तक बढ़ाता है। एक बेड़े में, वही विचार ब्रोकर-समर्थित क्यू, उपभोक्ता ऑटोस्केलिंग, और विफल कंटेनर फिर से शुरू करने वाले ऑर्केस्ट्रेटर के रूप में दिखते हैं।

## कब उपयोग करें

- ऐसी सर्विस जिन्हें अप्रत्याशित उछालों के तहत प्रतिक्रियाशील रहना होगा, जैसे पेमेंट, टिकटिंग, मैसेजिंग, गेमिंग, और IoT इनजेस्चन।
- कई धीमी या अविश्वसनीय निर्भरताओं वाले सिस्टम, जहाँ उन पर ब्लॉक करना थ्रेड और कनेक्शन समाप्त कर देगा।
- उच्च-समवर्तिता वर्कलोड जहाँ हर रिक्वेस्ट के लिए एक थ्रेड बहुत महँगा है।
- ऐसे प्लेटफ़ॉर्म जिन्हें रिक्वेस्ट रास्ते में एक केंद्रीय समन्वयक के बिना कई मशीनों में बाहर स्केल करना है।
- लंबे समय तक चलने वाले सिस्टम जहाँ स्व-उपचार (पर्यवेक्षित पुनरारंभ, स्वचालित failover) मानवीय हस्तक्षेप से सस्ता है।

## कब उपयोग न करें

- छोटे, कम-ट्रैफ़िक आंतरिक टूल जहाँ एक सरल सिंक्रोनस डिज़ाइन बनाने, पढ़ने और डीबग करने में आसान है।
- ऐसे वर्कफ़्लो जिन्हें वास्तव में एक ट्रांज़ैक्शन में कई कंपोनेंट में मज़बूत, तत्काल संगति चाहिए।
- एसिंक्रोनस सिस्टम के लिए टूलिंग के बिना टीमें: वितरित ट्रेसिंग, correlation ids, और क्यू निगरानी। इनके बिना, विफलताएँ रहस्य बन जाती हैं।
- एक सर्विस में एक रिएक्टिव प्रोग्रामिंग लाइब्रेरी अपनाने के लेबल के रूप में। लाइब्रेरी आपको सीमित संसाधन, पर्यवेक्षण, या इलास्टिसिटी नहीं देती।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लोड और आंशिक विफलता के तहत अनुमानित विलंब | एसिंक्रोनस कोड और संदेश प्रवाह का अनुसरण और डीबग करना कठिन है |
| विफलताएँ सीमित और पर्यवेक्षकों द्वारा ठीक की जाती हैं | अधिक चलते हिस्से: mailboxes, पर्यवेक्षक, ब्रोकर, ऑटोस्केलर |
| backpressure ओवरलोड को स्पष्ट और सहने योग्य बनाता है | कॉलरों को अस्वीकृति और टाइमआउट को सामान्य परिणामों के रूप में संभालना होगा |
| साझा बाधाओं के बिना, प्रतिकृतियाँ जोड़कर बाहर स्केल करता है | कंपोनेंट के बीच eventual consistency सामान्य है |
| ढीली कपलिंग स्वतंत्र डिप्लॉयमेंट और स्थान पारदर्शिता की अनुमति देती है | क्रम, डुप्लिकेट डिलीवरी, और idempotency को जानबूझकर डिज़ाइन चाहिए |

केंद्रीय तनाव तनाव के तहत अनुमानित व्यवहार और सामान्य परिस्थितियों में सरलता के बीच है। एक सिंक्रोनस डिज़ाइन एक शांत दिन पर आसान है और एक व्यस्त दिन पर बुरी तरह विफल होता है; एक रिएक्टिव डिज़ाइन आपसे ओवरलोड, विफलता, और देरी को हर जगह सामान्य इनपुट के रूप में मानने को कहता है, जो हर फ़ीचर पर प्रयास लेता है। निवेश वहाँ फल देता है जहाँ लोड उछाल और निर्भरता विफलताएँ वास्तविक और बार-बार हैं, और प्रयास पहले मूल बातों में जाना चाहिए: सीमित क्यू, टाइमआउट, और स्पष्ट अस्वीकृति।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सब कुछ सीमित करें।** mailboxes, क्यू, कनेक्शन पूल, और retry बजट सभी को सीमाएँ चाहिए। एक असीमित बफ़र केवल विफलता को टालता है और उसे बदतर बनाता है।
- **हर संदेश को एक समय सीमा दें** और उसे डाउनस्ट्रीम प्रसारित करें, ताकि कंपोनेंट उन रिक्वेस्ट पर काम करना बंद करें जिनकी कोई प्रतीक्षा नहीं कर रहा।
- **मौन धीमेपन के बजाय स्पष्ट अस्वीकृति को प्राथमिकता दें।** `Retry-After` के साथ एक त्वरित `503` क्लाइंट को पीछे हटने देता है; [लोड शेडिंग](../लोड-शेडिंग/) देखें।
- **पर्यवेक्षण करें, सब कुछ catch न करें।** एक कंपोनेंट को विफल होने दें, और उसके पर्यवेक्षक को एक पुनरारंभ बजट के साथ उसे एक स्वच्छ स्टेट में फिर से शुरू करने दें। बजट ख़त्म होने पर आगे बढ़ाएँ।
- **संसाधनों को अलग करें** [बल्कहेड](../बल्कहेड/) के साथ ताकि एक धीमी निर्भरता हर वर्कर का उपभोग न कर सके।
- **क्यू से उछालों को सुचारू करें** जहाँ काम एसिंक्रोनस हो सकता है, जैसा [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) में।
- **संदेशों में ट्रेस करें।** हर संदेश में correlation ids ले जाएँ और वितरित ट्रेसिंग उपयोग करें, वरना डीबगिंग अनुमान होगी।
- **विफलता के तहत टेस्ट करें।** टेस्ट और staging में विलंब और क्रैश डालें, और देखें कि विलंब सीमाएँ बनी रहती हैं।

## ज्ञात उपयोग

- Erlang/OTP, टेलीकॉम स्विच और मैसेजिंग सिस्टम में उपयोग किया जाता है, पर्यवेक्षण, अलग प्रोसेस, और संदेश भेजने को मूर्त रूप देता है।
- Akka (Scala और Java) actors, पर्यवेक्षण, क्लस्टरिंग, और Akka Streams देता है, जो backpressure के लिए Reactive Streams विनिर्देश लागू करता है।
- Reactive Streams विनिर्देश ने JVM के लिए non-blocking backpressure के साथ एसिंक्रोनस स्ट्रीम प्रोसेसिंग को मानकीकृत किया, और Java 9 में `java.util.concurrent.Flow` के रूप में अपनाया गया।
- Project Reactor और Spring WebFlux, और Vert.x, JVM पर रिएक्टिव सर्विस बनाने के लिए non-blocking रनटाइम देते हैं।

## संबंधित पैटर्न

- [एक्टर मॉडल](../एक्टर-मॉडल/): कई रिएक्टिव रनटाइम के पीछे का गणनात्मक मॉडल, अलग स्टेट और mailboxes के साथ।
- [बैकप्रेशर](../बैकप्रेशर/): उपभोक्ता उत्पादकों को धीमा होने का संकेत कैसे देते हैं; संदेश-संचालित सिस्टम के लिए आवश्यक।
- [सुपरवाइज़र ट्री](../सुपरवाइज़र-ट्री/): पदानुक्रमित पर्यवेक्षण जो लचीलेपन को संरचित करता है।
- [लेट इट क्रैश](../लेट-इट-क्रैश/): रक्षात्मक मरम्मत के बजाय एक स्वच्छ स्टेट में फिर से शुरू करने का दर्शन।
- [बल्कहेड](../बल्कहेड/): संसाधनों को अलग करता है ताकि विफलताएँ सीमित रहें।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): एक विफल निर्भरता को तेज़, स्पष्ट विफलताओं में बदलता है।
- [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/): इवेंट पर बनी एक व्यापक शैली; रिएक्टिव सिस्टम सीमित संसाधन, पर्यवेक्षण, और इलास्टिसिटी जोड़ते हैं।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): उत्पादकों और उपभोक्ताओं के बीच एक क्यू से उछालों को सोखता है।

## संदर्भ और आगे पढ़ने के लिए

- Jonas Bonér, Dave Farley, Roland Kuhn और Martin Thompson, “The Reactive Manifesto”, संस्करण 2.0, 2014। <https://www.reactivemanifesto.org/>
- Roland Kuhn, Brian Hanafee और Jamie Allen, *Reactive Design Patterns*, Manning, 2017। <https://www.manning.com/books/reactive-design-patterns>
- Reactive Streams विनिर्देश। <https://www.reactive-streams.org/>
- Joe Armstrong, “Making reliable distributed systems in the presence of software errors”, PhD शोध प्रबंध, Royal Institute of Technology (KTH), Stockholm, 2003। Erlang में “let it crash” दृष्टिकोण का मूल।
- Akka दस्तावेज़ीकरण। <https://akka.io/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। स्थिरता पैटर्न जिन पर रिएक्टिव सिस्टम निर्भर हैं।
- Wikipedia, “Reactive programming”, अलग प्रोग्रामिंग-शैली अर्थ के लिए। <https://en.wikipedia.org/wiki/Reactive_programming>
