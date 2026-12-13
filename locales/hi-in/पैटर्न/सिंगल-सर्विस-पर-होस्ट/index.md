---
title: सिंगल सर्विस पर होस्ट
slug: सिंगल-सर्विस-पर-होस्ट
category: microservices
kind: pattern
summary: हर सर्विस instance को उसके अपने host पर तैनात करें, भौतिक या आभासी, ताकि वह दूसरी सर्विसों के संसाधन उपयोग, निर्भरताओं, और विफलताओं से पूरी तरह अलग रहे।
aliases:
  - प्रति होस्ट एक सर्विस
  - प्रति होस्ट एकल सर्विस
  - प्रति होस्ट एक सर्विस इंस्टेंस
  - प्रति वीएम सर्विस इंस्टेंस
  - Single Service per Host
  - Single Service Instance per Host
  - Service Instance per VM
tags:
  - microservices
  - deployment
  - isolation
  - infrastructure
related:
  - सर्विस-पर-कंटेनर
  - अपरिवर्तनीय-इन्फ्रास्ट्रक्चर
  - बल्कहेड
  - नॉइज़ी-नेबर
  - कंप्यूट-रिसोर्स-कंसॉलिडेशन
  - सर्वरलेस-आर्किटेक्चर
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
---
# सिंगल सर्विस पर होस्ट

## सारांश

प्रति होस्ट एक सर्विस हर host पर ठीक एक सर्विस instance तैनात करता है, चाहे वह host एक [bare-metal सर्वर](https://en.wikipedia.org/wiki/Bare-metal_server) हो या एक [virtual machine](https://en.wikipedia.org/wiki/Virtual_machine)। instance को पूरा operating system, CPU, memory, disk, और नेटवर्क अपने लिए मिलता है। आप मज़बूत अलगाव और प्रति host सरल संचालन ख़रीदते हैं, और इसकी क़ीमत कई सर्विसों को एक साथ पैक करने की तुलना में कम उपयोग और धीमे provisioning से चुकाते हैं।

## अन्य नाम

प्रति होस्ट एकल सर्विस इंस्टेंस (Single Service Instance per Host)। जब hosts प्रति-सर्विस image से बनी virtual machines होते हैं, तो क्रिस रिचर्डसन इस प्रकार को प्रति वीएम सर्विस इंस्टेंस (Service Instance per VM) कहते हैं।

## उद्देश्य

हर सर्विस instance को host स्तर पर बाक़ी सबसे अलग करें, ताकि एक सर्विस का संसाधन उपभोग, library versions, कॉन्फ़िगरेशन, और crashes दूसरी को प्रभावित न कर सकें।

## समस्या

एक भुगतान कंपनी अपनी सर्विसें बड़े साझा सर्वरों के एक pool पर चलाती है। Fraud Scoring सर्विस, Ledger सर्विस, और Statement Generator सभी हर मशीन पर साथ-साथ चलती हैं। हर महीने के अंत में, Statement Generator लाखों PDFs render करता है और CPUs को संतृप्त करता है; fraud scoring latency दोगुनी होती है और ट्रांज़ैक्शन timeout होने लगते हैं। एक सप्ताह बाद, Ledger के डेटाबेस driver को चाहिए एक operating system patch एक native library को तोड़ता है जिस पर Fraud Scoring निर्भर है। फिर Statement Generator में एक memory leak kernel के out-of-memory killer को सक्रिय करता है, जो Ledger प्रक्रिया को चुनता है।

हर घटना का एक अलग मूल कारण है, और सबका एक साझा है: असंबंधित सर्विसें एक ही host के लिए प्रतिस्पर्धा करती हैं। आप एक सर्विस की क्षमता, निर्भरताओं, या विफलता मोड के बारे में यह जाने बिना तर्क नहीं कर सकते कि उसके बगल में और क्या schedule हुआ है। यह अपने सबसे सीधे रूप में [नॉइज़ी नेबर](../नॉइज़ी-नेबर/) समस्या है।

## संदर्भ और प्रभावी कारक

- **सर्विसें संसाधन प्रोफ़ाइलों में भिन्न हैं।** CPU-बद्ध batch काम और latency-संवेदनशील request संचालन साथ रखे जाने पर बुरी तरह हस्तक्षेप करते हैं।
- **निर्भरताएँ टकराती हैं।** अलग सर्विसों को अलग runtime versions, operating system packages, या kernel सेटिंग्स चाहिए हो सकती हैं।
- **विफलताएँ सीमित रहनी चाहिए।** एक सर्विस में crash, leak, या समझौता दूसरी तक नहीं पहुँचना चाहिए।
- **उपयोग पैसे की लागत है।** समर्पित hosts अक्सर कम उपयोग होते हैं, ख़ासकर छोटी सर्विसों के लिए।
- **provisioning गति मायने रखती है।** एक virtual machine शुरू करने में दसियों सेकंड से मिनट लगते हैं; scaling और तैनातियाँ हल्की इकाइयों की तुलना में धीमी हैं।
- **संचालन सरल होना चाहिए।** प्रति host एक सर्विस का मतलब है निगरानी, क्षमता योजना, और debugging मशीनों पर एक-से-एक map होते हैं।

## समाधान

हर सर्विस instance को उसका अपना host दें। प्रति सर्विस version एक host image बनाएँ (अक्सर सर्विस, उसके runtime, और उसके कॉन्फ़िगरेशन agents के साथ एक virtual machine image), प्रति instance एक host launch करें, और hosts जोड़कर या हटाकर scale करें। एक load balancer एक सर्विस के hosts पर ट्रैफ़िक फैलाता है।

प्रतिभागी हैं:

- **सर्विस host**: ठीक एक सर्विस instance और उसके सहायक agents (log shipper, metrics agent) चलाने वाला एक भौतिक सर्वर या virtual machine।
- **Host image**: operating system, runtime, और सर्विस build वाली एक [machine image](https://en.wikipedia.org/wiki/Virtual_machine_image)। हर release के लिए एक नई image बनाना और hosts को patch करने के बजाय बदलना [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/) है।
- **Scaling group**: एक सर्विस के hosts का समूह, एक autoscaling नीति द्वारा आकारित।
- **Load balancer**: सर्विस के स्वास्थ्य endpoint का उपयोग करके requests को स्वस्थ hosts पर route करता है।

क्योंकि instance host का मालिक है, सर्विस स्वयं को मशीन के अनुसार आकार दे सकती है: CPUs की संख्या से worker गिनती, कुल memory से heap और cache आकार, इत्यादि। यह इस पैटर्न का मुख्य application-पक्ष परिणाम है।

## संरचना

```mermaid
flowchart TB
    lb[Load balancer]
    subgraph fraud["Fraud Scoring scaling group"]
        h1["VM 1: fraud-scoring v42"]
        h2["VM 2: fraud-scoring v42"]
    end
    subgraph ledger["Ledger scaling group"]
        h3["VM 3: ledger v17"]
        h4["VM 4: ledger v17"]
    end
    img1[(Image: fraud-scoring v42)] -.launches.-> h1
    img1 -.launches.-> h2
    img2[(Image: ledger v17)] -.launches.-> h3
    img2 -.launches.-> h4
    lb --> h1
    lb --> h2
    lb --> h3
    lb --> h4
```

हर सर्विस की अपनी image और hosts का अपना समूह है। एक release एक नई image बनाता है और hosts को उस पर बदलता है। कोई host कभी दो सर्विसें नहीं चलाता, इसलिए क्षमता और विफलताएँ निर्माण से ही प्रति सर्विस हैं।

## उदाहरण

इस पैटर्न का application-पक्ष कोड मशीन के मालिक होने के बारे में है। नीचे का bootstrap Fraud Scoring सर्विस को एक समर्पित virtual machine पर चलाता है। यह Node के `cluster` module से प्रति उपलब्ध CPU एक worker fork करता है, host memory से एक in-memory मॉडल cache आकारित करता है, load balancer के लिए एक स्वास्थ्य endpoint उजागर करता है, और जब autoscaling group host समाप्त करता है तो साफ़ ख़ाली होता है।

```typescript
import cluster from "node:cluster";
import { availableParallelism, totalmem, hostname } from "node:os";
import { createServer } from "node:http";

const PORT = Number(process.env.PORT ?? 8080);
const DRAIN_MS = 25_000; // shorter than the scaling group's termination timeout

interface Transaction { id: string; amountCents: number; merchantCategory: string; country: string }
interface FraudModel { score(txn: Transaction): number }

class ModelCache {
  private models = new Map<string, { model: FraudModel; bytes: number }>();
  private used = 0;
  constructor(private readonly budgetBytes: number) {}

  async get(category: string): Promise<FraudModel> {
    const hit = this.models.get(category);
    if (hit) {
      this.models.delete(category); // refresh recency
      this.models.set(category, hit);
      return hit.model;
    }
    const loaded = await loadModel(category);
    while (this.used + loaded.bytes > this.budgetBytes && this.models.size > 0) {
      const [oldest, entry] = this.models.entries().next().value as [string, { bytes: number }];
      this.models.delete(oldest);
      this.used -= entry.bytes;
    }
    this.models.set(category, loaded);
    this.used += loaded.bytes;
    return loaded.model;
  }
}

declare function loadModel(category: string): Promise<{ model: FraudModel; bytes: number }>;

if (cluster.isPrimary) {
  // We own the host: use every CPU, leave one for agents on larger machines.
  const cpus = availableParallelism();
  const workers = cpus > 4 ? cpus - 1 : cpus;
  console.log(JSON.stringify({ msg: "starting", host: hostname(), workers }));
  for (let i = 0; i < workers; i++) cluster.fork({ WORKER_COUNT: String(workers) });

  let stopping = false;
  cluster.on("exit", (worker, code) => {
    if (!stopping) {
      console.error(JSON.stringify({ msg: "worker died, replacing", pid: worker.process.pid, code }));
      cluster.fork({ WORKER_COUNT: String(workers) });
    }
  });

  process.on("SIGTERM", () => {
    stopping = true;
    for (const worker of Object.values(cluster.workers ?? {})) worker?.send("drain");
    setTimeout(() => process.exit(0), DRAIN_MS).unref();
  });
} else {
  // Give each worker an equal share of roughly half the host's memory for model caching.
  const workerCount = Number(process.env.WORKER_COUNT ?? availableParallelism());
  const cacheBudgetBytes = Math.floor((totalmem() * 0.5) / workerCount);
  const modelCache = new ModelCache(cacheBudgetBytes);
  let draining = false;

  const server = createServer(async (req, res) => {
    if (req.url === "/health") {
      res.writeHead(draining ? 503 : 200).end(draining ? "draining" : "ok");
      return;
    }
    if (req.method === "POST" && req.url === "/score") {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const txn = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Transaction;
      const model = await modelCache.get(txn.merchantCategory);
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ score: model.score(txn) }));
      return;
    }
    res.writeHead(404).end();
  });
  server.listen(PORT); // workers share the port through the primary

  const drain = () => {
    if (draining) return;
    draining = true; // health check fails, load balancer stops sending traffic
    server.close(() => process.exit(0));
    server.closeIdleConnections();
  };
  process.on("message", (msg) => { if (msg === "drain") drain(); });
  process.on("SIGTERM", drain); // some supervisors signal every process in the group
}
```

इनमें से कोई भी आकार निर्णय एक साझा host पर सुरक्षित नहीं होगा: तीन सर्विसें हर एक मानकर कि वे आधी memory उपयोग कर सकती हैं, यही तरीक़ा है जिससे out-of-memory killer शामिल होता है। एक समर्पित host पर, वे बस उसका अच्छा उपयोग हैं जिसके लिए आपने भुगतान किया।

infrastructure पक्ष TypeScript के बाहर रहता है। एक pipeline HashiCorp Packer जैसे एक उपकरण का उपयोग करके operating system, Node.js, built सर्विस, और log और metrics agents वाली एक machine image बनाती है। एक तैनाती नई image की ओर इशारा करने वाला एक नया launch कॉन्फ़िगरेशन बनाती है और scaling group में hosts को धीरे-धीरे बदलती है, load balancer की स्वास्थ्य जाँच हर चरण को नियंत्रित करती है।

## कब उपयोग करें

- सर्विसों की बहुत अलग या बहुत भारी संसाधन प्रोफ़ाइलें हैं जो साथ रखे जाने पर हस्तक्षेप करती हैं।
- आपको सुरक्षा या अनुपालन के लिए मज़बूत अलगाव चाहिए, उदाहरण के लिए cardholder डेटा प्रसंस्करण को बाक़ी सबसे अलग करना।
- एक सर्विस को host-स्तर अनुकूलन चाहिए: kernel parameters, GPUs जैसा विशेष hardware, या एक विशेष operating system।
- आपके पास कुछ, अपेक्षाकृत बड़ी सर्विसें हैं, इसलिए उपयोग हानि छोटी है।
- आप अभी कोई container प्लेटफ़ॉर्म नहीं चलाते और virtual machines पर एक सरल, अच्छी तरह समझा तैनाती मॉडल चाहते हैं।

## कब उपयोग न करें

- आप कई छोटी सर्विसें चलाते हैं। हर एक को एक virtual machine समर्पित करना पैसा बर्बाद करता है; [सर्विस पर कंटेनर](../सर्विस-पर-कंटेनर/) उन्हें अलग रखते हुए कहीं अधिक घनत्व से पैक करता है।
- आपको सेकंडों में scale out करना है। virtual machine boot समय उछालों को सोखना महँगा बनाते हैं।
- आपका कार्यभार उछाल भरा और इवेंट-चालित है। [सर्वरलेस आर्किटेक्चर](../सर्वरलेस-आर्किटेक्चर/) बेहतर फ़िट हो सकता है।
- लागत हावी है और सर्विसें हल्की हैं। [कंप्यूट रिसोर्स कंसॉलिडेशन](../कंप्यूट-रिसोर्स-कंसॉलिडेशन/) जान-बूझकर दूसरी दिशा में जाता है।
- आपके संगठन में image-निर्माण और बेड़ा स्वचालन नहीं है। हाथ से प्रबंधित समर्पित hosts जल्दी snowflakes बन जाते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सर्विसों के बीच सबसे मज़बूत व्यावहारिक अलगाव | कम उपयोग; कई hosts अधिकतर निष्क्रिय बैठे रहते हैं |
| सर्विसों के बीच कोई निर्भरता या kernel टकराव नहीं | containers की तुलना में provision, तैनात, और scale करने में धीमा |
| क्षमता योजना और निगरानी सीधे hosts पर map होती हैं | patch, निगरानी, और भुगतान करने को अधिक hosts |
| सर्विसें स्वयं को पूरी मशीन के अनुसार tune कर सकती हैं | प्रति-सर्विस images बड़ी और बनाने में धीमी हो सकती हैं |
| संचालन और debugging के लिए सरल मानसिक मॉडल | छोटी सर्विसें अपने न्यूनतम host आकार का अधिकांश बर्बाद करती हैं |

केंद्रीय तनाव अलगाव बनाम दक्षता है। हर सर्विस को एक पूरी मशीन मिलती है, जो हस्तक्षेप की एक पूरी श्रेणी हटाती है और हर instance के व्यवहार को अनुमानित बनाती है। क़ीमत निष्क्रिय क्षमता और धीमा संचालन है। containers के परिपक्व होने से पहले के युग में वह व्यापार आसान था; आज, containers ओवरहेड के एक अंश पर अधिकांश अलगाव देते हैं, इसलिए समर्पित hosts उन सर्विसों के लिए सबसे अच्छे रखे जाते हैं जिनकी अलगाव, hardware, या tuning ज़रूरतें उन्हें उचित ठहराती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कॉन्फ़िगर न करें, पकाएँ।** प्रति release एक image बनाएँ और hosts बदलें, जैसा कीफ़ मॉरिस के Immutable Server और मार्टिन फ़ाउलर के Phoenix Server नोट्स में वर्णित है। “समान” hosts के बीच कॉन्फ़िगरेशन भटकाव क्लासिक विफलता है।
- **फ़िट होने वाला सबसे छोटा host चुनें**, और instance परिवारों के बदलने पर आकारों पर फिर से विचार करें; कम उपयोग hosts पैटर्न की मुख्य लागत हैं।
- **application को सोच-समझकर host के अनुसार आकार दें।** उन्हें hardcode करने के बजाय startup पर CPU गिनती और memory पढ़ें, ताकि एक host आकार बदलाव को कोड बदलाव न चाहिए।
- **समाप्ति से पहले ख़ाली करें।** पहले स्वास्थ्य जाँच को विफल करें, फिर connections स्वीकार करना बंद करें, फिर बाहर निकलें, सब scaling group के समाप्ति timeout के भीतर।
- **एक [बल्कहेड](../बल्कहेड/) मानसिकता के साथ जोड़ें।** प्रति सर्विस, और संभवतः प्रति availability zone, अलग scaling groups विफलताओं को स्थानीय रखते हैं।
- **हल्की virtual machines** जैसे Firecracker microVMs hardware-virtualization अलगाव रखते हुए boot समय और घनत्व में containers के साथ अंतर घटाती हैं।

## ज्ञात उपयोग

- नेटफ़्लिक्स ने अमेज़न ईसी2 पर सर्विसें प्रति अमेज़न मशीन इमेज एक application के साथ चलाईं, अपने open-source अमिनेटर उपकरण से images पकाते हुए।
- एडब्ल्यूएस लैम्ब्डा फ़ंक्शनों को फ़ायरक्रैकर microVMs के अंदर चलाता है, प्रति workload समर्पित virtual host का एक हल्का रूप।
- कई विनियमित सिस्टम, जैसे भुगतान प्रसंस्करण परिवेश, audits को सरल बनाने के लिए संवेदनशील सर्विसों को समर्पित hosts पर रखते हैं।

## संबंधित पैटर्न

- [सर्विस पर कंटेनर](../सर्विस-पर-कंटेनर/): हल्का विकल्प; अलग मशीनों के बजाय साझा hosts पर containers के ज़रिए अलगाव।
- [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/): प्रति release एक नई image बनाएँ और hosts बदलें, इस पैटर्न को अच्छी तरह चलाने का सामान्य तरीक़ा।
- [नॉइज़ी नेबर](../नॉइज़ी-नेबर/): वह समस्या जिसे समर्पित hosts समाप्त करते हैं।
- [बल्कहेड](../बल्कहेड/): संसाधनों को अलग करने का सामान्य सिद्धांत ताकि एक विफलता सब कुछ न डुबो सके।
- [कंप्यूट रिसोर्स कंसॉलिडेशन](../कंप्यूट-रिसोर्स-कंसॉलिडेशन/): उल्टा व्यापार, लागत बचाने के लिए काम को कम hosts पर पैक करना।
- [सर्वरलेस आर्किटेक्चर](../सर्वरलेस-आर्किटेक्चर/): host प्रबंधन पूरी तरह प्लेटफ़ॉर्म को सौंपता है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): load balancer और scaling group को हर host का आकलन करने देता है।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, “Pattern: Single Service Instance per Host”, microservices.io। <https://microservices.io/patterns/deployment/single-service-per-host.html>
- Chris Richardson, “Pattern: Service Instance per VM”, microservices.io। <https://microservices.io/patterns/deployment/service-per-vm.html>
- Chris Richardson, “Pattern: Multiple service instances per host”, microservices.io। <https://microservices.io/patterns/deployment/multiple-services-per-host.html>
- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, अध्याय 12, “Deploying microservices”। <https://www.manning.com/books/microservices-patterns>
- Kief Morris, “ImmutableServer”, martinfowler.com, 2013। <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler, “PhoenixServer”, martinfowler.com, 2012। <https://martinfowler.com/bliki/PhoenixServer.html>
- Alexandru Agache और अन्य, “Firecracker: Lightweight Virtualization for Serverless Applications”, NSDI 2020। <https://www.usenix.org/conference/nsdi20/presentation/agache>
- Netflix, Aminator। <https://github.com/Netflix/aminator>
- HashiCorp, Packer दस्तावेज़ीकरण। <https://developer.hashicorp.com/packer>
