---
title: इवैल्यूएटर-ऑप्टिमाइज़र
slug: इवैल्यूएटर-ऑप्टिमाइज़र
category: ai-and-ml
kind: pattern
summary: एक LLM call एक उम्मीदवार उत्पन्न करती है, दूसरी इसे स्पष्ट मानदंडों के विरुद्ध मूल्यांकित करती है और प्रतिक्रिया देती है, और loop तब तक दोहराता है जब तक उम्मीदवार पास न हो या एक budget समाप्त न हो।
aliases:
  - मूल्यांकक-अनुकूलक
  - जनरेटर-आलोचक
  - उत्पन्न-आलोचना-परिष्कार
  - आलोचक लूप
  - Evaluator-Optimizer
  - Generator-Critic
  - Generate-Critique-Refine
  - Critic Loop
tags:
  - llm
  - workflows
  - evaluation
  - iterative-refinement
  - quality
related:
  - रिफ़्लेक्शन-एजेंट
  - llm-ऐज़-ए-जज
  - प्रॉम्प्ट-चेनिंग
  - गार्डरेल
  - ऑर्केस्ट्रेटर-वर्कर
  - ह्यूमन-इन-द-लूप
  - रीट्राई
  - स्ट्रक्चर्ड-आउटपुट
---
# इवैल्यूएटर-ऑप्टिमाइज़र

## सारांश

evaluator-optimizer पैटर्न दो भूमिकाओं को एक loop में जोड़ता है। एक generator (optimizer) एक उम्मीदवार उत्तर उत्पन्न करता है; एक evaluator इसे स्पष्ट मानदंडों के विरुद्ध जाँचता है और विशिष्ट प्रतिक्रिया के साथ एक निर्णय लौटाता है; generator उस प्रतिक्रिया का उपयोग करके संशोधन करता है। loop तब रुकता है जब evaluator स्वीकृत करता है या एक पुनरावृत्ति budget पहुँचता है। यह तब काम करता है जब आप यह बता सकें कि “अच्छा” कैसा दिखता है, एक बार में इसे उत्पन्न करने से अधिक आसानी से।

## अन्य नाम

जनरेटर-आलोचक (Generator-Critic), उत्पन्न-आलोचना-परिष्कार (Generate-Critique-Refine), आलोचक लूप (Critic Loop)। जब एक ही model एक अलग evaluator भूमिका के बिना अपने output की आलोचना करता है, तो तकनीक को आमतौर पर self-refinement या [रिफ़्लेक्शन (एजेंट)](../रिफ़्लेक्शन-एजेंट/) कहा जाता है।

## उद्देश्य

एक-बार के generation को एक छोटे, प्रतिक्रिया-चालित संशोधन loop में बदलकर स्पष्ट, जाँचने योग्य मानदंडों वाले कार्यों पर output गुणवत्ता बढ़ाएँ, जैसे एक लेखक एक संपादक के नोट्स के बाद एक मसौदा सुधारता है।

## समस्या

आपका product ग्यारह भाषाओं में ship होता है। हर release, कुछ सौ नई interface strings और release notes को German में अनुवाद की ज़रूरत होती है। एक अकेली model call ठीक-ठाक अनुवाद देती है, लेकिन localization प्रमुख समस्याओं के वही वर्ग पाती रहती हैं: अनौपचारिक “du” वहाँ घुस आता है जहाँ product औपचारिक “Sie” उपयोग करता है, शब्दावली शब्द असंगत रूप से अनुवादित (एक string में “workspace” को “Arbeitsbereich” और दूसरी में “Workspace”), `{count}` जैसे placeholders गिराए या बदले गए, और button labels जो overflow करते हैं क्योंकि German लंबी चलती है।

यह सब एक prompt में माँगना थोड़ा मदद करता है। model अभी भी कुछ strings पर कुछ नियम चूकता है, और कोई नहीं जानता कि कौन से जब तक एक समीक्षक हर पंक्ति न पढ़े। प्रमुख नोटिस करती हैं कि जब वे एक विशिष्ट समस्या की ओर इशारा करती हैं (“यह du उपयोग करता है; हमारी शैली Sie है”), model अगली कोशिश में इसे विश्वसनीय रूप से ठीक करता है। model वह सुधार सकता है जो यह पहली बार में लगातार सही नहीं कर सकता।

## संदर्भ और प्रभावी कारक

- **मानदंड स्पष्ट हैं।** शैली मार्गदर्शिकाएँ, शब्दावलियाँ, लंबाई सीमाएँ, और placeholder नियम लिखे और जाँचे जा सकते हैं।
- **प्रतिक्रिया मापने योग्य रूप से मदद करती है।** model तब सुधरता है जब विशिष्ट रूप से बताया जाए कि क्या ग़लत है, जो वह शर्त है जो एक loop को सार्थक बनाती है।
- **कुछ जाँचें नियतात्मक हैं, दूसरों को निर्णय चाहिए।** placeholder संरक्षण एक regular expression है; स्वाभाविक लहजा नहीं।
- **हर round खर्च करता है।** हर पुनरावृत्ति दो model calls और latency जोड़ती है।
- **evaluators ग़लत हो सकते हैं।** एक उदार evaluator ख़राब output स्वीकृत करता है; एक कठोर वाला कभी कुछ स्वीकृत नहीं करता, और एक पक्षपाती वाला ग़लत गुणों को पुरस्कृत करता है।
- **loops दोलन कर सकते हैं।** एक मुद्दा ठीक करना दूसरा फिर से ला सकता है, इसलिए बाद के उम्मीदवार हमेशा बेहतर नहीं होते।

## समाधान

भूमिकाओं को अलग करें और evaluator को एक rubric दें।

प्रतिभागी हैं:

- **Generator (optimizer)**: एक LLM call जो कार्य से, और बाद के rounds में, पिछले उम्मीदवार और evaluator की प्रतिक्रिया से एक उम्मीदवार उत्पन्न करती है।
- **Evaluator**: एक LLM call (और, जहाँ संभव हो, नियतात्मक कोड) जो उम्मीदवार को नामित मानदंडों के विरुद्ध अंक देती है और कार्रवाई योग्य प्रतिक्रिया के साथ एक पास या विफल निर्णय लौटाती है। evaluator के रूप में एक LLM उपयोग करना एक loop के अंदर लागू [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/) तकनीक है।
- **Rubric**: स्पष्ट मानदंड, आदर्श रूप से पास और विफल के उदाहरणों के साथ। यह पैटर्न में सबसे महत्वपूर्ण artifact है।
- **Loop नियंत्रक**: कोड जो rounds चलाता है, पुनरावृत्ति budget लागू करता है, अब तक का सबसे अच्छा उम्मीदवार ट्रैक करता है, और तय करता है कि budget समाप्त होने पर क्या लौटाना है।

सस्ती नियतात्मक जाँचें पहले रखें। अगर placeholder लापता है, तो लहजे का न्याय करने पर एक model call खर्च करने का कोई कारण नहीं; कोड जाँच मुफ़्त में सटीक प्रतिक्रिया उत्पन्न करती है। निर्णय की ज़रूरत वाले मानदंडों के लिए LLM evaluator उपयोग करें।

यह पड़ोसियों से कैसे भिन्न है:

- [रिफ़्लेक्शन (एजेंट)](../रिफ़्लेक्शन-एजेंट/) से: reflection का आमतौर पर मतलब है एक model अपने काम की आलोचना करता है, अक्सर उसी context में। evaluator-optimizer evaluator को एक अलग prompt, rubric, और कभी-कभी एक अलग model देता है, जो अपने output को स्वीकृत करने की प्रवृत्ति घटाता है।
- [गार्डरेल](../गार्डरेल/) से: guardrails नीति का उल्लंघन करने वाले output को रोकते या filter करते हैं। evaluator अगले उम्मीदवार को सुधारने के लिए प्रतिक्रिया लौटाता है।
- [रीट्राई](../रीट्राई/) से: एक retry एक क्षणिक विफलता के बाद वही अनुरोध दोहराता है। यहाँ हर round नई जानकारी वहन करता है।
- एक [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/) gate से: एक gate आमतौर पर एक कोड जाँच है; एक evaluator उन गुणों का न्याय कर सकता है जिन्हें कोड नहीं माप सकता।

loop भाषा प्रतिक्रिया द्वारा निर्देशित [hill climbing](https://en.wikipedia.org/wiki/Hill_climbing) का एक रूप है, और यह इसकी कमज़ोरी साझा करता है: यह स्थानीय रूप से सुधरता है और ठहर या भटक सकता है। सीमित rounds और अब-तक-का-सर्वश्रेष्ठ ट्रैकिंग वैकल्पिक अतिरिक्त नहीं हैं।

## संरचना

```mermaid
flowchart LR
    T[Task + rubric] --> G[Generator]
    G --> C[Candidate]
    C --> D{Deterministic checks}
    D -- fail --> FB[Feedback]
    D -- pass --> E{LLM evaluator}
    E -- fail --> FB
    FB --> G
    E -- pass --> Out[Accepted output]
    FB -. budget exhausted .-> Best[Best candidate + issues for human review]
```

generator एक उम्मीदवार उत्पन्न करता है। कोड जाँचें पहले चलती हैं; अगर वे पास होती हैं, तो LLM evaluator rubric के विरुद्ध उम्मीदवार को अंक देता है। कोई भी विफलता अगले generation round के लिए विशिष्ट प्रतिक्रिया बनती है। नियंत्रक सबसे अधिक अंक वाले उम्मीदवार को याद रखता है, और जब budget समाप्त होता है तो यह उस उम्मीदवार को अनसुलझे मुद्दों के साथ लौटाता है, ताकि एक व्यक्ति काम पूरा कर सके।

## उदाहरण

नीचे का loop UI strings का German में अनुवाद करता है। कोड placeholders और लंबाई जाँचता है; model औपचारिकता, शब्दावली उपयोग, और सटीकता का मूल्यांकन करता है।

```typescript
interface ModelClient {
  complete(req: { model: string; system: string; prompt: string; json?: boolean; temperature?: number }): Promise<string>;
}

interface UiString { key: string; source: string; maxLength: number }
interface Verdict { pass: boolean; score: number; issues: string[] }
interface Outcome { key: string; text: string; accepted: boolean; rounds: number; issues: string[] }

const GLOSSARY: Record<string, string> = { workspace: "Arbeitsbereich", invoice: "Rechnung", "sign in": "anmelden" };

const RUBRIC = [
  "1. Formal address: use Sie, never du.",
  "2. Glossary terms must use exactly the given German term.",
  "3. Meaning must match the source; no additions or omissions.",
  "4. Natural, idiomatic German for a software interface.",
].join("\n");

function checkMechanics(s: UiString, text: string): string[] {
  const issues: string[] = [];
  const placeholders = s.source.match(/\{\w+\}/g) ?? [];
  for (const p of placeholders) if (!text.includes(p)) issues.push(`Placeholder ${p} must appear unchanged.`);
  if (text.length > s.maxLength) issues.push(`Text is ${text.length} characters; limit is ${s.maxLength}. Shorten it.`);
  return issues;
}

export class TranslationLoop {
  constructor(private readonly model: ModelClient, private readonly maxRounds = 3) {}

  private async generate(s: UiString, previous?: { text: string; issues: string[] }): Promise<string> {
    const glossary = Object.entries(GLOSSARY).map(([en, de]) => `${en} = ${de}`).join("; ");
    const prompt = previous
      ? `Source: ${s.source}\nYour previous translation: ${previous.text}\nFix these issues:\n- ${previous.issues.join("\n- ")}`
      : `Source: ${s.source}`;
    const raw = await this.model.complete({
      model: "writer",
      system: `Translate English UI text to German. Rules:\n${RUBRIC}\nGlossary: ${glossary}\nMax ${s.maxLength} characters. Reply with the translation only.`,
      prompt,
      temperature: 0.3,
    });
    return raw.trim();
  }

  private async evaluate(s: UiString, text: string): Promise<Verdict> {
    const mechanical = checkMechanics(s, text);
    if (mechanical.length > 0) return { pass: false, score: 0, issues: mechanical };

    const raw = await this.model.complete({
      model: "reviewer",
      system: [
        "You review German UI translations against this rubric:",
        RUBRIC,
        `Glossary: ${JSON.stringify(GLOSSARY)}`,
        "Be strict but specific. Each issue must say what to change.",
        'Reply as JSON {"score": 0-10, "issues": string[]}. An empty issues list means it passes.',
      ].join("\n"),
      prompt: `Source: ${s.source}\nTranslation: ${text}`,
      json: true,
      temperature: 0,
    });
    try {
      const v = JSON.parse(raw) as { score?: number; issues?: string[] };
      const issues = Array.isArray(v.issues) ? v.issues : ["Evaluator returned no issue list."];
      const score = typeof v.score === "number" ? v.score : 0;
      return { pass: issues.length === 0 && score >= 8, score, issues };
    } catch {
      return { pass: false, score: 0, issues: ["Evaluator output was not valid JSON."] };
    }
  }

  async translate(s: UiString): Promise<Outcome> {
    let best = { text: "", score: -1, issues: [] as string[] };
    let previous: { text: string; issues: string[] } | undefined;

    for (let round = 1; round <= this.maxRounds; round++) {
      const text = await this.generate(s, previous);
      const verdict = await this.evaluate(s, text);
      if (verdict.score > best.score) best = { text, score: verdict.score, issues: verdict.issues };
      if (verdict.pass) return { key: s.key, text, accepted: true, rounds: round, issues: [] };
      previous = { text, issues: verdict.issues };
    }
    return { key: s.key, text: best.text, accepted: false, rounds: this.maxRounds, issues: best.issues };
  }
}
```

इसे एक batch पर चलाना, अस्वीकृत strings को evaluator के नोट्स के साथ एक मानव अनुवादक के पास route करते हुए:

```typescript
declare const model: ModelClient;
declare function saveTranslation(key: string, locale: string, text: string): Promise<void>;
declare function queueForTranslator(outcome: Outcome): Promise<void>;

const strings: UiString[] = [
  { key: "billing.invoice_ready", source: "Your invoice for {month} is ready to download.", maxLength: 70 },
  { key: "workspace.invite", source: "Invite people to your workspace", maxLength: 40 },
  { key: "auth.signin_prompt", source: "Sign in to continue", maxLength: 30 },
];

const loop = new TranslationLoop(model, 3);
for (const s of strings) {
  const outcome = await loop.translate(s);
  if (outcome.accepted) await saveTranslation(outcome.key, "de-DE", outcome.text);
  else await queueForTranslator(outcome);
  console.info(`${outcome.key}: ${outcome.accepted ? "accepted" : "needs review"} after ${outcome.rounds} round(s)`);
}
```

कोड में दो विकल्प सबसे अधिक मायने रखते हैं। evaluator generator से एक अलग prompt (और यहाँ एक अलग model नाम) के साथ temperature शून्य पर चलता है, जो इसके निर्णयों को अधिक सुसंगत और कम आत्म-प्रशंसक बनाता है। और loop सबसे अच्छा उम्मीदवार लौटाता है, अंतिम नहीं, क्योंकि round तीन का round दो को हराना गारंटीकृत नहीं।

## कब उपयोग करें

- आपके पास स्पष्ट मूल्यांकन मानदंड हैं (एक शैली मार्गदर्शिका, एक rubric, परीक्षण, एक शब्दावली) जिन्हें एक model या कोड लागू कर सकता है।
- एक मसौदे पर मानव प्रतिक्रिया प्रदर्शनीय रूप से परिणाम सुधारती है, और एक model समान प्रतिक्रिया दे सकता है।
- पहले-पास गुणवत्ता निकट है लेकिन विश्वसनीय नहीं, और कुछ अतिरिक्त calls की लागत त्रुटियों की लागत की तुलना में छोटी है।
- कुछ मानदंड नियतात्मक रूप से जाँचे जा सकते हैं (placeholders, लंबाई, compile होता है, परीक्षण पास होते हैं), loop को सटीक, सस्ती प्रतिक्रिया देते हुए।
- सामान्य क्षेत्र: बारीकियों के साथ अनुवाद, एक सख़्त शैली मार्गदर्शिका के अनुसार लेखन, कोड जिसे परीक्षण पास करने होंगे, और search कार्य जहाँ evaluator तय करता है कि और search की ज़रूरत है या नहीं।

## कब उपयोग न करें

- आप स्पष्ट नहीं कर सकते कि “बेहतर” का क्या मतलब है। एक अस्पष्ट evaluator अस्पष्ट प्रतिक्रिया और यादृच्छिक भटकाव उत्पन्न करता है।
- evaluator न्याय करने में generator के उत्पन्न करने से बेहतर नहीं; आप वही ग़लतियाँ स्वीकृत करेंगे जो आपने की होतीं।
- अकेली एक नियतात्मक जाँच पर्याप्त है। retries के साथ एक [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/) gate उपयोग करें; एक regular expression का न्याय करने के लिए आपको एक model की ज़रूरत नहीं।
- latency महत्वपूर्ण है और पहला मसौदा आमतौर पर पर्याप्त अच्छा है।
- output सीधे एक अपरिवर्तनीय कार्रवाई में जाता है। एक evaluator त्रुटियाँ घटाता है; यह उच्च-दाँव निर्णयों के लिए [ह्यूमन-इन-द-लूप](../ह्यूमन-इन-द-लूप/) स्वीकृति को प्रतिस्थापित नहीं करता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| वे त्रुटियाँ पकड़ता और ठीक करता है जो एक अकेला pass चूकता है | हर round दो calls की लागत और latency जोड़ता है |
| प्रतिक्रिया विशिष्ट है, इसलिए मानदंड स्पष्ट होने पर संशोधन जल्दी अभिसरित होते हैं | evaluator पक्षपात और उदारता प्राप्त करने योग्य गुणवत्ता को सीमित करते हैं |
| अनसुलझे मुद्दे मानव समीक्षकों के लिए एक स्पष्टीकरण के साथ आते हैं | loops बिना सुधार के दोलन या ठहर सकते हैं |
| सस्ती कोड जाँचों को model निर्णय के साथ मिलाता है | rubric डिज़ाइन और evaluator calibration वास्तविक प्रयास लेते हैं |
| evaluator अंक गुणवत्ता telemetry के रूप में भी काम करते हैं | generator user के बजाय evaluator को संतुष्ट करना सीख सकता है |

केंद्रीय तनाव evaluator की सख़्ती और loop के अभिसरण के बीच है। एक सख़्त evaluator गुणवत्ता बढ़ाता है लेकिन कम स्वीकृत करता है, अधिक rounds खर्च करता है और अधिक मदें लोगों को भेजता है; एक उदार वाला जल्दी अभिसरित होता है और त्रुटियों को निकलने देता है। इसे वैसे calibrate करें जैसे आप किसी classifier को करेंगे: मानव-labeled उदाहरण इकट्ठा करें, मापें कि evaluator कितनी बार लोगों से सहमत होता है, और rubric और सीमा को तब तक tune करें जब तक असहमति स्वीकार्य न हो। LLM judges पर अनुसंधान मापने योग्य पक्षपात दिखाता है, जैसे लंबे उत्तरों या judge की अपनी शैली का पक्ष लेना, इसलिए evaluator को तटस्थ मानने के बजाय उनके लिए स्पष्ट रूप से जाँचें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले rubric।** मानदंडों को क्रमांकित, परीक्षण योग्य कथनों के रूप में लिखें, उन्हें दोनों भूमिकाओं के साथ साझा करें, और पास और विफल के उदाहरण शामिल करें।
- **model जाँचों से पहले कोड जाँचें।** निर्णय के लिए भुगतान करने से पहले compile करें, परीक्षण चलाएँ, schemas सत्यापित करें, और अक्षर गिनें।
- **प्रतिक्रिया को कार्रवाई योग्य बनाएँ।** evaluator से बदलावों के रूप में वाक्यांशित मुद्दे माँगें (“du के बजाय Sie उपयोग करें”), केवल अंक नहीं।
- **सबसे अच्छा रखें, अंतिम नहीं।** प्रति round अंक ट्रैक करें और budget समाप्ति पर सबसे अधिक अंक वाला उम्मीदवार लौटाएँ।
- **सब कुछ सीमित करें।** rounds (दो से चार सामान्य है) और कुल tokens सीमित करें। अगर अंक सुधरना बंद हो जाए तो जल्दी रुकें।
- **evaluator को अलग करें।** अलग prompt, temperature शून्य, और अगर संभव हो एक अलग model, ताकि यह बस अपनी शैली स्वीकृत न करे। rubric generator के साथ साझा करें, लेकिन evaluator की पास सीमा कोड में रखें।
- **संरचित निर्णय उपयोग करें।** [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/) निर्णयों को parse योग्य रखता है और अंकन को audit योग्य बनाता है।
- **evaluator का मूल्यांकन करें।** मानव समीक्षा के लिए समय-समय पर स्वीकृत और अस्वीकृत outputs का नमूना लें, और समय के साथ सहमति ट्रैक करें।

## ज्ञात उपयोग

- एंथ्रोपिक का “Building effective agents” साहित्यिक अनुवाद और जटिल search कार्यों को, जहाँ एक evaluator तय करता है कि आगे के searches उचित हैं या नहीं, evaluator-optimizer workflows के उदाहरणों के रूप में देता है।
- सेल्फ़-रिफ़ाइन (Madaan और अन्य, 2023) ने दिखाया कि एक ही model के साथ generate, प्रतिक्रिया, और परिष्कार दोहराने ने dialogue प्रतिक्रिया और कोड अनुकूलन जैसे कार्यों में परिणाम सुधारे।
- रिफ़्लेक्शन (Reflexion; Shinn और अन्य, 2023) में agents विफल प्रयासों से मौखिक प्रतिक्रिया संग्रहीत करते हैं और अगली कोशिश पर इसका उपयोग करते हैं, coding और निर्णय-लेने benchmarks पर परिणाम सुधारते हुए।
- कोड generation उपकरण आमतौर पर compiler त्रुटियों और विफल परीक्षणों पर loop करते हैं, एक नियतात्मक evaluator उसी चक्र को चलाता हुआ।

## संबंधित पैटर्न

- [रिफ़्लेक्शन (एजेंट)](../रिफ़्लेक्शन-एजेंट/): आत्म-आलोचना संस्करण, जहाँ generator अपने output का मूल्यांकन करता है।
- [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/): वह मूल्यांकन तकनीक जिसे यह पैटर्न एक loop के अंदर चलाता है; evaluator पक्षपातों को भी कवर करता है।
- [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/): निश्चित चरणों के बीच कोड gates उपयोग करती है; evaluator-optimizer एक gate को model निर्णय से बदलता या विस्तारित करता है।
- [गार्डरेल](../गार्डरेल/): output सुधारने के बजाय नीति उल्लंघनों को रोकते हैं।
- [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/): अक्सर अपने संश्लेषण चरण को एक evaluator loop में लपेटता है।
- [ह्यूमन-इन-द-लूप](../ह्यूमन-इन-द-लूप/): escalation पथ जब loop अभिसरित नहीं हो सकता।
- [रीट्राई](../रीट्राई/): एक समान अनुरोध दोहराता है; evaluator-optimizer नई प्रतिक्रिया के साथ दोहराता है।
- [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/): निर्णयों को machine-पठनीय रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Erik Schluntz और Barry Zhang, “Building effective agents”, Anthropic Engineering, दिसंबर 2024। <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, GitHub पर claude-cookbooks repository, “patterns/agents” निर्देशिका, जिसमें एक evaluator-optimizer उदाहरण शामिल है। <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Aman Madaan और अन्य, “Self-Refine: Iterative Refinement with Self-Feedback”, NeurIPS 2023। <https://arxiv.org/abs/2303.17651>
- Noah Shinn और अन्य, “Reflexion: Language Agents with Verbal Reinforcement Learning”, NeurIPS 2023। <https://arxiv.org/abs/2303.11366>
- Lianmin Zheng और अन्य, “Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena”, NeurIPS 2023 Datasets and Benchmarks। LLM judges में स्थिति, शब्दाडंबर, और आत्म-संवर्धन पक्षपातों का दस्तावेज़ीकरण करता है। <https://arxiv.org/abs/2306.05685>
- Yilun Du और अन्य, “Improving Factuality and Reasoning in Language Models through Multiagent Debate”, 2023। <https://arxiv.org/abs/2305.14325>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025। AI-as-a-judge मूल्यांकन कवर करता है।
- Wikipedia, “Hill climbing”। <https://en.wikipedia.org/wiki/Hill_climbing>
