---
title: कॉन्टेक्स्ट विंडो प्रबंधन
slug: कॉन्टेक्स्ट-विंडो-प्रबंधन
category: ai-and-ml
kind: pattern
summary: model की context window को एक दुर्लभ budget मानें और हर prompt को जानबूझकर इकट्ठा करें, वह रखते हुए जिसकी अगले चरण को ज़रूरत है और बाक़ी सब को संक्षिप्त, छाँटते, या स्थगित करते हुए।
aliases:
  - संदर्भ विंडो प्रबंधन
  - संदर्भ इंजीनियरिंग
  - संदर्भ बजटिंग
  - प्रॉम्प्ट संक्षेपण
  - Context Window Management
  - Context Engineering
  - Context Budgeting
  - Prompt Compaction
tags:
  - llm
  - agents
  - prompting
  - cost-optimization
related:
  - एजेंट-मेमोरी
  - रिट्रीवल-ऑगमेंटेड-जनरेशन
  - प्रॉम्प्ट-चेनिंग
  - ऑर्केस्ट्रेटर-वर्कर
  - टूल-उपयोग
  - ऑटोनॉमस-एजेंट
  - सिमेंटिक-कैशिंग
---
# कॉन्टेक्स्ट विंडो प्रबंधन

## सारांश

एक large language model की हर call केवल वह देखती है जो इसकी context window में फ़िट होता है, और उस window के भरने के साथ लागत और उत्तर गुणवत्ता दोनों बदतर होती हैं। Context Window Management prompt assembly को एक token budget के साथ एक स्पष्ट चरण बनाता है: पहले निश्चित निर्देश, फिर प्राथमिकता क्रम में सबसे प्रासंगिक सामग्री, पुरानी बातचीत को सारांशों में संक्षिप्त करके, भारी tool output को छाँटकर या साफ़ करके, और बड़े दस्तावेज़ों को चिपकाने के बजाय संदर्भित करके। model को वह सब जो संयोग से आपके पास है के बजाय एक छोटा, उच्च-संकेत context मिलता है।

## अन्य नाम

संदर्भ इंजीनियरिंग (Context Engineering, व्यापक अनुशासन के लिए Anthropic और अन्य द्वारा उपयोग शब्द), संदर्भ बजटिंग (Context Budgeting), प्रॉम्प्ट संक्षेपण (Prompt Compaction)।

## उद्देश्य

हर model call के लिए, तय करें कि कौन से tokens context window में अपनी जगह कमाते हैं, ताकि call सीमाओं के भीतर रहे, उतना खर्च करे जितनी आप अपेक्षा करते हैं, और model को वह जानकारी दे जिसकी इसे ज़रूरत है बिना इसे दबाए।

## समस्या

आप एक software-as-a-service (SaaS) billing product के लिए एक support सहायक चलाते हैं। एक बातचीत सरल शुरू होती है, लेकिन बुरे दिन वाले ग्राहक बहुत लिखते हैं। चालीस turns में, prompt में system निर्देश, पूरी transcript, turn 2 पर retrieved तीन knowledge base लेख जो अब प्रासंगिक नहीं, 8,000-token JSON blobs के रूप में लौटाए दो invoice lookups, और account का पूरा audit log है, turn 31 पर एक tool द्वारा चिपकाया गया।

एक साथ तीन चीज़ें ग़लत होती हैं। पहला, अनुरोध अंततः model की context सीमा से अधिक होता है और API इसे अस्वीकार करता है, इसलिए बातचीत घटना के बीच मर जाती है। दूसरा, उससे बहुत पहले, हर turn पिछले से अधिक खर्च करता है, क्योंकि आप हर call पर हर input token के लिए भुगतान करते हैं। तीसरा, गुणवत्ता गिरती है: model system prompt से एक निर्देश की अनदेखी करना शुरू करता है, ग़लत याद करता है कि ग्राहक ने किस invoice पर विवाद किया, और एक अलग प्रश्न के लिए retrieve किए लेख से एक refund नीति उद्धृत करता है। Liu और सहयोगियों ने “Lost in the Middle” में यह प्रभाव मापा: models एक लंबे context के शुरू और अंत की जानकारी का उपयोग बीच की जानकारी से कहीं अधिक विश्वसनीय रूप से करते हैं।

बस सबसे पुराने messages काटना सुधार नहीं है। ग्राहक का account number और विवादित invoice id turn 1 में उल्लेखित थे।

## संदर्भ और प्रभावी कारक

- **कठोर सीमाएँ।** हर model की एक अधिकतम context लंबाई है, और output tokens (और, तर्क models के लिए, thinking tokens) इसे साझा करते हैं।
- **रैखिक लागत, रैखिक से बदतर मूल्य।** आप हर call पर हर input token के लिए भुगतान करते हैं, लेकिन हर अतिरिक्त token कम जोड़ता है और विचलित कर सकता है।
- **ध्यान असमान है।** स्थिति मायने रखती है; एक लंबे prompt के बीच में मुख्य तथ्य कम विश्वसनीय रूप से उपयोग होते हैं।
- **जानकारी की एक शेल्फ़ आयु है।** एक tool परिणाम जो तीन चरण पहले मायने रखता था अब शोर हो सकता है; पहले message से एक पहचानकर्ता हमेशा मायने रख सकता है।
- **संक्षेपण विवरण खोता है।** एक सारांश transcript से छोटा है क्योंकि यह चीज़ें छोड़ता है, और इसे लिखने वाला model तय करता है कि क्या छोड़ना है।
- **स्थिर prefixes सस्ते हैं।** प्रदाता prompt caching उन prompts को पुरस्कृत करती है जिनकी शुरुआत वही रहती है, जो हर turn prompt के शीर्ष को फिर से लिखने के विरुद्ध तर्क देता है।

## समाधान

prompt को typed sections से बनाएँ, हर एक एक प्राथमिकता और इस नीति के साथ कि जगह कम होने पर क्या करना है। भेजने से पहले tokens गिनें, और जब कुल budget से अधिक हो, पहले सबसे कम-प्राथमिकता sections को सिकोड़ें।

सामान्य तकनीकें, मोटे तौर पर सबसे सस्ती से सबसे जटिल तक:

- **Budget और क्रम।** output के लिए जगह आरक्षित करें, फिर बाक़ी को sections में आवंटित करें। टिकाऊ निर्देश पहले, वर्तमान कार्य अंत में, और reference सामग्री बीच में रखें।
- **Sliding window।** अंतिम N turns शब्दशः रखें।
- **संक्षेपण।** जब इतिहास एक सीमा से आगे बढ़े, पुराने turns को एक model-लिखित सारांश से बदलें जो पहचानकर्ताओं, निर्णयों, और खुले प्रश्नों को संरक्षित करे।
- **Tool परिणाम साफ़ करना।** एक बार tool परिणाम पर कार्य हो जाए, इसके body को एक छोटे stub से बदलें (“invoice INV-2291 fetched; status disputed”)।
- **Just-in-time retrieval।** हल्के संदर्भ (file पथ, दस्तावेज़ ids, URLs) context में रखें और agent को ज़रूरत होने पर tools के ज़रिए सामग्री fetch करने दें, सब कुछ पहले से चिपकाने के बजाय।
- **Offloading।** टिकाऊ तथ्यों को transcript से [एजेंट मेमोरी](../एजेंट-मेमोरी/) में ले जाएँ और उन्हें केवल प्रासंगिक होने पर वापस लाएँ।
- **Context अलगाव।** उप-कार्यों को ताज़ा, केंद्रित contexts वाले sub-agents को दें, और केवल उनके संक्षिप्त परिणाम वापस पास करें, जैसे [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/) में।

प्रतिभागी हैं:

- **Context builder**: sections को क्रम में इकट्ठा करता है और budget लागू करता है।
- **Token counter**: model के अपने tokenizer या एक token counting API का उपयोग करके tokens मापता है, अक्षर अनुमानों का नहीं।
- **Sections**: system निर्देश, memory, retrieved दस्तावेज़, बातचीत इतिहास, tool परिणाम, और वर्तमान अनुरोध, हर एक एक प्राथमिकता और एक सिकुड़न नीति के साथ।
- **Compactor**: पुराने इतिहास को एक संक्षिप्त नोट में सारांशित करता है।
- **Model client**: इकट्ठा prompt भेजता है।

## संरचना

```mermaid
flowchart TD
    A[New user turn] --> B[Collect sections: system, memory, docs, history, tool results, request]
    B --> C[Count tokens per section]
    C --> D{Total + output reserve <= budget?}
    D -- yes --> G[Send to model]
    D -- no --> E[Shrink lowest-priority section: clear tool output, drop docs, compact history]
    E --> C
    G --> H[Append response to history]
    H --> I{History over compaction threshold?}
    I -- yes --> J[Summarize older turns, keep recent turns verbatim]
    I -- no --> K[Done]
    J --> K
```

builder उम्मीदवार सामग्री के पूरे समूह से शुरू होता है और इसे गिनता है। जब तक यह budget से अधिक है, यह सबसे कम-प्राथमिकता section की सिकुड़न नीति लागू करता है जो अभी भी सिकुड़ सकता है। आवश्यक चिह्नित sections (system निर्देश और वर्तमान अनुरोध) कभी नहीं सिकुड़ते; अगर वे अकेले budget से अधिक हैं, तो वह सामने लाने के लिए एक bug है, भेजने के लिए एक prompt नहीं। प्रतिक्रिया के बाद, एक अलग जाँच तय करती है कि अगले turn के लिए इतिहास संक्षिप्त करना है या नहीं।

## उदाहरण

नीचे का builder प्राथमिकता वाले sections के साथ एक budget लागू करता है। हर section जानता है कि ख़ुद को एक समय में एक चरण कैसे सिकोड़ना है, जो loop को सरल और नीति को सामग्री के स्थानीय रखता है।

```typescript
export interface TokenCounter {
  count(text: string): Promise<number>;
}

export interface ContextSection {
  name: string;
  priority: number; // higher survives longer
  required: boolean;
  render(): string;
  shrink(): boolean; // returns false when it cannot shrink further
}

export class ContextBudgetError extends Error {}

export class ContextBuilder {
  constructor(
    private readonly counter: TokenCounter,
    private readonly maxContextTokens: number,
    private readonly outputReserve: number,
  ) {}

  async build(sections: ContextSection[]): Promise<{ prompt: string; tokens: number }> {
    const budget = this.maxContextTokens - this.outputReserve;
    const byPriority = [...sections].sort((a, b) => a.priority - b.priority);

    for (;;) {
      const prompt = sections.map((s) => s.render()).filter(Boolean).join("\n\n");
      const tokens = await this.counter.count(prompt);
      if (tokens <= budget) return { prompt, tokens };

      const victim = byPriority.find((s) => !s.required && s.shrink());
      if (!victim) {
        throw new ContextBudgetError(`Required sections need ${tokens} tokens; budget is ${budget}`);
      }
    }
  }
}
```

ठोस sections सिकुड़न नीतियाँ लागू करते हैं। दस्तावेज़ पहले सबसे कम प्रासंगिक मद गिराते हैं। tool परिणाम stubs में साफ़ होते हैं, सबसे पुराने पहले। इतिहास पुराने turns को एक सारांश में संक्षिप्त करता है जो building से पहले गणना किया जाता है (loop के अंदर सारांश बनाना हर सिकुड़न चरण को एक model call बना देगा)।

```typescript
interface Turn { role: "user" | "assistant"; text: string }
interface ToolResult { tool: string; summary: string; body: string; cleared?: boolean }
interface RetrievedDoc { id: string; title: string; text: string; score: number }

export const fixed = (name: string, text: string): ContextSection => ({
  name, priority: 100, required: true, render: () => text, shrink: () => false,
});

export function docsSection(docs: RetrievedDoc[]): ContextSection {
  const kept = [...docs].sort((a, b) => b.score - a.score);
  return {
    name: "docs", priority: 20, required: false,
    render: () => kept.map((d) => `<doc id="${d.id}" title="${d.title}">\n${d.text}\n</doc>`).join("\n"),
    shrink: () => kept.pop() !== undefined,
  };
}

export function toolResultsSection(results: ToolResult[]): ContextSection {
  return {
    name: "tools", priority: 30, required: false,
    render: () =>
      results.map((r) => (r.cleared ? `[${r.tool}: ${r.summary}]` : `[${r.tool}]\n${r.body}`)).join("\n"),
    shrink: () => {
      const oldest = results.find((r) => !r.cleared);
      if (!oldest) return false;
      oldest.cleared = true;
      return true;
    },
  };
}

export function historySection(summary: string | undefined, turns: Turn[], minRecent = 4): ContextSection {
  const recent = [...turns];
  return {
    name: "history", priority: 50, required: false,
    render: () =>
      [summary ? `<conversation_summary>\n${summary}\n</conversation_summary>` : "",
       ...recent.map((t) => `${t.role}: ${t.text}`)].filter(Boolean).join("\n"),
    shrink: () => (recent.length > minRecent ? (recent.shift(), true) : false),
  };
}

declare function summarize(previous: string | undefined, turns: Turn[]): Promise<string>;

export async function compactIfNeeded(
  state: { summary?: string; turns: Turn[] },
  counter: TokenCounter,
  thresholdTokens: number,
  keepRecent = 8,
): Promise<void> {
  const transcript = state.turns.map((t) => t.text).join("\n");
  if ((await counter.count(transcript)) < thresholdTokens || state.turns.length <= keepRecent) return;
  const older = state.turns.slice(0, -keepRecent);
  state.summary = await summarize(state.summary, older);
  state.turns = state.turns.slice(-keepRecent);
}
```

एक support turn के लिए इसे एक साथ रखना: ज़रूरत हो तो पहले संक्षिप्त करें, फिर budget के भीतर बनाएँ, system prompt पहले और ग्राहक का वर्तमान message अंत में।

```typescript
declare const counter: TokenCounter;
declare function callModel(prompt: string, maxOutputTokens: number): Promise<string>;

const SYSTEM_PROMPT = "You are the billing support assistant for Ledgerly. Never promise refunds over $500.";

export async function handleTurn(
  conversation: { summary?: string; turns: Turn[]; tools: ToolResult[]; accountFacts: string },
  docs: RetrievedDoc[],
  userMessage: string,
): Promise<string> {
  await compactIfNeeded(conversation, counter, 30_000);

  const builder = new ContextBuilder(counter, 200_000, 4_096);
  const { prompt } = await builder.build([
    fixed("system", SYSTEM_PROMPT),
    fixed("account", `<account>\n${conversation.accountFacts}\n</account>`),
    docsSection(docs),
    toolResultsSection(conversation.tools),
    historySection(conversation.summary, conversation.turns),
    fixed("request", `user: ${userMessage}`),
  ]);

  const reply = await callModel(prompt, 4_096);
  conversation.turns.push({ role: "user", text: userMessage }, { role: "assistant", text: reply });
  return reply;
}
```

account तथ्य (ग्राहक id, plan, विवादित invoice) एक आवश्यक section हैं, इसलिए वे किसी भी मात्रा की छँटाई से बचते हैं। वह turn 1 को स्वयं रखे बिना “turn 1 पहचानकर्ता” समस्या ठीक करता है।

## कब उपयोग करें

- बहु-turn बातचीत या agent loops जो context सीमा के निकट पहुँचने लायक लंबे चल सकते हैं।
- agents जो बड़े payloads लौटाने वाले tools call करते हैं: search परिणाम, logs, database पंक्तियाँ, web पृष्ठ।
- retrieval-भारी सुविधाएँ जहाँ उम्मीदवार दस्तावेज़ उससे अधिक हैं जितना आप भेजने का खर्च उठा सकते हैं।
- लागत-संवेदनशील, उच्च-मात्रा सुविधाएँ जहाँ input tokens bill पर हावी हैं।
- कोई भी सुविधा जहाँ आपने prompts बढ़ने के साथ गुणवत्ता गिरती देखी है।

## कब उपयोग न करें

- छोटे, निश्चित prompts के साथ एकल-शॉट calls। एक budget builder बिना कारण जटिलता जोड़ता है।
- ऐसे कार्य जिन्हें वास्तव में एक साथ पूरा input चाहिए, जैसे असंगतियों के लिए एक पूर्ण अनुबंध की समीक्षा। चुपचाप हिस्से गिराने के बजाय पर्याप्त बड़ी window वाला model चुनें, या [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/) के साथ कार्य बाँटें।
- जब वास्तविक समस्या यह है कि जानकारी sessions के पार बनी रहनी चाहिए। वह [एजेंट मेमोरी](../एजेंट-मेमोरी/) है।
- जब सारांश वह नष्ट कर देंगे जो मायने रखता है, जैसे शब्दशः क़ानूनी या चिकित्सा records। संक्षेपण के बजाय सटीक अंशों का retrieval पसंद करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| turn 40 पर विफल होने के बजाय calls को कठोर सीमाओं के भीतर रखता है | संक्षेपण और छँटाई वह एक विवरण गिरा सकती है जो मायने रखता था |
| प्रति-call लागत और latency को घटाता और स्थिर करता है | अधिक चलते हिस्से: counters, नीतियाँ, summarizer prompts |
| विचलित करने वाली सामग्री हटाकर उत्तर गुणवत्ता सुधारता है | सारांश model output हैं और त्रुटियाँ ला सकते हैं |
| prompt सामग्री को स्पष्ट, निरीक्षण योग्य, और परीक्षण योग्य बनाता है | शुरुआती sections फिर से लिखना प्रदाता prompt caching तोड़ता है |
| लंबे चलने वाले agents को सक्षम बनाता है | व्यवहार budget settings पर निर्भर है, जो debugging को जटिल बनाता है |

केंद्रीय तनाव पूर्णता बनाम focus है। आप जो हर token हटाते हैं वह जानकारी खोने का जोखिम रखता है; आप जो हर token रखते हैं वह पैसा खर्च करता है और ध्यान पतला करता है। Anthropic का context engineering मार्गदर्शन इसे उच्च-संकेत tokens का सबसे छोटा समूह खोजने के रूप में रखता है जो आपके चाहे परिणाम को पाता है। व्यवहार में इसका मतलब है कि उन कुछ तथ्यों को pin करें जो कभी नहीं खोने चाहिए, बाक़ी सब को पुनर्निर्माण योग्य बनाएँ (retrieval, memory, या tools के ज़रिए), और केवल उसे आक्रामक रूप से संक्षिप्त करें जिसका पुनर्निर्माण हो सकता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **वास्तविक tokens गिनें।** अक्षर अनुमान कोड, गैर-अंग्रेज़ी text, और JSON के लिए ग़लत हैं। प्रदाता का tokenizer या token counting endpoint उपयोग करें।
- **output जगह आरक्षित करें।** प्रतिक्रिया, और कोई भी extended thinking, window साझा करते हैं। पहले उनके लिए budget करें।
- **caching के लिए क्रमित करें।** स्थिर सामग्री (system prompt, tool परिभाषाएँ, pinned तथ्य) को शुरू में रखें ताकि प्रदाता prompt caching इसका पुन: उपयोग कर सके, और अस्थिर सामग्री बाद में रखें।
- **पहचानकर्ताओं को pin करें।** ids, नाम, और निर्णयों को उनके प्रकट होते ही एक आवश्यक section में निकालें।
- **एक अच्छा संक्षेपण prompt लिखें।** लिए निर्णय, खुले प्रश्न, पहचानकर्ता, और user प्राथमिकताएँ माँगें, एक कथा नहीं। इसे वास्तविक transcripts पर परखें और जाँचें कि यह क्या गिराता है।
- **tool output जल्दी साफ़ करें।** कच्चे tool परिणाम आमतौर पर सबसे बड़े और सबसे कम पुन: प्रयोज्य tokens हैं। कई agent frameworks अब पुराने tool परिणामों को स्वचालित रूप से साफ़ करते हैं।
- **इकट्ठा prompt log करें।** जब एक उत्तर ग़लत हो, पहला प्रश्न यह है कि model ने वास्तव में क्या देखा।
- **caching से अलग करें।** [सिमेंटिक कैशिंग](../सिमेंटिक-कैशिंग/) calls से बचता है; context प्रबंधन जो calls आप करते हैं उन्हें छोटा और बेहतर बनाता है।

## ज्ञात उपयोग

- एंथ्रोपिक का Claude API server-side संक्षेपण और context संपादन प्रदान करता है जो बातचीत के सीमा के निकट पहुँचने पर पुराने tool परिणाम साफ़ करता है, एक token counting endpoint के साथ।
- क्लॉड कोड लंबे sessions को सारांशों में संक्षिप्त करता है और users को मैन्युअल रूप से संक्षेपण शुरू करने देता है।
- मेमजीपीटी एक निश्चित-आकार main context प्रबंधित करता है और function calls के साथ बाहरी भंडारण से और में जानकारी page करता है।
- लैंगचेन और LangGraph chat इतिहास के लिए message छँटाई और सारांश उपयोगिताएँ प्रदान करते हैं।

## संबंधित पैटर्न

- [एजेंट मेमोरी](../एजेंट-मेमोरी/): sessions के पार ज्ञान संग्रहीत करती है; context प्रबंधन तय करता है कि इसका कितना हर call में दिखता है।
- [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/): उम्मीदवार दस्तावेज़ प्रदान करता है जो budget के लिए प्रतिस्पर्धा करते हैं।
- [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/): काम को चरणों में बाँटती है ताकि हर call को एक छोटा context चाहिए।
- [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/): उप-कार्यों को ताज़ा contexts में अलग करता है और संक्षिप्त परिणाम लौटाता है।
- [टूल उपयोग](../टूल-उपयोग/): just-in-time retrieval सक्षम करता है और बड़े परिणाम उत्पन्न करता है जिन्हें साफ़ करना होता है।
- [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/): लंबे loops वहाँ हैं जहाँ context दबाव सबसे बुरा है।
- [सिमेंटिक कैशिंग](../सिमेंटिक-कैशिंग/): जब एक समतुल्य उत्तर मौजूद हो तो calls को पूरी तरह छोड़ देता है।

## संदर्भ और आगे पढ़ने के लिए

- Anthropic, “Effective context engineering for AI agents”, 2025। <https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents>
- Anthropic, “Context windows”, Claude developer दस्तावेज़ीकरण। <https://platform.claude.com/docs/en/build-with-claude/context-windows>
- Anthropic, “Token counting”, Claude developer दस्तावेज़ीकरण। <https://platform.claude.com/docs/en/build-with-claude/token-counting>
- Anthropic, “Prompt caching”, Claude developer दस्तावेज़ीकरण। <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Nelson F. Liu, Kevin Lin, John Hewitt, Ashwin Paranjape, Michele Bevilacqua, Fabio Petroni, और Percy Liang, “Lost in the Middle: How Language Models Use Long Contexts”, Transactions of the Association for Computational Linguistics, 2024। <https://arxiv.org/abs/2307.03172>
- Charles Packer और अन्य, “MemGPT: Towards LLMs as Operating Systems”, arXiv, 2023। <https://arxiv.org/abs/2310.08560>
- Erik Schluntz और Barry Zhang, “Building effective agents”, Anthropic, 2024। <https://www.anthropic.com/engineering/building-effective-agents>
- OpenAI, tiktoken, OpenAI models के लिए एक byte pair encoding tokenizer। <https://github.com/openai/tiktoken>
- Wikipedia, “Large language model”। <https://en.wikipedia.org/wiki/Large_language_model>
