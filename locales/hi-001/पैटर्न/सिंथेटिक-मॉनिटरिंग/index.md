---
title: सिंथेटिक मॉनिटरिंग
slug: सिंथेटिक-मॉनिटरिंग
category: devops
kind: pattern
summary: निर्धारित समय पर, बाहर से, अपने production सिस्टम के विरुद्ध scripted लेनदेन चलाएँ, ताकि वास्तविक उपयोगकर्ताओं के बताने से पहले आप जानें कि एक उपयोगकर्ता यात्रा टूटी है।
aliases:
  - सिंथेटिक मॉनिटरिंग
  - कृत्रिम निगरानी
  - सिंथेटिक लेनदेन निगरानी
  - सक्रिय निगरानी
  - Synthetic Monitoring
  - Synthetic Transaction Monitoring
  - Active Monitoring
  - Proactive Monitoring
tags:
  - observability
  - monitoring
  - availability
  - production
related:
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - सर्विस-लेवल-ऑब्जेक्टिव
  - गोल्डन-सिग्नल
  - एप्लिकेशन-मेट्रिक्स
  - कैनरी-रिलीज़
  - रनबुक
  - एक्सेप्शन-ट्रैकिंग
  - केऑस-इंजीनियरिंग
---
# सिंथेटिक मॉनिटरिंग

## सारांश

Synthetic monitoring एक live सिस्टम के विरुद्ध नियमित अंतरालों पर और कई स्थानों से scripted, robot-चालित लेनदेन चलाता है, और जब वे विफल या धीमे होते हैं तो alert करता है। scripts वह नकल करती हैं जो वास्तविक उपयोगकर्ता करते हैं (log in, खोज, cart में जोड़ें, भुगतान करें) और परिणामों को वैसे जाँचती हैं जैसे एक उपयोगकर्ता करेगा। क्योंकि traffic कृत्रिम और स्थिर है, आपको सुबह 3 बजे भी एक संकेत मिलता है जब कोई ख़रीदारी नहीं कर रहा, और आपको यह अपने स्वयं के infrastructure के बाहर से मिलता है।

## अन्य नाम

सिंथेटिक लेनदेन निगरानी (Synthetic Transaction Monitoring), सक्रिय निगरानी (Active Monitoring), और सक्रियतापूर्ण निगरानी (Proactive Monitoring)। कुछ vendors व्यक्तिगत scripts को “canaries” या “uptime checks” कहते हैं। canary नाम [कैनरी रिलीज़](../कैनरी-रिलीज़/) से असंबंधित है, जो एक deployment तकनीक है।

## उद्देश्य

टूटी या ख़राब उपयोगकर्ता यात्राओं का निरंतर और वास्तविक traffic से स्वतंत्र रूप से पता लगाएँ, network के उपयोगकर्ता पक्ष से, ताकि आप पहले जानें और तब भी उपलब्धता माप सकें जब कोई सिस्टम उपयोग नहीं कर रहा।

## समस्या

एक ticketing कंपनी concert seats बेचती है। इसके आंतरिक dashboards विस्तृत हैं: अनुरोध दरें, त्रुटि दरें, CPU, database latency, सब हरे। एक रात content delivery network edge पर एक certificate एक अकेले hostname के लिए समाप्त हो जाता है जो checkout JavaScript bundle परोसता है। servers ठीक हैं और उनके metrics ऐसा कहते हैं, क्योंकि bundle के अनुरोध कभी उन तक नहीं पहुँचते। browsers connection अस्वीकार करते हैं, checkout बटन कुछ नहीं करता, और यूरोप में बिक्री शून्य पर गिर जाती है जबकि on-call engineer सोता है।

टीम को सुबह 8 बजे social media से पता चलता है। उनकी निगरानी ने सिस्टम को अंदर से देखा, और विफलता इसके बाहर थी: DNS में, CDN में, एक certificate में, एक third-party script में, browser में। सिस्टम के अंदर भी, एक शांत अवधि traffic-आधारित metrics को एक outage जैसी ही दिखती है। अगर 2 और 6 बजे सुबह के बीच कोई tickets नहीं ख़रीदता, तो वास्तविक अनुरोधों से गणना की एक त्रुटि दर के पास कहने को कुछ नहीं कि checkout काम करता है या नहीं।

एक [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) जाँच भी मदद नहीं करती। हर server ने `/healthz` का उत्तर `200 OK` से दिया। servers स्वस्थ थे; यात्रा टूटी थी।

## संदर्भ और प्रभावी कारक

- **उपयोगकर्ता यात्राओं का अनुभव करते हैं, सर्विसों का नहीं।** एक ख़रीदारी DNS, एक CDN, एक load balancer, कई सर्विसें, एक भुगतान प्रदाता, और browser को छूती है। हर एक टूट सकता है जबकि बाकी ठीक दिखते हैं।
- **वास्तविक traffic असमान है।** कम-traffic घंटे, नए क्षेत्र, और कम उपयोग सुविधाएँ traffic-आधारित alerts को विश्वसनीय होने के लिए बहुत कम अनुरोध उत्पन्न करती हैं।
- **आप उपयोगकर्ताओं से पहले जानना चाहते हैं।** एक विफलता और इसके पता लगने के बीच हर मिनट खोया राजस्व और भरोसा है।
- **कृत्रिम traffic मुफ़्त नहीं है।** scripts को log in करना, डेटा बनाना, और कभी-कभी भुगतान करना होता है। उस डेटा को अलग, साफ़, और व्यावसायिक reports से बाहर रखना होगा।
- **scripts कोड हैं जो सड़ता है।** checkout पृष्ठ का एक पुनर्डिज़ाइन script तोड़ता है तब भी जब checkout काम करता है, जो झूठे alarms उत्पन्न करता है।
- **एक probe स्थान झूठ बोलता है।** एक probe और आपके सिस्टम के बीच एक network समस्या बिल्कुल एक outage जैसी दिखती है।

## समाधान

ऐसी scripts लिखें जो सबसे महत्वपूर्ण उपयोगकर्ता यात्राओं को शुरू से अंत तक करें, उन्हें आपके infrastructure के बाहर कई भौगोलिक स्थानों से एक समय-सारणी पर चलाएँ, और परिणामों को निगरानी डेटा मानें: सफलता या विफलता, प्रति चरण अवधि, और किसी भी विफलता का विवरण।

प्रतिभागी हैं:

- **Synthetic script**: चरणों का एक क्रम जो एक उपयोगकर्ता की तरह कार्य करता है और उस पर assert करता है जो एक उपयोगकर्ता देखेगा। यह API स्तर पर (HTTP अनुरोध और response जाँच) काम कर सकती है या front-end विफलताओं को पकड़ने के लिए एक वास्तविक [headless browser](https://en.wikipedia.org/wiki/Headless_browser) चला सकती है।
- **परीक्षण पहचान और परीक्षण डेटा**: एक समर्पित खाता, एक परीक्षण उत्पाद, और एक sandbox भुगतान विधि, चिह्नित ताकि orders reporting, fulfillment, और fraud scoring से बाहर रहें।
- **Scheduler और probe स्थान**: हर script को कई क्षेत्रों और networks से हर एक से पंद्रह मिनट में चलाता है।
- **परिणाम store**: हर run, चरण, और स्थान के लिए परिणाम और समय time series के रूप में दर्ज करता है।
- **Alerting नियम**: केवल तब page करता है जब विफलताएँ पुष्ट हों, उदाहरण के लिए कम से कम दो स्थानों से लगातार दो विफलताएँ।
- **Artifacts**: विफलता पर पकड़े screenshots, network logs, और response bodies, ताकि responder देख सके कि robot ने क्या देखा।

Synthetic monitoring [real user monitoring](https://en.wikipedia.org/wiki/Real_user_monitoring) का पूरक है, जो मापता है कि वास्तविक उपयोगकर्ता क्या अनुभव करते हैं। वास्तविक उपयोगकर्ता डेटा इस बात का मूल सत्य है कि उपयोगकर्ता कैसा महसूस करते हैं; कृत्रिम डेटा स्थिर, तुलनीय, और किसी के आने से पहले उपलब्ध है।

## संरचना

```mermaid
sequenceDiagram
    participant S as Scheduler
    participant P as Probe (eu-west)
    participant E as CDN and edge
    participant A as Ticketing API
    participant R as Result store
    participant L as Alerting
    S->>P: run "buy ticket" every 5 min
    P->>E: GET checkout page and assets
    E-->>P: 200, bundle loaded
    P->>A: log in, reserve seat, pay with test card
    A-->>P: order confirmed (test order)
    P->>A: cancel test order
    P->>R: success, step timings, location
    R->>L: evaluate rules across locations
    L-->>L: page if 2 locations fail twice in a row
```

scheduler कई probes से वही script ट्रिगर करता है। हर probe उसी सार्वजनिक पथ से जाता है जो एक ग्राहक उपयोग करता है, DNS, CDN, और TLS सहित। यह परिणाम और प्रति-चरण अवधियाँ दर्ज करता है, अपने बाद सफ़ाई करता है, और रिपोर्ट करता है। alerting स्थानों और runs में देखता है, ताकि एक अकेला अस्थिर probe किसी को न जगाए।

## उदाहरण

यह TypeScript script API स्तर पर “एक ticket ख़रीदें” यात्रा जाँचती है। यह हर चरण का समय लेती है, एक प्रति-चरण timeout और latency budget लागू करती है, हमेशा परीक्षण order रद्द करती है, और एक संरचित परिणाम लौटाती है जिसे एक scheduler एक metrics backend को भेज सकता है।

```typescript
interface StepResult { name: string; ok: boolean; durationMs: number; error?: string }
interface RunResult { check: string; location: string; ok: boolean; startedAt: string; steps: StepResult[] }

class StepFailed extends Error {}

class SyntheticRun {
  readonly steps: StepResult[] = [];

  async step<T>(name: string, budgetMs: number, action: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const started = performance.now();
    try {
      const value = await action(AbortSignal.timeout(budgetMs * 3));
      const durationMs = Math.round(performance.now() - started);
      const ok = durationMs <= budgetMs;
      this.steps.push({ name, ok, durationMs, error: ok ? undefined : `slow: ${durationMs} ms > ${budgetMs} ms` });
      return value;
    } catch (error) {
      const durationMs = Math.round(performance.now() - started);
      this.steps.push({ name, ok: false, durationMs, error: String(error) });
      throw new StepFailed(name);
    }
  }
}

async function expectJson<T>(response: Response, status: number): Promise<T> {
  if (response.status !== status) throw new Error(`expected ${status}, got ${response.status}`);
  return (await response.json()) as T;
}

export async function buyTicketCheck(baseUrl: string, location: string): Promise<RunResult> {
  const run = new SyntheticRun();
  const startedAt = new Date().toISOString();
  const headers = { "content-type": "application/json", "x-synthetic-check": "buy-ticket" };
  let token = "";
  let orderId: string | undefined;

  try {
    await run.step("load checkout page", 1_500, async (signal) => {
      const page = await fetch(new URL("/checkout", baseUrl), { signal });
      const html = await page.text();
      if (!page.ok || !html.includes('id="checkout-root"')) throw new Error("checkout page incomplete");
    });

    token = await run.step("log in", 800, async (signal) => {
      const res = await fetch(new URL("/api/sessions", baseUrl), {
        method: "POST", headers, signal,
        body: JSON.stringify({ email: "synthetic+eu@tickets.example", password: process.env.SYNTHETIC_PASSWORD }),
      });
      return (await expectJson<{ token: string }>(res, 201)).token;
    });

    const auth = { ...headers, authorization: `Bearer ${token}` };

    const hold = await run.step("reserve seat", 1_000, async (signal) => {
      const res = await fetch(new URL("/api/events/SYNTHETIC-SHOW/holds", baseUrl), {
        method: "POST", headers: auth, signal, body: JSON.stringify({ section: "TEST", quantity: 1 }),
      });
      return expectJson<{ holdId: string }>(res, 201);
    });

    orderId = await run.step("pay", 2_500, async (signal) => {
      const res = await fetch(new URL("/api/orders", baseUrl), {
        method: "POST", headers: auth, signal,
        body: JSON.stringify({ holdId: hold.holdId, paymentMethod: "test_visa_success" }),
      });
      const order = await expectJson<{ orderId: string; status: string }>(res, 201);
      if (order.status !== "confirmed") throw new Error(`order status ${order.status}`);
      return order.orderId;
    });
  } catch (error) {
    if (!(error instanceof StepFailed)) throw error;
  } finally {
    if (orderId) {
      // Cleanup is best effort and does not affect the check's verdict.
      await fetch(new URL(`/api/orders/${orderId}`, baseUrl), {
        method: "DELETE", headers: { ...headers, authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5_000),
      }).catch(() => undefined);
    }
  }

  return { check: "buy-ticket", location, ok: run.steps.length === 4 && run.steps.every((s) => s.ok), startedAt, steps: run.steps };
}
```

एक छोटा runner जाँच निष्पादित करता है और परिणामों को metrics में बदलता है। alerting निर्णय निगरानी सिस्टम में रहता है, script में नहीं, ताकि यह हर स्थान के परिणामों को जोड़ सके।

```typescript
declare function emitGauge(name: string, value: number, tags: Record<string, string>): void;

async function runAndReport(): Promise<void> {
  const location = process.env.PROBE_LOCATION ?? "unknown";
  const result = await buyTicketCheck("https://tickets.example", location);
  const tags = { check: result.check, location };
  emitGauge("synthetic.success", result.ok ? 1 : 0, tags);
  for (const step of result.steps) {
    emitGauge("synthetic.step.duration_ms", step.durationMs, { ...tags, step: step.name });
  }
  if (!result.ok) console.error(JSON.stringify(result)); // shipped to logs with the failing step
}

await runAndReport();
```

निगरानी सिस्टम में परिभाषित alert नियम ऐसा पढ़ सकता है: page करें जब `buy-ticket` के लिए `synthetic.success` लगातार दो runs के लिए कम से कम दो स्थानों में 0 हो। उसी script का एक browser-आधारित संस्करण, Playwright जैसे एक उपकरण से लिखा, asset hostname पर समाप्त certificate को भी पकड़ता, क्योंकि browser bundle load करने में विफल होता।

## कब उपयोग करें

- आपके पास कुछ महत्वपूर्ण यात्राएँ (sign-up, log-in, खोज, checkout, भुगतान) हैं जिनकी विफलता तुरंत पैसा या भरोसा खर्च करती है।
- traffic कम या असमान है, इसलिए वास्तविक-उपयोगकर्ता त्रुटि दरें कुछ घंटों में या कुछ क्षेत्रों में alert करने के लिए बहुत शोरगुल वाली हैं।
- delivery पथ के बड़े हिस्से आपके servers के बाहर हैं: DNS, CDN, TLS certificates, third-party scripts, पहचान प्रदाता।
- आपको production में एक release या एक failover होने के ठीक बाद, ग्राहकों के आने से पहले, सत्यापित करना है।
- आपकी बाहरी उपलब्धता प्रतिबद्धताएँ हैं और ग्राहक के पक्ष से एक स्वतंत्र माप चाहते हैं।

## कब उपयोग न करें

- उपयोगकर्ता अनुभव के एकमात्र माप के रूप में। data centers से कुछ scripted पथ वास्तविक devices, networks, और डेटा की विविधता का प्रतिनिधित्व नहीं कर सकते; इसे वास्तविक उपयोगकर्ता निगरानी और वास्तविक traffic पर आधारित एक [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) के साथ जोड़ें।
- अपरिवर्तनीय दुष्प्रभावों वाली यात्राओं के लिए जिन्हें आप अलग नहीं कर सकते: वास्तविक पैसे की आवाजाही, वास्तविक ग्राहकों को emails, भौतिक shipments। पहले अलगाव ठीक करें।
- pipeline में स्वचालित परीक्षणों के प्रतिस्थापन के रूप में। कृत्रिम जाँचें वह पकड़ती हैं जो production में टूटता है; वे logic bugs खोजने के लिए एक ख़राब जगह हैं।
- एक load balancer के लिए एक instance का आंतरिक स्वास्थ्य जाँचने के लिए। वह [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) है।
- जब टीम scripts का रखरखाव नहीं करेगी। हर पुनर्डिज़ाइन के बाद विफल होने वाली एक जाँच लोगों को इसे अनदेखा करना सिखाती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उपयोगकर्ताओं के रिपोर्ट करने से पहले विफलताओं का पता लगाता है, शांत समय सहित | UI या API बदलने पर scripts टूटती हैं, झूठे alarms उत्पन्न करते हुए |
| पूरे बाहरी पथ का अभ्यास करता है: DNS, CDN, TLS, third parties | केवल आपके scripted पथों को कवर करता है, केवल आपके चुने डेटा के साथ |
| प्रति क्षेत्र latency और उपलब्धता के लिए स्थिर, तुलनीय आधार रेखा | परीक्षण खातों और orders को व्यावसायिक डेटा और fraud सिस्टमों से अलग करना होगा |
| releases और failovers को तुरंत सत्यापित करता है | probe स्थान data centers हैं, वास्तविक उपयोगकर्ता networks या devices नहीं |
| आपकी अपनी telemetry pipeline से स्वतंत्र, इसलिए उस pipeline के विफल होने पर भी काम करता है | प्रति run लागत जोड़ता है, विशेष रूप से उच्च आवृत्ति पर browser-आधारित जाँचों के लिए |

केंद्रीय तनाव यथार्थवाद बनाम संकेत की विश्वसनीयता है। पूरे checkout से गुज़रने वाली एक browser script सबसे यथार्थवादी जाँच है जो आप लिख सकते हैं, और सबसे नाज़ुक भी। एक सरल API अनुरोध स्थिर और सस्ता है, और front-end विफलताओं को चूकता है। अधिकांश टीमें एक परतदार समूह पर टिकती हैं: उपलब्धता के लिए बार-बार, सस्ती API जाँचें, और सबसे ज़्यादा मायने रखने वाले कुछ प्रवाहों के लिए कम बार browser यात्राएँ, ऐसे alerts के साथ जिन्हें किसी को page करने से पहले स्थानों में सहमति चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **बाहर से probe करें।** उन networks से probes चलाएँ जिन्हें आप नियंत्रित नहीं करते, या कम से कम production से एक अलग cloud क्षेत्र और प्रदाता से, ताकि आपका अपना outage आपकी निगरानी को चुप न करे।
- **page करने से पहले सहमति माँगें।** दो या अधिक स्थानों से लगातार दो विफलताएँ एक सामान्य नियम है। एकल-स्थान विफलताएँ tickets या dashboard टिप्पणियों के रूप में बेहतर हैं।
- **कृत्रिम traffic चिह्नित करें।** एक header भेजें या ज्ञात खाते उपयोग करें ताकि analytics, billing, fraud scoring, और fulfillment इसे अनदेखा करें, और ताकि logs इसे फ़िल्टर कर सकें।
- **`finally` में सफ़ाई करें।** orders रद्द करें, seats मुक्त करें, और बनाया डेटा हटाएँ तब भी जब जाँच विफल हो, वरना परीक्षण डेटा ढेर होता है और व्यवहार बदलता है।
- **secrets को scripts से बाहर रखें।** एक secret store से परीक्षण credentials load करें, और कृत्रिम खाते को सबसे संकीर्ण संभव अनुमतियाँ दें।
- **विफलता पर artifacts पकड़ें।** screenshots, HAR files, और response bodies responder के मिनट बचाते हैं। विफल जाँच को प्रासंगिक [रनबुक](../रनबुक/) से link करें।
- **scripts को application के साथ version करें।** जब checkout पृष्ठ बदलता है, तो इसे बदलने वाले pull request को जाँच अद्यतन करनी चाहिए। कुछ टीमें वही यात्रा scripts pipeline में end-to-end परीक्षणों के रूप में और production में कृत्रिम जाँचों के रूप में चलाती हैं।
- **latency प्रवृत्तियों को भी देखें।** एक चरण जो एक महीने में धीरे-धीरे 400 से 900 milliseconds तक बढ़ता है एक चेतावनी है जो pass/fail alerts नहीं देंगे।
- **load का ध्यान रखें।** दस स्थानों से हर मिनट एक जाँच दिन में 14,400 runs है। सुनिश्चित करें कि भुगतान sandboxes जैसी निर्भरताएँ उस मात्रा की अनुमति देती हैं।

## ज्ञात उपयोग

- अमेज़न क्लाउडवॉच सिंथेटिक्स Node.js या Python में लिखे scripted “canaries” चलाता है, browser-आधारित जाँचों सहित।
- एज़्योर मॉनिटर एप्लिकेशन इनसाइट्स उपलब्धता परीक्षण प्रदान करता है जो कई Azure क्षेत्रों से URLs की जाँच करते हैं।
- गूगल क्लाउड मॉनिटरिंग कई स्थानों से HTTP, HTTPS, और TCP endpoints के लिए uptime जाँचें प्रदान करता है।
- डेटाडॉग सिंथेटिक मॉनिटरिंग, चेकली, और ग्राफ़ाना क्लाउड सिंथेटिक मॉनिटरिंग API और browser जाँचें चलाते हैं; चेकली Playwright पर browser जाँचें बनाता है।
- पिंगडम और अपटाइमरोबोट जैसी website निगरानी सेवाओं ने सरल बाहरी uptime जाँचों को लोकप्रिय बनाया।

## संबंधित पैटर्न

- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): जाँचता है कि एक instance कहता है कि यह स्वस्थ है या नहीं; synthetic monitoring जाँचता है कि एक उपयोगकर्ता एक यात्रा पूरी कर सकता है या नहीं।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): कृत्रिम सफलता दरें एक उपलब्धता संकेतक के रूप में काम कर सकती हैं, विशेष रूप से कम-traffic सर्विसों के लिए।
- [गोल्डन सिग्नल](../गोल्डन-सिग्नल/): latency, traffic, त्रुटियों, और संतृप्ति का अंदरूनी दृश्य; कृत्रिम जाँचें बाहरी दृश्य हैं।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): कृत्रिम परिणाम किसी भी अन्य metric की तरह दर्ज और alert किए जाते हैं।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): साझा शब्दावली के बावजूद असंबंधित, लेकिन canary समूह के विरुद्ध कृत्रिम जाँचें एक अच्छा release gate बनाती हैं।
- [एक्सेप्शन ट्रैकिंग](../एक्सेप्शन-ट्रैकिंग/): जब एक कृत्रिम जाँच विफल होती है, tracker अक्सर वह server-पक्ष exception रखता है जो इसे समझाता है।
- [रनबुक](../रनबुक/): हर paging कृत्रिम जाँच को एक से link होना चाहिए।
- [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/): कृत्रिम जाँचें प्रयोगों के लिए एक सुविधाजनक स्थिर-अवस्था संकेत हैं।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Synthetic monitoring”। <https://en.wikipedia.org/wiki/Synthetic_monitoring>
- Wikipedia, “Website monitoring”। <https://en.wikipedia.org/wiki/Website_monitoring>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 6, “Monitoring Distributed Systems”, जो black-box और white-box निगरानी की तुलना करता है। <https://sre.google/sre-book/monitoring-distributed-systems/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, और Stephen Thorne (संपादक), *The Site Reliability Workbook*, O'Reilly, 2018, अध्याय “Monitoring”। <https://sre.google/workbook/monitoring/>
- Amazon Web Services, “Synthetic monitoring (canaries)”, Amazon CloudWatch User Guide। <https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Synthetics_Canaries.html>
- Microsoft, “Application Insights availability tests”, Azure Monitor दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/azure-monitor/app/availability-overview>
- Google Cloud, uptime checks पर Cloud Monitoring दस्तावेज़ीकरण। <https://cloud.google.com/monitoring/uptime-checks>
- Datadog, “Synthetic Monitoring” दस्तावेज़ीकरण। <https://docs.datadoghq.com/synthetics/>
- Wikipedia, “Real user monitoring”। <https://en.wikipedia.org/wiki/Real_user_monitoring>
