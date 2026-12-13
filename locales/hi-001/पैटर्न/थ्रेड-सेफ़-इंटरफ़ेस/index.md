---
title: थ्रेड-सेफ़ इंटरफ़ेस
slug: थ्रेड-सेफ़-इंटरफ़ेस
category: concurrency
kind: pattern
summary: locks केवल एक component के public प्रवेश बिंदुओं पर प्राप्त करें और वास्तविक काम उन private methods में करें जो मानते हैं कि lock पहले से पकड़ा हुआ है, ताकि आंतरिक कॉलें कभी दो बार lock न करें।
aliases:
  - थ्रेड-सेफ़ इंटरफ़ेस
  - थ्रेड-सुरक्षित इंटरफ़ेस
  - Thread-Safe Interface
tags:
  - posa2
  - locking
  - synchronization
  - deadlock
related:
  - स्कोप्ड-लॉकिंग
  - स्ट्रैटेजाइज़्ड-लॉकिंग
  - मॉनिटर-ऑब्जेक्ट
  - एक्टिव-ऑब्जेक्ट
  - रीड-राइट-लॉक
  - सूचना-छिपाना
---
# थ्रेड-सेफ़ इंटरफ़ेस

## सारांश

थ्रेड-सुरक्षित इंटरफ़ेस एक समवर्ती component को दो परतों में बाँटता है। public methods interface बनाते हैं: हर एक component का lock एक बार प्राप्त करता है, कार्यान्वयन में कॉल करता है, और lock छोड़ता है। private methods कार्यान्वयन बनाते हैं: वे मानते हैं कि lock पकड़ा हुआ है, उसे कभी प्राप्त नहीं करते, और एक-दूसरे को स्वतंत्र रूप से कॉल करते हैं। यह विभाजन एक component को अपने ही lock पर deadlock होने से रोकता है और उसे स्वयं को की गई कॉलों के लिए बार-बार lock करने का भुगतान करने से रोकता है।

## उद्देश्य

locking ओवरहेड को न्यूनतम करें और सुनिश्चित करें कि component के भीतर method कॉलें उस lock को फिर से प्राप्त करने की कोशिश करके “स्व-deadlock” न करें जिसे component पहले से पकड़े है।

## समस्या

एक fulfillment सर्विस एक धीमे stock डेटाबेस के सामने stock आरक्षणों का एक in-memory बहीखाता रखती है। बहीखाते में कुछ methods हैं: `available(sku)`, `reserve(orderId, lines)`, और `release(orderId)`, हर एक एक asynchronous mutex से सुरक्षित क्योंकि हर एक साझा स्थिति पढ़ने और अपडेट करने के बीच में डेटाबेस की प्रतीक्षा करता है। टीम [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/) उपयोग करती है, इसलिए हर method `using guard = await this.mutex.lock()` से शुरू होता है, और बहीखाता महीनों से सही रहा है।

फिर ग्राहकों को एक ऑर्डर ship होने से पहले संपादित करने की क्षमता मिलती है। स्वाभाविक कार्यान्वयन जो वहाँ है उसका पुनः उपयोग करता है:

```typescript
async replace(orderId: string, lines: OrderLine[]): Promise<void> {
  using guard = await this.mutex.lock();
  await this.release(orderId);       // tries to lock the same mutex: waits forever
  await this.reserve(orderId, lines);
}
```

पहला संपादन अटक जाता है, और बहीखाते पर हर बाद की कॉल भी, क्योंकि `release` एक ऐसे lock की प्रतीक्षा करता है जिसे उसका अपना कॉलर पकड़े है। यह [स्व-deadlock](https://en.wikipedia.org/wiki/Deadlock_(computer_science)) है। `replace` से lock हटाना अटकाव को दूर करता है और चुपचाप परमाणुता तोड़ता है: `release` और `reserve` के बीच, एक और ऑर्डर वह stock ले सकता है जो ग्राहक ने अभी वापस दिया, और संपादन ग्राहक के मूल items चले जाने के साथ विफल होता है।

गहरी समस्या यह है कि हर method दो ज़िम्मेदारियाँ मिलाता है: *समकालन* (अनन्य पहुँच पाना) और *कार्यक्षमता* (काम करना)। जब तक हर method दोनों करता है, methods को संयोजित नहीं किया जा सकता।

## संदर्भ और प्रभावी कारक

- **components स्वयं को कॉल करते हैं।** बड़े ऑपरेशन स्वाभाविक रूप से छोटों से बनते हैं, और छोटे पहले से methods हैं।
- **अधिकांश locks reentrant नहीं हैं।** कई mutexes, और लगभग सभी asynchronous वाले, तब deadlock या विफल होते हैं जब धारक उन्हें फिर से प्राप्त करता है।
- **reentrant locks समस्याएँ छिपाते हैं।** एक [reentrant mutex](https://en.wikipedia.org/wiki/Reentrant_mutex) अटकाव से बचाता है लेकिन प्रति प्राप्ति अधिक लागत रखता है, और एक method को तब चलने देता है जब उसके कॉलर ने object के invariants आधे अपडेट किए हों।
- **asynchronous कोड की कोई thread पहचान नहीं।** JavaScript में एक lock आसानी से नहीं बता सकता कि उसे माँगने वाला task वही है जो उसे पहले से पकड़े है।
- **locking की कुछ लागत है।** हर प्राप्ति विवाद रहित होने पर भी समय लेती है, और एक ऑपरेशन के अंदर बार-बार पकड़ना और छोड़ना दूसरे tasks के लिए खिड़कियाँ खोलता है।
- **component के बाहर कॉलरों को lock के बारे में जानना नहीं चाहिए।** थ्रेड सुरक्षा component का काम है।

## समाधान

समकालन सीमा के साथ interface को कार्यान्वयन से अलग करें:

- **Interface methods** public हैं। हर एक component का lock ठीक एक बार प्राप्त करता है, आदर्श रूप से एक दायरा-आधारित guard से, एक या अधिक कार्यान्वयन methods को सौंपता है, और निकास पर lock छोड़ता है। interface methods कभी उसी component के दूसरे interface methods को कॉल नहीं करते।
- **कार्यान्वयन methods** private हैं। वे भरोसा करते हैं कि कॉलर lock पकड़े है। वे उसे कभी प्राप्त या छोड़ते नहीं, और वे केवल दूसरे कार्यान्वयन methods को कॉल करते हैं।

एक नामकरण परिपाटी नियम को हर कॉल स्थल पर दृश्यमान बनाती है। यह पृष्ठ प्रत्यय `Locked` उपयोग करता है, जिसका, Linux kernel की तरह, मतलब है “कॉलर को lock पकड़े होना चाहिए”, न कि “यह method lock करता है”। विभाजन के साथ, `replace` एक interface method बनता है जो lock एक बार लेता है और `releaseLocked` और `reserveLocked` को संयोजित करता है, इसलिए पूरा संपादन परमाणु है और कुछ भी दो बार lock नहीं करता।

प्रतिभागी हैं:

- **थ्रेड-सुरक्षित component**: वह object जिसकी स्थिति समवर्ती tasks या threads के बीच साझा है।
- **Lock**: component का समकालन तंत्र, निश्चित या [स्ट्रैटेजाइज़्ड लॉकिंग](../स्ट्रैटेजाइज़्ड-लॉकिंग/) के ज़रिए दिया गया।
- **Interface methods**: public, locking प्रवेश बिंदु।
- **कार्यान्वयन methods**: private, non-locking कार्यकर्ता जो मानते हैं कि lock पकड़ा हुआ है।

## संरचना

```mermaid
flowchart LR
    Client1[Client task] --> A[available]
    Client2[Client task] --> R[reserve]
    Client3[Client task] --> X[replace]
    subgraph Interface["Public interface: lock once"]
        A
        R
        X
        L[release]
    end
    subgraph Impl["Private implementation: lock already held"]
        AL[availableLocked]
        RL[reserveLocked]
        LL[releaseLocked]
    end
    A --> AL
    R --> RL
    RL --> AL
    L --> LL
    X --> LL
    X --> RL
```

clients से तीर केवल public परत में प्रवेश करते हैं। public परत से तीर केवल नीचे जाते हैं, कभी बगल में दूसरे public method पर नहीं। कार्यान्वयन परत के अंदर, methods एक-दूसरे को स्वतंत्र रूप से कॉल करते हैं क्योंकि lock पहले से पकड़ा है। अगर आप कभी नीचे की परत से ऊपर वापस एक तीर खींचते हैं, तो आपने स्व-deadlock फिर से प्रस्तुत कर दिया है।

## उदाहरण

उदाहरण में एक छोटा asynchronous mutex शामिल है ताकि यह अपने आप खड़ा रहे। इसका `lock` method `using` के साथ उपयोग के लिए एक `Disposable` guard लौटाता है।

```typescript
class AsyncMutex {
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async lock(): Promise<Disposable> {
    if (this.locked) await new Promise<void>((grant) => this.waiters.push(grant));
    else this.locked = true;
    let held = true;
    return {
      [Symbol.dispose]: () => {
        if (!held) return;
        held = false;
        const next = this.waiters.shift();
        if (next) next();
        else this.locked = false;
      },
    };
  }
}

export interface OrderLine {
  sku: string;
  quantity: number;
}

export interface StockLevels {
  onHand(sku: string): Promise<number>; // slow: backed by the stock database
}

export class InsufficientStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`${sku}: requested ${requested}, available ${available}`);
    this.name = "InsufficientStockError";
  }
}
```

बहीखाता पैटर्न लागू करता है। पहले public खंड पढ़ें: वहाँ हर method समकालन और सौंपने की तीन पंक्तियाँ है।

```typescript
export class ReservationLedger {
  private readonly mutex = new AsyncMutex();
  private readonly reservations = new Map<string, readonly OrderLine[]>();

  constructor(private readonly stock: StockLevels) {}

  // ----- Interface methods: acquire the lock once, then delegate. -----

  async available(sku: string): Promise<number> {
    using _guard = await this.mutex.lock();
    return this.availableLocked(sku);
  }

  async reserve(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    using _guard = await this.mutex.lock();
    await this.reserveLocked(orderId, lines);
  }

  async release(orderId: string): Promise<boolean> {
    using _guard = await this.mutex.lock();
    return this.releaseLocked(orderId);
  }

  // Atomic edit: no other task can take the released stock in between.
  async replace(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    using _guard = await this.mutex.lock();
    const previous = this.reservations.get(orderId);
    this.releaseLocked(orderId);
    try {
      await this.reserveLocked(orderId, lines);
    } catch (error) {
      if (previous) this.reservations.set(orderId, previous); // restore the original order
      throw error;
    }
  }

  // ----- Implementation methods: the caller holds the lock. Never lock here. -----

  private async availableLocked(sku: string): Promise<number> {
    const onHand = await this.stock.onHand(sku);
    let reserved = 0;
    for (const lines of this.reservations.values()) {
      for (const line of lines) if (line.sku === sku) reserved += line.quantity;
    }
    return onHand - reserved;
  }

  private async reserveLocked(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    if (this.reservations.has(orderId)) throw new Error(`order ${orderId} already has a reservation`);
    const wanted = new Map<string, number>();
    for (const { sku, quantity } of lines) wanted.set(sku, (wanted.get(sku) ?? 0) + quantity);

    for (const [sku, quantity] of wanted) {
      const free = await this.availableLocked(sku);
      if (free < quantity) throw new InsufficientStockError(sku, quantity, free);
    }
    this.reservations.set(orderId, lines);
  }

  private releaseLocked(orderId: string): boolean {
    return this.reservations.delete(orderId);
  }
}
```

बहीखाते का उपयोग किसी भी दूसरे object के उपयोग जैसा दिखता है। कॉलर कभी lock नहीं देखते:

```typescript
const stockDb: StockLevels = {
  async onHand(sku) {
    await new Promise((resolve) => setTimeout(resolve, 10)); // simulated query latency
    return ({ "CHAIR-OAK": 4, "TABLE-OAK": 1 } as Record<string, number>)[sku] ?? 0;
  },
};

const ledger = new ReservationLedger(stockDb);

await ledger.reserve("ord-501", [{ sku: "CHAIR-OAK", quantity: 2 }]);

// The customer edits the order while another customer tries to buy chairs.
const [edit, competitor] = await Promise.allSettled([
  ledger.replace("ord-501", [
    { sku: "CHAIR-OAK", quantity: 4 },
    { sku: "TABLE-OAK", quantity: 1 },
  ]),
  ledger.reserve("ord-502", [{ sku: "CHAIR-OAK", quantity: 1 }]),
]);

console.log(edit.status, competitor.status, await ledger.available("CHAIR-OAK"));
// fulfilled rejected 0: the edit ran atomically, and the competitor saw no chairs left
```

संपादन और प्रतिस्पर्धी आरक्षण समवर्ती रूप से चलते हैं, लेकिन क्योंकि `replace` पूरे release-और-reserve अनुक्रम के लिए lock पकड़े है, प्रतिस्पर्धी या तो पूरी तरह उससे पहले या पूरी तरह उसके बाद चलता है। यहाँ यह संपादन के पीछे पंक्ति में लगा और कोई कुर्सी नहीं बची पाई। कुछ भी नहीं अटकता, और कोई public method कभी उस lock की प्रतीक्षा नहीं करता जिसे उसका अपना कॉलर पकड़े है।

## कब उपयोग करें

- एक component अपनी स्थिति को एक lock से सुरक्षित करता है और उसके methods एक-दूसरे को कॉल करते हैं।
- lock reentrant नहीं है, जिसमें अधिकांश asynchronous mutexes और कई operating system mutexes शामिल हैं।
- आप चाहते हैं कि यौगिक ऑपरेशन (संपादन, स्थानांतरण, अदला-बदली) परमाणु हों, छोटे ऑपरेशनों से बने जो अपने आप भी दिए जाते हैं।
- lock प्राप्ति इतनी महँगी या विवादित है कि एक ऑपरेशन के भीतर उसे बार-बार लेना profiles में दिखता है।
- आप एक [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/) या कोई भी class डिज़ाइन कर रहे हैं जिसके instances threads, workers, या समवर्ती asynchronous tasks के बीच साझा हैं।

## कब उपयोग न करें

- component के methods कभी एक-दूसरे को कॉल नहीं करते। [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/) के साथ प्रति public method एक lock पहले से पर्याप्त है।
- object एक thread या task तक सीमित है, या अपरिवर्तनीय है। lock करने को कुछ नहीं है।
- clients को बाहर से कई कॉलों को परमाणु रूप से संयोजित करना है, उदाहरण के लिए “जाँचें, फिर आरक्षित करें”। पैटर्न हर कॉल को परमाणु बनाता है, कॉलों के अनुक्रमों को नहीं; इसके बजाय एक यौगिक method या एक ट्रांज़ैक्शन उजागर करें।
- lock पकड़े रहते client कोड में callbacks होते हैं, और वह कोड component में वापस कॉल कर सकता है। पैटर्न उस पुनः प्रवेश को नहीं रोक सकता; बाहर कॉल करने से पहले lock छोड़ें, या callback को कतार में डालें।
- component एक [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/) के रूप में या एक single-writer कतार के पीछे सरल होगा, जहाँ क्रमबद्धता locking को पूरी तरह बदल देती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| component के भीतर कॉलों से स्व-deadlock समाप्त करता है | method गिनती दोगुनी करता है: हर ऑपरेशन के लिए एक public wrapper और एक private कार्यकर्ता |
| हर public ऑपरेशन ठीक एक बार lock करता है, ओवरहेड घटाते हुए | “कॉलर lock पकड़े है” नियम एक परिपाटी है जिसे compiler नहीं जाँचता |
| यौगिक ऑपरेशन परमाणु और बनाने में आसान बनते हैं | public methods एक-दूसरे का पुनः उपयोग नहीं कर सकते, जो अटपटा लग सकता है |
| सस्ते, non-reentrant locks के साथ काम करता है | callbacks या दूसरे objects के component में पुनः प्रवेश से रक्षा नहीं करता |
| समकालन सीमा को स्पष्ट और समीक्षा योग्य बनाता है | locks पूरे public method के लिए पकड़े जाते हैं, संभवतः आवश्यकता से अधिक देर |

केंद्रीय तनाव संयोजनीयता और अनुशासन के बीच है। पैटर्न आपको स्वतंत्र रूप से संयोजित होने वाले आंतरिक methods और प्रति ऑपरेशन एक अकेली lock प्राप्ति देता है, लेकिन केवल तब तक जब तक हर कोई परतबंदी का सम्मान करे। एक शॉर्टकट, एक कार्यान्वयन method जो “बस इस एक बार” एक public को कॉल करता है, deadlock वापस लाता है। एक reentrant lock गति की क़ीमत पर और कोड को आधी-अपडेट स्थिति के ऊपर चलने देकर उस तेज़ धार को हटाता है। स्पष्ट विभाजन को प्राथमिकता दें, उसे एक नामकरण परिपाटी से समर्थित करें, और उसे कोड समीक्षा में या एक lint नियम से जाँचें जो `...Locked` methods से उसी class के public methods पर कॉलों को चिह्नित करे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक नामकरण परिपाटी उपयोग करें और उस पर टिके रहें।** एक `Locked` प्रत्यय, एक `_unlocked` प्रत्यय, या कार्यान्वयन के लिए एक अलग आंतरिक class सभी काम करते हैं। मायने यह रखता है कि एक पाठक एक कॉल स्थल पर बता सके कि एक method किस परत का है।
- **एक आंतरिक कार्यान्वयन object पर विचार करें।** कार्यान्वयन methods को एक private class में ले जाना जिसकी lock तक कोई पहुँच नहीं नियम को संरचनात्मक बनाता है: कार्यान्वयन दुर्घटनावश भी lock नहीं कर सकता।
- **दायरा-आधारित लॉकिंग के साथ जोड़ें।** हर interface method अपना guard `using` से प्राप्त करता है, इसलिए lock हर निकास पर छोड़ा जाता है, `reserveLocked` में `throw` सहित।
- **रणनीतिक लॉकिंग के साथ जोड़ें।** क्योंकि हर public method ठीक एक बार lock करता है, कोई भी रणनीति काम करती है, non-reentrant mutexes और null locks सहित।
- **विफल होने से पहले invariants बहाल करें।** `replace` method नया विफल होने पर पिछला आरक्षण बहाल करता है। एक परमाणु ऑपरेशन को विफल होने पर स्थिति को वैसा छोड़ना होगा जैसा उसने पाया था।
- **lock पकड़े हुए बाहर कॉल न करें।** एक कार्यान्वयन method से listeners, callbacks, या दूसरे components को invoke करना पुनः प्रवेश और lock-क्रम deadlocks को आमंत्रित करता है। जो होना है उसे एकत्र करें और guard छोड़े जाने के बाद करें।
- **केवल क्रमिक कॉलों से नहीं, समवर्तिता के साथ टेस्ट करें।** यौगिक ऑपरेशनों को सरल वालों के साथ समवर्ती रूप से चलाएँ और परिणामों और अटकाव की अनुपस्थिति दोनों पर assert करें, उदाहरण के लिए एक टेस्ट timeout के साथ।

## ज्ञात उपयोग

- एसीई framework अपने पूरे समवर्ती components में पैटर्न लागू करता है; पैटर्न का मूल शोध-पत्र अपने उदाहरण के रूप में एक ACE-आधारित फ़ाइल cache उपयोग करता है।
- गो की मानक library उन methods के लिए एक `Locked` प्रत्यय उपयोग करती है जिनमें कॉलर को एक mutex पकड़े होना आवश्यक है; `net/http` में, उदाहरण के लिए, `persistConn.CloseWithError` connection का mutex लेता है और `persistConn.closeLocked` को सौंपता है।
- लिनक्स kernel अक्सर एक locking फ़ंक्शन को एक ऐसे प्रकार के साथ जोड़ता है जो अपेक्षा करता है कि कॉलर lock पकड़े, एक `_locked` प्रत्यय या एक double-underscore उपसर्ग से चिह्नित: `skb_dequeue` socket buffer कतार का lock लेता है, जबकि `__skb_dequeue` मानता है कि वह पकड़ा है।

## संबंधित पैटर्न

- [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/): हर interface method lock को सुरक्षित रूप से कैसे प्राप्त करता और छोड़ता है।
- [स्ट्रैटेजाइज़्ड लॉकिंग](../स्ट्रैटेजाइज़्ड-लॉकिंग/): lock को pluggable बनाता है; थ्रेड-सुरक्षित इंटरफ़ेस non-reentrant रणनीतियों को deadlock होने से बचाता है।
- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): एक समकालित object जिसके methods इस विभाजन का पालन करते हैं, साथ में स्थिति की प्रतीक्षा के लिए condition variables।
- [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/): एक विकल्प जो कॉलों को एक कतार और एक समर्पित thread के ज़रिए क्रमबद्ध करता है, इसलिए component को lock की ज़रूरत नहीं।
- [रीड-राइट लॉक](../रीड-राइट-लॉक/): interface methods इस पर निर्भर करते हुए एक साझा या अनन्य guard ले सकते हैं कि क्या वे स्थिति बदलते हैं।
- [सूचना छिपाना](../सूचना-छिपाना/): कार्यान्वयन परत ठीक इसलिए छिपी है क्योंकि उसे lock के बिना कॉल करना असुरक्षित है।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। मानक catalog प्रविष्टि। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, “Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components”, *C++ Report*, 1999। <https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006। अध्याय 4 thread-safe classes को संयोजित करने और client-पक्ष locking पर चर्चा करता है।
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, दूसरा संस्करण, Addison-Wesley, 1999।
- Maurice Herlihy और Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008।
- Wikipedia, “Reentrant mutex”। <https://en.wikipedia.org/wiki/Reentrant_mutex>
- Wikipedia, “Thread safety”। <https://en.wikipedia.org/wiki/Thread_safety>
