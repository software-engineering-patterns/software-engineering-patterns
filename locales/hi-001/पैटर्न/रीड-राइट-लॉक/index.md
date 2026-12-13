---
title: रीड-राइट लॉक
slug: रीड-राइट-लॉक
category: concurrency
kind: pattern
summary: दो modes वाला एक lock, पाठकों के लिए साझा और लेखकों के लिए अनन्य, ताकि कई पाठक साथ आगे बढ़ सकें जबकि एक लेखक को डेटा अकेले मिले।
aliases:
  - रीड-राइट लॉक
  - पठन-लेखन लॉक
  - पाठक-लेखक लॉक
  - साझा-अनन्य लॉक
  - आरडब्ल्यू लॉक
  - Read-Write Lock
  - Readers-Writer Lock
  - Shared-Exclusive Lock
  - RW Lock
tags:
  - concurrency
  - locking
  - synchronization
  - performance
related:
  - मॉनिटर-ऑब्जेक्ट
  - कॉपी-ऑन-राइट
  - ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
  - स्कोप्ड-लॉकिंग
  - स्ट्रैटेजाइज़्ड-लॉकिंग
  - पेसिमिस्टिक-ऑफ़लाइन-लॉक
  - डबल-चेक्ड-लॉकिंग
  - डिस्ट्रिब्यूटेड-लॉक
---
# रीड-राइट लॉक

## सारांश

एक पठन-लेखन लॉक एक अनन्य lock को दो modes से बदलता है। कितने भी पाठक एक ही समय में lock पकड़ सकते हैं, क्योंकि पढ़ना कुछ नहीं बदलता; एक लेखक को अनन्य पहुँच चाहिए, इसलिए वह तब तक प्रतीक्षा करता है जब तक कोई पाठक या लेखक न बचे और फिर बाक़ी सबको रोकता है। जब reads writes से बहुत अधिक हों और हर read वास्तविक समय ले, तो यह पाठकों को एकल पंक्ति के बजाय समानांतर में चलने देता है।

## अन्य नाम

पाठक-लेखक लॉक (Readers-Writer Lock), साझा-अनन्य लॉक (Shared-Exclusive Lock), आरडब्ल्यू लॉक (RW Lock)। डेटाबेसों में वही विचार साझा (S) और अनन्य (X) locks के रूप में दिखता है। Wikipedia इसे [readers-writer lock](https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock) के तहत रखता है।

## उद्देश्य

साझा डेटा तक समवर्ती read-only पहुँच की अनुमति दें जबकि गारंटी देते हुए कि एक लेखक के पास डेटा अकेले है, ताकि पाठक कभी एक आधा-पूरा अपडेट न देखें और लेखक कभी न टकराएँ।

## समस्या

एक ऑर्डर सर्विस स्थानीय disk पर संग्रहीत क्षेत्रीय मूल्य सूचियों के एक समूह से मूल्य उद्धृत करती है: मुद्रा विनिमय दरें और एक catalog version रखने वाला एक `manifest.json`, साथ में प्रति क्षेत्र एक फ़ाइल। एक उद्धरण manifest और फिर क्षेत्र की फ़ाइल पढ़ता है, और उसे दोनों एक ही प्रकाशन से देखने होंगे; version 42 का एक manifest version 43 की एक मूल्य फ़ाइल के साथ मिलकर एक ग़लत कुल उत्पन्न करता है।

घंटे में एक बार एक sync job नई मूल्य सूचियाँ download करता है और फ़ाइलों को एक-एक करके फिर से लिखता है। हर चरण एक asynchronous फ़ाइल ऑपरेशन है, इसलिए उद्धरण writes के बीच चलते रहते हैं। समन्वय के बिना, कुछ उद्धरण पुरानी और नई फ़ाइलों का मिश्रण पढ़ते हैं।

पहला सुधार उद्धरण और sync दोनों के चारों ओर एक सादा [mutex](https://en.wikipedia.org/wiki/Lock_(computer_science)) है। यह सही है, लेकिन उद्धरण अब एक समय में एक चलते हैं। प्रति सेकंड सैकड़ों उद्धरण और प्रति घंटे एक sync हैं, और आपने एक से बचाने के लिए सैकड़ों को एक-दूसरे की प्रतीक्षा करा दी है। reads reads से नहीं टकराते; केवल लेखक ख़तरनाक है।

## संदर्भ और प्रभावी कारक

- **reads हावी हैं।** डेटा बदलने की तुलना में कहीं अधिक बार पढ़ा जाता है, अक्सर कई गुना।
- **reads मायने रखने जितना समय लेते हैं।** अगर एक read कुछ nanoseconds का in-memory काम है, तो एक सादा lock एक पठन-लेखन लॉक के हिसाब-किताब से सस्ता है। पैटर्न तब लाभ देता है जब reads में I/O, बड़े traversals, या कई चरण शामिल हों।
- **लेखकों को अनन्यता चाहिए।** कई संबंधित टुकड़े बदलने वाले एक लेखक को बीच में नहीं देखा जाना चाहिए।
- **लेखक भूखे नहीं रहने चाहिए।** ओवरलैप होते पाठकों की एक स्थिर धारा के साथ, एक भोला lock कभी शून्य पाठकों तक नहीं पहुँचता, और लेखक हमेशा प्रतीक्षा करता है।
- **पाठक भी भूखे नहीं रहने चाहिए।** एक नीति जो हमेशा लेखकों का पक्ष लेती है write-भारी भार के तहत पाठकों को रोक सकती है।
- **upgrades लुभावने और ख़तरनाक हैं।** कोड जो एक read lock पकड़कर फिर लिखना चाहता है एक क्लासिक [deadlock](https://en.wikipedia.org/wiki/Deadlock) स्रोत है जब दो पाठक एक साथ upgrade करने की कोशिश करते हैं।

## समाधान

दो चीज़ें ट्रैक करें: वर्तमान में कितने पाठक lock पकड़े हैं, और क्या एक लेखक उसे पकड़े है। कुछ नियमों के अनुसार requests स्वीकृत करें:

- एक **read** request तब स्वीकृत होता है जब कोई लेखक lock नहीं पकड़े है और, एक लेखक-पक्षधर या निष्पक्ष नीति के तहत, कोई लेखक प्रतीक्षा नहीं कर रहा।
- एक **write** request तब स्वीकृत होता है जब कोई लेखक और कोई पाठक lock नहीं पकड़े।
- जब एक लेखक छोड़ता है, तो नीति के आधार पर या तो अगले लेखक को या प्रतीक्षारत पाठकों के पूरे batch को जगाएँ।
- जब अंतिम पाठक छोड़ता है, तो अगले प्रतीक्षारत लेखक को जगाएँ।

प्रतिभागी हैं:

- **साझा संसाधन**: सुरक्षित किया जा रहा डेटा या बाहरी स्थिति (मूल्य फ़ाइलें)।
- **पठन-लेखन लॉक**: पाठक गिनती, लेखक flag, और प्रतीक्षकों की कतार रखता है, और नीति लागू करता है।
- **पाठक**: lock को साझा mode में प्राप्त करते हैं और संसाधन को संशोधित नहीं करना चाहिए।
- **लेखक**: lock को अनन्य mode में प्राप्त करते हैं और कुछ भी संशोधित कर सकते हैं।

नीति वास्तविक डिज़ाइन निर्णय है। **पाठक वरीयता** read throughput को अधिकतम करती है और लेखकों को भूखा रख सकती है। **लेखक वरीयता** नए पाठकों को किसी भी प्रतीक्षारत लेखक के पीछे पंक्ति में लगाती है, जो डेटा को ताज़ा रखती है और भारी writes के तहत पाठकों को भूखा रख सकती है। **निष्पक्ष (FIFO, या phase-fair)** नीतियाँ आगमन क्रम में स्वीकृत करती हैं, लगातार पाठकों को एक साथ batch करते हुए। कूर्त्वा, हेमैन्स, और पार्नस ने 1971 में पहले दो प्रकारों को [readers-writers समस्या](https://en.wikipedia.org/wiki/Readers%E2%80%93writers_problem) के रूप में वर्णित किया।

## संरचना

```mermaid
sequenceDiagram
    participant R1 as Reader 1
    participant R2 as Reader 2
    participant L as Read-write lock
    participant W as Writer
    participant R3 as Reader 3
    R1->>L: acquire read
    L-->>R1: granted (readers = 1)
    R2->>L: acquire read
    L-->>R2: granted (readers = 2)
    W->>L: acquire write
    Note over L: writer queued, readers active
    R3->>L: acquire read
    Note over L: queued behind the writer
    R1->>L: release read
    R2->>L: release read
    L-->>W: granted (exclusive)
    W->>L: release write
    L-->>R3: granted
```

पाठक 1 और 2 lock साझा करते हैं। लेखक आता है और पंक्ति में लगता है क्योंकि पाठक सक्रिय हैं। पाठक 3 लेखक के बाद आता है और, इस निष्पक्ष नीति के तहत, आगे कूदने के बजाय उसके पीछे प्रतीक्षा करता है; यही लेखक के भूखे रहने को रोकता है। जब अंतिम शुरुआती पाठक निकलता है, तो लेखक अकेले चलता है, और फिर पंक्तिबद्ध पाठक आगे बढ़ता है।

## उदाहरण

JavaScript में, सादा synchronous कोड बाधित नहीं हो सकता, इसलिए एक lock तभी मायने रखता है जब एक critical section `await` बिंदुओं के पार फैला हो, जो ठीक बहु-चरणीय फ़ाइल I/O वाली स्थिति है। यह lock आगमन क्रम में requests स्वीकृत करता है और लगातार पाठकों को एक साथ अंदर आने देता है।

```typescript
type Waiter = { mode: "read" | "write"; grant: () => void };

export class AsyncReadWriteLock {
  private readers = 0;
  private writing = false;
  private readonly waiters: Waiter[] = [];

  async withRead<T>(work: () => Promise<T>): Promise<T> {
    await this.acquire("read");
    try {
      return await work();
    } finally {
      this.readers--;
      this.drain();
    }
  }

  async withWrite<T>(work: () => Promise<T>): Promise<T> {
    await this.acquire("write");
    try {
      return await work();
    } finally {
      this.writing = false;
      this.drain();
    }
  }

  private acquire(mode: "read" | "write"): Promise<void> {
    return new Promise<void>((grant) => {
      this.waiters.push({ mode, grant });
      this.drain();
    });
  }

  // Grant from the head of the queue: a batch of readers, or one writer.
  private drain(): void {
    while (this.waiters.length > 0 && !this.writing) {
      const next = this.waiters[0]!;
      if (next.mode === "write") {
        if (this.readers > 0) return;
        this.waiters.shift();
        this.writing = true;
        next.grant();
        return;
      }
      this.waiters.shift();
      this.readers++;
      next.grant();
    }
  }
}
```

store lock उपयोग करता है ताकि एक उद्धरण हमेशा manifest और क्षेत्र फ़ाइल को एक ही प्रकाशन से देखे।

```typescript
import { readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";

interface Manifest { version: number; usdRates: Record<string, number> }
interface PriceList { currency: string; prices: Record<string, number> } // sku -> minor units

export class PriceListStore {
  private readonly lock = new AsyncReadWriteLock();

  constructor(private readonly directory: string) {}

  async quote(region: string, sku: string, quantity: number) {
    return this.lock.withRead(async () => {
      const manifest = await this.readJson<Manifest>("manifest.json");
      const list = await this.readJson<PriceList>(`${region}.json`);
      const unitPrice = list.prices[sku];
      if (unitPrice === undefined) throw new Error(`no price for ${sku} in ${region}`);
      const rate = manifest.usdRates[list.currency] ?? 1;
      return { version: manifest.version, totalUsdCents: Math.round(unitPrice * quantity * rate) };
    });
  }

  async publish(manifest: Manifest, lists: Map<string, PriceList>): Promise<void> {
    await this.lock.withWrite(async () => {
      for (const [region, list] of lists) await this.writeJson(`${region}.json`, list);
      await this.writeJson("manifest.json", manifest); // manifest last
    });
  }

  private async readJson<T>(name: string): Promise<T> {
    return JSON.parse(await readFile(path.join(this.directory, name), "utf8")) as T;
  }

  private async writeJson(name: string, value: unknown): Promise<void> {
    const target = path.join(this.directory, name);
    await writeFile(`${target}.tmp`, JSON.stringify(value));
    await rename(`${target}.tmp`, target); // each file replaced atomically
  }
}

const store = new PriceListStore("/var/lib/orders/prices");

// Hundreds of concurrent quotes share the read lock...
const quotes = await Promise.all(
  cartLines.map((line) => store.quote("eu-west", line.sku, line.quantity)),
);
// ...while the hourly sync waits for them, then runs alone.
setInterval(async () => {
  const { manifest, lists } = await downloadPriceLists();
  await store.publish(manifest, lists);
}, 60 * 60 * 1_000);

declare const cartLines: { sku: string; quantity: number }[];
declare function downloadPriceLists(): Promise<{ manifest: Manifest; lists: Map<string, PriceList> }>;
```

ध्यान दें कि download write lock के बाहर होता है। केवल छोटा प्रकाशन चरण अनन्य है; एक धीमी नेटवर्क कॉल के पार एक write lock रखना उसकी अवधि के लिए हर उद्धरण को रोक देगा।

## कब उपयोग करें

- साझा डेटा लिखे जाने से बहुत अधिक बार पढ़ा जाता है, और अलग-अलग reads इतने लंबे हैं (I/O, बहु-चरणीय, बड़े scans) कि उन्हें समानांतर में चलाना लाभ देता है।
- एक लेखक कई संबंधित टुकड़े अपडेट करता है जिन्हें एक साथ बदलते दिखना चाहिए।
- आपको in-place अपडेट चाहिए और आप हर write पर पूरी संरचना कॉपी करने का ख़र्च नहीं उठा सकते।
- आपका प्लेटफ़ॉर्म एक अच्छी तरह से परीक्षित कार्यान्वयन देता है (Java में `ReentrantReadWriteLock`, .NET में `ReaderWriterLockSlim`, Rust में `RwLock`, Go में `sync.RWMutex`, POSIX में `pthread_rwlock_t`)।

## कब उपयोग न करें

- critical sections छोटे हैं। अतिरिक्त हिसाब-किताब (और साझा पाठक गिनती पर cache-line विवाद) एक पठन-लेखन लॉक को एक सादे mutex से धीमा बना सकता है। बदलने से पहले मापें।
- writes बार-बार होते हैं। मोटे तौर पर संतुलित reads और writes के साथ, lock अतिरिक्त ओवरहेड वाले एक mutex जैसा व्यवहार करता है।
- डेटा कॉपी करने लायक छोटा है। [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/), जहाँ लेखक एक नया अपरिवर्तनीय snapshot बनाते हैं और एक संदर्भ बदलते हैं, पाठकों को बिल्कुल locking नहीं देता। उदाहरण में, हर version को एक नई directory में लिखना और एक pointer बदलना lock को पूरी तरह हटा देगा।
- टकराव दुर्लभ हैं और पाठक पुनःप्रयास कर सकते हैं। [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/) (या Java के `StampedLock` आशावादी reads) लेखकों को रोकने से बचता है।
- सुरक्षा को प्रक्रियाओं या मशीनों में फैलना होगा। एक in-process lock दूसरे instance के लिए कुछ नहीं करता; डेटाबेस locking, फ़ाइल locks, या एक [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/) उपयोग करें।
- lock एक उपयोगकर्ता के सोचने के समय के पार रखा जाएगा। वह एक व्यावसायिक ट्रांज़ैक्शन है; [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/) देखें, जो अपने साझा और अनन्य प्रकार देता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पाठक समानांतर में चलते हैं, read throughput को गुणा करते हुए | एक mutex से अधिक जटिल, एक नीति के साथ जिसे आपको चुनना होगा |
| लेखकों को फिर भी पूरी अनन्यता और एक सुसंगत दृश्य मिलता है | ग़लत नीति के तहत लेखक या पाठक [भुखमरी](https://en.wikipedia.org/wiki/Starvation_(computer_science)) |
| read-भारी कोड में एक mutex का सीधा प्रतिस्थापन | साझा पाठक काउंटर कई cores पर विवाद का बिंदु बन सकता है |
| बिना कॉपी के in-place अपडेट का समर्थन करता है | read से write में lock upgrades deadlock को आमंत्रित करते हैं |
| मानक libraries में व्यापक रूप से उपलब्ध | एक लंबा पाठक हर लेखक को देरी करता है, और एक पंक्तिबद्ध लेखक फिर हर नए पाठक को देरी करता है |

केंद्रीय तनाव read समवर्तिता और write latency के बीच है। हर नीति इस बारे में एक चुनाव है कि कौन प्रतीक्षा करे: पाठकों का पक्ष लें और writes शायद कभी न हों; लेखकों का पक्ष लें और एक व्यस्त लेखक reads रोकता है; निष्पक्ष रहें और आप दोनों में से कुछ स्वीकार करते हैं। दूसरा तनाव सरल डिज़ाइनों के विरुद्ध है। एक पठन-लेखन लॉक एक mutex का परिष्करण है, और कई अधिकतर-read कार्यभारों के लिए, पूरी तरह बदला जाने वाला एक snapshot दोनों को हराता है। पठन-लेखन लॉक तब चुनें जब अपडेट in place होने चाहिए और reads लंबे हों; अन्यथा विचार करें कि क्या आपको lock की बिल्कुल ज़रूरत है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **नीति चुनें और प्रलेखित करें।** उदाहरण निष्पक्ष है: requests आगमन क्रम में स्वीकृत होते हैं, और लगातार पाठक batch होते हैं। Java का `ReentrantReadWriteLock` एक निष्पक्ष mode और एक non-fair डिफ़ॉल्ट देता है; जाँचें कि आपकी library क्या करती है।
- **upgrade न करें।** अधिकांश कार्यान्वयन read lock पकड़े रहते write lock प्राप्त करने से मना करते हैं, क्योंकि एक साथ upgrade करने वाले दो पाठक deadlock होते हैं। read lock छोड़ें, write lock प्राप्त करें, और स्थिति फिर से जाँचें ([डबल-चेक्ड लॉकिंग](../डबल-चेक्ड-लॉकिंग/) शैली)। write से read में downgrade आमतौर पर अनुमत है।
- **writes छोटे रखें।** नया डेटा lock के बाहर तैयार करें और write lock केवल उसे स्थापित करने के लिए रखें।
- **हमेशा छोड़ें।** `try`/`finally` या [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/) उपयोग करें ताकि एक exception lock को हमेशा के लिए पकड़ा न छोड़ सके।
- **reentrancy भिन्न होती है।** कुछ locks एक thread को उसके पकड़े read lock को फिर से प्राप्त करने देते हैं; दूसरे deadlock होते हैं अगर बीच में एक लेखक पंक्तिबद्ध हो। उदाहरण जैसे async locks बिल्कुल reentrant नहीं हैं, इसलिए `publish` के अंदर से `quote` कॉल न करें।
- **भुखमरी को स्पष्ट रूप से टेस्ट करें।** ओवरलैप होते पाठकों की एक धारा शुरू करें, एक लेखक को पंक्ति में लगाएँ, और assert करें कि लेखक एक सीमा के भीतर पूरा होता है। फिर उल्टा करें।
- **lock रणनीति को बदलने योग्य बनाएँ** जब आप अनिश्चित हों कि क्या यह एक mutex को हराता है; [स्ट्रैटेजाइज़्ड लॉकिंग](../स्ट्रैटेजाइज़्ड-लॉकिंग/) उस डिज़ाइन का वर्णन करता है।

## ज्ञात उपयोग

- जावा का `java.util.concurrent.locks.ReentrantReadWriteLock` और `StampedLock`, जो आशावादी reads जोड़ता है।
- डॉटनेट का `System.Threading.ReaderWriterLockSlim`।
- रस्ट का `std::sync::RwLock` और गो का `sync.RWMutex`।
- पॉज़िक्स threads का `pthread_rwlock_t`।
- लिनक्स kernel के `rwlock_t` और `rw_semaphore`, प्रक्रिया address-space mappings जैसी संरचनाओं के लिए उपयोग किए जाते हैं।
- डेटाबेस engines के rows, pages, और tables पर साझा और अनन्य locks।

## संबंधित पैटर्न

- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): एकल-mode विकल्प; सरल, और बेहतर जब sections छोटे हों।
- [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/): पाठक बिना locking के एक snapshot लेते हैं और लेखक एक नया बदलते हैं; अधिकतर-read डेटा के लिए अक्सर बेहतर विकल्प।
- [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/): रोकने के बजाय मान्य करता है, जो कम-टकराव कार्यभारों के अनुकूल है।
- [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/): हर निकास पथ पर release की गारंटी देता है।
- [स्ट्रैटेजाइज़्ड लॉकिंग](../स्ट्रैटेजाइज़्ड-लॉकिंग/): एक mutex, एक पठन-लेखन लॉक, या कोई lock नहीं के बीच चुनाव को कॉन्फ़िगर करने योग्य बनाता है।
- [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/): साझा और अनन्य locks का व्यावसायिक-ट्रांज़ैक्शन version।
- [डबल-चेक्ड लॉकिंग](../डबल-चेक्ड-लॉकिंग/): प्राप्ति-के-बाद-पुनः-जाँच अनुशासन जो read lock से write lock पर जाते समय आपको चाहिए।
- [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/): जब पाठक और लेखक अलग प्रक्रियाओं में रहते हैं तो आपको जो चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- P. J. Courtois, F. Heymans, और D. L. Parnas, “Concurrent Control with 'Readers' and 'Writers'”, *Communications of the ACM* 14(10), 1971। <https://doi.org/10.1145/362759.362813>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, अध्याय 13, “Explicit Locks”। <https://jcip.net/>
- Maurice Herlihy, Nir Shavit, Victor Luchangco, और Michael Spear, *The Art of Multiprocessor Programming*, दूसरा संस्करण, Morgan Kaufmann, 2020। readers-writers lock कार्यान्वयनों और निष्पक्षता को कवर करती है।
- Oracle, “ReentrantReadWriteLock”, Java SE 21 API दस्तावेज़ीकरण। <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/ReentrantReadWriteLock.html>
- Oracle, “StampedLock”, Java SE 21 API दस्तावेज़ीकरण। <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/StampedLock.html>
- Microsoft, “ReaderWriterLockSlim Class”, .NET API दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/dotnet/api/system.threading.readerwriterlockslim>
- Rust मानक library दस्तावेज़ीकरण, “RwLock”। <https://doc.rust-lang.org/std/sync/struct.RwLock.html>
- Wikipedia, “Readers-writer lock”। <https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock>
