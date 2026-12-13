---
title: टूल उपयोग
slug: टूल-उपयोग
category: ai-and-ml
kind: pattern
summary: एक language model को नामों और input schemas के साथ functions का वर्णन करें ताकि यह आपके कोड से उन्हें चलाने को कह सके, फिर परिणाम इसके उत्तर में उपयोग के लिए वापस सौंपें।
aliases:
  - टूल उपयोग
  - फ़ंक्शन कॉलिंग
  - टूल कॉलिंग
  - Tool Use
  - Function Calling
  - Tool Calling
tags:
  - llm
  - agents
  - integration
  - json-schema
related:
  - ऑगमेंटेड-llm
  - ऑटोनॉमस-एजेंट
  - react
  - स्ट्रक्चर्ड-आउटपुट
  - गार्डरेल
  - ह्यूमन-इन-द-लूप
  - इनपुट-वैलिडेशन
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
---
# टूल उपयोग

## सारांश

tool use एक [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) को इसके training data से आगे पहुँचने देता है। आप functions के एक समूह का वर्णन करते हैं (नाम, उद्देश्य, और input के लिए एक [JSON Schema](https://en.wikipedia.org/wiki/JSON_Schema)), model एक को call करने के एक संरचित अनुरोध के साथ उत्तर देता है, आपका कोड इसे सत्यापित करता और चलाता है, और परिणाम एक नए message के रूप में model को वापस जाता है। model तय करता है *कि क्या* और *किन arguments के साथ* एक tool call करना है; आपका कोड तय करता है *कि क्या अनुरोध का सम्मान करना है* और इसे *कैसे* पूरा करना है।

## अन्य नाम

फ़ंक्शन कॉलिंग (function calling), टूल कॉलिंग (tool calling)। विक्रेता एक ही API सुविधा के लिए दोनों नाम उपयोग करते हैं।

## उद्देश्य

एक model को एक संकीर्ण, typed, audit योग्य interface के ज़रिए live data fetch करने और कार्रवाइयाँ शुरू करने दें, ताकि यह तथ्यों से उत्तर दे सके और उपयोगी काम कर सके जबकि आपका कोड निष्पादन का पूरा नियंत्रण रखता है।

## समस्या

एक clinic समूह एक सहायक चाहता है जो मरीज़ों को appointments book करने में मदद करे। एक मरीज़ लिखता है: “क्या मैं गुरुवार दोपहर कभी follow-up के लिए Dr. Okafor से मिल सकता हूँ? मैं Riverside location पर हूँ।” अपने आप में, model Dr. Okafor के कैलेंडर के बारे में, कौन से slots ख़ाली हैं, या booking system में follow-up visit को क्या कहा जाता है, कुछ नहीं जानता। फिर भी इससे पूछें और यह एक मैत्रीपूर्ण, विशिष्ट, गढ़ा समय उत्पन्न करेगा।

आप हर डॉक्टर के लिए पूरे सप्ताह का कैलेंडर fetch करके prompt में चिपका सकते हैं, लेकिन वह हज़ारों slots है, अधिकांश अप्रासंगिक, और यह अभी भी model को कुछ भी *book* करने नहीं देता। आप regular expressions से इरादों के लिए model के मुक्त text को parse कर सकते हैं (“गुरुवार के लिए एक booking अनुरोध जैसा दिखता है”), लेकिन वाक्यांश अंतहीन रूप से भिन्न होते हैं और एक ग़लत parse ग़लत मरीज़ को book करता है। आप जो चाहते हैं वह यह है कि model, एक ऐसे रूप में जिसे आपका कोड जाँच सके, कहे “provider `okafor`, location `riverside`, date `2026-12-17`, 12:00 के बाद के साथ `find_slots` call करें”, और आपका कोड वास्तविक slots के साथ उत्तर दे।

## संदर्भ और प्रभावी कारक

- **models जमे हैं; दुनिया नहीं।** कैलेंडर, कीमतें, और stock स्तर लगातार बदलते हैं।
- **models गड़बड़ भाषा को इरादे से map करने में अच्छे हैं।** वे एक वाक्य को संरचित arguments में बदलने में हाथ से लिखे parsers से कहीं बेहतर हैं।
- **models अविश्वसनीय निष्पादक हैं।** वे अंकगणित ग़लत करते हैं, पहचानकर्ता गढ़ते हैं, और उन पर सीधी database पहुँच के साथ भरोसा नहीं किया जा सकता।
- **side effects को नियंत्रण चाहिए।** booking, भुगतान, और email करना जाँचा, अधिकृत, और log किया जाना चाहिए।
- **context सीमित है।** आप वह सब पहले से load नहीं कर सकते जिसकी model को ज़रूरत हो सकती है।
- **tool विवरण prompts हैं।** उनके शब्द model व्यवहार को उतना ही बदलते हैं जितना कोई निर्देश।

## समाधान

model को एक योजनाकार मानें जो typed अनुरोध उत्सर्जित करता है, और अपने application को निष्पादक:

1. **tools घोषित करें।** हर एक का एक नाम, model के लिए लिखा एक विवरण, और एक input schema है।
2. **model को call करें** बातचीत और tool घोषणाओं के साथ।
3. **tool calls प्राप्त करें।** text के बजाय (या साथ), model एक या अधिक अनुरोध लौटाता है: tool नाम और arguments जो schema से मेल खाने चाहिए।
4. **सत्यापित और अधिकृत करें।** arguments को schema और अपने व्यावसायिक नियमों के विरुद्ध जाँचें। जाँचें कि यह user यह कार्रवाई कर सकता है।
5. **निष्पादित करें** function को अपने कोड में, अपने credentials, timeouts, और त्रुटि संचालन के साथ।
6. **परिणाम लौटाएँ** model को tool-result messages के रूप में, ऐसी लिखी त्रुटियों सहित जिनसे model ख़ुद को सुधार सके।
7. **model को प्रतिक्रिया देने दें**, या तो एक अंतिम उत्तर के साथ या अधिक tool calls के साथ।

प्रतिभागी हैं:

- **Tool परिभाषा**: नाम, विवरण, input schema, और एक कार्यान्वयन।
- **Model**: tools चुनता है और arguments भरता है।
- **Dispatcher**: tool नामों को कार्यान्वयनों से map करता है, input सत्यापित करता है, नीति लागू करता है, और परिणामों को प्रारूपित करता है।
- **कार्यान्वयन**: वास्तविक function, अक्सर एक मौजूदा सर्विस पर एक पतला [अडैप्टर](../अडैप्टर/)।
- **बातचीत**: tool calls और tool परिणाम वहन करती है ताकि model देख सके कि क्या हुआ।

tool use एक अकेला round trip (या कुछ) है। जब आप model को तब तक tools call करते रहने देते हैं जब तक यह तय न करे कि यह समाप्त है, तो आपने एक [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/) बनाया है। जब आप tool use का उपयोग केवल model के output का आकार मजबूर करने के लिए करते हैं और कभी कुछ निष्पादित नहीं करते, तो आपके पास [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/) है।

## संरचना

```mermaid
sequenceDiagram
    participant U as User
    participant A as Application
    participant M as Model
    participant S as Booking service
    U->>A: "Thursday afternoon with Dr. Okafor?"
    A->>M: messages + tool definitions
    M-->>A: tool_use find_slots {provider, location, date, after}
    A->>A: validate schema, check policy
    A->>S: findSlots(...)
    S-->>A: [13:30, 15:00]
    A->>M: tool_result [13:30, 15:00]
    M-->>A: "Dr. Okafor has 1:30 or 3:00. Which works?"
    A-->>U: reply
```

model कभी booking सर्विस से बात नहीं करता। यह एक अनुरोध उत्पन्न करता है, application तय करता है कि इसके साथ क्या करना है, और model केवल वह देखता है जो application वापस भेजना चुनता है।

## उदाहरण

एक छोटी, typed tool परत। हर tool model के लिए अपना schema एक बार घोषित करता है और run time पर अपना input सत्यापित करता है, क्योंकि एक prompt में एक schema एक अनुरोध है, गारंटी नहीं।

```typescript
type JsonSchema = {
  type: "object";
  properties: Record<string, { type: "string" | "integer" | "boolean"; description?: string; enum?: string[]; pattern?: string }>;
  required: string[];
  additionalProperties: false;
};

interface ToolContext { patientId: string; signal: AbortSignal }

interface ToolDefinition<I> {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  parse(raw: unknown): I; // throws ToolInputError on bad input
  run(input: I, ctx: ToolContext): Promise<unknown>;
}

class ToolInputError extends Error {}

function field<T>(raw: unknown, key: string, check: (v: unknown) => v is T, hint: string): T {
  const value = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>)[key] : undefined;
  if (!check(value)) throw new ToolInputError(`"${key}" ${hint}`);
  return value;
}
const isString = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isIsoDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isHourMinute = (v: unknown): v is string => typeof v === "string" && /^\d{2}:\d{2}$/.test(v);

interface Slot { slotId: string; start: string; provider: string; location: string }
declare const booking: {
  findSlots(q: { provider: string; location: string; date: string; after: string }, signal: AbortSignal): Promise<Slot[]>;
  hold(slotId: string, patientId: string, visitType: string, signal: AbortSignal): Promise<{ holdId: string; expiresAt: string }>;
};

const VISIT_TYPES = ["follow_up", "new_patient", "annual_physical"] as const;
type VisitType = (typeof VISIT_TYPES)[number];

const findSlots: ToolDefinition<{ provider: string; location: string; date: string; after: string }> = {
  name: "find_slots",
  description:
    "Find open appointment slots for one provider at one location on one date. " +
    "Use provider ids like 'okafor'. Returns at most 10 slots with their slot_id.",
  inputSchema: {
    type: "object",
    properties: {
      provider: { type: "string", description: "Provider id, lowercase last name" },
      location: { type: "string", enum: ["riverside", "downtown", "northgate"] },
      date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "YYYY-MM-DD" },
      after: { type: "string", description: "Earliest start time, HH:MM, 24-hour" },
    },
    required: ["provider", "location", "date", "after"],
    additionalProperties: false,
  },
  parse: (raw) => ({
    provider: field(raw, "provider", isString, "must be a provider id"),
    location: field(raw, "location", (v): v is string => v === "riverside" || v === "downtown" || v === "northgate", "must be riverside, downtown, or northgate"),
    date: field(raw, "date", isIsoDate, "must be YYYY-MM-DD"),
    after: field(raw, "after", isHourMinute, "must be HH:MM"),
  }),
  run: async (input, ctx) => (await booking.findSlots(input, ctx.signal)).slice(0, 10),
};

const holdSlot: ToolDefinition<{ slotId: string; visitType: VisitType }> = {
  name: "hold_slot",
  description:
    "Place a 10-minute hold on a slot for the current patient. Only call after the patient has chosen a specific slot.",
  inputSchema: {
    type: "object",
    properties: {
      slot_id: { type: "string" },
      visit_type: { type: "string", enum: [...VISIT_TYPES] },
    },
    required: ["slot_id", "visit_type"],
    additionalProperties: false,
  },
  parse: (raw) => ({
    slotId: field(raw, "slot_id", isString, "must be a slot_id from find_slots"),
    visitType: field(raw, "visit_type", (v): v is VisitType => VISIT_TYPES.includes(v as VisitType), `must be one of ${VISIT_TYPES.join(", ")}`),
  }),
  // The patient id comes from the session, never from the model.
  run: (input, ctx) => booking.hold(input.slotId, ctx.patientId, input.visitType, ctx.signal),
};
```

dispatcher जो भी model ने माँगा उसे निष्पादित करता है और हमेशा एक tool परिणाम लौटाता है, सफल हो या नहीं:

```typescript
interface ToolCall { id: string; name: string; input: unknown }
interface ToolResult { toolUseId: string; content: string; isError: boolean }

// Erase the input type for storage; parse() restores it at the boundary.
type AnyTool = ToolDefinition<any>;

export class ToolDispatcher {
  private readonly byName: Map<string, AnyTool>;

  constructor(tools: AnyTool[], private readonly timeoutMs = 5_000) {
    this.byName = new Map(tools.map((t) => [t.name, t]));
  }

  declarations() {
    return [...this.byName.values()].map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
  }

  async execute(call: ToolCall, patientId: string): Promise<ToolResult> {
    const tool = this.byName.get(call.name);
    if (!tool) return { toolUseId: call.id, content: `Unknown tool "${call.name}".`, isError: true };
    try {
      const input = tool.parse(call.input);
      const output = await tool.run(input, { patientId, signal: AbortSignal.timeout(this.timeoutMs) });
      return { toolUseId: call.id, content: JSON.stringify(output), isError: false };
    } catch (error) {
      const message =
        error instanceof ToolInputError ? `Invalid input: ${error.message}. Fix the arguments and try again.`
        : error instanceof DOMException && error.name === "TimeoutError" ? "The booking system timed out. Try once more or apologize."
        : "The booking system returned an error.";
      return { toolUseId: call.id, content: message, isError: true };
    }
  }
}

// Usage with any tool-calling model client:
declare const model: {
  send(req: { messages: unknown[]; tools: ReturnType<ToolDispatcher["declarations"]> }): Promise<{ text: string; toolCalls: ToolCall[] }>;
};

const dispatcher = new ToolDispatcher([findSlots, holdSlot]);
const messages: unknown[] = [{ role: "user", content: "Can I see Dr. Okafor Thursday afternoon at Riverside?" }];

let reply = await model.send({ messages, tools: dispatcher.declarations() });
while (reply.toolCalls.length > 0) {
  const results = await Promise.all(reply.toolCalls.map((c) => dispatcher.execute(c, "patient-8812")));
  messages.push({ role: "assistant", toolCalls: reply.toolCalls }, { role: "tool", results });
  reply = await model.send({ messages, tools: dispatcher.declarations() });
}
console.log(reply.text);
```

ध्यान दें कि भरोसा कहाँ बैठता है। मरीज़ id प्रमाणित session से आती है, model के arguments से नहीं, इसलिए कोई prompt किसी और के लिए appointment book नहीं कर सकता। सत्यापन त्रुटियाँ निर्देशों के रूप में वाक्यांशित हैं। आंतरिक त्रुटि विवरण आपके logs में रहते हैं, model के context में नहीं। और `hold_slot` केवल एक छोटा hold रखता है; मरीज़ user interface में booking की पुष्टि करता है, जो अपरिवर्तनीय चरण को model की पहुँच से बाहर रखता है।

## कब उपयोग करें

- model को वर्तमान या निजी data चाहिए: account विवरण, inventory, कैलेंडर, search परिणाम।
- model को अन्य सिस्टमों में कार्रवाइयाँ करनी चाहिए, जैसे tickets बनाना, messages भेजना, या holds रखना।
- कार्य को सटीक गणना चाहिए (मुद्रा गणित, तारीख़ अंकगणित, इकाई रूपांतरण) जो एक model ख़राब करता है और एक function पूर्ण रूप से करता है।
- आप मुक्त-रूप भाषा से निकाला गया संरचित, सत्यापित इरादा चाहते हैं और फिर उस पर कार्रवाई।
- आप एक [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/) या [ReAct](../react/) loop बना रहे हैं, जो दोहराया tool use है।

## कब उपयोग न करें

- जानकारी छोटी, स्थिर है, और prompt में फ़िट होती है। इसे वहाँ रखें; एक tool बिना कारण एक round trip जोड़ता है।
- आपको केवल एक निश्चित आकार में model का output चाहिए और कुछ भी निष्पादित नहीं करेंगे। [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/) उपयोग करें।
- क्या call करना है इसका निर्णय पूरी तरह आपके कोड द्वारा निर्धारित है। function को स्वयं call करें और परिणाम model को पास करें (कोड में जुड़े retrieval के साथ एक [ऑगमेंटेड LLM](../ऑगमेंटेड-llm/))।
- कार्रवाई ख़तरनाक है और आप इसे सत्यापित या gate नहीं कर सकते। इसे tool के रूप में बिल्कुल उजागर न करें।
- आप सैकड़ों बारीक endpoints को सीधे उजागर करने की योजना बनाते हैं। models बड़े, अतिव्याप्त toolsets में ख़राब चुनते हैं; पहले समेकित करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उत्तर memory के बजाय live, आधिकारिक data से आते हैं | हर tool round trip latency और token लागत जोड़ता है |
| सटीक संचालन उस कोड को सौंपे जाते हैं जो उन्हें सही करता है | model अभी भी ग़लत tool चुन सकता है या arguments गढ़ सकता है |
| भाषा और सिस्टमों के बीच typed, सत्यापित interface | tool विवरणों को prompt-शैली tuning और मूल्यांकन चाहिए |
| हर कार्रवाई एक अलग, log योग्य, अधिकृत योग्य घटना है | tool परिणाम एक [prompt injection](https://en.wikipedia.org/wiki/Prompt_injection) vector हैं |
| विक्रेताओं और protocols में एक ही तरह काम करता है | बड़े toolsets models को भ्रमित करते हैं और context उपभोग करते हैं |

केंद्रीय तनाव क्षमता बनाम नियंत्रण है। आप जो हर tool जोड़ते हैं वह model को अधिक उपयोगी बनाता है और इसे ग़लत काम करने का एक और तरीका देता है। toolset को छोटा और उच्च-स्तरीय रखें, हर tool को सत्यापन पास करने वाले किसी भी arguments के साथ call करने के लिए सुरक्षित बनाएँ, और पहचान, प्राधिकरण, और अपरिवर्तनीय प्रतिबद्धता को model के arguments के बजाय अपने कोड में रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक नए सहकर्मी के लिए विवरण लिखें।** बताएँ कि tool क्या करता है, इसे कब उपयोग करना है, ids कैसे दिखते हैं, और यह क्या लौटाता है। agents के लिए tools लिखने पर Anthropic का मार्गदर्शन ठीक यही अनुशंसित करता है, और यह सबसे सस्ता गुणवत्ता सुधार है जो आप कर सकते हैं।
- **कार्य-स्तरीय tools पसंद करें।** `schedule_follow_up` क्रम में call किए `list_providers`, `get_calendar`, `filter_slots`, और `create_event` को हराता है।
- **सब कुछ सत्यापित करें।** विक्रेता “strict” schema modes के साथ भी, कार्यान्वयन में [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/) और व्यावसायिक नियम लागू करें।
- **session से पहचान बाँधें।** user ids, tenant ids, या अनुमतियों को कभी model arguments के रूप में स्वीकार न करें। हर tool द्वारा उपयोग किए credentials पर [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) लागू करें।
- **संक्षिप्त, model-अनुकूल परिणाम लौटाएँ।** fields छाँटें, सूची लंबाई सीमित करें, और paginate करें। अपारदर्शी ids के साथ मानव-सार्थक नाम उपयोग करें।
- **त्रुटियों को कार्रवाई योग्य बनाएँ।** “date YYYY-MM-DD होनी चाहिए” model को एक turn में ख़ुद को ठीक करने देता है।
- **side effects को gate करें।** किसी भी अपरिवर्तनीय चीज़ के लिए holds, drafts, और पुष्टियाँ, या [ह्यूमन-इन-द-लूप](../ह्यूमन-इन-द-लूप/) स्वीकृति उपयोग करें। जहाँ आप कर सकें बदलने वाले tools को idempotent बनाएँ, उदाहरण के लिए एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) के साथ।
- **timeouts उपयोग करें और आंशिक विफलता संभालें।** एक tool एक remote call है; इसे एक [टाइमआउट](../टाइमआउट/) दें और तय करें कि जब यह विफल हो तो model को क्या सुनना चाहिए।
- **जब आपके पास कई integrations हों तब मानकीकृत करें।** Model Context Protocol (MCP) applications के लिए अलग processes द्वारा परोसे गए tools को खोजने और call करने का एक सामान्य तरीका परिभाषित करता है।

## ज्ञात उपयोग

- एंथ्रोपिक, OpenAI, Google, और अन्य model प्रदाता अपने APIs में JSON Schema input परिभाषाओं के साथ tool या function calling उजागर करते हैं।
- [मॉडल कॉन्टेक्स्ट प्रोटोकॉल](https://en.wikipedia.org/wiki/Model_Context_Protocol) कई सहायकों और IDEs द्वारा tools जोड़ने के एक मानक तरीके के रूप में समर्थित है।
- टूलफ़ॉर्मर ने दिखाया कि एक model सीख सकता है, बड़े पैमाने पर स्व-पर्यवेक्षित, कि कब एक calculator, search engine, कैलेंडर, या अनुवाद प्रणाली call करनी है।
- गोरिल्ला ने बड़े API संग्रहों में सही calls उत्पन्न करने वाले models और retrieval के साथ गढ़े API उपयोग को घटाने का अध्ययन किया।

## संबंधित पैटर्न

- [ऑगमेंटेड LLM](../ऑगमेंटेड-llm/): tools, retrieval, और memory के साथ संवर्धित model; tool use इसका कार्रवाई चैनल है।
- [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/): एक loop में tool use, model यह तय करते हुए कि यह कब समाप्त है।
- [ReAct](../react/): एक prompting अनुशासन जो हर tool call को स्पष्ट तर्क के साथ जोड़ता है।
- [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/): वही schema तंत्र, निष्पादन का अनुरोध करने के बजाय output को आकार देने के लिए उपयोग किया गया।
- [गार्डरेल](../गार्डरेल/): tool inputs और outputs पर जाँचें जो model के बाहर रहती हैं।
- [ह्यूमन-इन-द-लूप](../ह्यूमन-इन-द-लूप/): गंभीर side effects वाले tools के लिए मानव स्वीकृति।
- [अडैप्टर](../अडैप्टर/): एक मौजूदा सर्विस पर एक tool कार्यान्वयन का सामान्य आकार।

## संदर्भ और आगे पढ़ने के लिए

- Timo Schick और सहयोगी, “Toolformer: Language Models Can Teach Themselves to Use Tools”, NeurIPS 2023। <https://arxiv.org/abs/2302.04761>
- Anthropic, “Tool use with Claude”, Claude developer दस्तावेज़ीकरण। <https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview>
- Anthropic, “Writing effective tools for agents”, 2025। <https://www.anthropic.com/research/writing-tools-for-agents>
- OpenAI, “Function calling”, API दस्तावेज़ीकरण। <https://developers.openai.com/api/docs/guides/function-calling>
- Model Context Protocol, आधिकारिक दस्तावेज़ीकरण। <https://modelcontextprotocol.io/>
- Shishir G. Patil, Tianjun Zhang, Xin Wang, और Joseph E. Gonzalez, “Gorilla: Large Language Model Connected with Massive APIs”, 2023। <https://arxiv.org/abs/2305.15334>
- Shunyu Yao और सहयोगी, “ReAct: Synergizing Reasoning and Acting in Language Models”, ICLR 2023। <https://arxiv.org/abs/2210.03629>
- OWASP, “Top 10 for Large Language Model Applications”। <https://genai.owasp.org/llm-top-10/>
