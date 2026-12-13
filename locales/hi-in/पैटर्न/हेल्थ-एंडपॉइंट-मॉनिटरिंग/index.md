---
title: हेल्थ एंडपॉइंट मॉनिटरिंग
slug: हेल्थ-एंडपॉइंट-मॉनिटरिंग
category: resilience
kind: pattern
summary: समर्पित endpoints उजागर करें जो रिपोर्ट करते हैं कि एक सर्विस instance जीवित और तैयार है या नहीं, ताकि load balancers, orchestrators, और निगरानी उसके स्वास्थ्य पर कार्य कर सकें।
aliases:
  - स्वास्थ्य एंडपॉइंट निगरानी
  - हेल्थ चेक
  - Health Endpoint Monitoring
  - Health Check API
  - Health Check
tags:
  - observability
  - operations
  - microservices
  - cloud
related:
  - हार्टबीट
  - सिंथेटिक-मॉनिटरिंग
  - सर्किट-ब्रेकर
  - ग्रेसफ़ुल-डिग्रेडेशन
  - लोड-शेडिंग
  - फ़ेलओवर
  - वॉचडॉग-टाइमर
  - गोल्डन-सिग्नल
---
# हेल्थ एंडपॉइंट मॉनिटरिंग

## सारांश

एक health endpoint एक छोटा URL है, जैसे `/health/ready`, जिसे एक सर्विस उजागर करती है ताकि उसके बाहर की कोई चीज़ पूछ सके “क्या तुम ठीक हो?” load balancers उत्तर का उपयोग ट्रैफ़िक route करने के लिए करते हैं, orchestrators instances को restart या बदलने के लिए, और निगरानी सिस्टम alerts उठाने के लिए। पैटर्न शुरू करना सरल है और ग़लत करना आश्चर्यजनक रूप से आसान, क्योंकि एक ख़राब डिज़ाइन की जाँच एक छोटी समस्या को एक बेड़े-व्यापी outage में बदल सकती है।

## अन्य नाम

स्वास्थ्य जाँच API (Health Check API, वह नाम जो Chris Richardson microservices.io पर उपयोग करते हैं), स्वास्थ्य जाँच (health check), जीवंतता और तत्परता probes (liveness और readiness probes)।

## उद्देश्य

infrastructure और operators को अस्वस्थ सर्विस instances जल्दी और स्वचालित रूप से पहचानने दें, हर instance से अपना स्वास्थ्य एक सस्ते, अच्छी तरह परिभाषित, machine-पठनीय तरीक़े से रिपोर्ट करवाकर।

## समस्या

एक इन्वेंटरी सर्विस एक load balancer के पीछे बारह instances के रूप में चलती है। एक नेटवर्क अड़चन के बाद एक instance अपना डेटाबेस connection pool खो देता है: हर request अब 5-सेकंड प्रतीक्षा के बाद विफल होता है, लेकिन प्रक्रिया अभी भी चल रही है और port अभी भी खुला है। load balancer की डिफ़ॉल्ट जाँच एक TCP connect है, जो सफल होता है, इसलिए instance ट्रैफ़िक का बारहवाँ हिस्सा प्राप्त करता रहता है। लगभग 8 प्रतिशत इन्वेंटरी requests दो घंटे तक विफल होते हैं जब तक कोई logs में पैटर्न नोटिस न करे।

टीम एक `/health` endpoint जोड़ती है जो डेटाबेस, cache, pricing सर्विस, और message broker से query करता है, और अगर उनमें से कोई विफल हो तो `500` लौटाता है। एक सप्ताह बाद pricing सर्विस का एक संक्षिप्त outage होता है। हर इन्वेंटरी instance अब एक ही क्षण अपनी health check में विफल होता है। load balancer सभी बारह को हटाता है, और orchestrator उन्हें एक loop में restart करना शुरू करता है। इन्वेंटरी पूरी तरह बंद है क्योंकि एक निर्भरता जिसके बिना वह रह सकती थी संक्षेप में अनुपलब्ध थी।

दोनों विफलताएँ एक ही अंतराल से आती हैं: इस instance के लिए “स्वस्थ” का क्या अर्थ है, और उत्तर पर किसे कार्य करना चाहिए, इसकी कोई स्पष्ट परिभाषा नहीं।

## संदर्भ और प्रभावी कारक

- **चलना काम करने के समान नहीं।** एक प्रक्रिया जीवित, सुनती हुई, और बेकार हो सकती है।
- **अलग उपभोक्ता अलग प्रश्न पूछते हैं।** एक orchestrator जानना चाहता है कि प्रक्रिया restart करनी है या नहीं। एक load balancer जानना चाहता है कि उसे ट्रैफ़िक भेजना है या नहीं। एक मानव विवरण चाहता है।
- **साझा निर्भरताएँ सबके लिए एक साथ विफल होती हैं।** एक साझा निर्भरता शामिल करने वाली जाँच पूरे बेड़े को एक साथ rotation से बाहर कर सकती है।
- **जाँचें लगातार चलती हैं।** हर कुछ सेकंड में कई load balancers से probes वास्तविक भार जोड़ते हैं, विशेष रूप से अगर हर probe एक डेटाबेस से query करे।
- **health checks दोनों दिशाओं में झूठ बोल सकते हैं।** बहुत उथले और वे वास्तविक विफलताएँ चूकते हैं; बहुत गहरे और वे स्वस्थ instances को टूटा रिपोर्ट करते हैं।
- **स्वास्थ्य डेटा जानकारी लीक कर सकता है।** वर्ज़न संख्याएँ, hostnames, और निर्भरता विवरण हमलावरों के लिए उपयोगी हैं।

## समाधान

अलग प्रश्नों का उत्तर देने वाले अलग endpoints उजागर करें, और हर एक को सस्ता और विशिष्ट बनाएँ।

- **Liveness** (`/health/live`): “क्या यह प्रक्रिया प्रगति करने में सक्षम है?” यह केवल in-process स्थितियाँ जाँचता है: event loop उत्तरदायी है, कोई घातक आंतरिक त्रुटि रिकॉर्ड नहीं हुई। यह कभी निर्भरताएँ नहीं जाँचता। अगर यह विफल होता है, तो orchestrator प्रक्रिया restart करता है।
- **Readiness** (`/health/ready`): “क्या इस instance को अभी ट्रैफ़िक प्राप्त करना चाहिए?” यह वह जाँचता है जो इस instance को requests परोसने के लिए चाहिए: startup पूरा, कॉन्फ़िगरेशन loaded, उसके अपने connection pools उपयोग योग्य, बंद नहीं हो रहा। यह कठोर, instance-स्थानीय निर्भरताएँ जाँचता है और साझा, नरम वालों से बचता है। अगर यह विफल होता है, तो load balancer instance पर routing बंद करता है, लेकिन कुछ भी उसे restart नहीं करता।
- **Startup** (वैकल्पिक): “क्या आरंभीकरण पूरा हुआ?” यह धीरे शुरू होने वाली सर्विसों को liveness जाँच शुरू होने से पहले समय देता है।
- **विस्तृत स्वास्थ्य** (`/health`, संरक्षित): हर component और निर्भरता पर एक पूरी रिपोर्ट, dashboards और मनुष्यों के लिए, routing निर्णयों के लिए कभी उपयोग नहीं।

प्रतिभागी हैं:

- **सर्विस instance**: endpoints और जाँचें होस्ट करता है।
- **स्वास्थ्य जाँचें**: छोटे फ़ंक्शन जो हर एक एक component टेस्ट करते हैं, एक timeout और pass, warn, या fail के परिणाम के साथ।
- **स्वास्थ्य संकलक**: जाँचें चलाता है, परिणामों को संक्षेप में cache करता है, और उन्हें एक समग्र स्थिति में जोड़ता है।
- **Probers**: load balancers, Kubernetes जैसे orchestrators, और बाहरी निगरानी।
- **प्रतिक्रियाकर्ता**: वे सिस्टम जो routing, restarting, या alerting करके परिणाम पर कार्य करते हैं।

यह पैटर्न पूछे जाने पर एक instance द्वारा अपनी स्थिति रिपोर्ट करने के बारे में है। एक [हार्टबीट](../हार्टबीट/) push-आधारित रिश्तेदार है, जहाँ एक node आवधिक रूप से घोषणा करता है कि वह जीवित है। [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/) बाहर से यथार्थवादी उपयोगकर्ता यात्राएँ चलाता है, एक instance के बजाय पूरे सिस्टम को टेस्ट करते हुए। एक [वॉचडॉग टाइमर](../वॉचडॉग-टाइमर/) प्रगति का संकेत देना बंद करने वाले component को restart करता है, जो एक liveness probe और एक orchestrator मिलकर प्राप्त करते हैं।

## संरचना

```mermaid
flowchart LR
    LB[Load balancer] -->|GET /health/ready every 5s| S[Service instance]
    O[Orchestrator] -->|GET /health/live every 10s| S
    M[Monitoring] -->|GET /health with token| S
    S --> A[Health aggregator]
    A --> C1[Event loop check]
    A --> C2[DB pool check]
    A --> C3[Cache check]
    A --> C4[Pricing service check]
```

हर prober अपना प्रश्न पूछता है। संकलक जाँचें पृष्ठभूमि में या माँग पर एक छोटे cache के साथ चलाता है, इसलिए probes सस्ते हैं। Liveness केवल in-process स्थिति देखता है। Readiness instance का अपना डेटाबेस pool जोड़ता है। विस्तृत endpoint सब कुछ शामिल करता है, pricing सर्विस सहित, और उसे एक विफलता नहीं, एक चेतावनी के रूप में रिपोर्ट करता है, क्योंकि इन्वेंटरी ताज़ा क़ीमतों के बिना requests परोस सकती है।

## उदाहरण

नीचे का संकलक पंजीकृत जाँचें timeouts के साथ समानांतर चलाता है, परिणाम cache करता है ताकि बार-बार के probes सस्ते रहें, और अलग अर्थों वाले तीन endpoints उजागर करता है। response प्रारूप IETF Internet-Draft “Health Check Response Format for HTTP APIs” से `application/health+json` संरचना का पालन करता है।

```typescript
import { createServer, type ServerResponse } from "node:http";
import { monitorEventLoopDelay } from "node:perf_hooks";

type Status = "pass" | "warn" | "fail";
type Scope = "liveness" | "readiness" | "detail";

interface CheckResult {
  status: Status;
  observedValue?: number;
  observedUnit?: string;
  output?: string;
  time: string;
}

interface HealthCheck {
  name: string;
  scope: Scope; // the narrowest endpoint this check belongs to
  critical: boolean; // fail versus warn when the check does not pass
  timeoutMs: number;
  run: () => Promise<Omit<CheckResult, "time">>;
}

const SCOPE_ORDER: Record<Scope, number> = { liveness: 0, readiness: 1, detail: 2 };

export class HealthAggregator {
  private readonly checks: HealthCheck[] = [];
  private cache = new Map<string, { result: CheckResult; at: number }>();
  private shuttingDown = false;

  constructor(private readonly cacheTtlMs = 2_000) {}

  register(check: HealthCheck): this {
    this.checks.push(check);
    return this;
  }

  beginShutdown(): void {
    this.shuttingDown = true; // readiness fails first, so traffic drains before exit
  }

  async evaluate(scope: Scope): Promise<{ status: Status; checks: Record<string, CheckResult[]> }> {
    const selected = this.checks.filter((c) => SCOPE_ORDER[c.scope] <= SCOPE_ORDER[scope]);
    const results = await Promise.all(selected.map(async (c) => [c, await this.runCached(c)] as const));

    let status: Status = "pass";
    if (scope !== "liveness" && this.shuttingDown) status = "fail";
    for (const [check, result] of results) {
      if (result.status === "fail" && check.critical) status = "fail";
      else if (result.status !== "pass" && status === "pass") status = "warn";
    }
    const checks = Object.fromEntries(results.map(([c, r]) => [c.name, [r]]));
    return { status, checks };
  }

  private async runCached(check: HealthCheck): Promise<CheckResult> {
    const hit = this.cache.get(check.name);
    if (hit && Date.now() - hit.at < this.cacheTtlMs) return hit.result;

    let result: CheckResult;
    try {
      const outcome = await Promise.race([
        check.run(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`timed out after ${check.timeoutMs} ms`)), check.timeoutMs),
        ),
      ]);
      result = { ...outcome, status: outcome.status === "fail" && !check.critical ? "warn" : outcome.status, time: new Date().toISOString() };
    } catch (error) {
      result = { status: check.critical ? "fail" : "warn", output: String(error), time: new Date().toISOString() };
    }
    this.cache.set(check.name, { result, at: Date.now() });
    return result;
  }
}
```

अब इन्वेंटरी सर्विस इसे जोड़ती है। event loop जाँच एकमात्र liveness जाँच है। डेटाबेस pool एक महत्वपूर्ण readiness जाँच है। pricing सर्विस केवल विस्तृत रिपोर्ट में दिखती है, एक गैर-महत्वपूर्ण चेतावनी के रूप में।

```typescript
const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

const health = new HealthAggregator()
  .register({
    name: "eventloop:delay",
    scope: "liveness",
    critical: true,
    timeoutMs: 100,
    run: async () => {
      const p99Ms = loopDelay.percentile(99) / 1e6;
      loopDelay.reset();
      return { status: p99Ms < 2_000 ? "pass" : "fail", observedValue: p99Ms, observedUnit: "ms" };
    },
  })
  .register({
    name: "postgres:connections",
    scope: "readiness",
    critical: true,
    timeoutMs: 500,
    run: async () => {
      await db.query("SELECT 1");
      return { status: "pass", observedValue: db.idleCount, observedUnit: "idle connections" };
    },
  })
  .register({
    name: "pricing:responseTime",
    scope: "detail",
    critical: false,
    timeoutMs: 1_000,
    run: async () => {
      const started = performance.now();
      const response = await fetch("https://pricing.internal/health/ready");
      return { status: response.ok ? "pass" : "fail", observedValue: performance.now() - started, observedUnit: "ms" };
    },
  });

function send(res: ServerResponse, body: { status: Status } & Record<string, unknown>): void {
  res.writeHead(body.status === "fail" ? 503 : 200, {
    "content-type": "application/health+json",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

createServer(async (req, res) => {
  switch (req.url) {
    case "/health/live":
      return send(res, { status: (await health.evaluate("liveness")).status });
    case "/health/ready":
      return send(res, { status: (await health.evaluate("readiness")).status });
    case "/health":
      if (req.headers.authorization !== `Bearer ${process.env.HEALTH_TOKEN}`) {
        res.writeHead(401).end();
        return;
      }
      return send(res, { ...(await health.evaluate("detail")), version: "1", releaseId: process.env.RELEASE_ID });
    default:
      res.writeHead(404).end();
  }
}).listen(8081);

process.on("SIGTERM", () => {
  health.beginShutdown();
  setTimeout(() => process.exit(0), 15_000); // let the load balancer notice and drain
});

declare const db: { query(sql: string): Promise<unknown>; idleCount: number };
```

कुछ विवरण डिज़ाइन ढोते हैं। एक pricing outage विस्तृत रिपोर्ट को `warn` करता है लेकिन readiness को कभी नहीं छूता, इसलिए बेड़ा rotation में रहता है। सार्वजनिक probe endpoints केवल एक स्थिति लौटाते हैं, जबकि पूरी रिपोर्ट को एक token चाहिए। और बंद होने पर, readiness पहले विफल होता है जबकि liveness हरा रहता है, इसलिए प्रक्रिया के बाहर निकलने से पहले load balancer connections ख़ाली करता है।

Kubernetes में, आप एक `livenessProbe` को एक उदार विफलता सीमा के साथ `/health/live` पर और एक `readinessProbe` को एक कसी के साथ `/health/ready` पर इंगित करते हैं। cloud load balancers readiness पथ को अपने लक्ष्य health check के रूप में लेते हैं।

## कब उपयोग करें

- instances एक load balancer या service mesh के पीछे चलते हैं जो अस्वस्थ वालों के चारों ओर route कर सकता है।
- एक orchestrator आपकी प्रक्रियाएँ प्रबंधित करता है और उन्हें restart या बदल सकता है।
- एक प्रक्रिया जीवित लेकिन परोसने में असमर्थ हो सकती है, उदाहरण के लिए एक connection pool खोने या एक deadlock में प्रवेश करने के बाद।
- आपको dashboards और alerting के लिए instance और निर्भरता स्वास्थ्य का एक सुसंगत, machine-पठनीय दृश्य चाहिए।
- आप rolling या blue-green रणनीतियों से तैनात करते हैं जो नए instances के तैयार होने की प्रतीक्षा करती हैं।

## कब उपयोग न करें

- अपनी एकमात्र निगरानी के रूप में। health endpoints एक instance को अंदर से देखते हैं; [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/) और [गोल्डन सिग्नल](../गोल्डन-सिग्नल/) दिखाते हैं कि उपयोगकर्ता क्या अनुभव करते हैं।
- readiness या liveness probes से साझा, नरम निर्भरताएँ जाँचने के लिए। यह एक निर्भरता अड़चन को एक बेड़े-व्यापी outage में बदलता है।
- अल्पकालिक batch jobs या serverless फ़ंक्शनों के लिए जहाँ प्लेटफ़ॉर्म पहले से invocation सफलता ट्रैक करता है और route करने को कोई ट्रैफ़िक नहीं।
- हर probe पर महँगी जाँचों के साथ, जैसे एक बड़ी table के विरुद्ध एक वास्तविक query चलाना। परिणाम cache करें या इसके बजाय सस्ते प्रॉक्सी जाँचें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अस्वस्थ instances स्वचालित रूप से हटाए या restart होते हैं | ख़राब दायरे वाली जाँचें स्वस्थ instances हटा सकती हैं, या सभी को एक साथ |
| सुरक्षित rolling तैनातियाँ और सुरुचिपूर्ण बंद सक्षम करता है | probes भार जोड़ते हैं और स्वयं विफलता का स्रोत हो सकते हैं |
| स्वास्थ्य का एक मानक, machine-पठनीय दृश्य देता है | उथली जाँचें स्वस्थ रिपोर्ट कर सकती हैं जबकि उपयोगकर्ता त्रुटियाँ देखते हैं |
| “मुझे restart करो” को “मुझे ट्रैफ़िक मत भेजो” से अलग करता है | विस्तृत endpoints सार्वजनिक रूप से उजागर होने पर आंतरिक जानकारी लीक कर सकते हैं |
| framework समर्थन के साथ जोड़ना सस्ता | अंतराल और सीमाएँ समायोजित करने में सावधानी और वास्तविक घटनाएँ लगती हैं |

केंद्रीय तनाव गहराई और विस्फोट दायरे के बीच है। एक गहरी जाँच अधिक वास्तविक समस्याएँ पकड़ती है, और हर निर्भरता जो वह शामिल करती है एक और कारण है कि पूरा बेड़ा एक साथ अपनी जाँचों में विफल हो सकता है। Amazon का मार्गदर्शन खुला विफल होना है: जब एक समूह का हर instance अस्वस्थ दिखता है, तो load balancer को किसी पर नहीं के बजाय सभी पर route करते रहना चाहिए, क्योंकि एक सार्वभौमिक विफलता एक सार्वभौमिक outage से अधिक एक ख़राब जाँच होने की संभावना है। routing निर्णयों को स्थानीय, instance-विशिष्ट संकेतों पर रखें, और निर्भरता स्वास्थ्य को dashboards और alerts में धकेलें जहाँ एक मानव या एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) अधिक संदर्भ के साथ उस पर कार्य कर सके।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक निर्भरता विफलता के लिए कभी restart न करें।** एक प्रक्रिया को इसलिए restart करना कि उसका डेटाबेस बंद है केवल डेटाबेस पर startup भार जोड़ता है।
- **उदार liveness सीमाएँ उपयोग करें।** भार के तहत व्यस्त एक प्रक्रिया मृत नहीं। एक उछाल के दौरान उसे restart करना क्षमता तब घटाता है जब आपको उसकी सबसे अधिक ज़रूरत है, और फैल सकता है।
- **probes को load shedding से बाहर रखें।** [लोड शेडिंग](../लोड-शेडिंग/) में probe requests को महत्वपूर्ण मानें, या उन्हें एक अलग port पर परोसें, ताकि एक व्यस्त instance मृत न दिखे।
- **अवनति अलग से रिपोर्ट करें।** एक [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/) मोड में एक सर्विस अभी भी परोस रही है; `warn` रिपोर्ट करें, `fail` नहीं।
- **जाँचें cache और सीमित करें।** हर जाँच को एक timeout दें और परिणाम एक या दो सेकंड के लिए cache करें।
- **विस्तृत endpoint की रक्षा करें।** प्रमाणीकरण आवश्यक करें या उसे एक आंतरिक नेटवर्क से बाँधें।
- **विफलता परिदृश्य टेस्ट करें।** staging में एक निर्भरता तोड़ें और पुष्टि करें कि कौन से endpoints बदलते हैं और infrastructure आगे क्या करता है।

## ज्ञात उपयोग

- क्यूबरनेटीज़ liveness, readiness, और startup probes।
- स्प्रिंग Boot Actuator का `health` endpoint, liveness और readiness समूहों के साथ।
- एएसपी.नेट Core health checks middleware, अलग endpoints के लिए tag-आधारित filtering के साथ।
- जीआरपीसी health checking protocol, `grpc.health.v1.Health`।
- एडब्ल्यूएस Elastic Load Balancing और Azure Load Balancer जैसे cloud load balancers, जो केवल कॉन्फ़िगर health checks पास करने वाले लक्ष्यों पर route करते हैं।

## संबंधित पैटर्न

- [हार्टबीट](../हार्टबीट/): push-आधारित जीवंतता संकेत, अक्सर polling के बजाय clusters के अंदर उपयोग।
- [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/): बाहर से उपयोगकर्ता यात्राएँ टेस्ट करता है, instance-स्तर जाँचों का पूरक।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): कॉल समय पर निर्भरता विफलता पर प्रतिक्रिया करता है; उसकी स्थिति विस्तृत रिपोर्ट में प्रकाशित करें।
- [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/): घटे instances को `warn` रिपोर्ट करना और rotation में रहना चाहिए।
- [लोड शेडिंग](../लोड-शेडिंग/): उन probes को नहीं गिराना चाहिए जो instance को rotation में रखते हैं।
- [फ़ेलओवर](../फ़ेलओवर/): health checks आमतौर पर वह हैं जो इसे ट्रिगर करते हैं।
- [वॉचडॉग टाइमर](../वॉचडॉग-टाइमर/): प्रगति बंद करने वाले component को restart करता है, वह भूमिका जो एक liveness probe निभाता है।
- [गोल्डन सिग्नल](../गोल्डन-सिग्नल/): उपयोगकर्ता-सामने metrics जिन्हें health checks बदल नहीं सकते।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Health Endpoint Monitoring pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Chris Richardson, “Pattern: Health Check API”, microservices.io। <https://microservices.io/patterns/observability/health-check-api.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018। <https://www.manning.com/books/microservices-patterns>
- David Yanacek, “Implementing health checks”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/implementing-health-checks/>
- Kubernetes दस्तावेज़ीकरण, “Configure Liveness, Readiness and Startup Probes”। <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Irakli Nadareishvili, “Health Check Response Format for HTTP APIs”, IETF Internet-Draft (समाप्त, RFC नहीं)। <https://datatracker.ietf.org/doc/draft-inadarei-api-health-check/>
- gRPC दस्तावेज़ीकरण, “Health Checking”। <https://grpc.io/docs/guides/health-checking/>
- Microsoft, “Health checks in ASP.NET Core”। <https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/health-checks>
- Spring Boot संदर्भ दस्तावेज़ीकरण, “Endpoints” (Actuator)। <https://docs.spring.io/spring-boot/reference/actuator/endpoints.html>
