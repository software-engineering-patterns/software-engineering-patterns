---
title: सर्विस पर कंटेनर
slug: सर्विस-पर-कंटेनर
category: microservices
kind: pattern
summary: हर सर्विस को एक container image के रूप में पैकेज करें और हर सर्विस instance को उसके अपने container के रूप में चलाएँ, ताकि instances अलग, पुनरुत्पादनीय, और जल्दी शुरू होने वाले हों, जबकि कई एक host साझा करें।
aliases:
  - प्रति कंटेनर सर्विस
  - प्रति कंटेनर सर्विस इंस्टेंस
  - प्रति कंटेनर एक प्रक्रिया
  - Service per Container
  - Service Instance per Container
  - One Process per Container
tags:
  - microservices
  - deployment
  - containers
  - infrastructure
related:
  - सिंगल-सर्विस-पर-होस्ट
  - साइडकार
  - अपरिवर्तनीय-इन्फ्रास्ट्रक्चर
  - एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - लॉग-एग्रीगेशन
  - सर्वरलेस-आर्किटेक्चर
  - माइक्रोसर्विस-चेसिस
---
# सर्विस पर कंटेनर

## सारांश

प्रति कंटेनर सर्विस हर सर्विस को, उसके runtime और निर्भरताओं के साथ, एक container image में पैकेज करता है, और हर सर्विस instance को एक container के रूप में चलाता है। containers host kernel साझा करते हुए instances को एक-दूसरे से अलग करने के लिए [OS-स्तर virtualization](https://en.wikipedia.org/wiki/OS-level_virtualization) उपयोग करते हैं, इसलिए आपको लागत और startup समय के एक अंश पर समर्पित hosts का अधिकांश अलगाव मिलता है। Kubernetes जैसा एक orchestrator तय करता है कि containers कहाँ चलते हैं।

## अन्य नाम

प्रति कंटेनर सर्विस इंस्टेंस (Service Instance per Container)। container मार्गदर्शन अक्सर इसी नियम को “प्रति कंटेनर एक प्रक्रिया (या एक चिंता)” के रूप में कहता है।

## उद्देश्य

हर सर्विस instance को अपनी घोषित संसाधन सीमाओं के साथ एक आत्मनिर्भर, अपरिवर्तनीय, जल्दी शुरू होने वाली इकाई बनाएँ, ताकि सर्विसों को एक-दूसरे में हस्तक्षेप किए बिना साझा hosts पर घनत्व से पैक किया जा सके।

## समस्या

एक online किराना कंपनी के पास 60 सर्विसें हैं। हर एक को उसकी अपनी virtual machine पर चलाना, जैसे [सिंगल सर्विस पर होस्ट](../सिंगल-सर्विस-पर-होस्ट/) में, एक भाग्य ख़र्च करता है: अधिकांश मशीनें 5 प्रतिशत CPU पर बैठी हैं। तैनातियाँ धीमी हैं क्योंकि हर release नई machine images पकाता और boot करता है, और शनिवार सुबह की भीड़ के लिए scale up करने में प्रति instance कई मिनट लगते हैं।

टीम ने उल्टा आज़माया: साझा मशीनों पर कई सर्विसें सादी प्रक्रियाओं के रूप में। इसने हर वह समस्या वापस ला दी जिसे समर्पित hosts ने हल किया था। Catalog सर्विस को Basket सर्विस से नया Node.js चाहिए था। Pricing में एक बेलगाम रिपोर्ट ने एक host पर सारी memory खा ली और Checkout को साथ में गिरा दिया। कोई नहीं बता सकता था कि किस मशीन पर किन libraries के कौन से versions थे।

उन्हें तैनाती की एक इकाई चाहिए जो एक machine image जितनी अलग और पुनरुत्पादनीय हो, लेकिन एक प्रक्रिया जितनी सस्ती और तेज़।

## संदर्भ और प्रभावी कारक

- **अलगाव अभी भी मायने रखता है।** सर्विसों को अलग निर्भरताएँ, file systems, और संसाधन सीमाएँ चाहिए।
- **घनत्व पैसा बचाता है।** कई छोटी सर्विसों को साझा hosts पर पैक करना निष्क्रिय क्षमता का उपयोग करता है।
- **तेज़ शुरुआत लोच सक्षम करती है।** एक नया instance शुरू करने में मिनट नहीं, सेकंड autoscaling और rolling तैनातियों को व्यावहारिक बनाते हैं।
- **पुनरुत्पादनीयता।** आपने जो artifact टेस्ट किया वह byte-for-byte वही artifact होना चाहिए जो आप चलाते हैं।
- **containers एक kernel साझा करते हैं।** अलगाव hardware virtualization से कमज़ोर है; एक kernel exploit container सीमाओं को पार कर सकता है।
- **orchestration अपने आप में एक प्लेटफ़ॉर्म है।** scale पर containers चलाने का मतलब scheduling, networking, service discovery, और secrets है, जो वास्तविक परिचालन निवेश है।

## समाधान

प्रति सर्विस version एक container image बनाएँ। image में सर्विस का build output, उसका भाषा runtime, और उसकी operating system निर्भरताएँ हैं, और कुछ नहीं। हर सर्विस instance को एक अकेले container के रूप में चलाएँ, [cgroups](https://en.wikipedia.org/wiki/Cgroups) द्वारा लागू स्पष्ट CPU और memory सीमाओं के साथ और [Linux namespaces](https://en.wikipedia.org/wiki/Linux_namespaces) द्वारा दिए प्रक्रियाओं, नेटवर्क, और file system के अलग दृश्यों के साथ। एक orchestrator containers को hosts के एक cluster पर schedule करता है, विफल होने पर उन्हें restart करता है, और उन्हें load balancers और service discovery से जोड़ता है।

प्रतिभागी हैं:

- **Container image**: एक अपरिवर्तनीय, versioned artifact, आमतौर पर Open Container Initiative (OCI) प्रारूप में, CI द्वारा बनाया और एक registry में संग्रहित।
- **Container**: सर्विस का एक चल रहा instance, घोषित संसाधन requests और सीमाओं के साथ।
- **Container orchestrator**: containers को hosts पर रखता है (एक [bin packing समस्या](https://en.wikipedia.org/wiki/Bin_packing_problem)), विफल को restart करता है, rolling अपडेट करता है, और स्वास्थ्य जाँचता है।
- **सर्विस कोड**: एक अच्छा container नागरिक होने के लिए लिखा गया: परिवेश से कॉन्फ़िगरेशन, standard output पर logs, तेज़ startup, `SIGTERM` पर सुरुचिपूर्ण shutdown, और अपनी संसाधन सीमाओं का सम्मान।

“प्रति कंटेनर एक सर्विस” उसके बगल में दूसरे containers को मना नहीं करता। Kubernetes containers को pods में समूहित करता है, और एक pod में एक सर्विस container और proxying या log shipping के लिए एक [साइडकार](../साइडकार/) हो सकता है। नियम यह है कि हर container का एक काम है और सर्विस स्वयं कभी एक ही container में दूसरी सर्विस के साथ बंडल नहीं होती।

## संरचना

```mermaid
flowchart TB
    ci[CI pipeline] -->|build and push| reg[(Image registry)]
    orch[Container orchestrator] -->|pull images| reg
    orch -->|schedule| n1
    orch -->|schedule| n2
    subgraph n1["Host A"]
        c1["catalog:3.4.1<br/>limit 512 MiB"]
        c2["basket:1.9.0<br/>limit 256 MiB"]
        c3["pricing:7.2.0<br/>limit 1 GiB"]
    end
    subgraph n2["Host B"]
        c4["catalog:3.4.1<br/>limit 512 MiB"]
        c5["checkout:5.0.3<br/>limit 512 MiB"]
    end
    lb[Load balancer / service discovery] --> c1
    lb --> c4
```

CI प्रति सर्विस version एक image बनाता है और उसे एक registry में धकेलता है। orchestrator images खींचता है और containers को उन hosts पर रखता है जिनमें जगह है, सर्विसों को स्वतंत्र रूप से मिलाते हुए। हर container की सीमाएँ उसे अपने पड़ोसियों को भूखा रखने से रोकती हैं, और load balancer स्वस्थ instances पर route करता है जहाँ भी वे पहुँचे।

## उदाहरण

सर्विस-पक्ष काम एक container के अंदर अच्छा व्यवहार करना है। नीचे की Catalog search सर्विस अपना cache आकारित करने के लिए cgroup file system से अपनी memory सीमा पढ़ती है (host की कुल memory एक container के अंदर अप्रासंगिक और भ्रामक है), environment variables से कॉन्फ़िगरेशन लेती है, standard output पर JSON पंक्तियाँ log करती है, जीवंतता को तत्परता से अलग करती है, और जब orchestrator `SIGTERM` भेजता है तो सुरुचिपूर्ण ढंग से बंद होती है।

```typescript
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { totalmem } from "node:os";

const config = {
  port: Number(process.env.PORT ?? 8080),
  searchIndexUrl: process.env.SEARCH_INDEX_URL ?? "http://search-index:9200",
  // Kubernetes removes the pod from endpoints asynchronously; keep serving briefly.
  shutdownDelayMs: Number(process.env.SHUTDOWN_DELAY_MS ?? 5_000),
};

const log = (level: "info" | "warn" | "error", msg: string, fields: Record<string, unknown> = {}) =>
  process.stdout.write(JSON.stringify({ ts: new Date().toISOString(), level, msg, ...fields }) + "\n");

/** Memory limit from cgroup v2 (or v1), falling back to host memory outside a container. */
async function containerMemoryLimitBytes(): Promise<number> {
  for (const file of ["/sys/fs/cgroup/memory.max", "/sys/fs/cgroup/memory/memory.limit_in_bytes"]) {
    try {
      const raw = (await readFile(file, "utf8")).trim();
      const value = Number(raw);
      if (raw !== "max" && Number.isFinite(value) && value < totalmem()) return value;
    } catch {
      // File absent: try the next location.
    }
  }
  return totalmem();
}

class ProductCache {
  private entries = new Map<string, { json: string; expiresAt: number }>();
  private bytes = 0;
  constructor(private readonly maxBytes: number, private readonly ttlMs = 60_000) {}

  get(key: string): string | undefined {
    const hit = this.entries.get(key);
    if (!hit || hit.expiresAt < Date.now()) return undefined;
    return hit.json;
  }

  set(key: string, json: string): void {
    const previous = this.entries.get(key);
    if (previous) {
      this.entries.delete(key);
      this.bytes -= previous.json.length * 2;
    }
    const size = json.length * 2; // rough UTF-16 size
    while (this.bytes + size > this.maxBytes && this.entries.size > 0) {
      const [oldestKey, oldest] = this.entries.entries().next().value as [string, { json: string }];
      this.entries.delete(oldestKey);
      this.bytes -= oldest.json.length * 2;
    }
    this.entries.set(key, { json, expiresAt: Date.now() + this.ttlMs });
    this.bytes += size;
  }
}

const limit = await containerMemoryLimitBytes();
const cache = new ProductCache(Math.floor(limit * 0.25)); // leave room for heap and buffers
let ready = false;
let shuttingDown = false;

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/livez") return void res.writeHead(200).end("ok");
  if (url.pathname === "/readyz") return void res.writeHead(ready && !shuttingDown ? 200 : 503).end();

  if (req.method === "GET" && url.pathname === "/products/search") {
    const q = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
    if (q.length < 2) return void res.writeHead(400).end(JSON.stringify({ error: "query too short" }));
    let json = cache.get(q);
    if (!json) {
      const upstream = await fetch(`${config.searchIndexUrl}/products/_search?q=${encodeURIComponent(q)}`, {
        signal: AbortSignal.timeout(1_500),
      });
      if (!upstream.ok) return void res.writeHead(502).end(JSON.stringify({ error: "search unavailable" }));
      json = await upstream.text();
      cache.set(q, json);
    }
    return void res.writeHead(200, { "content-type": "application/json" }).end(json);
  }
  res.writeHead(404).end();
});

process.on("SIGTERM", () => {
  shuttingDown = true; // readiness fails first
  log("info", "SIGTERM received, draining", { delayMs: config.shutdownDelayMs });
  setTimeout(() => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
  }, config.shutdownDelayMs);
});

server.listen(config.port, "0.0.0.0", () => {
  ready = true;
  log("info", "listening", { port: config.port, memoryLimitBytes: limit, cacheBytes: Math.floor(limit * 0.25) });
});
```

आसपास का infrastructure घोषणात्मक है। एक multi-stage Dockerfile एक build चरण में TypeScript compile करती है और केवल output और production निर्भरताओं को एक पतली runtime image में कॉपी करती है जो एक non-root उपयोगकर्ता के रूप में चलती है, प्रवेश बिंदु के रूप में `node dist/main.js` के साथ ताकि Node.js प्रक्रिया सीधे signals प्राप्त करे। तैनाती manifest एक memory request और सीमा सेट करता है, liveness probe को `/livez` और readiness probe को `/readyz` पर इंगित करता है, और shutdown देरी और सबसे लंबे request से लंबी एक समाप्ति grace अवधि देता है।

## कब उपयोग करें

- आप कई सर्विसें चलाते हैं, ख़ासकर छोटी, और उन्हें साझा hosts पर घनत्व से पैक करना चाहते हैं।
- आप सेकंडों में मापी जाने वाली तेज़, दोहराने योग्य तैनातियाँ और autoscaling चाहते हैं।
- सर्विसें अलग भाषाएँ, runtimes, या library versions उपयोग करती हैं जिन्हें टकराना नहीं चाहिए।
- आप एक अपरिवर्तनीय artifact चाहते हैं जो laptop, CI, और production में एक जैसा चले।
- आप एक प्रबंधित container प्लेटफ़ॉर्म में निवेश कर सकते हैं, या ख़रीद सकते हैं।

## कब उपयोग न करें

- एक सर्विस को सुरक्षा या अनुपालन के लिए hardware-स्तर अलगाव चाहिए, या ऐसे विशेष hardware तक सीधी पहुँच जिसे प्लेटफ़ॉर्म साझा नहीं कर सकता। [सिंगल सर्विस पर होस्ट](../सिंगल-सर्विस-पर-होस्ट/) या हल्की virtual machines पर विचार करें।
- कार्यभार दुर्लभ, उछाल भरे, और अल्पकालिक हैं। [सर्वरलेस आर्किटेक्चर](../सर्वरलेस-आर्किटेक्चर/) प्लेटफ़ॉर्म काम को पूरी तरह हटा सकता है।
- आपके पास दो सर्विसें हैं और कोई container अनुभव नहीं। एक platform-as-a-service या सादी virtual machines कम ध्यान ले सकती हैं।
- सर्विस माँग वाली storage और failover ज़रूरतों वाला एक stateful डेटाबेस है, और आपकी टीम को उसे एक orchestrator पर चलाने का अनुभव नहीं।
- आप प्रयास बचाने के लिए एक container में कई सर्विसें डालने के लालच में हैं। यह स्वतंत्र scaling, तैनाती, और विफलता अलगाव खोता है, जो पूरा मुद्दा है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| निर्भरताओं, file systems, और संसाधनों का अलगाव | साझा kernel virtual machines से कमज़ोर अलगाव देता है |
| ऊँचा घनत्व और कम infrastructure लागत | orchestrators चलाने और सीखने में जटिल प्लेटफ़ॉर्म हैं |
| सेकंडों में शुरू होता है; तेज़ scaling और rollouts सक्षम करता है | संसाधन सीमाएँ प्रति सर्विस सेट और tune करनी होंगी |
| development से production तक वही अपरिवर्तनीय image | images को चालू patching और vulnerability scanning चाहिए |
| भाषा- और runtime-अज्ञेय तैनाती इकाई | networking, storage, और debugging में नई परतें जुड़ती हैं |

केंद्रीय तनाव दक्षता बनाम अलगाव शक्ति और प्लेटफ़ॉर्म जटिलता है। containers आपको कहीं बेहतर घनत्व और गति के साथ समर्पित hosts का अधिकांश अलगाव देते हैं, इसीलिए वे microservices के लिए डिफ़ॉल्ट तैनाती इकाई बने। लागत निष्क्रिय मशीनों से एक परिष्कृत प्लेटफ़ॉर्म पर जाती है जिसे किसी को चलाना, सुरक्षित करना, और समझना होगा। जब आप कर सकें तो एक प्रबंधित orchestrator उपयोग करें, और समर्पित virtual machines उन कुछ कार्यभारों के लिए रखें जिन्हें मज़बूत दीवारें चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **container की सीमाओं का सम्मान करें, host की नहीं।** runtimes तेज़ी से cgroup सीमाएँ स्वचालित रूप से पढ़ते हैं, लेकिन आपके अपने कोड में caches, thread pools, और heap सेटिंग्स शायद नहीं।
- **PID 1 के रूप में `SIGTERM` संभालें।** सर्विस को container की मुख्य प्रक्रिया के रूप में (या एक छोटे init के तहत) चलाएँ, signals निगलने वाले एक shell के पीछे नहीं।
- **बंद करने से पहले तत्परता विफल करें।** load balancers और endpoint सूचियाँ asynchronously अपडेट होती हैं; एक छोटी देरी rollouts के दौरान connection त्रुटियों को रोकती है।
- **standard output पर log करें** और प्लेटफ़ॉर्म को logs भेजने दें, जैसा ट्वेल्व-फ़ैक्टर ऐप सुझाता है; [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/) देखें।
- **[एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/) उपयोग करें।** वही image हर परिवेश में चलनी चाहिए।
- **images को छोटा और अक्सर फिर से बनाया रखें।** multi-stage builds, न्यूनतम base images, और नियमित पुनर्निर्माण हमले की सतह और patch देरी घटाते हैं।
- **अपरिवर्तनीय रूप से tag करें।** image digest या एक अद्वितीय version tag से तैनात करें, `latest` जैसे एक चलते tag से कभी नहीं, [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/) के अनुरूप।

## ज्ञात उपयोग

- क्यूबरनेटीज़, जो गूगल के बोर्ग cluster manager के अनुभव से निकला, सर्विसों को pods में समूहित containers के रूप में चलाता है।
- अमेज़न इलास्टिक कंटेनर सर्विस, गूगल क्लाउड रन, और एज़्योर कंटेनर ऐप्स हर सर्विस instance को प्रबंधित infrastructure पर एक container के रूप में चलाते हैं।
- गूगल ने क्यूबरनेटीज़ से पहले एक दशक से अधिक समय तक बोर्ग के तहत containers में अपने आंतरिक कार्यभार चलाने का वर्णन किया है।
- डॉकर ने container image को मानक पैकेजिंग प्रारूप के रूप में लोकप्रिय बनाया, जिसे बाद में ओपन कंटेनर इनिशिएटिव ने मानकीकृत किया।

## संबंधित पैटर्न

- [सिंगल सर्विस पर होस्ट](../सिंगल-सर्विस-पर-होस्ट/): समर्पित मशीनों द्वारा अलगाव; मज़बूत दीवारें, कम घनत्व, scale करने में धीमा।
- [साइडकार](../साइडकार/): सर्विस container के बगल में तैनात एक सहायक container; यह एक सर्विस का विस्तार करता है और दूसरी सर्विस नहीं है।
- [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/): containers इसका सबसे सामान्य रूप हैं; बदलें, कभी स्थान पर patch न करें।
- [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/): एक image को परिवेशों में मान्य रखता है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): liveness और readiness probes वह तरीक़ा हैं जिससे orchestrator containers का आकलन करता है।
- [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/): हज़ारों अल्पकालिक containers का standard output एकत्र करता है।
- [सर्वरलेस आर्किटेक्चर](../सर्वरलेस-आर्किटेक्चर/): containers और hosts को पूरी तरह प्लेटफ़ॉर्म के पीछे छिपाता है।
- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): container-अनुकूल डिफ़ॉल्ट एक बार लागू करने का एक अच्छा स्थान।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, “Pattern: Service instance per container”, microservices.io। <https://microservices.io/patterns/deployment/service-per-container.html>
- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, अध्याय 12, “Deploying microservices”। <https://www.manning.com/books/microservices-patterns>
- Brendan Burns और David Oppenheimer, “Design Patterns for Container-based Distributed Systems”, HotCloud 2016। <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns, Brian Grant, David Oppenheimer, Eric Brewer, और John Wilkes, “Borg, Omega, and Kubernetes”, *ACM Queue*, खंड 14, अंक 1, 2016।
- Abhishek Verma और अन्य, “Large-scale cluster management at Google with Borg”, EuroSys 2015। <https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/>
- Kubernetes दस्तावेज़ीकरण, “Pods”। <https://kubernetes.io/docs/concepts/workloads/pods/>
- Kubernetes दस्तावेज़ीकरण, “Pod Lifecycle”। <https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/>
- Kubernetes दस्तावेज़ीकरण, “Resource Management for Pods and Containers”। <https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/>
- Docker दस्तावेज़ीकरण, “Building best practices”। <https://docs.docker.com/build/building/best-practices/>
- Adam Wiggins, “The Twelve-Factor App”। <https://12factor.net/>
