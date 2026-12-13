---
title: लॉग एग्रीगेशन
slug: लॉग-एग्रीगेशन
category: devops
kind: pattern
summary: हर सर्विस instance के logs को एक केंद्रीय, खोज योग्य store में इकट्ठा करें ताकि आप पूरे सिस्टम में व्यवहार की जाँच कर सकें।
aliases:
  - लॉग एग्रीगेशन
  - लॉग एकत्रीकरण
  - केंद्रीकृत लॉगिंग
  - लॉग प्रबंधन
  - Log Aggregation
  - Centralized logging
  - Log management
tags:
  - observability
  - logging
  - microservices
  - operations
related:
  - स्ट्रक्चर्ड-लॉगिंग
  - डिस्ट्रिब्यूटेड-ट्रेसिंग
  - कोरिलेशन-आइडेंटिफ़ायर
  - एप्लिकेशन-मेट्रिक्स
  - एक्सेप्शन-ट्रैकिंग
  - ऑडिट-ट्रेल
  - साइडकार
  - माइक्रोसर्विस-चेसिस
---
# लॉग एग्रीगेशन

## सारांश

Log aggregation हर process, container, और host का log output एक केंद्रीय सर्विस को भेजता है जो इसे parse, index, और प्रतिधारित करती है, और आपको एक साथ इस सब में खोज और alert करने देती है। बारह files grep करने के लिए बारह machines में log in करने के बजाय, आप पूरे fleet पर एक query चलाते हैं, सर्विस, समय, अनुरोध ID, या किसी भी दूसरे field द्वारा फ़िल्टर। यह वह नींव है जो logs को उपयोगी बनाती है जब एक सिस्टम में मुट्ठी भर से अधिक instances हों।

## अन्य नाम

केंद्रीकृत लॉगिंग (Centralized logging), लॉग प्रबंधन (Log management), या एक “logging pipeline”। microservices पैटर्न catalogs इसे Log aggregation कहते हैं।

## उद्देश्य

एक वितरित, अल्पकालिक, और क्षैतिज रूप से बढ़ाए सिस्टम की हर log घटना को एक जगह उपलब्ध बनाएँ, incidents की जाँच करने और परिचालन प्रश्नों का उत्तर देने के लिए पर्याप्त टिकाऊ और तेज़ी से।

## समस्या

एक invoicing platform Kubernetes पर 14 सर्विसें चलाता है। हर सर्विस में 3 से 40 pods हैं, और autoscaler पूरे दिन pods बदलता है। एक ग्राहक कहता है कि उनका invoice कल लगभग 14:05 पर दो बार email किया गया।

क्यों पता लगाने के लिए, आपको उस मिनट से invoice API, email worker, और scheduler के logs चाहिए। अनुरोध संभालने वाले pods अब मौजूद नहीं; जब autoscaler ने उन्हें हटाया, उनके container logs उनके साथ चले गए। जो अभी भी मौजूद हैं वे हर एक अपने node पर कुछ megabytes हाल का output रखते हैं। पहुँच के साथ भी, आप दर्जनों pods के विरुद्ध `kubectl logs` चलाएँगे, nodes के बीच clock विषमता का अनुमान लगाएँगे, और उन्हें पंक्तिबद्ध करने के लिए टुकड़ों को एक text editor में paste करेंगे।

इस बीच सुरक्षा टीम पूछती है कि क्या पिछले सप्ताह किसी ने एक लीक API key के साथ logins का प्रयास किया, जिसके लिए सात दिनों में gateway के हर instance को खोजना होगा। वह डेटा बस चला गया है।

logs जो केवल वहाँ रहते हैं जहाँ वे लिखे गए थे अल्पकालिक, बिखरे, और सहसंबंधित करने में असंभव हैं।

## संदर्भ और प्रभावी कारक

- **instances अल्पकालिक हैं।** containers, serverless functions, और autoscaled virtual machines अपनी स्थानीय disks अपने साथ ले जाते हैं।
- **प्रश्न सर्विसों में फैले हैं।** incidents शायद ही कभी एक घटक के अंदर रहते हैं, इसलिए आपको एक समयरेखा पर कई सर्विसों के logs साथ-साथ देखने हैं।
- **मात्रा बड़ी और उछालपूर्ण है।** एक incident अक्सर log मात्रा ठीक तब गुणा करता है जब आपको pipeline के साथ चलने की सबसे ज़्यादा ज़रूरत होती है।
- **logging को application को चोट नहीं पहुँचानी चाहिए।** एक धीमा या अनुपलब्ध log backend कभी अनुरोध संभालना रोकना या सर्विस crash नहीं करना चाहिए।
- **प्रतिधारण में पैसा लगता है और जोखिम रहता है।** सब कुछ हमेशा रखना महँगा है, और logs में नियमन के अधीन व्यक्तिगत डेटा हो सकता है।
- **अलग उपभोक्ता अलग चीज़ें चाहते हैं।** developers हाल के, विस्तृत logs चाहते हैं; सुरक्षा एक उपसमूह का लंबा प्रतिधारण चाहती है; वित्त कोई लागत नहीं चाहता।

## समाधान

logs को एक घटना stream मानें जिसे हर process लिखती है और एक अलग pipeline ले जाती है। application प्रति पंक्ति एक घटना standard output (या एक स्थानीय socket या file) में लिखता है, जैसा The Twelve-Factor App सिफ़ारिश करता है। हर node पर एक संग्रह agent, या हर process के बगल में एक [साइडकार](../साइडकार/), उन streams को पढ़ता है, ऐसा metadata जोड़ता है जो application नहीं जानता (node, pod, क्षेत्र, deployment संस्करण), और घटनाओं को एक केंद्रीय pipeline को भेजता है। pipeline घटनाओं को parse और सामान्य करती है, संवेदनशील fields redact करती है, और उन्हें समय-क्रमित डेटा पर खोज के लिए बने एक store में लिखती है। एक query interface लोगों को खोजने, dashboards बनाने, और alerts परिभाषित करने देता है।

प्रतिभागी हैं:

- **Producers**: log घटनाएँ उत्सर्जित करती application processes, आदर्श रूप से [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/) records के रूप में।
- **Collector या agent**: output tail करता है, network बंद होने पर disk पर buffer करता है, समृद्ध करता है, और आगे भेजता है। Fluent Bit, Vector, और OpenTelemetry Collector सामान्य विकल्प हैं।
- **Transport और buffer**: अक्सर collectors और storage के बीच Kafka जैसी एक टिकाऊ queue या log, उछालों को सोखती और ingestion को indexing से अलग करती।
- **Processing stage**: असंरचित पंक्तियों को parse करना, field नामों को सामान्य करना, secrets और व्यक्तिगत डेटा redact करना, शोर गिराना, और प्रकार द्वारा route करना।
- **Storage और index**: एक पूर्ण-पाठ अनुक्रमणिका (इलास्टिकसर्च, ओपनसर्च), एक लेबल-अनुक्रमित ऑब्जेक्ट भंडार (ग्राफ़ाना लोकी), या एक स्तंभीय डेटाबेस, आमतौर पर गर्म, गुनगुनी, और संग्रह परतों के साथ।
- **Query, visualization, और alerting**: जहाँ लोग और alert नियम डेटा पढ़ते हैं।

पैटर्न एक log प्रारूप निर्धारित नहीं करता, लेकिन इसका मूल्य एक पर भारी रूप से निर्भर है। free-text पंक्तियों को एकत्रित करना आपको एक fleet-व्यापी grep देता है। सुसंगत field नामों के साथ संरचित घटनाओं को एकत्रित करना आपको आपके सिस्टम द्वारा किए हर काम का एक query योग्य डेटाबेस देता है।

## संरचना

```mermaid
flowchart LR
    subgraph NodeA[Node A]
        A1[invoice-api pod] -->|stdout| AG1[Agent]
        A2[email-worker pod] -->|stdout| AG1
    end
    subgraph NodeB[Node B]
        B1[scheduler pod] -->|stdout| AG2[Agent]
    end
    J[Batch job, no agent] -->|HTTPS, batched| IN
    AG1 -->|enrich, buffer| IN[Ingestion buffer]
    AG2 -->|enrich, buffer| IN
    IN --> PR[Processing:<br/>parse, redact, route]
    PR --> HOT[(Hot index:<br/>7 days)]
    PR --> ARC[(Archive:<br/>1 year)]
    HOT --> Q[Search, dashboards, alerts]
```

applications केवल पंक्तियाँ लिखते हैं। हर node पर agents उन्हें उठाते हैं, Kubernetes metadata जोड़ते हैं, और स्थानीय buffering के साथ आगे भेजते हैं। एक टिकाऊ ingestion buffer उछालों को सुचारू करता है। processing stage schema और redaction नियमों को एक जगह लागू करता है, फिर घटनाओं को एक खोज योग्य hot परत और एक सस्ते archive में route करता है। node agent के बिना workloads, जैसे कुछ batch jobs या serverless functions, सीधे intake endpoint पर भेजते हैं।

## उदाहरण

node agents वाले एक platform पर लंबे चलने वाली सर्विसों के लिए, log aggregation का application पक्ष लगभग कुछ नहीं है: stdout में प्रति पंक्ति एक JSON object लिखें और agent को बाक़ी करने दें। दिलचस्प application कोड वहाँ दिखता है जहाँ कोई agent नहीं, जैसे एक managed runner पर एक रात्रि batch job। वहाँ, application को logging पथ को job को ख़तरे में डालने दिए बिना अपने logs ख़ुद भेजने होंगे। नीचे का shipper records को batch करता है, अपनी memory सीमित करता है, backoff के साथ retry करता है, संवेदनशील fields redact करता है, और अपने नुक़सान छिपाने के बजाय रिपोर्ट करता है।

```typescript
type Level = "debug" | "info" | "warn" | "error";

interface LogRecord {
  timestamp: string;
  level: Level;
  message: string;
  [field: string]: unknown;
}

interface ShipperOptions {
  endpoint: string;                      // central intake URL
  resource: Readonly<Record<string, string>>; // who is logging: service, environment, host
  maxBatchSize: number;
  maxBufferedRecords: number;
  flushIntervalMs: number;
}

const SENSITIVE_KEY = /^(password|authorization|api_key|card_number|cvv|token|secret)$/i;

function redact(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, SENSITIVE_KEY.test(key) ? "[REDACTED]" : value]),
  );
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class LogShipper {
  private buffer: LogRecord[] = [];
  private dropped = 0;
  private inFlight: Promise<void> | undefined;
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(private readonly options: ShipperOptions) {
    this.timer = setInterval(() => void this.flush(), options.flushIntervalMs);
  }

  log(level: Level, message: string, fields: Record<string, unknown> = {}): void {
    if (this.buffer.length >= this.options.maxBufferedRecords) {
      // Never block or grow without bound: sacrifice the least important record.
      const victim = this.buffer.findIndex((r) => r.level === "debug" || r.level === "info");
      if (victim === -1 && level !== "error") {
        this.dropped++;
        return;
      }
      this.buffer.splice(victim === -1 ? 0 : victim, 1);
      this.dropped++;
    }
    this.buffer.push({
      ...this.options.resource,
      ...redact(fields),
      timestamp: new Date().toISOString(),
      level,
      message,
    });
    if (this.buffer.length >= this.options.maxBatchSize) void this.flush();
  }

  flush(): Promise<void> {
    this.inFlight ??= this.drain().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  async close(): Promise<void> {
    clearInterval(this.timer);
    await this.flush();
  }

  private async drain(): Promise<void> {
    while (this.buffer.length > 0 || this.dropped > 0) {
      const batch = this.buffer.splice(0, this.options.maxBatchSize);
      if (this.dropped > 0) {
        batch.push({
          ...this.options.resource,
          timestamp: new Date().toISOString(),
          level: "warn",
          message: "log records dropped by shipper",
          dropped_count: this.dropped,
        });
        this.dropped = 0;
      }
      if (!(await this.send(batch))) {
        this.dropped += batch.length; // reported in the next successful batch
        return;
      }
    }
  }

  private async send(batch: readonly LogRecord[]): Promise<boolean> {
    const body = batch.map((record) => JSON.stringify(record)).join("\n"); // NDJSON
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const response = await fetch(this.options.endpoint, {
          method: "POST",
          headers: { "content-type": "application/x-ndjson" },
          body,
          signal: AbortSignal.timeout(5_000),
        });
        if (response.ok) return true;
        if (response.status < 500 && response.status !== 429) return false; // not retryable
      } catch {
        // Network error or timeout: retry below.
      }
      await sleep(250 * 2 ** attempt + Math.random() * 100);
    }
    return false;
  }
}
```

रात्रि invoicing job इसे किसी भी logger की तरह उपयोग करता है, और बाहर निकलने से पहले इसे बंद करता है ताकि अंतिम batch न खोए:

```typescript
interface Customer { id: string; billingEmail: string }

declare function loadBillableCustomers(runDate: string): Promise<Customer[]>;
declare function generateInvoice(customer: Customer, runDate: string): Promise<{ invoiceId: string; totalCents: number }>;

const logs = new LogShipper({
  endpoint: "https://logs-intake.internal.example.com/v1/ingest",
  resource: { "service.name": "invoice-batch", "deployment.environment": "production", "host.name": "runner-7" },
  maxBatchSize: 500,
  maxBufferedRecords: 10_000,
  flushIntervalMs: 2_000,
});

export async function runNightlyInvoicing(runDate: string): Promise<void> {
  const runId = crypto.randomUUID();
  const customers = await loadBillableCustomers(runDate);
  logs.log("info", "invoicing run started", { run_id: runId, run_date: runDate, customer_count: customers.length });

  let failures = 0;
  for (const customer of customers) {
    try {
      const invoice = await generateInvoice(customer, runDate);
      logs.log("info", "invoice generated", { run_id: runId, customer_id: customer.id, invoice_id: invoice.invoiceId, total_cents: invoice.totalCents });
    } catch (error) {
      failures++;
      logs.log("error", "invoice generation failed", {
        run_id: runId,
        customer_id: customer.id,
        error_message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  logs.log(failures > 0 ? "warn" : "info", "invoicing run finished", { run_id: runId, failures });
  await logs.close();
}
```

एक बार ये घटनाएँ केंद्रीय store तक पहुँचें, समस्या का दोहरा-email प्रश्न एक query बन जाता है: सभी सर्विसों में `customer_id` और एक पाँच-मिनट खिड़की पर फ़िल्टर करें, timestamp द्वारा sort करें, और कहानी पढ़ें। `run_id` field एक run की हर घटना को समूहित करता है, और `dropped_count` चेतावनी ईमानदारी से बताती है जब तस्वीर अधूरी है।

## कब उपयोग करें

- आप किसी भी चीज़ के कुछ से अधिक instances चलाते हैं, विशेष रूप से containers, autoscaling groups, या serverless platforms पर जहाँ स्थानीय disks अल्पकालिक हैं।
- जाँचों को नियमित रूप से कई सर्विसों के logs एक साथ पढ़ने की ज़रूरत होती है।
- आपको debugging, सुरक्षा जाँचों, या अनुपालन के लिए एक instance के जीवन से आगे प्रतिधारण चाहिए।
- आप fleet में log पैटर्न (authentication विफलताओं में उछाल, एक विशिष्ट त्रुटि message) पर alerts चाहते हैं।
- कई टीमों को production hosts पर shell पहुँच के बिना production निदान तक स्व-सेवा पहुँच चाहिए।

## कब उपयोग न करें

- एक लंबे जीवित server पर एक अकेले छोटे application के लिए, जहाँ rotation के साथ स्थानीय files और `grep` आपकी अच्छी सेवा करते हैं और एक pipeline शुद्ध overhead है।
- संख्याओं के अपने प्राथमिक स्रोत के रूप में। logs से अनुरोध गिनना या latency percentiles गणना करना धीमा और महँगा है; इसके बजाय [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/) उत्सर्जित करें।
- भुगतान या विनियमित डेटा तक पहुँच जैसी व्यवसाय-महत्वपूर्ण घटनाओं के record सिस्टम के रूप में। pipelines गिराती और sample करती हैं; अपनी टिकाऊपन गारंटियों के साथ एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) उपयोग करें।
- उच्च-मात्रा debug output के लिए जिसे आप कभी query नहीं करेंगे। इसे एकत्रित करने में वास्तविक पैसा लगता है; इसे बंद रखें, या source पर sample करें।
- जब डेटा निवास नियम कुछ logs को एक केंद्रीय क्षेत्र में ले जाने से मना करते हैं, जब तक आप क्षेत्रीय stores और federated queries डिज़ाइन न करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सभी सर्विसों, पिछले और वर्तमान instances, को खोजने की एक जगह | ingestion, indexing, और प्रतिधारण एक महत्वपूर्ण निरंतर लागत हैं |
| instance उथल-पुथल से बचता है और लंबे प्रतिधारण का समर्थन करता है | संचालित, बढ़ाने, और सुरक्षित करने के लिए एक और महत्वपूर्ण सिस्टम |
| cross-service समयरेखाएँ incident जाँच को तेज़ बनाती हैं | केंद्रीय store संवेदनशील डेटा केंद्रित करता है और एक आकर्षक लक्ष्य बन जाता है |
| log-आधारित alerting और dashboards सक्षम करता है | pipeline lag और गिरावटों का मतलब है incidents के दौरान logs देर से या अधूरे हो सकते हैं |
| production shell पहुँच के बिना स्व-सेवा पहुँच | एक साझा schema के बिना, टीमों के प्रारूपों में queries कष्टदायक रहती हैं |

केंद्रीय तनाव पूर्णता और लागत के बीच है। आपके रखे हर field और इसे प्रतिधारित करने का हर दिन एक बिल में जुड़ता है जो traffic के साथ बढ़ता है, जबकि आपकी गिराई हर पंक्ति वह है जिसकी आपको अगले incident में ज़रूरत हो सकती है। इसे स्पष्ट रूप से प्रबंधित करें: logs को संरचित बनाएँ ताकि वे अच्छी तरह compress और query हों, log स्तर समझदारी से सेट करें, दोहराव वाली उच्च-मात्रा घटनाओं को source पर sample करें, storage को आयु द्वारा परतबद्ध करें, और log की हर श्रेणी को default के बजाय इसके उद्देश्य द्वारा चुनी प्रतिधारण अवधि दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **लंबे चलने वाली सर्विसों में stdout में लिखें, network में नहीं।** platform के agent को buffering, retries, और backpressure का स्वामी बनने दें। सीधे केवल वहाँ भेजें जहाँ कोई agent मौजूद नहीं, जैसा उदाहरण में।
- **कभी logging पर अनुरोध पथ को न रोकें।** buffers सीमित होने चाहिए, और उनके भरने पर नीति (पहले debug गिराएँ, गिरावटें गिनें) जानबूझकर होनी चाहिए।
- **हर जगह सहसंबंध fields शामिल करें।** एक अनुरोध ID या, बेहतर, [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/) से trace ID आपको एक trace से इसके logs तक घूमने देता है। [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) भी देखें।
- **केंद्रीय रूप से और source पर redact करें।** application में redact करें जहाँ आप अर्थ जानते हैं, और फिर processing stage में एक सुरक्षा जाल के रूप में। OWASP Logging Cheat Sheet सूचीबद्ध करती है कि क्या कभी log नहीं होना चाहिए।
- **field नामों पर सहमत हों।** एक साझा schema अपनाएँ, जैसे OpenTelemetry semantic conventions या Elastic Common Schema, ताकि `service.name` का हर जगह एक ही मतलब हो।
- **उप-सेकंड सटीकता के साथ UTC में timestamps उपयोग करें**, producer द्वारा उत्पन्न, और hosts पर clock synchronization स्वस्थ रखें।
- **pipeline की स्वयं निगरानी करें।** ingestion lag, गिराई घटनाओं, और parse विफलताओं को metrics के रूप में ट्रैक करें; एक मौन logging outage सबसे बुरे क्षण में खोजा जाता है।
- **पहुँच नियंत्रित करें।** logs में अक्सर पहचानकर्ता और कभी-कभी व्यक्तिगत डेटा होता है। सीमित करें कि कौन किन indices को query कर सकता है, और पहुँच का audit करें।

## ज्ञात उपयोग

- इलास्टिक Stack (Elasticsearch, Logstash, Kibana, और Beats) और इसका fork OpenSearch full-text log aggregation के लिए व्यापक रूप से उपयोग होते हैं।
- ग्राफ़ाना Loki केवल labels index करता है और compressed log chunks को object storage में संग्रहीत करता है, कम लागत के लिए query लचीलेपन का व्यापार करते हुए।
- फ़्लुएंटडी और फ़्लुएंट बिट (CNCF projects), वेक्टर, और ओपनटेलीमेट्री Collector सामान्य संग्रह और processing agents हैं।
- कुबेरनेटीज़ node-स्तरीय logging agents और sidecar containers को मानक cluster logging architectures के रूप में दस्तावेज़ित करता है।
- प्रबंधित सर्विसों में अमेज़न क्लाउडवॉच लॉग्स, एज़्योर मॉनिटर लॉग्स, गूगल क्लाउड लॉगिंग, स्प्लंक, और डेटाडॉग लॉग मैनेजमेंट शामिल हैं।
- सिसलॉग protocol, RFC 5424 में मानकीकृत, एक केंद्रीय server को logs आगे भेजने का एक पुराना और अभी भी सामान्य रूप है।

## संबंधित पैटर्न

- [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/): वह प्रारूप जो एकत्रित logs को पाठ से query योग्य घटनाओं में बदलता है; दोनों लगभग हमेशा एक साथ उपयोग होते हैं।
- [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/): वह trace ID प्रदान करता है जो कई सर्विसों की log पंक्तियों को एक अनुरोध से जोड़ता है।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): न्यूनतम साझा ID जो cross-service log खोजों को संभव बनाता है।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): गिनती और alerting के लिए सस्ता संकेत; logs समझाते हैं कि metrics क्या पता लगाते हैं।
- [एक्सेप्शन ट्रैकिंग](../एक्सेप्शन-ट्रैकिंग/): त्रुटियों को समूहित और deduplicate करता है, जो कच्चे एकत्रित logs ख़राब करते हैं।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): व्यावसायिक घटनाओं का एक टिकाऊ, छेड़छाड़-प्रत्यक्ष record, परिचालन logs से भिन्न।
- [साइडकार](../साइडकार/): संग्रह agent के लिए एक deployment विकल्प।
- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): logging विन्यास और fields को हर सर्विस में पकाता है।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, “Pattern: Log aggregation”, microservices.io। <https://microservices.io/patterns/observability/application-logging.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 11, “Developing production-ready services”। <https://www.manning.com/books/microservices-patterns>
- Adam Wiggins, “The Twelve-Factor App: XI. Logs”। <https://12factor.net/logs>
- Kubernetes दस्तावेज़ीकरण, “Logging Architecture”। <https://kubernetes.io/docs/concepts/cluster-administration/logging/>
- Microsoft, “Best practices for monitoring and diagnostics”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/monitoring>
- OWASP, “Logging Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- R. Gerhards, “The Syslog Protocol”, RFC 5424, IETF, 2009। <https://www.rfc-editor.org/rfc/rfc5424>
- Jay Kreps, *I Heart Logs: Event Data, Stream Processing, and Data Integration*, O'Reilly, 2014।
- Grafana Loki दस्तावेज़ीकरण। <https://grafana.com/docs/loki/latest/>
- Wikipedia, “Log management”। <https://en.wikipedia.org/wiki/Log_management>
