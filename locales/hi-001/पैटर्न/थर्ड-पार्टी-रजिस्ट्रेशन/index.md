---
title: थर्ड-पार्टी रजिस्ट्रेशन
slug: थर्ड-पार्टी-रजिस्ट्रेशन
category: microservices
kind: pattern
summary: सर्विस स्वयं नहीं, बल्कि एक अलग registrar component सर्विस instances को उनके शुरू होने पर सर्विस रजिस्ट्री में दर्ज करता है और रुकने पर हटाता है।
aliases:
  - तृतीय-पक्ष पंजीकरण
  - थर्ड-पार्टी रजिस्ट्रेशन
  - रजिस्ट्रार
  - बाहरी पंजीकरण
  - Third-Party Registration
  - Registrar
  - External Registration
tags:
  - service-discovery
  - microservices
  - deployment
  - distributed-systems
related:
  - सर्विस-रजिस्ट्री
  - सेल्फ़-रजिस्ट्रेशन
  - क्लाइंट-साइड-डिस्कवरी
  - सर्वर-साइड-डिस्कवरी
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - माइक्रोसर्विस-चेसिस
  - सर्विस-पर-कंटेनर
  - साइडकार
---
# थर्ड-पार्टी रजिस्ट्रेशन

## सारांश

तृतीय-पक्ष पंजीकरण के साथ, आपकी सर्विस के बाहर एक component, जिसे registrar कहते हैं, देखता है कि सर्विस के instances कब शुरू और बंद होते हैं, और उनकी ओर से सर्विस रजिस्ट्री अपडेट करता है। सर्विस कोड registry के बारे में कुछ नहीं जानता। registrar आमतौर पर तैनाती प्लेटफ़ॉर्म में रहता है, इसलिए पंजीकरण हर सर्विस के लिए सुसंगत रूप से होता है, चाहे वह किसी भी भाषा में लिखी हो।

## अन्य नाम

रजिस्ट्रार (Registrar), बाहरी पंजीकरण (external registration)। क्यूबरनेटीज़ उपयोगकर्ता शायद ही इसे कोई नाम देते हैं, क्योंकि प्लेटफ़ॉर्म का endpoint controller यह उनके लिए करता है।

## उद्देश्य

हर सर्विस के अंदर पंजीकरण लॉजिक डाले बिना [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/) को सटीक रखें, यह काम एक ऐसे component को देकर जो runtime परिवेश पर नज़र रखता है और instances को पंजीकृत, स्वास्थ्य-जाँच, और पंजीकरण रद्द करता है।

## समस्या

एक cluster में बारह containers के रूप में चल रही एक inventory सर्विस की कल्पना करें। scheduler उन्हें दिन भर इधर-उधर करता है: एक node patching के लिए ख़ाली किया जाता है, एक autoscaler दोपहर के भोजन के समय चार instances जोड़ता है, एक तैनाती एक समय में एक instance करके नया version लाती है। हर instance को हर बार शुरू होने पर एक नया IP पता और port मिलता है। inventory तक पहुँचना चाहने वाले कॉलरों को इस बात की अद्यतन सूची चाहिए कि वह कहाँ चल रही है, जो एक registry देती है।

किसी को वे पते registry में लिखने होंगे। स्पष्ट उत्तर यह है कि हर instance startup पर स्वयं को पंजीकृत करे और shutdown पर पंजीकरण रद्द करे, जो [सेल्फ़ रजिस्ट्रेशन](../सेल्फ़-रजिस्ट्रेशन/) है। यह काम करता है, जब तक आप अपने बेड़े को न देखें। inventory सर्विस TypeScript में लिखी है, pricing सर्विस Go में, एक legacy reporting job Java 8 में, और एक vendor का fraud-scoring container जिसे आप बिल्कुल नहीं बदल सकते। हर एक को अब एक registry client, heartbeat लॉजिक, पुनःप्रयास संचालन, और एक सही shutdown hook चाहिए। जब एक instance `SIGKILL` से मारा जाता है या उसके node की बिजली चली जाती है, तो कोई shutdown hook नहीं चलता, और registry किसी timeout के समाप्त होने तक एक मृत पते का विज्ञापन करती रहती है।

आप अंत में हर भाषा में दोहराए पंजीकरण कोड, टीमों के बीच असंगत व्यवहार, और जब भी कोई प्रक्रिया बुरी तरह मरती है तब बासी प्रविष्टियों के साथ रह जाते हैं। इससे भी बुरा, सर्विस वास्तव में नहीं जानती कि कॉलरों को कौन सा पता उपयोग करना चाहिए: network address translation के पीछे या एक overlay नेटवर्क में, वह अपने लिए जो पता देखती है वह शायद वह न हो जिस तक कोई और पहुँच सके।

## संदर्भ और प्रभावी कारक

- **instances अल्पकालिक हैं।** पते हर तैनाती, scale इवेंट, और node विफलता के साथ बदलते हैं। registry को जल्दी अनुसरण करना होगा।
- **बहुभाषी बेड़े।** प्रति भाषा एक registry client का मतलब एक ही पेचीदा लॉजिक के कई कार्यान्वयन, हर एक अपने bugs के साथ।
- **कोड जिसे आप बदल नहीं सकते।** तृतीय-पक्ष images, legacy binaries, और प्रबंधित components को स्वयं पंजीकृत करना नहीं सिखाया जा सकता।
- **प्रक्रियाएँ बिना चेतावनी मरती हैं।** एक crash हुआ instance स्वयं का पंजीकरण रद्द नहीं कर सकता; उसके बाहर किसी चीज़ को ध्यान देना होगा।
- **प्लेटफ़ॉर्म पहले से जानता है।** container शुरू करने वाला scheduler उसका पता, उसके labels, और वह कब रुका जानता है।
- **प्लेटफ़ॉर्म से युग्मन।** पंजीकरण को प्लेटफ़ॉर्म में ले जाना आपकी discovery को उस प्लेटफ़ॉर्म की क्षमताओं से बाँधता है।
- **एक और गतिशील हिस्सा।** registrar को स्वयं अत्यधिक उपलब्ध होना चाहिए, वरना सबके लिए पंजीकरण रुकता है।

## समाधान

एक registrar चलाएँ जो तैनाती परिवेश के जीवनचक्र इवेंट की सदस्यता लेता है, या उसकी स्थिति को poll करता है, और registry का उसके विरुद्ध मिलान करता है। जब एक instance शुरू होता है और अपनी स्वास्थ्य जाँच पास करता है, तो registrar उसे जोड़ता है। जब एक instance रुकता है, अपनी स्वास्थ्य जाँच में विफल होता है, या प्लेटफ़ॉर्म के दृश्य से ग़ायब होता है, तो registrar उसे हटाता है।

प्रतिभागी हैं:

- **सर्विस instance**: अपना बिज़नेस काम करता है और एक स्वास्थ्य endpoint उजागर करता है। इसमें कोई registry कोड नहीं।
- **तैनाती प्लेटफ़ॉर्म**: scheduler या orchestrator (Kubernetes, Nomad, एक autoscaling group) जो instances शुरू और बंद करता है और रिपोर्ट कर सकता है कि क्या चल रहा है।
- **Registrar**: प्लेटफ़ॉर्म पर नज़र रखता है, instances की स्वास्थ्य-जाँच करता है, और registry में लिखता है। यही “तृतीय पक्ष” है।
- **सर्विस रजिस्ट्री**: उपलब्ध instances का डेटाबेस, clients ([क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/)) या एक router या load balancer ([सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/)) द्वारा पढ़ा गया।

मुख्य डिज़ाइन चुनाव registrar को केवल प्रतिक्रिया करने के बजाय **मिलान** करने वाला बनाना है। इवेंट खो जाते हैं, registrar restart होता है, नेटवर्क विभाजित होता है। एक registrar जो समय-समय पर “प्लेटफ़ॉर्म कहता है क्या चल रहा और स्वस्थ है” की “registry क्या कहती है” से तुलना करता है और अंतर ठीक करता है, विशेष मामलों के बिना उन सबसे उबरता है। यह वही level-triggered नियंत्रण लूप है जिसे Kubernetes controllers उपयोग करते हैं।

## संरचना

```mermaid
flowchart LR
    Platform[Deployment platform] -- lifecycle events --> Registrar
    Registrar -- health checks --> A[Inventory instance A]
    Registrar -- health checks --> B[Inventory instance B]
    Registrar -- register / deregister --> Registry[(Service registry)]
    Client[Order service] -- lookup --> Registry
    Client -- request --> A
    Platform -- starts / stops --> A
    Platform -- starts / stops --> B
```

प्लेटफ़ॉर्म instances शुरू और बंद करता है और registrar को इसके बारे में बताता है। registrar हर instance को पंजीकृत करने से पहले उसके स्वस्थ होने की पुष्टि करता है, जाँचता रहता है, और उसके रुकने या अस्वस्थ होने पर उसे हटाता है। clients, या उनकी ओर से कार्य करने वाला एक router, registry में instances खोजते हैं और उन्हें सीधे कॉल करते हैं। न client न instance कभी registrar से बात करते हैं।

## उदाहरण

नीचे का registrar instance इवेंट के लिए एक प्लेटफ़ॉर्म पर नज़र रखता है, उम्मीदवारों की स्वास्थ्य-जाँच करता है, और हर कुछ सेकंड में registry का मिलान करता है। प्लेटफ़ॉर्म और registry interfaces हैं, इसलिए वही registrar Kubernetes, Nomad, या एक cloud API के विरुद्ध काम करता है, और tests in-memory नक़ली उपयोग कर सकते हैं।

```typescript
export interface Instance {
  id: string;
  service: string;
  host: string;
  port: number;
  healthPath: string;
  labels: Record<string, string>;
}

export type PlatformEvent =
  | { type: "started"; instance: Instance }
  | { type: "stopped"; instanceId: string };

export interface DeploymentPlatform {
  listRunning(): Promise<Instance[]>;
  watch(signal: AbortSignal): AsyncIterable<PlatformEvent>;
}

export interface ServiceRegistry {
  register(instance: Instance): Promise<void>;
  deregister(instanceId: string): Promise<void>;
  listRegistered(): Promise<Instance[]>;
}

export interface RegistrarOptions {
  reconcileIntervalMs: number;
  healthTimeoutMs: number;
  unhealthyThreshold: number; // consecutive failures before removal
  registerOnly?: (instance: Instance) => boolean;
}

export class Registrar {
  private readonly failures = new Map<string, number>();

  constructor(
    private readonly platform: DeploymentPlatform,
    private readonly registry: ServiceRegistry,
    private readonly options: RegistrarOptions,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const timer = setInterval(() => {
      this.reconcile().catch((error) => console.error("reconcile failed", error));
    }, this.options.reconcileIntervalMs);
    signal.addEventListener("abort", () => clearInterval(timer), { once: true });

    await this.reconcile();
    for await (const event of this.platform.watch(signal)) {
      // Events make the registry fast; reconciliation makes it correct.
      if (event.type === "started") await this.consider(event.instance);
      else await this.remove(event.instanceId);
    }
  }

  async reconcile(): Promise<void> {
    const [running, registered] = await Promise.all([
      this.platform.listRunning(),
      this.registry.listRegistered(),
    ]);
    const runningIds = new Set(running.map((i) => i.id));

    for (const stale of registered.filter((i) => !runningIds.has(i.id))) {
      await this.remove(stale.id);
    }
    await Promise.all(running.map((instance) => this.consider(instance)));
  }

  private async consider(instance: Instance): Promise<void> {
    if (this.options.registerOnly && !this.options.registerOnly(instance)) return;

    if (await this.isHealthy(instance)) {
      this.failures.delete(instance.id);
      await this.registry.register(instance); // must be idempotent
      return;
    }
    const count = (this.failures.get(instance.id) ?? 0) + 1;
    this.failures.set(instance.id, count);
    if (count >= this.options.unhealthyThreshold) {
      await this.registry.deregister(instance.id);
    }
  }

  private async remove(instanceId: string): Promise<void> {
    this.failures.delete(instanceId);
    await this.registry.deregister(instanceId);
  }

  private async isHealthy(instance: Instance): Promise<boolean> {
    const url = `http://${instance.host}:${instance.port}${instance.healthPath}`;
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(this.options.healthTimeoutMs),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

// Usage: register every instance labeled for discovery.
const controller = new AbortController();
const registrar = new Registrar(platformClient, consulRegistry, {
  reconcileIntervalMs: 10_000,
  healthTimeoutMs: 2_000,
  unhealthyThreshold: 3,
  registerOnly: (instance) => instance.labels["discovery"] === "enabled",
});

process.on("SIGTERM", () => controller.abort());
await registrar.run(controller.signal);
```

`platformClient` और `consulRegistry` आपके orchestrator के API और आपकी registry के API के चारों ओर adapters के लिए खड़े हैं। ध्यान दें कि inventory सर्विस में स्वयं क्या है: कुछ नहीं। इसे केवल `/health` को ईमानदारी से सेवा देनी है। `registerOnly` predicate टीमों को एक label से opt in करने देता है, जो इस तरह है जैसे Registrator और Kubernetes endpoints तंत्र जैसे वास्तविक registrars तय करते हैं कि क्या प्रकाशित करना है।

## कब उपयोग करें

- आपकी सर्विसें एक orchestrator या autoscaling प्लेटफ़ॉर्म पर चलती हैं जो पहले से जानता है कि instances कब शुरू और बंद होते हैं।
- बेड़ा बहुभाषी है, और आप हर भाषा में एक registry client और heartbeat लूप नहीं चाहते।
- आप ऐसा software चलाते हैं जिसे आप संशोधित नहीं कर सकते: vendor images, legacy binaries, डेटाबेस, या प्रबंधित proxies जिन्हें फिर भी खोजने योग्य होना चाहिए।
- instances अक्सर अचानक मरते हैं (spot instances, preemptible nodes, out-of-memory kills) और बासी registry प्रविष्टियों ने outages पैदा किए हैं।
- एक प्लेटफ़ॉर्म टीम discovery की मालिक है और चाहती है कि पंजीकरण हर टीम के लिए समान व्यवहार करे।

## कब उपयोग न करें

- आपका प्लेटफ़ॉर्म पहले से यह करता है। Kubernetes पर, endpoint controller एक तृतीय-पक्ष registrar है; उसके ऊपर एक और बनाना आमतौर पर उसे दोहराता है।
- आपके पास निश्चित hosts पर मुट्ठी भर लंबे समय तक चलने वाले instances हैं। एक स्थैतिक कॉन्फ़िगरेशन फ़ाइल या DNS रिकॉर्ड किसी भी registry से सरल हैं।
- instances को समृद्ध, runtime-विशिष्ट metadata प्रकाशित करना होगा (वे किन partitions के मालिक हैं, उन्होंने कौन सा फ़ीचर समूह लोड किया) जिसे केवल प्रक्रिया जानती है। [सेल्फ़ रजिस्ट्रेशन](../सेल्फ़-रजिस्ट्रेशन/) उस ज्ञान को वहीं रखता है जहाँ वह रहता है।
- आप एक ऐसे प्लेटफ़ॉर्म पर चलते हैं जिसमें नज़र रखने को कोई जीवनचक्र API नहीं। ports scan करके अनुमान लगाने वाला एक registrar नाज़ुक है।
- आप registrar को उच्च उपलब्धता के साथ नहीं चला सकते। crash होने वाला एक अकेला registrar registry को जमा देता है, जो प्रति-सर्विस पंजीकरण से बदतर है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सर्विसों में कोई पंजीकरण कोड नहीं और वे प्लेटफ़ॉर्म-तटस्थ रहती हैं | discovery अब जीवनचक्र जानकारी देने वाले प्लेटफ़ॉर्म पर निर्भर है |
| किसी भी भाषा और उस कोड के लिए काम करता है जिसे आप बदल नहीं सकते | registrar बनाने, चलाने, और निगरानी करने को एक और अत्यधिक उपलब्ध component है |
| crash हुए instances हटाए जाते हैं भले ही वे स्वयं सफ़ाई न कर सकें | पंजीकरण इवेंट वितरण और जाँच अंतरालों के आधार पर वास्तविकता से थोड़ा पीछे रहता है |
| पंजीकरण नीति (स्वास्थ्य सीमाएँ, opt-in labels) टीमों में सुसंगत है | registrar केवल वही देखता है जो वह देख सकता है: पते, labels, और स्वास्थ्य, आंतरिक स्थिति नहीं |
| registrar बाहरी रूप से पहुँच योग्य पता जानता है, वह नहीं जो प्रक्रिया देखती है | “मेरा instance पंजीकृत क्यों नहीं” की debugging दो components और दो टीमों में फैली है |

केंद्रीय तनाव यह है कि एक instance के बारे में ज्ञान कहाँ रहना चाहिए। प्लेटफ़ॉर्म routing के लिए मायने रखने वाले तथ्य (पता, जीवनचक्र, स्वास्थ्य) प्रक्रिया से अधिक अधिकार के साथ जानता है, ख़ासकर एक crash के बाद। प्रक्रिया अपनी तत्परता और metadata अधिक विस्तार से जानती है। तृतीय-पक्ष पंजीकरण यह दाँव लगाता है कि प्लेटफ़ॉर्म ज्ञान और एक अच्छा स्वास्थ्य endpoint पर्याप्त है, जो अधिकांश stateless request-response सर्विसों के लिए सच है। जब एक instance की routability आंतरिक स्थिति पर निर्भर करती है, तो पैटर्न छोड़ने के बजाय उस स्थिति को स्वास्थ्य endpoint या प्लेटफ़ॉर्म labels में धकेलें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **केवल प्रतिक्रिया न करें, मिलान करें।** इवेंट को एक latency अनुकूलन और आवधिक मिलान को सही होने का स्रोत मानें। खोए इवेंट, registrar restarts, और विभाजन सभी अगले मिलान चक्र द्वारा संभाले जाते हैं।
- **पंजीकरण को idempotent बनाएँ।** एक ही instance को दो बार पंजीकृत करना हानिरहित होना चाहिए। registry प्रविष्टियों को प्लेटफ़ॉर्म से एक स्थिर instance ID से key करें।
- **जीवंतता को तत्परता से अलग करें।** केवल तब पंजीकृत करें जब instance सेवा के लिए तैयार रिपोर्ट करे, केवल जीवित नहीं। एक JVM जो अभी गर्म हो रहा है जीवित है लेकिन तैयार नहीं।
- **हटाने से पहले ख़ाली करें।** एक योजनाबद्ध shutdown पर, पहले पंजीकरण रद्द करें, clients के caches समाप्त होने की प्रतीक्षा करें, फिर प्लेटफ़ॉर्म को प्रक्रिया रोकने दें। Kubernetes यह क्रम readiness बदलावों और एक pre-stop देरी से प्राप्त करता है।
- **कई registrars सुरक्षित रूप से चलाएँ।** या तो एक leader चुनें ([लीडर चुनाव](../लीडर-चुनाव/) देखें) या हर write को idempotent बनाएँ ताकि दो registrars सहमत हों।
- **registry-पक्ष समाप्ति को सुरक्षा जाल के रूप में उपयोग करें।** प्रविष्टियों को एक time to live दें जिसे registrar ताज़ा करता है। अगर registrar मर जाता है, तो बासी प्रविष्टियाँ अंततः फिर भी पुरानी होकर हट जाती हैं।
- **नक़ली के साथ टेस्ट करें।** in-memory प्लेटफ़ॉर्म और registry कार्यान्वयन आपको तेज़ unit tests में खोए इवेंट, डगमगाती स्वास्थ्य जाँचें, और registrar restarts का अनुकरण करने देते हैं।

## ज्ञात उपयोग

- क्यूबरनेटीज़: endpoint और EndpointSlice controllers Pods पर नज़र रखते हैं और हर Service के लिए तैयार Pod पते दर्ज करते हैं, जिन्हें फिर kube-proxy और सर्विस मेश routing के लिए उपयोग करते हैं।
- रजिस्ट्रेटर, ग्लाइडर लैब्स का एक open-source उपकरण, डॉकर daemon पर नज़र रखता है और containers को कॉन्सल, etcd, या SkyDNS में पंजीकृत करता है।
- एडब्ल्यूएस ऑटो स्केलिंग groups EC2 instances को उनके launch और समाप्त होने पर इलास्टिक लोड बैलेंसिंग target groups के साथ पंजीकृत और अपंजीकृत करते हैं।
- हैशीकॉर्प कॉन्सल अपने catalog API के ज़रिए बाहरी सर्विसें पंजीकृत कर सकता है, कॉन्सल ईएसएम (External Service Monitor) उनकी स्वास्थ्य जाँचें करते हुए।
- नेटफ़्लिक्स प्राना, एक sidecar जो non-JVM सर्विसों को यूरेका के साथ पंजीकृत करता था, एक प्रारंभिक प्रकार है जहाँ तृतीय पक्ष केंद्रीय रूप से नहीं बल्कि हर instance के बगल में चलता है।

## संबंधित पैटर्न

- [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/): वह डेटाबेस जिसे registrar अद्यतन रखता है।
- [सेल्फ़ रजिस्ट्रेशन](../सेल्फ़-रजिस्ट्रेशन/): विकल्प, जहाँ हर instance स्वयं को पंजीकृत करता है। इसे तब चुनें जब instance के पास ऐसा metadata हो जिसे प्लेटफ़ॉर्म नहीं देख सकता।
- [क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/) और [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/): वे दो तरीक़े जिनसे कॉलर registrar के लिखे का उपभोग करते हैं।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): वह endpoint जिस पर registrar यह तय करने के लिए निर्भर करता है कि कौन स्वस्थ है।
- [साइडकार](../साइडकार/): एक registrar एक केंद्रीय component के बजाय प्रति instance एक sidecar के रूप में चल सकता है।
- [सर्विस पर कंटेनर](../सर्विस-पर-कंटेनर/): container orchestrators एक तृतीय-पक्ष registrar का स्वाभाविक घर हैं।
- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): अगर आप इसके बजाय स्व-पंजीकरण चुनते हैं तो पंजीकरण कोड रखने का स्थान।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 3, “Interprocess communication in a microservice architecture”। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: 3rd Party Registration”, microservices.io। <https://microservices.io/patterns/3rd-party-registration.html>
- Chris Richardson, “Pattern: Self Registration”, microservices.io। <https://microservices.io/patterns/self-registration.html>
- Chris Richardson, “Pattern: Service registry”, microservices.io। <https://microservices.io/patterns/service-registry.html>
- Kubernetes दस्तावेज़ीकरण, “EndpointSlices”। <https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/>
- Kubernetes दस्तावेज़ीकरण, “Service”। <https://kubernetes.io/docs/concepts/services-networking/service/>
- Glider Labs, Registrator। <https://github.com/gliderlabs/registrator>
- Amazon Web Services, “Use Elastic Load Balancing to distribute incoming application traffic in your Auto Scaling group”, Amazon EC2 Auto Scaling User Guide। <https://docs.aws.amazon.com/autoscaling/ec2/userguide/autoscaling-load-balancer.html>
- HashiCorp, “Register and monitor external services with Consul ESM”, Consul tutorials। <https://developer.hashicorp.com/consul/tutorials/connect-services/service-registration-external-services>
- Wikipedia, “Service discovery”। <https://en.wikipedia.org/wiki/Service_discovery>
