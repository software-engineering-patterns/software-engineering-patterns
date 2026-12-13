---
title: लीज़
slug: लीज़
category: distributed-systems
kind: pattern
summary: एक node को एक अधिकार (स्वामित्व, नेतृत्व, एक cached कॉपी) दें जो धारक के नवीनीकरण न करने पर एक सीमित समय के बाद स्वचालित रूप से समाप्त हो जाए, ताकि एक crash हुआ या कटा धारक कभी सिस्टम को हमेशा के लिए न रोके।
aliases:
  - लीज़
  - पट्टा
  - Lease
  - Time-Bound Lease
  - Lease-Based Lock
tags:
  - coordination
  - fault-tolerance
  - leadership
  - distributed-systems
related:
  - डिस्ट्रिब्यूटेड-लॉक
  - फ़ेंसिंग-टोकन
  - हार्टबीट
  - लीडर-चुनाव
  - जनरेशन-क्लॉक
  - स्टेट-वॉच
  - क्लॉक-बाउंड-वेट
  - रेप्लिकेटेड-लॉग
---
# लीज़

## सारांश

एक lease एक समय-सीमित अनुदान है। एक समन्वयक एक node को कोई अधिकार देता है, जैसे “केवल तुम्हें billing job चलाने की अनुमति है” या “तुम इस फ़ाइल को cache कर सकते हो”, एक निश्चित अवधि के लिए। धारक को lease समाप्त होने से पहले उसका नवीनीकरण करना होगा। अगर धारक crash होता है, अटकता है, या अपना नेटवर्क खोता है, तो वह नवीनीकरण बंद कर देता है, lease समाप्त हो जाता है, और समन्वयक मूल धारक से फिर कभी सुने बिना उसे सुरक्षित रूप से किसी और को दे सकता है।

## अन्य नाम

समय-सीमित पट्टा (time-bound lease)। एक lease पर बना lock कभी-कभी lease-आधारित lock कहलाता है; ZooKeeper के sessions और etcd के leases दूसरे नामों के तहत lease कार्यान्वयन हैं।

## उद्देश्य

एक node को एक सीमित अवधि के लिए एक संसाधन तक अनन्य या विशेषाधिकार प्राप्त पहुँच दें, ताकि धारक के विफल होने पर सिस्टम स्वचालित रूप से ठीक हो सके, धारक के सहयोग के बिना और यह अनुमान लगाए बिना कि वह मृत है या बस धीमा।

## समस्या

आप समान scheduler instances का एक बेड़ा चलाते हैं, और उनमें से ठीक एक को एक समय में रात्रि billing run चलाना चाहिए। इसे दो बार चलाना ग्राहकों से दोहरा शुल्क लेता है; न चलाने का मतलब है किसी को invoice नहीं मिलता। एक साझा भंडार में एक सादा lock उत्तर जैसा दिखता है: जो भी पहले `billing-run: owner=scheduler-2` लिखे वह जीतता है।

फिर `scheduler-2` को एक autoscaler आधे रास्ते में समाप्त कर देता है। उसकी lock row वहीं रहती है। कोई और lock नहीं ले सकता, क्योंकि जहाँ तक भंडार जानता है, `scheduler-2` अभी भी उसे रखता है। एक ऑपरेटर को सुबह 3 बजे हाथ से एक row हटाने के लिए page किया जाता है।

अंतर्निहित कठिनाई यह है कि एक वितरित सिस्टम में आप एक crash हुए node को एक धीमे से या एक [network partition](https://en.wikipedia.org/wiki/Network_partition) से कटे से अलग नहीं बता सकते। कोई भी तंत्र जो धारक के “मैं समाप्त हूँ” कहने की प्रतीक्षा करता है, धारक के बोल न सकने पर हमेशा प्रतीक्षा करेगा। आपको एक ऐसा अनुदान चाहिए जो अपने आप समाप्त हो।

## संदर्भ और प्रभावी कारक

- **विफलताएँ मौन हैं।** एक मृत धारक कोई अलविदा नहीं भेजता। सिस्टम को उसके बिना प्रगति करनी होगी।
- **अनन्यता मायने रखती है।** एक साथ दो धारकों का मतलब है दोहरा काम, विरोधी writes, या split-brain नेतृत्व।
- **घड़ियाँ अपूर्ण हैं।** हर node अपनी घड़ी से समय मापता है, और घड़ियाँ भटकती हैं। एक मशीन पर मापी अवधियाँ दूसरी पर अवधियों से केवल लगभग मेल खाती हैं।
- **प्रक्रियाएँ रुकती हैं।** garbage collection, virtual machine migration, और swapping एक प्रक्रिया को बिना उसके नोटिस किए सेकंडों तक जमा सकते हैं।
- **पुनर्प्राप्ति गति स्थिरता से प्रतिस्पर्धा करती है।** छोटे leases जल्दी ठीक होते हैं लेकिन अधिक नवीनीकरण ट्रैफ़िक ख़र्च करते हैं और संक्षिप्त अड़चनों के दौरान समाप्त होने का जोखिम रखते हैं; लंबे leases सस्ते हैं लेकिन एक crash के बाद संसाधन को अधिक देर अनाथ छोड़ते हैं।
- **समन्वयक विश्वसनीय होना चाहिए।** अगर lease स्टेट स्वयं खो सकती है या replicas के पार भिन्न हो सकती है, तो अनन्यता चली गई।

## समाधान

leases को एक ऐसे समन्वयक में संग्रहीत करें जो स्वयं दोष-सहिष्णु हो, आमतौर पर एक [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) से अपनी स्टेट की प्रतिकृति बनाने वाला एक छोटा सहमति-आधारित cluster। एक lease का एक नाम, एक धारक, एक time-to-live (TTL), और एक समाप्ति होती है। protocol है:

1. **प्राप्त करें।** एक node एक TTL के साथ lease माँगता है। अगर कोई उसे नहीं रखता, या वर्तमान lease समाप्त हो चुका है, तो समन्वयक उसे देता है, धारक रिकॉर्ड करता है, और एक lease ID लौटाता है जो हर नए अनुदान पर बढ़ती है।
2. **नवीनीकरण करें।** धारक समय-समय पर lease ताज़ा करता है, आमतौर पर TTL के हर तिहाई पर, जो समाप्ति को आगे धकेलता है। नवीनीकरण एक [हार्टबीट](../हार्टबीट/) की तरह कार्य करते हैं जो अधिकार ढोता है।
3. **छोड़ें।** जल्दी समाप्त करने वाला धारक lease को स्पष्ट रूप से छोड़ता है ताकि दूसरों को प्रतीक्षा न करनी पड़े।
4. **समाप्त।** समन्वयक अपनी एकदिश घड़ी उपयोग करके समाप्तियाँ जाँचता है। एक समाप्त lease हटाया जाता है, और अगला प्राप्तकर्ता उसे पाता है।

महत्वपूर्ण अनुशासन धारक के पक्ष पर है। धारक acquire या renew request भेजने से **पहले** अपना timer शुरू करता है और lease को केवल उस प्रारंभ समय और TTL तक वैध मानता है, घड़ी भटकाव के लिए एक सुरक्षा margin घटाकर। क्योंकि धारक का timer समन्वयक के से पहले शुरू होता है, धारक हमेशा मानता है कि lease समन्वयक से पहले समाप्त होता है। जब धारक समय पर नवीनीकरण नहीं कर सकता, तो वह किसी और को दिए जा सकने से पहले lease पर कार्य करना बंद कर देता है।

मशीनों के बीच घड़ी भटकाव सीमित लेकिन वास्तविक है, इसलिए margin मायने रखता है। lease ID भी मायने रखती है: एक रुका धारक यह मानते हुए जाग सकता है कि वह अभी भी lease रखता है। downstream संसाधनों को lease ID एक [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/) के रूप में पास करना उन्हें बासी धारक के writes अस्वीकार करने देता है।

प्रतिभागी हैं:

- **समन्वयक (lease प्रबंधक)**: leases संग्रहीत करता है, देता है, नवीनीकृत करता है, और समाप्त करता है, सब अपनी एकदिश घड़ी उपयोग करते हुए।
- **Lease धारक**: lease प्राप्त करता है, नवीनीकृत करता है, और छोड़ता है, और वैधता का अपना सतर्क दृश्य ट्रैक करता है।
- **संरक्षित संसाधन**: वह job, partition, या डेटा जिसकी lease रक्षा करता है; आदर्श रूप से यह fencing token जाँचता है।
- **दावेदार**: दूसरे nodes जो lease मुक्त होने पर उसे प्राप्त करने की प्रतीक्षा करते हैं, अक्सर lease key पर नज़र रखकर।

## संरचना

```mermaid
sequenceDiagram
    participant A as Scheduler A
    participant C as Lease coordinator
    participant B as Scheduler B
    A->>C: acquire("billing-run", ttl 15s)
    C-->>A: granted, leaseId 41
    loop every 5s
        A->>C: renew("billing-run", 41)
        C-->>A: renewed
    end
    Note over A: process pauses or crashes
    B->>C: acquire("billing-run")
    C-->>B: held by A
    Note over C: no renewal for 15s, lease 41 expires
    B->>C: acquire("billing-run", ttl 15s)
    C-->>B: granted, leaseId 42
```

Scheduler A lease प्राप्त करता है और हर समाप्ति से काफ़ी पहले उसका नवीनीकरण करता है। जब A नवीनीकरण बंद करता है, तो समन्वयक पूरे TTL के लिए lease रखता है, क्योंकि वह नहीं बता सकता कि A मृत है या धीमा। केवल TTL बीतने के बाद B को lease मिलता है, एक ऊँची lease ID के साथ। अगर A बाद में जागता है, तो उसके अपने timer ने उसे पहले ही बता दिया है कि lease चला गया, और अगर वह फिर भी लिखने की कोशिश करता है, तो ऊँची lease ID भंडारण को उसे अस्वीकार करने देती है।

## उदाहरण

नीचे का समन्वयक उसका एक in-memory model है जो etcd जैसा एक सहमति-समर्थित भंडार देता है। यह `performance.now()`, एक एकदिश घड़ी, उपयोग करता है, इसलिए wall-clock समायोजन leases को बढ़ा या घटा नहीं सकते।

```typescript
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

export interface LeaseGrant {
  readonly name: string;
  readonly holder: string;
  readonly leaseId: number;
  readonly ttlMs: number;
}

interface LeaseRecord extends LeaseGrant {
  expiresAt: number; // coordinator's monotonic clock
}

export class LeaseCoordinator {
  private readonly leases = new Map<string, LeaseRecord>();
  private lastLeaseId = 0;

  constructor(private readonly now: () => number = () => performance.now()) {}

  acquire(name: string, holder: string, ttlMs: number): LeaseGrant | undefined {
    const current = this.leases.get(name);
    if (current && current.expiresAt > this.now()) return undefined;
    const record: LeaseRecord = {
      name, holder, ttlMs, leaseId: ++this.lastLeaseId, expiresAt: this.now() + ttlMs,
    };
    this.leases.set(name, record);
    return record;
  }

  renew(name: string, leaseId: number): boolean {
    const current = this.leases.get(name);
    if (!current || current.leaseId !== leaseId || current.expiresAt <= this.now()) return false;
    current.expiresAt = this.now() + current.ttlMs;
    return true;
  }

  release(name: string, leaseId: number): void {
    if (this.leases.get(name)?.leaseId === leaseId) this.leases.delete(name);
  }

  currentLeaseId(name: string): number | undefined {
    const current = this.leases.get(name);
    return current && current.expiresAt > this.now() ? current.leaseId : undefined;
  }
}
```

धारक एक सतर्क स्थानीय समय-सीमा रखता है, TTL के एक तिहाई पर नवीनीकरण करता है, और एक `AbortSignal` उजागर करता है जो उसी क्षण चलता है जब वह अब निश्चित नहीं हो सकता कि वह lease रखता है।

```typescript
export class LeaseHolder {
  private grant: LeaseGrant | undefined;
  private validUntil = 0;
  private renewTimer: NodeJS.Timeout | undefined;
  private controller = new AbortController();

  constructor(
    private readonly coordinator: LeaseCoordinator,
    private readonly name: string,
    private readonly nodeId: string,
    private readonly ttlMs = 15_000,
    private readonly driftMarginMs = 500,
  ) {}

  get leaseId(): number | undefined {
    return this.isValid() ? this.grant?.leaseId : undefined;
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  isValid(): boolean {
    return this.grant !== undefined && performance.now() < this.validUntil;
  }

  async tryAcquire(): Promise<boolean> {
    const sentAt = performance.now(); // start the clock before the request
    const grant = this.coordinator.acquire(this.name, this.nodeId, this.ttlMs);
    if (!grant) return false;
    this.grant = grant;
    this.controller = new AbortController();
    this.validUntil = sentAt + this.ttlMs - this.driftMarginMs;
    this.scheduleRenewal();
    return true;
  }

  private scheduleRenewal(): void {
    this.renewTimer = setTimeout(() => this.renew(), this.ttlMs / 3);
  }

  private renew(): void {
    if (!this.grant) return;
    const sentAt = performance.now();
    if (sentAt < this.validUntil && this.coordinator.renew(this.name, this.grant.leaseId)) {
      this.validUntil = sentAt + this.ttlMs - this.driftMarginMs;
      this.scheduleRenewal();
    } else {
      this.lose();
    }
  }

  release(): void {
    if (this.grant) this.coordinator.release(this.name, this.grant.leaseId);
    this.lose();
  }

  private lose(): void {
    clearTimeout(this.renewTimer);
    this.grant = undefined;
    this.controller.abort(new Error(`lease ${this.name} lost`));
  }
}
```

यहाँ दो scheduler instances billing run के लिए प्रतिस्पर्धा करते हैं। विजेता हर write के साथ अपनी lease ID पास करता है ताकि invoice भंडार एक बासी धारक को fence कर सके।

```typescript
interface InvoiceStore {
  writeInvoice(customerId: string, cents: number, fencingToken: number): Promise<void>;
}

async function runBillingIfLeader(holder: LeaseHolder, store: InvoiceStore, customers: string[]) {
  if (!(await holder.tryAcquire())) return "another instance is billing";
  try {
    for (const customerId of customers) {
      holder.signal.throwIfAborted(); // stop the moment the lease is in doubt
      const token = holder.leaseId;
      if (token === undefined) throw new Error("lease expired before write");
      await store.writeInvoice(customerId, 4_900, token);
    }
    return "billing complete";
  } finally {
    holder.release();
  }
}

const coordinator = new LeaseCoordinator();
const seenTokens = new Map<string, number>();
const store: InvoiceStore = {
  async writeInvoice(customerId, cents, token) {
    const highest = seenTokens.get("billing") ?? 0;
    if (token < highest) throw new Error(`stale lease ${token}; current is ${highest}`);
    seenTokens.set("billing", token);
    await sleep(5);
    console.log(`invoiced ${customerId} ${cents} cents under lease ${token}`);
  },
};

const a = new LeaseHolder(coordinator, "billing-run", "scheduler-a");
const b = new LeaseHolder(coordinator, "billing-run", "scheduler-b");
const results = await Promise.all([
  runBillingIfLeader(a, store, ["cus_1", "cus_2"]),
  runBillingIfLeader(b, store, ["cus_1", "cus_2"]),
]);
console.log(results); // one "billing complete", one "another instance is billing"
```

production में समन्वयक दूरस्थ है, इसलिए `acquire` और `renew` timeouts वाली नेटवर्क कॉल बन जाती हैं। महत्वपूर्ण हिस्से उस बदलाव से बचते हैं: स्थानीय समय-सीमा request भेजे जाने से पहले शुरू होती है, नवीनीकरण अंतराल दो या तीन विफल प्रयासों के लिए जगह छोड़ता है, और fencing token हर side effect के साथ यात्रा करता है।

## कब उपयोग करें

- एक समय में ठीक एक node को एक भूमिका निभानी चाहिए (scheduler, partition मालिक, एक समूह का leader), और विफलताओं से स्वचालित रूप से ठीक होना होगा।
- आप एक ऐसा अधिकार देते हैं जिसे धारक शायद कभी वापस न दे क्योंकि वह crash या अपहुँच हो सकता है: locks, cached कॉपियाँ, एक श्रेणी का स्वामित्व।
- एक replica को प्रति read एक सहमति दौर के बिना स्थानीय रूप से reads परोसने हैं, और आप घड़ी भटकाव सीमित कर सकते हैं (leader leases, श्रेणी leaseholders)।
- clients अल्पकालिक स्टेट (सर्विस पंजीकरण, उपस्थिति) पंजीकृत करते हैं जिसे client के ग़ायब होने पर ग़ायब हो जाना चाहिए।
- आपके पास पहले से etcd, ZooKeeper, Consul, या सशर्त writes वाले एक डेटाबेस जैसा एक सुसंगत समन्वयक है।

## कब उपयोग न करें

- शुद्धता इस पर निर्भर है कि धारक कभी एक उत्तराधिकारी से अतिव्याप्त न हो, और संरक्षित संसाधन एक fencing token नहीं जाँच सकता। एक रुकी प्रक्रिया अपने lease से अधिक जी सकती है; अकेला एक lease इसे नहीं रोक सकता।
- आपके nodes पर घड़ियाँ उछल सकती हैं या बेहद अलग दरों पर चल सकती हैं (अप्रबंधित hardware, निलंबित laptops, कुछ virtualized वातावरण) और आप भटकाव सीमित नहीं कर सकते।
- काम idempotent है और दोहराव हानिरहित हैं। इसे हर node पर चलाना, या एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) उपयोग करना, अनन्यता का समन्वय करने से सरल है।
- आपको केवल जीवंतता जानकारी चाहिए, अधिकार नहीं। एक [हार्टबीट](../हार्टबीट/) पर्याप्त है।
- समन्वयक स्वयं एक अकेला गैर-प्रतिकृत सर्वर है। उसकी विफलता सभी leases खोती है, और उसकी पुनर्प्राप्ति को कुछ भी नया देने से पहले सबसे लंबे TTL की प्रतीक्षा करनी होगी।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| crash हुए या विभाजित धारकों से स्वचालित रूप से ठीक होता है | पुनर्प्राप्ति एक पूरे TTL तक लेती है, जिसके दौरान संसाधन बिना मालिक का है |
| मृत को धीमे nodes से अलग करने की ज़रूरत नहीं | धारक और समन्वयक के बीच सीमित घड़ी भटकाव पर निर्भर है |
| नवीनीकरण एक जीवंतता संकेत के रूप में भी काम करते हैं | एक रुका धारक fenced न होने पर समाप्ति के बाद भी कार्य कर सकता है |
| leader और श्रेणी leases के लिए सस्ते स्थानीय reads सक्षम करता है | नवीनीकरण ट्रैफ़िक leases की संख्या के साथ बढ़ता है और TTL बढ़ने पर घटता है |
| सशर्त writes वाले किसी भी सुसंगत भंडार पर बनाना सरल | TTL चुनना बिना सार्वभौमिक उत्तर वाली एक वास्तविक समायोजन समस्या है |

केंद्रीय तनाव TTL है। एक छोटा TTL तेज़ failover लाता है लेकिन अधिक नवीनीकरण भार और जब एक धारक एक संक्षिप्त नेटवर्क या garbage collection विराम से टकराए तब अधिक झूठी समाप्तियाँ। एक लंबा TTL शांत और सस्ता है लेकिन एक वास्तविक विफलता के बाद संसाधन को अधिक देर अनाथ छोड़ता है। अधिकांश सिस्टम कुछ सेकंड और एक मिनट के बीच ठहरते हैं, TTL के एक तिहाई पर नवीनीकरण करते हैं, और fencing जोड़ते हैं ताकि एक झूठी समाप्ति भ्रष्ट डेटा के बजाय कुछ बर्बाद काम ख़र्च करे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एकदिश घड़ियाँ उपयोग करें।** अवधियाँ `performance.now()` या `process.hrtime.bigint()` से मापें, कभी `Date.now()` से नहीं, जो NTP के wall clock सुधारने पर उछल सकता है।
- **धारक की घड़ी जल्दी शुरू करें।** request भेजने से पहले समय रिकॉर्ड करें, response आने पर नहीं। तब नेटवर्क विलंब आपके पक्ष में काम करता है।
- **एक भटकाव margin घटाएँ।** मशीनों के बीच [clock drift](https://en.wikipedia.org/wiki/Clock_drift) आमतौर पर छोटा है, लेकिन TTL के कुछ प्रतिशत का एक margin उसे कवर करता है।
- **समन्वयक failover।** एक नया समन्वयक leader जो नहीं जानता कि मौजूदा leases का अंतिम नवीनीकरण कब हुआ, उसे मानना होगा कि वे अभी नवीनीकृत हुए और हर एक को समाप्त करने से पहले एक पूरा TTL देना होगा। Joshi का पैटर्न विवरण यह बिंदु बनाता है; यह leader बदलावों के पार leases को सुरक्षित रखता है।
- **side effects को fence करें।** हर अनुदान को एक सख़्ती से बढ़ती ID ([जनरेशन क्लॉक](../जनरेशन-क्लॉक/) शैली) दें और भंडारण से कम IDs अस्वीकार करवाएँ। Martin Kleppmann का वितरित locking विश्लेषण समझाता है कि यह क्यों आवश्यक है।
- **दावेदारों को watch करने दें।** polling के बजाय, दावेदार [स्टेट वॉच](../स्टेट-वॉच/) से lease key की सदस्यता ले सकते हैं और उसके हटाए या समाप्त होते ही प्राप्त करने की कोशिश कर सकते हैं।
- **एक injectable घड़ी से टेस्ट करें।** समन्वयक का `now` पैरामीटर टेस्ट को समय आगे बढ़ाने और बिना sleep किए समाप्ति सत्यापित करने देता है।

## ज्ञात उपयोग

- ग्रे और चेरिटन ने V वितरित सिस्टम में cached फ़ाइलों को सुसंगत रखने के लिए 1989 में leases प्रस्तुत किए।
- गूगल की Chubby lock सर्विस leases के साथ sessions और locks देती है, और Chubby का master स्वयं एक master lease रखता है।
- ईटीसीडी TTLs के साथ leases उजागर करता है; एक lease से जुड़ी keys उसके समाप्त होने पर हटाई जाती हैं, और etcd-आधारित leader election उन पर बनता है।
- अपाचे ज़ूकीपर sessions leases की तरह व्यवहार करते हैं: session के time out होने पर ephemeral nodes ग़ायब हो जाते हैं।
- क्यूबरनेटीज़ node heartbeats और controller replicas के बीच leader election के लिए `coordination.k8s.io` API समूह में Lease objects उपयोग करता है।
- कॉकरोचडीबी हर range को एक leaseholder सौंपता है जो उस range के लिए reads परोसता है और writes का समन्वय करता है।
- एचडीएफ़एस clients उन फ़ाइलों पर leases रखते हैं जिन्हें वे लिख रहे हैं, जिन्हें NameNode उनके समाप्त होने पर पुनर्प्राप्त करता है।

## संबंधित पैटर्न

- [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/): एक lock एक lease का एक उपयोग है; lock को समय-सीमित बनाना वह है जो उसे एक crash हुए धारक से बचने देता है।
- [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/): संसाधनों को उस धारक से बचाता है जिसका lease उसके रुके रहते समाप्त हो गया।
- [हार्टबीट](../हार्टबीट/): अधिकार दिए बिना जीवंतता रिपोर्ट करता है; lease नवीनीकरण दोनों ढोते हैं।
- [लीडर चुनाव](../लीडर-चुनाव/): चुना leader अक्सर एक lease रखता है जो परिभाषित करता है कि उसके नेतृत्व की कितनी देर गारंटी है।
- [जनरेशन क्लॉक](../जनरेशन-क्लॉक/): बढ़ती lease IDs क्रमिक धारकों को क्रमबद्ध करने के लिए पीढ़ियों के रूप में कार्य करती हैं।
- [स्टेट वॉच](../स्टेट-वॉच/): दावेदारों को एक lease के छोड़े या समाप्त होने पर प्रतिक्रिया करने देता है।
- [क्लॉक-बाउंड वेट](../क्लॉक-बाउंड-वेट/): एक और पैटर्न जो सीमित घड़ी अनिश्चितता को एक शुद्धता तर्क में बदलता है।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): समन्वयक lease स्टेट को कैसे टिकाऊ और सुसंगत रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Cary G. Gray और David R. Cheriton, “Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency”, Proceedings of the 12th ACM Symposium on Operating Systems Principles (SOSP), 1989। <https://doi.org/10.1145/74850.74870>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, “Lease”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/lease.html>
- Mike Burrows, “The Chubby lock service for loosely-coupled distributed systems”, OSDI 2006। <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Martin Kleppmann, “How to do distributed locking”, 2016। <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 8, “The Trouble with Distributed Systems”। <https://dataintensive.net/>
- Kubernetes दस्तावेज़ीकरण, “Leases”। <https://kubernetes.io/docs/concepts/architecture/leases/>
- etcd दस्तावेज़ीकरण, “etcd API” (lease API)। <https://etcd.io/docs/v3.5/learning/api/>
- Wikipedia, “Lease (computer science)”। <https://en.wikipedia.org/wiki/Lease_(computer_science)>
