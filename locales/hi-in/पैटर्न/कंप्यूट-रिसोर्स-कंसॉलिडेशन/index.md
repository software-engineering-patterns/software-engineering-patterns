---
title: कंप्यूट रिसोर्स कंसॉलिडेशन
slug: कंप्यूट-रिसोर्स-कंसॉलिडेशन
category: cloud
kind: pattern
summary: कई tasks या components को एक compute इकाई में चलाएँ जब उनके संसाधन, scaling, और जीवनचक्र प्रोफ़ाइल एक साथ फ़िट हों, ताकि उपयोग बढ़े और लागत और परिचालन बोझ घटे।
aliases:
  - कंप्यूट संसाधन समेकन
  - कंप्यूट रिसोर्स कंसॉलिडेशन
  - कार्यभार समेकन
  - Compute Resource Consolidation
  - Workload consolidation
  - Server consolidation
tags:
  - cost-optimization
  - deployment
  - scalability
  - operations
related:
  - बल्कहेड
  - ऑटोस्केलिंग
  - मल्टीटेनेंसी
  - सिंगल-सर्विस-पर-होस्ट
  - सर्विस-पर-कंटेनर
  - साइडकार
  - सर्वरलेस-आर्किटेक्चर
  - प्रतिस्पर्धी-कंज़्यूमर
---
# कंप्यूट रिसोर्स कंसॉलिडेशन

## सारांश

कंप्यूट संसाधन समेकन कई tasks, सर्विसों, या फ़ंक्शनों को हर एक को अपनी देने के बजाय एक अकेली compute इकाई (एक virtual machine, एक container, एक app service plan, एक function app, या एक cluster) में समूहित करता है। आप उन components को समेकित करते हैं जिनका संसाधन उपयोग, scaling ज़रूरतें, जीवनकाल, और सुरक्षा आवश्यकताएँ संगत हैं, ताकि साझा इकाई अच्छी तरह उपयोग हो और तैनात, patch, और भुगतान करने को कम चीज़ें हों।

## अन्य नाम

कार्यभार समेकन (workload consolidation)। data-center संचालन में, [server consolidation](https://en.wikipedia.org/wiki/Server_consolidation)।

## उद्देश्य

प्रावधानित compute का उपयोग बढ़ाएँ, लागत घटाएँ, और कई छोटी तैनातियों का प्रबंधन बोझ घटाएँ, components को कोड में इतना अलग रखते हुए कि उनके प्रोफ़ाइल भटकने पर उन्हें फिर से अलग किया जा सके।

## समस्या

एक logistics कंपनी अपना back office एक सार्वजनिक cloud पर चलाती है। तीन वर्षों में, हर नए पृष्ठभूमि job को अपनी virtual machine मिली, क्योंकि वह आसान डिफ़ॉल्ट था: एक job जो हर रात carrier दर पत्रक import करता है, एक जो हर घंटे invoices मिलाता है, एक जो delivery-विलंब emails भेजता है, एक जो एक खोज index फिर से बनाता है, एक जो समाप्त उद्धरण शुद्ध करता है, और लगभग पंद्रह और। हर एक सबसे छोटे instance आकार पर चलता है जिसका टीम की base image समर्थन करती है। निगरानी उनमें से अधिकांश को औसतन 3 से 8 प्रतिशत CPU और कुछ सौ megabytes memory पर दिखाती है।

मासिक bill बीस instances दिखाता है, हर एक अपनी disk, सार्वजनिक IP पते, निगरानी agent, और backup नीति के साथ। हर एक को operating system patches चाहिए। हर एक की अपनी तैनाती pipeline है। जब सुरक्षा टीम एक नया agent rollout करती है, तो यह बीस बदलाव requests हैं। काम स्वयं दो या तीन मशीनों पर आराम से फ़िट होगा।

उल्टा चरम उतना ही बुरा है: कोई सब कुछ, ग्राहक-सामने API सहित, उन मशीनों पर डालने का सुझाव देता है। तब रात का index पुनर्निर्माण हर रात 2:00 बजे API को CPU से भूखा रखेगा, ठीक जब Asia-Pacific ग्राहक सबसे व्यस्त होते हैं।

## संदर्भ और प्रभावी कारक

- **निष्क्रिय क्षमता की लागत।** cloud compute का bill इस पर बनता है कि आप क्या प्रावधानित करते हैं, न कि क्या उपयोग करते हैं। कई हल्के भारित इकाइयाँ पैसा बर्बाद करती हैं।
- **परिचालन बोझ।** हर इकाई को patching, निगरानी, तैनाती, secrets, और नेटवर्क कॉन्फ़िगरेशन चाहिए।
- **अलगाव।** एक इकाई साझा करने वाले components उसके विफलता मोड साझा करते हैं: एक memory leak या CPU उछाल पड़ोसियों को चोट पहुँचा सकता है ([noisy neighbor](https://en.wikipedia.org/wiki/Noisy_neighbor) समस्या)।
- **scaling सूक्ष्मता।** एक समेकित इकाई पूरी तरह scale होती है। अगर एक component को दस instances चाहिए और उसके पड़ोसियों को एक, तो सबको दस मिलेंगे।
- **जीवनचक्र युग्मन।** इकाई को तैनात या restart करना उसके हर component को प्रभावित करता है।
- **सुरक्षा सीमाएँ।** अलग विश्वास स्तरों या डेटा वर्गीकरणों वाले components को एक host या प्रक्रिया साझा करने की अनुमति न हो।
- **प्लेटफ़ॉर्म सूक्ष्मता।** serverless और container प्लेटफ़ॉर्म पहले से कार्यभारों को घना पैक करते हैं, जो बदलता है कि समेकन कहाँ लाभ देता है।

## समाधान

components को संगतता के अनुसार समूहित करें, फिर हर समूह को एक compute इकाई में रखें। Microsoft का मार्गदर्शन निर्णय को कुछ प्रश्नों के इर्द-गिर्द रखता है, जो एक अच्छी जाँच-सूची हैं:

- **scalability प्रोफ़ाइल।** क्या components एक ही संकेत पर और समान अनुपातों में scale होते हैं?
- **जीवनकाल।** क्या वे सभी लंबे चलने वाले हैं, या सभी अल्पकालिक jobs? एक लंबी चलने वाली सर्विस और एक उछाल job की अलग hosting ज़रूरतें हैं।
- **संसाधन प्रोफ़ाइल।** क्या वे CPU-बद्ध, memory-बद्ध, या I/O-बद्ध हैं, और क्या उनके चरम मेल खाते हैं? अलग समयों पर चरम वाले components अच्छी तरह समेकित होते हैं।
- **release गति।** क्या उन्हें एक टीम को धीमा किए बिना एक साथ तैनात किया जा सकता है?
- **सुरक्षा और अनुपालन।** क्या वे एक विश्वास सीमा, नेटवर्क नियम, और पहचान साझा कर सकते हैं?

प्रतिभागी हैं:

- **Compute इकाई**: वह hosting सीमा जिसके लिए आप भुगतान करते हैं और scale करते हैं: एक virtual machine, एक container, एक pod, एक function app, एक App Service plan।
- **समेकित components**: tasks या सर्विसें जो अब इकाई साझा करती हैं। वे अलग entry points के साथ कोड में अलग modules रहती हैं।
- **Host प्रक्रिया या runtime**: components शुरू करता है, हर एक को संसाधनों का उसका हिस्सा देता है, विफलताओं को अलग करता है, और उन्हें साफ़-सुथरा बंद करता है।
- **संसाधन शासन**: प्रति component सीमाएँ (समवर्तिता सीमाएँ, memory या CPU requests और limits) ताकि एक component दूसरों को भूखा न रख सके।

समेकन कई स्तरों पर होता है। आप एक virtual machine पर कई प्रक्रियाएँ या containers, एक node पर कई pods (जो Kubernetes bin packing से करता है), एक function app में कई फ़ंक्शन, एक App Service plan पर कई web apps, या एक worker प्रक्रिया के अंदर कई job प्रकार चला सकते हैं। साझा करना जितना सूक्ष्म, घनत्व उतना ऊँचा और अलगाव उतना कमज़ोर।

## संरचना

```mermaid
flowchart LR
    subgraph Before["Before: one unit per task"]
        VM1["VM: rate import"]
        VM2["VM: invoice reconcile"]
        VM3["VM: delay emails"]
        VM4["VM: quote purge"]
        VM5["VM: public API"]
    end
    subgraph After["After: grouped by profile"]
        subgraph W["Worker unit (batch, I/O-bound)"]
            T1["rate import"]
            T2["invoice reconcile"]
            T3["delay emails"]
            T4["quote purge"]
        end
        API["API unit (latency-sensitive, scales on requests)"]
    end
    Before --> After
```

समान प्रोफ़ाइल वाले चार पृष्ठभूमि tasks (कम स्थिर भार, I/O-बद्ध, विलंब सहिष्णु, एक ही टीम, एक ही विश्वास स्तर) प्रति-task सीमाओं के साथ एक worker इकाई में जाते हैं। सार्वजनिक API अलग रहता है क्योंकि यह एक अलग संकेत पर scale होता है और latency संवेदनशील है। समेकन एक समूहन निर्णय है, “सब कुछ एक साथ रखो” निर्णय नहीं।

## उदाहरण

समेकन का application पक्ष एक host है जो एक प्रक्रिया में कई स्वतंत्र jobs चलाता है। हर job अपना schedule, अपना समवर्तिता बजट, और अपनी त्रुटि सीमा रखता है, इसलिए एक विफल job अपने पड़ोसियों को नहीं गिराता। दूसरी listing दिखाती है कि एक टीम कैसे तय कर सकती है कि कौन से components एक साथ संबंधित हैं।

```typescript
interface JobContext {
  signal: AbortSignal;
  log: (message: string) => void;
}

interface ConsolidatedJob {
  name: string;
  intervalMs: number;
  maxConcurrent: number; // the job's share of the unit
  timeoutMs: number;
  run(ctx: JobContext): Promise<void>;
}

class WorkerHost {
  private readonly inFlight = new Map<string, number>();
  private readonly timers: ReturnType<typeof setInterval>[] = [];
  private readonly shutdown = new AbortController();
  private readonly running = new Set<Promise<void>>();

  constructor(private readonly jobs: ConsolidatedJob[]) {}

  start(): void {
    for (const job of this.jobs) {
      this.inFlight.set(job.name, 0);
      this.timers.push(setInterval(() => this.trigger(job), job.intervalMs));
    }
  }

  private trigger(job: ConsolidatedJob): void {
    if (this.shutdown.signal.aborted) return;
    const active = this.inFlight.get(job.name) ?? 0;
    if (active >= job.maxConcurrent) return; // skip this tick rather than pile up

    this.inFlight.set(job.name, active + 1);
    const signal = AbortSignal.any([this.shutdown.signal, AbortSignal.timeout(job.timeoutMs)]);
    const log = (message: string) => console.log(JSON.stringify({ job: job.name, message }));

    const execution = job
      .run({ signal, log })
      .catch((error: unknown) => log(`failed: ${(error as Error).message}`)) // error boundary per job
      .finally(() => {
        this.inFlight.set(job.name, (this.inFlight.get(job.name) ?? 1) - 1);
        this.running.delete(execution);
      });
    this.running.add(execution);
  }

  async stop(): Promise<void> {
    this.timers.forEach(clearInterval);
    this.shutdown.abort();
    await Promise.allSettled([...this.running]);
  }
}

declare function importCarrierRates(signal: AbortSignal): Promise<number>;
declare function reconcileInvoices(signal: AbortSignal): Promise<number>;
declare function sendDelayNotifications(signal: AbortSignal): Promise<number>;

const host = new WorkerHost([
  {
    name: "carrier-rate-import",
    intervalMs: 60 * 60_000,
    maxConcurrent: 1,
    timeoutMs: 20 * 60_000,
    run: async ({ signal, log }) => log(`imported ${await importCarrierRates(signal)} rates`),
  },
  {
    name: "invoice-reconciliation",
    intervalMs: 15 * 60_000,
    maxConcurrent: 1,
    timeoutMs: 10 * 60_000,
    run: async ({ signal, log }) => log(`reconciled ${await reconcileInvoices(signal)} invoices`),
  },
  {
    name: "delay-notifications",
    intervalMs: 60_000,
    maxConcurrent: 2,
    timeoutMs: 50_000,
    run: async ({ signal, log }) => log(`sent ${await sendDelayNotifications(signal)} emails`),
  },
]);

host.start();
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.once(sig, () => void host.stop().then(() => process.exit(0)));
}
```

क्या समेकित करना है यह तय करना भी कोड के रूप में लिखने लायक़ है, क्योंकि तब मानदंडों की समीक्षा किसी भी दूसरे बदलाव की तरह होती है। यह planner एक सुरक्षा zone और scaling संकेत साझा करने वाले components को समूहित करता है, फिर उन्हें first-fit decreasing से इकाइयों में पैक करता है, [bin packing problem](https://en.wikipedia.org/wiki/Bin_packing_problem) के लिए एक क्लासिक heuristic।

```typescript
interface ComponentProfile {
  name: string;
  cpuMillicores: number; // sustained peak
  memoryMiB: number;
  scalingSignal: "requests" | "queue-depth" | "schedule";
  securityZone: "public" | "internal" | "restricted";
  latencySensitive: boolean;
}

interface UnitCapacity { cpuMillicores: number; memoryMiB: number; headroom: number }

function planConsolidation(components: ComponentProfile[], capacity: UnitCapacity): string[][] {
  const usableCpu = capacity.cpuMillicores * (1 - capacity.headroom);
  const usableMem = capacity.memoryMiB * (1 - capacity.headroom);
  const groups = new Map<string, ComponentProfile[]>();

  for (const c of components) {
    // Latency-sensitive components get their own group so batch work cannot crowd them.
    const key = c.latencySensitive ? `solo:${c.name}` : `${c.securityZone}/${c.scalingSignal}`;
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }

  const units: string[][] = [];
  for (const members of groups.values()) {
    const bins: { cpu: number; mem: number; names: string[] }[] = [];
    for (const c of [...members].sort((a, b) => b.memoryMiB - a.memoryMiB)) {
      const bin = bins.find((b) => b.cpu + c.cpuMillicores <= usableCpu && b.mem + c.memoryMiB <= usableMem);
      if (bin) {
        bin.cpu += c.cpuMillicores;
        bin.mem += c.memoryMiB;
        bin.names.push(c.name);
      } else {
        bins.push({ cpu: c.cpuMillicores, mem: c.memoryMiB, names: [c.name] });
      }
    }
    units.push(...bins.map((b) => b.names));
  }
  return units;
}

console.log(
  planConsolidation(
    [
      { name: "public-api", cpuMillicores: 1500, memoryMiB: 1024, scalingSignal: "requests", securityZone: "public", latencySensitive: true },
      { name: "carrier-rate-import", cpuMillicores: 300, memoryMiB: 768, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
      { name: "invoice-reconciliation", cpuMillicores: 200, memoryMiB: 512, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
      { name: "quote-purge", cpuMillicores: 50, memoryMiB: 128, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
    ],
    { cpuMillicores: 2000, memoryMiB: 4096, headroom: 0.3 },
  ),
); // [["public-api"], ["carrier-rate-import", "invoice-reconciliation", "quote-purge"]]
```

infrastructure पक्ष पर, वही विचार containers पर संसाधन requests और limits के रूप में दिखता है, जो Kubernetes जैसे एक scheduler को nodes पर pods पैक करने देते हैं; एक App Service plan साझा करने वाले कई apps के रूप में; या एक function app में कई फ़ंक्शनों के रूप में। ऊपर के job host को स्पष्ट memory और CPU सीमाओं के साथ चलना चाहिए ताकि केवल आपका कोड नहीं, प्लेटफ़ॉर्म सीमाएँ लागू करे।

## कब उपयोग करें

- आप कई छोटे, हल्के उपयोग वाले components चलाते हैं, हर एक अपनी प्रावधानित इकाई पर, और bill या patch backlog इसे दिखाता है।
- कई components एक scaling संकेत, एक जीवनकाल, एक release गति, और एक विश्वास सीमा साझा करते हैं।
- components के पूरक भार पैटर्न हैं, जैसे दिन की रिपोर्टिंग के बगल में रात के batch jobs।
- आपका प्लेटफ़ॉर्म प्रति निष्पादन के बजाय प्रति इकाई (प्रति virtual machine, प्रति plan) शुल्क लेता है।
- आप परिचालन श्रम काटना चाहते हैं: प्रबंधित करने को कम pipelines, agents, प्रमाणपत्र, और नेटवर्क नियम।

## कब उपयोग न करें

- components की अलग scaling ज़रूरतें हैं। उन्हें समेकित करना आपको सबको सबसे व्यस्त की ज़रूरतों तक scale करने पर मजबूर करता है।
- एक component latency संवेदनशील या ग्राहक-सामने है और उसके पड़ोसी उछाल भरे हैं। उन्हें एक [बल्कहेड](../बल्कहेड/) की तरह अलग रखें।
- components अलग वर्गीकरणों का डेटा संभालते हैं या अलग नेटवर्क उजागरता चाहते हैं। अनुपालन सीमाएँ आमतौर पर लागत पर भारी पड़ती हैं।
- अलग टीमें components को अलग schedules पर release करती हैं। साझा तैनाती इकाइयाँ release समन्वय पैदा करती हैं।
- आप पहले से एक प्रति-निष्पादन प्लेटफ़ॉर्म पर हैं जैसे invocation से billed फ़ंक्शन। प्रदाता आपके लिए समेकन कर रहा है; अपनी परत जोड़ना शायद ही मदद करता है।
- एक component अस्थिर है (memory leaks, मूल crashes)। उसकी विफलताएँ साझा करने के बजाय उसे ठीक होने तक अलग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| जिसके लिए आप भुगतान करते हैं उसका ऊँचा उपयोग | शोरगुल वाले पड़ोसी CPU, memory, disk, और नेटवर्क के लिए होड़ करते हैं |
| तैनात, patch, निगरानी, और सुरक्षित करने को कम इकाइयाँ | एक crash या restart इकाई के हर component को प्रभावित करता है |
| कम लागत, विशेष रूप से प्रति-इकाई billing पर | scaling मोटी है; सभी components एक साथ scale होते हैं |
| सरल नेटवर्क topology और कम प्रमाणपत्र और पहचानें | सुरक्षा समझौते के लिए बड़ा विस्फोट दायरा |
| पूरक चरम कुल भार को समतल करते हैं | प्रति component लागत और संसाधन उपयोग का श्रेय देना कठिन |
| अगर components कोड में अलग रहें तो पलटा जा सकता है | एक इकाई साझा करने वाली टीमों के बीच release युग्मन |

केंद्रीय तनाव दक्षता बनाम अलगाव है। एक इकाई में जोड़ा हर component उपयोग बढ़ाता है और बोझ घटाता है, और हर एक उन चीज़ों का समूह भी चौड़ा करता है जो एक साथ विफल हो सकती हैं। वास्तविक समानता (प्रोफ़ाइल, जीवनकाल, स्वामी, विश्वास) की रेखाओं पर समेकित करें, चरम के लिए उदार गुंजाइश रखें, प्रति-component सीमाएँ लागू करें, और components को अलग से build योग्य रखें ताकि उन्हें फिर से अलग करना एक पुनर्लेखन के बजाय एक कॉन्फ़िगरेशन बदलाव हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **समूहित करने से पहले मापें।** पूरक चरम खोजने के लिए कम से कम एक पूरे बिज़नेस चक्र (एक सप्ताह, या एक माह-अंत समापन) में वास्तविक उपयोग डेटा उपयोग करें।
- **इकाई के अंदर संसाधनों का शासन करें।** container requests और limits, प्रक्रिया-स्तर memory सीमाएँ, और प्रति-job समवर्तिता सीमाएँ उपयोग करें। उनके बिना, समेकन अच्छे व्यवहार पर एक दाँव है।
- **कोड सीमाएँ रखें।** तैनाती समेकित करें, कोड नहीं। हर component को अपना module, कॉन्फ़िगरेशन खंड, और entry point रखना चाहिए।
- **प्रति component instrument करें।** logs, metrics, और traces को component नाम से tag करें, ताकि समेकित इकाई एक अपारदर्शी गोला न बने।
- **सुरुचिपूर्ण बंद करने की योजना बनाएँ।** इकाई के एक restart को हर component को साफ़-सुथरा रोकना होगा, जैसा `WorkerHost.stop()` अपने abort signal के साथ करता है।
- **समूहन पर फिर विचार करें।** प्रोफ़ाइल भटकते हैं। पिछले साल छोटा एक job अब अपनी इकाई के योग्य बड़ा हो सकता है। लागत समीक्षाओं के हिस्से के रूप में समेकन निर्णयों की समीक्षा करें।
- **autoscaling के साथ सावधानी से जोड़ें।** अगर इकाई एक component के संकेत पर scale होती है, तो सुनिश्चित करें कि दूसरे कई instances के रूप में चलने में सुरक्षित हैं (उदाहरण के लिए, scheduled jobs को एक [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/) या leader election चाहिए ताकि वे दो बार न चलें)।

## ज्ञात उपयोग

- क्यूबरनेटीज़ संसाधन requests के आधार पर nodes पर pods schedule करता है और node उपयोग बढ़ाने के लिए bin-packing scoring रणनीतियों का समर्थन करता है।
- एज़्योर App Service plans एक ही instances समूह पर कई web apps होस्ट करते हैं, और एक Azure Functions app कई फ़ंक्शन होस्ट करता है जो एक साथ scale होते हैं।
- गूगल का Borg cluster manager, Verma और सहयोगियों द्वारा वर्णित, उपयोग बढ़ाने के लिए साझा मशीनों पर मिश्रित production और batch कार्यभार चलाता है।
- वीएमवेयर ESXi और KVM जैसे hypervisors के साथ data-center virtualization को कम उपयोग वाले भौतिक सर्वरों को समेकित करने के लिए व्यापक रूप से अपनाया गया।

## संबंधित पैटर्न

- [बल्कहेड](../बल्कहेड/): उल्टा दबाव; components को अलग करता है ताकि विफलताएँ सीमित रहें। दोनों उपयोग करें और रेखा जानबूझकर खींचें।
- [ऑटोस्केलिंग](../ऑटोस्केलिंग/): समेकित इकाइयाँ पूरी तरह scale होती हैं, जो सीमित करता है कि कौन से components एक साझा कर सकते हैं।
- [सिंगल सर्विस पर होस्ट](../सिंगल-सर्विस-पर-होस्ट/): वह तैनाती शैली जिससे समेकन दूर जाता है।
- [सर्विस पर कंटेनर](../सर्विस-पर-कंटेनर/): हर सर्विस को अलग से पैकेज करता है ताकि एक scheduler containers को साझा nodes पर समेकित कर सके।
- [साइडकार](../साइडकार/): सहायक प्रक्रियाओं को एक application के साथ सह-स्थित करता है; वह कार्य के लिए सह-स्थान है, जबकि समेकन दक्षता के लिए सह-स्थान है।
- [मल्टीटेनेंसी](../मल्टीटेनेंसी/): components के बजाय ग्राहकों के पार समेकन।
- [सर्वरलेस आर्किटेक्चर](../सर्वरलेस-आर्किटेक्चर/): समेकन को प्लेटफ़ॉर्म प्रदाता को सौंपता है।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): समेकित worker इकाइयों के अंदर एक सामान्य कार्यभार।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Compute Resource Consolidation pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/compute-resource-consolidation>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto, और Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014।
- Microsoft, “Azure App Service plan overview”। <https://learn.microsoft.com/en-us/azure/app-service/overview-hosting-plans>
- Kubernetes दस्तावेज़ीकरण, “Resource Management for Pods and Containers”। <https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/>
- Kubernetes दस्तावेज़ीकरण, “Resource Bin Packing”। <https://kubernetes.io/docs/concepts/scheduling-eviction/resource-bin-packing/>
- Abhishek Verma, Luis Pedrosa, Madhukar Korupolu, David Oppenheimer, Eric Tune, और John Wilkes, “Large-scale cluster management at Google with Borg”, EuroSys 2015। <https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/>
- Luiz André Barroso, Urs Hölzle, और Parthasarathy Ranganathan, *The Datacenter as a Computer: Designing Warehouse-Scale Machines*, तीसरा संस्करण, Morgan & Claypool, 2018। <https://doi.org/10.2200/S00874ED3V01Y201809CAC046>
- Wikipedia, “Server consolidation”। <https://en.wikipedia.org/wiki/Server_consolidation>
- Wikipedia, “Bin packing problem”। <https://en.wikipedia.org/wiki/Bin_packing_problem>
