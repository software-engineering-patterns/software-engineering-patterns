---
title: सेक्शनिंग और वोटिंग
slug: सेक्शनिंग-और-वोटिंग
category: ai-and-ml
kind: pattern
summary: कई LLM calls समानांतर में चलाएँ, या तो एक कार्य के अलग हिस्सों पर (sectioning) या एक ही कार्य पर कई बार (voting), और उनके outputs को कोड में जोड़ें।
aliases:
  - सेक्शनिंग और वोटिंग
  - खंडन और मतदान
  - समानांतरीकरण वर्कफ़्लो
  - एलएलएम फ़ैन-आउट
  - स्व-संगति
  - Sectioning and Voting
  - Parallelization Workflow
  - LLM Fan-Out
  - Self-Consistency (voting variant)
tags:
  - llm
  - workflows
  - parallelism
  - ensembles
  - reliability
related:
  - स्कैटर-गैदर
  - फ़ोर्क-जॉइन
  - एन्सेम्बल
  - ऑर्केस्ट्रेटर-वर्कर
  - प्रॉम्प्ट-चेनिंग
  - llm-ऐज़-ए-जज
  - गार्डरेल
  - हेज्ड-रिक्वेस्ट
---
# सेक्शनिंग और वोटिंग

## सारांश

sectioning और voting language model calls को समानांतर में चलाने और परिणामों को प्रोग्रामेटिक रूप से एकत्रित करने के दो तरीके हैं। sectioning एक कार्य को अलग prompts के साथ स्वतंत्र उप-कार्यों में बाँटती है और उन्हें एक ही समय पर चलाती है। voting एक ही कार्य को कई बार चलाती है, विविध prompts या sampling के साथ, और उत्तरों को बहुमत, सीमा, या संघ द्वारा जोड़ती है। दोनों अतिरिक्त calls का व्यापार कम latency (sectioning) या उच्च आत्मविश्वास (voting) के लिए करते हैं।

## अन्य नाम

समानांतरीकरण वर्कफ़्लो (Parallelization Workflow, Anthropic के “Building effective agents” में छाता नाम), एलएलएम फ़ैन-आउट (LLM Fan-Out), समवर्ती ऑर्केस्ट्रेशन (Concurrent Orchestration, बहु-agent संस्करण के लिए Microsoft का शब्द)। voting संस्करण self-consistency decoding से निकटता से संबंधित है।

## उद्देश्य

समवर्ती calls में काम फैलाकर language models से तेज़ या अधिक भरोसेमंद परिणाम पाएँ: हर call को समस्या का एक केंद्रित पहलू दें, या एक ही प्रश्न कई तरीकों से पूछें और किसी भी अकेले उत्तर से अधिक सहमति पर भरोसा करें।

## समस्या

आपकी टीम किसी मनुष्य के देखने से पहले हर pull request पर स्वचालित समीक्षा चाहती है। समीक्षक को सुरक्षा समस्याएँ (injection, कोड में secrets, असुरक्षित deserialization), जोखिम भरे database migrations, और लापता परीक्षण पकड़ने चाहिए।

तीनों माँगने वाला एक prompt असमान परिणाम उत्पन्न करता है। यह अपने अधिकांश शब्द शैली की बारीकियों पर खर्च करता है, migrations का उल्लेख केवल तब करता है जब वे स्पष्ट हों, और सुरक्षा के बारे में असंगत है: इसे एक ही diff पर दो बार चलाएँ और एक run एक SQL injection चिह्नित करता है जबकि दूसरा नहीं। क्योंकि समीक्षा हर push पर चलती है, इसे एक मिनट से कम में समाप्त होना भी चाहिए।

यहाँ दो अलग कमज़ोरियाँ दृश्यमान हैं। कार्य के विशिष्ट पहलू हैं जो एक call के ध्यान के लिए प्रतिस्पर्धा करते हैं, और सबसे महत्वपूर्ण पहलू, सुरक्षा, में runs के बीच उच्च भिन्नता है। एक अकेली क्रमिक call किसी को भी ठीक नहीं कर सकती।

## संदर्भ और प्रभावी कारक

- **स्वतंत्र पहलू ध्यान के लिए प्रतिस्पर्धा करते हैं।** एक साथ पाँच चीज़ें जाँचने को कहा गया model हर एक को कम ध्यान से जाँचता है।
- **model output runs के बीच भिन्न होता है।** sampling के साथ, एक ही prompt अलग निर्णय दे सकता है, और एक अकेला run उस वितरण से एक ड्रॉ है।
- **latency सीमित है।** क्रमिक calls समय budget उड़ा देंगी; समानांतर calls उतने ही tokens खर्च करती हैं लेकिन एक साथ समाप्त होती हैं।
- **लागत calls के साथ बढ़ती है।** हर एक तीन votes के साथ पाँच sections प्रति अनुरोध पंद्रह calls है।
- **त्रुटियाँ असममित हैं।** एक vulnerability चूकना एक झूठे अलार्म से बदतर है, इसलिए एकत्रीकरण नियम को वहाँ सावधानी की ओर झुकना चाहिए जहाँ यह मायने रखता है।
- **एकत्रीकरण को तुलनीय outputs चाहिए।** आप केवल तब votes गिन सकते हैं जब उत्तर एक संरचित, तुलनीय रूप में वापस आएँ।

## समाधान

फैलाएँ, फिर कोड में एकत्रित करें। फैलाव model calls पर लागू समानांतर [fork-join model](https://en.wikipedia.org/wiki/Fork%E2%80%93join_model) है; एकत्रीकरण साधारण, नियतात्मक तर्क है।

**Sectioning** कार्य को स्वतंत्र उप-कार्यों में बाँटती है, हर एक अपने prompt और अक्सर अपने context के साथ। सामान्य उपयोग:

- एक ही artifact के विभिन्न पहलुओं की समीक्षा (सुरक्षा, प्रदर्शन, accessibility)।
- मुख्य प्रतिक्रिया के समानांतर एक guardrail जाँच चलाना, ताकि screening कोई latency न जोड़े। Anthropic नोट करता है कि यह एक call से उत्तर देने और ख़ुद की निगरानी दोनों करने को कहने से बेहतर काम करता है।
- एक लंबे दस्तावेज़ के स्वतंत्र खंडों को संसाधित करना।

**Voting** एक ही उप-कार्य को कई बार चलाती है और उत्तरों को जोड़ती है। विविधता विभिन्न prompts, विभिन्न models, या sampling temperature से आती है। एकत्रीकरण नियमों में शामिल हैं:

- **बहुमत**: सबसे सामान्य उत्तर जीतता है, जैसे तर्क समस्याओं के लिए self-consistency में।
- **सीमा**: अगर n में से कम से कम k votes सहमत हों तो कार्य करें। उच्च-लागत चूकों के लिए k घटाएँ (अगर कोई भी समीक्षक एक vulnerability पाता है तो चिह्नित करें); झूठे सकारात्मकों को घटाने के लिए k बढ़ाएँ (सामग्री को केवल तब रोकें जब अधिकांश समीक्षक सहमत हों)।
- **संघ**: हर विशिष्ट निष्कर्ष इकट्ठा करें, दोहराव हटाकर।

प्रतिभागी हैं:

- **Splitter**: sections या voters परिभाषित करता है और हर prompt बनाता है।
- **Workers**: संरचित outputs के साथ स्वतंत्र, समवर्ती model calls।
- **Aggregator**: कोड जो sections merge करता है या votes गिनता है, लापता या विफल परिणामों को संभालते हुए।

यह messaging [स्कैटर-गैदर](../स्कैटर-गैदर/) पैटर्न का LLM संस्करण है, और voting संस्करण शास्त्रीय [ensemble learning](https://en.wikipedia.org/wiki/Ensemble_learning) और [N-version programming](https://en.wikipedia.org/wiki/N-version_programming) की प्रतिध्वनि है। जो इसे [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/) से अलग करता है वह यह है कि विभाजन अनुरोध आने से पहले कोड में तय है; एक orchestrator run time पर उप-कार्य तय करता है। यह [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/) से इसमें भिन्न है कि sections एक-दूसरे पर निर्भर नहीं, इसलिए वे एक साथ चल सकते हैं।

## संरचना

```mermaid
flowchart LR
    PR[Pull request diff] --> S{Splitter}
    S --> Sec[Security section]
    S --> Mig[Migration section]
    S --> Tst[Test coverage section]
    Sec --> V1[Voter A]
    Sec --> V2[Voter B]
    Sec --> V3[Voter C]
    V1 --> T{Threshold: any flag}
    V2 --> T
    V3 --> T
    T --> Agg[Aggregator]
    Mig --> Agg
    Tst --> Agg
    Agg --> Rev[Review comment]
```

splitter तीन sections समवर्ती रूप से शुरू करता है। सुरक्षा section स्वयं एक vote है: तीन अलग शब्दों वाले समीक्षक एक ही diff की जाँच करते हैं, और एक निष्कर्ष सामने लाने के लिए कोई एक चिह्न पर्याप्त है। migration और परीक्षण sections हर एक एक बार चलते हैं। aggregator उन सबकी प्रतीक्षा करता है (एक timeout के साथ), निष्कर्ष merge करता है, और एक अकेली समीक्षा post करता है।

## उदाहरण

नीचे के helpers सामान्य हैं: `runSections` नामित उप-कार्यों को समवर्ती रूप से चलाता है और विफलताएँ सहन करता है, और `vote` एक कार्य को कई तरीकों से चलाता है और एक सीमा लागू करता है। समीक्षा कोड दोनों उपयोग करता है।

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; temperature?: number; json?: boolean; signal?: AbortSignal }): Promise<string>;
}

interface Finding { file: string; line: number | null; severity: "low" | "medium" | "high"; message: string }

type SectionResult<T> = { name: string; ok: true; value: T } | { name: string; ok: false; error: string };

async function runSections<T>(
  sections: Record<string, (signal: AbortSignal) => Promise<T>>,
  timeoutMs: number,
): Promise<SectionResult<T>[]> {
  const signal = AbortSignal.timeout(timeoutMs);
  const entries = Object.entries(sections);
  const settled = await Promise.allSettled(entries.map(([, run]) => run(signal)));
  return settled.map((s, i) => {
    const name = entries[i][0];
    return s.status === "fulfilled"
      ? { name, ok: true, value: s.value }
      : { name, ok: false, error: s.reason instanceof Error ? s.reason.message : String(s.reason) };
  });
}

async function vote(
  voters: ((signal: AbortSignal) => Promise<Finding[]>)[],
  minAgreeing: number,
  signal: AbortSignal,
): Promise<Finding[]> {
  const ballots = (await Promise.allSettled(voters.map((v) => v(signal))))
    .filter((b): b is PromiseFulfilledResult<Finding[]> => b.status === "fulfilled")
    .map((b) => b.value);
  if (ballots.length === 0) throw new Error("all voters failed");

  // Two findings are the same issue if they point at the same file and line.
  const tally = new Map<string, { finding: Finding; votes: number }>();
  for (const ballot of ballots) {
    const seen = new Set<string>();
    for (const f of ballot) {
      const key = `${f.file}:${f.line ?? "*"}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = tally.get(key) ?? { finding: f, votes: 0 };
      entry.votes++;
      if (f.severity === "high") entry.finding = f; // keep the most severe wording
      tally.set(key, entry);
    }
  }
  return [...tally.values()].filter((e) => e.votes >= minAgreeing).map((e) => e.finding);
}

function parseFindings(raw: string): Finding[] {
  const data = JSON.parse(raw) as { findings?: Finding[] };
  return Array.isArray(data.findings) ? data.findings : [];
}

const OUTPUT_RULE = 'Reply with JSON {"findings": [{"file", "line", "severity", "message"}]}. Return an empty list if you find nothing.';

const SECURITY_PROMPTS = [
  "You are an application security engineer. Look for injection, authentication flaws, and secrets in code.",
  "You are a penetration tester. Describe how an attacker could abuse any change in this diff.",
  "Check this diff against the OWASP Top 10. Report only concrete, line-level problems.",
];

export async function reviewPullRequest(model: ModelClient, diff: string) {
  const ask = (system: string, temperature: number) => async (signal: AbortSignal) =>
    parseFindings(await model.complete({ system: `${system}\n${OUTPUT_RULE}`, prompt: diff, temperature, json: true, signal }));

  const results = await runSections<Finding[]>(
    {
      security: (signal) => vote(SECURITY_PROMPTS.map((p) => ask(p, 0.7)), 1, signal), // any single flag counts
      migrations: ask("Review database migrations for locking, data loss, and missing rollbacks.", 0),
      tests: ask("Identify changed behavior that has no corresponding test change.", 0),
    },
    45_000,
  );

  const findings = results.flatMap((r) => (r.ok ? r.value.map((f) => ({ section: r.name, ...f })) : []));
  const failed = results.filter((r) => !r.ok).map((r) => r.name);
  return { findings, failed };
}
```

एक CI job में उपयोग। एक विफल section रिपोर्ट किया जाता है, कभी चुपचाप “कोई निष्कर्ष नहीं” के रूप में नहीं माना जाता।

```typescript
declare const model: ModelClient;
declare function getDiff(prNumber: number): Promise<string>;
declare function postReviewComment(prNumber: number, body: string): Promise<void>;

const pr = 1842;
const { findings, failed } = await reviewPullRequest(model, await getDiff(pr));

const lines = findings.map((f) => `- **${f.severity}** (${f.section}) ${f.file}${f.line ? ":" + f.line : ""}: ${f.message}`);
if (failed.length > 0) lines.push(`_Sections that did not complete: ${failed.join(", ")}. Review those areas manually._`);
await postReviewComment(pr, lines.length > 0 ? lines.join("\n") : "Automated review found no issues.");
```

सुरक्षा के लिए सीमा 3 में से 1 है क्योंकि एक चूकी vulnerability एक झूठे अलार्म से कहीं अधिक खर्च करती है जिसे एक मनुष्य सेकंडों में ख़ारिज करता है। एक स्वचालित कार्रवाई के लिए, जैसे एक merge रोकना, आप इसे 2 तक बढ़ाएँगे।

## कब उपयोग करें

- एक कार्य के स्वतंत्र पहलू हैं जिनमें से हर एक एक model के पूरे ध्यान के योग्य है (सुरक्षा, accessibility, लहजा, तथ्यात्मक सटीकता)।
- आपको एक guardrail या moderation जाँच चाहिए और इसकी latency क्रमिक रूप से जोड़ने का जोखिम नहीं उठा सकते।
- एकल-run उत्तर भिन्न होते हैं और एक ग़लत उत्तर महँगा है, इसलिए कई प्रयासों में सहमति अतिरिक्त calls के लायक है।
- inputs स्वाभाविक रूप से उन खंडों में बँटते हैं जिन्हें स्वतंत्र रूप से संसाधित किया जा सकता है (एक अनुबंध के पृष्ठ, एक diff में files)।
- आप एक tune योग्य precision और recall knob चाहते हैं: vote सीमा।

## कब उपयोग न करें

- उप-कार्य एक-दूसरे के output पर निर्भर हैं। [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/) उपयोग करें।
- सही विभाजन input पर निर्भर है और पहले से नहीं लिखा जा सकता। [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/) उपयोग करें।
- model यादृच्छिक रूप से के बजाय लगातार ग़लत है। एक ही पक्षपाती model से votes एक ही ग़लती पर सहमत होते हैं; prompt, data, या model ठीक करें।
- उत्तर खुले-अंत वाला text है जिसके संस्करणों की तुलना या गिनती का कोई सार्थक तरीका नहीं। इसके बजाय उम्मीदवारों में से चुनने के लिए एक [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/) पर विचार करें।
- budget या rate सीमाएँ आपकी वर्तमान call मात्रा का एक गुणज नहीं सोख सकतीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| sectioning क्रमिक calls की तुलना में वास्तविक समय घटाती है | token लागत sections और voters की संख्या के साथ बढ़ती है |
| केंद्रित prompts हर पहलू पर सटीकता सुधारते हैं | sections cross-पहलू context खो देते हैं (एक निष्कर्ष जो सुरक्षा और प्रदर्शन दोनों में फैला है) |
| voting भिन्नता घटाती है और एक आत्मविश्वास संकेत देती है | सहसंबद्ध त्रुटियाँ voting में अपरिवर्तित बचती हैं |
| सीमा एक स्पष्ट precision और recall dial देती है | एकत्रीकरण को संरचित, तुलनीय outputs और दोहराव-हटाने का तर्क चाहिए |
| आंशिक विफलताएँ शालीनता से घटती हैं | समवर्ती calls के विस्फोट rate सीमाओं से टकराते हैं |

केंद्रीय तनाव एक ओर विविधता और स्वतंत्रता और दूसरी ओर लागत और सहसंबंध के बीच है। voting केवल तब मदद करती है जब voters अलग तरह से ग़लती करते हैं; temperature शून्य पर तीन समान prompts तीन बार भुगतान किया गया एक vote है। जानबूझकर विविधता ख़रीदें (विभिन्न framings, विभिन्न models, विभिन्न context टुकड़े) और मापें कि क्या ensemble वास्तव में आपके मूल्यांकन समूह पर सबसे अच्छे अकेले voter को हराता है। अगर नहीं, तो आप सहमति के भ्रम के लिए भुगतान कर रहे हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **समवर्तिता सीमित करें।** एक semaphore या [बल्कहेड](../बल्कहेड/) पैटर्न उपयोग करें ताकि समीक्षाओं का एक विस्फोट प्रदाता rate सीमाओं से अधिक न हो।
- **फैलाव को time-box करें।** पूरे फैलाव को एक [टाइमआउट](../टाइमआउट/) दें और तय करें कि एक लापता section का क्या मतलब है। “समाप्त नहीं हुआ” को कभी “कुछ नहीं मिला” न मानें।
- **outputs को संरचित करें।** votes को तुलनीय उत्तर चाहिए: labels, अंक, या स्थिर keys के साथ निष्कर्ष। मुक्त text को गिनती से पहले एक सामान्यीकरण चरण चाहिए।
- **सावधानी से दोहराव हटाएँ।** दो समीक्षक एक ही bug का अलग वर्णन कर सकते हैं। स्थान पर key करें या एक embedding समानता सीमा उपयोग करें।
- **guardrails बगल में चलाएँ, अंदर नहीं।** मुख्य प्रतिक्रिया के समानांतर एक अलग screening call मूल्यांकन करना आसान और इसके काम से बात करके हटाना कठिन है; [गार्डरेल](../गार्डरेल/) देखें।
- **hedging से अलग करें।** [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/) भी दोहराई calls भेजते हैं, लेकिन tail latency घटाने के लिए पहली प्रतिक्रिया लेते हैं। voting गुणवत्ता सुधारने के लिए सबकी प्रतीक्षा करती है।
- **एकत्रित का मूल्यांकन करें।** सहमति दरें ट्रैक करें। लगातार सर्वसम्मत सहमति सुझाती है कि आप voters हटा सकते हैं; लगातार विभाजन एक अस्पष्ट prompt का सुझाव देते हैं।

## ज्ञात उपयोग

- एंथ्रोपिक का “Building effective agents” guardrails के लिए और model प्रदर्शन के विभिन्न पहलुओं का परीक्षण करने वाले स्वचालित मूल्यांकनों के लिए sectioning का, और सीमाओं के साथ कोड vulnerability समीक्षा और अनुचित-सामग्री पहचान के लिए voting का वर्णन करता है।
- स्व-संगति decoding (Wang और अन्य, 2022) कई chain-of-thought उत्तरों का नमूना लेती है और बहुमत लेती है, अंकगणित और सामान्य ज्ञान तर्क benchmarks पर सटीकता सुधारती है।
- मिक्सचर-ऑफ़-एजेंट्स (Wang और अन्य, 2024) कई models को समानांतर में चलाता है और एक अन्य model से उनकी प्रतिक्रियाएँ एकत्रित करवाता है।
- माइक्रोसॉफ़्ट का agent orchestration मार्गदर्शन समवर्ती orchestration प्रलेखित करता है, और LangGraph और Vercel AI SDK सहित frameworks समानांतर LLM workflows प्रलेखित करते हैं।

## संबंधित पैटर्न

- [स्कैटर-गैदर](../स्कैटर-गैदर/): वह messaging पैटर्न जिसे यह model calls पर लागू करता है।
- [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/): अंतर्निहित समवर्तिता संरचना।
- [एन्सेम्बल](../एन्सेम्बल/): कई प्रशिक्षित models को जोड़ने की शास्त्रीय machine learning तकनीक, जिसे voting prompt स्तर पर दर्पण करती है।
- [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/): समानांतर workers जिनके उप-कार्य run time पर एक model द्वारा चुने जाते हैं।
- [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/): निर्भर चरणों के लिए क्रमिक समकक्ष।
- [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/): एक वैकल्पिक aggregator जो votes गिनने के बजाय उम्मीदवारों को चुनता या अंक देता है।
- [गार्डरेल](../गार्डरेल/): एक सामान्य sectioning उपयोग, मुख्य call के समानांतर screening।
- [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/): गुणवत्ता के बजाय latency के लिए दोहराई calls।

## संदर्भ और आगे पढ़ने के लिए

- Erik Schluntz और Barry Zhang, “Building effective agents”, Anthropic Engineering, दिसंबर 2024। <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, GitHub पर claude-cookbooks repository, “patterns/agents” निर्देशिका, जिसमें एक parallelization उदाहरण शामिल है। <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Xuezhi Wang और अन्य, “Self-Consistency Improves Chain of Thought Reasoning in Language Models”, ICLR 2023। <https://arxiv.org/abs/2203.11171>
- Junlin Wang और अन्य, “Mixture-of-Agents Enhances Large Language Model Capabilities”, 2024। <https://arxiv.org/abs/2406.04692>
- Yilun Du और अन्य, “Improving Factuality and Reasoning in Language Models through Multiagent Debate”, 2023। <https://arxiv.org/abs/2305.14325>
- Microsoft, “AI agent orchestration patterns”, Azure Architecture Center। concurrent orchestration कवर करता है। <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। “Scatter-Gather” देखें। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Wikipedia, “Ensemble learning”। <https://en.wikipedia.org/wiki/Ensemble_learning>
