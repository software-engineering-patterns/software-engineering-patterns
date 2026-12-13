---
title: रोलिंग डिप्लॉयमेंट
slug: रोलिंग-डिप्लॉयमेंट
category: devops
kind: pattern
summary: एक सर्विस के instances को एक समय में कुछ करके नए संस्करण से बदलें, पूरे समय सर्विस को चालू रखते हुए, और जैसे ही नए instances अपनी health checks विफल करें rollout रोकें।
aliases:
  - रोलिंग डिप्लॉयमेंट
  - रोलिंग अपडेट
  - रोलिंग अपग्रेड
  - Rolling Deployment
  - Rolling Update
  - Rolling Upgrade
tags:
  - deployment
  - release-engineering
  - zero-downtime
  - kubernetes
related:
  - ब्लू-ग्रीन-डिप्लॉयमेंट
  - कैनरी-रिलीज़
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - अपरिवर्तनीय-इन्फ्रास्ट्रक्चर
  - ऑटोस्केलिंग
  - डिप्लॉयमेंट-पाइपलाइन
  - फ़ीनिक्स-सर्वर
  - फ़ीचर-टॉगल
---
# रोलिंग डिप्लॉयमेंट

## सारांश

एक rolling deployment एक जैसे instances के एक fleet को छोटे batches में upgrade करता है: कुछ को load balancer से निकालें, उन्हें नए संस्करण से बदलें, उनके स्वस्थ होने तक प्रतीक्षा करें, उन्हें वापस रखें, और अगले batch पर बढ़ें। सर्विस पूरे समय थोड़ी या बिना अतिरिक्त क्षमता के उपलब्ध रहती है। यह Kubernetes और अधिकांश cloud instance groups में default update रणनीति है, यही कारण है कि कई टीमें इसे कभी चुने बिना उपयोग करती हैं।

## अन्य नाम

रोलिंग अपडेट (Rolling Update, Kubernetes शब्द), रोलिंग अपग्रेड (Rolling Upgrade)। इसे एक [rolling release](https://en.wikipedia.org/wiki/Rolling_release) से भ्रमित न करें, एक software वितरण मॉडल जिसमें एक operating system versioned releases के बजाय निरंतर updates पाता है।

## उद्देश्य

downtime के बिना और एक दूसरे पूर्ण वातावरण के बिना एक नया संस्करण deploy करें, अधिकांश क्षमता को सेवा में रखकर जबकि instances की एक सीमित संख्या बदली जा रही है, और अगर नए instances स्वस्थ नहीं होते तो स्वचालित रूप से रुकें।

## समस्या

एक ticketing कंपनी अपना booking API एक load balancer के पीछे 40 instances पर चलाती है। deploys पहले सभी instances रोककर, नया build install करके, और उन्हें फिर से शुरू करके होते थे: एक पाँच-मिनट का outage जिसे टीम बुधवार को सुबह 3 बजे निर्धारित करती थी। जैसे-जैसे व्यवसाय दूसरे समय क्षेत्रों में बढ़ा, कोई शांत घंटा नहीं बचा। टीम ने [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/) को देखा, लेकिन हर release के लिए, दिन में कई बार, 40 instances दोगुना करना बजट की अनुमति से अधिक था, और वे जिस platform पर चलते थे वह पहले से जानता था कि instances को एक समय में एक batch कैसे बदलें।

एक सूक्ष्म समस्या भी है। जब पुरानी deploy script बीच में टूटती थी (एक ख़राब विन्यास मान, एक अनुपस्थित environment variable), तो यह हर instance को रुका छोड़ देती थी। टीम जो चाहती थी वह एक प्रक्रिया थी जो कुछ instances पर नया संस्करण आज़माए, नोटिस करे जब वे शुरू होने में विफल हों, और वहीं रुके, 36 पुराने instances अभी भी bookings serve करते हुए।

## संदर्भ और प्रभावी कारक

- **उपलब्धता निरंतर होनी चाहिए।** कोई रखरखाव खिड़की नहीं।
- **अतिरिक्त क्षमता सीमित है।** आप एक deploy के दौरान कुछ अतिरिक्त instances वहन कर सकते हैं, एक पूरा दूसरा fleet नहीं।
- **मिश्रित संस्करण अपरिहार्य हैं।** rollout की अवधि के लिए, पुराने और नए instances साथ-साथ traffic serve करते हैं, इसलिए उन्हें एक-दूसरे के साथ, clients के साथ, और साझा डेटा के साथ संगत होना चाहिए।
- **उड़ान में काम मायने रखता है।** हटाया जा रहा एक instance अनुरोधों, long polls, या पृष्ठभूमि jobs के बीच में हो सकता है।
- **विफलताओं को rollout जल्दी रोकना चाहिए।** शुरू होने पर crash होने वाला एक नया संस्करण कभी पूरे fleet को नहीं बदलना चाहिए।
- **rollback एक और rollout है।** वापस जाने का मतलब है पुराने संस्करण को नए के ऊपर roll करना, जो मूल deploy जितना समय लेता है।

## समाधान

fleet को एक load balancer के पीछे परस्पर बदलने योग्य instances के एक समूह के रूप में मानें और इसे क्रमिक रूप से बदलें। दो parameters rollout को आकार देते हैं:

- **Max unavailable**: एक साथ कितने instances सेवा से बाहर हो सकते हैं। कम का मतलब है deploy के दौरान अधिक क्षमता और एक धीमा rollout।
- **Max surge**: वांछित गिनती से ऊपर कितने अतिरिक्त instances बनाए जा सकते हैं। surge आपको पुराने हटाने से पहले नए instances जोड़ने देता है, क्षमता को 100 प्रतिशत पर या उससे ऊपर रखते हुए, थोड़े अतिरिक्त infrastructure की क़ीमत पर।

हर batch के लिए, orchestrator नए-संस्करण instances शुरू करता है (या पुराने रोककर upgrade करता है), उनकी readiness जाँच पास करने की प्रतीक्षा करता है, उन्हें load balancer में जोड़ता है, फिर पुराने instances को drain करके हटाता है। अगर नए instances एक समय सीमा में तैयार नहीं होते, तो rollout रुकता या पलटता है, fleet के अधिकांश हिस्से को पुराने संस्करण पर छोड़ते हुए।

प्रतिभागी हैं:

- **Fleet**: सर्विस के एक जैसे instances।
- **Load balancer**: traffic केवल उन instances पर route करता है जो पंजीकृत और तैयार हैं।
- **Orchestrator**: एक Kubernetes Deployment controller, एक cloud instance-group updater, या एक pipeline script जो batches से गुज़रती है।
- **Readiness check**: load balancer और orchestrator को बताती है कि एक instance कब traffic ले सकता है ([हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) देखें)।
- **Graceful shutdown**: एक जाते instance को बाहर निकलने से पहले उड़ान में काम समाप्त करने देता है।

अपने पड़ोसियों से तुलना: [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/) एक पूर्ण दूसरा वातावरण बनाता है और एक साथ switch करता है, इसलिए इसे अधिक क्षमता चाहिए लेकिन तुरंत rollback करता है। एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) traffic का एक छोटा हिस्सा नए संस्करण पर रखता है जबकि इसे पुराने के विरुद्ध आँका जाता है, इसलिए गति सबूत द्वारा तय होती है। एक rolling deployment की गति केवल instance स्वास्थ्य द्वारा तय होती है; यह साबित करता है कि नया संस्करण शुरू होता है और readiness probes का उत्तर देता है, यह नहीं कि यह load के तहत सही व्यवहार करता है। कई टीमें एक rolling update को एक कच्चे canary में बदलने के लिए पहले batch के बाद एक विराम जोड़ती हैं।

## संरचना

```mermaid
flowchart TB
    LB[Load balancer] --> O1[v1]
    LB --> O2[v1]
    LB --> O3[v1]
    LB --> N1[v2 ready]
    N2[v2 starting] -. readiness pending .-> LB
    O4[v1 draining] -. deregistered .-> LB
    Orchestrator[Orchestrator] -- start next batch --> N2
    Orchestrator -- drain and stop --> O4
```

आरेख rollout के बीच एक क्षण को जमाता है। तीन पुराने instances और एक नया traffic serve करते हैं। एक और नया instance शुरू हो रहा है और तैयार रिपोर्ट करने पर load balancer में शामिल होगा। एक पुराना instance अपंजीकृत हो चुका है और रुकने से पहले अपने उड़ान में अनुरोध समाप्त कर रहा है। orchestrator इसे तब तक दोहराता है जब तक कोई पुराना instance न बचे, और रुकता है अगर एक नया instance कभी तैयार नहीं होता।

## उदाहरण

एक rolling deployment का अधिकांश हिस्सा platform में विन्यस्त होता है: Kubernetes में, `strategy.type: RollingUpdate`, `maxSurge: 25%`, `maxUnavailable: 0`, एक readiness probe, `minReadySeconds`, और `progressDeadlineSeconds` के साथ एक Deployment। जो platform नहीं कर सकता वह आपके application को सहयोग कराना है। नीचे की सर्विस readiness ईमानदारी से रिपोर्ट करती है और gracefully बंद होती है, जो एक rolling update को “ज़्यादातर ठीक” से शून्य गिराए अनुरोधों में बदलता है।

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

type Phase = "starting" | "ready" | "draining";
let phase: Phase = "starting";
let inFlight = 0;

async function initialize(): Promise<void> {
  await connectToDatabase();
  await loadVenueSeatMaps(); // large cache; serving before this is loaded means slow requests
  phase = "ready";
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  if (req.url === "/healthz/live") {
    res.writeHead(200).end("ok"); // process is alive; do not restart it
    return;
  }
  if (req.url === "/healthz/ready") {
    res.writeHead(phase === "ready" ? 200 : 503).end(phase);
    return;
  }
  inFlight++;
  try {
    await handleBookingRequest(req, res);
  } finally {
    inFlight--;
  }
});

server.keepAliveTimeout = 5_000;

async function shutdown(): Promise<void> {
  phase = "draining"; // readiness now fails, so the load balancer stops sending new requests
  // Endpoint removal propagates asynchronously; keep serving while it does.
  await new Promise((resolve) => setTimeout(resolve, 10_000));
  server.close(); // stop accepting connections
  server.closeIdleConnections();
  const deadline = Date.now() + 20_000;
  while (inFlight > 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await closeDatabase();
  process.exit(inFlight === 0 ? 0 : 1);
}

process.once("SIGTERM", () => void shutdown());
server.listen(8080, () => void initialize());

declare function connectToDatabase(): Promise<void>;
declare function closeDatabase(): Promise<void>;
declare function loadVenueSeatMaps(): Promise<void>;
declare function handleBookingRequest(req: IncomingMessage, res: ServerResponse): Promise<void>;
```

बंद करने से पहले 10-सेकंड प्रतीक्षा जानबूझकर है। जब Kubernetes एक pod समाप्त करता है, यह `SIGTERM` भेजता है और लगभग उसी समय pod को Service endpoints से हटाता है, लेकिन हटाने को हर load balancer और proxy तक पहुँचने में एक क्षण लगता है। एक instance जो तुरंत connections स्वीकार करना बंद करता है वह उन अनुरोधों को गिराता है जो पहले से रास्ते में थे।

जहाँ कोई platform आपके लिए rolling नहीं करता, उदाहरण के लिए virtual machines का एक fleet, orchestrator एक छोटा program है। यह instances को batches में बदलता है, कभी न्यूनतम स्वस्थ गिनती से नीचे नहीं गिरता, और विफल होने वाले पहले batch पर रुकता है।

```typescript
interface Instance { id: string; version: string }

interface Fleet {
  list(): Promise<Instance[]>;
  launch(version: string, count: number): Promise<Instance[]>;
  terminate(id: string): Promise<void>;
}

interface LoadBalancer {
  register(id: string): Promise<void>;
  deregister(id: string, drainSeconds: number): Promise<void>; // resolves after draining
}

interface RolloutOptions {
  version: string;
  batchSize: number;          // acts as max surge: new instances launched before old ones go
  readyTimeoutMs: number;
  drainSeconds: number;
  pauseAfterFirstBatchMs: number;
  isReady: (instance: Instance) => Promise<boolean>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitUntilReady(instances: Instance[], opts: RolloutOptions): Promise<boolean> {
  const deadline = Date.now() + opts.readyTimeoutMs;
  while (Date.now() < deadline) {
    const states = await Promise.all(instances.map(opts.isReady));
    if (states.every(Boolean)) return true;
    await sleep(2_000);
  }
  return false;
}

export async function rollingDeploy(fleet: Fleet, lb: LoadBalancer, opts: RolloutOptions): Promise<void> {
  const old = (await fleet.list()).filter((i) => i.version !== opts.version);
  let batchNumber = 0;

  while (old.length > 0) {
    const batch = old.splice(0, opts.batchSize);
    const fresh = await fleet.launch(opts.version, batch.length);

    if (!(await waitUntilReady(fresh, opts))) {
      await Promise.all(fresh.map((i) => fleet.terminate(i.id)));
      throw new Error(`batch ${batchNumber + 1} never became ready; ${old.length + batch.length} old instances untouched`);
    }

    await Promise.all(fresh.map((i) => lb.register(i.id)));
    await Promise.all(batch.map((i) => lb.deregister(i.id, opts.drainSeconds)));
    await Promise.all(batch.map((i) => fleet.terminate(i.id)));

    batchNumber++;
    console.info(`batch ${batchNumber}: replaced ${batch.map((i) => i.id).join(", ")}`);
    if (batchNumber === 1 && opts.pauseAfterFirstBatchMs > 0) await sleep(opts.pauseAfterFirstBatchMs);
  }
}

// Usage
declare const vmFleet: Fleet;
declare const albTargets: LoadBalancer;

await rollingDeploy(vmFleet, albTargets, {
  version: "booking-api:7.3.0",
  batchSize: 4,
  readyTimeoutMs: 180_000,
  drainSeconds: 30,
  pauseAfterFirstBatchMs: 300_000, // five minutes to look at the first batch before continuing
  isReady: async (instance) => {
    const res = await fetch(`http://${instance.id}.internal:8080/healthz/ready`).catch(() => undefined);
    return res?.ok ?? false;
  },
});
```

पुराने हटाने से पहले नए instances launch करने का मतलब है कि क्षमता कभी 100 प्रतिशत से नीचे नहीं गिरती, deploy के दौरान `batchSize` अतिरिक्त instances की क़ीमत पर। पुराने को जगह पर upgrade करने के बजाय ताज़ा instances launch करना [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/) का पालन करता है: किसी instance का कभी आधा-लागू upgrade नहीं होता।

## कब उपयोग करें

- आप एक load balancer के पीछे कई एक जैसे, stateless instances चलाते हैं, और आप बिना downtime के deploys चाहते हैं।
- आप हर release के लिए एक दूसरा पूर्ण वातावरण वहन नहीं कर सकते।
- पुराने और नए संस्करण एक ही समय सुरक्षित रूप से traffic serve कर सकते हैं।
- आपका platform पहले से rolling updates प्रदान करता है, जैसे Kubernetes Deployments और cloud instance groups करते हैं।
- मुख्य जोखिम जो आप पकड़ना चाहते हैं वे startup विफलताएँ हैं: ख़राब विन्यास, अनुपस्थित secrets, crash loops।

## कब उपयोग न करें

- जब दो संस्करण सह-अस्तित्व में नहीं रह सकते, उदाहरण के लिए एक साझा डेटाबेस schema या एक संगतता अवधि के बिना एक message प्रारूप में एक breaking बदलाव। पहले expand-and-contract बदलाव उपयोग करें, या एक समन्वित switch के साथ एक [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/)।
- जब आपको तत्काल rollback चाहिए। एक rolling deployment को पलटना एक और पूर्ण rollout है।
- जब आपको केवल startup स्वास्थ्य के नहीं, मापे व्यवहार के आधार पर उजागर होना सीमित करना है। एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) चौड़ा करने से पहले नए संस्करण को पुराने के विरुद्ध आँकता है।
- एक अकेले instance, या मुट्ठी भर के लिए, जहाँ कोई भी batch क्षमता का एक बड़ा हिस्सा है।
- एक cluster के stateful सदस्यों (डेटाबेस replicas, consensus nodes) के लिए एक ऐसी प्रक्रिया के बिना जो quorum और डेटा replication का सम्मान करती है। इन्हें एक क्रमित, cluster-जागरूक upgrade चाहिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| थोड़ी या बिना अतिरिक्त क्षमता के कोई downtime नहीं | पुराने और नए संस्करण पूरे rollout के लिए एक साथ traffic serve करते हैं |
| सामान्य platforms में अंतर्निहित; अक्सर शून्य setup | rollback धीमा है: उल्टा एक और rolling deployment |
| नए instances readiness विफल करने पर स्वचालित रूप से रुकता है | readiness checks startup विफलताएँ पकड़ती हैं, सूक्ष्म व्यवहारिक regressions नहीं |
| batch आकार गति को जोखिम के विरुद्ध tune करता है | उपयोगकर्ता session के बीच संस्करणों के बीच उछल सकते हैं |
| अपरिवर्तनीय instances और autoscaling के साथ स्वाभाविक रूप से काम करता है | बड़े fleets पर लंबे rollouts; धीमे startups गुणित होते हैं |

केंद्रीय तनाव मितव्ययिता और नियंत्रण के बीच है। एक rolling deployment बिना downtime के deploy करने का सबसे सस्ता तरीक़ा है, लेकिन सस्तापन production fleet को staging मैदान के रूप में फिर से उपयोग करने से आता है, जिसका मतलब है मिश्रित संस्करण, धीमा rollback, और एक स्वास्थ्य संकेत जो केवल यह जानता है कि instances शुरू होते हैं या नहीं। stateless सर्विसों में नियमित बदलावों के लिए इसे स्वीकार करें, और पहले batch के बाद एक रुको-और-सत्यापित-करो चरण जोड़ें, या एक canary पर जाएँ, जब releases अधिक जोखिम रखती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **readiness को ईमानदार बनाएँ।** एक instance को केवल caches गर्म होने और connections खुलने के बाद तैयार रिपोर्ट करना चाहिए। readiness को downstream सर्विसों पर निर्भर न बनाएँ; एक धीमी निर्भरता तब हर rollout को अटकाएगी और स्वस्थ instances को सेवा से हटाएगी।
- **liveness को readiness से अलग करें।** liveness उत्तर देती है “क्या इस process को फिर से शुरू किया जाना चाहिए?”; readiness उत्तर देती है “क्या इसे traffic मिलना चाहिए?”। उन्हें भ्रमित करना धीमे startups के दौरान restart loops पैदा करता है।
- **एक progress समय सीमा सेट करें।** Kubernetes में, `progressDeadlineSeconds` एक अटके rollout को विफल चिह्नित करता है ताकि pipeline alert कर सके या इसे पलट सके।
- **तंग क्षमता के लिए `maxUnavailable: 0` उपयोग करें।** surge के साथ मिलकर, यह पूरे समय पूर्ण क्षमता रखता है।
- **disruption budgets का सम्मान करें।** एक PodDisruptionBudget स्वैच्छिक निष्कासनों को सीमित करता है, जैसे node drains, जो एक rollout के दौरान होते हैं।
- **मिश्रित संस्करणों की योजना बनाएँ।** हर API, schema, और message बदलाव को N और N-1 के एक साथ चलने के साथ काम करना चाहिए। नए fields वैकल्पिक के रूप में ship करें, पुराने और नए प्रारूप पढ़ें, और पुराने पथ बाद में हटाएँ (व्यवहार बदलावों को deploys से अलग करने के लिए [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) देखें)।
- **rollout के दौरान [ऑटोस्केलिंग](../ऑटोस्केलिंग/) पर नज़र रखें।** deploy के बीच एक scale-out घटना platform के आधार पर किसी भी संस्करण के instances launch कर सकती है; जानें कि कौन सा।

## ज्ञात उपयोग

- कुबेरनेटीज़ Deployments default रूप से RollingUpdate रणनीति उपयोग करते हैं, `maxSurge` और `maxUnavailable` द्वारा नियंत्रित।
- गूगल क्लाउड managed instance groups और AWS Auto Scaling instance refresh virtual machines के rolling प्रतिस्थापन करते हैं।
- एडब्ल्यूएस Elastic Beanstalk rolling और rolling-with-additional-batch deployment नीतियाँ प्रदान करता है।
- एडब्ल्यूएस CodeDeploy के जगह पर deployments एक-एक-करके और आधे-एक-साथ जैसे विन्यास उपयोग करते हैं।

## संबंधित पैटर्न

- [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/): एक पूर्ण दूसरा वातावरण और एक तत्काल switch, तेज़ rollback के लिए क्षमता का व्यापार।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): traffic का एक मापा हिस्सा उजागर करता है और metric तुलना के आधार पर promote करता है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): वह readiness संकेत देता है जो rollout की गति तय करता है।
- [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/): instances को जगह पर upgrade करने के बजाय बदलें।
- [फ़ीनिक्स सर्वर](../फ़ीनिक्स-सर्वर/): servers को नियमित रूप से शुरू से फिर से बनाना, जिसे rolling प्रतिस्थापन नियमित बनाता है।
- [ऑटोस्केलिंग](../ऑटोस्केलिंग/): वही instance-group तंत्र साझा करता है और rollouts के साथ परस्पर क्रिया करता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): rollout ट्रिगर और निगरानी करती है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): व्यवहार बदलावों को rollout से अलग करता है ताकि मिश्रित संस्करण सुसंगत रूप से व्यवहार करें।

## संदर्भ और आगे पढ़ने के लिए

- Kubernetes दस्तावेज़ीकरण, “Deployments”, rolling update रणनीति, `maxSurge`, और `maxUnavailable` सहित। <https://kubernetes.io/docs/concepts/workloads/controllers/deployment/>
- Kubernetes दस्तावेज़ीकरण, “Performing a Rolling Update”। <https://kubernetes.io/docs/tutorials/kubernetes-basics/update/update-intro/>
- Kubernetes दस्तावेज़ीकरण, “Configure Liveness, Readiness and Startup Probes”। <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Kubernetes दस्तावेज़ीकरण, “Disruptions”। <https://kubernetes.io/docs/concepts/workloads/pods/disruptions/>
- Google Cloud दस्तावेज़ीकरण, “Automatically apply VM configuration updates in a MIG”। <https://cloud.google.com/compute/docs/instance-groups/rolling-out-updates-to-managed-instance-groups>
- AWS Elastic Beanstalk दस्तावेज़ीकरण, “Deployment policies and settings”। <https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/using-features.rolling-version-deploy.html>
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010। <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Kief Morris, *Infrastructure as Code*, दूसरा संस्करण, O'Reilly, 2020। servers बदलने और शून्य-downtime बदलाव पैटर्न को शामिल करती है।
