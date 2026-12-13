---
title: लीडर चुनाव
slug: लीडर-चुनाव
category: distributed-systems
kind: pattern
summary: परस्पर बदलने योग्य इंस्टेंस के एक समूह को साझा काम के समन्वय के लिए उनमें से ठीक एक पर सहमत होने दें, और उसके विफल होने पर स्वचालित रूप से एक प्रतिस्थापन चुनें।
aliases:
  - लीडर इलेक्शन
  - नेता चुनाव
  - Leader Election
  - Master Election
tags:
  - coordination
  - high-availability
  - cloud
  - distributed-systems
related:
  - लीडर-और-फ़ॉलोअर
  - लीज़
  - फ़ेंसिंग-टोकन
  - जनरेशन-क्लॉक
  - हार्टबीट
  - डिस्ट्रिब्यूटेड-लॉक
  - इमर्जेंट-लीडर
  - कोरम
---
# लीडर चुनाव

## सारांश

Leader election वह तरीक़ा है जिससे समान इंस्टेंस का एक समूह उनमें से एक को ऐसा काम करने के लिए चुनता है जो ठीक एक जगह होना चाहिए: एक निर्धारित job चलाना, partitions देना, या writes क्रमबद्ध करना। चुना गया leader भूमिका तब तक रखता है जब तक वह विफल न हो या उसे छोड़ न दे, और बाक़ी तैयार खड़े रहते हैं, संभालने को तैयार। अच्छी तरह किया जाए तो, कभी एक से अधिक ऐसा leader नहीं होता जिसके कार्य प्रभावी हों, और बिना leader का अंतराल छोटा रहता है।

## अन्य नाम

master चुनाव (Master Election, पुराना उपयोग)। cloud आर्किटेक्चर सूचियों में यह बस Leader Election पैटर्न के रूप में दिखता है।

## उद्देश्य

सहयोगी इंस्टेंस के एक संग्रह के कार्यों का समन्वय करें, एक को दूसरों के प्रबंधन या ऐसा कार्य करने के लिए ज़िम्मेदार leader चुनकर जो समवर्ती रूप से नहीं चलना चाहिए, और उसकी विफलता का पता लगाएँ ताकि एक नया leader मानव हस्तक्षेप के बिना संभाल ले।

## समस्या

एक बिलिंग सर्विस एक load balancer के पीछे छह समान containers के रूप में चलती है। हर रात 01:00 बजे उसे पिछले दिन के invoices बनाने होंगे। अगर कोई इंस्टेंस job नहीं चलाता, तो ग्राहकों को बिल नहीं किया जाता। अगर दो चलाते हैं, तो ग्राहकों को दो बार बिल किया जाता है।

पहला संस्करण cron schedule एक नामित container, “billing-0”, में रखता है। यह तब तक काम करता है जब तक billing-0 को 00:59 पर दूसरे host पर फिर से निर्धारित नहीं किया जाता और वह ट्रिगर के बाद 01:03 पर वापस आता है। दूसरा संस्करण हर container को job चलाने देता है और डुप्लिकेट रोकने के लिए एक डेटाबेस unique constraint पर निर्भर करता है, जो invoice पंक्तियों के लिए काम करता है लेकिन उन ईमेल और भुगतान-प्रदाता कॉल के लिए नहीं जो job भी करता है।

आप वास्तव में जो चाहते हैं वह है छह containers का लगातार सहमत होना कि उनमें से कौन प्रभारी है, उस एक का जानना कि वह प्रभारी है, और दूसरों का उसके ग़ायब होने पर जल्दी ध्यान देना। आप यह भी चाहते हैं कि एक leader जिसे रोका गया था (एक लंबे garbage collection, एक जमी virtual machine, या एक नेटवर्क विभाजन से) यह मानते हुए जागने पर नुक़सान न कर सके कि वह अभी भी नेतृत्व करता है।

## संदर्भ और प्रभावी कारक

- **इंस्टेंस परस्पर बदलने योग्य और फेंकने योग्य हैं।** उनमें से कोई भी किसी भी समय रोका, स्थानांतरित, या scale किया जा सकता है।
- **कुछ काम एक समय में ठीक एक बार होना चाहिए।** समवर्ती निष्पादन डुप्लिकेट, विवाद, या भ्रष्ट साझा स्टेट पैदा करता है।
- **विफलता पहचान अपूर्ण है।** उत्तर देना बंद करने वाला leader मृत, धीमा, या कटा हुआ हो सकता है। आप बाहर से नहीं बता सकते कि कौन सा।
- **घड़ियाँ भटकती हैं और प्रक्रियाएँ रुकती हैं।** एक leader मान सकता है कि उसका term सबके आगे बढ़ जाने के सेकंडों बाद तक वैध है।
- **चुनाव उपलब्धता की क़ीमत लेते हैं।** जब कोई leader मौजूद नहीं, तो समन्वित काम रुकता है। छोटे timeouts उस अंतराल को छोटा करते हैं लेकिन झूठे चुनाव ट्रिगर करते हैं।
- **इन्फ्रास्ट्रक्चर पहले से मौजूद हो सकता है।** कई प्लेटफ़ॉर्म एक सुसंगत भंडार (etcd, Apache ZooKeeper, एक cloud blob lease, एक डेटाबेस) देते हैं जो आपके लिए चुनाव का निर्णय कर सकता है।

## समाधान

सत्य का एक अकेला स्रोत उपयोग करें जो एक atomic, सुसंगत निर्णय ले सके, और नेतृत्व को उस पर एक समय-सीमित दावा बनाएँ।

दो व्यापक दृष्टिकोण हैं:

- **एक समन्वय सर्विस को सौंपें।** इंस्टेंस compare-and-set अर्थ और एक time-to-live के साथ एक रिकॉर्ड बनाने या नवीनीकृत करने के लिए प्रतिस्पर्धा करते हैं: एक [लीज़](../लीज़/)। जो सफल होता है वह lease समाप्त होने तक leader है। Kubernetes Lease objects, etcd का election API, ZooKeeper ephemeral sequential nodes, और cloud storage blob leases सभी इसी तरह काम करते हैं। अधिकांश application डेवलपर्स को यही उपयोग करना चाहिए।
- **nodes के बीच स्वयं एक चुनाव एल्गोरिदम चलाएँ।** nodes वोट देते हैं, और एक उम्मीदवार जो एक नए term के लिए वोटों का एक [कोरम](../कोरम/) एकत्र करता है जीतता है, जैसे Raft में। [bully algorithm](https://en.wikipedia.org/wiki/Bully_algorithm) जैसे क्लासिक एल्गोरिदम सबसे ऊँचे पहचानकर्ता वाला node चुनते हैं। समन्वय सर्विस और डेटाबेस आंतरिक रूप से [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/) इसी तरह लागू करते हैं।

किसी भी तरह, हर नए नेतृत्व term को एक सख़्ती से बढ़ती संख्या मिलती है, एक [जनरेशन क्लॉक](../जनरेशन-क्लॉक/)। leader वह संख्या साझा संसाधनों को प्रभावित करने वाले हर कार्य के साथ भेजता है, और वे संसाधन एक पुरानी संख्या ढोने वाले कार्यों को अस्वीकार करते हैं। वह संख्या एक [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/) है, और यही एक रुके पूर्व-leader को हानिरहित बनाती है।

प्रतिभागी हैं:

- **उम्मीदवार**: वे इंस्टेंस जो नेतृत्व करना चाहते हैं।
- **मध्यस्थ**: सुसंगत भंडार या quorum जो तय करता है कि कौन जीता।
- **Leader**: विजेता; यह अपना दावा नवीनीकृत करता है और समन्वित काम करता है।
- **Followers**: हारने वाले; वे leader के दावे के समाप्त होने पर नज़र रखते हैं।
- **संरक्षित संसाधन**: डेटाबेस या सर्विस जो fencing tokens जाँचती हैं।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Follower
    Follower --> Candidate: lease missing or expired
    Candidate --> Leader: compare-and-set won (generation + 1)
    Candidate --> Follower: another instance won
    Leader --> Leader: renewal succeeded
    Leader --> Follower: renewal failed or local deadline passed
    Leader --> [*]: graceful shutdown releases lease
```

हर इंस्टेंस एक follower के रूप में शुरू होता है और आवधिक रूप से lease रिकॉर्ड पढ़ता है। अगर रिकॉर्ड लापता या समाप्त है, तो यह एक compare-and-set से उसका दावा करने की कोशिश करता है जो पीढ़ी बढ़ाता है। ठीक एक दावा सफल होता है। विजेता lease अवधि के काफ़ी भीतर एक timer पर नवीनीकृत करता है। अगर एक नवीनीकरण विफल होता है, या अगर leader अपनी रूढ़िवादी समय सीमा से पहले नवीनीकृत नहीं कर सकता, तो वह तुरंत नेतृत्व बंद कर देता है, भले ही उसे यक़ीन न हो कि किसी और ने संभाला है।

## उदाहरण

नीचे का elector किसी भी ऐसे भंडार के विरुद्ध काम करता है जो versioned compare-and-set देता है, जैसे etcd, एक version column वाली SQL पंक्ति, या Kubernetes Lease objects। यह केवल साझा समाप्ति के लिए wall-clock समय और पद छोड़ने का समय तय करने के लिए एक स्थानीय एकदिश घड़ी उपयोग करता है।

```typescript
export interface LeaseRecord {
  holder: string;
  generation: number;
  expiresAt: number; // wall-clock epoch milliseconds, shared by all candidates
}

export interface LeaseStore {
  read(key: string): Promise<{ record: LeaseRecord; version: number } | undefined>;
  /** Writes only if the stored version still equals expectedVersion (null means "must not exist"). */
  compareAndSet(key: string, expectedVersion: number | null, record: LeaseRecord): Promise<boolean>;
  delete(key: string, expectedVersion: number): Promise<void>;
}

export interface Leadership {
  generation: number; // use as the fencing token
  signal: AbortSignal; // aborted the moment leadership is lost
}

export interface ElectorOptions {
  leaseMs: number;
  renewEveryMs: number;
  clockSkewMs: number;
  wallClock?: () => number;
  monotonic?: () => number;
}

export class LeaderElector {
  private version: number | null = null;
  private current: { generation: number; controller: AbortController; deadline: number } | undefined;
  private timers: ReturnType<typeof setInterval>[] = [];
  private inFlight = false;
  private readonly wallClock: () => number;
  private readonly monotonic: () => number;

  constructor(
    private readonly store: LeaseStore,
    private readonly key: string,
    private readonly candidateId: string,
    private readonly options: ElectorOptions,
    private readonly onElected: (leadership: Leadership) => void,
  ) {
    this.wallClock = options.wallClock ?? Date.now;
    this.monotonic = options.monotonic ?? (() => performance.now());
  }

  get isLeader(): boolean {
    return this.current !== undefined && this.monotonic() < this.current.deadline;
  }

  start(): void {
    void this.tick();
    this.timers.push(
      setInterval(() => void this.tick(), this.options.renewEveryMs),
      setInterval(() => this.checkDeadline(), 250), // watchdog, independent of the store
    );
  }

  async stop(): Promise<void> {
    for (const timer of this.timers) clearInterval(timer);
    if (this.current && this.version !== null) await this.store.delete(this.key, this.version);
    this.stepDown();
  }

  private async tick(): Promise<void> {
    if (this.inFlight) return; // a slow store must not cause overlapping claims
    this.inFlight = true;
    const startedAt = this.monotonic();
    try {
      const existing = await this.store.read(this.key);
      const now = this.wallClock();
      const mine = existing?.record.holder === this.candidateId && this.current !== undefined;
      const expired = !existing || now > existing.record.expiresAt + this.options.clockSkewMs;

      if (!mine && !expired) {
        this.stepDown(); // someone else holds a valid lease
        return;
      }

      const generation = mine ? existing!.record.generation : (existing?.record.generation ?? 0) + 1;
      const record: LeaseRecord = { holder: this.candidateId, generation, expiresAt: now + this.options.leaseMs };
      const won = await this.store.compareAndSet(this.key, existing?.version ?? null, record);
      if (!won) {
        this.stepDown();
        return;
      }

      this.version = (existing?.version ?? 0) + 1;
      // Count the lease from when we started asking, minus a safety margin.
      const deadline = startedAt + this.options.leaseMs - this.options.clockSkewMs;
      if (this.current) {
        this.current.deadline = deadline;
      } else {
        const controller = new AbortController();
        this.current = { generation, controller, deadline };
        this.onElected({ generation, signal: controller.signal });
      }
    } catch (error) {
      console.warn("lease renewal failed", error); // the watchdog steps down if this persists
    } finally {
      this.inFlight = false;
    }
  }

  private checkDeadline(): void {
    if (this.current && this.monotonic() >= this.current.deadline) this.stepDown();
  }

  private stepDown(): void {
    if (!this.current) return;
    this.current.controller.abort(new Error("leadership lost"));
    this.current = undefined;
    this.version = null;
  }
}
```

उदाहरण मानता है कि भंडार हर सफल write पर वर्ज़न को एक से बढ़ाता है। हर बिलिंग container elector चलाता है; केवल leader रात्रिकालीन job चलाता है, और नेतृत्व खोते ही job रुक जाता है। invoice डेटाबेस में हर write पीढ़ी को एक fencing token के रूप में ढोता है।

```typescript
interface InvoiceRepository {
  customersToBill(day: string): Promise<string[]>;
  /** Rejects the write if a newer fencing token has already been recorded for this day. */
  createInvoice(customerId: string, day: string, fencingToken: number): Promise<void>;
}

declare const leaseStore: LeaseStore;
declare const invoices: InvoiceRepository;
declare function previousDay(): string;
declare function waitUntilNextRun(signal: AbortSignal): Promise<void>;

const elector = new LeaderElector(
  leaseStore,
  "billing/nightly-invoicing",
  process.env.HOSTNAME ?? "billing-local",
  { leaseMs: 15_000, renewEveryMs: 5_000, clockSkewMs: 1_000 },
  ({ generation, signal }) => void runInvoicingWhileLeader(generation, signal),
);

async function runInvoicingWhileLeader(fencingToken: number, signal: AbortSignal): Promise<void> {
  console.info("elected leader for nightly invoicing, generation " + fencingToken);
  while (!signal.aborted) {
    await waitUntilNextRun(signal);
    const day = previousDay();
    for (const customerId of await invoices.customersToBill(day)) {
      if (signal.aborted) return; // stop the moment we are no longer leader
      await invoices.createInvoice(customerId, day, fencingToken);
    }
  }
}

elector.start();
process.once("SIGTERM", () => void elector.stop());
```

दो परतें invoices की रक्षा करती हैं। abort संकेत एक ऐसे leader को रोकता है जो जानता है कि उसने lease खोई। fencing token एक ऐसे को रोकता है जो नहीं जानता, उदाहरण के लिए एक container जो loop के बीच 20 सेकंड के लिए जम गया: जब वह फिर शुरू होता है और पीढ़ी 41 के साथ `createInvoice` कॉल करता है, तो repository पहले ही पीढ़ी 42 देख चुकी है और इनकार करती है।

## कब उपयोग करें

- एक कार्य को एक समय में ठीक एक इंस्टेंस पर चलना होगा: निर्धारित jobs, queue partition आवंटन, cache warmers, या सफ़ाई sweeps।
- आपकी सर्विस के इंस्टेंस समान हैं और आ-जा सकते हैं, इसलिए कॉन्फ़िगरेशन में किसी एक को नामित नहीं किया जा सकता।
- एक cluster को ऑपरेशन क्रमबद्ध करने या metadata रखने के लिए एक समन्वयक चाहिए, जो [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/) का आधार है।
- आप पहले से एक ऐसा सुसंगत भंडार चलाते हैं, या उपयोग कर सकते हैं, जो समाप्ति के साथ compare-and-set सपोर्ट करता है।
- failover के दौरान समन्वित काम में एक छोटा विराम (सेकंड) स्वीकार्य है।

## कब उपयोग न करें

- काम को बाँटा जा सकता है ताकि हर इंस्टेंस अपना हिस्सा सुरक्षित रूप से संभाले, उदाहरण के लिए एक queue पर [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के साथ। कोई समन्वयक नहीं मतलब कोई चुनाव नहीं और धीमेपन का कोई अकेला बिंदु नहीं।
- आपको एक संसाधन पर एक ऑपरेशन के चारों ओर अल्पकालिक पारस्परिक बहिष्करण चाहिए, न कि एक दीर्घकालिक भूमिका। एक [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/) उपयोग करें, जो उसी lease यांत्रिकी पर बना है लेकिन हर ऑपरेशन के बाद छोड़ा जाता है।
- सदस्यता पहले से क्रमित और स्थिर है, और आप वोटिंग के बिना leader व्युत्पन्न कर सकते हैं, जैसे “cluster का सबसे पुराना सदस्य”। वह [इमर्जेंट लीडर](../इमर्जेंट-लीडर/) है।
- डुप्लिकेट हानिरहित हैं या idempotent ऑपरेशनों से हानिरहित बनाए जा सकते हैं। job हर जगह चलाना और डुप्लिकेट हटाना सरल हो सकता है।
- आप एक सुसंगत मध्यस्थ नहीं दे सकते। एक अंततः सुसंगत भंडार पर, या केवल timeouts से, एक चुनाव एक साथ दो leaders चुन सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| ठीक एक इंस्टेंस समन्वय करता है, जो विवाद हटाता है | leader failover मोटे तौर पर lease अवधि का अंतराल छोड़ता है |
| failover स्वचालित है और किसी संचालक की ज़रूरत नहीं | मध्यस्थ एक महत्वपूर्ण निर्भरता है जिसे स्वयं अत्यधिक उपलब्ध होना होगा |
| साधारण, समान, फेंकने योग्य इंस्टेंस के साथ काम करता है | जब तक संसाधन fencing tokens न जाँचें, रुके या विभाजित पूर्व-leaders फिर भी कार्य कर सकते हैं |
| व्यापक रूप से उपलब्ध primitives (etcd, ZooKeeper, cloud leases) पर बनता है | अगर बहुत अधिक काम केंद्रीकृत हो तो leader एक बाधा बन सकता है |
| पीढ़ियाँ नेतृत्व इतिहास को ऑडिट योग्य बनाती हैं | घड़ी विचलन और timeouts को सावधान, रूढ़िवादी tuning चाहिए |

केंद्रीय तनाव पहचान गति और झूठे failovers के बीच है। एक छोटी lease का मतलब है एक मृत leader जल्दी बदला जाता है, लेकिन एक garbage-collection विराम या नेटवर्क हिचकी एक स्वस्थ leader की भूमिका छीन सकती है, उथल-पुथल और दोहराया startup काम पैदा करते हुए। एक लंबी lease स्थिर है लेकिन एक वास्तविक विफलता के बाद काम को अधिक देर अधूरा छोड़ती है। जो रुकावट आप सह सकते हैं उससे lease चुनें, फिर leader के कार्यों को fencing tokens से समय की परवाह किए बिना सुरक्षित बनाएँ, क्योंकि कोई timeout सेटिंग एक ही क्षण में दो इंस्टेंस के नेतृत्व मानने की संभावना को ख़ारिज नहीं कर सकती।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **leader को अपनी घड़ी पर पद छोड़ना होगा।** बताए जाने की प्रतीक्षा न करें। नवीनीकरण request भेजने के समय से एक स्थानीय समय सीमा ट्रैक करें, एक एकदिश घड़ी उपयोग करके, और उसके बीतने पर काम बंद करें।
- **lease के काफ़ी भीतर नवीनीकृत करें।** हर lease अवधि के एक-तिहाई पर नवीनीकरण एक या दो विफल नवीनीकरण सहता है।
- **हर साइड इफ़ेक्ट को fence करें।** पीढ़ी को डेटाबेस और सर्विस को दें और उनसे पुराने मान अस्वीकार करवाएँ। distributed locking पर Martin Kleppmann का निबंध दिखाता है कि अकेली leases सुरक्षा की गारंटी क्यों नहीं दे सकतीं।
- **shutdown पर छोड़ें।** graceful shutdown के दौरान lease हटाएँ या समाप्त करें ताकि एक उत्तराधिकारी एक timeout के बाद के बजाय तुरंत संभाले।
- **जहाँ संभव हो polling के बजाय watch करें।** ZooKeeper watches और etcd का election API followers को leader की key ग़ायब होते ही सूचित करते हैं।
- **झुंड से बचें।** ZooKeeper में, हर उम्मीदवार क्रम में केवल अपने ठीक पहले वाले node को watch करता है, बजाय सभी के leader को watch करने के, ताकि एक leader बदलाव सैकड़ों के बजाय एक प्रक्रिया जगाए।
- **नेतृत्व उजागर करें।** “is leader” और वर्तमान पीढ़ी को metrics के रूप में रिपोर्ट करें। एक साथ नेतृत्व रिपोर्ट करने वाले दो इंस्टेंस एक alert है, जिज्ञासा नहीं।

## ज्ञात उपयोग

- क्यूबरनेटीज़ control-plane घटक जैसे controller manager और scheduler leader election के लिए Lease objects उपयोग करते हैं, और client-go library कस्टम controllers के लिए एक leader-election सहायक देती है।
- ईटीसीडी अपने concurrency package में एक election API देता है, leases और revisions पर बना।
- अपाचे ज़ूकीपर ephemeral sequential nodes का उपयोग करते हुए एक leader election नुस्ख़ा दस्तावेज़ित करता है।
- ईटीसीडी, हाशीकॉर्प Consul, और कॉकरोचडीबी जैसे Raft-आधारित सिस्टम हर term के लिए बहुमत वोट से leaders चुनते हैं।
- गूगल की Chubby lock सर्विस बड़े हिस्से में Google File System और Bigtable जैसे सिस्टम के लिए leader election का समर्थन करने के लिए डिज़ाइन की गई थी।
- एज़्योर का Leader Election पैटर्न मार्गदर्शन cloud सर्विस इंस्टेंस के बीच एक पारस्परिक-बहिष्करण तंत्र के रूप में एक blob storage lease उपयोग करने का वर्णन करता है।

## संबंधित पैटर्न

- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): वह प्रतिकृति व्यवस्था जिसे leader election संभव बनाता है।
- [लीज़](../लीज़/): समय-सीमित दावा जिस पर अधिकांश व्यावहारिक चुनाव निर्भर हैं।
- [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/): पीढ़ी संख्या जो बासी leaders को हानिरहित बनाती है।
- [जनरेशन क्लॉक](../जनरेशन-क्लॉक/): हर नेतृत्व term को संख्या देता है ताकि सबसे नया जीते।
- [हार्टबीट](../हार्टबीट/): followers कैसे पता लगाते हैं कि leader चला गया है।
- [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/): उन्हीं primitives पर बना अल्पकालिक पारस्परिक बहिष्करण।
- [इमर्जेंट लीडर](../इमर्जेंट-लीडर/): एक चुनाव चलाने के बजाय सदस्यता क्रम से leader व्युत्पन्न करता है।
- [कोरम](../कोरम/): सहमति-आधारित चुनावों द्वारा उपयोग किया बहुमत वोट।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Leader Election pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। अध्याय “Leader and Followers”, “Generation Clock”, और “Emergent Leader”। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Marc Brooker, “Leader election in distributed systems”, Amazon Builders' Library, 2019। <https://aws.amazon.com/builders-library/leader-election-in-distributed-systems/>
- Hector Garcia-Molina, “Elections in a Distributed Computing System”, *IEEE Transactions on Computers* C-31(1), 1982।
- Cary Gray और David Cheriton, “Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency”, ACM Symposium on Operating Systems Principles (SOSP), 1989।
- Mike Burrows, “The Chubby lock service for loosely-coupled distributed systems”, OSDI, 2006। <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, USENIX Annual Technical Conference, 2014। <https://raft.github.io/raft.pdf>
- Martin Kleppmann, “How to do distributed locking”, 2016। <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Kubernetes दस्तावेज़ीकरण, “Leases”। <https://kubernetes.io/docs/concepts/architecture/leases/>
- Wikipedia, “Leader election”। <https://en.wikipedia.org/wiki/Leader_election>
