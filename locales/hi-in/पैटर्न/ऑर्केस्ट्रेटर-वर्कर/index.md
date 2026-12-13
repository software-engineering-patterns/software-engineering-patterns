---
title: ऑर्केस्ट्रेटर-वर्कर
slug: ऑर्केस्ट्रेटर-वर्कर
category: ai-and-ml
kind: pattern
summary: एक केंद्रीय LLM run time पर एक कार्य को उप-कार्यों में तोड़ता है, हर एक को एक worker LLM call को सौंपता है, और workers के परिणामों को एक उत्तर में संश्लेषित करता है।
aliases:
  - ऑर्केस्ट्रेटर-वर्कर्स
  - ऑर्केस्ट्रेटर-वर्कर
  - योजनाकार-निष्पादक
  - प्रमुख एजेंट और उप-एजेंट
  - Orchestrator-Workers
  - Orchestrator-Worker
  - Planner-Executor
  - Lead Agent and Subagents
tags:
  - llm
  - workflows
  - multi-agent
  - planning
  - parallelism
related:
  - सेक्शनिंग-और-वोटिंग
  - प्रॉम्प्ट-चेनिंग
  - ऑटोनॉमस-एजेंट
  - ऑगमेंटेड-llm
  - ऑर्केस्ट्रेशन
  - स्कैटर-गैदर
  - प्रोसेस-मैनेजर
  - इवैल्यूएटर-ऑप्टिमाइज़र
---
# ऑर्केस्ट्रेटर-वर्कर

## सारांश

orchestrator-workers पैटर्न में, एक language model call (orchestrator) कार्य पढ़ती है, तय करती है कि इसे किन उप-कार्यों की ज़रूरत है, और हर एक को अपने केंद्रित prompt और context के साथ एक worker call को सौंपती है। workers आमतौर पर समानांतर में चलते हैं, और orchestrator, या एक अलग संश्लेषण चरण, उनके outputs को जोड़ता है। परिभाषित विशेषता यह है कि उप-कार्य पहले से ज्ञात नहीं: model हर input के लिए उनकी योजना बनाता है।

## अन्य नाम

ऑर्केस्ट्रेटर-वर्कर (Orchestrator-Worker), योजनाकार-निष्पादक (Planner-Executor), प्रमुख एजेंट और उप-एजेंट (Lead Agent and Subagents, बहु-agent सिस्टमों में), मैजेंटिक ऑर्केस्ट्रेशन (Magentic orchestration, एक manager-चालित बहु-agent संस्करण के लिए Microsoft का नाम)।

## उद्देश्य

उन जटिल कार्यों को संभालें जिनका विघटन input पर निर्भर है, एक model को विभाजन की योजना बनाने देकर जबकि काम की हर इकाई को छोटा, केंद्रित, और जाँचने योग्य रखते हुए, और स्वतंत्र इकाइयों को समवर्ती रूप से चलाकर।

## समस्या

एक procurement टीम एक नए आपूर्तिकर्ता पर हस्ताक्षर करने से पहले एक due diligence संक्षेप माँगती है: “हमारे Mexico plant के लिए stainless bolts के आपूर्तिकर्ता के रूप में Lakeside Fasteners का आकलन करें।” एक आपूर्तिकर्ता के लिए, संक्षेप को वित्तीय स्वास्थ्य, प्रतिबंध screening, गुणवत्ता प्रमाणपत्र, और Monterrey तक logistics चाहिए। दूसरे के लिए, एक software विक्रेता, इसे data सुरक्षा, uptime इतिहास, और अनुबंध शर्तें चाहिए। तीसरे के लिए, प्रश्न संकीर्ण है और केवल दो जाँचें चाहिए।

आप एक निश्चित [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/) pipeline या समानांतर sections का एक निश्चित समूह लिख सकते हैं, लेकिन जाँचों का सही समूह हर अनुरोध के साथ बदलता है। superset को hard-code करना calls बर्बाद करता है और अप्रासंगिक sections से भरे भराव वाले संक्षेप उत्पन्न करता है। “सभी प्रासंगिक अनुसंधान करें” कहा गया एक अकेला बड़ा prompt बीच में context से बाहर हो जाता है, आधे-अधूरे धागों को आपस में बुनता है, और हर एक का उथला कवरेज देता है।

आपको कुछ ऐसा चाहिए जो अनुरोध देख सके, तय करे कि इसमें कौन सा काम निहित है, और फिर उस काम को टुकड़े-टुकड़े, पूरी तरह करे।

## संदर्भ और प्रभावी कारक

- **विघटन input पर निर्भर है।** आप अनुरोध देखने से पहले उप-कार्य सूचीबद्ध नहीं कर सकते।
- **हर उप-कार्य focus से लाभान्वित होता है।** एक प्रश्न और अपनी context window के साथ एक worker सब कुछ उछालने वाली एक call से गहरा जाता है।
- **उप-कार्य अक्सर स्वतंत्र होते हैं।** उन्हें समवर्ती रूप से चलाना वास्तविक समय घटाता है।
- **योजनाएँ ख़राब हो सकती हैं।** orchestrator अनावश्यक, अतिव्याप्त, या दायरे से बाहर के उप-कार्य गढ़ सकता है, या उनमें से बहुत अधिक।
- **लागत गुणा होती है।** हर worker कम से कम एक और model call है, अक्सर tools और retrieval के साथ।
- **संश्लेषण विवरण खोता है।** कई worker reports को एक उत्तर में merge करना निष्कर्षों को छोड़ने या विकृत करने का जोखिम रखता है।

## समाधान

ज़िम्मेदारी को एक योजना model, कई काम करने वाले models, और सीमाएँ लागू करने वाले कोड के बीच बाँटें।

प्रतिभागी हैं:

- **Orchestrator**: एक LLM call जो कार्य प्राप्त करती है और एक योजना लौटाती है, स्पष्ट उद्देश्यों, अपेक्षित output प्रारूप, और सीमाओं के साथ उप-कार्यों की एक सूची। संरचित output योजना को machine-पठनीय बनाता है।
- **योजना सत्यापक**: कोड जो कुछ भी चलने से पहले योजना जाँचता है। यह उप-कार्यों की संख्या सीमित करता है, दोहराव हटाता है, उन tools या दायरों को अस्वीकार करता है जिन्हें workers उपयोग नहीं कर सकते, और अगर orchestrator का output अनुपयोगी है तो एक default योजना पर लौटता है।
- **Workers**: स्वतंत्र LLM calls, आमतौर पर search या data पहुँच के लिए tools के साथ [ऑगमेंटेड LLM](../ऑगमेंटेड-llm/) instances। हर एक केवल अपना उप-कार्य विवरण और वह context प्राप्त करता है जिसकी इसे ज़रूरत है, पूरी बातचीत नहीं।
- **Synthesizer**: एक LLM call (अक्सर फिर से orchestrator) जो worker परिणामों को अंतिम output में जोड़ती है, अंतरालों और टकरावों को नोट करते हुए।
- **Runner**: कोड जो सीमित समवर्तिता, timeouts, और विफलता संचालन के साथ workers भेजता है।

यह catalog में पड़ोसियों से कैसे भिन्न है:

- [सेक्शनिंग और वोटिंग](../सेक्शनिंग-और-वोटिंग/) से: वहाँ, आप sections कोड में लिखते हैं। यहाँ, model उन्हें हर अनुरोध के लिए लिखता है।
- [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/) से: एक chain के चरण निश्चित और क्रमिक हैं; orchestrator के उप-कार्य गतिशील और आमतौर पर समानांतर हैं।
- [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/) से: एक agent खुले-अंत में loop करता है, परिवेश प्रतिक्रिया से हर अगली कार्रवाई तय करता है जब तक यह ख़ुद को समाप्त न आँके। orchestrator-workers एक सीमित workflow है: योजना, निष्पादन, संश्लेषण, शायद एक और round, फिर रुकें। व्यवहार में, workers छोटे agents हो सकते हैं, और orchestrator एक बड़े सिस्टम का प्रमुख agent हो सकता है।
- सर्विस [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/) और [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) से: वे एक ज्ञात workflow के ज़रिए पूर्वनिर्धारित सर्विसों का समन्वय करते हैं। LLM संस्करण प्रति अनुरोध workflow गढ़ता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Caller
    participant O as Orchestrator LLM
    participant V as Plan validator
    participant W1 as Worker 1
    participant W2 as Worker 2
    participant W3 as Worker 3
    participant S as Synthesizer LLM
    C->>O: task
    O-->>V: plan (subtasks as JSON)
    V->>V: cap, dedupe, check tools
    par run workers
        V->>W1: subtask 1
        V->>W2: subtask 2
        V->>W3: subtask 3
    end
    W1-->>S: report
    W2-->>S: report
    W3-->>S: report
    S-->>C: synthesized answer with gaps noted
```

orchestrator एक योजना उत्पन्न करता है, कोड इसे सत्यापित और छाँटता है, workers एक समवर्तिता सीमा के साथ समवर्ती रूप से चलते हैं, और synthesizer उनकी reports merge करता है। अगर synthesizer भौतिक अंतराल रिपोर्ट करता है, तो runner हार मानने से पहले लक्षित उप-कार्यों के एक अनुवर्ती round की अनुमति दे सकता है।

## उदाहरण

यह संक्षेप निर्माता योजना को छह उप-कार्यों पर सीमित करता है, एक बार में अधिकतम तीन workers चलाता है, और एक अकेले अनुवर्ती round की अनुमति देता है। workers एक `AugmentedLlm`-शैली interface के ज़रिए एक search tool उपयोग करते हैं।

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; json?: boolean }): Promise<string>;
}

interface Worker {
  // An augmented LLM with access to search and company databases.
  run(objective: string, opts: { tools: string[]; maxToolCalls: number }): Promise<string>;
}

interface Subtask { id: string; objective: string; tools: string[] }
interface WorkerReport { subtask: Subtask; ok: boolean; text: string }
interface Synthesis { brief: string; gaps: string[] }

const ALLOWED_TOOLS = new Set(["web_search", "sanctions_db", "credit_reports", "certifications_db"]);
const MAX_SUBTASKS = 6;

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const lanes = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(lanes);
  return results;
}

export class DueDiligenceOrchestrator {
  constructor(private readonly model: ModelClient, private readonly worker: Worker) {}

  async plan(task: string, already: Subtask[] = [], gaps: string[] = []): Promise<Subtask[]> {
    const raw = await this.model.complete({
      system: [
        "You plan supplier due diligence research. Break the request into independent research subtasks.",
        `Each subtask needs an id, a one-paragraph objective with the expected output, and tools from: ${[...ALLOWED_TOOLS].join(", ")}.`,
        `Return at most ${MAX_SUBTASKS} subtasks as JSON {"subtasks": [...]}. Do not repeat completed work.`,
      ].join("\n"),
      prompt: JSON.stringify({ task, completed: already.map((s) => s.objective), gaps }),
      json: true,
    });
    return this.validate(raw, already);
  }

  private validate(raw: string, already: Subtask[]): Subtask[] {
    let candidates: Subtask[];
    try {
      candidates = (JSON.parse(raw) as { subtasks?: Subtask[] }).subtasks ?? [];
    } catch {
      candidates = [];
    }
    const seen = new Set(already.map((s) => s.objective.toLowerCase()));
    return candidates
      .filter((s) => typeof s.objective === "string" && s.objective.length > 20)
      .filter((s) => !seen.has(s.objective.toLowerCase()) && seen.add(s.objective.toLowerCase()))
      .map((s, i) => ({ id: s.id || `task-${i + 1}`, objective: s.objective, tools: (s.tools ?? []).filter((t) => ALLOWED_TOOLS.has(t)) }))
      .slice(0, MAX_SUBTASKS);
  }

  private async execute(subtasks: Subtask[]): Promise<WorkerReport[]> {
    return mapWithConcurrency(subtasks, 3, async (subtask) => {
      try {
        const text = await this.worker.run(subtask.objective, { tools: subtask.tools, maxToolCalls: 8 });
        return { subtask, ok: true, text };
      } catch (error) {
        return { subtask, ok: false, text: error instanceof Error ? error.message : String(error) };
      }
    });
  }

  private async synthesize(task: string, reports: WorkerReport[]): Promise<Synthesis> {
    const raw = await this.model.complete({
      system: [
        "Write a due diligence brief from the research reports. Cite which report supports each claim by subtask id.",
        "Flag conflicts between reports. Do not add facts that are not in the reports.",
        'Reply as JSON {"brief": string, "gaps": string[]} where gaps lists important unanswered questions.',
      ].join("\n"),
      prompt: JSON.stringify({ task, reports: reports.map((r) => ({ id: r.subtask.id, ok: r.ok, text: r.text })) }),
      json: true,
    });
    const parsed = JSON.parse(raw) as Partial<Synthesis>;
    return { brief: parsed.brief ?? "", gaps: Array.isArray(parsed.gaps) ? parsed.gaps : [] };
  }

  async run(task: string): Promise<Synthesis & { subtasks: number }> {
    const first = await this.plan(task);
    if (first.length === 0) throw new Error("Orchestrator produced no usable plan");

    let reports = await this.execute(first);
    let result = await this.synthesize(task, reports);

    if (result.gaps.length > 0) {
      const followUp = await this.plan(task, first, result.gaps); // one bounded extra round
      if (followUp.length > 0) {
        reports = [...reports, ...(await this.execute(followUp))];
        result = await this.synthesize(task, reports);
      }
    }
    return { ...result, subtasks: reports.length };
  }
}
```

इसे call करना एक पंक्ति है; सारा गतिशील व्यवहार अंदर रहता है।

```typescript
declare const model: ModelClient;
declare const researchWorker: Worker;

const orchestrator = new DueDiligenceOrchestrator(model, researchWorker);
const { brief, gaps, subtasks } = await orchestrator.run(
  "Assess Lakeside Fasteners as a supplier of stainless bolts for our Monterrey plant.",
);
console.log(`${subtasks} subtasks; unresolved: ${gaps.join("; ") || "none"}`);
console.log(brief);
```

तीन विवरण अधिकांश सुरक्षा वहन करते हैं। सत्यापक उन tools को हटाता है जिन्हें workers उपयोग नहीं कर सकते, चाहे orchestrator कुछ भी माँगे। सीमा और अकेला अनुवर्ती round लागत पर एक कठोर छत रखते हैं। और synthesizer को उप-कार्य ids उद्धृत करने को कहा जाता है, ताकि एक पाठक हर दावे को एक worker report तक वापस ट्रेस कर सके।

## कब उपयोग करें

- उप-कार्य input पर निर्भर हैं और कोड में गिनाए नहीं जा सकते (कोडिंग बदलाव जो files के एक अज्ञात समूह को छूते हैं, अलग-अलग दायरे वाले अनुसंधान प्रश्न)।
- हर उप-कार्य को गहरा focus, अपने tools, या एक call से अधिक context चाहिए।
- कई उप-कार्य स्वतंत्र हैं और latency घटाने के लिए समानांतर में चल सकते हैं।
- output कई जाँचों का संश्लेषण है, जैसे एक report, एक समीक्षा, या एक बहु-file बदलाव।
- आप एक खुले-अंत वाले agent loop के बजाय सीमित, audit योग्य व्यवहार चाहते हैं।

## कब उपयोग न करें

- उप-कार्य हर input के लिए समान हैं। उन्हें लिख दें और [सेक्शनिंग और वोटिंग](../सेक्शनिंग-और-वोटिंग/) या [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/) उपयोग करें; आप एक योजना call बचाते हैं और एक विफलता मोड हटाते हैं।
- कार्य कसकर युग्मित है, हर हिस्सा हर दूसरे पर निर्भर। अलगाव में workers ऐसे टुकड़े उत्पन्न करेंगे जो एक साथ फ़िट नहीं होते।
- कार्य को कई चरणों पर एक परिवेश से प्रतिक्रिया के प्रति निरंतर अनुकूलन चाहिए। वह एक [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/) है।
- एक अकेली अच्छी तरह prompted call पहले से इसे संभालती है। बहु-call सिस्टम एक अकेली call के कई गुना tokens उपयोग कर सकते हैं।
- आप model-निर्मित योजनाओं द्वारा लाई परिवर्तनशीलता का खर्च नहीं उठा सकते, या अभी इसका मूल्यांकन नहीं कर सकते।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर input के लिए विघटन को अनुकूलित करता है | योजना गुणवत्ता भिन्न होती है और पूरी तरह परीक्षण करना कठिन है |
| workers को साफ़, केंद्रित contexts मिलते हैं | token लागत एक अकेली call की कई गुना है |
| स्वतंत्र उप-कार्य समानांतर में चलते हैं | संश्लेषण विवरण खो, धुंधला, या ग़लत आरोपित कर सकता है |
| हर worker report एक ट्रेस योग्य मध्यवर्ती artifact है | अतिव्याप्त उप-कार्य प्रयास बर्बाद करते हैं और विरोधाभास उत्पन्न करते हैं |
| सीमित rounds लागत और runtime को पूर्वानुमेय रखते हैं | अधिक चलते हिस्से: योजनाकार, सत्यापक, workers, synthesizer |

केंद्रीय तनाव लचीलेपन और नियंत्रण के बीच है। एक model को काम तय करने देना वही है जो पैटर्न को विविध inputs संभालने देता है, और वही जो इसे महँगा और अप्रत्याशित बनाता है। योजना को model के पास और सीमाओं को कोड में रखें: उप-कार्यों और rounds को सीमित करें, tools को बाधित करें, संरचित योजनाएँ आवश्यक करें, और हर योजना log करें ताकि आप देख सकें कि orchestrator वास्तविक traffic के साथ वास्तव में क्या करता है। अपनी बहु-agent अनुसंधान प्रणाली पर Anthropic की report सरल प्रश्नों के लिए बहुत अधिक subagents उत्पन्न करने वाले शुरुआती orchestrators का वर्णन करती है; prompt में स्पष्ट प्रयास दिशानिर्देश सुधार का हिस्सा थे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **विस्तृत उप-कार्य संक्षेप लिखें।** अस्पष्ट उद्देश्य (“आपूर्तिकर्ता पर अनुसंधान करें”) workers को एक-दूसरे की नकल करने की ओर ले जाते हैं। orchestrator से प्रति उप-कार्य उद्देश्य, अपेक्षित output, और सीमाएँ माँगें।
- **प्रयास को कार्य के अनुसार बढ़ाएँ।** orchestrator को बताएँ कि सरल, मध्यम, और जटिल अनुरोधों के लिए कितने उप-कार्य उपयुक्त हैं।
- **योजनाओं को कोड में सत्यापित करें।** योजना को अविश्वसनीय input मानें: लंबाई सीमित करें, tools filter करें, दोहराव हटाएँ, और कचरा output के लिए एक default योजना रखें।
- **worker context अलग करें।** हर worker को इसका उप-कार्य और केवल वह context दें जिसकी इसे ज़रूरत है। साझा context workers को एक-दूसरे के क्षेत्र में भटकने को आमंत्रित करता है।
- **संक्षिप्त परिणाम लौटाएँ।** workers को कच्ची transcripts नहीं, संक्षिप्त निष्कर्ष लौटाने चाहिए, ताकि संश्लेषण context में फ़िट हो।
- **आंशिक विफलता संभालें।** एक विफल worker एक नोट किया अंतराल बनता है, एक मौन चूक नहीं।
- **end to end और प्रति चरण मूल्यांकन करें।** योजनाओं (कवरेज, अनावश्यकता), worker reports (सटीकता), और अंतिम outputs को अलग अंक दें; संश्लेषण चरण पर एक [इवैल्यूएटर-ऑप्टिमाइज़र](../इवैल्यूएटर-ऑप्टिमाइज़र/) loop एक सामान्य जोड़ है।

## ज्ञात उपयोग

- एंथ्रोपिक का “Building effective agents” उन coding products का हवाला देता है जो कई files में जटिल बदलाव करते हैं और उन search कार्यों का जो कई स्रोतों से जानकारी इकट्ठा और विश्लेषण करते हैं।
- एंथ्रोपिक की Research सुविधा एक प्रमुख agent उपयोग करती है जो योजना बनाता है और समानांतर में search करने के लिए subagents उत्पन्न करता है, जैसा “How we built our multi-agent research system” (2025) में वर्णित है।
- हगिंगजीपीटी कार्यों की योजना बनाने, हर एक के लिए Hugging Face से विशेषज्ञ models चुनने, और परिणामों का सारांश देने के लिए एक language model उपयोग करता है।
- माइक्रोसॉफ़्ट का agent orchestration मार्गदर्शन magentic orchestration पैटर्न प्रलेखित करता है, जिसमें एक manager agent विशेषीकृत agents के लिए एक कार्य खाता (एक चलती योजना) बनाता और अनुकूलित करता है।

## संबंधित पैटर्न

- [सेक्शनिंग और वोटिंग](../सेक्शनिंग-और-वोटिंग/): निश्चित समानांतर उप-कार्य; तब उपयोग करें जब आप विभाजन लिख सकें।
- [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/): निश्चित क्रमिक चरण; एक worker स्वयं एक chain हो सकता है।
- [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/): खुले-अंत वाला loop; orchestrator-workers इसका सीमित, workflow चचेरा भाई है।
- [ऑगमेंटेड LLM](../ऑगमेंटेड-llm/): हर worker के लिए निर्माण खंड।
- [इवैल्यूएटर-ऑप्टिमाइज़र](../इवैल्यूएटर-ऑप्टिमाइज़र/): अक्सर कवरेज और सटीकता जाँचने के लिए संश्लेषण चरण को लपेटता है।
- [स्कैटर-गैदर](../स्कैटर-गैदर/): फैलाव और एकत्रीकरण के लिए messaging पैटर्न, प्राप्तकर्ता योजनाबद्ध के बजाय निश्चित।
- [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/): एक पूर्वनिर्धारित workflow के ज़रिए सर्विसों का केंद्रीय समन्वय।
- [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/): एक केंद्रीय घटक द्वारा run time पर तय चरणों के ज़रिए messages route करता है, निकटतम शास्त्रीय समकक्ष।

## संदर्भ और आगे पढ़ने के लिए

- Erik Schluntz और Barry Zhang, “Building effective agents”, Anthropic Engineering, दिसंबर 2024। <https://www.anthropic.com/engineering/building-effective-agents>
- Jeremy Hadfield, Barry Zhang, Kenneth Lien, Florian Scholz, Jeremy Fox, और Daniel Ford, “How we built our multi-agent research system”, Anthropic Engineering, जून 2025। <https://www.anthropic.com/engineering/built-multi-agent-research-system>
- Anthropic, GitHub पर claude-cookbooks repository, “patterns/agents” निर्देशिका, जिसमें एक orchestrator-workers उदाहरण शामिल है। <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Yongliang Shen और अन्य, “HuggingGPT: Solving AI Tasks with ChatGPT and its Friends in Hugging Face”, NeurIPS 2023। <https://arxiv.org/abs/2303.17580>
- Lei Wang और अन्य, “Plan-and-Solve Prompting: Improving Zero-Shot Chain-of-Thought Reasoning by Large Language Models”, ACL 2023। <https://arxiv.org/abs/2305.04091>
- Microsoft, “AI agent orchestration patterns”, Azure Architecture Center। magentic और concurrent orchestration कवर करता है। <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। “Process Manager” और “Scatter-Gather” देखें। <https://www.enterpriseintegrationpatterns.com/>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025।
