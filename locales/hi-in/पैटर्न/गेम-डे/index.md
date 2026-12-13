---
title: गेम डे
slug: गेम-डे
category: devops
kind: pattern
summary: एक पूर्वाभ्यास किया अभ्यास निर्धारित करें जिसमें एक टीम जानबूझकर एक विफलता कारित या अनुकरण करती है, फिर देखती है कि सिस्टम और लोग कैसे प्रतिक्रिया देते हैं, ताकि एक वास्तविक incident से पहले कमज़ोरियाँ मिलें।
aliases:
  - गेम डे
  - अभ्यास दिवस
  - आपदा पुनर्प्राप्ति परीक्षण
  - विफलता अभ्यास
  - Game Day
  - Disaster Recovery Testing
  - DiRT
  - Failure Drill
tags:
  - resilience
  - incident-management
  - site-reliability-engineering
  - testing
related:
  - केऑस-इंजीनियरिंग
  - इंसिडेंट-कमांड
  - दोषरहित-पोस्टमॉर्टम
  - रनबुक
  - फ़ेलओवर
  - सर्विस-लेवल-ऑब्जेक्टिव
  - सिंथेटिक-मॉनिटरिंग
  - सर्किट-ब्रेकर
---
# गेम डे

## सारांश

एक game day एक नियोजित, समय-सीमित अभ्यास है जहाँ एक टीम एक सिस्टम में एक यथार्थवादी विफलता डालती है (या काग़ज़ पर एक से गुज़रती है) और इसका पता लगाने, प्रतिक्रिया देने, और इससे उबरने का अभ्यास करती है। यह एक साथ technology, निगरानी, runbooks, और लोगों का परीक्षण करता है। एक [fire drill](https://en.wikipedia.org/wiki/Fire_drill) की तरह, इसका मूल्य नियंत्रित परिस्थितियों में उसका पूर्वाभ्यास करने से आता है जो अन्यथा एक वास्तविक आपातकाल के दौरान सीखा जाता।

## अन्य नाम

आपदा पुनर्प्राप्ति परीक्षण (Disaster Recovery Testing, DiRT, गूगल के कंपनी-व्यापी कार्यक्रम का नाम), विफलता अभ्यास (failure drill), लचीलापन अभ्यास। केवल-काग़ज़ संस्करण को आमतौर पर एक tabletop अभ्यास कहा जाता है।

## उद्देश्य

यह उचित आत्मविश्वास बनाएँ कि एक सिस्टम और इसकी टीम विशिष्ट विफलताओं को संभाल सकती है, उन विफलताओं को आपके चुने समय पर जानबूझकर उकसाकर, अवलोकन, हस्तक्षेप, और सीखने के लिए तैयार लोगों के साथ।

## समस्या

आपकी inventory सर्विस अपने database के लिए स्वचालित [फ़ेलओवर](../फ़ेलओवर/) के साथ दो availability zones में चलती है। architecture आरेख ऐसा कहता है, design review ने इसे अनुमोदित किया, और failover production में वास्तव में कभी नहीं हुआ। एक रात एक zone की बिजली जाती है। replica पदोन्नत होता है, लेकिन application का connection pool एक cached DNS प्रविष्टि के कारण बीस मिनट तक पुराने primary का पता आज़माता रहता है। जो alert चलना चाहिए था वह एक ऐसी टीम को भेजा गया जिसका नाम पिछली तिमाही बदल दिया गया। on-call engineer failover runbook पाते हैं, जो एक ऐसे dashboard का उल्लेख करती है जो अब मौजूद नहीं।

उनमें से हर कमज़ोरी खोजी जा सकती थी। उनमें से कोई unit tests, integration tests, या design reviews में नहीं दिखती, क्योंकि वे घटकों, configuration, और लोगों के बीच की सिलाइयों में रहती हैं। यह जानने का एकमात्र विश्वसनीय तरीका कि पुनर्प्राप्ति काम करती है इसे होने देना है। प्रश्न यह है कि आप इसे बुधवार दोपहर 2 बजे पूरी टीम के देखते हुए होने देते हैं, या एक छुट्टी पर रात 2 बजे इसके होने की प्रतीक्षा करते हैं।

## संदर्भ और प्रभावी कारक

- **पुनर्प्राप्ति पथ सड़ते हैं।** कोड और configuration जो केवल विफलताओं के दौरान चलते हैं उनका सबसे कम अभ्यास होता है और वे सबसे तेज़ी से भटकते हैं।
- **लोगों को अभ्यास चाहिए।** जिन responders ने कभी failover नहीं देखा वे एक वास्तविक के दौरान धीमे और चिंतित होंगे।
- **निगरानी चलने तक अप्रमाणित है।** एक alert जो कभी ट्रिगर नहीं हुआ ग़लत विन्यस्त, ग़लत भेजा, या मौन हो सकता है।
- **विफलता डालना जोखिम भरा है।** एक game day वही outage कारित कर सकता है जिसे रोकने के लिए यह है, इसलिए इसे सुरक्षा उपाय और रोकने का एक तरीका चाहिए।
- **समय और ध्यान दुर्लभ हैं।** अभ्यास चलाने में engineering घंटे लगते हैं जो सुविधाओं पर जा सकते थे।
- **production staging से भिन्न है।** सबसे मूल्यवान निष्कर्ष वास्तविक वातावरणों से आते हैं, जो दाँव बढ़ाते हैं।

## समाधान

विफलता को पूर्वाभ्यास करने की चीज़ मानें। एक टीम एक परिदृश्य चुनती है, लिखती है कि इसे क्या होने की उम्मीद है, नियंत्रित तरीके से विफलता डालती है, देखती है कि वास्तव में क्या होता है, और अंतरों को लिखती है। Jesse Robbins, जिन्होंने Amazon में “Master of Disaster” उपाधि के साथ ऐसे अभ्यास चलाए, अपनी अग्निशमन पृष्ठभूमि से “game day” शब्द लाए; गूगल के DiRT कार्यक्रम ने विचार को पूरी कंपनी तक बढ़ाया।

एक game day के ये प्रतिभागी हैं:

- **Game master (या सुविधाकर्ता)**: परिदृश्य डिज़ाइन करता है, डालने को नियंत्रित करता है, और अभ्यास रद्द कर सकता है। वे जानते हैं कि क्या तोड़ा जा रहा है; responders शायद न जानें।
- **Responders**: on-call engineers और सर्विस स्वामी जो विफलता का पता लगाते और संभालते हैं जैसे वे वास्तव में करते, अगर परिदृश्य माँगे तो [इंसिडेंट कमांड](../इंसिडेंट-कमांड/) भूमिकाओं का उपयोग करते हुए।
- **पर्यवेक्षक**: नोट करते हैं कि क्या होता है, लोग कहाँ हिचकिचाते हैं, वे कौन से dashboards खोलते हैं, और कौन सा दस्तावेज़ीकरण उन्हें विफल करता है।
- **हितधारक**: सहायता, ग्राहक-सामने टीमें, और निर्भर टीमें जिन्हें पहले से बताया जाता है, ताकि वे एक अभ्यास को एक वास्तविक outage से अलग बता सकें।

और ये चरण:

1. **एक परिदृश्य चुनें** जो वास्तविक जोखिम पर आधारित हो: एक zone खोना, एक निर्भरता का timeout, एक certificate की समाप्ति, एक प्रमुख engineer का अनुपलब्ध होना, एक database restore।
2. **एक परिकल्पना बताएँ** उपयोगकर्ता-दृश्य व्यवहार के संदर्भ में: “अगर एक zone विफल होता है, तो checkout सफलता दर 99% से ऊपर रहती है और database 60 सेकंड में failover करता है।”
3. **blast radius और रद्द करने की शर्तें परिभाषित करें।** दायरा सीमित करें (एक क्षेत्र, traffic का एक प्रतिशत, एक ग़ैर-महत्वपूर्ण tenant) और कठोर सीमाओं पर सहमत हों जो अभ्यास को तुरंत रोकती हैं।
4. **इसकी घोषणा करें** और सुनिश्चित करें कि एक rollback तैयार है।
5. **डालें और देखें।** परिकल्पना के विरुद्ध पता लगाने का समय, प्रतिक्रिया, पुनर्प्राप्ति, और उपयोगकर्ता प्रभाव देखें।
6. **बहाल करें और debrief करें।** सिस्टम को सामान्य पर लौटाएँ, फिर आपको जिसने आश्चर्यचकित किया उसकी एक [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/) शैली की समीक्षा चलाएँ, और कार्रवाइयाँ दर्ज करें।

## संरचना

```mermaid
sequenceDiagram
    participant GM as Game master
    participant Sys as Production system
    participant Mon as Monitoring
    participant R as Responders
    GM->>Mon: Confirm steady state
    GM->>Sys: Inject failure (limited blast radius)
    Sys-->>Mon: Metrics change
    Mon-->>R: Alert fires (or not)
    R->>Sys: Diagnose and mitigate using runbooks
    GM->>Mon: Check abort conditions continuously
    alt Abort condition hit
        GM->>Sys: Roll back injection immediately
    end
    GM->>Sys: End injection
    GM->>R: Debrief and record findings
```

game master प्रयोग और सुरक्षा जाल का स्वामी है; responders प्रतिक्रिया के स्वामी हैं। निगरानी उनके बीच परीक्षण के तहत चीज़ के रूप में उतनी ही बैठती है जितना सिस्टम। पूरे समय, game master रद्द करने की शर्तें देखता है और किसी भी क्षण अभ्यास समाप्त कर सकता है। debrief loop बंद करता है: परिकल्पना और वास्तविकता के बीच हर अंतर एक कार्रवाई मद बनता है।

## उदाहरण

एक game day ज़्यादातर एक मानवीय घटना है, लेकिन डालना और रेलिंग कोड में होने चाहिए, ताकि वे दोहराने योग्य और सुरक्षित हों। यह TypeScript runner एक परिकल्पना, रद्द करने की शर्तों, और एक मेल खाते rollback के साथ एक डालने वाले परिदृश्य को लेता है, फिर debrief के लिए जो कुछ होता है वह सब दर्ज करता है।

```typescript
interface MetricsClient {
  value(query: string): Promise<number>;
}

interface Injection {
  description: string;
  start(): Promise<void>;
  rollback(): Promise<void>;
}

interface Expectation {
  name: string;
  query: string;
  holds: (value: number) => boolean;
}

interface GameDayScenario {
  name: string;
  hypothesis: string;
  steadyState: Expectation[];
  abortIf: Expectation[];
  injection: Injection;
  durationMs: number;
  sampleEveryMs: number;
}

interface Observation {
  at: Date;
  name: string;
  value: number;
  ok: boolean;
}

export interface GameDayReport {
  scenario: string;
  hypothesis: string;
  outcome: "hypothesis-held" | "hypothesis-failed" | "aborted" | "not-started";
  observations: Observation[];
  notes: string[];
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function runGameDay(s: GameDayScenario, metrics: MetricsClient): Promise<GameDayReport> {
  const report: GameDayReport = {
    scenario: s.name,
    hypothesis: s.hypothesis,
    outcome: "not-started",
    observations: [],
    notes: [],
  };

  const sample = async (checks: Expectation[]): Promise<Observation[]> =>
    Promise.all(
      checks.map(async (c) => {
        const value = await metrics.value(c.query);
        return { at: new Date(), name: c.name, value, ok: c.holds(value) };
      }),
    );

  const baseline = await sample(s.steadyState);
  report.observations.push(...baseline);
  if (baseline.some((o) => !o.ok)) {
    report.notes.push("System was not in steady state; exercise not started.");
    return report;
  }

  report.notes.push(`Injecting: ${s.injection.description}`);
  await s.injection.start();
  let hypothesisHeld = true;

  try {
    const deadline = Date.now() + s.durationMs;
    while (Date.now() < deadline) {
      await sleep(s.sampleEveryMs);
      const guards = await sample(s.abortIf);
      const steady = await sample(s.steadyState);
      report.observations.push(...guards, ...steady);

      const tripped = guards.find((o) => !o.ok);
      if (tripped) {
        report.outcome = "aborted";
        report.notes.push(`Abort condition "${tripped.name}" hit with value ${tripped.value}.`);
        return report;
      }
      if (steady.some((o) => !o.ok)) hypothesisHeld = false;
    }
    report.outcome = hypothesisHeld ? "hypothesis-held" : "hypothesis-failed";
    return report;
  } finally {
    await s.injection.rollback();
    report.notes.push("Injection rolled back.");
  }
}

// Usage: block the primary database in one zone for checkout's canary tenant
declare const metrics: MetricsClient;
declare const networkPolicy: {
  denyEgress(service: string, target: string, zone: string): Promise<void>;
  restoreEgress(service: string, target: string, zone: string): Promise<void>;
};

const zoneDbOutage: GameDayScenario = {
  name: "Orders database primary unreachable from zone us-east-1a",
  hypothesis: "Checkout success stays above 99% and p99 latency below 800 ms while the database fails over.",
  steadyState: [
    { name: "checkout success rate", query: "checkout_success_ratio{tenant='canary'}[1m]", holds: (v) => v >= 0.99 },
    { name: "checkout p99 ms", query: "checkout_latency_p99_ms{tenant='canary'}[1m]", holds: (v) => v < 800 },
  ],
  abortIf: [
    { name: "global checkout success", query: "checkout_success_ratio[1m]", holds: (v) => v >= 0.97 },
    { name: "payment errors per minute", query: "payment_errors_total[1m]", holds: (v) => v < 50 },
  ],
  injection: {
    description: "Deny egress from checkout pods in us-east-1a to orders-db primary.",
    start: () => networkPolicy.denyEgress("checkout", "orders-db-primary", "us-east-1a"),
    rollback: () => networkPolicy.restoreEgress("checkout", "orders-db-primary", "us-east-1a"),
  },
  durationMs: 10 * 60_000,
  sampleEveryMs: 15_000,
};

const report = await runGameDay(zoneDbOutage, metrics);
console.log(report.outcome, report.notes);
```

runner शुरू करने से इनकार करता है अगर सिस्टम पहले से अस्वस्थ है, हर नमूने पर रद्द करने की शर्तें जाँचता है, और हमेशा एक `finally` block में roll back करता है, भले ही sampling throw करे। स्थिर-अवस्था जाँचें परिकल्पना encode करती हैं; रद्द जाँचें सुरक्षा सीमाएँ encode करती हैं, और वे जानबूझकर परिकल्पना से ढीली और व्यापक हैं। जो कोड नहीं पकड़ सकता वह debrief में जाता है: क्या alert सही व्यक्ति तक पहुँचा, उन्हें इसे समझने में कितना समय लगा, और क्या [रनबुक](../रनबुक/) सही थी।

## कब उपयोग करें

- एक ऐसे पुनर्प्राप्ति तंत्र पर भरोसा करने से पहले जिसका आपने कभी अभ्यास नहीं किया, जैसे zone failover, backup restore, या क्षेत्रीय निकासी।
- बड़े architectural बदलावों, migrations, या नई निर्भरताओं के बाद।
- नए on-call engineers और incident commanders को एक कम-दाँव परिवेश में प्रशिक्षित करने के लिए।
- यह सत्यापित करने के लिए कि alerts, dashboards, और [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/) उन विफलताओं को पकड़ते हैं जिनकी आप परवाह करते हैं।
- महत्वपूर्ण पथों के लिए समय-समय पर, ताकि पुनर्प्राप्ति पथ चुपचाप न सड़ें।
- जब आप लचीलापन परीक्षण शुरू कर रहे हैं और निरंतर स्वचालित प्रयोगों के लिए तैयार नहीं।

## कब उपयोग न करें

- जब सिस्टम में उस क्षेत्र में ज्ञात, अनसुधारी कमज़ोरियाँ हों जिसका आप परीक्षण करेंगे। पहले उन्हें ठीक करें; एक game day को आपके विश्वासों का परीक्षण करना चाहिए, आपके ग्राहकों की क़ीमत पर एक ज्ञात कमी की पुष्टि नहीं।
- जब आपके पास डालने को रोकने या roll back करने का कोई विश्वसनीय तरीका न हो।
- जब निगरानी यह बताने के लिए बहुत कमज़ोर हो कि उपयोगकर्ता प्रभावित हैं या नहीं; आप अंधेरे में चीज़ें तोड़ रहे होंगे।
- चरम व्यावसायिक अवधियों, freezes, या एक वास्तविक incident के चलते समय।
- परिपक्व सिस्टमों पर निरंतर [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/) के विकल्प के रूप में जहाँ स्वचालित प्रयोग व्यापक, अधिक बार कवरेज देते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| ग्राहकों से पहले पुनर्प्राप्ति पथों, निगरानी, और दस्तावेज़ीकरण में कमज़ोरियाँ खोजता है। | सुरक्षा उपाय विफल होने पर वास्तविक ग्राहक प्रभाव कारित कर सकता है। |
| यथार्थवादी लेकिन नियंत्रित तनाव में केवल सिस्टमों को नहीं, लोगों को प्रशिक्षित करता है। | कई engineers से केंद्रित समय का एक खंड खर्च करता है। |
| failover और आपदा पुनर्प्राप्ति दावों में उचित आत्मविश्वास बनाता है। | केवल उन परिदृश्यों को कवर करता है जिन्हें किसी ने डिज़ाइन करने का सोचा। |
| ग़लत भेजे alerts या अस्पष्ट स्वामित्व जैसे संगठनात्मक मुद्दों को सामने लाता है। | घोषित अभ्यास कम यथार्थवादी हो सकते हैं क्योंकि हर कोई सतर्क और तैयार है। |
| परिणाम ठोस और प्राथमिकता देने में आसान हैं। | अगर कार्रवाइयाँ postmortem कार्रवाइयों की तरह ट्रैक न हों तो निष्कर्ष व्यर्थ हैं। |

केंद्रीय तनाव यथार्थवाद बनाम सुरक्षा है। अभ्यास एक वास्तविक विफलता (production, अघोषित, व्यापक दायरा) के जितना निकट है, उतना ही अधिक यह सिखाता है और उतना ही अधिक जोखिम उठाता है। अधिकांश टीमों को एक pre-production वातावरण में या एक tabletop walkthrough से शुरू करना चाहिए, एक छोटे blast radius और सख़्त रद्द शर्तों के साथ production में जाना चाहिए, और आत्मविश्वास बढ़ने पर दायरा चौड़ा करना चाहिए। एक game day जो कभी कुछ जोखिम नहीं उठाता आमतौर पर कुछ नहीं सिखाता; जो बहुत अधिक जोखिम उठाता है वह incident बन जाता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Game day बनाम Chaos Engineering।** [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/) इसके व्यवहार में आत्मविश्वास बनाने के लिए एक सिस्टम पर प्रयोग करने का व्यापक अनुशासन है, अक्सर निरंतर, स्वचालित प्रयोगों के साथ। एक game day एक निर्धारित, मानव-केंद्रित घटना है जो वही उपकरण उपयोग कर सकती है लेकिन सिस्टम का परीक्षण करने के साथ-साथ प्रतिक्रिया का पूर्वाभ्यास करने पर केंद्रित है। कई टीमें game days से शुरू करती हैं और निरंतर chaos प्रयोगों में बढ़ती हैं।
- **Game day बनाम postmortem।** एक [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/) आपके साथ हुई एक विफलता से सीखता है; एक game day विफलता बनाता है ताकि आप अपनी समय-सारणी पर सीख सकें। दोनों के लिए एक ही लेखन प्रारूप उपयोग करें।
- **tabletop अभ्यासों से शुरू करें।** “primary database चला गया, आप क्या करते हैं?” पर बात करने में कुछ खर्च नहीं होता और अक्सर प्रकट होता है कि कोई नहीं जानता कि backups कहाँ हैं।
- **रद्द शर्तों को मापने योग्य बनाएँ** और परिकल्पना से व्यापक, और game master को रोकने का एकतरफ़ा अधिकार दें।
- **भूमिकाएँ घुमाएँ।** game days के दौरान कनिष्ठ engineers को incident commander के रूप में कार्य करने दें; वह सीखने की सबसे सुरक्षित जगह है।
- **मानवीय आयाम का परीक्षण करें।** कुछ अभ्यास ज्ञान के साइलो खोजने के लिए एक प्रमुख व्यक्ति को हटाते हैं (“Pat एक विमान में हैं”)।
- **निष्कर्षों को ट्रैक करें।** हर आश्चर्य एक स्वामी के साथ एक कार्रवाई बनता है, बिल्कुल postmortem कार्रवाइयों की तरह।

## ज्ञात उपयोग

- अमेज़न ने 2000 के दशक के मध्य में Jesse Robbins के तहत game days चलाए; AWS अब अपने Well-Architected Framework मार्गदर्शन में game days का वर्णन करता है।
- गूगल का Disaster Recovery Testing (DiRT) कार्यक्रम कंपनी-व्यापी अभ्यास चलाता है, जिसका वर्णन Kripa Krishnan ने ACM Queue में किया।
- नेटफ़्लिक्स की chaos प्रथा Chaos Monkey जैसे उपकरणों से संरचित प्रयोगों में बढ़ी, जिसे Casey Rosenthal और Nora Jones ने प्रलेखित किया।
- कई cloud प्रदाता अब game days और chaos प्रयोगों के लिए प्रबंधित fault injection सेवाएँ प्रदान करते हैं।

## संबंधित पैटर्न

- [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/): निरंतर, प्रयोगात्मक अनुशासन; game days इसका निर्धारित, टीम-केंद्रित रूप हैं।
- [इंसिडेंट कमांड](../इंसिडेंट-कमांड/): वह प्रतिक्रिया संरचना जिसका एक game day पूर्वाभ्यास करता है।
- [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/): debrief के लिए उपयोग किया समीक्षा प्रारूप।
- [रनबुक](../रनबुक/): अभ्यास के दौरान सत्यापित, और अक्सर सुधारी जाती है।
- [फ़ेलओवर](../फ़ेलओवर/): game days का एक सामान्य विषय, क्योंकि यह अन्यथा शायद ही कभी चलता है।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): परिकल्पनाओं और रद्द शर्तों के लिए मापने योग्य सीमाएँ देता है।
- [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/): डालने के दौरान उपयोगकर्ता प्रभाव का पता लगाने में मदद करता है।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): एक लचीलापन तंत्र जिसके वास्तविक व्यवहार को एक game day सत्यापित कर सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Jesse Robbins, Kripa Krishnan, John Allspaw, और Tom Limoncelli, “Resilience Engineering: Learning to Embrace Failure”, ACM Queue, खंड 10, अंक 9, 2012। <https://queue.acm.org/detail.cfm?id=2371297>
- Kripa Krishnan, “Weathering the Unexpected”, ACM Queue, खंड 10, अंक 9, 2012। <https://queue.acm.org/detail.cfm?id=2371516>
- Casey Rosenthal और Nora Jones, *Chaos Engineering: System Resiliency in Practice*, O'Reilly, 2020।
- “Principles of Chaos Engineering”। <https://principlesofchaos.org/>
- Amazon Web Services, AWS Well-Architected Framework, Reliability Pillar (game days)।
- Microsoft, “Architecture strategies for designing a reliability testing strategy”, Azure Well-Architected Framework। <https://learn.microsoft.com/en-us/azure/well-architected/reliability/reliability-test>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 14, “Managing Incidents”। <https://sre.google/sre-book/managing-incidents/>
- Wikipedia, “Chaos engineering”। <https://en.wikipedia.org/wiki/Chaos_engineering>
