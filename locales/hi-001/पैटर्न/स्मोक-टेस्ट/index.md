---
title: स्मोक टेस्ट
slug: स्मोक-टेस्ट
category: testing
kind: pattern
summary: एक build या deployment के ठीक बाद जाँचों का एक छोटा, तेज़ समूह चलाएँ जो एक प्रश्न का उत्तर देता है, “क्या यह मूल रूप से काम कर रहा है?”, इससे पहले कि कोई इस पर अधिक समय ख़र्च करे।
aliases:
  - स्मोक टेस्ट
  - धुआँ परीक्षण
  - बिल्ड वेरिफ़िकेशन टेस्ट
  - डिप्लॉयमेंट वेरिफ़िकेशन टेस्ट
  - कॉन्फ़िडेंस टेस्ट
  - Smoke Test
  - Build Verification Test
  - Deployment Verification Test
  - Confidence Test
tags:
  - deployment
  - continuous-delivery
  - release-engineering
  - verification
related:
  - डिप्लॉयमेंट-पाइपलाइन
  - कंटीन्यूअस-डिलीवरी
  - सिंथेटिक-मॉनिटरिंग
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - कैनरी-रिलीज़
  - ब्लू-ग्रीन-डिप्लॉयमेंट
  - टेस्ट-पिरामिड
  - कंटीन्यूअस-इंटीग्रेशन
---
# स्मोक टेस्ट

## सारांश

एक smoke test एक छोटा, उथला suite है जो एक नए बने या नए deploy किए सिस्टम के सबसे महत्वपूर्ण पथों का अभ्यास करता है और अगर वे विफल हों तो सब कुछ रोक देता है। यह सूक्ष्म bugs खोजने की कोशिश नहीं करता। यह एक या दो मिनट के भीतर विनाशकारी वाले खोजने की कोशिश करता है (app शुरू नहीं होगा, डेटाबेस password ग़लत है, login पृष्ठ `500` लौटाता है)। एक smoke test पास करना build को गहरे testing या वास्तविक traffic का अधिकार दिलाता है।

## अन्य नाम

बिल्ड वेरिफ़िकेशन टेस्ट (Build verification test, BVT), deployment verification test, confidence test, और post-deployment check। “Sanity test” अक्सर अदल-बदलकर उपयोग होता है, हालाँकि कई testers इसे हाल ही में बदले एक क्षेत्र की एक संकीर्ण जाँच के लिए आरक्षित रखते हैं।

## उद्देश्य

स्थूल, काम रोकने वाली विफलताओं का यथासंभव जल्दी और सस्ते में पता लगाएँ, ताकि टूटे builds कभी लंबे test चरणों तक न पहुँचें और टूटी deployments कभी उपयोगकर्ता traffic प्राप्त न करें (या प्राप्त करती न रहें)।

## समस्या

आपकी टीम order सर्विस को एक [continuous delivery](https://en.wikipedia.org/wiki/Continuous_delivery) pipeline के ज़रिए production में deploy करती है जो unit tests चलाती है, फिर staging में एक 40-मिनट end-to-end suite, फिर production में एक rolling deployment। मंगलवार को, एक configuration बदलाव एक environment variable का नाम बदलता है। हर test पास होता है, क्योंकि test वातावरण variable को एक अलग तंत्र के ज़रिए सेट करते हैं। deployment पूरा होता है, process शुरू होता है, और readiness probe (जो केवल जाँचता है कि HTTP server सुन रहा है) स्वस्थ रिपोर्ट करता है। सर्विस फिर हर order अनुरोध का `500` से उत्तर देती है क्योंकि यह payments डेटाबेस तक नहीं पहुँच सकती। ग्राहक आपकी monitoring से पहले नोटिस करते हैं।

एक सप्ताह पहले, एक अलग विफलता: एक निर्भरता upgrade ने application startup को इस तरह तोड़ा जो केवल build के package होने के बाद दिखा। 40-मिनट staging suite फिर भी चला, और इसके 600 tests में से हर एक उसी connection त्रुटि के साथ विफल हुआ। चालीस मिनट की compute और लाल की एक भ्रमित करने वाली दीवार ने आपको वह बताया जो एक दस-सेकंड जाँच बता देती।

दोनों समस्याओं का आकार एक ही है। सिस्टम एक बुनियादी तरीक़े से टूटा था, किसी ने वास्तविक वातावरण में बुनियादी बातें नहीं जाँचीं, और महँगी मशीनरी एक ऐसे build पर चली जो कभी काम नहीं करने वाला था।

## संदर्भ और प्रभावी कारक

- **गहराई से अधिक गति मायने रखती है।** जाँच हर build या हर deployment पर चलती है, अक्सर जब उपयोगकर्ता प्रतीक्षा करते हैं या एक rollout रुका होता है। मिनट गिनते हैं।
- **वातावरण-विशिष्ट विफलताएँ आम हैं।** configuration, secrets, network नीति, certificates, migrations, और feature flags वातावरण के अनुसार भिन्न हैं, और unit tests उन्हें नहीं देख सकते।
- **आपकी जोड़ी हर जाँच द्वार को धीमा करती है।** एक smoke suite जो एक regression suite में बढ़ता है अपने अस्तित्व का कारण खो देता है।
- **production जाँचें सुरक्षित होनी चाहिए।** production के विरुद्ध smoke tests वास्तविक orders नहीं दे सकते, वास्तविक cards से शुल्क नहीं ले सकते, या analytics को दूषित नहीं कर सकते।
- **झूठे अलार्म भरोसा घटाते हैं।** deployments रोकने वाला एक flaky smoke test अक्षम या अनदेखा हो जाता है।
- **test को उपयोगकर्ता के लिए बोलना चाहिए।** “process चल रहा है” “एक ग्राहक checkout कर सकता है” के समान नहीं।

## समाधान

मुट्ठी भर जाँचें चुनें जो, एक साथ, सिद्ध करें कि सिस्टम मूल रूप से जीवित है और सही ढंग से जुड़ा है। उन्हें दो बिंदुओं पर एक स्वचालित, रोकने वाले कदम के रूप में चलाएँ: एक build package होने के ठीक बाद (लंबे test चरणों से पहले), और हर वातावरण में हर deployment के ठीक बाद (traffic बदलने से पहले या दौरान)। अगर कोई जाँच विफल हो, तो रुकें: pipeline विफल करें, rollout रोकें, या roll back करें।

अच्छी smoke जाँचें गुण साझा करती हैं:

- **व्यापक और उथली।** हर प्रमुख घटक को एक बार छुएँ: web परत उत्तर देती है, API प्रमाणित करता है, डेटाबेस deploy किए credentials के साथ पहुँच योग्य है, queue एक संदेश स्वीकार करती है, एक महत्वपूर्ण third-party integration उत्तर देता है।
- **वास्तविक प्रवेश बिंदुओं के ज़रिए शुरू से अंत तक।** सिस्टम को उसी तरह बुलाएँ जैसे एक उपयोगकर्ता या client करता है, सार्वजनिक URL और load balancer के ज़रिए, आंतरिक फ़ंक्शनों को कुरेदकर नहीं।
- **अधिकतर-पढ़ने वाली और दुष्प्रभाव-सुरक्षित।** reads को प्राथमिकता दें। जहाँ एक write आवश्यक हो, एक समर्पित test tenant या एक dry-run flag उपयोग करें, और साफ़ करें।
- **तेज़, कसे timeouts के साथ।** पूरा suite सेकंडों से लेकर कुछ मिनटों में समाप्त होना चाहिए।
- **स्पष्ट output।** एक विफलता जाँच, URL, और क्या ग़लत हुआ का नाम लेती है, ताकि on-call engineer को खोदना न पड़े।

प्रतिभागी हैं:

- **Smoke suite**: जाँचें, application के साथ versioned।
- **Runner**: pipeline में एक छोटा प्रोग्राम जो एक लक्ष्य वातावरण के विरुद्ध suite execute करता है और एक pass या fail exit code लौटाता है।
- **Gate**: pipeline कदम या deployment controller जो विफलता पर promotion रोकता है या rollback शुरू करता है।
- **लक्ष्य वातावरण**: नया बना artifact या नए deploy किए instances।

## संरचना

```mermaid
flowchart LR
    B[Build and package] --> S1{Build smoke test}
    S1 -->|fail| X1[Stop pipeline]
    S1 -->|pass| T[Full test stages]
    T --> D[Deploy to environment]
    D --> S2{Deployment smoke test}
    S2 -->|fail| X2[Halt rollout or roll back]
    S2 -->|pass| L[Shift traffic, continue]
```

पहला द्वार उन builds को पकड़ता है जो शुरू नहीं हो सकते या ग़लत जुड़े हैं, इससे पहले कि धीमे test चरण उन पर समय बर्बाद करें। दूसरा द्वार वातावरण-विशिष्ट विफलताएँ पकड़ता है: अनुपस्थित secrets, विफल migrations, टूटे network routes। एक [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/) में, दूसरा द्वार router के बदलने से पहले निष्क्रिय वातावरण के विरुद्ध चलता है। एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) में, यह किसी वास्तविक उपयोगकर्ता के पहुँचने से पहले canary के विरुद्ध चलता है, और canary विश्लेषण फिर संभालता है।

## उदाहरण

यह runner प्रति-जाँच timeouts के साथ एक base URL के विरुद्ध जाँचों की एक सूची execute करता है, उन्हें समवर्ती चलाता है, और किसी भी विफलता पर गैर-शून्य के साथ exit करता है। इसे deployment के ठीक बाद एक pipeline कदम से बुलाए जाने के लिए बनाया गया है।

```typescript
interface SmokeCheck {
  name: string;
  run: (ctx: SmokeContext) => Promise<void>; // throw to fail
  timeoutMs?: number;
}

interface SmokeContext {
  baseUrl: string;
  token: string;
  request: (path: string, init?: RequestInit) => Promise<Response>;
}

interface CheckResult { name: string; ok: boolean; ms: number; error?: string }

class SmokeFailure extends Error {}

function expectStatus(response: Response, expected: number, what: string): void {
  if (response.status !== expected) {
    throw new SmokeFailure(`${what}: expected ${expected}, got ${response.status}`);
  }
}

async function runCheck(check: SmokeCheck, ctx: SmokeContext): Promise<CheckResult> {
  const started = performance.now();
  const timeoutMs = check.timeoutMs ?? 5_000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      check.run(ctx),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new SmokeFailure(`timed out after ${timeoutMs} ms`)), timeoutMs);
      }),
    ]);
    return { name: check.name, ok: true, ms: Math.round(performance.now() - started) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { name: check.name, ok: false, ms: Math.round(performance.now() - started), error: message };
  } finally {
    clearTimeout(timer);
  }
}

export async function runSmokeSuite(baseUrl: string, token: string, checks: SmokeCheck[]): Promise<boolean> {
  const ctx: SmokeContext = {
    baseUrl,
    token,
    request: (path, init) =>
      fetch(new URL(path, baseUrl), {
        ...init,
        headers: { authorization: `Bearer ${token}`, "x-smoke-test": "true", ...init?.headers },
        signal: AbortSignal.timeout(4_000),
      }),
  };
  const results = await Promise.all(checks.map((check) => runCheck(check, ctx)));
  for (const r of results) {
    console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name.padEnd(36)} ${String(r.ms).padStart(5)} ms${r.error ? `  ${r.error}` : ""}`);
  }
  return results.every((r) => r.ok);
}
```

जाँचें स्वयं order सर्विस के लिए विशिष्ट हैं। हर एक सार्वजनिक प्रवेश बिंदु के ज़रिए सिस्टम के एक महत्वपूर्ण हिस्से को छूती है। order जाँच एक समर्पित smoke-test tenant और एक dry-run flag उपयोग करती है ताकि यह एक वास्तविक order बनाए बिना पूरे write पथ को सत्यापित करे।

```typescript
const orderServiceChecks: SmokeCheck[] = [
  {
    name: "storefront home page renders",
    run: async ({ request }) => {
      const response = await request("/");
      expectStatus(response, 200, "GET /");
      if (!(await response.text()).includes('data-app="storefront"')) {
        throw new SmokeFailure("home page did not contain the storefront root element");
      }
    },
  },
  {
    name: "deployed version matches expected",
    run: async ({ request }) => {
      const response = await request("/meta/version");
      expectStatus(response, 200, "GET /meta/version");
      const { commit } = (await response.json()) as { commit: string };
      const expected = process.env.EXPECTED_COMMIT;
      if (expected && commit !== expected) throw new SmokeFailure(`serving ${commit}, expected ${expected}`);
    },
  },
  {
    name: "catalog reads from the database",
    run: async ({ request }) => {
      const response = await request("/api/products?limit=1");
      expectStatus(response, 200, "GET /api/products");
      const body = (await response.json()) as { items: unknown[] };
      if (body.items.length === 0) throw new SmokeFailure("catalog returned no products");
    },
  },
  {
    name: "order placement path validates (dry run)",
    timeoutMs: 8_000,
    run: async ({ request }) => {
      const response = await request("/api/orders?dryRun=true", {
        method: "POST",
        headers: { "content-type": "application/json", "x-tenant": "smoke-test" },
        body: JSON.stringify({ items: [{ sku: "SMOKE-001", quantity: 1 }], paymentMethod: "test-card" }),
      });
      expectStatus(response, 200, "POST /api/orders?dryRun=true");
    },
  },
];

const baseUrl = process.env.SMOKE_BASE_URL ?? "https://orders.staging.example.com";
const token = process.env.SMOKE_TOKEN ?? "";
const passed = await runSmokeSuite(baseUrl, token, orderServiceChecks);
process.exitCode = passed ? 0 : 1;
```

दो विवरण मायने रखते हैं। version जाँच सिद्ध करती है कि load balancer नए build की ओर route कर रहा है, एक पुराने instance की ओर नहीं, जो एक “सफल” deployment के झूठ होने का एक आश्चर्यजनक रूप से आम तरीक़ा है। और `x-smoke-test` header सर्विस को इन अनुरोधों को व्यावसायिक analytics और rate limits से बाहर रखने देता है।

## कब उपयोग करें

- हर build के बाद, धीमे integration या end-to-end चरणों से पहले, उन builds पर समय बर्बाद करने से बचने के लिए जो शुरू भी नहीं हो सकते।
- हर वातावरण में, production सहित, हर deployment के बाद, promotion या traffic बदलने पर एक स्वचालित द्वार के रूप में।
- एक blue-green deployment में traffic बदलने से पहले या एक canary को उपयोगकर्ताओं के सामने लाने से पहले।
- infrastructure बदलावों (certificate rotation, network नीति, डेटाबेस failover) के बाद जिनमें कोड बदलाव शामिल नहीं लेकिन जो बुनियादी बातें तोड़ सकते हैं।
- एक manual testing टीम को एक build सौंपते समय, ताकि वे एक ऐसे build पर एक दिन न खोएँ जो आगमन पर ही मृत था।

## कब उपयोग न करें

- एक वास्तविक regression suite के प्रतिस्थापन के रूप में। पास होने वाला एक smoke test आपको बताता है कि सिस्टम जीवित है, यह नहीं कि यह सही है।
- अपनी production monitoring के रूप में। एक smoke test प्रति deployment एक बार चलता है; बाहर से निरंतर जाँचें [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/) की हैं।
- एक liveness या readiness probe के रूप में। orchestrators उन्हें हर कुछ सेकंड में बुलाते हैं; उन्हें सस्ता होना चाहिए और downstream सर्विसों पर उस तरह निर्भर नहीं होना चाहिए जैसे एक smoke test को होना चाहिए। [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) देखें।
- जब एक महत्वपूर्ण पथ का अभ्यास करने का एकमात्र तरीक़ा वास्तविक-दुनिया दुष्प्रभावों (shipping, भुगतान, email) वाला एक write हो और आपके पास कोई test tenant या dry-run मोड न हो। असुरक्षित smoke tests चलाने के बजाय पहले वह क्षमता बनाएँ।
- जब suite कुछ मिनटों से आगे बढ़ गया हो। उस बिंदु पर यह भेष में एक regression suite है: इसे बाँटें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विनाशकारी, वातावरण-विशिष्ट विफलताओं को सेकंडों में पकड़ता है | डिज़ाइन से उथला, इसलिए यह अधिकांश वास्तविक bugs चूकता है |
| मृत builds पर लंबे test चरण चलाने की लागत बचाता है | production में test tenants, dry-run flags, या सुरक्षित endpoints चाहिए |
| rollouts और rollbacks के लिए एक स्पष्ट, स्वचालित हाँ या ना देता है | flaky जाँचें deployments रोकती हैं और भरोसा जल्दी घटाती हैं |
| वास्तविक configuration, secrets, और network routes सत्यापित करता है | धीमा होने तक “बस एक और” जाँच जोड़ने का निरंतर दबाव |
| लिखने में सस्ता और समझने में आसान | अगर टीमें इसे पूर्ण कवरेज समझें तो झूठा आत्मविश्वास बना सकता है |

केंद्रीय तनाव विस्तार बनाम गति है। आपकी जोड़ी हर जाँच द्वार को अधिक जानकारीपूर्ण और धीमा बनाती है, और smoke tests अपना स्थान केवल इतने तेज़ होकर अर्जित करते हैं कि बिना किसी की नाराज़गी के हर deployment पर चल सकें। suite को उन विफलताओं तक रखें जो release को निरर्थक बना देंगी (शुरू नहीं हो सकता, डेटा तक नहीं पहुँच सकता, प्रमाणित नहीं कर सकता, मुख्य कार्रवाई नहीं कर सकता) और बाक़ी सब कुछ [regression testing](https://en.wikipedia.org/wiki/Regression_testing) suite या monitoring में धकेलें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **suite को application के साथ version करें।** नई महत्वपूर्ण सुविधाएँ उसी बदलाव में अपनी smoke जाँच लाती हैं।
- **सार्वजनिक प्रवेश बिंदु के विरुद्ध चलाएँ।** DNS, TLS, load balancer, और gateway से गुज़रना ही मुद्दा है; वहीं वातावरण-विशिष्ट टूट-फूट रहती है।
- **version जाँचें।** commit या build संख्या उजागर करें और उस पर assert करें, ताकि आप जानें कि नए कोड ने उत्तर दिया।
- **समर्पित पहचानें उपयोग करें।** एक smoke-test उपयोगकर्ता और tenant, जाँचों की ज़रूरत तक सीमित अनुमतियों के साथ, production डेटा साफ़ रखता है और token लीक होने पर नुक़सान सीमित करता है।
- **अधिकतम एक बार पुनः प्रयास करें।** एक पुनः प्रयास एक cold-start झटके को सोख लेता है। अधिक पुनः प्रयास वास्तविक समस्याएँ छिपाते हैं और द्वार को धीमा करते हैं।
- **विफलताओं को कार्रवाई से जोड़ें।** एक विफल post-deployment smoke test को rollout को स्वचालित रूप से रोकना या पलटना चाहिए, केवल एक संदेश post नहीं करना चाहिए।
- **sanity tests से अलग करें।** सामान्य उपयोग में, एक smoke test पूरे सिस्टम में व्यापक और उथला है, जबकि एक sanity test संकीर्ण है और एक विशिष्ट सुधार के बाद एक क्षेत्र जाँचता है। दोनों तेज़ हैं; वे अलग प्रश्नों के उत्तर देते हैं।
- **जाँचों का पुनः उपयोग करें।** वही scripted यात्राएँ अक्सर अच्छे [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/) probes बनाती हैं। कोड साझा करें, लेकिन monitoring को deployments पर सवारी करने के बजाय अपने alerting के साथ एक schedule पर चलाएँ।
- **pyramid का ध्यान रखें।** [टेस्ट पिरामिड](../टेस्ट-पिरामिड/) में, smoke tests शीर्ष पर एक पतला टुकड़ा हैं: संख्या में कम, शुरू से अंत तक, और जान-बूझकर वह जगह नहीं जहाँ आप कवरेज पाने की कोशिश करते हैं।

## ज्ञात उपयोग

- स्टीव मैककोनेल ने 1990 के दशक में Microsoft और अन्यत्र “daily build and smoke test” अभ्यास का वर्णन किया, जहाँ हर दिन के build को उपयोग योग्य माने जाने से पहले एक smoke test पास करना होता था।
- जेज़ हम्बल और David Farley की deployment pipeline में एक मानक कदम के रूप में deployment के बाद हर वातावरण के विरुद्ध चलाए smoke tests शामिल हैं।
- कुबेरनेटीज़ Helm chart tests (`helm test`) समर्थित करता है, जो आमतौर पर एक release के विरुद्ध post-install smoke जाँचें चलाने के लिए उपयोग होते हैं।
- स्पिनेकर और Argo Rollouts एक deployment को सत्यापन jobs या विश्लेषण कदम चलाने और विफल होने पर स्वचालित रूप से roll back करने देते हैं।
- एज़्योर Pipelines और GitHub Actions deployment workflows में आमतौर पर एक post-deployment सत्यापन job शामिल होता है जो बाद के वातावरणों को नियंत्रित करता है।

## संबंधित पैटर्न

- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): smoke tests इसके चरणों के बीच सस्ते द्वार हैं।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): बार-बार releases को सुरक्षित बनाने के लिए स्वचालित post-deployment जाँचों पर निर्भर है।
- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): एक build smoke test mainline build को भरोसेमंद रखता है।
- [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/): production के विरुद्ध लगातार समान scripted जाँचें चलाता है; smoke tests प्रति deployment एक बार चलते हैं।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): एक endpoint जिसे platform लगातार poll करता है; एक smoke test वास्तविक उपयोगकर्ता पथों का एक बार अभ्यास करता है।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): एक smoke test एक canary पर पहला द्वार है, सांख्यिकीय canary विश्लेषण से पहले।
- [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/): traffic बदलने से पहले निष्क्रिय वातावरण का smoke-test करें।
- [टेस्ट पिरामिड](../टेस्ट-पिरामिड/): smoke tests शीर्ष परत का एक छोटा, जान-बूझकर हिस्सा हैं।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Smoke testing (software)”। <https://en.wikipedia.org/wiki/Smoke_testing_(software)>
- Steve McConnell, “Daily Build and Smoke Test”, *IEEE Software*, vol. 13, no. 4, 1996।
- Steve McConnell, *Rapid Development: Taming Wild Software Schedules*, Microsoft Press, 1996। daily build and smoke test को एक सर्वोत्तम अभ्यास के रूप में शामिल करती है।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004।
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010।
- Martin Fowler, “Continuous Integration”, martinfowler.com। <https://martinfowler.com/articles/continuousIntegration.html>
- Ham Vocke, “The Practical Test Pyramid”, martinfowler.com, 2018। <https://martinfowler.com/articles/practical-test-pyramid.html>
- Microsoft, “Health Endpoint Monitoring pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Danilo Sato, “CanaryRelease”, martinfowler.com, 2014। <https://martinfowler.com/bliki/CanaryRelease.html>
