---
title: गार्डेड सस्पेंशन
slug: गार्डेड-सस्पेंशन
category: concurrency
kind: pattern
summary: एक कॉलर जिसे एक पूर्व-शर्त सत्य होने की ज़रूरत है तब तक निलंबित रहता है जब तक कोई दूसरा पक्ष उसे सत्य न बना दे, फिर उसे फिर से जाँचकर आगे बढ़ता है, विफल होने या घूमने के बजाय।
aliases:
  - गार्डेड सस्पेंशन
  - संरक्षित निलंबन
  - संरक्षित प्रतीक्षा
  - संरक्षित मेथड
  - Guarded Suspension
  - Guarded Wait
  - Guarded Method
tags:
  - concurrency
  - state-dependence
  - condition-variable
  - synchronization
related:
  - बॉकिंग
  - मॉनिटर-ऑब्जेक्ट
  - प्रोड्यूसर-कंज़्यूमर
  - फ़्यूचर-और-प्रॉमिस
  - टाइमआउट
  - पोलिंग-कंज़्यूमर
  - स्टेट-वॉच
  - एसिंक्रोनस-रिक्वेस्ट-रिप्लाई
---
# गार्डेड सस्पेंशन

## सारांश

संरक्षित निलंबन एक method को उसकी पूर्व-शर्त की प्रतीक्षा कराता है। method एक guard शर्त जाँचता है; अगर guard असत्य है, तो कॉलर निलंबित होता है (घूमता नहीं, विफल नहीं होता) जब तक कोई दूसरी गतिविधि स्थिति न बदले और एक सूचना न भेजे। जागा कॉलर guard फिर से जाँचता है और तभी आगे बढ़ता है जब वह सत्य हो। यह हर blocking कतार, हर condition variable, और हर “तैयार होने तक प्रतीक्षा करें” कॉल के पीछे का पैटर्न है जो आपने उपयोग की है।

## अन्य नाम

संरक्षित प्रतीक्षा (Guarded Wait), संरक्षित मेथड (Guarded Method)। डग ली की *Concurrent Programming in Java* इस पर guarded methods और guarded waits के तहत चर्चा करती है। अंतर्निहित तंत्र एक [condition variable](https://en.wikipedia.org/wiki/Condition_variable) है, जैसा एक [monitor](https://en.wikipedia.org/wiki/Monitor_(synchronization)) देता है।

## उद्देश्य

एक ऐसे ऑपरेशन को जो वर्तमान स्थिति में आगे नहीं बढ़ सकता, स्थिति बदलने तक कुशलता से प्रतीक्षा करने दें, जबकि गारंटी देते हुए कि वह केवल तब आगे बढ़े जब उसकी पूर्व-शर्त उस क्षण वास्तव में सत्य हो जब वह कार्य करता है।

## समस्या

एक checkout पृष्ठ एक card भुगतान जमा करता है। भुगतान प्रदाता अधिकांश भुगतानों की asynchronously पुष्टि करता है: आपका सर्वर charge request के एक-दो सेकंड बाद एक “authorized” या “declined” webhook प्राप्त करता है। product टीम चाहती है कि checkout request अंतिम स्थिति के लिए थोड़ी देर प्रतीक्षा करे, ताकि अधिकांश ग्राहक अगली screen पर “हम आपका भुगतान संसाधित कर रहे हैं” के बजाय “भुगतान की पुष्टि हुई” देखें।

पहला कार्यान्वयन poll करता है: हर 200 milliseconds, एक map से स्थिति पढ़ें, और अगर वह अंतिम है तो लौटें। यह काम करता है, लेकिन हर प्रतीक्षारत checkout timer callbacks और डेटाबेस reads जलाता है, response आवश्यकता से 200 milliseconds तक धीमा है, और एक व्यस्त दिन पर हज़ारों loops अपरिवर्तित डेटा पर घूमते हैं। वह उसमें एक sleep के साथ [busy waiting](https://en.wikipedia.org/wiki/Busy_waiting) है।

दूसरा कार्यान्वयन प्रति भुगतान एक अकेला callback संग्रहीत करता है और उसे webhook से कॉल करता है। अब एक ही भुगतान पर प्रतीक्षा करने वाले दो browser tabs एक-दूसरे का callback अधिलेखित करते हैं, request के प्रतीक्षा शुरू करने से पहले आने वाला एक webhook खो जाता है, और कोई उस मामले को नहीं संभालता जहाँ webhook कभी नहीं आता।

आप जो चाहते हैं वह यह कहने का एक साफ़ तरीक़ा है “मुझे तब तक निलंबित करें जब तक इस भुगतान की स्थिति अंतिम न हो, या 10 सेकंड बीत न जाएँ”, webhook handler के यह कहने में सक्षम होने के साथ “कुछ बदला, प्रतीक्षकों को फिर से देखना चाहिए”।

## संदर्भ और प्रभावी कारक

- **पूर्व-शर्त किसी और पर निर्भर करती है।** एक और thread, request, या इवेंट अंततः स्थिति बदलेगा; प्रतीक्षारत कॉलर उसे स्वयं सत्य नहीं बना सकता।
- **तुरंत विफल होना अनुपयोगी है।** स्थिति के जल्द बदलने की अपेक्षा है, और कॉलर को परिणाम चाहिए। (अगर उसकी ज़रूरत नहीं, तो [बॉकिंग](../बॉकिंग/) देखें।)
- **घूमना संसाधन बर्बाद करता है** और polling अंतराल के बराबर latency जोड़ता है।
- **जागरण गारंटियाँ नहीं हैं।** एक सूचना का मतलब है “स्थिति बदली”, न कि “आपकी शर्त अब सत्य है”। दूसरे प्रतीक्षक ने बदलाव पहले उपभोग कर लिया हो सकता है, और कुछ प्लेटफ़ॉर्म [spurious wakeups](https://en.wikipedia.org/wiki/Spurious_wakeup) उत्पन्न करते हैं।
- **हमेशा प्रतीक्षा करना एक bug है।** हर प्रतीक्षा को एक सीमा चाहिए: एक timeout, एक रद्दीकरण संकेत, या दोनों।
- **जाँच और कार्य परमाणु होने चाहिए।** अगर “guard सत्य है” और “मैं उस पर कार्य करता हूँ” के बीच समय बीतता है, तो guard फिर से असत्य हो सकता है।

## समाधान

स्थिति-निर्भर methods को एक guard लूप में लपेटें जो एक condition से बँधा है जिसे दूसरे methods संकेत देते हैं:

1. स्थिति तक अनन्य पहुँच प्राप्त करें (threaded कोड में एक lock; JavaScript में, कोड का एक synchronous खंड)।
2. **जब तक** guard असत्य है, condition पर निलंबित रहें। निलंबन lock छोड़ता है ताकि दूसरे स्थिति बदल सकें।
3. जागने पर, guard का फिर से मूल्यांकन करें। अगर वह अभी भी असत्य है तो वापस लूप करें।
4. guard सत्य और अनन्य पहुँच अभी भी पकड़े हुए, कार्य करें।
5. कोई भी method जो स्थिति को इस तरह बदलता है जो किसी guard को सत्य बना सकता है, condition के प्रतीक्षकों को सूचित करता है।

प्रतिभागी हैं:

- **संरक्षित object**: साझा स्थिति और उस पर प्रतीक्षा करने वाले methods रखता है।
- **Guard**: स्थिति पर एक predicate (“भुगतान स्थिति अंतिम है”, “कतार ख़ाली नहीं है”)।
- **Condition**: प्रतीक्षा समूह जहाँ निलंबित कॉलर सूचित होने तक रुकते हैं।
- **स्थिति-बदलने वाले methods**: स्थिति अपडेट करते हैं और प्रतीक्षकों को सूचित करते हैं।

अकेला सबसे महत्वपूर्ण विवरण चरण 2 में शब्द *जब तक* है। इसके बजाय *अगर* उपयोग करना (एक बार जाँचें, एक बार प्रतीक्षा करें, फिर कार्य करें) क्लासिक संरक्षित निलंबन bug है, क्योंकि एक जागा कॉलर guard को फिर से असत्य पा सकता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Checkout request
    participant B as Payment status board
    participant W as Webhook handler
    C->>B: waitForFinal(pay_123, 10 s)
    B->>B: guard: status final? no
    Note over C,B: caller suspended, no polling
    W->>B: update(pay_123, pending_3ds)
    B-->>C: notify
    C->>B: re-check guard: still not final
    Note over C,B: suspended again
    W->>B: update(pay_123, authorized)
    B-->>C: notify
    C->>B: re-check guard: final
    B-->>C: return authorized
```

checkout request memory के अलावा कुछ भी उपभोग किए बिना निलंबित होता है। पहला webhook स्थिति बदलता है लेकिन एक अंतिम मान में नहीं, इसलिए जागा कॉलर फिर से जाँचकर फिर से निलंबित होता है। दूसरा webhook guard को सत्य बनाता है और कॉलर आगे बढ़ता है। अगर 10 सेकंड के भीतर कोई भी webhook नहीं आता, तो प्रतीक्षा इसके बजाय एक timeout के साथ समाप्त होती।

## उदाहरण

एक छोटी condition class guard लूप देती है। इसका `when` method कार्य को अंतिम guard जाँच के उसी turn में synchronously चलाता है, जो एक single-threaded event loop पर जाँच और कार्य को परमाणु बनाता है।

```typescript
export class GuardTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`guard not satisfied within ${timeoutMs} ms`);
    this.name = "GuardTimeoutError";
  }
}

export interface WaitOptions {
  timeoutMs: number;
  signal?: AbortSignal;
}

export class AsyncCondition {
  private readonly waiters = new Set<() => void>();

  /** Suspend until guard() is true, then run action() in the same synchronous step. */
  async when<T>(guard: () => boolean, action: () => T, options: WaitOptions): Promise<T> {
    const deadline = Date.now() + options.timeoutMs;
    while (!guard()) {
      options.signal?.throwIfAborted();
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new GuardTimeoutError(options.timeoutMs);
      await this.nextNotification(remaining, options.signal);
    }
    return action();
  }

  notifyAll(): void {
    const waking = [...this.waiters];
    this.waiters.clear();
    for (const wake of waking) wake();
  }

  private nextNotification(timeoutMs: number, signal?: AbortSignal): Promise<void> {
    return new Promise<void>((resolve) => {
      const wake = (): void => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", wake);
        this.waiters.delete(wake);
        resolve();
      };
      const timer = setTimeout(wake, timeoutMs);
      signal?.addEventListener("abort", wake, { once: true });
      this.waiters.add(wake);
    });
  }
}
```

भुगतान स्थिति बोर्ड सभी भुगतानों के लिए एक condition उपयोग करता है। webhooks स्थिति अपडेट करके सूचित करते हैं; checkout requests एक सीमा और आने वाले request से एक abort संकेत के साथ प्रतीक्षा करते हैं, ताकि tab बंद करने वाला ग्राहक प्रतीक्षा रोक दे।

```typescript
type PaymentStatus = "created" | "pending_3ds" | "authorized" | "declined" | "failed";
const FINAL: ReadonlySet<PaymentStatus> = new Set(["authorized", "declined", "failed"]);

export class PaymentStatusBoard {
  private readonly statuses = new Map<string, PaymentStatus>();
  private readonly changed = new AsyncCondition();

  update(paymentId: string, status: PaymentStatus): void {
    const previous = this.statuses.get(paymentId);
    if (previous && FINAL.has(previous)) return; // final states never regress
    this.statuses.set(paymentId, status);
    this.changed.notifyAll();
  }

  async waitForFinal(paymentId: string, options: WaitOptions): Promise<PaymentStatus> {
    return this.changed.when(
      () => FINAL.has(this.statuses.get(paymentId) ?? "created"),
      () => this.statuses.get(paymentId)!,
      options,
    );
  }
}

const board = new PaymentStatusBoard();

// Webhook handler: change state, notify.
export function onPaymentWebhook(event: { paymentId: string; status: PaymentStatus }): void {
  board.update(event.paymentId, event.status);
}

// Checkout handler: wait up to 10 s, then fall back to a "processing" page.
export async function confirmCheckout(paymentId: string, request: { signal: AbortSignal }) {
  try {
    const status = await board.waitForFinal(paymentId, { timeoutMs: 10_000, signal: request.signal });
    return status === "authorized"
      ? { page: "order-confirmed" }
      : { page: "payment-problem", status };
  } catch (error) {
    if (error instanceof GuardTimeoutError) return { page: "payment-processing" };
    throw error;
  }
}
```

checkout request के प्रतीक्षा शुरू करने से पहले आने वाला एक webhook खोता नहीं: guard पहले संग्रहीत स्थिति पढ़ता है और तुरंत लौटता है। एक ही भुगतान पर प्रतीक्षा करने वाले दो tabs दोनों जागते हैं। और कोई request अपनी समय-सीमा से अधिक प्रतीक्षा नहीं करता।

## कब उपयोग करें

- एक ऑपरेशन को एक पूर्व-शर्त चाहिए जिसे एक और गतिविधि जल्द स्थापित करेगी: डेटा आना, एक संसाधन मुक्त होना, एक state machine एक लक्ष्य स्थिति तक पहुँचना।
- कॉलर को वास्तव में हार मानने के बजाय परिणाम के साथ आगे बढ़ना है।
- आप एक synchronizer बना रहे हैं: एक blocking कतार, एक latch, एक सीमित संसाधन, एक “तैयार होने तक प्रतीक्षा करें” द्वार।
- स्थिति बदलाव उसी प्रक्रिया में होते हैं, इसलिए एक सीधी सूचना संभव है।
- आप हर प्रतीक्षा को एक timeout या रद्दीकरण से सीमित कर सकते हैं।

## कब उपयोग न करें

- कॉलर को प्रतीक्षा करने की ज़रूरत नहीं क्योंकि प्रगति में काम उसकी ज़रूरत को कवर करता है। [बॉकिंग](../बॉकिंग/) उपयोग करें।
- शर्त है “यह एक asynchronous परिणाम तैयार है”। एक [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/) एक एक-बार विशेषीकरण है जो उपयोग करने में सरल है।
- स्थिति एक दूसरी प्रक्रिया या सर्विस में रहती है और आपको सूचित नहीं कर सकती। अगर store watches का समर्थन करता है तो [स्टेट वॉच](../स्टेट-वॉच/) उपयोग करें, या backoff के साथ स्पष्ट polling; HTTP के पार, [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/) देखें।
- प्रतीक्षा एक दुर्लभ संसाधन रखेगी, जैसे एक डेटाबेस ट्रांज़ैक्शन, एक lock जिसकी दूसरे पक्षों को ज़रूरत है, या एक छोटे pool में एक thread। वहाँ निलंबित होना deadlock या pool भुखमरी को आमंत्रित करता है।
- प्रतीक्षा लंबी हो सकती है (मिनट या अधिक)। एक request को खुला रखने के बजाय काम को स्थायी करें और उसे एक इवेंट से फिर से शुरू करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| polling के विपरीत, प्रतीक्षा करते समय कोई CPU ख़र्च नहीं | हर प्रतीक्षा को एक timeout और रद्दीकरण पथ चाहिए, वरना वह हमेशा अटक सकती है |
| स्थिति बदलने पर कॉलर तुरंत फिर से शुरू होता है | छूटी या भूली सूचनाएँ मौन अटकाव पैदा करती हैं |
| प्रतीक्षा को object के अंदर समाहित करता है, इसलिए कॉलर एक सरल blocking कॉल देखते हैं | `notifyAll` हर प्रतीक्षक को जगाता है, जिनमें से अधिकांश फिर से जाँचकर फिर सो जाते हैं |
| guard फिर से जाँचे जाने पर समवर्ती प्रतीक्षकों के तहत सही | `while` के बजाय `if` से ग़लत लिखना आसान |
| कतारों, latches, और semaphores के लिए निर्माण खंड | प्रतीक्षारत कॉलर memory और, threaded कोड में, threads रखते हैं |

केंद्रीय तनाव कुशलता से प्रतीक्षा करने और सुरक्षित रूप से प्रतीक्षा करने के बीच है। निलंबन तभी कुशल है जब सूचनाएँ विश्वसनीय हों, और तभी सुरक्षित है जब हर प्रतीक्षक अपना guard फिर से जाँचे, एक समय-सीमा का सम्मान करे, और अंतिम जाँच के साथ परमाणु रूप से कार्य करे। उदाहरण में उपयोग की गई व्यापक सूचना (सबको जगाएँ, हर एक को फिर से जाँचने दें) फ़िज़ूल है जब कई प्रतीक्षक असंबंधित स्थिति देखते हैं, लेकिन इसे ग़लत करना कठिन है। लक्षित सूचनाएँ (प्रति key एक condition, या `notifyAll` के बजाय `notify`) सस्ती हैं और ग़लत प्रतीक्षक को या किसी को भी न जगाने का जोखिम प्रस्तुत करती हैं। व्यापक से शुरू करें, मापें, और तभी संकीर्ण करें जब जागरण लागत दिखे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा लूप करें।** guard को एक `while` लूप में जाँचें, कभी एक `if` में नहीं। Java का `Object.wait` और POSIX condition variables स्पष्ट रूप से झूठे जागरणों की अनुमति देते हैं।
- **अंतिम जाँच के साथ परमाणु रूप से कार्य करें।** threaded कोड में, lock पकड़े रहते कार्य करें। एक event loop पर, अंतिम guard जाँच और कार्य के बीच `await` न करें; इसीलिए उदाहरण का `when` कार्य को एक callback के रूप में लेता है। एक promise resolve करना और कॉलर के continuation में कार्य करना एक अंतराल छोड़ता है जिसमें एक और जागा प्रतीक्षक उसी स्थिति पर कार्य कर सकता है।
- **हर प्रासंगिक बदलाव के बाद सूचित करें।** कोई भी method जो किसी guard को सत्य बना सकता है उसे सूचित करना होगा। एक भूली सूचना अटकाव का सबसे सामान्य कारण है।
- **जब तक आप अन्यथा साबित न कर सकें `notifyAll` को प्राथमिकता दें।** अकेला `notify` तभी सुरक्षित है जब सभी प्रतीक्षक एक ही शर्त की प्रतीक्षा करें और उनमें से कोई भी एक प्रगति कर सके।
- **अलग guards के लिए अलग conditions।** Java का `Lock.newCondition()` और Python का `threading.Condition` आपको “भरा नहीं” और “ख़ाली नहीं” प्रतीक्षकों को अलग रखने देते हैं, जिस तरह सीमित कतारें उपभोक्ता इवेंट के लिए उत्पादकों को जगाने से बचती हैं।
- **प्रतीक्षकों की संख्या सीमित करें** अगर कई कॉलर एक ही object पर प्रतीक्षा कर सकते हैं; हर प्रतीक्षक memory और, threaded runtimes में, एक thread की लागत रखता है।
- **timeouts के लिए एक नक़ली घड़ी के साथ टेस्ट करें**, और पुनः-जाँच लॉजिक के लिए जान-बूझकर मिलाई गई सूचनाओं के साथ।

## ज्ञात उपयोग

- जावा का `Object.wait` और `notifyAll`, `Condition.await`, और हर `BlockingQueue` कार्यान्वयन।
- पाइथन का `threading.Condition.wait_for(predicate, timeout)`, जो guard लूप को library में ही बनाता है।
- पॉज़िक्स `pthread_cond_wait`, जिसका दस्तावेज़ीकरण कॉलरों से जागने के बाद predicate फिर से जाँचने की अपेक्षा करता है।
- डॉटनेट का `Monitor.Wait` और `Monitor.PulseAll`।
- गो का `sync.Cond`, जिसका दस्तावेज़ीकरण प्रतीक्षा को एक लूप के अंदर दिखाता है।

## संबंधित पैटर्न

- [बॉकिंग](../बॉकिंग/): वही guard, विपरीत प्रतिक्रिया: प्रतीक्षा करने के बजाय तुरंत लौटें।
- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): वह lock और condition variables देता है जिन्हें संरक्षित methods उपयोग करते हैं।
- [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/): एक सीमित buffer दो संरक्षित निलंबन है, उत्पादकों के लिए “भरा नहीं” और उपभोक्ताओं के लिए “ख़ाली नहीं”।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): “परिणाम उपलब्ध है” पर एक एक-बार संरक्षित निलंबन।
- [टाइमआउट](../टाइमआउट/): हर निलंबन को एक चाहिए।
- [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/): polling विकल्प, उपयुक्त जब स्रोत आपको सूचित नहीं कर सकता।
- [स्टेट वॉच](../स्टेट-वॉच/): वितरित समकक्ष, जहाँ एक store clients को key बदलावों की सूचना देता है।
- [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/): जब प्रतीक्षा एक request के लिए बहुत लंबी हो तो क्या करें।

## संदर्भ और आगे पढ़ने के लिए

- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, दूसरा संस्करण, Addison-Wesley, 1999, अध्याय 3, “State Dependence”।
- Mark Grand, *Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*, Wiley, 1998। अपने समवर्तिता पैटर्नों में Guarded Suspension को सूचीबद्ध करती है।
- C. A. R. Hoare, “Monitors: An Operating System Structuring Concept”, *Communications of the ACM* 17(10), 1974। <https://doi.org/10.1145/355620.361161>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, अध्याय 14, “Building Custom Synchronizers”। <https://jcip.net/>
- Python दस्तावेज़ीकरण, “threading: Thread-based parallelism”, Condition objects पर खंड। <https://docs.python.org/3/library/threading.html>
- Go मानक library दस्तावेज़ीकरण, package `sync` (`Cond`)। <https://pkg.go.dev/sync>
- Wikipedia, “Guarded suspension”। <https://en.wikipedia.org/wiki/Guarded_suspension>
