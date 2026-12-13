---
title: अडैप्टर कंटेनर
slug: अडैप्टर-कंटेनर
category: cloud
kind: pattern
summary: एक application के बगल में एक सहायक container चलाएँ जो application के अनोखे outputs, जैसे metrics, logs, या स्वास्थ्य संकेत, को उस मानक interface में अनुवादित करे जिसकी बाकी प्लेटफ़ॉर्म अपेक्षा करता है।
aliases:
  - एडैप्टर कंटेनर
  - अनुकूलक कंटेनर
  - Adapter Container
  - Adapter sidecar
  - Exporter
tags:
  - containers
  - kubernetes
  - observability
  - interoperability
related:
  - साइडकार
  - एम्बेसडर
  - अडैप्टर
  - मैसेज-ट्रांसलेटर
  - एप्लिकेशन-मेट्रिक्स
  - लॉग-एग्रीगेशन
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - एंटी-करप्शन-लेयर
---
# अडैप्टर कंटेनर

## सारांश

एक एडैप्टर कंटेनर एक application के बगल में चलता है और उस application को एक मानक interface के ज़रिए बाहरी दुनिया के सामने प्रस्तुत करता है। application वही उजागर करता रहता है जो वह हमेशा करता आया है (एक मालिकाना स्थिति पेज, एक कस्टम log प्रारूप, एक JMX endpoint), और एडैप्टर उस output को पढ़ता है और उसे उस आकार में फिर से उजागर करता है जिसकी आपके निगरानी, logging, या स्वास्थ्य-जाँच सिस्टम अपेक्षा करते हैं। यह object-उन्मुख [अडैप्टर](../अडैप्टर/) का प्रक्रिया-स्तर चचेरा भाई और एक विशेषीकृत [साइडकार](../साइडकार/) है।

## अन्य नाम

एडैप्टर साइडकार (adapter sidecar)। Prometheus पारिस्थितिकी तंत्र में, एक सिस्टम के मूल आँकड़ों को Prometheus metrics में बदलने वाले एडैप्टर को एक “exporter” कहते हैं।

## उद्देश्य

applications के एक विषम समूह को उन्हें संचालित करने वाले प्लेटफ़ॉर्म के लिए एकसमान दिखाएँ, applications को संशोधित किए बिना, अनुवाद लॉजिक को एक अलग container में रखकर जो application का host और जीवनचक्र साझा करता है।

## समस्या

आपका गोदाम दस साल पहले एक विक्रेता से ख़रीदी एक shipping-label सर्विस चलाता है। यह loading docks पर label printers का एक बेड़ा चलाती है। यह काम करती है, लेकिन यह आपके अवलोकनीयता प्लेटफ़ॉर्म से पुरानी है। हर दूसरी सर्विस [Prometheus](https://en.wikipedia.org/wiki/Prometheus_(software)) text प्रारूप में `/metrics` पर metrics उजागर करती है, JSON logs लिखती है, और एक मानक health probe का उत्तर देती है। label सर्विस अपने फ़ील्ड नामों के साथ एक अकेला JSON स्थिति पेज उजागर करती है, बहु-पंक्ति सादे-text logs लिखती है, और उसका कोई health endpoint नहीं।

operations टीम printer कतार गहराई के लिए एक dashboard और विफल jobs के उछलने पर एक alert चाहती है, क्योंकि dock 3 पर एक अटका printer उसके पीछे हर truck को देर करता है। आप विक्रेता का कोड नहीं बदल सकते। आप निगरानी सिस्टम को यह एक स्थिति पेज समझना सिखा सकते हैं, लेकिन तब निगरानी सिस्टम application-विशिष्ट parsing कोड रखता है, और अगले पुराने सिस्टम को अपना विशेष मामला चाहिए होगा, और उसके बाद वाले को भी।

आप जो चाहते हैं वह यह है कि label सर्विस बाहर से हर दूसरी सर्विस *जैसी दिखे*, जबकि वह अंदर से ठीक वही रहे जो वह है।

## संदर्भ और प्रभावी कारक

- **प्लेटफ़ॉर्म एक interface चाहता है।** निगरानी, logging, और स्वास्थ्य जाँच केवल तभी scale होते हैं जब हर कार्यभार एक ही protocol और प्रारूप बोले।
- **applications विषम हैं।** पुराना software, विक्रेता उत्पाद, और open-source components हर एक अपने तरीक़े से telemetry उजागर करते हैं।
- **कुछ कोड बदल नहीं सकता।** विक्रेता binaries और जमे पुराने सिस्टमों को एक नया प्रारूप नहीं सिखाया जा सकता।
- **अनुवाद लॉजिक को एक घर चाहिए।** application के अंदर असंभव है; निगरानी सिस्टम के अंदर [separation of concerns](https://en.wikipedia.org/wiki/Separation_of_concerns) तोड़ता है और प्रति application एक विशेष मामला बढ़ाता है।
- **अनुवाद को स्थानीय पहुँच चाहिए।** एडैप्टर को application के loopback port, log फ़ाइलों, या sockets तक पहुँचना होगा, इसलिए उसे उसी host पर चलना होगा।
- **निष्ठा जोखिम में है।** हर अनुवाद जानकारी गिरा सकता है या अर्थ ग़लत प्रस्तुत कर सकता है, जैसे एक gauge को एक counter मानना।

## समाधान

application के बगल में, उसी pod या host समूह में, एक छोटा container तैनात करें जिसका एकमात्र काम अनुवाद है। यह `localhost` या एक साझा volume के ज़रिए application का मूल output पढ़ता है, उसे बदलता है, और परिणाम को प्लेटफ़ॉर्म के मानक रूप में उजागर करता है। प्लेटफ़ॉर्म केवल एडैप्टर के मानक interface से बात करता है और कभी application का मूल interface नहीं सीखता।

प्रतिभागी हैं:

- **मुख्य application**: अपरिवर्तित। यह telemetry या interfaces अपने प्रारूप में उजागर करता है।
- **एडैप्टर कंटेनर**: मूल interface पढ़ता है, नामों, इकाइयों, और अर्थों को map करता है, और मानकीकृत interface परोसता है।
- **साझा चैनल**: loopback नेटवर्क, log फ़ाइलों वाला एक साझा volume, या एक Unix domain socket।
- **प्लेटफ़ॉर्म उपभोक्ता**: निगरानी scraper, log संग्राहक, या स्वास्थ्य prober जो मानक interface की अपेक्षा करता है।

Burns और Oppenheimer के तीन एकल-node container पैटर्न दिशा से भिन्न हैं। एक सादा साइडकार application का संवर्धन करता है। एक [एम्बेसडर](../एम्बेसडर/) बाहरी दुनिया को application के लिए एक सरलीकृत रूप में प्रस्तुत करता है, आमतौर पर बाहरी कॉलों के लिए। एक एडैप्टर उल्टा करता है: पेपर के शब्दों में, एडैप्टर “बाहरी दुनिया को एक application का एक सरलीकृत, समरूपीकृत दृश्य प्रस्तुत करते हैं”।

एडैप्टर कंटेनर [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) से भी अलग है, जो एक एकीकरण प्रवाह के अंदर applications के बीच संदेश प्रारूप बदलता है, और [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) से, जो एक domain model को एक विदेशी से बचाता है। एडैप्टर कंटेनर की चिंता परिचालन है: एक कार्यभार को साझा tooling द्वारा संचालन योग्य बनाना।

## संरचना

```mermaid
flowchart LR
    subgraph Pod["Pod (shared network and volumes)"]
        App["Label service (vendor)"] -- "GET 127.0.0.1:8080/status (custom JSON)" --> Ad["Metrics adapter"]
        App -- "plain-text logs" --> Logs[("Shared volume /var/log/labels")]
    end
    Prom["Monitoring scraper"] -- "GET :9102/metrics" --> Ad
```

निगरानी scraper port 9102 पर एक मानक `/metrics` endpoint देखता है। जब यह scrape करता है, तो एडैप्टर loopback पर विक्रेता का स्थिति JSON लाता है, हर फ़ील्ड को एक नामित, typed, labeled metric में अनुवादित करता है, और परिणाम लौटाता है। label सर्विस अनजान है कि उसे इस तरह देखा जा रहा है। एक दूसरा एडैप्टर उसी विचार का अनुसरण करते हुए log volume पढ़ सकता है और log संग्राहक के लिए संरचित JSON पंक्तियाँ जारी कर सकता है।

## उदाहरण

विक्रेता का स्थिति पेज `{"uptime_s": 86400, "printers": [{"name": "dock-3", "state": "JAMMED", "printed": 12034, "failed": 41, "queue": 17}]}` जैसा JSON लौटाता है। एडैप्टर हर scrape पर इसका अनुवाद करता है। एक timer के बजाय scrape के समय अनुवाद करने का मतलब है कि metrics हमेशा scrape जितने ताज़ा हैं और एडैप्टर कोई स्टेट नहीं रखता।

```typescript
// label-metrics-adapter.ts: runs as a second container in the label service's pod.
import { createServer } from "node:http";

interface VendorPrinter {
  name: string;
  state: "READY" | "PRINTING" | "JAMMED" | "OFFLINE";
  printed: number; // lifetime count
  failed: number;  // lifetime count
  queue: number;   // jobs waiting now
}

interface VendorStatus {
  uptime_s: number;
  printers: VendorPrinter[];
}

type MetricType = "counter" | "gauge";
interface Sample { labels: Record<string, string>; value: number }
interface Metric { name: string; help: string; type: MetricType; samples: Sample[] }

const VENDOR_STATUS_URL = process.env.VENDOR_STATUS_URL ?? "http://127.0.0.1:8080/status";
const PRINTER_STATES: VendorPrinter["state"][] = ["READY", "PRINTING", "JAMMED", "OFFLINE"];

function escapeLabel(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

function render(metrics: Metric[]): string {
  const lines: string[] = [];
  for (const metric of metrics) {
    lines.push(`# HELP ${metric.name} ${metric.help}`, `# TYPE ${metric.name} ${metric.type}`);
    for (const { labels, value } of metric.samples) {
      const labelText = Object.entries(labels).map(([k, v]) => `${k}="${escapeLabel(v)}"`).join(",");
      lines.push(`${metric.name}${labelText ? `{${labelText}}` : ""} ${value}`);
    }
  }
  return lines.join("\n") + "\n";
}

function translate(status: VendorStatus): Metric[] {
  const perPrinter = (pick: (p: VendorPrinter) => number): Sample[] =>
    status.printers.map((p) => ({ labels: { printer: p.name }, value: pick(p) }));

  return [
    { name: "label_service_up", help: "Whether the vendor status page answered.", type: "gauge", samples: [{ labels: {}, value: 1 }] },
    { name: "label_service_uptime_seconds", help: "Seconds since the label service started.", type: "gauge", samples: [{ labels: {}, value: status.uptime_s }] },
    { name: "label_jobs_printed_total", help: "Label jobs printed successfully.", type: "counter", samples: perPrinter((p) => p.printed) },
    { name: "label_jobs_failed_total", help: "Label jobs that failed.", type: "counter", samples: perPrinter((p) => p.failed) },
    { name: "label_queue_depth", help: "Label jobs waiting per printer.", type: "gauge", samples: perPrinter((p) => p.queue) },
    {
      name: "label_printer_state",
      help: "1 for the printer's current state, 0 otherwise.",
      type: "gauge",
      samples: status.printers.flatMap((p) =>
        PRINTER_STATES.map((state) => ({ labels: { printer: p.name, state: state.toLowerCase() }, value: p.state === state ? 1 : 0 })),
      ),
    },
  ];
}

async function scrapeVendor(): Promise<Metric[]> {
  try {
    const response = await fetch(VENDOR_STATUS_URL, { signal: AbortSignal.timeout(2_000) });
    if (!response.ok) throw new Error(`Vendor status answered ${response.status}`);
    return translate((await response.json()) as VendorStatus);
  } catch (error) {
    console.error("label adapter: vendor status unavailable", error);
    // Report "down" instead of failing the scrape, so alerts can fire on it.
    return [{ name: "label_service_up", help: "Whether the vendor status page answered.", type: "gauge", samples: [{ labels: {}, value: 0 }] }];
  }
}

createServer(async (req, res) => {
  if (req.method !== "GET" || req.url !== "/metrics") {
    res.writeHead(404).end();
    return;
  }
  const body = render(await scrapeVendor());
  res.writeHead(200, { "content-type": "text/plain; version=0.0.4; charset=utf-8" });
  res.end(body);
}).listen(Number(process.env.METRICS_PORT ?? 9102));
```

इसका उपयोग करने के लिए label सर्विस से कुछ नहीं चाहिए। operations टीम pod को scrape कॉन्फ़िगरेशन में जोड़ती है (या उसे annotate करती है, इस पर निर्भर कि आपके cluster में खोज कैसे काम करती है) और प्लेटफ़ॉर्म की सामान्य भाषा में वह alert लिखती है जो वह चाहती थी। यहाँ वही output एक unit test में जाँचा गया है, जहाँ अधिकांश एडैप्टर bugs पकड़े जाते हैं:

```typescript
import assert from "node:assert/strict";

const sample: VendorStatus = {
  uptime_s: 86_400,
  printers: [{ name: "dock-3", state: "JAMMED", printed: 12_034, failed: 41, queue: 17 }],
};

const text = render(translate(sample));
assert.match(text, /^label_jobs_failed_total\{printer="dock-3"\} 41$/m);
assert.match(text, /^label_printer_state\{printer="dock-3",state="jammed"\} 1$/m);
assert.match(text, /^# TYPE label_queue_depth gauge$/m);
```

एडैप्टर द्वारा किए अर्थ संबंधी विकल्पों पर ध्यान दें। जीवनकाल गिनतियाँ एक `_total` प्रत्यय के साथ counters बनती हैं, ताकि rate queries काम करें। वर्तमान कतार लंबाई एक gauge बनती है। printer की गणित स्थिति प्रति संभव स्थिति एक gauge बनती है, जो एक enum प्रस्तुत करने का पारंपरिक तरीक़ा है ताकि “dock 3 कितनी देर से अटका है” एक सरल query हो। ये निर्णय एडैप्टर का वास्तविक मूल्य हैं, और ये वह हैं जो एक सामान्य proxy आपके लिए नहीं कर सकता।

## कब उपयोग करें

- आप ऐसे applications संचालित करते हैं जिन्हें आप संशोधित नहीं कर सकते (विक्रेता उत्पाद, पुराने सिस्टम, open-source components) जो ग़ैर-मानक प्रारूपों में telemetry उजागर करते हैं।
- आपका प्लेटफ़ॉर्म metrics, logs, या स्वास्थ्य के लिए एक interface पर मानकीकृत है, और आप चाहते हैं कि हर कार्यभार उसे पूरा करे।
- एक ही प्रकार के application के कई instances को वही अनुवाद चाहिए, इसलिए एक एडैप्टर image उनमें फिर से उपयोग हो सकती है।
- अनुवाद को application के port, फ़ाइलों, या sockets तक स्थानीय पहुँच चाहिए।
- आप application-विशिष्ट parsing को साझा प्लेटफ़ॉर्म components से बाहर रखना चाहते हैं।

## कब उपयोग न करें

- आप application के मालिक हैं और मानक interface सीधे जोड़ सकते हैं, उदाहरण के लिए एक metrics library से। मूल instrumentation सस्ता और अधिक निष्ठावान है।
- प्लेटफ़ॉर्म पहले से application के मूल प्रारूप का अच्छी तरह समर्थन करता है (कई संग्राहक सामान्य प्रारूप सीधे पढ़ते हैं)।
- अनुवाद इतना हानिपूर्ण है कि परिणाम सूचित करने से अधिक भ्रमित करता है; इसके बजाय स्रोत ठीक करें।
- एक केंद्रीय अनुवादक स्थानीय पहुँच के बिना काम कर सकता है, और एक एडैप्टर का प्रति-pod बोझ उचित नहीं।
- अनुकूलित की जा रही चीज़ सर्विसों के बीच बहता बिज़नेस डेटा है। वह एक [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) या एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) का काम है, एक परिचालन एडैप्टर का नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विषम applications साझा tooling को एकसमान दिखते हैं | चलाने, सुरक्षित करने, और अपग्रेड करने को प्रति instance एक और container |
| application में कोई बदलाव नहीं, जो विक्रेता और पुराने कोड के अनुकूल है | अनुवाद विवरण खो सकता है या अर्थ ग़लत कर सकता है |
| अनुवाद लॉजिक अलग, परीक्षण योग्य, और फिर से उपयोग योग्य है | एडैप्टर को application के मूल प्रारूप में बदलाव ट्रैक करने होंगे |
| प्लेटफ़ॉर्म components प्रति-application विशेष मामलों से मुक्त रहते हैं | एक application देखने के लिए दो hops, विफल हो सकने वाली दो चीज़ें |
| अलग टीमें application और एडैप्टर की मालिक हो सकती हैं | मूल instrumentation, जब संभव हो, सरल और अधिक सटीक है |

केंद्रीय तनाव एकरूपता और निष्ठा के बीच है। एडैप्टर सब कुछ एक जैसा दिखाता है, जो एक dashboard, एक alerting नियम समूह, और एक on-call runbook को पूरे बेड़े को ढकने देता है। लेकिन यह केवल वही उजागर कर सकता है जो application प्रकट करता है, और हर mapping एक व्याख्या है। एडैप्टर को अपनी विफलताएँ स्पष्ट रूप से रिपोर्ट करवाकर (ऊपर का `label_service_up` gauge), पकड़े वास्तविक output के विरुद्ध mapping टेस्ट करके, और जब भी आप कोड के मालिक हों मूल instrumentation पसंद करके एडैप्टर को ईमानदार रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जहाँ संभव हो stateless रहें।** माँग पर अनुवाद बासी होने वाले caches से बचता है और एडैप्टर को आसानी से restart योग्य बनाता है।
- **एडैप्टर और application स्वास्थ्य अलग से रिपोर्ट करें।** application का एक विफल scrape एक “down” संकेत पैदा करना चाहिए, एक लापता endpoint नहीं जो ऐसा लगे मानो एडैप्टर स्वयं टूटा है।
- **मूल प्रारूप स्थिर करें।** application के output के वास्तविक नमूने test fixtures के रूप में पकड़ें, और उन्हें हर एडैप्टर बदलाव और हर application अपग्रेड पर चलाएँ।
- **cardinality का ध्यान रखें।** असीमित मानों (order IDs, user IDs) से लिए labels metric गिनती विस्फोटित करते हैं। केवल सीमित आयाम map करें।
- **पहले मौजूदा exporters उपयोग करें।** कई सिस्टमों के पास पहले से रखे गए एडैप्टर हैं; अपना केवल घरेलू या अस्पष्ट software के लिए लिखें।
- **log एडैप्टर वही आकार अपनाते हैं।** एक साझा volume को tail करें, बहु-पंक्ति records parse करें, मानक output पर संरचित JSON जारी करें, और node-स्तर संग्राहक को उसे उठाने दें।

## ज्ञात उपयोग

- प्रोमेथियस परियोजना और समुदाय कई exporters रखते हैं, जैसे MySQL के लिए mysqld_exporter, जो एक सिस्टम के बगल में या पास चलते हैं और उसके मूल आँकड़ों को Prometheus metrics में अनुवादित करते हैं।
- बर्न्स और Oppenheimer निगरानी interfaces के सामान्यीकरण को विहित उदाहरण के रूप में देते हैं, यह नोट करते हुए कि applications कई तंत्रों (JMX, statsd, और अन्य) के ज़रिए metrics export करते हैं।
- ओपनटेलीमेट्री Collector कई मूल प्रारूपों के लिए receivers के साथ एक साइडकार के रूप में चल सकता है, एक मानक protocol में telemetry export करते हुए।
- फ़्लुएंट Bit और Fluentd आमतौर पर application-विशिष्ट log प्रारूपों को संरचित records में parse करने के लिए उपयोग होते हैं।

## संबंधित पैटर्न

- [साइडकार](../साइडकार/): सामान्य पैटर्न; एक एडैप्टर कंटेनर एक साइडकार है जिसका उद्देश्य बाहरी दुनिया की ओर अनुवाद है।
- [एम्बेसडर](../एम्बेसडर/): दर्पण छवि, बाहरी दुनिया के लिए application को सरल बनाने के बजाय application के लिए बाहरी दुनिया को सरल बनाता है।
- [अडैप्टर](../अडैप्टर/): object-स्तर पैटर्न जो एक प्रक्रिया के भीतर एक interface को दूसरे में बदलता है।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): एक messaging सिस्टम में applications के बीच डेटा प्रारूप बदलता है।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): वह मानकीकृत telemetry जो एक metrics एडैप्टर पैदा करता है।
- [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/): वह केंद्रीय भंडार जिसे log एडैप्टर भरते हैं।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): एक एडैप्टर ऐसे application के लिए एक मानक health endpoint संश्लेषित कर सकता है जिसके पास कोई नहीं।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): परिचालन स्तर के बजाय domain-model स्तर पर अनुवाद।

## संदर्भ और आगे पढ़ने के लिए

- Brendan Burns और David Oppenheimer, “Design patterns for container-based distributed systems”, 8th USENIX Workshop on Hot Topics in Cloud Computing (HotCloud 16), 2016। <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns, *Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*, O'Reilly Media, 2018, अध्याय 4, “Adapters”।
- Brendan Burns, “The Distributed System ToolKit: Patterns for Composite Containers”, Kubernetes blog, 2015। <https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- Prometheus दस्तावेज़ीकरण, “Exporters and integrations”। <https://prometheus.io/docs/instrumenting/exporters/>
- Prometheus दस्तावेज़ीकरण, “Exposition formats”। <https://prometheus.io/docs/instrumenting/exposition_formats/>
- OpenTelemetry दस्तावेज़ीकरण, “Collector”। <https://opentelemetry.io/docs/collector/>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994, “Adapter”।
- Wikipedia, “Adapter pattern”। <https://en.wikipedia.org/wiki/Adapter_pattern>
