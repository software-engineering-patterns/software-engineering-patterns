---
title: एजेंटिक रिट्रीवल
slug: एजेंटिक-रिट्रीवल
category: ai-and-ml
kind: pattern
summary: एक language model को स्वयं retrieval चलाने दें, यह तय करते हुए कि search करना है या नहीं, कौन से स्रोत और queries उपयोग करनी हैं, परिणाम पर्याप्त हैं या नहीं, और कब फिर से search करना है।
aliases:
  - एजेंटिक पुनर्प्राप्ति
  - एजेंटिक आरएजी
  - पुनरावृत्त पुनर्प्राप्ति
  - सक्रिय पुनर्प्राप्ति
  - Agentic Retrieval
  - Agentic RAG
  - Iterative Retrieval
  - Active Retrieval
tags:
  - llm
  - retrieval
  - agents
  - search
related:
  - रिट्रीवल-ऑगमेंटेड-जनरेशन
  - ऑटोनॉमस-एजेंट
  - react
  - टूल-उपयोग
  - रिफ़्लेक्शन-एजेंट
  - llm-रूटिंग
  - कॉन्टेक्स्ट-विंडो-प्रबंधन
---
# एजेंटिक रिट्रीवल

## सारांश

agentic retrieval एक [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) को search प्रक्रिया का प्रभारी बनाती है। एक निश्चित “प्रश्न embed करो, शीर्ष अंश fetch करो, उत्तर दो” pass के बजाय, model प्रश्न को उप-queries में तोड़ता है, चुनता है कि कौन से स्रोत search करने हैं, आँकता है कि परिणाम वास्तव में प्रश्न का उत्तर देते हैं या नहीं, और जब नहीं देते तब बेहतर queries के साथ फिर से search करता है। यह उन प्रश्नों के उत्तरों के लिए अतिरिक्त latency और लागत का व्यापार करती है जिन्हें एक अकेला search नहीं संभाल सकता।

## अन्य नाम

एजेंटिक आरएजी (Agentic RAG), पुनरावृत्त पुनर्प्राप्ति (iterative retrieval), सक्रिय पुनर्प्राप्ति (active retrieval)। अनुसंधान संस्करणों में Self-RAG, Corrective RAG, FLARE, और IRCoT शामिल हैं, हर एक कब और कैसे retrieve करना है इसकी एक अलग नीति।

## उद्देश्य

बड़े या विषम corpora से जटिल, बहु-भाग, या अस्पष्ट रूप से वाक्यांशित प्रश्नों का उत्तर दें, model को अपने retrieval की योजना बनाने, आलोचना करने, और दोहराने देकर जब तक इसके पास पर्याप्त साक्ष्य न हो, एक budget के भीतर।

## समस्या

एक engineering संगठन release notes, घटना reports, postmortems, और runbooks को तीन अलग सिस्टमों में रखता है। एक on-call engineer आंतरिक सहायक से पूछता है: “release 3.14 के बाद Checkout p99 latency दोगुनी हो गई। क्या यह पहले हुआ है, और इसे किसने ठीक किया?”

एक शास्त्रीय [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/) pipeline उस पूरे वाक्य को embed करती है और शीर्ष छह chunks खींचती है। इसे 3.14 release notes और latency dashboards पर एक सामान्य runbook मिलता है। इसे आठ महीने पहले का postmortem नहीं मिलता, क्योंकि वह दस्तावेज़ कभी “3.14” का उल्लेख नहीं करता; यह payments client में एक connection pool बदलाव के बारे में बात करता है जो 3.6 में ship हुआ। इसे खोजने के लिए दो hops चाहिए: पहले 3.14 release notes से सीखें कि payments client फिर से upgrade हुआ, फिर “payments client connection pool latency” के लिए घटना इतिहास search करें। एक एक-बार का retriever दूसरा hop नहीं ले सकता क्योंकि यह इसके बारे में तब तक नहीं जानता जब तक यह पहले का परिणाम नहीं पढ़ लेता।

इससे बदतर, pipeline फिर भी उत्तर देती है। context में छह ढीले संबंधित chunks के साथ, model dashboards जाँचने और rollback करने के बारे में एक आत्मविश्वासी, सामान्य उत्तर उत्पन्न करता है।

## संदर्भ और प्रभावी कारक

- **कुछ प्रश्न बहु-hop हैं।** चरण दो की query इस पर निर्भर है कि चरण एक ने क्या पाया।
- **प्रश्न दस्तावेज़ों से अलग वाक्यांशित होते हैं।** users लक्षणों के बारे में पूछते हैं; दस्तावेज़ कारणों का वर्णन करते हैं।
- **ज्ञान स्रोतों में फैला है** अलग search interfaces के साथ: एक vector index, एक ticket system, एक code search।
- **retrieved अंश अक्सर अप्रासंगिक होते हैं।** Top-k हमेशा k परिणाम लौटाता है, चाहे कोई अच्छा हो या नहीं।
- **अधिकांश प्रश्न सरल हैं।** हर प्रश्न पर एक पुनरावृत्त loop के लिए भुगतान पैसा और समय बर्बाद करता है।
- **latency budgets वास्तविक हैं।** एक support chat कुछ सेकंड प्रतीक्षा कर सकता है; एक autocomplete box नहीं।

## समाधान

model को retrieval कार्रवाइयों के एक समूह के रूप में दें, और इसे स्पष्ट निर्णय चरणों के साथ एक loop में लपेटें:

1. **तय करें कि retrieve करना है या नहीं।** कुछ प्रश्नों को कोई search नहीं चाहिए; Self-RAG model को यह निर्णय स्पष्ट रूप से लेने के लिए प्रशिक्षित करता है।
2. **queries की योजना बनाएँ।** प्रश्न को उप-प्रश्नों में विघटित करें और हर एक के लिए लक्षित queries लिखें, प्रति query एक स्रोत चुनते हुए (indexes पर लागू [LLM रूटिंग](../llm-रूटिंग/))।
3. **Retrieve** चुने स्रोतों से, समानांतर में जहाँ queries स्वतंत्र हैं।
4. **साक्ष्य को grade करें।** model (या एक सस्ता classifier) से हर अंश को प्रासंगिक या नहीं आँकवाएँ, और आँकवाएँ कि एकत्रित साक्ष्य प्रश्न का उत्तर देता है या नहीं।
5. **दोहराएँ या रुकें।** अगर साक्ष्य अपर्याप्त है, तो जो पाया गया और जो लापता है उससे सूचित नई queries लिखें। तब रुकें जब साक्ष्य पर्याप्त हो या budget समाप्त हो।
6. **साक्ष्य से उत्तर दें**, अंशों को उद्धृत करते हुए, और बताएँ कि क्या नहीं मिल सका।

प्रतिभागी हैं:

- **योजनाकार**: प्रश्न और अब तक के साक्ष्य को queries के अगले समूह में बदलता है।
- **Retrievers**: हर स्रोत पर search tools (vector, keyword, संरचित)।
- **Grader**: अंशों को filter करता है और तय करता है कि साक्ष्य पर्याप्त है या नहीं। Corrective RAG (CRAG) यहाँ एक अलग हल्का evaluator उपयोग करता है।
- **साक्ष्य भंडार**: rounds में एकत्रित, दोहराव-रहित, प्रासंगिक अंश।
- **Generator**: साक्ष्य भंडार से अंतिम, उद्धृत उत्तर लिखता है।
- **नियंत्रक**: loop, इसका budget, और इसका रुकने का नियम।

आप इसे दो तरह बना सकते हैं। एक *नियंत्रित workflow* के रूप में, आपका कोड चरणों (योजना, retrieve, grade, निर्णय) को तय करता है और model हर एक को भरता है; यह पूर्वानुमेय और मूल्यांकन में आसान है। एक *tool-उपयोग करने वाले agent* के रूप में, आप search tools को एक [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/) को उजागर करते हैं और इसे उन्हें स्वतंत्र रूप से call करने देते हैं, आमतौर पर एक [ReAct](../react/) loop में; यह अधिक लचीला और कम पूर्वानुमेय है। उदाहरण नियंत्रित रूप उपयोग करता है।

## संरचना

```mermaid
flowchart TD
    Q[Question] --> Plan[Plan sub-queries and sources]
    Plan --> Ret[Retrieve in parallel]
    Ret --> Grade[Grade passages, keep relevant]
    Grade --> Ev[(Evidence)]
    Ev --> Suff{Enough to answer?}
    Suff -->|no, budget left| Plan
    Suff -->|yes| Gen[Generate cited answer]
    Suff -->|no, budget spent| Partial[Answer with stated gaps]
```

हर round अब तक एकत्रित साक्ष्य को वापस योजना में खिलाता है, ताकि बाद की queries पहले खोजे गए नाम, versions, और शब्द उपयोग कर सकें। पर्याप्तता जाँच पैटर्न का हृदय है: यही सिस्टम को ज़रूरत होने पर दूसरा hop लेने और न होने पर एक के बाद रुकने देती है।

## उदाहरण

तीन engineering स्रोतों पर एक नियंत्रित agentic retrieval loop। model योजना और grading के लिए संरचित JSON लौटाता है; कोड loop और budget का स्वामी है।

```typescript
type Source = "release_notes" | "incidents" | "runbooks";

interface Passage { id: string; source: Source; title: string; url: string; text: string }
interface Retriever { search(query: string, k: number): Promise<Passage[]> }

interface Llm {
  json<T>(system: string, user: string, schemaHint: string): Promise<T>;
  text(system: string, user: string): Promise<string>;
}

interface Plan { queries: { source: Source; query: string }[] }
interface Grade { relevantIds: string[]; sufficient: boolean; missing: string }

export interface ResearchAnswer {
  answer: string;
  citations: Passage[];
  rounds: number;
  complete: boolean;
}

export class AgenticRetriever {
  constructor(
    private readonly llm: Llm,
    private readonly retrievers: Record<Source, Retriever>,
    private readonly maxRounds = 3,
    private readonly maxQueriesPerRound = 4,
  ) {}

  async ask(question: string): Promise<ResearchAnswer> {
    const evidence = new Map<string, Passage>();
    const tried = new Set<string>();
    let missing = "everything";
    let sufficient = false;
    let round = 0;

    while (round < this.maxRounds && !sufficient) {
      round++;
      const plan = await this.llm.json<Plan>(
        "You plan searches over an engineering knowledge base. Sources: release_notes (what shipped in each version), " +
          "incidents (incident reports and postmortems), runbooks (operational procedures). " +
          "Write short keyword-rich queries. Use names and versions found in the evidence. Do not repeat earlier queries.",
        `Question: ${question}\nStill missing: ${missing}\nEarlier queries: ${[...tried].join(" | ") || "none"}\n` +
          `Evidence so far:\n${this.render(evidence)}`,
        '{"queries":[{"source":"incidents","query":"..."}]}',
      );

      const fresh = plan.queries
        .filter((q) => !tried.has(`${q.source}:${q.query}`))
        .slice(0, this.maxQueriesPerRound);
      if (fresh.length === 0) break; // the planner has run out of ideas
      fresh.forEach((q) => tried.add(`${q.source}:${q.query}`));

      const results = (await Promise.all(fresh.map((q) => this.retrievers[q.source].search(q.query, 5)))).flat();
      const candidates = results.filter((p) => !evidence.has(p.id));

      const grade = await this.llm.json<Grade>(
        "You judge search results. Keep only passages that help answer the question. " +
          "Then decide whether the kept evidence plus earlier evidence is sufficient for a specific, sourced answer.",
        `Question: ${question}\nEarlier evidence:\n${this.render(evidence)}\nNew candidates:\n` +
          candidates.map((p) => `<${p.id}> ${p.title}\n${p.text.slice(0, 800)}`).join("\n\n"),
        '{"relevantIds":["..."],"sufficient":false,"missing":"what is still unknown"}',
      );

      const keep = new Set(grade.relevantIds);
      for (const p of candidates) if (keep.has(p.id)) evidence.set(p.id, p);
      sufficient = grade.sufficient && evidence.size > 0;
      missing = grade.missing;
    }

    const citations = [...evidence.values()];
    const answer = await this.llm.text(
      "Answer for an on-call engineer using only the evidence. Cite passages like <id>. " +
        (sufficient ? "" : "The evidence is incomplete: state clearly what you could not confirm."),
      `Question: ${question}\nEvidence:\n${this.render(evidence)}`,
    );
    return { answer, citations, rounds: round, complete: sufficient };
  }

  private render(evidence: Map<string, Passage>): string {
    if (evidence.size === 0) return "(none)";
    return [...evidence.values()].map((p) => `<${p.id}> [${p.source}] ${p.title}\n${p.text.slice(0, 1_200)}`).join("\n\n");
  }
}
```

इसका उपयोग:

```typescript
declare const llm: Llm;
declare const releaseNotesIndex: Retriever;
declare const incidentIndex: Retriever;
declare const runbookIndex: Retriever;

const researcher = new AgenticRetriever(llm, {
  release_notes: releaseNotesIndex,
  incidents: incidentIndex,
  runbooks: runbookIndex,
});

const result = await researcher.ask("Checkout p99 latency doubled after release 3.14. Has this happened before, and what fixed it?");
console.log(`${result.complete ? "Answer" : "Partial answer"} after ${result.rounds} round(s):\n${result.answer}`);
result.citations.forEach((c) => console.log(`  <${c.id}> ${c.title} ${c.url}`));
```

round एक में योजनाकार release notes में “3.14” के लिए और घटनाओं में “checkout latency” के लिए search करता है। grader 3.14 notes रखता है, जो एक payments client upgrade का उल्लेख करते हैं, और रिपोर्ट करता है कि इतिहास अभी भी लापता है। round दो में योजनाकार, अब payments client के बारे में जानते हुए, घटनाओं में “payments client connection pool latency” के लिए search करता है और पुराना postmortem पाता है। grader साक्ष्य को पर्याप्त घोषित करता है और loop दोनों दस्तावेज़ों को उद्धृत करने वाले एक उत्तर के साथ समाप्त होता है।

## कब उपयोग करें

- प्रश्नों को अक्सर एक से अधिक hop चाहिए, जहाँ बाद के searches इस पर निर्भर हैं कि पहले वालों ने क्या पाया।
- ज्ञान अलग search interfaces वाले कई स्रोतों में फैला है, और सही स्रोत प्रश्न पर निर्भर है।
- users अपने शब्दों में पूछते हैं (लक्षण, लक्ष्य) जबकि दस्तावेज़ अलग शब्दावली उपयोग करते हैं (कारण, आंतरिक नाम)।
- एक ग़लत या सामान्य उत्तर इतना महँगा है कि अतिरिक्त सेकंड और tokens को उचित ठहराए, जैसे अनुसंधान, निदान, due diligence, और विश्लेषक उपकरणों में।
- आपने वास्तविक प्रश्नों पर शास्त्रीय RAG मापा है और पाया है कि इसकी विफलताएँ retrieval विफलताएँ हैं, generation विफलताएँ नहीं।

## कब उपयोग न करें

- अधिकांश प्रश्न सरल lookups हैं जिनका उत्तर एक search देता है। [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/) उपयोग करें, और शायद केवल कठिन प्रश्नों को agentic पथ पर route करें।
- latency कम और पूर्वानुमेय होनी चाहिए, जैसे typeahead, voice, या उच्च-मात्रा chat में।
- corpus इतना छोटा है कि सीधे context window में रखा जा सके।
- आप retrieval गुणवत्ता का मूल्यांकन नहीं कर सकते। एक परीक्षण समूह के बिना, आप नहीं बता सकते कि अतिरिक्त rounds मदद करते हैं या बस पैसा खर्च करते हैं।
- कार्य वास्तव में एक कार्रवाई workflow है, एक अनुसंधान प्रश्न नहीं। अपने tools में search के साथ एक सामान्य [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/) उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उन बहु-hop प्रश्नों का उत्तर देता है जिन्हें एक-बार का retrieval चूकता है | प्रति प्रश्न कई model calls: उच्च latency और लागत |
| अप्रासंगिक अंशों को generator को खिलाने के बजाय filter करता है | grader अच्छे साक्ष्य को ग़लत तरीके से अस्वीकार या ख़राब साक्ष्य स्वीकार कर सकता है |
| एक स्पष्ट पर्याप्तता जाँच के आधार पर “मुझे X नहीं मिला” कह सकता है | व्यवहार runs के बीच भिन्न होता है; परीक्षण करना कठिन |
| हर उप-query को सबसे उपयुक्त स्रोत पर route करता है | अधिक चलते हिस्से: tune करने के लिए योजनाकार, grader, budgets, और रुकने के नियम |
| जैसे-जैसे यह corpus शब्दावली सीखता है, queries को अनुकूलित करता है | एक दृढ़ budget के बिना अनुत्तरित प्रश्नों पर loop कर सकता है |

केंद्रीय तनाव पूर्णता बनाम लागत है। हर अतिरिक्त round वह अंश खोज सकता है जो उत्तर को सही बनाता है, और हर एक सेकंड और model calls जोड़ता है चाहे यह कुछ पाए या नहीं। पर्याप्तता निर्णय तय करता है कि आप कहाँ पहुँचते हैं: एक सख़्त grader अधिक rounds और बेहतर उत्तर उत्पन्न करता है, एक उदार वाला जल्दी रुकता है। इसे एक labeled प्रश्न समूह पर tune करें, rounds को दृढ़ता से सीमित करें, और एक router पर विचार करें जो सरल प्रश्नों को एक-बार वाले पथ पर भेजता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कठिनाई द्वारा route करें।** एक सस्ता classifier या पहली योजना call तय कर सकती है कि एक प्रश्न को एक search चाहिए; उनके लिए loop छोड़ें।
- **grading के लिए सस्ते models उपयोग करें।** प्रासंगिकता grading एक संकीर्ण वर्गीकरण कार्य है। एक छोटा model या एक reranker अक्सर इसे लागत के एक अंश पर अच्छी तरह करता है।
- **queries और अंशों से दोहराव हटाएँ।** ट्रैक करें कि क्या आज़माया गया है और क्या पहले से साक्ष्य में है ताकि loop ख़ुद को दोहरा न सके।
- **खोजे गए शब्दों को वापस योजना में खिलाएँ।** दूसरा hop इसलिए काम करता है क्योंकि योजनाकार साक्ष्य देखता है। इसे शीर्षक और मुख्य अंश दिखाएँ, केवल ids नहीं।
- **context सीमित करें।** साक्ष्य हर round बढ़ता है; अंशों को काटें और साक्ष्य भंडार को सीमित करें ([कॉन्टेक्स्ट विंडो प्रबंधन](../कॉन्टेक्स्ट-विंडो-प्रबंधन/) देखें)।
- **स्वतंत्र queries समानांतर में चलाएँ।** प्रति round योजना, round के अंदर समानांतर retrieval के साथ, latency को rounds गुणा एक search के निकट रखती है, queries गुणा एक search नहीं।
- **हर round log करें।** योजनाएँ, queries, परिणाम, और grades संग्रहीत करें। अधिकांश गुणवत्ता समस्याएँ एक विशिष्ट round में एक ख़राब query या एक ग़लत grade के रूप में दिखती हैं।
- **प्रति चरण मूल्यांकन करें।** अंतिम उत्तर गुणवत्ता मापें, और प्रति round retrieval recall और grader precision भी। अपने RAG सिस्टम से परीक्षण समूह का पुन: उपयोग करें।
- **generator के दावे जाँचें।** generation के बाद एक [रिफ़्लेक्शन (एजेंट)](../रिफ़्लेक्शन-एजेंट/) या आलोचना चरण सत्यापित कर सकता है कि हर दावा उद्धृत साक्ष्य द्वारा समर्थित है, जो Self-RAG के critique tokens भी करते हैं।

## ज्ञात उपयोग

- सेल्फ़-आरएजी एक model को विशेष reflection tokens उत्सर्जित करने के लिए प्रशिक्षित करता है जो तय करते हैं कि कब retrieve करना है और क्या retrieved अंश और उत्पन्न दावे प्रासंगिक और समर्थित हैं।
- करेक्टिव आरएजी एक retrieval evaluator जोड़ता है जो retrieved दस्तावेज़ ख़राब दिखने पर web search या query पुनर्लेखन शुरू करता है।
- फ़्लेयर generation के दौरान सक्रिय रूप से retrieve करता है, जब भी model के आगामी वाक्य में कम-आत्मविश्वास tokens होते हैं तब एक नया search जारी करता है।
- माइक्रोसॉफ़्ट का Azure AI Search एक “agentic retrieval” सुविधा प्रदान करता है जिसमें एक model उप-queries की योजना बनाता है, उन्हें समानांतर में चलाता है, और परिणाम merge करता है।
- कई एआई विक्रेताओं की “deep research” सुविधाएँ लंबे, बहु-round search loops चलाती हैं जो उद्धृत reports उत्पन्न करते हैं।

## संबंधित पैटर्न

- [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/): एक-बार का baseline; agentic retrieval इसे निर्णय के साथ एक loop में लपेटती है।
- [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/): सामान्य loop; agentic retrieval साक्ष्य इकट्ठा करने के लिए विशेषीकृत एक agent है।
- [ReAct](../react/): बुना हुआ तर्क और search कार्रवाइयाँ, मूल बहु-hop प्रश्न-उत्तर setting।
- [टूल उपयोग](../टूल-उपयोग/): agentic रूप उपयोग होने पर search tools कैसे उजागर होते हैं।
- [रिफ़्लेक्शन (एजेंट)](../रिफ़्लेक्शन-एजेंट/): मसौदों की आलोचना; इस पैटर्न में grader साक्ष्य पर लागू reflection है।
- [LLM रूटिंग](../llm-रूटिंग/): प्रति उप-query एक स्रोत चुनना, या एक-बार और agentic पथों के बीच चुनना।
- [कॉन्टेक्स्ट विंडो प्रबंधन](../कॉन्टेक्स्ट-विंडो-प्रबंधन/): संचित साक्ष्य को budget के भीतर रखना।

## संदर्भ और आगे पढ़ने के लिए

- Akari Asai, Zeqiu Wu, Yizhong Wang, Avirup Sil, और Hannaneh Hajishirzi, “Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection”, ICLR 2024। <https://arxiv.org/abs/2310.11511>
- Shi-Qi Yan, Jia-Chen Gu, Yun Zhu, और Zhen-Hua Ling, “Corrective Retrieval Augmented Generation”, 2024। <https://arxiv.org/abs/2401.15884>
- Zhengbao Jiang और सहयोगी, “Active Retrieval Augmented Generation” (FLARE), EMNLP 2023। <https://arxiv.org/abs/2305.06983>
- Harsh Trivedi, Niranjan Balasubramanian, Tushar Khot, और Ashish Sabharwal, “Interleaving Retrieval with Chain-of-Thought Reasoning for Knowledge-Intensive Multi-Step Questions” (IRCoT), ACL 2023। <https://arxiv.org/abs/2212.10509>
- Ofir Press और सहयोगी, “Measuring and Narrowing the Compositionality Gap in Language Models” (Self-Ask), Findings of EMNLP 2023। <https://arxiv.org/abs/2210.03350>
- Shunyu Yao और सहयोगी, “ReAct: Synergizing Reasoning and Acting in Language Models”, ICLR 2023। <https://arxiv.org/abs/2210.03629>
- Microsoft, “Agentic retrieval in Azure AI Search”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/search/agentic-retrieval-overview>
- Patrick Lewis और सहयोगी, “Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks”, NeurIPS 2020। <https://arxiv.org/abs/2005.11401>
