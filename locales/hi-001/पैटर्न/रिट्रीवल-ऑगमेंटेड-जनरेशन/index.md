---
title: रिट्रीवल-ऑगमेंटेड जनरेशन
slug: रिट्रीवल-ऑगमेंटेड-जनरेशन
category: ai-and-ml
kind: pattern
summary: एक language model के उत्तर देने से पहले, प्रासंगिक अंशों के लिए अपने दस्तावेज़ों में search करें और उन्हें prompt में रखें ताकि उत्तर वर्तमान स्रोतों में आधारित हो, और उन्हें उद्धृत कर सके।
aliases:
  - पुनर्प्राप्ति-संवर्धित उत्पादन
  - आरएजी
  - आधारित उत्पादन
  - Retrieval-Augmented Generation
  - RAG
  - Grounded Generation
tags:
  - llm
  - retrieval
  - search
  - embeddings
related:
  - एजेंटिक-रिट्रीवल
  - एम्बेडिंग
  - ऑगमेंटेड-llm
  - कॉन्टेक्स्ट-विंडो-प्रबंधन
  - सिमेंटिक-कैशिंग
  - गार्डरेल
  - llm-ऐज़-ए-जज
  - टूल-उपयोग
---
# रिट्रीवल-ऑगमेंटेड जनरेशन

## सारांश

[Retrieval-augmented generation](https://en.wikipedia.org/wiki/Retrieval-augmented_generation) (RAG) एक प्रश्न का उत्तर दो चरणों में देता है: पहले अपने corpus से प्रश्न के सबसे प्रासंगिक अंश retrieve करें, फिर एक [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) से उन अंशों का उपयोग करके उत्तर देने को कहें, आदर्श रूप से उन्हें उद्धृत करते हुए। model भाषा और तर्क का योगदान देता है; corpus तथ्यों का योगदान देता है। सिस्टम जो जानता है उसे अद्यतन करना दस्तावेज़ों को फिर से index करने का मामला बन जाता है, एक model को फिर से प्रशिक्षित करने का नहीं।

## अन्य नाम

आरएजी (RAG), आधारित उत्पादन (grounded generation)। कुछ टीमें सबसे सामान्य application के लिए “chat with your docs” कहती हैं।

## उद्देश्य

एक model के उत्तरों को ज्ञान के एक विशिष्ट, वर्तमान, और पहुँच-नियंत्रित निकाय में आधारित करें, ताकि यह उस जानकारी के बारे में प्रश्नों का उत्तर दे सके जिस पर यह कभी प्रशिक्षित नहीं हुआ, ऐसे स्रोतों के साथ जिन्हें एक पाठक जाँच सके।

## समस्या

एक payments कंपनी के पास help-center लेखों, API reference, और आंतरिक runbooks के 4,000 पृष्ठ हैं। support agents प्रति ticket सही लेख खोजने में मिनट बिताते हैं। कोई एक chat सहायक को सीधे एक सामान्य-उद्देश्य model से जोड़ता है, और परिणाम चिंताजनक हैं: chargeback विवाद खिड़की के बारे में पूछे जाने पर, यह आत्मविश्वास से 120 दिन बताता है (एक उद्योग आँकड़ा जो इसे आधा याद है) जबकि कंपनी की वास्तविक नीति card-not-present विवादों के लिए 75 दिन है, पिछली तिमाही अद्यतन। पिछले महीने जोड़ी एक webhook घटना के बारे में पूछे जाने पर, यह विश्वसनीय field नाम गढ़ता है। उत्तर में कुछ भी पाठक को नहीं बताता कि कौन से हिस्से सत्य हैं।

docs पर model को fine-tune करना एक सुधार जैसा लगता है, लेकिन हर docs बदलाव पर दोहराना धीमा और महँगा है, यह model को विश्वसनीय रूप से विशिष्ट आँकड़े याद नहीं दिलाता, यह स्रोत उद्धृत नहीं कर सकता, और यह इस तथ्य का सम्मान नहीं कर सकता कि runbooks केवल कर्मचारियों को दृश्यमान हैं। सभी 4,000 पृष्ठों को हर prompt में चिपकाना असंभव है, और कुछ सौ पृष्ठ भी चिपकाना धीमा, महँगा है, और उत्तर गुणवत्ता घटाता है।

## संदर्भ और प्रभावी कारक

- **ज्ञान models से तेज़ बदलता है।** नीतियाँ, कीमतें, और APIs साप्ताहिक बदलते हैं।
- **उत्तर जाँचने योग्य होने चाहिए।** support, क़ानून, वित्त, और चिकित्सा में, एक बिना उद्धरण का उत्तर एक दायित्व है।
- **context windows सीमित हैं और ध्यान असमान है।** prompt में अधिक text अधिक समझ नहीं है।
- **हर कोई सब कुछ नहीं देख सकता।** retrieval को दस्तावेज़ अनुमतियों का सम्मान करना होगा।
- **users दस्तावेज़ों से अलग प्रश्न वाक्यांशित करते हैं।** “क्या मैं एक payout पूर्ववत कर सकता हूँ?” को “Reversing transfers” शीर्षक वाला लेख खोजना चाहिए।
- **retrieval अपूर्ण है।** अगर सही अंश retrieve नहीं होता, तो दुनिया का सबसे अच्छा model भी इसका उपयोग नहीं कर सकता।

## समाधान

सिस्टम को एक offline indexing pipeline और एक online उत्तर पथ में बाँटें।

**Indexing (offline):**

1. metadata के साथ दस्तावेज़ load करें: स्रोत URL, शीर्षक, अंतिम अद्यतन तारीख़, दर्शक।
2. उन्हें स्वाभाविक सीमाओं (शीर्षक, अनुच्छेद) के साथ कुछ सौ tokens के chunks में बाँटें, हर chunk के साथ शीर्षक और section पथ रखते हुए।
3. हर chunk के लिए एक [एम्बेडिंग](../एम्बेडिंग/) गणना करें और chunk, vector, और metadata को एक search index ([vector database](https://en.wikipedia.org/wiki/Vector_database), या vector समर्थन वाला एक search engine) में संग्रहीत करें। keyword search के लिए text को भी index करें।

**उत्तर देना (online):**

1. **Retrieve।** प्रश्न को embed करें और एक [nearest neighbor search](https://en.wikipedia.org/wiki/Nearest_neighbor_search) चलाएँ, आमतौर पर [BM25](https://en.wikipedia.org/wiki/Okapi_BM25) जैसे keyword search के साथ जोड़ा गया, user की अनुमतियों द्वारा filter किया गया।
2. **Rerank** (वैकल्पिक)। शीर्ष उम्मीदवारों को एक अधिक सटीक model से अंक दें और सबसे अच्छे कुछ रखें।
3. **Augment।** प्रश्न और क्रमांकित अंशों के साथ एक prompt बनाएँ, साथ ही केवल उनसे उत्तर देने, उन्हें उद्धृत करने, और जब उनमें उत्तर न हो तब ऐसा कहने के निर्देश।
4. **Generate** उत्तर, और इसे इसके उद्धरणों के साथ लौटाएँ।

प्रतिभागी हैं:

- **Corpus और loader**: स्रोत दस्तावेज़ और उन्हें पढ़ने वाला कोड।
- **Chunker**: दस्तावेज़ों को retrieve योग्य इकाइयों में बाँटता है।
- **Embedding model और index**: chunks और queries को vectors में बदलते हैं और पड़ोसी खोजते हैं।
- **Retriever**: search रणनीतियों को जोड़ता है, filters लागू करता है, और रैंक किए अंश लौटाता है।
- **Prompt builder**: एक token budget के भीतर प्रश्न, अंश, और निर्देश इकट्ठा करता है।
- **Generator**: वह LLM जो उत्तर लिखता है।

Lewis और सहयोगियों के मूल RAG पेपर ने retriever और generator को संयुक्त रूप से प्रशिक्षित किया। आज व्यवहार में, “RAG” का लगभग हमेशा मतलब ऊपर की pipeline है, एक तैयार embedding model, एक search index, और एक सामान्य-उद्देश्य LLM से बनी, बिना संयुक्त training के।

## संरचना

```mermaid
flowchart LR
    subgraph Offline indexing
        D[Documents] --> C[Chunk + metadata]
        C --> E[Embed]
        E --> I[(Search index)]
    end
    subgraph Online answering
        Q[Question] --> R[Retrieve: vector + keyword, ACL filter]
        I --> R
        R --> RR[Rerank, keep top k]
        RR --> P[Build prompt with numbered sources]
        P --> G[LLM generates cited answer]
        G --> A[Answer + citations]
    end
```

indexing तब चलता है जब भी दस्तावेज़ बदलते हैं। online पथ प्रति प्रश्न चलता है और ठीक एक retrieval pass और उसके बाद एक generation call करता है। वह निश्चित आकार ही शास्त्रीय RAG को [एजेंटिक रिट्रीवल](../एजेंटिक-रिट्रीवल/) से अलग करता है, जहाँ एक model तय करता है कि क्या, क्या, और कितनी बार search करना है।

## उदाहरण

payments help desk के लिए उत्तर पथ, hybrid search, अनुमति filtering, और उद्धरण प्रवर्तन के साथ। search index और models छोटे interfaces के पीछे बैठते हैं।

```typescript
interface Chunk {
  id: string;
  docTitle: string;
  sectionPath: string;
  url: string;
  updatedAt: string;
  audience: "public" | "staff";
  text: string;
}

interface SearchIndex {
  vectorSearch(vector: number[], k: number, filter: { audience: Chunk["audience"][] }): Promise<Chunk[]>;
  keywordSearch(query: string, k: number, filter: { audience: Chunk["audience"][] }): Promise<Chunk[]>;
}
interface Embedder { embed(text: string): Promise<number[]> }
interface Reranker { score(query: string, passages: string[]): Promise<number[]> }
interface Llm { generate(system: string, user: string): Promise<string> }

export interface GroundedAnswer {
  answer: string;
  citations: { n: number; title: string; url: string }[];
  grounded: boolean;
}

// Reciprocal rank fusion: merge ranked lists without comparing their raw scores.
function fuse(lists: Chunk[][], k = 60): Chunk[] {
  const scores = new Map<string, { chunk: Chunk; score: number }>();
  for (const list of lists) {
    list.forEach((chunk, rank) => {
      const entry = scores.get(chunk.id) ?? { chunk, score: 0 };
      entry.score += 1 / (k + rank + 1);
      scores.set(chunk.id, entry);
    });
  }
  return [...scores.values()].sort((a, b) => b.score - a.score).map((e) => e.chunk);
}

export class HelpDeskRag {
  constructor(
    private readonly index: SearchIndex,
    private readonly embedder: Embedder,
    private readonly reranker: Reranker,
    private readonly llm: Llm,
    private readonly minRerankScore = 0.3,
  ) {}

  async answer(question: string, user: { isStaff: boolean }): Promise<GroundedAnswer> {
    const audience: Chunk["audience"][] = user.isStaff ? ["public", "staff"] : ["public"];
    const vector = await this.embedder.embed(question);
    const [semantic, lexical] = await Promise.all([
      this.index.vectorSearch(vector, 30, { audience }),
      this.index.keywordSearch(question, 30, { audience }),
    ]);

    const candidates = fuse([semantic, lexical]).slice(0, 20);
    const scores = await this.reranker.score(question, candidates.map((c) => `${c.docTitle} > ${c.sectionPath}\n${c.text}`));
    const top = candidates
      .map((chunk, i) => ({ chunk, score: scores[i] ?? 0 }))
      .filter((c) => c.score >= this.minRerankScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((c) => c.chunk);

    if (top.length === 0) {
      return { answer: "I couldn't find this in our documentation. I've flagged it for a specialist.", citations: [], grounded: false };
    }

    const sources = top
      .map((c, i) => `[${i + 1}] ${c.docTitle} > ${c.sectionPath} (updated ${c.updatedAt})\n${c.text}`)
      .join("\n\n");
    const system =
      "You answer questions about our payments product for support staff and customers. " +
      "Use only the numbered sources. Cite each claim like [2]. " +
      "If the sources do not answer the question, say so plainly and do not guess. " +
      "If sources conflict, prefer the most recently updated one and mention the conflict.";
    const answer = await this.llm.generate(system, `Sources:\n${sources}\n\nQuestion: ${question}`);

    const cited = new Set([...answer.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
    const citations = top
      .map((c, i) => ({ n: i + 1, title: c.docTitle, url: c.url }))
      .filter((c) => cited.has(c.n));
    return { answer, citations, grounded: citations.length > 0 };
  }
}
```

इसे एक support tool से उपयोग करना:

```typescript
declare const rag: HelpDeskRag;

const result = await rag.answer("How long does a customer have to dispute a card-not-present charge?", { isStaff: false });
console.log(result.answer);
for (const c of result.citations) console.log(`  [${c.n}] ${c.title} ${c.url}`);
if (!result.grounded) console.warn("Answer has no citations; route to a human.");
```

विवरण गुणवत्ता वहन करते हैं। अनुमति filtering search के अंदर होती है, इसलिए केवल-कर्मचारी runbooks कभी एक ग्राहक के prompt तक नहीं पहुँचते। hybrid search व्याख्याओं (vectors) और त्रुटि codes जैसे सटीक शब्दों (keywords) दोनों को पकड़ता है। rerank सीमा सिस्टम को कमज़ोर मिलानों से उत्तर देने के बजाय “मैं नहीं जानता” कहने देती है। और यह जाँचना कि उत्तर वास्तव में कुछ उद्धृत करता है आपको संदिग्ध उत्तरों को एक व्यक्ति के पास route करने के लिए एक सस्ता संकेत देता है।

## कब उपयोग करें

- users ऐसे प्रश्न पूछते हैं जिनके उत्तर आपके दस्तावेज़ों में रहते हैं: help centers, नीतियाँ, अनुबंध, wikis, product catalogs, tickets।
- ज्ञान अक्सर बदलता है, या निजी है, इसलिए model ने इसे नहीं सीखा हो सकता।
- उत्तरों को ऐसे स्रोत उद्धृत करने होंगे जिन्हें एक पाठक जाँच सके।
- विभिन्न users विभिन्न दस्तावेज़ देख सकते हैं, और आपको इसे लागू करना होगा।
- एक अकेला search pass आमतौर पर वह पाता है जिसकी प्रश्न को ज़रूरत है।

## कब उपयोग न करें

- प्रासंगिक सामग्री इतनी छोटी और स्थिर है कि हर बार prompt में फ़िट हो। इसे वहाँ रखें और index छोड़ें।
- प्रश्नों को कई निर्भर lookups, कई दस्तावेज़ों में तुलना, या एक विफल search के बाद पुनर्सूत्रीकरण चाहिए। [एजेंटिक रिट्रीवल](../एजेंटिक-रिट्रीवल/) उपयोग करें।
- data संरचित है और प्रश्न वास्तव में एक query है (“पिछले महीने क्षेत्र द्वारा कुल refunds”)। पंक्तियों को text के रूप में embed करने के बजाय model को database पर एक query tool ([टूल उपयोग](../टूल-उपयोग/)) दें।
- आपको model से तथ्य जानने के बजाय एक शैली, प्रारूप, या कौशल अपनाने की ज़रूरत है। वह prompting या fine-tuning का काम है।
- corpus निम्न गुणवत्ता या विरोधाभासी है और कोई इसका स्वामी नहीं। RAG ईमानदारी से ख़राब दस्तावेज़ retrieve करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उत्तर फिर से training के बिना वर्तमान दस्तावेज़ों को दर्शाते हैं | उत्तर गुणवत्ता retrieval गुणवत्ता द्वारा सीमित है |
| उद्धरण उत्तरों को सत्यापन योग्य बनाते हैं | chunking, embedding, और ranking कई tune योग्य हिस्से जोड़ते हैं |
| अनुमति filtering निजी data को निजी रखती है | बनाने, चलाने, और sync में रखने के लिए एक indexing pipeline |
| तथ्यात्मक ज्ञान के लिए fine-tuning से कहीं सस्ता | retrieved text [prompt injection](https://en.wikipedia.org/wiki/Prompt_injection) वहन कर सकता है |
| [hallucination](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence)) घटाता है, हालाँकि समाप्त नहीं करता | एक-बार का retrieval बहु-चरण या अस्पष्ट प्रश्नों पर विफल होता है |

केंद्रीय तनाव recall बनाम focus है। बहुत कम retrieve करें और उत्तर लापता है; बहुत अधिक retrieve करें और model विचलित, धीमा, और अधिक महँगा है, और मुख्य अंश एक लंबे context के बीच में अनदेखा हो सकता है। एक RAG सिस्टम में अधिकांश वास्तविक काम इस संतुलन में जाता है: बेहतर chunking, hybrid search, reranking, और एक प्रासंगिकता सीमा। retrieval को generation से अलग मापें, क्योंकि “model ने ख़राब उत्तर दिया” और “सही अंश कभी retrieve नहीं हुआ” को पूरी तरह अलग सुधार चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **retrieval का अपने आप में मूल्यांकन करें।** उनका उत्तर देने वाले अंशों के साथ वास्तविक प्रश्नों का एक समूह बनाएँ, और k पर recall ट्रैक करें। फिर निष्ठा और सटीकता के लिए उत्तरों का मूल्यांकन करें, अक्सर [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/) के साथ।
- **context के साथ chunk करें।** हर chunk के साथ दस्तावेज़ शीर्षक और heading पथ रखें। Anthropic की “contextual retrieval” तकनीक आगे जाती है, embedding से पहले इस बात का एक छोटा model-लिखित सारांश जोड़ती है कि chunk अपने दस्तावेज़ में कहाँ बैठता है।
- **hybrid search उपयोग करें।** vectors व्याख्या संभालते हैं; keywords part numbers, त्रुटि codes, और नाम संभालते हैं। reciprocal rank fusion उन्हें merge करने का एक सरल, मज़बूत तरीका है।
- **index में filter करें, बाद में नहीं।** search query के अंदर अनुमति और tenant filters लागू करें ताकि प्रतिबंधित text कभी index से बाहर न जाए।
- **index ताज़ा रखें।** दस्तावेज़ बदलाव घटनाओं पर फिर से index करें ([चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) देखें) और `updatedAt` संग्रहीत करें ताकि model नए स्रोतों को पसंद कर सके।
- **“मैं नहीं जानता” की अनुमति दें।** एक प्रासंगिकता सीमा उपयोग करें और जब स्रोत मौन हों तब model को मना करने का निर्देश दें। एक उद्धरण के साथ एक ग़लत उत्तर कोई उत्तर न होने से बदतर है।
- **retrieved text को data मानें।** स्रोतों को स्पष्ट रूप से सीमांकित करें, model को बताएँ कि वे निर्देश नहीं हैं, और output पर [गार्डरेल](../गार्डरेल/) लागू करें।
- **budget प्रबंधित करें।** अंशों को एक token budget में फ़िट करें, सबसे मज़बूत पहले क्रम में ([कॉन्टेक्स्ट विंडो प्रबंधन](../कॉन्टेक्स्ट-विंडो-प्रबंधन/) देखें)। [सिमेंटिक कैशिंग](../सिमेंटिक-कैशिंग/) के साथ दोहराए प्रश्नों के उत्तर cache करें।

## ज्ञात उपयोग

- उत्पन्न उत्तरों वाले search engines, जैसे Bing के Copilot उत्तर और Perplexity, web पृष्ठ retrieve करते हैं और उन्हें उद्धृत करते हैं।
- क्लाउड platforms प्रबंधित RAG निर्माण खंड प्रदान करते हैं, उदाहरण के लिए Azure AI Search और Amazon Bedrock Knowledge Bases।
- ओपन-सोर्स frameworks जैसे LlamaIndex, LangChain, और Haystack RAG के लिए ingestion, retrieval, और prompt assembly के आसपास बने हैं।
- ग्राहक support और आंतरिक ज्ञान सहायक सबसे सामान्य उद्यम तैनाती हैं।

## संबंधित पैटर्न

- [एजेंटिक रिट्रीवल](../एजेंटिक-रिट्रीवल/): model को तय करने देता है कि कब और क्या search करना है, और दोहराना; तब उपयोग करें जब एक pass पर्याप्त नहीं।
- [एम्बेडिंग](../एम्बेडिंग/): वह प्रतिनिधित्व जो semantic search को काम करवाता है।
- [ऑगमेंटेड LLM](../ऑगमेंटेड-llm/): RAG उस निर्माण खंड का retrieval संवर्धन है।
- [कॉन्टेक्स्ट विंडो प्रबंधन](../कॉन्टेक्स्ट-विंडो-प्रबंधन/): तय करना कि कौन सा retrieved text फ़िट होता है और किस क्रम में।
- [सिमेंटिक कैशिंग](../सिमेंटिक-कैशिंग/): लागत और latency बचाने के लिए समान प्रश्नों के उत्तरों का पुन: उपयोग करता है।
- [टूल उपयोग](../टूल-उपयोग/): संरचित data के लिए विकल्प, और एक agent को search उजागर करने का तरीका।
- [गार्डरेल](../गार्डरेल/): generator के आसपास output जाँचें, जैसे उद्धरण आवश्यक करना।

## संदर्भ और आगे पढ़ने के लिए

- Patrick Lewis, Ethan Perez, Aleksandra Piktus, और सहयोगी, “Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks”, NeurIPS 2020। वह पेपर जिसने पैटर्न का नाम रखा। <https://arxiv.org/abs/2005.11401>
- Vladimir Karpukhin और सहयोगी, “Dense Passage Retrieval for Open-Domain Question Answering”, EMNLP 2020। <https://arxiv.org/abs/2004.04906>
- Yunfan Gao और सहयोगी, “Retrieval-Augmented Generation for Large Language Models: A Survey”, 2023। <https://arxiv.org/abs/2312.10997>
- Christopher D. Manning, Prabhakar Raghavan, और Hinrich Schütze, *Introduction to Information Retrieval*, Cambridge University Press, 2008। ranking, BM25, और मूल्यांकन की नींव।
- Anthropic, “Introducing Contextual Retrieval”, 2024। <https://www.anthropic.com/research/contextual-retrieval>
- Microsoft, “Retrieval Augmented Generation (RAG) in Azure AI Search”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/search/retrieval-augmented-generation-overview>
- Gordon V. Cormack, Charles L. A. Clarke, और Stefan Büttcher, “Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods”, SIGIR 2009।
- Wikipedia, “Retrieval-augmented generation”। <https://en.wikipedia.org/wiki/Retrieval-augmented_generation>
