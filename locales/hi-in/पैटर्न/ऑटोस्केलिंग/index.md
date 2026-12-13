---
title: ऑटोस्केलिंग
slug: ऑटोस्केलिंग
category: cloud
kind: pattern
summary: मापी या अनुमानित माँग के जवाब में, आपकी सेट सीमाओं के भीतर, compute क्षमता स्वचालित रूप से जोड़ें और हटाएँ, ताकि सिस्टम निष्क्रिय चरम क्षमता के लिए भुगतान किए बिना उत्तरदायी रहे।
aliases:
  - स्वचालित स्केलिंग
  - ऑटोस्केलिंग
  - लोचदार स्केलिंग
  - Autoscaling
  - Auto Scaling
  - Elastic Scaling
tags:
  - cloud
  - scalability
  - elasticity
  - cost
  - operations
related:
  - क्यू-आधारित-लोड-लेवलिंग
  - लोड-शेडिंग
  - थ्रॉटलिंग
  - स्टैटिक-स्टेबिलिटी
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - कंप्यूट-रिसोर्स-कंसॉलिडेशन
  - डिप्लॉयमेंट-स्टैम्प
  - ट्वेल्व-फ़ैक्टर-ऐप
---
# ऑटोस्केलिंग

## सारांश

[Autoscaling](https://en.wikipedia.org/wiki/Autoscaling) एक नियंत्रण loop है जो CPU उपयोग, request दर, या कतार गहराई जैसे एक संकेत पर नज़र रखता है, उसकी एक लक्ष्य से तुलना करता है, और आपके कार्यभार को चलाने वाले instances की संख्या (या आकार) बदलता है। अच्छी तरह किया जाए तो, यह माँग बढ़ने पर latency समतल रखता है और माँग गिरने पर क्षमता लौटाता है। लापरवाही से किया जाए तो, यह दोलन करता है, बहुत देर से प्रतिक्रिया करता है, कहीं और मौजूद एक bottleneck को scale करता है, या चुपचाप bill बढ़ाता है।

## अन्य नाम

स्वचालित स्केलिंग (Auto Scaling), लोचदार स्केलिंग (elastic scaling), लोच (elasticity)। क्षैतिज स्वचालित स्केलिंग (instances जोड़ना) को scaling out और in भी कहते हैं; ऊर्ध्वाधर स्वचालित स्केलिंग (बड़े instances) scaling up और down है।

## उद्देश्य

प्रावधानित क्षमता को लगातार और स्वचालित रूप से माँग से मिलाएँ, ताकि सिस्टम सबसे कम उचित लागत पर और बिना मनुष्यों के dashboards देखे अपने प्रदर्शन उद्देश्य पूरे करे।

## समस्या

एक ticketing कंपनी ऑर्डर-processing workers का एक बेड़ा चलाती है जो एक कतार से पढ़ते हैं। दिन के अधिकांश समय, 4 workers लगभग 50 ऑर्डर प्रति सेकंड के साथ चलते हैं। जब एक लोकप्रिय concert बिक्री पर जाता है, तो माँग एक मिनट के भीतर 2,000 ऑर्डर प्रति सेकंड तक उछलती है और 20 मिनट वहीं रहती है। फिर यह ढह जाती है।

टीम ने पहले चरम के लिए आकार दिया: चौबीसों घंटे 160 workers। वे 95 प्रतिशत से अधिक समय निष्क्रिय थे, और bill ने यह दिखाया। फिर उन्होंने औसत के लिए आकार दिया और एक इंजीनियर से घोषित बिक्री से पहले हाथ से scale up करवाया। वह तब तक काम किया जब तक एक बिक्री एक घंटा आगे खिसकाई गई और किसी को नहीं बताया गया; कतार 900,000 संदेशों तक जमा हुई, ऑर्डरों की पुष्टि में 40 मिनट लगे, और ग्राहकों ने refresh करने के बाद दोहरे tickets ख़रीदे।

उन्हें ऐसी क्षमता चाहिए जो एक या दो मिनट के भीतर माँग का अनुसरण करे, जो कभी एक सुरक्षित न्यूनतम से नीचे न गिरे, और जो कभी उससे आगे न बढ़े जितना workers के पीछे का डेटाबेस ले सकता है।

## संदर्भ और प्रभावी कारक

- **माँग बदलती है।** दैनिक चक्र, साप्ताहिक चक्र, launches, अभियान, और घटनाएँ सभी भार बदलती हैं, कभी अनुमानित रूप से और कभी नहीं।
- **क्षमता आने में समय लेती है।** एक नई virtual machine मिनट ले सकती है; एक मौजूदा node पर एक container, सेकंड; एक ठंडा serverless फ़ंक्शन, एक सेकंड से कम और initialization। [cold start](https://en.wikipedia.org/wiki/Cold_start_(computing)) देखें।
- **metrics पिछड़ते हैं।** उपयोग एक खिड़की पर औसत होता है, और जब तक यह ऊँचा है, उपयोगकर्ता पहले से प्रतीक्षा कर रहे हैं।
- **अति-प्रावधान पैसा लेता है; अल्प-प्रावधान उपयोगकर्ता।** सही संतुलन आपके सेवा स्तर उद्देश्यों पर निर्भर करता है।
- **दोलन आसान है।** बहुत उत्सुकता से प्रतिक्रिया करने वाला loop क्षमता जोड़ता है, उपयोग गिरता देखता है, उसे हटाता है, और फिर शुरू करता है।
- **downstream सीमाएँ scale नहीं होतीं।** एक डेटाबेस, license सर्वर, या तृतीय-पक्ष API कोटा सीमित करता है कि अतिरिक्त instances क्या हासिल कर सकते हैं।
- **instances फेंकने योग्य होने चाहिए।** scaling in instances को मारता है, इसलिए उन्हें मायने रखने वाली स्थिति नहीं रखनी चाहिए।

## समाधान

कार्यभार को एक load balancer या एक साझा कतार के पीछे समान, stateless instances के एक pool के रूप में चलाएँ। एक metric चुनें जो हर instance द्वारा अनुभव किए भार को ट्रैक करे, उसके लिए एक लक्ष्य मान सेट करें, और एक controller को metric को लक्ष्य के पास रखने के लिए instance गणना समायोजित करने दें। गणना को एक न्यूनतम (उपलब्धता और आधार ट्रैफ़िक के लिए) और एक अधिकतम (लागत और downstream सुरक्षा के लिए) से सीमित करें। तेज़ी से scale out करें और धीरे scale in करें। जो माँग आती दिख रही है उसके लिए निर्धारित या पूर्वानुमानित scaling जोड़ें।

प्रतिभागी:

- **कार्यभार instances**: stateless, तेज़ी से शुरू होते हैं, तत्परता रिपोर्ट करते हैं, और सुरुचिपूर्ण ढंग से बंद होते हैं।
- **Metrics स्रोत**: संकेत जारी करता है, जैसे CPU, प्रति instance प्रति सेकंड requests, प्रति instance कतार backlog, या एक कस्टम बिज़नेस metric।
- **Autoscaler (controller)**: metric, लक्ष्य, सीमाओं, और हालिया इतिहास से वांछित क्षमता की गणना करता है।
- **क्षमता प्रदाता**: वास्तव में instances बनाता और नष्ट करता है (एक cloud scaling group, एक container orchestrator, एक serverless प्लेटफ़ॉर्म)।
- **भार वितरक**: एक load balancer या कतार जो जो भी instances मौजूद हैं उन पर काम फैलाता है।

सामान्य नीतियाँ:

- **लक्ष्य ट्रैकिंग**: एक metric को एक लक्ष्य पर रखें, उदाहरण के लिए 60 प्रतिशत CPU। सामान्य डिफ़ॉल्ट।
- **चरण scaling**: सीमाएँ पार होने पर निश्चित मात्राएँ जोड़ें या हटाएँ।
- **निर्धारित scaling**: ज्ञात इवेंट से पहले न्यूनतम बढ़ाएँ।
- **पूर्वानुमानित scaling**: इतिहास से माँग का पूर्वानुमान लगाएँ और उससे पहले प्रावधान करें।

## संरचना

```mermaid
flowchart LR
    Users[Clients] --> Q[Queue or load balancer]
    Q --> I1[Instance]
    Q --> I2[Instance]
    Q --> I3[Instance]
    I1 & I2 & I3 -->|metrics| M[Metrics source]
    Q -->|backlog| M
    M --> A[Autoscaler]
    A -->|desired count, within min and max| P[Capacity provider]
    P -->|create or drain instances| Q
```

autoscaler [control theory](https://en.wikipedia.org/wiki/Control_theory) के अर्थ में एक feedback loop है। यह metric पढ़ता है, वांछित क्षमता की गणना करता है, और क्षमता प्रदाता से अभिसरित होने को कहता है। नए instances अपनी तत्परता जाँच पास होने के बाद ही भार वितरक के साथ पंजीकृत होते हैं। हटाने के लिए चुने instances पहले ख़ाली किए जाते हैं, रुकने से पहले प्रगतिरत काम पूरा करते हुए। loop हर 15 से 60 सेकंड दोहराता है, स्थिरीकरण नियमों के साथ ताकि एक शोरगुल वाला नमूना बेड़े को न हिलाए।

## उदाहरण

अधिकांश टीमें एक लिखने के बजाय एक प्लेटफ़ॉर्म autoscaler उपयोग करती हैं, लेकिन लॉजिक देखने लायक़ है क्योंकि आप फिर भी metric, लक्ष्य, और सीमाएँ चुनते हैं। यह TypeScript controller प्रति worker backlog से queue workers के एक pool को आकार देता है, वह metric जो queue-संचालित भार को सबसे अच्छी तरह ट्रैक करता है। यह उस आनुपातिक नियम का उपयोग करता है जिसे Kubernetes का Horizontal Pod Autoscaler दस्तावेज़ित करता है (वांछित बराबर वर्तमान गुणा देखा गया बटा लक्ष्य), तुरंत scale out करता है, और केवल एक स्थिरीकरण खिड़की के दौरान देखी गई सबसे ऊँची सिफ़ारिश तक scale in करता है।

```typescript
export interface ScalingPolicy {
  minWorkers: number;
  maxWorkers: number;          // set from what the database can sustain, not from the budget alone
  targetBacklogPerWorker: number;
  tolerance: number;           // ignore changes within this ratio, for example 0.1
  maxScaleOutStep: number;     // at most this many new workers per decision
  scaleInWindowMs: number;     // remember recommendations this long before shrinking
}

export interface PoolMetrics {
  readyWorkers: number;
  queueBacklog: number;
}

export class BacklogAutoscaler {
  private recommendations: { at: number; desired: number }[] = [];

  constructor(private readonly policy: ScalingPolicy, private readonly now: () => number = Date.now) {}

  decide(metrics: PoolMetrics): number {
    const { minWorkers, maxWorkers, targetBacklogPerWorker, tolerance, maxScaleOutStep } = this.policy;
    const current = Math.max(metrics.readyWorkers, 1);
    const perWorker = metrics.queueBacklog / current;
    const ratio = perWorker / targetBacklogPerWorker;

    let raw = Math.abs(ratio - 1) <= tolerance ? metrics.readyWorkers : Math.ceil(current * ratio);
    raw = Math.min(raw, metrics.readyWorkers + maxScaleOutStep);
    const desired = clamp(raw, minWorkers, maxWorkers);

    const t = this.now();
    this.recommendations.push({ at: t, desired });
    this.recommendations = this.recommendations.filter((r) => t - r.at <= this.policy.scaleInWindowMs);

    if (desired >= metrics.readyWorkers) return desired;           // scale out (or hold) right away
    return Math.max(...this.recommendations.map((r) => r.desired)); // scale in conservatively
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
```

controller एक timer पर चलता है, metrics पढ़ता है, और प्लेटफ़ॉर्म से एक नया आकार माँगता है। loop में त्रुटियाँ क्षमता को जहाँ है वहीं छोड़ती हैं; विफल होने वाले autoscaler को स्थिर रूप से विफल होना चाहिए।

```typescript
export interface WorkerPlatform {
  readyWorkerCount(): Promise<number>;
  setDesiredWorkers(count: number): Promise<void>;
}
export interface QueueStats {
  approximateBacklog(queue: string): Promise<number>;
}

export function startAutoscaling(platform: WorkerPlatform, stats: QueueStats, autoscaler: BacklogAutoscaler, intervalMs = 30_000) {
  let lastDesired: number | undefined;
  const tick = async () => {
    try {
      const [readyWorkers, queueBacklog] = await Promise.all([platform.readyWorkerCount(), stats.approximateBacklog("orders")]);
      const desired = autoscaler.decide({ readyWorkers, queueBacklog });
      if (desired !== lastDesired) {
        console.info(JSON.stringify({ event: "autoscale", readyWorkers, queueBacklog, desired }));
        await platform.setDesiredWorkers(desired);
        lastDesired = desired;
      }
    } catch (error) {
      console.error(JSON.stringify({ event: "autoscale-error", message: String(error) }));
    }
  };
  const handle = setInterval(() => void tick(), intervalMs);
  return () => clearInterval(handle);
}

const autoscaler = new BacklogAutoscaler({
  minWorkers: 4,
  maxWorkers: 120,
  targetBacklogPerWorker: 500,
  tolerance: 0.1,
  maxScaleOutStep: 40,
  scaleInWindowMs: 5 * 60_000,
});
```

workers का सौदे में अपना हिस्सा है: scale in होने पर उन्हें साफ़-सुथरा रुकना होगा। `SIGTERM` पर, एक worker नए संदेश लेना बंद करता है, वर्तमान वाले को पूरा करता या छोड़ता है, और प्लेटफ़ॉर्म की grace अवधि समाप्त होने से पहले बाहर निकलता है।

```typescript
export async function runWorker(receive: () => Promise<{ body: string; ack(): Promise<void>; release(): Promise<void> } | undefined>, handle: (body: string) => Promise<void>) {
  let stopping = false;
  process.once("SIGTERM", () => { stopping = true; });

  while (!stopping) {
    const message = await receive(); // long-polls, returns undefined after a few seconds of silence
    if (!message) continue;
    try {
      await handle(message.body);
      await message.ack();
    } catch {
      await message.release(); // another worker will pick it up
    }
  }
}
```

## कब उपयोग करें

- भार घंटों या दिनों में एक अर्थपूर्ण गुणक से बदलता है, और हर समय चरम क्षमता के लिए भुगतान व्यर्थ है।
- उछाल अप्रत्याशित हैं, और मनुष्य पर्याप्त तेज़ी से या विश्वसनीय रूप से प्रतिक्रिया नहीं कर सकते।
- कार्यभार stateless है, या उसकी स्थिति एक backing सर्विस में रहती है, इसलिए instances आ और जा सकते हैं।
- काम एक कतार के ज़रिए आता है, जहाँ backlog आपको एक साफ़, अग्रणी संकेत देता है।
- आप कई सर्विसें चलाते हैं, और उनमें से हर एक के लिए हाथ से क्षमता प्रबंधन आपकी टीम के साथ scale नहीं होता।

## कब उपयोग न करें

- भार समतल और अनुमानित है; एक निश्चित, अच्छी तरह चुना आकार तर्क करने में सरल और सस्ता है।
- bottleneck एक साझा निर्भरता है (एक अकेला डेटाबेस, एक दर-सीमित साझेदार API) जिसे अधिक instances केवल और ज़ोर से मारेंगे।
- instances महत्वपूर्ण in-memory स्थिति रखते हैं या गर्म होने में कई मिनट लेते हैं, इसलिए नई क्षमता उछाल ख़त्म होने के बाद आती है।
- उछाल सेकंड चलते हैं; scaling समय पर प्रतिक्रिया नहीं कर सकता, इसलिए उन्हें [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) से सोखें या [लोड शेडिंग](../लोड-शेडिंग/) से अतिरिक्त अस्वीकार करें।
- आपकी कठोर लागत सीमाएँ हैं और कोई विश्वसनीय अधिकतम नहीं; हमले या bug के तहत एक autoscaler जितना अनुमत है उतना ख़र्च करेगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| मोटे तौर पर माँग के अनुपात में क्षमता के लिए भुगतान | बाद में प्रतिक्रिया करता है; startup समय से तेज़ उछाल अभी भी चोट पहुँचाते हैं |
| मानव क्रिया के बिना अनियोजित उछाल संभालता है | ख़राब metrics या लक्ष्य दोलन या दीर्घकालिक अल्प-प्रावधान पैदा करते हैं |
| एक पार्श्व प्रभाव के रूप में विफल instances बदलता है | विफलताओं को बढ़ा सकता है, एक पुनःप्रयास तूफ़ान या एक ख़राब तैनाती को scale out करते हुए |
| टीमों को हर सर्विस के लिए हाथ से क्षमता योजना से मुक्त करता है | stateless, तेज़-शुरू, सुरुचिपूर्ण-रुकने वाले instances चाहिए |
| ज्ञात इवेंट के लिए निर्धारित और पूर्वानुमानित नीतियों के साथ काम करता है | downstream सिस्टम आपके साथ scale नहीं हो सकते, bottleneck खिसकाते हुए |

केंद्रीय तनाव उत्तरदायित्व और स्थिरता के बीच है। हर हलचल पर प्रतिक्रिया करने वाला loop latency कम रखता है लेकिन फड़फड़ाता है, instances बदलता रहता है, और startup ऊपरी भार में पैसा लेता है। लंबी खिड़कियों और बड़ी सहनशीलताओं वाला loop शांत है, लेकिन एक उछाल से देर से मिलता है। काम करने वाला समझौता असममित है: एक अग्रणी metric पर तेज़ी से scale out करें, एक स्थिरीकरण खिड़की के बाद धीरे scale in करें, और क्षमता आने तक एक उछाल के पहले मिनटों को सोखने के लिए एक न्यूनतम पर्याप्त ऊँचा रखें। इंजीनियरिंग चुनाव जानबूझकर [hysteresis](https://en.wikipedia.org/wiki/Hysteresis) लागू करना है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक अग्रणी metric चुनें।** compute-बद्ध web सर्वरों के लिए CPU एक अच्छा डिफ़ॉल्ट है। queue उपभोक्ताओं के लिए, प्रति instance backlog या ख़ाली होने का अनुमानित समय उपयोग करें। I/O-बद्ध सर्विसों के लिए, प्रति instance प्रगतिरत requests अक्सर CPU से बेहतर है।
- **अधिकतम को downstream सीमाओं से सेट करें।** गणना करें कि डेटाबेस connection pool, साझेदार कोटा, और licenses कितने instances की अनुमति देते हैं। फिर भी उन निर्भरताओं को अपनी ओर से [थ्रॉटलिंग](../थ्रॉटलिंग/) से बचाएँ।
- **scaling अतिभार सुरक्षा नहीं है।** क्षमता आने तक, आपके पास मौजूद instances को स्वस्थ रखने के लिए आपको अभी भी [लोड शेडिंग](../लोड-शेडिंग/) या [रेट लिमिटिंग](../रेट-लिमिटिंग/) चाहिए।
- **तत्परता को ईमानदार बनाएँ।** instances को [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) तत्परता जाँचें केवल तब पास करनी चाहिए जब caches गर्म हों और connections खुले हों, वरना load balancer उन instances को ट्रैफ़िक भेजता है जो इसे सेवा नहीं दे सकते।
- **scale-in पर ख़ाली करें।** `SIGTERM` संभालें, load balancer से पंजीकरण रद्द करें, प्रगतिरत काम पूरा करें, और grace अवधि के भीतर बाहर निकलें।
- **एक outage के दौरान scaling पर निर्भर न रहें।** अगर instances launch करने वाला control plane बाधित है, तो एक डिज़ाइन जिसे जीवित रहने के लिए नए instances चाहिए विफल होगा। [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/) पहले से चल रही पर्याप्त क्षमता रखने का तर्क देती है।
- **प्लेटफ़ॉर्म को भी scale करें।** container autoscalers pods जोड़ते हैं; एक cluster autoscaler उनके उतरने के लिए nodes जोड़ता है। दोनों को tune करें, क्योंकि nodes भरे होने पर pod scaling रुकती है।
- **ख़राब-तैनाती प्रवर्धन पर नज़र रखें।** एक release जो हर request को धीमा बनाता है CPU बढ़ाता है और टूटे वर्ज़न का scale-out शुरू करता है। तैनाती इवेंट के बगल में scaling इवेंट पर alert करें।
- **भार से टेस्ट करें।** एक staging परिवेश में एक production-आकार का ramp फिर से चलाएँ और देखें कि सिस्टम को स्थिर अवस्था तक पहुँचने में कितना समय लगता है।

## ज्ञात उपयोग

- अमेज़न EC2 Auto Scaling, लक्ष्य ट्रैकिंग, चरण, निर्धारित, और पूर्वानुमानित नीतियों के साथ।
- एज़्योर Virtual Machine Scale Sets और Azure Monitor autoscale; Azure App Service autoscale नियम।
- गूगल Compute Engine managed instance group autoscaling।
- क्यूबरनेटीज़ Horizontal Pod Autoscaler, Vertical Pod Autoscaler, और Cluster Autoscaler।
- केडा (Kubernetes Event-driven Autoscaling), जो कतार लंबाई और दूसरे इवेंट स्रोतों पर scale करता है, शून्य तक भी।
- सर्वरलेस प्लेटफ़ॉर्म जैसे AWS Lambda, Azure Functions, और Google Cloud Run, जो स्पष्ट नीतियों के बिना प्रति request या प्रति इवेंट scale करते हैं।

## संबंधित पैटर्न

- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): उछालों को बफ़र करता है ताकि autoscaler को प्रतिक्रिया का समय मिले, और backlog संकेत देता है।
- [लोड शेडिंग](../लोड-शेडिंग/): अभी अतिरिक्त काम अस्वीकार करता है; स्वचालित स्केलिंग कुछ मिनट बाद क्षमता ठीक करती है। आपको दोनों चाहिए।
- [थ्रॉटलिंग](../थ्रॉटलिंग/): वर्तमान क्षमता के भीतर उपभोग सीमित करता है, और downstream सिस्टमों को एक scaled-out बेड़े से बचाता है।
- [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/): पर्याप्त क्षमता प्रावधानित रखता है कि scaling स्वयं अनुपलब्ध होने पर सिस्टम जीवित रहे।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): तत्परता और जीवंतता जाँचें तय करती हैं कि नए instances कब ट्रैफ़िक लें और विफल कब बदले जाएँ।
- [कंप्यूट रिसोर्स कंसॉलिडेशन](../कंप्यूट-रिसोर्स-कंसॉलिडेशन/): कार्यभारों को घना पैक करता है, जो इससे अंतःक्रिया करता है कि आप कैसे और क्या scale करते हैं।
- [डिप्लॉयमेंट स्टैम्प](../डिप्लॉयमेंट-स्टैम्प/): जब एक अकेला परिनियोजन अपनी सीमाओं तक पहुँचता है तो सिस्टम की पूरी कॉपियाँ जोड़कर scale करता है।
- [ट्वेल्व-फ़ैक्टर ऐप](../ट्वेल्व-फ़ैक्टर-ऐप/): इसके stateless प्रक्रियाएँ और फेंकने-योग्यता factors सुरक्षित रूप से scale in और out करने की पूर्वापेक्षाएँ हैं।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Autoscaling”, Azure Architecture Center सर्वोत्तम प्रथाएँ। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/auto-scaling>
- Kubernetes दस्तावेज़ीकरण, “Horizontal Pod Autoscaling”। <https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/>
- Amazon Web Services, “Target tracking scaling policies for Amazon EC2 Auto Scaling”, Amazon EC2 Auto Scaling User Guide। <https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html>
- Kubernetes, Cluster Autoscaler, kubernetes/autoscaler repository। <https://github.com/kubernetes/autoscaler/tree/master/cluster-autoscaler>
- KEDA, Kubernetes Event-driven Autoscaling। <https://keda.sh/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 21, “Handling Overload”। <https://sre.google/sre-book/handling-overload/>
- Adam Wiggins, “The Twelve-Factor App”, 2011। <https://12factor.net/>
- Wikipedia, “Autoscaling”। <https://en.wikipedia.org/wiki/Autoscaling>
