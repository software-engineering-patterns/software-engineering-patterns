---
title: सर्विस लेवल ऑब्जेक्टिव
slug: सर्विस-लेवल-ऑब्जेक्टिव
category: devops
kind: pattern
summary: उपयोगकर्ताओं के दृष्टिकोण से एक सर्विस को कितना विश्वसनीय होना चाहिए इसके लिए एक स्पष्ट, मापने योग्य लक्ष्य निर्धारित करें, और उस लक्ष्य का उपयोग यह तय करने के लिए करें कि विश्वसनीयता का काम कब पहले आता है।
aliases:
  - सर्विस लेवल ऑब्जेक्टिव
  - सेवा स्तर उद्देश्य
  - एसएलओ
  - Service Level Objective
  - SLO
tags:
  - site-reliability-engineering
  - observability
  - reliability
  - alerting
related:
  - एरर-बजट
  - गोल्डन-सिग्नल
  - सिंथेटिक-मॉनिटरिंग
  - एप्लिकेशन-मेट्रिक्स
  - रनबुक
  - दोषरहित-पोस्टमॉर्टम
  - इंसिडेंट-कमांड
  - कैनरी-रिलीज़
---
# सर्विस लेवल ऑब्जेक्टिव

## सारांश

एक service level objective (SLO) किसी सर्विस के व्यवहार के एक मापे गए पहलू के लिए एक लक्ष्य मान है जिसकी उपयोगकर्ता परवाह करते हैं, जैसे “एक चलती 28 दिन की अवधि में 99.9% checkout अनुरोध सफल होते हैं” या “99% खोज अनुरोध 300 milliseconds से कम में लौटते हैं”। माप service level indicator (SLI) है; उद्देश्य वह रेखा है जिसके ऊपर रहने का आप स्वयं से वादा करते हैं। SLOs “उच्च उपलब्धता” जैसे अस्पष्ट लक्ष्यों और हर alert पर बहसों को एक ऐसी संख्या से बदलते हैं जिस पर product और engineering पहले से सहमत हुए।

## अन्य नाम

एसएलओ (SLO)। निकट संबंधित शब्द हैं service level indicator (SLI), जो metric है, और [service-level agreement](https://en.wikipedia.org/wiki/Service-level_agreement) (SLA), जो एक अनुबंध है जिसके चूकने पर परिणाम होते हैं।

## उद्देश्य

विश्वसनीयता को उपयोगकर्ता अनुभव के संदर्भ में परिभाषित करें, इसे निरंतर मापें, और संगठन को “पर्याप्त विश्वसनीय” के लिए एक साझा, मात्रात्मक सीमा दें, ताकि alerting, release गति, और engineering प्राथमिकताओं के बारे में निर्णय राय के बजाय डेटा से निकलें।

## समस्या

एक भुगतान platform में दो सौ alerts हैं। कुछ 80% से ऊपर CPU पर चलते हैं, कुछ किसी भी `5xx` response पर, कुछ queue गहराई पर। on-call engineer को एक रात में कई बार page किया जाता है, ज़्यादातर उन चीज़ों के लिए जो अपने आप हल होती हैं। इस बीच, product टीम शिकायत करती है कि “API अस्थिर लगता है”, लेकिन कोई नहीं कह सकता कि यह बेहतर हो रहा है या बदतर। जब platform टीम विश्वसनीयता ऋण चुकाने के लिए एक तिमाही माँगती है, नेतृत्व पूछता है कि सर्विस अभी कितनी विश्वसनीय है और इसे कितना विश्वसनीय होना चाहिए। “इसे कभी नीचे नहीं जाना चाहिए” से आगे किसी के पास कोई उत्तर नहीं।

“कभी नीचे न जाना” एक लक्ष्य नहीं, एक इच्छा है। [availability](https://en.wikipedia.org/wiki/Availability) का हर अतिरिक्त नौ पिछले से कहीं अधिक खर्च करता है: अतिरिक्त क्षेत्र, धीमी और अधिक सावधान releases, अधिक on-call भार। किसी बिंदु के बाद, उपयोगकर्ता अंतर नहीं बता सकते, क्योंकि उनके अपने networks, devices, और अन्य निर्भरताएँ आपकी सर्विस से अधिक बार विफल होती हैं। एक स्पष्ट लक्ष्य के बिना, टीमें या तो ऐसी विश्वसनीयता पर अधिक खर्च करती हैं जिसे कोई नोटिस नहीं करता या तब तक कम खर्च करती हैं जब तक एक बड़ा outage मुद्दे को मजबूर न करे, और alerts उपयोगकर्ता पीड़ा के बजाय machine लक्षण मापते हैं।

## संदर्भ और प्रभावी कारक

- **उपयोगकर्ता सर्विस का मूल्यांकन करते हैं, इसके हिस्सों का नहीं।** एक उपयोगकर्ता को परवाह नहीं कि एक replica का CPU ऊँचा है; उन्हें परवाह है कि उनका भुगतान हुआ या नहीं, और कितनी तेज़ी से।
- **पूर्ण विश्वसनीयता ग़लत लक्ष्य है।** हर अतिरिक्त नौ अधिक खर्च करता है और सुविधा वितरण धीमा करता है। SRE पुस्तक का अध्याय “Embracing Risk” यह तर्क देता है कि 100% लगभग कभी सही विश्वसनीयता लक्ष्य नहीं है।
- **विश्वसनीयता और गति प्रतिस्पर्धा करती हैं।** हर बदलाव कुछ तोड़ने का जोखिम रखता है। एक टीम को यह तय करने का तरीका चाहिए कि अभी कितना जोखिम स्वीकार्य है।
- **metrics सस्ते हैं; सार्थक metrics नहीं।** हज़ारों time series इकट्ठा करना आसान है और उन कुछ को चुनना कठिन जो उपयोगकर्ता संतुष्टि दर्शाते हैं।
- **अलग उपयोगकर्ताओं को अलग चीज़ें चाहिए।** interactive checkout को कम latency चाहिए; रात्रिकालीन settlement batches को पूर्णता और ताज़गी चाहिए।
- **लक्ष्यों पर सहमति होनी चाहिए।** एक SLO जिस पर केवल engineers विश्वास करते हैं पहली बार एक launch तिथि से टकराने पर अनदेखा किया जाएगा।

## समाधान

हर सर्विस के लिए, कुछ SLIs चुनें जो ट्रैक करें कि उपयोगकर्ता क्या अनुभव करते हैं, एक समय अवधि में हर एक के लिए एक उद्देश्य निर्धारित करें, उन्हें निरंतर मापें, और परिणाम पर कार्य करें।

एक SLI का अनुशंसित रूप अच्छी घटनाओं का मान्य घटनाओं से अनुपात है, एक प्रतिशत के रूप में व्यक्त, जिसे *Site Reliability Workbook* हर जगह उपयोग करती है:

- **उपलब्धता**: सफल अनुरोध भाग मान्य अनुरोध।
- **Latency**: एक सीमा से तेज़ अनुरोध भाग मान्य अनुरोध। औसतों के बजाय [percentiles](https://en.wikipedia.org/wiki/Percentile) पर सीमाएँ उपयोग करें, क्योंकि औसत धीमी पूँछ छिपाते हैं।
- **ताज़गी**: पिछले N मिनटों में अद्यतन डेटा लौटाने वाले डेटा reads, भाग सभी reads।
- **शुद्धता** या **पूर्णता**: pipelines के लिए, सही ढंग से संसाधित records भाग संसाधित records।

प्रतिभागी हैं:

- **SLI विनिर्देश**: सादी भाषा में, एक अच्छी घटना और एक मान्य घटना के रूप में क्या गिना जाता है। उदाहरण के लिए, “एक checkout API अनुरोध अच्छा है अगर यह 500 ms से कम में एक non-`5xx` status लौटाता है; health checks और आंतरिक load tests से अनुरोध मान्य नहीं हैं।”
- **SLI कार्यान्वयन**: यह कहाँ मापा जाता है: load balancer logs, application metrics, client-पक्ष telemetry, या [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/) probes। उपयोगकर्ता के निकट मापना अधिक सटीक और आमतौर पर कठिन है।
- **उद्देश्य और अवधि**: लक्ष्य (99.9%) और वह अवधि जिस पर यह लागू होता है, आमतौर पर एक चलती 28 या 30 दिन।
- **हितधारक और नीति**: product स्वामी, सर्विस टीम, और अक्सर on-call टीम लक्ष्य पर और इसके चूकने पर क्या होता है इस पर सहमत होते हैं। वह सहमति [एरर बजट](../एरर-बजट/) नीति है।
- **Reporting और alerting**: dashboards अवधि में प्राप्ति दिखाते हैं; alerts तब चलते हैं जब सर्विस अपनी अनुमत अविश्वसनीयता बहुत जल्दी खा रही है।

एक SLO SLI और किसी भी SLA के बीच बैठता है। SLA refunds या दंडों के साथ एक बाहरी अनुबंध है, और इसे आंतरिक SLO से ढीला होना चाहिए, ताकि ग्राहकों को पैसा देने से पहले आप नोटिस करें और प्रतिक्रिया दें।

## संरचना

```mermaid
flowchart LR
    Users[User requests] --> LB[Load balancer and services]
    LB --> Events[(Request events: status, latency)]
    Events --> SLI["SLI: good events / valid events"]
    SLO["SLO: 99.9% over 28 days"] --> Eval{Attainment vs objective}
    SLI --> Eval
    Eval --> Dash[Dashboards and reports]
    Eval --> Alerts[Burn-rate alerts]
    Eval --> Policy[Error budget policy]
    Policy --> Decisions[Release pace and priorities]
```

अनुरोध घटनाएँ serving पथ से एक metrics सिस्टम में बहती हैं। SLI अवधि पर एक अनुपात के रूप में गणना किया जाता है और उद्देश्य से तुलना किया जाता है। तुलना तीन उपभोक्ताओं को खिलाती है: मनुष्यों के लिए dashboards और reports, on-call के लिए alerts, और error budget नीति, जो संख्या को releases और प्राथमिकताओं के बारे में निर्णयों में बदलती है।

## उदाहरण

SLOs को कोड के रूप में परिभाषित करना उन्हें समीक्षा योग्य, versioned, और dashboards और alerts के बीच सुसंगत रखता है। नीचे का TypeScript एक भुगतान API के लिए SLOs घोषित करता है, प्रति-मिनट counters से SLIs गणना करता है, और प्राप्ति और शेष budget रिपोर्ट करता है। production में, counters आपके metrics backend से आएँगे; यहाँ तर्क को दृश्य रखने के लिए वे एक in-memory array हैं।

```typescript
type SliKind = "availability" | "latency";

interface SloDefinition {
  id: string;
  service: string;
  description: string;
  kind: SliKind;
  objective: number;        // for example 0.999
  windowDays: number;       // rolling window
  latencyThresholdMs?: number;
}

// One row per minute, as exported by the metrics pipeline.
interface MinuteCounters {
  minute: Date;
  validRequests: number;    // excludes health checks and synthetic load tests
  serverErrors: number;     // 5xx responses and timeouts
  fasterThan: Record<number, number>; // threshold in ms -> requests under it
}

interface SloReport {
  sloId: string;
  sli: number;
  objective: number;
  met: boolean;
  goodEvents: number;
  validEvents: number;
  budgetRemaining: number;  // fraction of allowed bad events still unused, may go negative
}

const paymentSlos: readonly SloDefinition[] = [
  {
    id: "payments-create-availability",
    service: "payments-api",
    description: "POST /payments returns a non-5xx response",
    kind: "availability",
    objective: 0.999,
    windowDays: 28,
  },
  {
    id: "payments-create-latency",
    service: "payments-api",
    description: "POST /payments completes within 500 ms",
    kind: "latency",
    objective: 0.99,
    windowDays: 28,
    latencyThresholdMs: 500,
  },
];

function goodEvents(slo: SloDefinition, row: MinuteCounters): number {
  if (slo.kind === "availability") return row.validRequests - row.serverErrors;
  const threshold = slo.latencyThresholdMs;
  if (threshold === undefined) throw new Error(`${slo.id}: latency SLO needs a threshold`);
  return row.fasterThan[threshold] ?? 0;
}

export function evaluate(slo: SloDefinition, rows: readonly MinuteCounters[], now: Date): SloReport {
  const windowStart = now.getTime() - slo.windowDays * 24 * 60 * 60 * 1000;
  let good = 0;
  let valid = 0;
  for (const row of rows) {
    if (row.minute.getTime() < windowStart || row.minute > now) continue;
    good += goodEvents(slo, row);
    valid += row.validRequests;
  }
  // No traffic means no evidence of unreliability.
  const sli = valid === 0 ? 1 : good / valid;
  const allowedBad = (1 - slo.objective) * valid;
  const actualBad = valid - good;
  return {
    sloId: slo.id,
    sli,
    objective: slo.objective,
    met: sli >= slo.objective,
    goodEvents: good,
    validEvents: valid,
    budgetRemaining: allowedBad === 0 ? 1 : 1 - actualBad / allowedBad,
  };
}
```

एक साप्ताहिक job हर SLO का मूल्यांकन करता है और टीम channel पर एक छोटी report post करता है। वही परिभाषाएँ alert नियम चलाती हैं, ताकि report और pager कभी इस पर असहमत न हों कि “विश्वसनीय” का क्या मतलब है।

```typescript
declare function loadMinuteCounters(service: string, days: number): Promise<MinuteCounters[]>;
declare function postToChannel(channel: string, text: string): Promise<void>;

const pct = (x: number, digits = 3) => `${(x * 100).toFixed(digits)}%`;

async function weeklySloReport(): Promise<void> {
  const now = new Date();
  const rows = await loadMinuteCounters("payments-api", 28);
  const lines = paymentSlos.map((slo) => {
    const r = evaluate(slo, rows, now);
    const status = r.met ? "OK" : "MISSED";
    return `${status} ${slo.description}: ${pct(r.sli)} vs ${pct(r.objective, 1)}, budget left ${pct(r.budgetRemaining, 0)}`;
  });
  await postToChannel("#payments-reliability", ["Payments SLOs, last 28 days", ...lines].join("\n"));
}

await weeklySloReport();
// OK POST /payments returns a non-5xx response: 99.962% vs 99.9%, budget left 62%
// MISSED POST /payments completes within 500 ms: 98.870% vs 99.0%, budget left -13%
```

output एक स्पष्ट कहानी बताता है: सर्विस पर्याप्त उपलब्ध है, लेकिन बहुत धीमी, और latency budget समाप्त है। टीम की error budget नीति के तहत, अगले sprint की सर्वोच्च प्राथमिकता latency काम है, और इस पर किसी के जानने से पहले सहमति हुई थी कि कौन सा SLO चूकेगा।

## कब उपयोग करें

- एक सर्विस के उपयोगकर्ता (लोग या अन्य सर्विसें) हैं जिनके अनुभव को आप परिभाषित और माप सकते हैं।
- टीमें बहस करती हैं कि विश्वसनीयता का काम या सुविधा का काम पहले आना चाहिए, और तय करने का एक सहमत तरीका चाहिए।
- on-call कारणों (CPU, memory, queue गहराई) पर alerts से अतिभारित है और आप इसके बजाय उपयोगकर्ता-दृश्य लक्षणों पर alert करना चाहते हैं।
- आप एक SLA प्रदान करते हैं या उस पर निर्भर हैं और एक आंतरिक पूर्व-चेतावनी लक्ष्य चाहिए जो अनुबंध से सख़्त हो।
- आप progressive delivery अपना रहे हैं और एक release gate चाहिए जैसे “अगर यह SLI को नुकसान पहुँचाता है तो एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) जारी न रखें”।

## कब उपयोग न करें

- एक prototype या आंतरिक उपकरण के लिए जिसके मुट्ठी भर उपयोगकर्ता हैं और अभी कोई विश्वसनीयता अपेक्षाएँ नहीं। इसे अनौपचारिक रूप से देखें और जब यह मायने रखे तब SLOs परिभाषित करें।
- जब कोई परिणाम पर कार्य नहीं करेगा। एक नीति और इसका सम्मान करने वाली एक टीम के बिना एक SLO एक dashboard है, एक उद्देश्य नहीं।
- जब आप अभी उपयोगकर्ता अनुभव के निकट कुछ भी नहीं माप सकते। पहले instrumentation ठीक करें, [गोल्डन सिग्नल](../गोल्डन-सिग्नल/) से शुरू करके; CPU उपयोग पर एक SLO एक नए नाम के साथ एक कारण-आधारित alert है।
- ग्राहकों के साथ एक अनुबंध के रूप में। वह कानूनी और वित्तीय शर्तों के साथ एक SLA है; SLO को आंतरिक, सख़्त लक्ष्य के रूप में रखें।
- आपके हर metric के लिए। प्रति उपयोगकर्ता यात्रा कुछ से अधिक SLOs ध्यान को पतला करते हैं और नीति को लागू करना असंभव बनाते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| product और engineering को “पर्याप्त विश्वसनीय” की एक साझा परिभाषा देता है | अच्छे SLIs और लक्ष्य चुनने में वास्तविक प्रयास और पुनरावृत्ति लगती है |
| alerting को उपयोगकर्ता-दृश्य लक्षणों पर केंद्रित करता है, शोर घटाते हुए | एक ख़राब चुना SLI हरा हो सकता है जबकि उपयोगकर्ता पीड़ित हैं |
| विश्वसनीयता प्रवृत्तियों को समय के साथ दृश्य और तुलनीय बनाता है | उपयोगकर्ता के निकट भरोसेमंद माप चाहिए |
| डेटा के साथ विश्वसनीयता निवेश को उचित ठहराता है | लक्ष्य राजनीतिक बन सकते हैं, उपयोगकर्ताओं को दर्शाने के बजाय अच्छे दिखने के लिए निर्धारित |
| सर्विस स्वस्थ होने पर टीमों को तेज़ी से चलने देता है | चलती अवधियाँ धीरे प्रतिक्रिया करती हैं; एक बड़ा outage हफ़्तों तक संख्या को प्रभावित करता है |

केंद्रीय तनाव सटीकता और अर्थ के बीच है। मापने में सबसे आसान SLIs, जैसे server-पक्ष सफलता दरें, उपयोगकर्ता से सबसे दूर हैं, और सबसे सार्थक, जैसे client-पक्ष यात्रा सफलता, विश्वसनीय रूप से मापने में सबसे कठिन हैं। लक्ष्य में स्वयं वही तनाव है: इसे बहुत ऊँचा रखें और आप बिना उपयोगकर्ता लाभ के development को जमा देते हैं; इसे बहुत नीचा रखें और संख्या लाल होने से पहले उपयोगकर्ता चले जाते हैं। एक SLI से शुरू करें जिसे आप आज माप सकते हैं और वर्तमान प्रदर्शन के निकट एक लक्ष्य से, फिर जैसे-जैसे आप सीखते हैं कि उपयोगकर्ता वास्तव में क्या नोटिस करते हैं दोनों को कसें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **वर्तमान प्रदर्शन से शुरू करें।** कुछ हफ़्ते मापें, फिर उद्देश्य को जो आप प्राप्त करते हैं उससे थोड़ा नीचे रखें, जब तक उपयोगकर्ता अभी स्पष्ट रूप से नाख़ुश न हों। *Site Reliability Workbook* पहली संख्या पर व्यथित होने के बजाय पुनरावृत्ति की अनुशंसा करती है।
- **पहले सादी भाषा में विनिर्देश लिखें।** “एक अच्छी घटना है...” उन बहसों को सुलझाता है जिन्हें dashboards नहीं सुलझा सकते।
- **संचालन के लिए चलती अवधियाँ, reporting के लिए calendar अवधियाँ पसंद करें।** एक चलती 28-दिन अवधि में हमेशा हर सप्ताह-दिन के चार होते हैं, जो साप्ताहिक मौसमी विकृतियों से बचाता है।
- **जो उपयोगकर्ता traffic नहीं है उसे बाहर करें।** health checks, load tests, और कृत्रिम जाँचें अनुपात को विकृत करते हैं। स्पष्ट रूप से तय करें कि client त्रुटियाँ (`4xx`) बाहर हैं या अच्छी गिनी जाती हैं।
- **कम traffic का ध्यान रखें।** दिन में सौ अनुरोधों के साथ, एक अकेली विफलता 1% गिरावट है। लंबी अवधियाँ उपयोग करें, संबंधित सर्विसों को एकत्रित करें, या कृत्रिम traffic जोड़ें।
- **SLI के गिरने पर नहीं, burn rate पर alert करें।** page तब करें जब budget इतनी तेज़ी से खाया जा रहा हो कि जल्द समाप्त हो। [एरर बजट](../एरर-बजट/) पृष्ठ अंकगणित को कवर करता है।
- **SLOs की नियमित समीक्षा करें।** लक्ष्यों पर तिमाही में और बड़े incidents के बाद फिर से विचार करें। एक चूका SLO एक [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/) के लिए एक स्वाभाविक इनपुट है।
- **उन्हें कोड के रूप में रखें।** कई उपकरण आपको YAML या कोड में SLOs घोषित करने और उसी स्रोत से recording rules, dashboards, और alerts उत्पन्न करने देते हैं।

## ज्ञात उपयोग

- गूगल का SRE संगठन launches और विश्वसनीयता के बीच संतुलन नियंत्रित करने के लिए SLOs और error budgets उपयोग करता है, जैसा SRE पुस्तकों में वर्णित है।
- गूगल क्लाउड मॉनिटरिंग, डेटाडॉग, डायनाट्रेस, न्यू रेलिक, और ग्राफ़ाना product सुविधाओं के रूप में SLO परिभाषाएँ और burn-rate alerting प्रदान करते हैं।
- माइक्रोसॉफ़्ट का एज़्योर वेल-आर्किटेक्टेड फ़्रेमवर्क उपयोगकर्ता प्रवाहों के आसपास विश्वसनीयता लक्ष्य और स्वास्थ्य मॉडल परिभाषित करने की अनुशंसा करता है।
- स्लॉथ और पिरा जैसे open-source projects SLO विनिर्देशों से प्रोमेथियस recording और alerting नियम उत्पन्न करते हैं, और ओपनएसएलओ project एक vendor-तटस्थ SLO विनिर्देश प्रारूप परिभाषित करता है।

## संबंधित पैटर्न

- [एरर बजट](../एरर-बजट/): वह अनुमत अविश्वसनीयता जो एक SLO निहित करता है, साथ ही इसे खर्च करने की नीति; SLO और budget एक सहमति के दो पक्ष हैं।
- [गोल्डन सिग्नल](../गोल्डन-सिग्नल/): SLIs के लिए अच्छे प्रारंभिक बिंदु, विशेष रूप से त्रुटियाँ और latency।
- [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/): कम-traffic सर्विसों और बाहरी पथों के लिए SLI डेटा का एक स्रोत।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): वह instrumentation जिससे SLIs गणना किए जाते हैं।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): आगे बढ़ना है या नहीं यह तय करने के लिए canary के SLI की आधार रेखा से तुलना करें।
- [रनबुक](../रनबुक/): हर SLO-आधारित alert को एक से link होना चाहिए जो प्रतिक्रिया देना समझाए।
- [इंसिडेंट कमांड](../इंसिडेंट-कमांड/): एक तेज़ी से जलता SLO अक्सर एक incident घोषित करने का ट्रिगर है।
- [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/): एक महत्वपूर्ण SLO चूक एक सामान्य postmortem ट्रिगर है।

## संदर्भ और आगे पढ़ने के लिए

- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly, 2016, अध्याय 4, “Service Level Objectives”। <https://sre.google/sre-book/service-level-objectives/>
- वही पुस्तक, अध्याय 3, “Embracing Risk”। <https://sre.google/sre-book/embracing-risk/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, और Stephen Thorne (संपादक), *The Site Reliability Workbook: Practical Ways to Implement SRE*, O'Reilly, 2018, अध्याय 2, “Implementing SLOs”। <https://sre.google/workbook/implementing-slos/>
- वही workbook, अध्याय 5, “Alerting on SLOs”। <https://sre.google/workbook/alerting-on-slos/>
- Alex Hidalgo, *Implementing Service Level Objectives: A Practical Guide to SLIs, SLOs, and Error Budgets*, O'Reilly, 2020।
- Google Cloud blog, “SRE fundamentals: SLAs vs SLOs vs SLIs”। <https://cloud.google.com/blog/products/devops-sre/sre-fundamentals-slis-slas-and-slos>
- Microsoft, “Architecture strategies for defining reliability targets”, Azure Well-Architected Framework। <https://learn.microsoft.com/en-us/azure/well-architected/reliability/metrics>
- Wikipedia, “Service-level objective”। <https://en.wikipedia.org/wiki/Service-level_objective>
