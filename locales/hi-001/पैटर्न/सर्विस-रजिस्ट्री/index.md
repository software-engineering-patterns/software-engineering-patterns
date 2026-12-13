---
title: सर्विस रजिस्ट्री
slug: सर्विस-रजिस्ट्री
category: microservices
kind: pattern
summary: सर्विस instances और उनके नेटवर्क स्थानों का एक जीवित डेटाबेस रखें, ताकि clients और routers runtime पर स्वस्थ instances पा सकें।
aliases:
  - सर्विस रजिस्ट्री
  - सेवा पंजी
  - सर्विस निर्देशिका
  - Service Registry
  - Service Directory
  - Discovery Server
tags:
  - microservices
  - service-discovery
  - distributed-systems
  - infrastructure
related:
  - क्लाइंट-साइड-डिस्कवरी
  - सर्वर-साइड-डिस्कवरी
  - सेल्फ़-रजिस्ट्रेशन
  - थर्ड-पार्टी-रजिस्ट्रेशन
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - हार्टबीट
  - लीज़
  - रजिस्ट्री
---
# सर्विस रजिस्ट्री

## सारांश

एक सर्विस रजिस्ट्री एक सिस्टम में सर्विसों, हर एक के लिए वर्तमान में चल रहे instances, और उन तक कहाँ पहुँचना है, का एक डेटाबेस है। instances शुरू होने पर जोड़े जाते हैं और रुकने या स्वास्थ्य जाँचों का उत्तर देना बंद करने पर हटाए जाते हैं। clients, gateways, और load balancers इसे `payments` जैसे एक तार्किक नाम को पतों की एक वर्तमान सूची में बदलने के लिए query करते हैं।

## अन्य नाम

सर्विस निर्देशिका (Service Directory), खोज सर्वर (Discovery Server), सर्विस सूची (Service Catalog, कुछ उत्पादों में)। *Patterns of Enterprise Application Architecture* के object-स्तर [रजिस्ट्री](../रजिस्ट्री/) से भ्रमित न हों, जो दूसरे objects खोजने के लिए एक प्रसिद्ध in-process object है, न ही एक container image registry से।

## उद्देश्य

सर्विस नामों से स्वस्थ instance पतों तक एक आधिकारिक, लगातार अपडेट mapping बनाए रखकर सर्विस उपभोक्ताओं को सर्विस प्रदाताओं के नेटवर्क स्थानों से अलग करें।

## समस्या

एक payments सर्विस एक autoscaled cluster पर चलती है। एक शांत सुबह तीन instances हैं; दोपहर के भोजन के समय चौदह। हर एक को शुरू होने पर container scheduler द्वारा सौंपा एक IP पता और port मिलता है। rolling तैनातियाँ सप्ताह में कई बार हर instance को बदलती हैं, और कभी-कभार एक instance crash होकर एक अलग host पर फिर से schedule होता है।

Checkout सर्विस को Payments कॉल करना है। `10.0.4.17:8080` और साथियों को सूचीबद्ध करने वाली एक कॉन्फ़िगरेशन फ़ाइल मिनटों में ग़लत हो जाती है। एक निश्चित load balancer पते की ओर इशारा करना मदद करता है, लेकिन किसी को अभी भी load balancer को बताना होगा कि कौन से instances मौजूद हैं और कौन से स्वस्थ। एक स्थैतिक DNS रिकॉर्ड बदलने में धीमा है और स्वास्थ्य को अनदेखा करता है। जो कुछ भी उत्तर देता है “Payments अभी कहाँ है?” उसे बेड़े जितनी तेज़ी से बदलना होगा, और मर चुके instances के पते देना बंद करना होगा।

## संदर्भ और प्रभावी कारक

- **instances गतिशील हैं।** autoscaling, तैनातियाँ, और विफलताएँ पते लगातार बदलती हैं।
- **उपभोक्ता स्थिर नाम चाहते हैं।** कोड को “payments” कहना चाहिए, एक IP पता नहीं।
- **बासी प्रविष्टियाँ त्रुटियाँ पैदा करती हैं।** एक मृत instance को ट्रैफ़िक route करने में timeouts और पुनःप्रयास लगते हैं।
- **registry महत्वपूर्ण है।** अगर कुछ भी कुछ नहीं पा सकता, तो पूरा सिस्टम रुकता है, इसलिए इसे अत्यधिक उपलब्ध होना चाहिए।
- **सुसंगतता बनाम उपलब्धता।** एक नेटवर्क विभाजन के दौरान, क्या registry को उत्तर देने से इनकार करना चाहिए या संभवतः बासी डेटा के साथ उत्तर देना चाहिए? ([CAP theorem](https://en.wikipedia.org/wiki/CAP_theorem) देखें।)
- **lookup भार ऊँचा है।** हर कॉल एक lookup बन सकती है; उपभोक्ताओं को caching और बदलाव सूचनाएँ चाहिए।

## समाधान

एक समर्पित, प्रतिकृत registry सर्विस चलाएँ। यह एक छोटा API उजागर करती है:

- **पंजीकरण**: एक instance (या उसकी ओर से कुछ) सर्विस नाम, instance ID, पता, port, और version, zone, और protocol जैसा metadata रिकॉर्ड करता है।
- **नवीनीकरण या स्वास्थ्य जाँच**: registry सीखती है कि एक instance अभी भी जीवित है, या तो एक समय-सीमित [लीज़](../लीज़/) के [हार्टबीट](../हार्टबीट/) नवीनीकरण से या एक [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) endpoint को सक्रिय रूप से जाँचकर।
- **पंजीकरण रद्द**: एक instance सुरुचिपूर्ण shutdown पर हटाया जाता है, या स्वचालित रूप से जब उसका lease समाप्त होता है या स्वास्थ्य जाँचें विफल होती हैं।
- **Query और watch**: उपभोक्ता एक सर्विस के स्वस्थ instances माँगते हैं, और polling के बजाय बदलावों की सदस्यता ले सकते हैं।

दो और निर्णय आपके discovery डिज़ाइन के बाक़ी हिस्से को आकार देते हैं:

- **कौन पंजीकृत करता है?** instance स्वयं ([सेल्फ़ रजिस्ट्रेशन](../सेल्फ़-रजिस्ट्रेशन/)) या एक अलग registrar जो तैनाती प्लेटफ़ॉर्म पर नज़र रखता है ([थर्ड-पार्टी रजिस्ट्रेशन](../थर्ड-पार्टी-रजिस्ट्रेशन/))।
- **कौन query करता है?** कॉल करने वाला client ([क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/)) या बीच में एक router, load balancer, या gateway ([सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/))।

प्रतिभागी हैं:

- **Registry**: instance रिकॉर्डों का प्रतिकृत भंडार, आमतौर पर [Raft](https://en.wikipedia.org/wiki/Raft_(algorithm)) जैसे एक सहमति protocol या peer प्रतिकृति पर बना।
- **सर्विस instance**: एक पते वाली सर्विस की एक चल रही कॉपी।
- **Registrar**: instance स्वयं या एक प्लेटफ़ॉर्म component जो रिकॉर्ड लिखता है।
- **उपभोक्ता**: एक client, gateway, या router जो रिकॉर्ड पढ़ता है।
- **स्वास्थ्य जाँचकर्ता**: वह तंत्र जो तय करता है कि कौन से रिकॉर्ड अभी भी मान्य हैं।

## संरचना

```mermaid
sequenceDiagram
    participant P as Payments instance
    participant R as Service registry
    participant C as Checkout (consumer)
    P->>R: register(payments, 10.0.4.17:8080, ttl=15s)
    loop every 5s
        P->>R: renew(instanceId)
    end
    C->>R: lookup(payments)
    R-->>C: [10.0.4.17:8080, 10.0.6.3:8080]
    C->>P: POST /charges
    Note over P,R: instance crashes, renewals stop
    R->>R: lease expires, remove instance
    R-->>C: change notification: instance removed
```

instance एक time to live (TTL) के साथ पंजीकृत होता है और उसे एक निश्चित अंतराल पर नवीनीकृत करता है। उपभोक्ता वर्तमान सूची खोजता है और उसे cache करता है। जब नवीनीकरण रुकते हैं, तो lease समाप्त होता है और registry instance को हटाकर watchers को सूचित करती है, इसलिए उपभोक्ता लगभग एक TTL के भीतर उसे ट्रैफ़िक भेजना बंद करते हैं।

## उदाहरण

यह in-memory registry मुख्य यांत्रिकी दिखाती है: lease-आधारित पंजीकरण, समाप्ति, metadata से filtering, और versioned watches जो उपभोक्ताओं को polling के बजाय बदलावों की प्रतीक्षा करने देते हैं। एक production registry इस स्थिति को कई nodes पर प्रतिकृत करेगी।

```typescript
export interface InstanceRecord {
  service: string;
  instanceId: string;
  host: string;
  port: number;
  metadata: Record<string, string>; // e.g. { version: "2.3.1", zone: "us-east-1a" }
}

interface Entry extends InstanceRecord {
  expiresAt: number;
}

type Watcher = (instances: InstanceRecord[], index: number) => void;

export class ServiceRegistry {
  private readonly entries = new Map<string, Map<string, Entry>>();
  private readonly watchers = new Map<string, Set<Watcher>>();
  private index = 0; // increases on every change, like a version number
  private readonly sweeper: ReturnType<typeof setInterval>;

  constructor(
    private readonly ttlMs = 15_000,
    private readonly now: () => number = Date.now,
  ) {
    this.sweeper = setInterval(() => this.expire(), 1_000);
  }

  close(): void {
    clearInterval(this.sweeper);
  }

  register(record: InstanceRecord): void {
    const byId = this.entries.get(record.service) ?? new Map<string, Entry>();
    byId.set(record.instanceId, { ...record, expiresAt: this.now() + this.ttlMs });
    this.entries.set(record.service, byId);
    this.changed(record.service);
  }

  renew(service: string, instanceId: string): boolean {
    const entry = this.entries.get(service)?.get(instanceId);
    if (!entry) return false; // caller must re-register, e.g. after the registry restarted
    entry.expiresAt = this.now() + this.ttlMs;
    return true;
  }

  deregister(service: string, instanceId: string): void {
    if (this.entries.get(service)?.delete(instanceId)) this.changed(service);
  }

  lookup(service: string, filter: Record<string, string> = {}): InstanceRecord[] {
    const now = this.now();
    return [...(this.entries.get(service)?.values() ?? [])]
      .filter((e) => e.expiresAt > now)
      .filter((e) => Object.entries(filter).every(([k, v]) => e.metadata[k] === v))
      .map(({ expiresAt: _expiresAt, ...record }) => record);
  }

  // Resolves when the service's instance list changes after knownIndex, or after waitMs.
  watch(service: string, knownIndex: number, waitMs = 30_000): Promise<{ instances: InstanceRecord[]; index: number }> {
    if (this.index > knownIndex) return Promise.resolve({ instances: this.lookup(service), index: this.index });
    return new Promise((resolve) => {
      const set = this.watchers.get(service) ?? new Set<Watcher>();
      const done: Watcher = (instances, index) => {
        clearTimeout(timer);
        set.delete(done);
        resolve({ instances, index });
      };
      const timer = setTimeout(() => done(this.lookup(service), this.index), waitMs);
      set.add(done);
      this.watchers.set(service, set);
    });
  }

  private expire(): void {
    const now = this.now();
    for (const [service, byId] of this.entries) {
      let removed = false;
      for (const [id, entry] of byId) {
        if (entry.expiresAt <= now) {
          byId.delete(id);
          removed = true;
        }
      }
      if (removed) this.changed(service);
    }
  }

  private changed(service: string): void {
    this.index++;
    const instances = this.lookup(service);
    for (const notify of [...(this.watchers.get(service) ?? [])]) notify(instances, this.index);
  }
}

// Usage
const registry = new ServiceRegistry(15_000);
registry.register({
  service: "payments",
  instanceId: "payments-7f9c",
  host: "10.0.4.17",
  port: 8080,
  metadata: { version: "2.3.1", zone: "us-east-1a" },
});

const { index } = await registry.watch("payments", -1);
console.log(registry.lookup("payments", { zone: "us-east-1a" }));

// A consumer waits for the next change, then refreshes its cache.
registry.watch("payments", index).then(({ instances }) => {
  console.log(`payments now has ${instances.length} instance(s)`);
});
registry.deregister("payments", "payments-7f9c");
```

`index` Consul में modification index या etcd में revision की तरह काम करता है: एक उपभोक्ता देखा अंतिम index याद रखता है और केवल तब जगाए जाने को कहता है जब कुछ नया मौजूद हो। यह हज़ारों polling clients को रोके गए requests की एक मामूली संख्या में बदलता है, और एक उपभोक्ता को पता लगाने देता है कि उसने बदलाव चूके।

## कब उपयोग करें

- सर्विस instances के autoscaling, containers, या बार-बार तैनातियों के कारण गतिशील पते हैं।
- आप एक ऐसे प्लेटफ़ॉर्म के बाहर चलते हैं जो पहले से discovery देता है, या कई प्लेटफ़ॉर्मों पर जिन्हें एक साझा दृश्य चाहिए।
- उपभोक्ताओं को स्मार्ट routing या canary releases के लिए instance metadata (version, zone, protocol, भार) चाहिए।
- आप [क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/) लागू कर रहे हैं या [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/) के लिए एक router को भरने की ज़रूरत है।

## कब उपयोग न करें

- आपका प्लेटफ़ॉर्म पहले से एक देता है। Kubernetes हर Service के लिए endpoints रखता है और उन्हें cluster DNS के ज़रिए उजागर करता है; उसके बगल में एक दूसरी registry चलाना मेल में रखने को सत्य का एक और स्रोत जोड़ता है।
- पते शायद ही बदलते हैं; एक load balancer या एक स्थैतिक DNS नाम के पीछे कुछ निश्चित hosts सरल हैं।
- आपको केवल मुट्ठी भर बाहरी निर्भरताएँ कॉन्फ़िगर करनी हैं; [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/) पर्याप्त है।
- आप एक प्रतिकृत, अत्यधिक उपलब्ध cluster संचालित नहीं कर सकते। एक नाज़ुक registry किसी के न होने से बदतर है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उपभोक्ता तार्किक नाम उपयोग करते हैं, scaling और फिर से तैनाती से अप्रभावित | चलाने, सुरक्षित, upgrade, और निगरानी करने को एक और महत्वपूर्ण सिस्टम |
| विफल instances स्वचालित रूप से हटाए जाते हैं | प्रविष्टियाँ एक TTL तक बासी हो सकती हैं, इसलिए clients को अभी भी पुनःप्रयास चाहिए |
| समृद्ध metadata zone-जागरूक routing और canaries सक्षम करता है | पंजीकरण और स्वास्थ्य लॉजिक को हर सर्विस या प्लेटफ़ॉर्म के साथ एकीकृत करना होगा |
| watches कई उपभोक्ताओं तक बदलाव जल्दी धकेलते हैं | विभाजन के तहत सुसंगतता या उपलब्धता चुनने के वास्तविक परिणाम हैं |

केंद्रीय तनाव ताज़गी बनाम उपलब्धता है। एक मज़बूती से सुसंगत registry (ZooKeeper, etcd, Consul सर्वर) कभी परस्पर विरोधी उत्तर नहीं देती लेकिन quorum खोने पर writes से इनकार कर सकती है। एक उपलब्धता-पहले registry (अपने डिफ़ॉल्ट मोड में Netflix Eureka) विभाजनों के दौरान उत्तर देती रहती है, संभवतः बासी डेटा के साथ, और जब उसे instances के बजाय नेटवर्क पर संदेह हो तो प्रविष्टियों को समाप्त करना भी बंद कर देती है। discovery के लिए, एक थोड़ी बासी सूची जिसे clients पुनःप्रयास और timeouts के साथ संभालते हैं आमतौर पर किसी सूची के न होने से बेहतर है, इसीलिए कई डिज़ाइन उपभोक्ता पक्ष पर आक्रामक रूप से cache करते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्थायी रिकॉर्डों के बजाय leases उपयोग करें।** हर पंजीकरण नवीनीकृत न होने पर समाप्त होना चाहिए, वरना रुके instances हमेशा बने रहेंगे।
- **TTL और नवीनीकरण अंतराल को एक साथ tune करें।** TTL के एक तिहाई या उससे कम पर नवीनीकृत करें, ताकि एक खोई heartbeat एक स्वस्थ instance को बाहर न करे।
- **केवल जीवंतता नहीं, तत्परता जाँचें।** एक instance जो चालू है लेकिन अभी caches गर्म कर रहा है या अपना schema migrate कर रहा है उसे अभी ट्रैफ़िक नहीं मिलना चाहिए।
- **उपभोक्ताओं में cache करें** और अगर registry पहुँच से बाहर है तो अंतिम ज्ञात सूची उपयोग करते रहें।
- **सामूहिक निष्कासन से बचें।** अगर अधिकांश instances एक साथ ग़ायब होते हैं, तो सूची ख़ाली करने से पहले एक नेटवर्क समस्या पर संदेह करें (Eureka इसे self-preservation कहता है)।
- **writes सुरक्षित करें।** जो कोई भी एक instance पंजीकृत कर सकता है वह ट्रैफ़िक अपहृत कर सकता है; पंजीकरण के लिए प्रमाणीकरण और प्राधिकरण आवश्यक करें।
- **परीक्षण।** यह जाँचने के लिए कि instances फिर से पंजीकृत होते हैं और उपभोक्ता उबरते हैं, एकीकरण tests में crashes (कोई पंजीकरण रद्द नहीं), धीमी heartbeats, और registry restarts का अनुकरण करें।

## ज्ञात उपयोग

नेटफ़्लिक्स Eureka AWS के लिए बनी और Spring Cloud में एकीकृत एक registry है। HashiCorp Consul स्वास्थ्य जाँचों, DNS और HTTP interfaces, और blocking queries के साथ एक सूची देता है। Apache ZooKeeper और etcd सहमति-आधारित भंडार हैं जो अक्सर registries के रूप में उपयोग होते हैं; etcd Kubernetes API का आधार है, जो हर Service के endpoints ट्रैक करता है। AWS Cloud Map cloud संसाधनों के लिए एक प्रबंधित registry देता है।

## संबंधित पैटर्न

- [क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/): उपभोक्ता registry को query करते हैं और स्वयं एक instance चुनते हैं।
- [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/): एक router या load balancer उपभोक्ता की ओर से registry को query करता है।
- [सेल्फ़ रजिस्ट्रेशन](../सेल्फ़-रजिस्ट्रेशन/): हर instance अपना रिकॉर्ड पंजीकृत और नवीनीकृत करता है।
- [थर्ड-पार्टी रजिस्ट्रेशन](../थर्ड-पार्टी-रजिस्ट्रेशन/): एक अलग registrar registry को तैनाती प्लेटफ़ॉर्म के साथ मेल में रखता है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): registry या registrar कैसे तय करता है कि एक instance स्वस्थ है।
- [हार्टबीट](../हार्टबीट/) और [लीज़](../लीज़/): समाप्त होने वाले पंजीकरणों के पीछे के जीवंतता तंत्र।
- [रजिस्ट्री](../रजिस्ट्री/): समान नाम और बहुत छोटे दायरे वाला in-process object पैटर्न।
- [सर्विस लोकेटर](../सर्विस-लोकेटर/): नाम से निर्भरताएँ खोजने के लिए in-process समकक्ष।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, अध्याय 3, service discovery पर खंड। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Service registry”, microservices.io। <https://microservices.io/patterns/service-registry.html>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly, 2021, service discovery पर अध्याय। <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Netflix, Eureka परियोजना और wiki। <https://github.com/Netflix/eureka>
- HashiCorp, Consul दस्तावेज़ीकरण। <https://developer.hashicorp.com/consul/docs>
- Kubernetes दस्तावेज़ीकरण, “Service”। <https://kubernetes.io/docs/concepts/services-networking/service/>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira, और Benjamin Reed, “ZooKeeper: Wait-free coordination for Internet-scale systems”, USENIX ATC 2010।
- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, USENIX ATC 2014।
- Wikipedia, “Service discovery”। <https://en.wikipedia.org/wiki/Service_discovery>
